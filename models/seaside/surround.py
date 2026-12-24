"""Extend the original stage in a separate process. Run with factory startup."""
from pathlib import Path
import os
from mathutils import Matrix
root=Path(__file__).resolve().parent
# Keep the original editable camera study untouched.
wrap_room=True
exec((root/'build.py').read_text().split("exec((R/'end.py')")[0])
def attach(prefix,x,y,angle,start):
 t=Matrix.Translation((x,y,0)) @ Matrix.Rotation(angle,4,'Z')
 for o in list(col.objects)[start:]:
  o.matrix_world=t@o.matrix_basis
def repeat(source,x,y,theta,dx=0,dy=0,keep=lambda o:True):
 t=Matrix.Translation((x,y,0)) @ Matrix.Rotation(theta,4,'Z') @ Matrix.Translation((-dx,-dy,0))
 for o in list(source):
  if not keep(o):continue
  c=o.copy();col.objects.link(c);c.matrix_world=t@o.matrix_basis
group('11 | Salon return • entry and lounge')
src=list(S.collection.children)
def part(name):return next(o for o in src[0].objects if o.name==name)
# The second window opens onto the adjoining stretch of waterfront.
# Extend wall trim to meet the adjoining wall, including the second bay.
b.context.view_layer.update()
for o in src[0].objects:
 if o.name.startswith('Cornice'):
  if o.dimensions.y>1:
   o.location.y=-5;o.scale.y=10/6.6
  else:
   o.location.x=4;o.scale.x=8/6
part('Window wall.001').location.y=-3.95
part('Window wall.001').scale.y=2.64/5.37
repeat(src[0].objects,0,-4.59,0,keep=lambda o:not o.name.startswith(('Window wall','Ceiling','North return','Cornice')))
box('Outer jamb',-.092,-8.69,1.5,.184,2.94,3.0,wall,0)
part('Ceiling').location=(4,-5,3.0);part('Ceiling').scale=(1.35,1.32,1)
part('North return').location=(8,-5,1.5);part('North return').scale.y=1.31
box('Back wall',4,-10.1,1.5,8,.2,3,wall)
box('Continuation',7,-.094,1.5,2,.17,3,wall)
for i in range(29):
 for j in range(36):
  if i<19 and j<18:continue
  box('Travertine check',.14+i*.28,-.14-j*.28,-.01,.278,.278,.02,floor[(i+j)%2],.002)
box('Subfloor',4,-5,-.065,8.1,10.2,.081,grout,0)
# Local wall modules have +X right, -Y towards the room.
def panel(width):
 box('Seafoam panelling',width*.5,-.021,.536,width,.041,1.072,sage[2])
 for k in range(round(width/.168)):
  box('Reeding',(k+.5)*.168,-.047,.549,.012,.014,.938,sage[0])
 for z,h,d,m in [(.065,.13,.073,oak),(1.041,.038,.072,trim),(1.09,.064,.087,rail),(2.823,.054,.064,rail),(2.89,.091,.098,trim)]:
  box('Moulding',width*.5,-d/2,z,width,d,h,m,.008)
def printframe(x,z,size,color):
 box('Gallery frame',x,-.041,z,.78*size,.078,size,rail,.017)
 box('Mount',x,-.082,z,.708*size,.015,.928*size,ivory)
 box('Paper',x,-.094,z,.601*size,.012,.818*size,color)
 cyl(x,-.104,z+.06*size,.232*size,.014,ivory,front,36)
 paw(x,-.125,z+.06*size,.67*size)
 label(x,-.114,z-.286*size,'PET   SPA',size*.061)
def paw(x,y,z,s):
 ball(x,y,z-.064*s,.112*s,gold,(1.14,.24,.85))
 for j in [-1.5,-.5,.5,1.5]:
  ball(x+j*.088*s,y,z+(.132-.045*abs(j))*s,.043*s,gold,(.9,.57,1.25))
def lamp(x):
 box('Sconce plate',x,-.023,1.91,.093,.048,.241,gold,.016)
 cyl(x,-.129,1.867,.014,.21,gold,front)
 ball(x,-.218,1.936,.092,lit)
 cyl(x,-.218,1.865,.069,.043,gold)
 light('Warm pool','POINT',(x,-.249,1.97),13,'FFCE94',.147)
def bench(x):
 box('Settee',x,-.353,.334,2.26,.666,.29,oak,.055)
 for j in [-1,1]:
  for k in [-.139,-.539]:cyl(x+j*.945,k,.117,.047,.234,gold)
  box('Bolster',x+j*1.076,-.362,.599,.158,.663,.456,pots[2],.071)
  box('Seat',x+j*.498,-.402,.534,.992,.56,.19,towels[4],.084)
  box('Backrest',x+j*.501,-.162,.816,1.003,.241,.762,towels[4],.097)
  box('Cushion',x+j*.731,-.373,.851,.446,.171,.432,towels[2],.08,(-.215,.13*j,0))
def cabinet(x):
 box('Toe kick',x,-.244,.044,1.79,.424,.088,walnut,.006)
 box('Cupboard',x,-.25,.531,1.86,.50,.944,rail,.016)
 box('Counter',x,-.292,1.018,1.947,.605,.069,stone,.022)
 for i in [-1.5,-.5,.5,1.5]:
  door(x+.45*i,.51,.435,.807,[-1 if i>0 else 1])
 for z in [1.456,1.886]:
  box('Display shelf',x,-.126,z,1.882,.266,.038,rail,.014)
  for j in [-1,1]:
   cyl(x+j*.742,-.103,z-.054,.014,.19,gold,front)
  for k in range(9):
   bottle(x-.663+.164*k,-.143,z+.019,.222+.044*(k%3),pots[(k//3+int(z*2))%5],k%2==0,.219)
 for i in range(3):fold(x-.477,-.28,1.0525+i*.094,.579,.353,.094,towels[2-i])
 for k in range(3):bottle(x+.224+.187*k,-.272,1.052,.245+.053*k,pots[k],True,.264)
def entry(x):
 for d,w,m in [(.143,.821,rail),(.164,.756,sage[2]),(.179,.672,sage[1])]:
  box('Entrance',x,-d,1.026,w*2,.057,2.052,m,.019)
  cyl(x,-d,2.03,w,.055,m,front,64)
 arc(x,-.216,2.03,.693,.686,ivory,.016)
 for j in [-1,1]:
  box('Door jamb',x+.695*j,-.222,1.019,.038,.037,2.038,trim)
  box('Door panel',x+.344*j,-.22,.471,.568,.034,.728,sage[4],.017)
  cyl(x+.115*j,-.304,1.016,.018,.265,gold)
  for h in [.907,1.123]:cyl(x+.115*j,-.261,h,.015,.097,gold,front)
 box('Door seam',x,-.214,1.331,.009,.012,2.664,bronze)
 for r,c in [(.48,gold),(.455,ivory)]:
  cyl(x,-.243+.035*(r-.48),1.839,r,.041+( .48-r),c,front,64)
 paw(x,-.296,1.896,1.176)
 label(x,-.281,1.593,'M E L L O W',.068)
start=len(col.objects);panel(8);entry(4.04);bench(1.699);cabinet(6.408)
for j in range(3):printframe(1.061+j*.636,1.884,.69,pots[j])
for x in [.368,3.014,5.107]:lamp(x)
attach('south',8,-10,pi,start)
start=len(col.objects);panel(9.78);bench(4.977);cabinet(1.59);cabinet(8.309)
for i in range(3):printframe(4.18+.797*i,1.927,.823,pots[3-i])
for x in [3.151,6.762]:lamp(x)
attach('east',7.95,-.21,-pi/2,start)
# Stock the opposite side and the wall between the bays.
for x,y,ang in [(0,-3.992,pi/2),(0,-8.46,pi/2),(5.056,-.237,0)]:
 start=len(col.objects);cabinet(0)
 # The tiled wall has no clearance between the two floor-to-ceiling cabinets.
 if ang:
  for t in ([1] if y < -8 else [-1,1]):lamp(1.117*t)
 attach('retail',x,y,ang,start)
repeat(linen_press,6.812,-.137,0,3.355,0,keep=lambda o:not o.name.startswith('Cedar liner'))
box('Cedar liner',6.812,-.20,1.4,1.32,.044,2.8,walnut)
for i,(h,m) in enumerate([(.31,pots[2]),(.254,olive),(.347,pots[4])]):
 bottle(6.45+i*.36,-.418,1.9405,h,m,False,.35)
for x,y in [(1.74,-7.914),(5.97,-7.69),(6.539,-4.176)]:
 cyl(x,y,2.703,.009,.497,bronze)
 turn('Ceramic shade',x,y,2.347,[(.224,0),(.174,.131),(.066,.183),(.045,.214)],sage[3])
 ball(x,y,2.337,.059,lit)
 light('Pendant light','POINT',(x,y,2.237),28,'FFE3BE',.161)
light('Bay fill','AREA',(-.219,-6.263,1.54),65,'FFF2D9',1.7,(4,-5.589,.76))
light('Entry fill','AREA',(4.019,-5.46,2.783),93,'FFE9D8',3.15,(4,-9.759,.793))
light('Shelf fill','AREA',(3.391,-4.834,2.614),76,'FFEBD5',2.733,(7.771,-4,.956))
exec((root/'end.py').read_text().split('b.ops.wm.save_as_mainfile')[0])
# Detail cameras for checking the framing independently of the game camera.
for name,bearing,lens in [('01 | Harbour',43.6,103),('02 | Beacon',100.6,61)]:
 detailCamera=obj(name,b.data.cameras.new(name),cam.location)
 detailCamera.rotation_euler=(pi/2,0,rad(bearing))
 detailCamera.data.lens=lens
 detailCamera.data.clip_end=350
b.ops.wm.save_as_mainfile(filepath=str(root/'Orbit.blend'),compress=True)
