"""Both bays are built in camera-relative coordinates, in metres.
The façades face the windows, with separate detail and game LOD flags."""
from mathutils import Matrix
group('09 | The two harbours')
coast=col
gen=random.Random(762)
U=gen.uniform;pick=gen.choice
def paint(name,code,glow=.18,rough=.68):
 return mat(name,code,rough,0,None,glow)
def swatches(name,colors,e=.18):
 return [paint(name+' '+c,c,e) for c in colors.split()]
cream=paint('Chalk','FFF4D9',.4)
stucco=swatches('Lime plaster','FFBD89 FFE7B6 F8A38D FFDA88 FFE1BF 8ED6C6 F9C2BB F7F0D9',.38)
clay=swatches('Barrel tile','D5603B E67C55 EFA463 B54A36',.32)
shades=swatches('Louvres','226B75 458699 59BBAA 417D68 658FAF',.23)
navy=paint('Indigo','2F4862',.13);deep=paint('Deep glass','243D51',.21,.23)
woodwork=paint('Warm timber','AF6947')
vermilion=paint('Vermilion','EC4833',.39,.3)
saffron=paint('Naples yellow','FFBD32',.65)
stonework=swatches('Coastal limestone','DEC2A1 FFF0CB BE9079 CCA886 A48075 EAD1A7',.23)
greenery=swatches('Leaves','315F55 538248 79A648 9FBF49 BED451 629853 3E886E',.26)
blossoms=swatches('Bougainvillea','FF6480 F59CAD FFEEE8 F23D71 FF9A56',.48)
haze=swatches('Distant ridges','A1CDD9 82BCCC 689EAD 598F92',.85)
cumulus=paint('Cloud','FFF9EC',1.41)
def detail(o):
 o['bakeOnly']=True
 return o
def begin(bearing):
 global coastStart,matrix
 coastStart=len(coast.objects)
 theta=rad(26);dx=6.6*178/1400
 matrix=Matrix.Translation((6.6*sin(theta)+dx*cos(theta),-6.6*cos(theta)+dx*sin(theta),0)) @ Matrix.Rotation(rad(bearing),4,'Z')
def place():
 for o in list(coast.objects)[coastStart:]:
  o.matrix_world=matrix@o.matrix_basis
def pebble(name,x,y,z,w,d,h,m,lod=False):
 # Irregular rings of vertices give each rock or tree its own silhouette.
 phase=U(0,6.28);v=[];f=[]
 for i,(r,t) in enumerate([(.39,-.86),(.89,-.48),(1,.03),(.81,.57),(.38,.948)]):
  for j in range(9):
   a=phase+.698132*j+i*.29;k=r*U(.8,1.17)
   v.append((w*k*cos(a),d*k*sin(a),h*(t+U(-.12,.12))))
   if i:
    p=(i-1)*9+j;q=(i-1)*9+(j+1)%9
    f.append((p,q,q+9,p+9))
 f.extend([tuple(reversed(range(9))),tuple(range(36,45))])
 o=geo(name,v,f,(x,y,z),m)
 if name!='Cliff':
  for face in o.data.polygons:face.use_smooth=True
 return o if lod else detail(o)
def pine(x,y,z,s,cypress=False):
 detail(cyl(x,y,z+.39*s,.043*s,.8*s,woodwork,n=9))
 if cypress:
  for q in range(6):
   r=(.104-.01*q)*s
   pebble('Cypress',x+.022*s*sin(q*2.2),y+.03*s*cos(q*2.2),z+(.281+q*.115)*s,r,r*1.13,s*.18,greenery[[0,1,1,5,2,2][q]])
 else:
  for j in range(6):
   a=j*2.4
   pebble('Umbrella pine',x+.204*s*cos(a),y+.204*s*sin(a),z+(.755+.039*j)*s,.259*s,.223*s,.179*s,pick(greenery[1:]))
def rocks(x,y,z,w,h):
 pebble('Cliff',x,y,z,w,w*.8,h,pick(stonework),True)
 for i in range(13):
  a=i*2.4
  r=.43+.35*sin(x+i*3.72)
  pebble('Myrtle',x+r*w*cos(a),y+r*w*sin(a),z+(.87-.19*r)*h,w*U(.15,.34),.248*w,.19*w,pick(greenery))
def hills(x0,y0,w,h,layer):
 # Silhouettes fade into the sky with distance.
 pts=[];faces=[]
 for j in range(111):
  u=j/110
  k=sin(pi*u)**.53*(.74+.14*cos(19*u)+.079*cos(36*u)+.032*sin(107*u)+U(-.027,.027))
  x=x0+(u-.5)*w;y=y0+2*cos(22*u)
  pts.extend([(x,y,-1.5),(x,y,h*k-.8),(x,y+3,h*k-.96)])
  if j:
   a=j*3;faces.extend([(a-3,a,a+1,a-2),(a-2,a+1,a+2,a-1)])
 o=geo('Hazy headland',pts,faces,(0,0,0),haze[layer]);o.visible_shadow=False
 for f in o.data.polygons:f.use_smooth=True
def cloud(x,y,z,s):
 for j in range(11):
  v=(j-5)*.59
  h=s*(.32+U(.42,1.12)*(1-abs(v)/3))
  o=pebble('Summer cloud',x+s*v,y+U(-1,1),z+h*.61,s*U(.83,1.37),.89*s,h,cumulus)
  o.visible_shadow=False
  soft=o.modifiers.new('Vapour','SUBSURF');soft.render_levels=2
def house(x,y,z,w,levels,colour,shop=False):
 h=.525*levels+.169;d=.78*w;top=z+h;yr=y-d/2
 box('Villa',x,y,z+h/2,w,d,h,colour,.018)
 box('Eaves',x,y,top,w+.084,d+.1,.071,cream,.013)
 tile=pick(clay);vl=.271*d
 for j in [-1,1]:
  box('Cotto roof',x,y+j*d*.255,top+vl*.49,w+.162,.605*d,.063,tile,.012,(-j*.455,0,0))
 if gen.random()<.7:
  detail(box('Chimney',x+w*.29,y+.05,top+vl+.006,.106,.115,.308,cream))
  detail(box('Capping',x+w*.29,y+.05,top+vl+.16,.149,.149,.046,tile))
 detail(cyl(x,y,top+vl-.003,.039,w+.166,tile,(0,pi/2,0),10))
 tint=pick(shades)
 def trim(n,a,b,c,sx,sy,sz,m):
  return detail(box(n,a,b,c,sx,sy,sz,m,.002))
 for j in range(levels):
  floorZ=z+.364+j*.525
  if j==0 and shop:
   r=w*.243
   trim('Arcade',x,yr-.014,z+.183,r*2,.032,.364,deep)
   detail(cyl(x,yr-.013,z+.348,r,.041,deep,front,20))
   line('Architrave',[(x+r*cos(a*pi/20),yr-.046,z+.348+r*sin(a*pi/20)) for a in range(21)],.023,cream)
   for t in [-1,1]:trim('Pillar',x+t*r,yr-.045,z+.176,.046,.059,.351,cream)
   shade=pick([vermilion,tint,saffron])
   for l in range(9):
    ax=x+(l-4)*w*.098;m=cream if l%2 else shade
    detail(box('Canvas canopy',ax,yr-.148,z+.58,w*.099,.316,.029,m,.005,(.33,0,0)))
    trim('Valance',ax,yr-.296,z+.505,w*.099,.028,.064,m)
   continue
  for k in range(2 if w<1.225 else 3):
   ax=x+w*((k+.5)/(2 if w<1.225 else 3)-.5)
   trim('Sash',ax,yr-.013,floorZ,.186,.037,.318,cream)
   trim('Glazing',ax,yr-.035,floorZ,.143,.019,.26,deep)
   trim('Glazing bar',ax,yr-.051,floorZ,.009,.019,.26,ivory)
   for t in [-1,1]:trim('Shutter',ax+t*.135,yr-.031,floorZ,.074,.041,.296,tint)
   trim('Ledge',ax,yr-.042,floorZ-.162,.234,.105,.03,cream)
   if gen.random()<.35:
    trim('Window box',ax,yr-.078,floorZ-.152,.228,.083,.076,clay[0])
    for p in range(4):pebble('Flower',ax-.09+p*.058,yr-.104,floorZ-.095,.049,.054,.045,pick(blossoms))
  if j and gen.random()<.54:
   trim('Balcony',x,yr-.119,floorZ-.202,w*.892,.258,.044,cream)
   trim('Handrail',x,yr-.221,floorZ+.009,w*.888,.02,.022,navy)
   for p in range(11):trim('Spindle',x+(p-5)*w*.086,yr-.22,floorZ-.095,.012,.012,.206,navy)
 # Side returns are visible on the bend in the harbour.
 for j in range(levels):
  for t in [-1,1]:
   trim('Villa side',x+t*w*.502,y,z+.356+j*.525,.017,.208,.315,tint)
def skiff(x,y,s,colour,yaw,sail=True):
 start=len(col.objects)
 # Clinker hull and a curved sail on each side of the mast
 for l,(z,m) in enumerate([(-.516,colour),(-.419,cream),(-.376,colour)]):
  h=[.134,.046,.033][l]*s
  o=turn('Skiff',0,0,-.516+(z+.516)*s,[(.64*s if l==0 else .847*s,0),(.857*s,h)],m,24)
  o.scale.y=.315
 detail(ball(0,0,-.516+.163*s,.627*s,woodwork,(1,.361,.052)))
 if sail:
  detail(cyl(.071*s,0,-.516+1.119*s,.016*s,2.146*s,honey,n=10))
  for t in [-1,1]:
   vs=[];fs=[]
   for i in range(13):
    u=i/12
    for j in range(9):
     v=j/8
     vs.append((s*(.071+t*(.036+(.847 if t<0 else .621)*(1-u+.085*sin(u*pi))*v)),s*(-.154*sin(pi*v)*(1-u)-.054*sin(pi*u)),-.516+s*(.286+(.159 if t<0 else .025)+u*(1.677 if t<0 else 1.516)+.069*v)))
     if i and j:
      k=i*9+j;fs.append((k-10,k-9,k,k-1))
   cloth=geo('Breeze',vs,fs,(0,0,0),paint('Sailcloth','FFF9E9',.74) if t<0 else cream)
   for f in cloth.data.polygons:f.use_smooth=True
  line('Standing rigging',[(a*s,0,-.516+c*s) for a,c in [(-.795,.18),(.072,2.14),(.763,.18)]],.006*s,woodwork)
  line('Boom',[(a*s,0,-.516+c*s) for a,c in [(-.835,.494),(.071,.413)]],.017*s,woodwork)
  detail(box('Cabin',0,0,-.516+.206*s,.613*s,.265*s,.137*s,cream,.034))
  for j in range(3):detail(cyl(.145*s*(j-1),-.133*s,-.516+.236*s,.039*s,.028*s,navy,front,12))
  geo('Pennant',[(.064*s,0,-.516+2.129*s),(-.319*s,0,-.516+2.079*s),(.064*s,0,-.516+2.017*s)],[(0,1,2)],(0,0,0),vermilion)

 M=Matrix.Translation((x,y,0))@Matrix.Rotation(yaw,4,'Z')
 for o in list(col.objects)[start:]:o.matrix_world=M@o.matrix_basis
# A wind-ruffled harbour surface. The mesh and all ray tracing stay in Blender.
def lagoon():
 import numpy as np
 m=mat('Ligurian sea','00879E',.049,0,((6.7,8,1),.2,.62,.0067))
 nt=m.node_tree;link=nt.links.new
 def node(kind,x,y):
  a=nt.nodes.new(kind);a.location=(x,y);return a
 bs=nt.nodes.get('Principled BSDF')
 noise=next(n for n in nt.nodes if n.type=='TEX_NOISE')
 noise.inputs['Detail'].default_value=2.6
 noise.inputs['Roughness'].default_value=.45
 v=node('ShaderNodeNewGeometry',-1110,-504)
 dist=node('ShaderNodeVectorMath',-926,-494);dist.operation='DISTANCE';dist.inputs[1].default_value=(3.65,-5.56,0);link(v.outputs[0],dist.inputs[0])
 mul=node('ShaderNodeMath',-742,-472);mul.operation='MULTIPLY';mul.inputs[1].default_value=.026;link(dist.outputs[1],mul.inputs[0])
 ramp=node('ShaderNodeValToRGB',-562,-463);r=ramp.color_ramp
 r.elements[0].color=rgb('26C9AA');r.elements[1].color=rgb('074670')
 r.elements.new(.26).color=rgb('009F9E');r.elements.new(.53).color=rgb('00618C')
 link(mul.outputs[0],ramp.inputs[0]);link(ramp.outputs[0],bs.inputs['Base Color'])
 link(ramp.outputs[0],bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=.21
 bs.inputs['IOR'].default_value=1.333
 bs.inputs['Specular IOR Level'].default_value=.41
 # Wind waves plus shorter crossing ripples. Dense only near the two sight lines.
 x=np.r_[np.linspace(-124,-33,35,endpoint=False),np.arange(-33,-.13,.045)]
 y=np.r_[np.linspace(-112,-23,33,endpoint=False),np.arange(-23,19,.045),np.linspace(19,132,47)]
 X,Y=np.meshgrid(x,y);Z=np.zeros_like(X)
 rng=random.Random(5419)
 for period,h in [(2.32,.015),(1.21,.009),(.72,.0064),(.43,.00335),(.237,.00146),(.149,.00077)]:
  for j in range(4):
   a=rng.uniform(-.84,.9)-.33
   k=2*pi/(period*rng.uniform(.82,1.21))
   Z+=h*.5*np.sin(k*(X*cos(a)+Y*sin(a))+rng.uniform(0,6.28)+.46*np.sin(X*1.83+Y*2.32))
 Z*=np.clip((42-np.hypot(X,Y))/12,0,1)
 Z-=.482
 mesh=b.data.meshes.new('Short fetch swell')
 mesh.vertices.add(X.size);mesh.vertices.foreach_set('co',np.stack([X,Y,Z],axis=-1).astype(np.float32).ravel())
 i=np.arange(X.size,dtype=np.int32).reshape(X.shape)[:-1,:-1].ravel()
 faces=np.stack([i,i+1,i+1+len(x),i+len(x)],axis=-1)
 mesh.loops.add(faces.size);mesh.loops.foreach_set('vertex_index',faces.ravel())
 mesh.polygons.add(len(i));mesh.polygons.foreach_set('loop_start',np.arange(0,faces.size,4,dtype=np.int32))
 mesh.polygons.foreach_set('use_smooth',np.ones(len(i),dtype=bool))
 mesh.update()
 detail(obj('Mediterranean',mesh,(0,0,0),m))
lagoon()
def birds(x,y,z,s):
 for i in range(3):
  v=x+(i-1)*s*1.24;h=z+s*(0 if i==1 else .624)
  line('Gull',[(v+s*t*.46,y,h+s*(abs(t)*.313-t*t*.17)) for t in [-1,-.6,-.23,0,.43,.71,1]],.026*s,cream)
begin(43.6)
for i in range(3):
 hills(-4+i*9,74-9*i,65-i*8,8.24+i*.24,i)
cloud(-5.3,44,4.782,1.237);cloud(6.214,49,7.451,1.68)
village=len(col.objects)
# Crown of a terraced fishing village, open at the water's edge.
for row in range(4):
 n=[6,8,8,7][row];x=[-.28,-1.98,-2.85,-2.1][row];z=-.111+row*.865
 for k in range(n):
  w=U(.846,1.416);x+=w*.5
  y=20.85+row*1.74-.177*x+U(-.16,.18)
  box('Retaining wall',x,y,z*.5-.324,w+.141,2.254,z+.69,pick(stonework),.024)
  box('Terrace',x,y,z,w+.161,2.296,.079,cream,.008)
  if k==0 or (k+row)%5==0:
   for t in [-1,1]:rocks(x+.21*t,y-.389,z+.065,.597,.539)
   pine(x,y-.217,z+.227,U(.8,1.41),row%2==0)
  else:
   house(x,y,z+.042,w,pick([1,2,2,3]) if row<3 else pick([1,1,2]),pick(stucco),not row)
  if row:pine(x-w*.49,y-.635,z+.024,U(.67,1.52),True)
  x+=w*.5+.074
# Shaded boat sheds at the waterline below the stepped houses.
for j in range(3):
 x=-2.073+j*.531;y=21.117-.099*j
 box('Quayside',x,y,.103,.558,1.056,1.058,stonework[0],.012)
 box('Sea parapet',x,y,.637,.589,1.124,.074,cream,.011)
 r=.214
 detail(box('Boat shed',x,y-.531,-.04,r*2,.012,.666,deep))
 detail(cyl(x,y-.533,.293,r,.018,deep,front,24))
 line('Stone arch',[(x+r*cos(t*pi/18),y-.551,.293+r*sin(t*pi/18)) for t in range(19)],.026,cream)
 for sign in (-1,1):
  detail(box('Pier',x+sign*r,y-.551,-.023,.054,.054,.643,cream))
 for k in range(8):
  a=x-.237+.069*k;h=.687+.044*sin(k+1)
  detail(ball(a,y-.489,h,.087,greenery[(k+j)%6]))
  detail(ball(a,y-.561,h+.024,.041,blossoms[(k+j)%4]))
# Clock tower and cupola.
x=-.183;y=25.615
tower=len(col.objects)
box('Campanile',x,y,3.303,.753,.758,3.201,stucco[3],.024)
for h in [3.9,4.366,4.921]:box('Cornice',x,y,h,.878,.844,.109,cream,.021)
for k in [-1,1]:
 a=x+.151*k
 box('Belfry',a,y-.392,4.593,.19,.032,.234,deep)
 cyl(a,y-.392,4.704,.097,.032,deep,front)
for t,r,c in [(0,.212,woodwork),(.018,.165,cream)]:cyl(x,y-.394-t,4.121,r,.023,c,front)
line('Hands',[(x-.087,y-.437,4.18),(x,y-.437,4.121),(x+.046,y-.437,4.233)],.013,navy)
turn('Cupola',x,y,4.949,[(.377,0),(.362,.127),(.289,.283),(.143,.364),(.089,.501)],shades[0])
ball(x,y,5.504,.087,gold)
for o in list(col.objects)[tower:]:
 o.location.z-=1.295
for j in range(24):
 a=j*.2618;rocks(-1.872+1.136*cos(a),23.149+1.185*sin(a),-.33,.66,U(.3,1.103))
for j in range(17):pine(-2.22+U(-.69,.614),23.31+U(-.456,1.126),.081,U(.714,1.864),j%2==0)
for j in range(21):
 k=-.392+j*.309;rocks(k,19.609-k*.173,-.392,.25,U(.186,.296))
for o in list(col.objects)[village:]:
 o.location.x+=.951;o.location.y+=7.405

skiff(-.73,17.646,.753,shades[0],.12)

skiff(-3.169,32.3,.628,clay[0],.38)
birds(-1.357,30,4.827,.47)
light('Reflected harbour light','AREA',(-6,20,9),2604,'FFF2CF',4,(0,28,1))
place()
# Keep the beacon layout seed stable after removing the old glitter particles.
for _ in range(380*3): gen.random()
begin(100.6)
hills(17,76,68,8.2,0);hills(-18,64,62,6.5,1);hills(-14,55,35,5.36,2)
cloud(8.02,49,6.995,1.181);cloud(-10.336,46,8.755,1.852)
point=len(col.objects)
# A low rocky point. The beacon's gallery has its own rail and lantern room.
x=-1.787;y=23.74
rocks(x-.256,y,.146,2.454,1.249)
for i in range(38):
 a=i*2.399;d=U(1.12,3.183)
 rocks(x+1.24*d*cos(a),y+d*.765*sin(a),-.476,U(.421,1.064),U(.43,.78)*(3.4-d*.8))
for i in range(11):pine(x-U(1.116,2.311),y+U(-.58,1.416),.376,U(.68,1.511),i%3==0)
house(x-1.198,y-.3,.698,1.198,1,cream)
turn('Lighthouse',x,y,.886,[(.696,0),(.647,.374),(.46,2.491),(.414,3.151),(.547,3.26)],cream,48)
turn('Signal band',x,y,.886,[(.587,1.096),(.516,1.911)],vermilion,48)
for h in [2.486,3.437]:
 box('Porthole',x,y-(.564 if h<3 else .461),h,.164,.046,.314,navy)
cyl(x,y,4.183,.649,.133,navy)
cyl(x,y,4.534,.362,.556,shades[1])
for i in range(16):
 a=i*pi/8
 cyl(x+.608*cos(a),y+.608*sin(a),4.408,.012,.31,navy)
 if i%2==0:cyl(x+.371*cos(a),y+.371*sin(a),4.544,.027,.589,navy)
line('Gallery railing',[(x+.613*cos(i*pi/24),y+.613*sin(i*pi/24),4.562) for i in range(48)],.022,navy,True)
turn('Beacon cap',x,y,4.835,[(.497,0),(.492,.062),(.074,.34)],vermilion,36)
ball(x,y,5.253,.097,gold)
for o in list(col.objects)[point:]:
 o.location.y+=9;o.location.x-=.51
skiff(1.181,14.61,1.145,navy,-.291);skiff(5.375,26,.927,clay[1],.4)

# Retain the seed sequence for foreground foliage.
for _ in range(380*3): gen.random()
birds(1.416,25,4.085,.526)
light('Beacon bounce','AREA',(4,25,7),1641,'FFF1D8',5,(-1,33,1))
place()

# Close framing branches use folded leaves, small five-petalled flowers
# and hanging citrus. Their silhouette is modelled, never an alpha card.
leafm=swatches('Citrus','397150 4B8A57 86BC4D 66A43D A0C445',.15)
fruit=paint('Meyer lemon','FFA919',.39,.43)
def leaf(p,a,down,s,material):
 verts=[];fs=[]
 for j in range(6):
  v=j/5;w=sin(pi*v)**.79
  for i in (-1,0,1):
   verts.append((i*w*s*.28,v*s,s*(w*.195-.055*abs(i)+down*v)))
   if j and i!=-1:
    k=len(verts)-1;fs.append((k-4,k-3,k,k-1))
 o=geo('Veined leaf',verts,fs,p,material,(U(-.3,.3),U(-.77,.77),a))
 for f in o.data.polygons:f.use_smooth=True
 detail(o)
def floret(x,y,z,r,k):
 for j in range(5):
  a=j*pi*.4
  o=detail(ball(x,y+.605*r*cos(a),z+.605*r*sin(a),r,k,(.255,.513,.465),'Petal'))
  o.rotation_euler.x=a
 detail(ball(x+.007,y,z,.216*r,saffron,name='Pollen'))
def spray(center,s,n):
 x,y,z=center;c=pick(blossoms[:4])
 for j in range(n):
  a=2.4*j
  p=(x+U(-.034,.039),y+U(-.036,.054),z+U(-.038,.031))
  leaf(p,a,U(-.91,.4),s*U(.46,1.01),pick(leafm))
  if not j%3:floret(p[0]+.032,p[1],p[2]+.026,U(.016,.028),c)
def lemon_branch(anchor,vector):
 x,y,z=anchor;dx,dy,dz=vector
 ps=[]
 for j in range(10):
  t=j/9
  ps.append((x+dx*t,y+dy*t,z+dz*t+.138*sin(t*pi)))
 line('Citrus bough',ps,.015,woodwork)
 for j,p in enumerate(ps):
  for sign in [-1,1]:
   a=sign*.95+U(-.613,.67)
   e=(p[0]+sign*.117,p[1]-.155,p[2]+U(-.156,.143))
   line('Twig',[p,e],.0046,woodwork)
   for k in range(8):leaf(e,k*2.399,U(-1.01,.27),U(.084,.169),pick(leafm))
   if j in [2,5,8] and sign==1:
    line('Pedicel',[e,(e[0],e[1],e[2]-.069)],.0035,woodwork)
    o=ball(e[0],e[1],e[2]-.102,.043,fruit,(.974,1,1.36),'Lemon')
    o.rotation_euler.x=-.286
   if j in [4,6,9]:floret(*e,.026,ivory)
lemon_branch((-.649,.595,2.231),(.123,-1.322,-.72))
lemon_branch((-.726,.591,1.892),(.018,-1.11,-.783))
lemon_branch((-.66,-4.419,2.36),(.063,-1.012,-.712))
for j in range(2):
 y0=[-2.558,-7.012][j]
 box('Window box',-.304,y0+.577,.322,.202,1.32,.139,clay[0],.025)
 for k in range(18):
  y=y0+.065*k;z=.469+.121*cos(k*.26)+U(-.027,.038)
  line('Flowering vine',[(-.301,y,.376),(-.302,y,z)],.006,shades[3])
  spray((-.295,y,z),.092,12)
