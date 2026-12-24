"""Build the mobile LOD of the salon. Coordinates are relative to the hero camera, Y up."""
import bpy as b, json, struct, math
from pathlib import Path
from array import array
s=b.context.scene
view=s.camera.matrix_world.inverted()
binary=bytearray()
data=dict(asset=dict(version="2.0",generator="Riviera | Web LOD"),scene=0,scenes=[{"nodes":[]}],nodes=[],meshes=[],materials=[dict(name='Daylight',doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.67))],bufferViews=[],accessors=[])
def storage(stream,kind,typ,width,**kwargs):
 i=len(data['accessors'])
 while len(binary)%4:binary.append(0)
 data['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(stream)*stream.itemsize))
 binary.extend(stream.tobytes())
 data['accessors'].append(dict(bufferView=i,componentType=kind,type=typ,count=len(stream)//width,**kwargs))
 return i
for coll in s.collection.children:
 # The game places the two baked views behind its physical window frames.
 if Path(b.data.filepath).stem=='Orbit' and coll.name.startswith('09 |'):continue
 pos=array('f');col=array('B');idx=array('I')
 for o in coll.objects:
  if o.type!='MESH' or o.get('bakeOnly') or max(o.dimensions)<.052:continue
  M=view @ o.matrix_world
  vs=o.data.vertices
  base=len(pos)//3
  tint=[max(0,min(255,round(c*255))) for c in o.active_material.diffuse_color[:3]]
  def vertex(i):
   pos.extend(M@vs[i].co);col.extend(tint);col.append(255)
  # Reduce radial tessellation on turned fittings and rolls. The
  # per-loop bevels, thread, lettering and reflections live in the bake.
  sides=len(o.data.polygons[-1].vertices)
  if sides>=16:
   rings=len(vs)//sides;step=2 if max(o.dimensions)>.38 else 4
   rows=list(range(0,rings,3 if rings>=14 else 1))
   if rows[-1]!=rings-1:rows.append(rings-1)
   n=sides//step
   for row,r in enumerate(rows):
    for k in range(n):
     vertex(r*sides+k*step)
     if row:
      a=base+(row-1)*n+k;c=base+(row-1)*n+(k+1)%n
      idx.extend((a,c,a+n,c,c+n,a+n))
   last=base+n*(len(rows)-1)
   for k in range(1,n-1):idx.extend((base,base+k+1,base+k,last,last+k,last+k+1))
  else:
   for i in range(len(vs)):vertex(i)
   for tri in o.data.loop_triangles:idx.extend(base+j for j in tri.vertices)
 # Keep the tiny bouquet on the indoor side of the view. Its stems and
 # petals are already in the room bake, so a single patch covers the bunch.
 if coll.name.startswith('08 |') and Path(b.data.filepath).stem=='Orbit':
  from mathutils import Vector
  vase=next(o for o in coll.objects if o.name.startswith('Bud vase') and o.location.y < -1)
  base=len(pos)//3
  for x,z in [(-.095,.09),(.095,.09),(.095,.277),(-.095,.277)]:
   pos.extend(view @ (vase.location+Vector((x*.77,x*.64,z))))
   col.extend((255,255,255,255))
  idx.extend((base,base+1,base+2,base,base+2,base+3))
 if not pos:continue
 p=storage(pos,5126,'VEC3',3,min=[min(pos[j::3]) for j in range(3)],max=[max(pos[j::3]) for j in range(3)])
 c=storage(col,5121,'VEC4',4,normalized=True)
 i=storage(array('H',idx),5123,'SCALAR',1) if max(idx)<65536 else storage(idx,5125,'SCALAR',1)
 data['meshes'].append(dict(name=coll.name,primitives=[dict(attributes=dict(POSITION=p,COLOR_0=c),indices=i,material=0)]))
 data['scenes'][0]['nodes'].append(len(data['nodes']))
 data['nodes'].append(dict(name=coll.name,mesh=len(data['meshes'])-1))
 print(coll.name,len(pos)//3,len(idx)//3)
while len(binary)%4:binary.append(0)
data['buffers']=[dict(byteLength=len(binary))]
data['scenes'][0]['extras']=dict(fx=s.camera.data.lens/s.camera.data.sensor_width,aspect=1456/816,shift=s.camera.data.shift_y)
header=json.dumps(data,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
Path('orbit.glb' if Path(b.data.filepath).stem=='Orbit' else 'salon.glb').write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(header)+len(binary),len(header),0x4e4f534a)+header+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
print('Reopened scene',s.name,len(s.objects),'objects',len(s.collection.children),'collections')
