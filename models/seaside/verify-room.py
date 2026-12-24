"""Run on Orbit.blend after rebuilding. Check the actual instances, including wall copies."""
import bpy
from math import hypot
from mathutils import Vector
from collections import Counter

def bounds(obj):
    points = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    return [Vector([fn(p[i] for p in points) for i in range(3)]) for fn in (min, max)]

def kind(obj):
    return obj.name.split('.')[0]

indoor = {o:bounds(o) for c in bpy.context.scene.collection.children
          if not c.name.startswith('09 |') for o in c.objects if o.type == 'MESH'}
supports = {
    'Linen fold': {'Counter', 'Linen fold', 'Marble worktop', 'Broad sill', 'Shelf'},
    'Towel roll': {'Shelf', 'Linen fold', 'Towel roll', 'Liner'},
    'Bud vase': {'Linen fold', 'Marble worktop'},
    'Céramique': {'Counter', 'Marble worktop', 'Shelf', 'Display shelf', 'Floating ledge'},
    'Cupboard': {'Toe kick'},
    'Counter': {'Cupboard'},
}

def contact(item, base):
    lo, hi = indoor[item]
    a, b = indoor[base]
    if a.z >= lo.z or b.z < lo.z - .003:
        return False
    if any(min(hi[i],b[i]) - max(lo[i],a[i]) < .01 for i in (0,1)):
        return False
    if kind(base) == 'Liner':
        return lo.z < b.z < hi.z and a.x < lo.x < hi.x < b.x
    if kind(item) == kind(base) == 'Towel roll':
        # In the pyramid the second row sits between two rolls.
        dx, _, dz = (lo + hi - a - b) / 2
        radii = (hi.z - lo.z + b.z - a.z) / 2
        return abs(hypot(dx, dz) - radii) < .003
    return b.z - lo.z <= (.03 if kind(item) in ('Cupboard','Counter') else .003)

by_type = {name:[o for o in indoor if kind(o)==name]
           for name in set.union(*supports.values())}
counts = Counter()
for item in indoor:
    if kind(item) not in supports:
        continue
    if not any(contact(item, base) for name in supports[kind(item)] for base in by_type[name]):
        raise ValueError(f'{item.name} missing support at {item.location}')
    counts[kind(item)] += 1
assert set(counts) == set(supports), counts
print('Support checks', sum(counts.values()), dict(counts))
