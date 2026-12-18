"""Rebuild the five editable studies and export their evaluated Blender meshes.
Coordinates are mm, X right, Y towards earpiece, Z towards viewer."""
import bpy, math, json, base64, gzip, os, sys
from math import sin,cos,pi,sqrt,copysign
from mathutils import Vector, Euler
import numpy as np
from pathlib import Path
base=Path(__file__).resolve().parent
os.chdir(base)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=.001
mats={}
def material(name,hex,r=.43,m=.05):
    a=bpy.data.materials.new(name); a.use_nodes=True
    val=[(int(hex[i:i+2],16)/255)**2.2 for i in (0,2,4)]
    a.diffuse_color=(*val,1); a.roughness=r;a.metallic=m
    s=a.node_tree.nodes['Principled BSDF'].inputs
    s['Base Color'].default_value=(*val,1);s['Metallic'].default_value=m;s['Roughness'].default_value=r
    mats[name]=a
for mt in [('ebony','292b31',.35),('vulcan','17191b',.49),('carbon','343537',.36),('trim','4b4d50',.32,.35),('shadow','090a0c',.6),('hole','030406',.95),('glass','151c21',.15,.25),('LCD','aabc88',.29),('silicone','454548',.52),('ink','f1eee0'),('silver','c0c4c7',.22,.8),('chrome','e0ded8',.145,.94),('bright','d7d7d3',.29,.53),('alloy','929896',.32,.65),('navy','243248',.38,.16),('blue','384b63',.32,.28),('titanium','767b84',.3,.56),('pewter','454851',.34,.28),('ice','9ecdd8'),('copper','d6a85e',.25,.72),('red','bc4135'),('green','52937a'),('slate','434750',.43),('indigo','303444',.44)]:material(*mt)
models={}
def put(name,data=None,mat=None,loc=(0,0,0),rot=(0,0,0),parent=None,**props):
    obj=bpy.data.objects.new(name,data);col.objects.link(obj)
    if parent is None: parent=root
    obj.parent=parent;obj.location=loc;obj.rotation_euler=rot
    if mat:data.materials.append(mats[mat])
    for k,v in props.items():obj[k]=json.dumps(v) if isinstance(v,list) else v
    if data is None:obj.empty_display_type='PLAIN_AXES';obj.empty_display_size=2
    if not data or data.__class__.__name__!='Curve': nodes.append((obj,props))
    return obj
def begin(name,radius=0):
    global col,nodes,root,R
    R=radius;nodes=[];models[name]=nodes
    col=bpy.data.collections.new(name);scene.collection.children.link(col)
    root=None;root=put(name+' • chassis')
def arc(y,z):
    return (y,z) if not R else ((R-z)*sin(y/R),R-(R-z)*cos(y/R))
def mount(y,z=0):return (*arc(y,z),y/R if R else 0)
def mesh(name,mat,vs,fs,parent,**kw):
    data=bpy.data.meshes.new(name);data.from_pydata(vs,[],fs);data.update()
    for f in data.polygons:f.use_smooth=True
    return put(name,data,mat,parent=parent,**kw)
def slab(name,mat,x,y,z,w,h,d,r=.8,b=.25,parent=None,bend=False,taper=0,bulge=0,steps=6,rot=(0,0,0),**kw):
    # Multi-ring solid with tangent edge fillets and sampled longitudinal curvature.
    r=min(w/2-.002,h/2-.002,r);b=min(b,r*.96,d*.499)
    vs=[];fs=[];runs=[]
    for direction in [-1,1]:
        for a in ([pi/2,pi*.37,pi*.22,pi*.10,0] if direction<0 else [0,pi*.10,pi*.22,pi*.37,pi/2]):
            inset=b*(1-cos(a));level=direction*(d/2-b+b*sin(a));rad=r-inset
            ring=[]
            for c in range(4):
                sx,sy=[(1,1),(-1,1),(-1,-1),(1,-1)][c]
                for j in range(steps+1):
                    u=(c+j/steps)*pi/2
                    ring.append((sx*(w/2-r)+rad*cos(u),sy*(h/2-r)+rad*sin(u)))
                if c%2 and (bend or bulge):
                    for j in range(1,17):ring.append((sx*(w/2-inset),sy*(h/2-r)*(1-2*j/17)))
            run=[]
            for xx,yy in ring:
                xx*=1+taper*yy/h+bulge*(1-(2*yy/h)**2)
                run.append(len(vs))
                if bend:
                    Y,Z=arc(y+yy,z+level); vs.append((x+xx,Y,Z))
                else:vs.append((xx,yy,level))
            if runs:
                last=runs[-1]
                for j in range(len(run)): fs.append((last[j-1],last[j],run[j],run[j-1]))
            runs.append(run)
    for idx in [0,-1]:
        run=runs[idx]
        if bend or bulge:
            # span across the width to follow the arc rather than capping with a chord
            a=2*(steps+1)-1;c=4*(steps+1)+15
            polygons=[run[:a+1],run[a+17:c+1]]
            for j in range(17): polygons.append([run[a+j],run[a+j+1],run[(c+16-j)%len(run)],run[(c+17-j)%len(run)]])
        else:polygons=[run]
        for poly in polygons: fs.append(poly if idx else poly[::-1])
    return mesh(name,mat,vs,fs,parent,loc=(0,0,0) if bend else (x,y,z),rot=rot,**kw)
def box(name,mat,x,y,z,w,h,d,r=.8,b=.25,parent=None,**kw):
    Y,Z,a=mount(y,z)
    return slab(name,mat,x,Y,Z,w,h,d,r,b,parent,rot=(a,0,kw.pop('tilt',0)),**kw)
def case(name,mat,x,y,z,w,h,d,r,b,parent=None,**kw):
    return slab(name,mat,x,y,z,w,h,d,r,b,parent,bend=bool(R),steps=10,**kw)
def drum(name,mat,x,y,z,rad,length,parent=None,axis='y',end=None):
    vs=[];fs=[];N=32;e=end if end!=None else rad; bevel=min(.22,length*.24,rad*.4,e*.4)
    for zz,rr in [(-length/2,rad-bevel),(-length/2+bevel,rad),(length/2-bevel,e),(length/2,e-bevel)]:
        for j in range(N):
            u=2*pi*j/N;vs.append((cos(u)*rr,sin(u)*rr,zz))
    for j in range(N*3):
        k=j+1 if (j+1)%N else j-N+1;fs.append((j,k,k+N,j+N))
    fs.extend([list(reversed(range(N))),list(range(3*N,4*N))])
    return mesh(name,mat,vs,fs,parent,loc=(x,y,z),rot={'x':(0,pi/2,0),'y':(-pi/2,0,0),'z':(0,0,0)}[axis])
def printmark(parent,txt,x,y,z,w,h,color='f7f5e8',style='normal',angle=0):
    # Browser uses a vector decal per legend. Keep editable local type in the master.
    label=put('Legend '+txt,None,None,(x,y,z),(0,0,angle),parent,legend=[txt,w,h,color,style])
    if txt in ('call','hang'):
        angle=-.38 if txt=='call' else 0
        native=len(nodes)
        arcroot=put('Handset mark',parent=label,rot=(0,0,angle))
        for i in range(-4,5):
            slab('Print','green' if txt=='call' else 'red',i*w*.075,h*(.16-.017*i*i),.01,w*.098,h*(.29 if abs(i)==4 else .14),.012,.05,.004,arcroot,rot=(0,0,-.13*i))
        del nodes[native:]
        return
    txt={'Ⓜ':'M','⏻':'PWR','◀':'<','▶':'>','▲':'^','▼':'v','━':'--','↵':'RET','←':'<','→':'>','↑':'^','↓':'v'}.get(txt,txt)
    font=bpy.data.curves.new('Pad print','FONT');font.body=txt;font.align_x='CENTER';font.align_y='CENTER';font.size=h*1.1
    ob=put('Print '+txt,font,'ink' if color[0]!='1' else 'shadow',parent=label)
    ob.scale.x=min(1.7 if style=='brand' else 1.15,w/max(1,len(txt)*h*.59))
def mark(txt,x,y,z,w,h,color='f7f5e8',style='normal',parent=None):
    Y,Z,a=mount(y,z);pad=put('Transfer',loc=(x,Y,Z),rot=(a,0,0),parent=parent)
    printmark(pad,txt,0,0,0,w,h,color,style)
def lcd(x,y,z,w,h,parent=None,inside=False):
    box('LCD gasket','shadow',x,y,z,w+1.9,h+1.8,.67,1,.28,parent)
    box('Inner bevel','trim',x,y,z+.24,w+.78,h+.8,.44,.55,.16,parent)
    Y,Z,a=mount(y,z+.58)
    put('Dot matrix',loc=(x,Y,Z),rot=(a,0,0),parent=parent,panel=[w,h,int(inside)])
    box('LCD substrate','LCD',x,y,z+.24,w,h,.32,.35,.09,parent)
def key(k,x,y,z,w,h,txt=None,mat='silicone',ink='f7f5e8',par=None,tilt=0,roundness=.43,small=False,shape=0):
    txt=k if txt==None else txt
    well=box('Key well','shadow',x,y,z-.14,w+.85,h+.77,.53,h*roundness+.27,.18,par,tilt=tilt,steps=4)
    ob=box('Key '+k,mat,x,y,z+.36,w,h,1.12,h*roundness,.49,par,tilt=tilt,key=k,steps=5)
    if shape:
        for q in (well,ob):
            for v in q.data.vertices:
                v.co.y*=1+shape*v.co.x/w
    if k in '1234567890*#' and len(k)==1:
        letters=['+','','ABC','DEF','GHI','JKL','MNO','PQRS','TUV','WXYZ','', ''][('0123456789*#').index(k)]
        printmark(ob,txt,-w*.19 if letters else 0,0,.59,w*.39,h*.72,ink)
        if letters:printmark(ob,letters,w*.18,-h*.065,.59,w*.41,h*.38,ink)
        if k=='5':
            for i in [-1,1]:slab('Locator',mat,i*w*.34,-h*.22,.51,.55,.55,.33,.26,.1,ob)
    else:printmark(ob,txt,0,0,.59,w*.81,h*(.43 if small else .65),ink)
    return ob
def keypad(top,pitch,span,z,w,h,mat='silicone',ink='f7f5e8',par=None,tilt=.0,r=.45):
    for n,k in enumerate('123456789*0#'):
        i=n%3-1
        key(k,i*span,top-pitch*(n//3)+abs(i)*tilt*5,z,w,h,mat=mat,ink=ink,par=par,tilt=i*tilt,roundness=r)
def grill(x,y,z,n,pitch,w,h,parent=None,mat='hole'):
    for i in range(n):box('Acoustic port',mat,x+(i-(n-1)/2)*pitch,y,z,w,h,.27,min(w,h)*.49,.09,parent,steps=3)
def back(w,h,z,par=None,mat='vulcan',cy=0):
    case('Battery seal','shadow',0,cy,z,w,h,.95,4,.4,par)
    case('Battery pack',mat,0,cy,z-1.05,w-.72,h-.69,2.57,4,1.1,par)
    box('Latch','shadow',0,cy+h/2-5,z-2.37,12,5,.48,1.4,.22,par)
    for j in range(3):box('Thumb grip','trim',0,cy+h/2-6+j,z-2.63,8,.45,.39,.2,.16,par)
    for i in range(4):box('Charging terminal','copper',(i-1.5)*3,cy-h/2+4,z-2.37,1.6,3,.25,.3,.1,par)
def side(x,y,z,par=None):
    for i in [-1,1]:
        box('Volume','vulcan',x,y+5*i,z,2.4,9,4,1,.85,par,key='vol+' if i==1 else 'vol-')
def power(x,y,z,par=None):
    box('Power','vulcan',x,y,z,10,2.5,4.8,1.1,.9,par,key='power')
def hinge(y,z,width,rad,angle,mat,par=None):
    lid=put('Moving leaf',loc=(0,y,z),parent=par,motion=['hinge',angle])
    for i in [-1,1]:
        drum('Knuckle',mat,i*width*.402,y,z,rad,width*.196,par,'x')
        drum('Washer','shadow',i*width*.302,y,z,rad*.96,width*.009,par,'x')
        drum('Axle','trim',i*width*.50,y,z,rad*.54,.44,par,'x')
    drum('Hinge barrel',mat,0,0,0,rad,width*.597,lid,'x')
    return lid

# Rounded panels with independently curved brows and chins. The grid is shared by
# both sides of each skin. Bevel bands use the same perimeter vertex order.
def skin(name,mat,x,y,z,w,h,d,r,b,parent=None,*,top=0,bottom=0,camber=0,
         taper=0,waist=0,offset=0,curve=False,dish=None,detail=24,**kw):
    r=min(r,.499*min(w,h));b=min(.96*r,.495*d,b)
    pts=[];faces=[];rim=None
    n=detail
    def emit(i,j,inset,level):
        # Offset a round-cornered profile without distorting the radius.
        u=sin((i/n-.5)*pi);v=sin((j/n-.5)*pi)
        hw=w/2-inset;hh=h/2-inset
        a=u*hw;c=v*hh
        ax=max(0,abs(a)-(w*.5-r));cy=max(0,abs(c)-(h*.5-r))
        if ax*cy>0:
            a-=copysign(ax*(1-sqrt(1-(cy/(r-inset))**2/2)),a)
            c-=copysign(cy*(1-sqrt(1-(ax/(r-inset))**2/2)),c)
        U=a*2/w;V=c*2/h
        c+=U*U*(bottom*(1-V)/2-top*(1+V)/2)
        a=a*(1+taper*V+waist*(1-V*V))+V*offset
        level+=camber*(1-U**2)
        if dish:level+=dish(a,c)
        if curve:
            yy,zz=arc(y+c,z+level);pts.append((x+a,yy,zz))
        else:pts.append((a,c,level))
        return len(pts)-1
    border=([(i,0) for i in range(n)]+[(n,j) for j in range(n)]+
            [(i,n) for i in range(n,0,-1)]+[(0,j) for j in range(n,0,-1)])
    for sign in (-1,1):
        for step in (range(4,-1,-1) if sign<0 else range(5)):
            t=step*pi/8
            inset=b*(1-cos(t));level=sign*(d/2-b+b*sin(t))
            if step==4:
                grid=[[emit(i,j,inset,level) for i in range(n+1)] for j in range(n+1)]
                for j in range(n):
                    for i in range(n):
                        q=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]]
                        faces.append(q[::sign])
                row=[grid[j][i] for i,j in border]
            else: row=[emit(i,j,inset,level) for i,j in border]
            if rim:
                for k in range(len(row)):faces.append([rim[k-1],rim[k],row[k],row[k-1]])
            rim=row
    return mesh(name,mat,pts,faces,parent,loc=(0,0,0) if curve else (x,y,z),**kw)

def screw(x,y,z,par=None):
    drum('Screw well','hole',x,y,z,1.55,.33,par,'z')
    drum('Screw','carbon',x,y,z-.17,1.17,.24,par,'z')
    for angle in (0,pi/2):slab('Cross','shadow',x,y,z-.31,1.52,.33,.12,.13,.04,par,rot=(0,0,angle))

def motorola():
    begin('StarTAC')
    # MG2-4D11 sheet. Size the lid from the hinge axis to the chin.
    skin('Rear casing','vulcan',0,0,-3.38,51.6,94,6.1,6,2.4,bottom=3.6,taper=.005)
    skin('Perimeter joint','hole',0,0,-.28,51.15,93.65,1.24,6,.55,bottom=3.6)
    skin('Key deck','ebony',0,0,1.12,51.78,93.55,3.58,6,1.5,bottom=3.6)
    skin('Battery recess','hole',0,-3,-6.36,44.2,67.4,1,3.7,.44)
    skin('Stepped pack','carbon',0,-3,-7.71,43,66.2,3.78,3.44,1.74,camber=-.49)
    for i in range(5):
        slab('Pack rib','vulcan',0,-10.3-3.46*i,-9.98,40.6,1.27,.62,.55,.25)
    slab('Latch recess','shadow',0,32,-6.55,12.5,7,.71,1.3,.31)
    slab('Battery catch','carbon',0,32,-7,10.4,3.41,1.4,1,.55)
    badge=put('Rear stamp',loc=(0,12.5,-10.16),rot=(0,pi,0))
    slab('Battery badge','vulcan',0,0,0,28.7,8,.58,1.6,.25,badge)
    printmark(badge,'StarTAC',0,0,.32,18.9,3.19,'d4bd8f','brand')
    for i in (-1,1):
        for yy in (-38.5,36):screw(22*i,yy,-6.47)
        slab('Charger','copper',9.8*i,-43.5,-6.41,2.28,2.65,.34,.32,.13)
    box('Display rim','shadow',0,15.8,3,40.4,28.41,.89,3.2,.38)
    box('Smoked glass','glass',0,15.8,3.44,39.6,27.65,.52,3.05,.22)
    lcd(0,17,3.72,32.8,19.55)
    mark('Ⓜ',-8.75,4.27,3.83,3.32,3.32,'e6dfc6')
    mark('MOTOROLA',1.91,4.31,3.83,17.5,2.13,'e6dfc6','brand')
    keypad(-3.85,6.73,13.95,2.99,12.05,5.3,'vulcan',r=.49)
    for j,row in enumerate([[('send','SND','70d3ad'),('end','END','df7e77'),('menu','FCN','e4c982'),('clear','CLR','eeeae4')],
                            [('recall','RCL','eeeae4'),('store','STO','eeeae4'),('power','PWR','eeeae4')]]):
        for i,(k,t,c) in enumerate(row):key(k,(i-(len(row)-1)/2)*10,-30.55-6.16*j,3.01,8.79,5.02,t,'vulcan',c,roundness=.49,small=True)
    drum('Mic','hole',-13.7,-41,2.96,.61,.23,axis='z')
    hinge_y=40.36
    reach=hinge_y+46.79
    lid=hinge(hinge_y,6.25,55,4.1,-2.445,'vulcan')
    lid=put('Full length flip',loc=(-.62,0,0),parent=lid)
    ear=reach-18.45
    def scoop(a,c):
        rho=(a/21.6)**2+((c+ear)/12.7)**2
        return 1.92*max(0,1-rho)**1.52
    # Recess only the inner surface. Keep the outside of the flip smooth.
    leaf=skin('Earpiece lid','ebony',0,-reach/2,1.02,50.36,reach,4.04,8.65,1.66,lid,
              bottom=3.82,top=1.65,detail=56)
    for v in leaf.data.vertices:
        if v.co.z<0:v.co.z+=scoop(v.co.x,v.co.y-reach/2)
    for i in (-1,1):
        skin('Flip edge','carbon',i*24.21,-42.2,-.85,1.73,69,2.68,.8,.67,lid,detail=10)
    slab('Chin catch','vulcan',0,-85.23,-1.61,8.6,1.97,2.74,.87,.41,lid)
    slab('Catch seat','shadow',-.62,-44.88,2.94,9.24,2.52,.28,1.14,.12)
    inside=put('Listening face',loc=(0,0,-1.04),rot=(pi,0,0),parent=lid)
    skin('Bowl liner','carbon',0,ear,.015,43.53,25.8,.18,12.8,.07,inside,
         dish=lambda a,c:-scoop(a,-c-ear),detail=44)
    for j in range(-2,3):
        for i in range(6-abs(j)):
            X=(i-(5-abs(j))/2)*3.17;Y=ear-2.8+j*1.95
            drum('Bore','hole',X,Y,.14-scoop(X,-Y),.67,.34,inside,'z')
    box('Inset plaque','vulcan',0,42.9,.18,26.9,7.3,.64,1.58,.29,inside)
    printmark(inside,'StarTAC',0,42.9,.54,18.4,3.13,'decca0','brand')
    box('Maker plaque','vulcan',0,18.3,.14,34.55,8.7,.5,1.54,.22,inside)
    printmark(inside,'Ⓜ',-12,18.3,.45,4.93,4.93,'d7c39d')
    printmark(inside,'MOTOROLA',3,18.3,.45,21.9,2.73,'decca0','brand')
    drum('Batwing medallion','vulcan',0,-43.15,3,6.7,.62,lid,'z')
    printmark(lid,'Ⓜ',0,-43.15,3.35,11.1,11.1,'b7b9b5')
    box('Status lamp','green',-16,-14,3.12,3.2,1.7,.53,.75,.19,lid)
    side(-25.58,18,-2.4)
    drum('Aerial base','vulcan',23.87,44,-2.12,3.59,7.8)
    rod=put('Telescopic aerial',motion=['antenna',44])
    drum('Chrome mast','silver',23.87,25.4,-2.12,.92,45.2,rod)
    drum('Grip','vulcan',23.87,56.69,-2.12,2.73,17.7,rod,end=2.35)
    drum('Stop collar','carbon',23.87,66.29,-2.12,2.6,1.77,rod)

def banana():
    radius=347.0
    travel=56.0
    begin('8110',radius)
    for title,mat,z,d,w,b in [('Back shell','vulcan',-5,9,47.58,3.93),('Parting line','hole',-.8,2.15,47.3,.8),('Housing','ebony',2.49,5.42,47.84,2.14)]:
        skin(title,mat,0,0,z,w,141,d,6,b,curve=True,top=4.65,bottom=1.34)
    back(40.7,102,-9.06,cy=-10,mat='carbon')
    skin('Crown','carbon',0,41.65,6.65,47.96,57.6,9.62,5.5,2.48,top=4.68,bottom=.37,curve=True)
    # A tangential window keeps the LCD plane optically flat across the bow.
    Y,Z,A=mount(35.4,11.68)
    panel=put('Faceplate',loc=(0,Y,Z),rot=(A,0,0))
    skin('Acoustic surround','ebony',0,1.9,.04,42.67,45.2,1.72,7,.73,panel,top=4.23,bottom=.68,waist=.026)
    for j in range(2):
        for i in (-1,0,1):
            slab('Sound slot','hole',i*3.3,20.34+j*2.1,1.09,1.39,1.39,.35,.68,.15,panel)
    skin('Satin escutcheon','nickel',0,-2.84,1.11,41,37.09,1.43,6.2,.61,panel,top=3.48,bottom=.71,waist=.035)
    skin('Dark lens','glass',0,-6.53,1.78,36.5,27.55,1.07,4,.47,panel,top=1.4,bottom=1,waist=.023)
    printmark(panel,'NOKIA',0,10.93,1.94,15.71,2.93,'151617','brand')
    # Local frame on the tangential panel
    global R
    saved=R;R=0
    lcd(0,-6.63,2.33,30.88,20.86,panel)
    R=saved
    skin('Dial pad','carbon',0,-18.9,5.58,43,64.2,1.55,4,.64,curve=True)
    for i in [-1,1]:
        skin('Slider track','trim',i*21.45,-28,5.61,1.06,75,.9,.45,.32,curve=True,detail=8)
        key('menu' if i<0 else 'clear',i*13.89,6.39,6.55,10.64,4.85,'━','ebony','79b2d3',tilt=.31*i,shape=.48*i)
        key('send' if i<0 else 'end',i*7.16,-5.73,6.57,10.93,5.08,'call' if i<0 else 'hang','ebony','77cfac' if i<0 else 'ea7564',tilt=-i*.06,shape=.39*i)
    key('up',0,6.02,6.58,10.1,5.29,'▲','ebony')
    key('down',0,.26,6.58,10.1,5.29,'▼','ebony')
    key('quick',16,.21,6.57,6.17,5.69,'hang','ebony','da7674',roundness=.5)
    key('erase',-16,.21,6.57,6.17,5.69,'C','ebony')
    keypad(-13.75,7.39,13.34,6.53,11.68,5.43,'ebony',tilt=.018,r=.29)
    pivot=put('Curved rail',motion=['arc',radius,travel],loc=(0,0,radius))
    cv=put('Moving microphone',parent=pivot,loc=(0,0,-radius))
    # The top edge lands immediately below the faceplate. The returns travel
    # concentrically with the shell and leave clearance for the soft keys.
    lip,chin=12.58,-70.5
    skin('Slider shell','carbon',0,(lip+chin)/2,9.92,48,lip-chin,3.74,2.7,1.15,cv,
         top=-.42,bottom=1.46,camber=.5,curve=True,detail=36)
    for i in (-1,1):
        skin('Hooked return','ebony',i*22.79,-28.82,6.34,2.38,78.75,6.44,1.12,1.02,cv,curve=True,detail=12)
    for j,width in enumerate((9.4,7.7)):
        skin('Thumb ridge','trim',0,6.54-2.35*j,12.43,width,.91,.74,.44,.31,cv,
             top=-.45,bottom=.45,curve=True,detail=10)
    grill(0,-63.3,12.38,3,3.82,1.44,1.44,cv)
    drum('Socket','vulcan',16.7,68,4.7,4.59,6.3)
    drum('Helical aerial','ebony',16.7,78,4.7,4.35,18.53,end=3.66)
    for j in range(2):drum('Mould line','vulcan',16.7,72.4+j*2.84,4.7,4.39,.82)
    side(-23.64,31,.65);power(-5.6,69.89,6.87)

def ericsson():
    begin('T28')
    for title,mat,z,d,w,b in [('Rear frame','pewter',-3.56,5.89,48.75,2.39),('Seam','shadow',-.93,1.83,48.19,.81),('Magnesium chassis','steel',1.12,4.98,48.73,2.08)]:
        skin(title,mat,0,0,z,w,96.9,d,4.2,b,waist=.026,top=1.22,bottom=.6)
    back(40.22,70,-5.41,mat='pewter',cy=-7)
    skin('Upper fairing','steel',0,26.7,4.91,48.48,43.48,3.95,4.1,1.88,top=1.33,waist=.02)
    skin('LCD hood','glass',0,16.91,6.69,41.96,24.42,1.15,3.57,.54,top=4,bottom=2,waist=.024)
    for i in [-1,0,1]:
        box('Diagonal sound slot','shadow',i*5.43,37.35,6.94,1.53,6.42+i*.85,.41,.76,.17,tilt=-.34)
    box('LED bezel','trim',.64,45.12,6.95,2.4,3.47,.44,1.16,.21,tilt=-.32)
    box('Status LED','green',.64,45.12,7.18,1.47,2.79,.36,.7,.15,tilt=-.32)
    drum('Ericsson emblem','navy',15.34,41.37,6.96,2.55,.54,axis='z')
    mark('ERICSSON',-2.45,25.05,7.34,16,2.24,'e2e3da','brand')
    for j in range(3):
        for x,y,z in [(7.9,24.15,7.39),(15.34,40.43,7.29)]:box('Three stripes','ink',x,y+j*.97,z,2.67,.67,.21,.29,.09,tilt=.34)
    lcd(0,14.83,7.21,36.5,13.61)
    for i in [-1,1]:
        key('send' if i<0 else 'end',i*11.97,1.15,4.17,16.81,4.38,'YES' if i<0 else 'NO','ebony','b3e0dc' if i<0 else 'efbbb3',tilt=i*.137,shape=.45*i,small=True)
        key('up' if i<0 else 'down',11.08*i,-5.48,3.77,9.34,4.08,'◀' if i<0 else '▶','ebony',tilt=i*.136)
    key('clear',0,-3.75,3.77,8.66,4.08,'C','ebony','f29a91')
    keypad(-11.61,7.18,15.34,3.76,11.21,4.24,'ebony',tilt=.044,r=.49)
    lid=hinge(-43.62,4.52,48.1,3.94,2.98,'pewter')
    # Independent centre wrap stays legible in either position.
    for j in [-1,1]:
        p=put('Hinge pad',loc=(0,0,3.94*j),rot=(0 if j==1 else pi,0,0),parent=lid)
        printmark(p,'T28s',0,0,.07,9.83,2.39,'ededed')
    skin('Active flip','steel',0,22.51,1.61,48,44.51,2.31,2.68,.99,lid,top=-2.75,bottom=.46,waist=.018,camber=.28)
    skin('Liner','pewter',0,22.58,.42,46.32,42.66,.76,2.99,.31,lid,top=-2.54,bottom=.38,waist=.018)
    for i in [-1,1]:
        box('Microphone slot','shadow',i*.94,32.91,3.11,.76,3.49,.26,.36,.1,lid,tilt=-.45)
        box('Inner slot','shadow',i*.94,32.91,-.03,.77,3.44,.22,.36,.09,lid,tilt=.45)
    box('Flip release','vulcan',-24.41,35,1.1,2.02,6.32,4.25,.96,.82,key='release')
    side(-24.43,17.53,-.54)
    skin('Aerial shoe','trim',-14.2,48.07,-.36,16.4,4.23,11.42,2,1.46)
    skin('Fin','vulcan',-14.19,63.11,-.35,13.83,28.74,9.24,3.5,2.71,taper=-.17,offset=.86,top=.49)
    skin('Antenna band','pewter',-14.5,50.92,-.34,16.1,3.13,9.53,1.4,.65)

def chrome():
    begin('8810')
    skin('Centre seal','shadow',0,0,-.17,44.54,106.13,5.29,6.2,1.91,waist=.019,top=2.17,bottom=2)
    skin('Rear frame','chrome',0,0,-4.55,45.1,107,8.21,6.26,3.17,top=2.18,bottom=1.92,waist=.016,camber=-.42)
    skin('Battery seal','trim',0,-17.23,-8.7,42.29,71.5,.61,4.9,.26,top=1.29,bottom=2.31)
    skin('Flush battery hatch','chrome',0,-17.26,-8.78,41.66,70.73,.8,4.71,.35,top=1.42,bottom=2.13,camber=-.29)
    badge=put('Etched emblem',loc=(0,9,-9.51),rot=(0,pi,0))
    printmark(badge,'NOKIA',0,0,.06,19.1,3.34,'747777','brand')
    box('Catch bevel','trim',0,-46.4,-9.51,11,4.76,.41,1.35,.16)
    box('Catch','silver',0,-46.4,-9.79,9.83,3.77,.51,1.11,.22)
    skin('Key surround','silver',0,0,1.38,44.95,106.45,5.71,6,2.28,waist=.021,top=2.05,bottom=2)
    skin('Polished shoulders','chrome',0,26.8,5.09,44.61,53.32,6.12,5,2.48,waist=.025,top=2.2,camber=.68)
    skin('Sculpted face','chrome',0,19.53,7.95,34.35,66.79,1.98,6,.91,top=1.94,bottom=2.8,waist=.078,camber=.31)
    box('Vertical slot','alloy',0,43.8,9.32,2.33,11.26,.44,1.15,.21)
    for j in [-1,1]:drum('Sound port','hole',0,43.77+j*2.06,9.52,.74,.32,axis='z')
    mark('NOKIA',0,33.31,9.42,13.9,2.55,'15191c','brand')
    skin('Window rim','silver',0,15.74,9.39,33.97,27.14,.98,3.79,.45,top=.71,bottom=.92,waist=.014)
    lcd(0,15.69,9.9,30.72,22.96)
    for i in [-1,1]:
        key('menu' if i<0 else 'clear',i*12.08,-3.53,9.22,10.49,4.31,'━','bright','225674',tilt=.31*i,shape=.34*i)
        key('send' if i<0 else 'end',i*10.93,-9.46,9.23,10.39,4.35,'call' if i<0 else 'hang','silver','146843' if i<0 else '97253c',tilt=.35*i,shape=.4*i)
        key('up' if i>0 else 'down',0,-6.36+i*2.88,9.33,8.1,4.95,'▲' if i>0 else '▼','bright','171b20')
    for n,k in enumerate('123456789*0#'):
        i=n%3-1
        key(k,12*i,-18.44-6.28*(n//3)+abs(i)*.85,4.4,10.27,4.74,mat='bright',ink='191c21',tilt=.145*i,roundness=.29,shape=i*.22)
    lid=put('Slide',motion=['slide',33.1])
    # Relief in the middle of the lip clears the two handset keys.
    skin('Drawn chrome slider','chrome',0,-26.98,6.83,44.48,53.01,3.65,4.31,1.73,lid,top=.29,bottom=2.29,waist=.017,camber=1.13,
         dish=lambda x,y:-.63*(x/22)**4)
    for i in [-1,1]:
        skin('Flank','chrome',20.84*i,-26.73,6,3.34,49.98,6.51,1.63,1.37,lid,taper=.013,camber=.23,detail=14)
    # Trim top of slider mesh into a U, smoothly meeting the bright rails
    face=next(o for o in lid.children if o.name.startswith('Drawn chrome'))
    for v in face.data.vertices:
        u=min(1,abs(v.co.x)/21)
        v.co.y-=14.45*(1-u**8)*max(0,(v.co.y/26.51+1)*.5)**1.75
    for j in range(2):skin('Thumb ledge','silver',0,-19.8-j*1.57,9.95,11-2.8*j,1.16,.76,.52,.29,lid,top=-.86,bottom=.86,detail=10)
    box('Microphone','hole',0,-47.21,9.89,.99,2.83,.27,.49,.12,lid)
    box('Infrared port','glass',22.92,30,-1.4,.62,11.59,4.55,.27,.22)
    side(-22.66,29,-1.01);power(0,53.14,0)

def communicator():
    begin('9000')
    skin('Lower housing','ebony',0,0,-10.34,172.86,64,16.8,10.15,4.48,top=1.49,bottom=1.76,waist=.003,camber=-.57)
    skin('Keyboard rim','shadow',0,-.48,-2.42,171.88,62.6,2.67,9.5,1.2,top=1.13,bottom=1.52)
    skin('Keyboard deck','graphite',0,-.87,-1.44,170.67,60.54,1.83,9,.82,top=1,bottom=1.37)


    # The antenna occupies the upper left in phone mode and swings upright in desk mode.
    lid=hinge(29.18,1.99,143.35,4.74,-2.76,'carbon')
    skin('Lid','graphite',0,-29.18,6.64,172.88,63.93,15.36,10.32,4.34,lid,top=1.49,bottom=1.65,waist=.003)
    skin('Inner bezel','ebony',0,-30.64,-.45,171.5,60.49,1.68,9.02,.79,lid,top=.84,bottom=1.51)
    inner=put('Writing display',loc=(0,-29.81,-1.27),rot=(pi,0,0),parent=lid)
    skin('Monitor surround','graphite',0,0,.06,169,59,.75,9,.33,inner,top=1.67,bottom=1)
    lcd(0,2.22,.58,117,36.57,inner,True)
    printmark(inner,'NOKIA',0,-21.72,.56,20.1,3.19,'dedfd9','brand')
    for i in [-1,1]:
        for j in [-1,1]:drum('Buffer','carbon',i*70.86,22.09*j,.53,3.37,.52,inner,'z')
        key('fn'+str(i),-74.45,5.79*i,.53,8.42,7.31,'▲' if i>0 else '▼','vulcan','efeee9',inner,roundness=.34)
    for j,k in enumerate(['Save','New','Del','Esc']):
        key('fn'+k,73.38,16.07-j*9.47,.51,11.92,5.89,'','vulcan','a9d4ee',inner)
        box('Guide','vulcan',63.22,16.07-j*9.47,.47,4.21,.66,.33,.26,.15,inner)
    def row(y,labels,x1,x2,h,mt):
        for j,item in enumerate(labels):
            w=(x2-x1)/len(labels);x=x1+w*(j+.5)
            fun=mt=='navy' and j not in (0,len(labels)-1)
            key('type'+item,x,y,-.42,w-1.59,h,item,'navy' if fun else 'carbon' if mt=='navy' else mt,roundness=.49 if fun else .25,small=len(item)>1)
    row(19.08,['Help','Tel','Fax','SMS','Internet','Contacts','Notes','Calendar','System','Esc'],-81,81,5.59,'navy')
    row(10.59,['`']+list('1234567890')+['Del'],-81,81,6.16,'slate')
    row(2.23,['Tab']+list('QWERTYUIOP'),-81,67.54,6.13,'slate')
    row(-5.98,['Caps']+list('ASDFGHJKL')+[':'],-81,67.54,6.13,'slate')
    key('type↵',74,-1.85,-.42,11.66,14.36,'↵','carbon',roundness=.13,small=True)
    row(-14.13,['Shift']+list('ZXCVBNM')+[','],-81,46.34,6.17,'slate')
    row(-22.41,['Ctrl','Fn','/'],-81,-33.54,5.74,'carbon')
    key('typeSpace',-8.77,-22.41,-.42,45.78,5.74,' ','slate',roundness=.32)
    row(-22.41,['.','?'],15.74,46.34,5.74,'slate')
    for i,(u,v) in enumerate([(-11,0),(0,4.28),(11,0),(0,-4.28)]):
        key('type'+'←↑→↓'[i],u+64.27,v-18.09,-.42,10.6 if not u else 7.1,5.55 if not u else 9.12,'◀▲▶▼'[i],'carbon',roundness=.4,small=bool(u))
    # The phone and keyboard share the same deck. The display leaf carries
    # the aerial, which parks at the top left when the underside faces us.
    skin('Rear hatch','ebony',-20,-29.18,14.41,114,56,1.61,6,.73,lid,top=1,bottom=1)
    for j in range(6):slab('Rear vent','shadow',60,-35+j*2.4,14.37,20,.91,.59,.42,.24,lid)
    phone=put('Telephone',loc=(0,0,-18.29),rot=(pi,0,-pi/2))
    skin('Phone shell','graphite',0,0,-.33,62.4,171,3.59,9,1.7,phone,top=1.65,bottom=1.65)
    box('Earpiece','ebony',0,69.2,1.6,21,8.11,.63,4,.31,phone)
    for j in [-1,1]:grill(0,69.2+j*1.53,1.99,5,2.88,1.61,1.61,phone)
    key('power',20.71,69.28,1.62,8.32,8.32,'⏻','vulcan','a9aca8',phone,roundness=.498)
    skin('Nokia lens','glass',0,31.45,1.74,50,48.42,1.49,7,.69,phone,top=3.41,bottom=2,waist=.026)
    printmark(phone,'NOKIA',0,50.45,2.58,18.94,3.41,'eeede5','brand')
    lcd(0,30.55,2.6,41.34,28.17,phone)
    for i in [-1,1]:
        key('menu' if i<0 else 'clear',i*17.64,3.24,1.61,12.55,6.33,'━','ebony','95c8d7',phone,tilt=.21*i,shape=.27*i)
        key('send' if i<0 else 'end',i*17.79,-10.36,1.61,12.6,6.76,'call' if i<0 else 'End','ebony','6da590' if i<0 else 'ed7971',phone,tilt=.14*i,small=i>0)
        key('up' if i>0 else 'down',0,-3.78+i*4.68,1.61,13,6.51,'▲' if i>0 else '▼','ebony','eeeede',phone,roundness=.28)
    keypad(-23.01,11.14,16.95,1.57,15.35,7.55,'carbon','f5f3e5',phone,tilt=.019,r=.22)
    box('Microphone','shadow',0,-70,1.54,9.36,1.33,.32,.61,.12,phone)
    # Long-edge I/O panel on the exposed edge of the lower housing.
    edge=put('Peripheral bay',loc=(0,-32,-9.1),rot=(pi/2,0,0))
    box('Infrared lens','ir',43,0,0,22,7.21,1.42,1.72,.61,edge)
    box('Socket bezel','alloy',0,0,.13,23.81,7.81,1.19,1.24,.49,edge)
    box('Serial connector','hole',0,0,.79,21.1,5.74,.61,.97,.27,edge)
    for i in range(14):box('Pin','copper',(i-6.5)*1.36,0,1.14,.63,2.68,.33,.27,.11,edge)
    drum('Power jack','hole',-17.4,0,.51,2.87,.89,edge,'z')
    drum('Jack centre','silver',-17.4,0,1,.73,.33,edge,'z')
    box('Release latch','vulcan',-48,0,.31,16,6.31,1.56,2,.74,edge)
    for j in range(-4,5):box('Grip','trim',-48+1.42*j,0,1.14,.63,5,.51,.31,.21,edge)
    drum('Pivot','vulcan',86.05,-53.65,6.6,5.83,12.17,lid,'x')
    stalk=put('Swing aerial',loc=(91.45,-53.65,6.6),parent=lid,motion=['swing',-pi/2])
    drum('Collar','carbon',4,0,0,5.56,9,stalk,'x')
    drum('Aerial','vulcan',21.8,0,0,5.17,27.65,stalk,'x',3.36)
    for j in (9,12):drum('Band','ebony',j,0,0,5.23,.86,stalk,'x')
material('nickel','b6af9d',.42,.32)
material('steel','525d6d',.37,.28)
material('graphite','424449',.42,.07)
material('ir','32171d',.16,.32)
motorola();banana();ericsson();chrome();communicator()
exec(Path('export.py').read_text())
