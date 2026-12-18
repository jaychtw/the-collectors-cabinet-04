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
