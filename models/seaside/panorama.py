import bpy as b,os,math
s=b.context.scene
prefs=b.context.preferences.addons['cycles'].preferences;prefs.compute_device_type='METAL';prefs.refresh_devices()
for d in prefs.devices:d.use=d.type=='METAL'
s.cycles.device='GPU'
cam=s.camera.data;cam.dof.use_dof=False;cam.type='PANO';cam.panorama_type='EQUIRECTANGULAR'
cam.shift_y=0;cam.latitude_max=math.pi/4
w=int(os.getenv('PANO','2048'))
s.render.resolution_x=w;s.render.resolution_y=w*3//8;s.cycles.samples=5 if w<3000 else 12
s.render.filepath='/tmp/orbit/view'+str(w)+'.png'
b.ops.render.render(write_still=True)
