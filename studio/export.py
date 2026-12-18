# Run by handsets.py. Compact lossless hierarchy, quantized positions to .01 mm.
def enc(data,dtype):return base64.b64encode(np.asarray(data,dtype=dtype).tobytes()).decode()
for name,ls in models.items():
    keys={o:i for i,(o,props) in enumerate(ls)}
    tree=[]
    for o,props in ls:
        item=dict(p=keys.get(o.parent,-1),a=[round(a,6) for a in (*o.location,*o.rotation_euler)],**props)
        if o.type=='MESH':
            d=o.data;d.calc_loop_triangles()
            v=np.empty(3*len(d.vertices),'f');d.vertices.foreach_get('co',v)
            n=np.empty_like(v);d.vertices.foreach_get('normal',n)
            ii=np.empty(3*len(d.loop_triangles),'i');d.loop_triangles.foreach_get('vertices',ii)
            item.update(m=d.materials[0].name,v=enc(np.rint(v*100),'<i2'),n=enc(np.rint(n*127),'i1'),i=enc(ii,'<u2'))
        tree.append(item)
    raw=json.dumps(tree,separators=(',',':')).encode()
    Path('../'+name+'.js').write_text("DATA['"+name+"']='"+base64.b64encode(gzip.compress(raw,6,mtime=0)).decode()+"';\n")
    print(name,len(tree),len(raw),flush=True)
Path('../materials.js').write_text('const palette='+json.dumps({k:[*[round(a,5) for a in v.diffuse_color[:3]],round(v.roughness,3),round(v.metallic,3)] for k,v in mats.items()})+';\n')
for j,(name,ls) in enumerate(models.items()):
    root=ls[0][0];root.location.x=(j-(len(models)-1)/2)*210
    for obj,props in ls:
        if 'motion' not in props:continue
        kind,*p=props['motion']
        obj.keyframe_insert('location',frame=1);obj.keyframe_insert('rotation_euler',frame=1)
        if kind=='arc':obj.rotation_euler.x=-p[1]/p[0]
        if kind=='slide':obj.location.y-=p[0]
        if kind=='swing':obj.rotation_euler.z=p[0]
        if kind=='hinge':obj.rotation_euler.x=p[0]
        if kind=='antenna':obj.location.y+=p[0]
        obj.keyframe_insert('location',frame=42);obj.keyframe_insert('rotation_euler',frame=42)
scene.frame_end=42;scene.frame_set(42)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_distance=790
            area.spaces.active.shading.color_type='MATERIAL'
scene.render.fps=30
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Cabinet-IV.blend'),compress=True)
