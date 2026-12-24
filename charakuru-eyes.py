"""Run inside Blender after bind-pets.py --prepare. Keep Charakuru external."""
import bpy, runpy, json, sys
from pathlib import Path
work, plugin = map(Path,sys.argv[sys.argv.index('--')+1:])
kit = runpy.run_path(str(plugin / 'scripts/expression-gaze.py'))
result = {}
for name, data in json.loads((work/'sockets.json').read_text()).items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y,z in data],[],[])
    obj=bpy.data.objects.new(name,mesh)
    spec=kit['plan'](obj,range(len(data)),midline_x=0,depth=.85)
    targets={}
    for yaw,pitch in [(0,0),(-1,0),(1,0),(0,-1),(0,1)]:
        points=kit['turned_points'](obj,spec,yaw,pitch)
        assert len(points)==len(data)
        for side in ('left','right'):
            targets.setdefault(side,[]).append(kit['turn'](side,yaw,pitch,spec['range']))
    eyes={}
    for side in targets:
        x,y,z=spec[side]['pivot']
        eyes[side]=dict(pivot=[x,z,-y],angles=targets[side],radius=spec['depth']*spec[side]['width'])
    result[name]=dict(eyes=eyes,source='Charakuru 2.0 expression-gaze',input=spec['range']['input'])
    print(name,[(k,round(v['radius'],4)) for k,v in eyes.items()])
(work/'gaze.json').write_text(json.dumps(result))
