"""Headless validation of the saved .blend and the exported interactive parts."""
import json
from pathlib import Path
import base64, gzip
import bpy

scene = bpy.context.scene
expected = {'StarTAC': {'hinge','antenna'}, '8110': {'arc'}, 'T28': {'hinge'},
            '8810': {'slide'}, '9000': {'swing','hinge'}}
assert set(c.name for c in scene.collection.children) == set(expected)
for model,motions in expected.items():
    objects = list(bpy.data.collections[model].objects)
    browser = Path(bpy.data.filepath).parents[1] / (model+'.js')
    entries = json.loads(gzip.decompress(base64.b64decode(browser.read_text().split("='",1)[1].split("'")[0])))
    keys = [o['key'] for o in objects if 'key' in o]
    assert set('123456789*0#').issubset(keys)
    assert len(keys)==len(set(keys)), (model,keys)
    assert sorted(keys)==sorted(row['key'] for row in entries if 'key' in row)
    assert sum('panel' in ob for ob in objects) == (2 if model=='9000' else 1)
    parts = [ob for ob in objects if 'motion' in ob]
    assert {json.loads(ob['motion'])[0] for ob in parts} == motions
    scene.frame_set(1)
    closed = [o.matrix_local.copy() for o in parts]
    scene.frame_set(42)
    for i,ob in enumerate(parts):
        assert ob.matrix_local != closed[i], ob.name
    print(model, len(keys), 'keys,', len(parts), 'animated assemblies')
print('Master verified')

# Test physical occlusion independently of camera framing and UI state.
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def tree(ob):
    mesh=ob.data
    return BVHTree.FromPolygons([ob.matrix_world @ v.co for v in mesh.vertices],
                                [p.vertices[:] for p in mesh.polygons])

def closure(model, shell, outside, total):
    objs=bpy.data.collections[model].objects
    keys=[o for o in objs if 'key' in o and o['key'] not in outside]
    assert len(keys)==total
    front=Vector((0,0,1))
    directions=[front]+[Vector(v).normalized() for v in
                       [(.62,0,1),(-.62,0,1),(0,.35,1),(0,-.35,1)]]
    scene.frame_set(1)
    cover=tree(objs[shell])
    for ob in keys:
        points=[ob.matrix_world@v.co for v in ob.data.vertices if v.co.z>=0]
        for direction in directions:
            misses=[p for p in points if cover.ray_cast(p,direction)[0] is None]
            assert not misses,(model,ob.name,tuple(direction),len(misses))
    scene.frame_set(42)
    cover=tree(objs[shell])
    for ob in keys:
        for v in ob.data.vertices:
            if v.co.z>=0:
                assert cover.ray_cast(ob.matrix_world@v.co,front)[0] is None,(model,ob.name,'blocked when open')
    # Keycaps and their wells stay fixed during the entire movement.
    caps=[(o.name,tree(o)) for o in keys]
    for frame in range(1,43):
        scene.frame_set(frame)
        cover=tree(objs[shell])
        for name,cap in caps:
            assert not cover.overlap(cap),(model,name,frame,'interference')
    print(model, total,'front keys covered at five angles, unobstructed open, 42 frames clear')
closure('StarTAC','Earpiece lid',{'vol+','vol-'},19)
closure('8110','Slider shell',{'power','vol+','vol-'},20)
