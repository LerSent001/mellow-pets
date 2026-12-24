"""Blender 4.2, from this folder: Blender -b --factory-startup -P build.py"""
import bpy as b, math, random, os, sys
from math import pi, sin, cos, radians as rad
from mathutils import Vector
from pathlib import Path
R=Path(__file__).resolve().parent
rnd=random.Random(43)
startup=b.context.scene
S=b.data.scenes.new("Riviera • Pet Spa")
b.context.window.scene=S
if startup.name=='Scene' and set(startup.objects.keys())=={'Camera','Light','Cube'} and not b.data.filepath:b.data.scenes.remove(startup)
S.render.engine='CYCLES'
S.render.resolution_x=2184;S.render.resolution_y=1224;S.render.resolution_percentage=100
S.cycles.samples=48; S.cycles.use_denoising=True
S.cycles.max_bounces=7;S.cycles.diffuse_bounces=4;S.cycles.sample_clamp_indirect=4
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
S.view_settings.exposure=.05
def group(name):
 global col
 col=b.data.collections.new(name);S.collection.children.link(col)
def obj(name,data,pos=(0,0,0),mat=None,rot=None):
 o=b.data.objects.new(name,data);col.objects.link(o);o.location=pos
 if mat:data.materials.append(mat)
 if rot:o.rotation_euler=rot
 return o
def geo(name,vs,fs,p,m,r=None,bevel=0):
 d=b.data.meshes.new(name);d.from_pydata(vs,[],fs);d.update()
 o=obj(name,d,p,m,r)
 if bevel:
  mod=o.modifiers.new('Soft edge','BEVEL');mod.width=bevel;mod.segments=3;mod.harden_normals=True
 return o
def rgb(s):
 return [((int(s[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]+[1]
def mat(name,color,rough=.48,metal=0,tex=None,emit=0):
 m=b.data.materials.new(name);m.use_nodes=True;m.diffuse_color=rgb(color)
 nt=m.node_tree;n=nt.nodes;link=nt.links.new;bs=n.get('Principled BSDF');ii=bs.inputs
 ii['Base Color'].default_value=m.diffuse_color; ii['Roughness'].default_value=rough;ii['Metallic'].default_value=metal
 if emit:ii['Emission Color'].default_value=m.diffuse_color;ii['Emission Strength'].default_value=emit
 if tex:
  coord=n.new('ShaderNodeTexCoord');coord.location=(-1070,100)
  vec=n.new('ShaderNodeVectorMath');vec.operation='MULTIPLY';vec.location=(-865,100)
  link(coord.outputs['Object'],vec.inputs[0]);vec.inputs[1].default_value=tex[0]
  noise=n.new('ShaderNodeTexNoise');noise.location=(-665,100)
  noise.inputs['Scale'].default_value=1;noise.inputs['Detail'].default_value=4;noise.inputs['Roughness'].default_value=.63;noise.inputs['Distortion'].default_value=.34
  link(vec.outputs[0],noise.inputs[0])
  ramp=n.new('ShaderNodeValToRGB');ramp.location=(-435,240);link(noise.outputs['Fac'],ramp.inputs[0])
  for i,f in enumerate([1-tex[1],1+tex[1]]):
   e=ramp.color_ramp.elements[i];e.position=.21+.55*i;e.color=[v*f for v in m.diffuse_color[:3]]+[1]
  link(ramp.outputs[0],ii['Base Color'])
  bump=n.new('ShaderNodeBump');bump.location=(-330,-65);bump.inputs['Strength'].default_value=tex[2];bump.inputs['Distance'].default_value=tex[3]
  link(noise.outputs['Fac'],bump.inputs['Height']);link(bump.outputs[0],ii['Normal'])
 return m
def wood(name,color,h=False):return mat(name,color,.37,0,((3,47,84) if h else (75,50,3),.32,.17,.002))
oak=wood('Oak • quarter cut','DBA171');rail=wood('Oak • rails','DC9E6E',True);honey=wood('Oiled cedar','BA754A',True);walnut=wood('Cedar back','A66442');trim=wood('Maple','F0C297',True)
ivory=mat('Warm enamel','FFF1D8',.36);wall=mat('Limewash','F5D9C2',.76,0,((9,9,9),.08,.14,.004))
gold=mat('Champagne brass','DE9A52',.24,.85);bronze=mat('Antique bronze','A16039',.34,.76)
stone=mat('Travertine','FBEAD8',.33,0,((6,8,13),.17,.11,.002))
grout=mat('Grout','F8E2C4',.72);sage=[mat('Celadon '+str(i),s,.25,0,((21,20,23),.045,.21,.0013)) for i,s in enumerate(['80A998','83AC9B','78A192','85AA9C','84B2A4'])]
towels=[mat('Terry '+s,s,.84,0,((350,350,360),.48,.79,.009)) for s in ['FFF3D9','F29071','97BBA8','FFDA9E','F7B296']]
pots=[mat('Glazed '+s,s,.27) for s in ['F6DDC1','9ECDBA','F6AB92','F3C480','A1C6C3','EDE1D9']]
lit=mat('Opal','FFD18E',.25,0,None,9)
glass=mat('Hand blown glass','FFF2D8',.085)
bs=glass.node_tree.nodes.get('Principled BSDF');bs.inputs['Transmission Weight'].default_value=1;bs.inputs['IOR'].default_value=1.45
def box(name,x,y,z,w,d,h,m,bev=.004,rot=None):
 a,c,e=w/2,d/2,h/2
 return geo(name,[(-a,-c,-e),(a,-c,-e),(a,c,-e),(-a,c,-e),(-a,-c,e),(a,-c,e),(a,c,e),(-a,c,e)],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],(x,y,z),m,rot,bev)
def turn(name,x,y,z,pr,m,n=24,rot=None):
 vs=[];fs=[]
 for i,(r,h) in enumerate(pr):
  for j in range(n):
   a=j*2*pi/n;vs.append((r*cos(a),r*sin(a),h))
   if i:
    a=(i-1)*n+j;u=(i-1)*n+(j+1)%n;fs.append((a,u,u+n,a+n))
 fs+=[tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))]
 o=geo(name,vs,fs,(x,y,z),m,rot)
 for f in o.data.polygons:
  if f.index<len(fs)-2:f.use_smooth=True
 return o
def cyl(x,y,z,r,h,m,rot=None,n=24,name='Spindle'):
 return turn(name,x,y,z,[(r,-h/2),(r,h/2)],m,n,rot)
def ball(x,y,z,r,m,scale=(1,1,1),name='Finial'):
 o=turn(name,x,y,z,[(r*cos(i*pi/14),r*sin(i*pi/14)) for i in range(-7,8)],m,16)
 o.scale=scale;return o
def line(name,pts,r,m,loop=False):
 d=b.data.curves.new(name,'CURVE');d.dimensions='3D';d.bevel_depth=r;d.bevel_resolution=2;d.use_fill_caps=True
 u=d.splines.new('POLY');u.points.add(len(pts)-1)
 for k,p in zip(u.points,pts):k.co=(*p,1)
 u.use_cyclic_u=loop;return obj(name,d,mat=m)
# Solid arch, local X horizontal, Y depth. Window is rotated onto the side wall.
def arch(name,x,y,z,w,h,thick,depth,m,side=False,cap=False,lip=0):
 vs=[];fs=[]
 for i in range(49):
  t=pi*i/48;a=w*cos(t);u=h*sin(t)
  A,H=(a,h+thick) if cap else ((w+thick)*cos(t),(h+thick)*sin(t))
  vs.extend([(a,-depth/2,u),(A,-depth/2,H),(A,depth/2,H),(a,depth/2,u)])
  if i:
   for k in range(4):
    p=(i-1)*4+k;q=(i-1)*4+(k+1)%4;fs.append((p,q,q+4,p+4))
 fs.extend([(3,2,1,0),(192,193,194,195)])
 return geo(name,vs,fs,(x,y,z),m,(0,0,pi/2) if side else None,lip)
def arc(x,y,z,w,h,m,r,side=False):
 line('Beaded arch',[(x,y+w*cos(i*pi/64),z+h*sin(i*pi/64)) if side else (x+w*cos(i*pi/64),y,z+h*sin(i*pi/64)) for i in range(65)],r,m)
front=(pi/2,0,0)
def light(name,kind,p,power,color='FFFFFF',size=.1,aim=None):
 l=b.data.lights.new(name,kind);l.energy=power;l.color=rgb(color)[:3]
 if kind=='AREA':l.shape='DISK';l.size=size
 if kind=='POINT':l.shadow_soft_size=size
 o=obj(name,l,p)
 if aim:o.rotation_euler=(Vector(aim)-Vector(p)).to_track_quat('-Z','Y').to_euler()
 return o
group('01 | Bay • window and trim')
wy=-1.655;w=.975;shoulder=1.92
for y,d in [(-.34,.68),(-5.315,5.37)]:box('Window wall',-.092,y,1.56,.184,d,3.12,wall,0)
box('Apron',-.092,wy,.208,.184,w*2,.416,wall)
arch('Elliptical reveal',-.092,wy,shoulder,w,.598,.602,.184,wall,True,True)
for y in [wy-w,wy+w]:
 box('Jamb',.009,y,1.17,.105,.102,1.52,trim,.01)
 box('Jamb bead',.065,y,1.17,.027,.022,1.52,ivory)
arc(.061,wy,shoulder,w,.598,ivory,.015,True)
arch('Maple casing',.01,wy,shoulder,w-.051,.548,.103,.105,trim,True,False,.009)
for y in [wy-.54,wy+.54,wy-w+.06,wy+w-.06]:
 box('Sash',-.107,y,1.166,.057,.032,1.505,ivory)
for h in [1.16,1.92]:
 box('Crossbar',-.11,wy,h,.066,1.92,.048 if h>1.2 else .022,ivory)
arch('Fanlight',-.116,wy,1.92,.53,.235,.03,.052,ivory,True,False,.003)
for a in [.24*pi,.5*pi,.76*pi]:
 line('Fanlight ray',[(-.115,wy+.545*cos(a),1.92+.25*sin(a)),(-.115,wy+.953*cos(a),1.92+.592*sin(a))],.012,ivory)
box('Broad sill',.059,wy,.419,.423,2.11,.064,trim,.014)
box('Sill nosing',.174,wy,.378,.12,2.04,.04,oak,.007)
for z,d in [(.077,.032),(.143,.055),(2.85,.044),(2.89,.064),(2.928,.088)]:
 for wallside in [0,1]:
  if wallside:box('Cornice',d/2,-3.3,z,d,6.6,.046 if z>.1 else .12,trim,.008)
  else:box('Cornice',3,-.191-d/2,z,6,d,.046 if z>.1 else .12,trim,.008)
box('Ceiling',3,-3,3,6,8,.12,wall)
box('North return',6,-3,1.5,.1,8,3,wall)
group('02 | Terrazzo & rug')
floor=[mat('Sea glass','84B3A2',.32,0,((15,15,15),.08,.09,.002)),stone]
box('Floor bed',3,-3,-.04,7,7,.06,grout)
for i in range(19):
 for j in range(18):
  box('Check tile',.14+i*.28,-.14-j*.28,-.01,.278,.278,.02,floor[(i+j)%2],.002)
rug=mat('Loop pile','FFF3DB',.9,0,((210,210,260),.7,1,.027))
box('Bath rug',1.717,-.976,.021,1.98,.55,.042,rug,.019)
for x in [.787,.812,2.623,2.648]:box('Jacquard',x,-.976,.042,.009,.54,.002,towels[3],.0008)
group('03 | Celadon • recessed wash stations')
box('Structure',3,.16,1.5,6,.16,3,wall,0)
def tiles(x,w,y,z,h,n):
 box('Mortar',x,y+.01,z+h/2,w,.02,h,grout,0)
 k=round(h*n/w)
 for i in range(n):
  for j in range(k):
   box('Hand glazed tile',x-w/2+(i+.5)*w/n,y-.006,z+(j+.5)*h/k,w/n-.003,.012,h/k-.003,rnd.choice(sage),.002)
def spot(x,y,z):
 cyl(x,y,z,.078,.012,gold)
 cyl(x,y,z-.008,.062,.008,lit)
 l=light('Warm shelf spot','SPOT',(x,y,z-.018),6,'FFD7A0',.034);l.data.spot_size=rad(116);l.data.spot_blend=.88
for x,w in [(.862,.75),(2.019,.896)]:
 tiles(x,w,.063,.83,1.61,round(w/.098))
 arch('Plastered vault',x,-.056,1.91,w/2,.34,.86,.27,wall,False,True,.005)
 spot(x,-.122,2.244)
 for z in ([1.42,1.706] if x<1 else [1.317,1.566,1.817]):
  box('Floating ledge',x,-.053,z,w-.032,.21,.023,rail,.009)
  for dx in [-.33*w,.33*w]:
   cyl(x+dx,-.05,z-.036,.012,.182,gold,front)
   ball(x+dx,-.146,z-.036,.015,gold)
for a,e in [(0,.487),(1.237,1.571),(2.467,2.75),(4.02,6)]:
 x=(a+e)/2;w=e-a
 box('Pier',x,-.056,1.55,w,.27,3.1,wall,.002)
 tiles(x,w,-.192,.835,.935,round(w/.107))
 box('Pencil cap',x,-.204,1.779,w,.025,.014,trim,.004)
 for side in [-1,1]:
  ax=x+side*(w/2+.003)
  for j in range(9):box('Tile return',ax,-.069,.887+j*.104,.008,.25,.101,rnd.choice(sage),.002)
 if a<2:
  cyl(x,-.219,1.36,.078,.028,gold,front)
  ball(x,-.27,1.36,.045,bronze)
  line('Brass ring',[(x+.09*cos(i*pi/32),-.306,1.316+.09*sin(i*pi/32)) for i in range(64)],.0064,gold,True)
  for j in [-1,1]:
   ball(x+.038*j,-.282,1.414,.018,gold,(1,.6,1.53)).rotation_euler.y=j*.38
  ball(x,-.282,1.4,.031,gold)
  ball(x,-.225,1.957,.08,gold,(1,.75,.91))
  turn('Opal tulip',x,-.316,1.942,[(.022,0),(.074,.034),(.103,.108),(.091,.11),(.058,.053)],ivory)
  light('Sconce','POINT',(x,-.33,2.06),2.4,'FFC483',.08)
group('04 | Vanity • joinery')
box('Carcass',1.36,-.344,.44,2.718,.31,.84,walnut)
box('Plinth',1.36,-.494,.062,2.718,.094,.124,rail,.01)
box('Kick rail',1.36,-.527,.122,2.718,.057,.023,oak)
box('Marble worktop',1.37,-.36,.857,2.74,.45,.056,stone,.014)
for x in [.041,.456,1.389,2.387,2.695]:
 box('Stile',x,-.527,.477,.05,.065,.71,oak)
 for t in [-1,0,1]:cyl(x+.013*t,-.561,.473,.006,.62,trim)
 for z in [.146,.81]:cyl(x,-.548,z,.032,.037,gold)
def door(x,z,w,h,knob):
 box('Raised panel',x,-.516,z,w,.036,h,oak,.005)
 for t in [-1,1]:
  box('Moulding',x+t*(w/2-.023),-.543,z,.046,.037,h,oak,.005)
  box('Rail',x,-.543,z+t*(h/2-.019),w-.08,.037,.038,rail,.004)
  box('Fillet',x+t*(w/2-.049),-.537,z,.012,.02,h-.07,trim,.004)
  box('Fillet',x,-.537,z+t*(h/2-.042),w-.091,.02,.01,trim,.004)
 for t in knob:
  a=x+t*(w/2-.051);h0=z+h/2-.071
  cyl(a,-.571,h0,.014,.044,bronze,front)
  ball(a,-.602,h0,.024,gold)
for x,w in [(.925,.866),(1.887,.921)]:
 for t in [-1,1]:door(x+t*w/4,.477,w*.5-.005,.685,[-t])
door(2.541,.477,.24,.685,[-1]);door(.245,.354,.34,.44,[0])
for j in range(3):
 z=.616+j*.082;box('Drawer',.245,-.531,z,.343,.063,.076,rail,.006);ball(.245,-.578,z,.018,gold)
# Mixer and rail
x=.964
turn('Swan tap',x,-.397,.885,[(.045,0),(.045,.016),(.029,.022),(.018,.054),(.024,.078),(.018,.096),(.018,.199),(.024,.21)],gold)
line('Spout',[(x,-.397,1.077),(x,-.397,1.105),(x-.012,-.426,1.116),(x-.108,-.485,1.116),(x-.137,-.498,1.102),(x-.137,-.498,1.062)],.016,gold)
for j in [-1,1]:
 a=x+j*.139;cyl(a,-.4,.92,.015,.068,gold);cyl(a,-.4,.9,.028,.025,bronze)
 ball(a,-.4,.962,.024,gold,(1.5,.78,.6))
ball(.949,-.497,.884,.149,ivory,(1,.47,.065))
for x in [.64,1.173]:cyl(x,-.049,1.336,.008,.24,gold,front)
cyl(.907,-.163,1.336,.008,.564,gold,(0,pi/2,0))
for j in range(6):
 x=.686+j*.084
 line('Hook',[(x,-.159,1.344),(x,-.18,1.3),(x,-.192,1.299),(x,-.201,1.309)],.004,gold)
 if j>3:turn('Rinse cup',x,-.19,1.169,[(.023,0),(.045,.02),(.03,.1),(.028,.1)],ivory)
group('05 | Arched linen press')
tx=3.355
box('Cedar liner',tx,.037,1.4,1.336,.046,2.8,walnut)
for t in [-1,1]:
 x=tx+t*.654
 box('Tower casing',x,-.268,1.47,.097,.628,2.94,wall,.008)
 box('Lining',x-t*.051,-.266,1.237,.027,.516,2.002,honey,.007)
 box('Edge',x,-.59,1.275,.032,.036,1.96,rail,.01)
arch('Tower vault',tx,-.259,2.22,.606,.474,.38,.642,wall,False,True,.008)
arch('Cedar soffit',tx,-.251,2.22,.58,.442,.037,.535,honey,False,False,.006)
arc(tx,-.596,2.22,.633,.497,rail,.018)
box('Storage base',tx,-.279,.16,1.41,.633,.32,wall,.015)
for z in [.057,.124,.315,.347]:box('Inlay',tx,-.594,z,1.418,.052,.022 if z>.06 else .082,rail,.007)
for z in [.35,.725,1.11,1.503,1.917]:
 box('Shelf',tx,-.23,z,1.22,.493,.047,honey,.011)
spot(tx,-.281,2.651)
def fold(x,y,z,w,d,h,m):
 # A folded towel with a continuous rolled end and piping facing the camera
 o=box('Linen fold',x,y,z+h/2,w,d,h,m,h*.47);o.modifiers[0].segments=6
 pts=[(x+w*.31,y-d*.5-.001,z+h*.5),(x-w*.5+h*.59,y-d*.5-.001,z+h*.5)]
 for i in range(17):
  a=pi*.5+pi*i/16;pts.append((x-w*.5+.59*h+.191*h*cos(a),y-d*.5-.001,z+h*(.309+.191*sin(a))))
 pts.append((x+w*.25,y-d*.5-.001,z+.117*h))
 if w>.32:
  line('Fold seam',pts,.00145,walnut)
  line('Piped border',[(a,b-.0006,c+.007) for a,b,c in pts],.0046,m)
def roll(x,y,z,r,m,d):
 cyl(x,y,z,r,d,m,front,40,'Towel roll')
 line('Rolled hem',[(x+(.008+r*.00395*i)*cos(i*.105),y-d/2,z+(.008+r*.00395*i)*sin(i*.105)) for i in range(211)],r*.113,m)
for j,z in enumerate([.3735,.7485,1.1335]):
 for k in range(3):
  x=tx+(k-1)*.39
  if j==0 and k>0:
   for i in range(2):
    for u in [-1,1]:roll(x+.084*u,-.269,z+.08+i*.16,.08,towels[0],.403)
  else:
   for i in range(3):fold(x+rnd.uniform(-.004,.004),-.276+rnd.uniform(-.007,.007),z+i*.108,.379,.38,.108,towels[[3,0,0,2,3,2,1,1,2][j*3+k]])
for j in [0,1]:
 for i in range(6-j):roll(2.87+i*.194+j*.097,-.261,1.6225+j*.1663,.096,towels[0],.414)
# Only these objects belong to the repeatable linen cabinet. Sill and
# wash-counter linens below share its materials, but not its supports.
linen_press=tuple(col.objects)
for j in [0,1]:
 for k in range(4):fold(.125,wy+.341+j*.287,.452+k*.053,.219,.274,.052,towels[[3,4,0,0,2,1,4,3][4*j+k]])
for i in range(2):
 fold(1.807,-.408,.885+i*.068,.365,.257,.068,towels[4-i*3])
 for t in [-1,1]:roll(1.806+t*.055,-.399,1.071+i*.1,.05,towels[2],.213)
group('06 | Apothecary')
ink=mat('Bottle type','835535',.62);olive=mat('Olive oil','706426',.28);amber=mat('Amber','AC5426',.23)
def label(x,y,z,s,size,m=ink):
 d=b.data.curves.new('Letterpress','FONT');d.body=s;d.align_x='CENTER';d.align_y='CENTER';d.size=size;d.extrude=.00025;d.resolution_u=4
 obj('Letterpress',d,(x,y,z),m,front)
def bottle(x,y,z,h,m,pump=True,wide=.2):
 r=h*wide
 def piece(n,ab,c):turn(n,x,y,z,[(r*u,h*v) for u,v in ab],c,24)
 piece('Céramique',[(.83,0),(.956,.013),(1,.044),(1,.637),(.976,.69),(.85,.739),(.56,.774),(.34,.784),(.33,.82)],m)
 piece('Wrap',[(1.008,.145),(1.008,.6)],ivory)
 piece('Collar',[(.34,.801),(.42,.815),(.42,.869),(.364,.88)],gold)
 if pump:
  cyl(x,y,z+h*.915,.15*r,h*.1,gold)
  box('Pump',x-.36*r,y,z+.971*h,1.62*r,.4*r,h*.049,ivory,.003)
  cyl(x-1.106*r,y,z+.938*h,.147*r,h*.06,ivory)
 else:piece('Cap',[(.46,.839),(.46,.97),(.39,1)],ivory)
 if h>.19:
  label(x,y-r*1.024,z+.412*h,'BAIN',r*.49)
  label(x,y-r*1.024,z+.29*h,'S P A',r*.22)
 else:ball(x,y-r*1.01,z+.382*h,.27*r,gold,(1,.081,1.28))
for j in [0,1]:
 for i in range(6):bottle(1.776+i*.096,-.094,1.329+.249*j,.138+j*.009,pots[[2,0][j]],True,.218)
for i in range(4):bottle(.688+i*.126,-.091,1.432,.182+.012*(i%2),pots[1 if i<3 else 0],True,.257)
for x in [1.016,1.124,2.233,2.333]:bottle(x,-.067,1.718 if x<2 else 1.829,.173,pots[2 if 1.11<x<1.5 else 4],False)
for x,z in [(.784,1.718),(1.935,1.829)]:
 box('Embossed nameplate',x,-.045,z+.095,.342,.034,.17,trim,.017)
 box('Enamel',x,-.067,z+.095,.317,.017,.145,ivory,.008)
 label(x,-.081,z+.096,'PARFUMERIE' if x<1 else 'TOILETTE',.026)
 for t in [-1,1]:ball(x+.141*t,-.077,z+.092,.007,gold)
for i,(x,y,h,c) in enumerate([(.408,-.366,.21,2),(.497,-.405,.245,1),(.595,-.37,.253,0),(.655,-.288,.217,5),(2.066,-.375,.202,1),(2.269,-.4,.163,3),(2.4,-.371,.21,3)]):
 bottle(x,y,.885,h,amber if i==5 else pots[c],i!=5,.247 if i==5 else .16)
bottle(2.968,-.257,1.941,.334,olive,False,.31);bottle(3.536,-.229,1.941,.38,pots[1],False,.336)
# Framed miniature hound
for t in [-1,1]:
 box('Keepsake',3.24+t*.114,-.297,2.045,.009,.18,.211,gold)
 box('Keepsake',3.24,-.297,2.045+t*.103,.236,.18,.011,gold)
ball(3.24,-.28,2.007,.058,ivory,(1,.76,.98))
ball(3.24,-.318,2.071,.063,ivory,(1,.84,.85))
for t in [-1,1]:
 ball(3.24+t*.057,-.318,2.061,.028,oak,(.6,1,1.5))
 ball(3.24+t*.025,-.365,2.075,.006,ink)
ball(3.24,-.372,2.055,.008,ink)
# Freestanding four-tier bottle rack
if not globals().get('wrap_room',False):
 for i in range(4):
  h=.135+i*.365
  box('Étagère',.207,-3.098,h,.39,.629,.056,rail,.024)
  for j in range(2):
   for k in range(3):bottle(.105+.165*j,-3.265+.186*k,h+.028,.29-.057*((k+i+j)%3==1),pots[(i*2+k+j)%5],k!=1,.224)
 for a in [.041,.379]:
  for y in [-3.38,-2.816]:
   cyl(a,y,.653,.009,1.306,gold);ball(a,y,1.315,.019,gold)
group('07 | Light fittings')
for x,y,z in [(1.155,-1.82,2.095),(2.136,-1.826,2.184),(.409,-3.038,2.198)]:
 cyl(x,y,(2.948+z+.145)/2,.006,2.948-z-.145,bronze)
 cyl(x,y,z+.138,.023,.102,gold)
 cyl(x,y,z+.183,.036,.018,bronze)
 turn('Blown pendant',x,y,z,[(.076,-.098),(.101,-.08),(.129,-.03),(.143,.027),(.142,.081),(.13,.108),(.095,.123),(.022,.128),(.022,.123),(.093,.118),(.125,.103),(.137,.08),(.138,.027),(.124,-.029),(.096,-.078),(.076,-.093)],glass if x>.5 else honey,48)
 cyl(x,y,z+.085,.014,.085,gold)
 ball(x,y,z+.026,.021,lit,(.85,.85,1.27))
 light('Filament','POINT',(x,y,z+.018),.8,'FFB65D',.023)
for x in [.215,1.38]:
 cyl(x,-.287,2.471,.007,.942,bronze)
 cyl(x,-.245,2.002,.009,.103,bronze,front)
group('08 | Basket and flowers')
weave=mat('Rattan','B77341',.67,0,((34,34,375),.46,.6,.005))
turn(' hamper',.476,-.861,.001,[(.169,0),(.185,.01),(.202,.361),(.211,.418),(.191,.409),(.173,.02)],weave,48)
for i in range(26):
 h=.006+.016*i;r=.181+i*.000965
 line('Willow',[(.476+(r+.003*cos(j*pi/2+i*pi))*cos(j*pi/56),-.861+(r+.003*cos(j*pi/2+i*pi))*sin(j*pi/56),h) for j in range(112)],.0083,weave,True)
turn('Liner',.476,-.861,.223,[(.212,0),(.221,.16),(.225,.181),(.19,.183),(.172,.105)],towels[0],48)
roll(.476,-.861,.403,.06,towels[3],.324)
for x,y,z,s in [(.183,-.329,.885,1),(.119,-1.311,.663,.64)]:
 turn('Bud vase',x,y,z,[(.066*s,0),(.086*s,.015*s),(.088*s,.137*s),(.076*s,.166*s),(.039*s,.18*s)],pots[4])
 for j in range(19):
  a=j*2.4;d=.118*math.sqrt(j/19);u=x+s*d*cos(a);v=y+s*d*sin(a);w=z+s*(.381-.71*d+rnd.uniform(-.026,.026))
  line('Stem',[(x,y,z+.143*s),(u,v,w)],.003*s,sage[2])
  for k in range(5):
   f=k*1.257;ball(u+s*.018*cos(f),v,w+s*.018*sin(f),.014*s,towels[(j%3)*2],(1,.57,1))
  ball(u,v-.008*s,w,.009*s,gold)
box('Menu frame',.017,-.387,1.572,.036,.293,.395,rail)
box('Paper',.037,-.387,1.572,.008,.249,.354,ivory)
for i,t in enumerate(['BAIN','•  •  •','lavage','soin','coupe']):
 d=b.data.curves.new('Serif','FONT');d.body=t;d.align_x='CENTER';d.size=.043 if not i else .028
 obj('Menu',d,(.043,-.387,1.663-.057*i),ink,(pi/2,0,pi/2))
exec((R/'coast.py').read_text())
exec((R/'end.py').read_text())
