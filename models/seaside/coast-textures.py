"""Render the two exterior sets without the window frames. Run on Orbit.blend."""
import bpy as b
import os
from pathlib import Path

scene = b.context.scene
for collection in scene.collection.children:
    collection.hide_render = not collection.name.startswith(('09 |', '10 |'))

# Remove only the flower boxes beside the indoor sill.
coast = next(c for c in scene.collection.children if c.name.startswith('09 |'))
for obj in coast.objects:
    if obj.name.startswith('Flowering vine') or (
        -0.5 < obj.location.x < 0 and obj.location.z < 0.82 and -7.4 < obj.location.y < -0.7
    ):
        obj.hide_render = True

prefs = b.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.refresh_devices()
for device in prefs.devices:
    device.use = device.type == 'METAL'
scene.cycles.device = 'GPU'
scene.cycles.samples = int(os.getenv('SAMPLES', '16'))
scene.render.use_persistent_data = True
scene.render.resolution_x = int(os.getenv('SIZE', '1024'))
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 95
out = Path(os.getenv('DEST', str(Path(b.data.filepath).parent)))
for name, stem in [('01 | Harbour', 'harbour'), ('02 | Beacon', 'beacon')]:
    scene.camera = b.data.objects[name]
    # Capture the full height of both arches including a little overscan.
    scene.camera.data.sensor_fit = 'HORIZONTAL'
    scene.camera.data.lens = 112.5 if stem == 'harbour' else 60
    scene.render.resolution_y = scene.render.resolution_x * (24 if stem == 'harbour' else 18) // 16
    scene.render.filepath = str(out / (stem + '.webp'))
    b.ops.render.render(write_still=True)
