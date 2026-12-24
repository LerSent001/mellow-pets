group('10 | Sun • camera')
S.world=b.data.worlds.new('Morning');S.world.use_nodes=True
bg=S.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.67,.83,1,1);bg.inputs[1].default_value=.36
nt=S.world.node_tree;n=nt.nodes;link=nt.links.new
ray=n.new("ShaderNodeLightPath");ray.location=(-520,330)
mix=n.new("ShaderNodeMixShader");mix.location=(246,161)
bright=n.new("ShaderNodeBackground");bright.location=(-12,361);bright.inputs[0].default_value=(.235,.695,1.09,1);bright.inputs[1].default_value=1.12
sky=n.new("ShaderNodeMath");sky.operation="MAXIMUM";link(ray.outputs["Is Camera Ray"],sky.inputs[0]);link(ray.outputs["Is Glossy Ray"],sky.inputs[1]);link(sky.outputs[0],mix.inputs[0]);link(bg.outputs[0],mix.inputs[1]);link(bright.outputs[0],mix.inputs[2]);link(mix.outputs[0],n.get("World Output").inputs[0])
# Cool zenith and warm maritime haze on the horizon.
direction=n.new('ShaderNodeTexCoord');direction.location=(-1000,690)
sep=n.new('ShaderNodeSeparateXYZ');sep.location=(-742,690)
scale=n.new('ShaderNodeMath');scale.location=(-541,690);scale.operation='MULTIPLY';scale.inputs[1].default_value=-3.22
gradient=n.new('ShaderNodeValToRGB');gradient.location=(-345,695)
gradient.color_ramp.elements[0].color=rgb('FFF0DC');gradient.color_ramp.elements[1].color=rgb('399DEE')
gradient.color_ramp.elements.new(.348).color=rgb('80D5FF')
link(direction.outputs['Normal'],sep.inputs[0]);link(sep.outputs['Z'],scale.inputs[0]);link(scale.outputs[0],gradient.inputs[0]);link(gradient.outputs[0],bright.inputs[0])
# Sun path in reflected sky. Two bright patches of sky over the bays,
# visible only in glossy rays; the interior keeps its soft illumination.
for j,a in enumerate([rad(49),rad(111)]):
 dp=n.new('ShaderNodeVectorMath');dp.operation='DOT_PRODUCT';dp.location=(-880,980+280*j)
 dp.inputs[1].default_value=(sin(a)*cos(.215),-cos(a)*cos(.215),-sin(.215))
 link(direction.outputs['Normal'],dp.inputs[0])
 falloff=n.new('ShaderNodeValToRGB');falloff.location=(-590,980+280*j)
 rr=falloff.color_ramp;rr.interpolation='EASE'
 rr.elements[0].position=.996;rr.elements[0].color=(0,0,0,1)
 rr.elements[1].color=(12,10,7,1)
 rr.elements.new(.99973).color=(.49,.39,.29,1)
 link(dp.outputs[1],falloff.inputs[0])
 add=n.new('ShaderNodeMixRGB');add.location=(-230+215*j,1000);add.blend_type='ADD'
 link(ray.outputs['Is Glossy Ray'],add.inputs[0]);link(bright.inputs[0].links[0].from_socket,add.inputs[1]);link(falloff.outputs[0],add.inputs[2]);link(add.outputs[0],bright.inputs[0])
sun=light('Sunrise','SUN',(-6,-3,4),7.4,'FFE6CA',aim=(0,.57,.25));sun.data.angle=.022
light('Window bounce','AREA',(-.3,-1.65,1.49),33,'FFF3E2',1.8,(2,-.5,1.22))
light('Room bounce','AREA',(2.41,-3.56,2.48),17,'FFE3CC',2.35,(1.8,0,1))
ang=rad(26);u=6.6*178/1400
cam=obj('Riviera | matched lens',b.data.cameras.new('Shift lens'),(6.6*sin(ang)+u*cos(ang),-6.6*cos(ang)+u*sin(ang),1.39))
cam.rotation_euler=(pi/2,0,ang);cam.data.lens=36*1400/1456;cam.data.shift_y=-39/1456;cam.data.clip_end=350
S.camera=cam
S.render.film_transparent=False
cam.data.dof.use_dof=True;cam.data.dof.focus_distance=5.15;cam.data.dof.aperture_fstop=1.34
for screen in b.data.screens:
 for a in screen.areas:
  if a.type=='VIEW_3D':
   v=a.spaces.active;v.region_3d.view_perspective='CAMERA';v.overlay.show_overlays=False;v.shading.color_type='MATERIAL'
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(R/'Riviera.blend'),compress=True)
