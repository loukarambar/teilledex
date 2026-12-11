# Modèles 3D de TeilleDex, générés par Blender en ligne de commande :
#   /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/build_models.py -- assets/models/props.glb
# Style « low-poly » à facettes. 1 unité = 1 tuile. Chaque modèle est un objet racine nommé, posé au sol (z = 0),
# centré sur sa tuile et tourné vers la caméra (-Y dans Blender = +Z dans le jeu).
# Les matériaux dont le nom commence par « tint_ » sont recolorés par le jeu (peau, vêtements, carrosserie…).
import bpy, bmesh, math, random, sys, os

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'props.glb'
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)


def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


MATS = {}


def mat(name, hexcol, rough=0.75, metal=0.0, emit=0.0, alpha=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    r, g, bl = (int(hexcol[i:i + 2], 16) for i in (1, 3, 5))
    col = (lin(r), lin(g), lin(bl), 1)
    b.inputs['Base Color'].default_value = col
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = col
        b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND' if hasattr(m, 'blend_method') else None
    MATS[name] = m
    return m


def part(kind, loc=(0, 0, 0), size=(1, 1, 1), rot=(0, 0, 0), m=None, smooth=False, **kw):
    ops = bpy.ops.mesh
    if kind == 'box':
        ops.primitive_cube_add(size=1, location=loc, rotation=rot)
    elif kind == 'cyl':
        ops.primitive_cylinder_add(vertices=kw.get('n', 12), radius=0.5, depth=1, location=loc, rotation=rot)
    elif kind == 'cone':
        ops.primitive_cone_add(vertices=kw.get('n', 10), radius1=0.5, radius2=kw.get('top', 0), depth=1, location=loc, rotation=rot)
    elif kind == 'ico':
        ops.primitive_ico_sphere_add(subdivisions=kw.get('sub', 1), radius=0.5, location=loc, rotation=rot)
    elif kind == 'sphere':
        ops.primitive_uv_sphere_add(segments=kw.get('n', 16), ring_count=kw.get('rings', 10), radius=0.5, location=loc, rotation=rot)
    elif kind == 'torus':
        ops.primitive_torus_add(major_radius=0.5, minor_radius=kw.get('minor', 0.06), major_segments=16, minor_segments=6, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = size
    if m:
        o.data.materials.append(m)
    if smooth:
        bpy.ops.object.shade_smooth()
    if kw.get('jitter'):
        # Facettes irrégulières (feuillages, rochers)
        for v in o.data.vertices:
            v.co.x += random.uniform(-1, 1) * kw['jitter']
            v.co.y += random.uniform(-1, 1) * kw['jitter']
            v.co.z += random.uniform(-1, 1) * kw['jitter']
    return o


def model(name, parts):
    """Réunit les pièces en un seul objet dont l'origine est au sol, au centre de la tuile."""
    me = bpy.data.meshes.new(name)
    root = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(root)
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    root.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return root


# ---------- Palette ----------
WOOD = mat('wood', '#8a5a34')
WOOD_D = mat('wood_dark', '#5a3a22')
WOOD_L = mat('wood_light', '#b98a56')
BARK = mat('bark', '#5a3e2a', 0.9)
LEAF = [mat('leaf_a', '#3f7234', 0.85), mat('leaf_b', '#4f8a3c', 0.85), mat('leaf_c', '#2f5a2c', 0.85)]
PINE = mat('pine', '#2f5a3a', 0.85)
STONE = mat('stone', '#8a8580', 0.95)
STONE_D = mat('stone_dark', '#5a5652', 0.95)
METAL = mat('metal', '#3a3a40', 0.4, 0.8)
STEEL = mat('steel', '#b8bcc4', 0.3, 0.9)
WARM = mat('lamp', '#ffd98a', 0.4, 0, 6.0)
FLAME = mat('flame', '#ff9a3a', 0.4, 0, 8.0)
WHITE = mat('white', '#efece4', 0.5)
RED = mat('red', '#b3261e', 0.6)
GLASS = mat('glass', '#a8d8e8', 0.1, 0, 0, 0.45)
BLACK = mat('black', '#1a1618', 0.6)
YELLOW = mat('yellow', '#f0c43a', 0.6)
GRAPE = mat('grape', '#5a2a5a', 0.5)

# ---------- Végétation ----------
def tree_round():
    p = [part('cyl', (0, 0, 0.28), (0.18, 0.18, 0.56), m=BARK, n=7)]
    for (x, y, z, r, k) in [(0, 0, 0.82, 0.86, 0), (-0.18, 0.1, 1.02, 0.6, 1), (0.2, -0.08, 0.95, 0.62, 2), (0.05, 0.05, 1.22, 0.5, 1)]:
        p.append(part('ico', (x, y, z), (r, r, r * 0.9), m=LEAF[k], jitter=0.05))
    return model('tree_round', p)


def tree_pine():
    p = [part('cyl', (0, 0, 0.2), (0.16, 0.16, 0.4), m=BARK, n=7)]
    for i, (z, r) in enumerate([(0.55, 0.9), (0.9, 0.7), (1.22, 0.5)]):
        p.append(part('cone', (0, 0, z), (r, r, 0.6), m=PINE if i % 2 == 0 else LEAF[2], n=8))
    return model('tree_pine', p)


def bush():
    p = [part('ico', (x, y, 0.22), (r, r, r * 0.8), m=LEAF[k], jitter=0.04) for (x, y, r, k) in [(-0.15, 0, 0.5, 1), (0.18, 0.05, 0.45, 0), (0, -0.1, 0.4, 2)]]
    return model('bush', p)


def sunflower():
    p = [part('cyl', (0, 0, 0.35), (0.04, 0.04, 0.7), m=LEAF[1], n=5),
         part('cyl', (0, -0.04, 0.72), (0.34, 0.34, 0.04), rot=(math.radians(70), 0, 0), m=YELLOW, n=10),
         part('cyl', (0, -0.06, 0.72), (0.16, 0.16, 0.05), rot=(math.radians(70), 0, 0), m=WOOD_D, n=8),
         part('ico', (0.08, 0, 0.3), (0.18, 0.06, 0.1), m=LEAF[0])]
    return model('sunflower', p)


def vine():
    p = [part('box', (x, 0, 0.4), (0.06, 0.06, 0.8), m=WOOD_D) for x in (-0.45, 0.45)]
    p.append(part('box', (0, 0, 0.62), (1, 0.015, 0.015), m=METAL))
    for i in range(4):
        x = -0.36 + i * 0.24
        p.append(part('ico', (x, 0, 0.55), (0.3, 0.28, 0.36), m=LEAF[i % 3], jitter=0.03))
        p.append(part('ico', (x + 0.05, -0.12, 0.42), (0.09, 0.09, 0.13), m=GRAPE))
    return model('vine', p)


def rock():
    return model('rock', [part('ico', (0, 0, 0.18), (0.62, 0.5, 0.4), m=STONE, jitter=0.06),
                          part('ico', (0.22, 0.1, 0.12), (0.3, 0.3, 0.22), m=STONE_D, jitter=0.04)])


# ---------- Mobilier d'extérieur ----------
def fence():
    p = [part('box', (x, 0, 0.3), (0.09, 0.09, 0.6), m=WOOD) for x in (-0.42, 0.42)]
    p += [part('box', (0, 0, z), (1.0, 0.05, 0.08), m=WOOD_L) for z in (0.22, 0.46)]
    return model('fence', p)


def mesh_fence():
    p = [part('cyl', (x, 0, 0.5), (0.06, 0.06, 1.0), m=METAL, n=6) for x in (-0.48, 0.48)]
    for i in range(7):
        x = -0.42 + i * 0.14
        p.append(part('box', (x, 0, 0.5), (0.012, 0.012, 0.95), rot=(0, math.radians(20), 0), m=STEEL))
        p.append(part('box', (x, 0, 0.5), (0.012, 0.012, 0.95), rot=(0, math.radians(-20), 0), m=STEEL))
    return model('mesh_fence', p)


def lantern():
    return model('lantern', [
        part('cyl', (0, 0, 0.05), (0.22, 0.22, 0.1), m=METAL, n=8),
        part('cyl', (0, 0, 0.6), (0.07, 0.07, 1.1), m=METAL, n=8),
        part('box', (0, 0, 1.22), (0.2, 0.2, 0.24), m=WARM),
        part('cone', (0, 0, 1.4), (0.32, 0.32, 0.14), m=METAL, n=4, rot=(0, 0, math.radians(45))),
    ])


def bench():
    p = [part('box', (0, 0, 0.3), (0.9, 0.34, 0.06), m=WOOD_L), part('box', (0, 0.16, 0.55), (0.9, 0.05, 0.22), m=WOOD_L)]
    p += [part('box', (x, 0, 0.15), (0.06, 0.3, 0.3), m=METAL) for x in (-0.38, 0.38)]
    return model('bench', p)


def sign():
    return model('sign', [part('box', (0, 0, 0.35), (0.07, 0.07, 0.7), m=WOOD_D),
                          part('box', (0, -0.04, 0.7), (0.7, 0.06, 0.4), m=WOOD_L),
                          part('box', (0, -0.075, 0.7), (0.58, 0.01, 0.28), m=WOOD)])


def campfire():
    p = [part('ico', (math.cos(a) * 0.32, math.sin(a) * 0.32, 0.06), (0.16, 0.16, 0.12), m=STONE, jitter=0.02) for a in [i * math.pi / 4 for i in range(8)]]
    p += [part('cyl', (0, 0, 0.1), (0.08, 0.08, 0.55), rot=(math.radians(90), 0, a), m=BARK, n=6) for a in (0.3, 1.4, 2.5)]
    p += [part('cone', (0, 0, 0.3), (0.3, 0.3, 0.45), m=FLAME, n=6), part('cone', (0.05, 0.03, 0.42), (0.16, 0.16, 0.4), m=WARM, n=5)]
    return model('campfire', p)


def flag():
    return model('flag', [part('cyl', (0, 0, 0.6), (0.04, 0.04, 1.2), m=WHITE, n=6),
                          part('cone', (0.18, 0, 1.08), (0.24, 0.02, 0.36), rot=(0, math.radians(90), 0), m=RED, n=3)])


def stall():
    p = [part('box', (0, 0, 0.4), (0.96, 0.6, 0.08), m=WOOD_L), part('box', (0, 0, 0.2), (0.9, 0.55, 0.36), m=WOOD)]
    p += [part('box', (x, 0.25, 0.65), (0.05, 0.05, 1.3), m=WOOD_D) for x in (-0.45, 0.45)]
    for i in range(6):
        p.append(part('box', (-0.42 + i * 0.168, -0.02, 1.22), (0.168, 0.8, 0.05), rot=(math.radians(-14), 0, 0), m=RED if i % 2 == 0 else WHITE))
    for i in range(5):
        p.append(part('ico', (-0.34 + i * 0.17, -0.12, 0.5), (0.14, 0.14, 0.12), m=[YELLOW, RED, LEAF[1], GRAPE, YELLOW][i]))
    return model('stall', p)


def car():
    paint = mat('tint_paint', '#8a2a28', 0.35, 0.3)
    p = [part('box', (0, 0, 0.32), (0.8, 1.7, 0.36), m=paint),
         part('box', (0, 0.1, 0.62), (0.7, 0.9, 0.3), m=GLASS),
         part('box', (0, 0.1, 0.78), (0.72, 0.86, 0.04), m=paint)]
    for x in (-0.4, 0.4):
        for y in (-0.55, 0.55):
            p.append(part('cyl', (x, y, 0.16), (0.3, 0.3, 0.14), rot=(0, math.radians(90), 0), m=BLACK, n=10))
    p += [part('box', (x, -0.85, 0.36), (0.14, 0.02, 0.08), m=WARM) for x in (-0.28, 0.28)]
    return model('car', p)


def golf_cart():
    body = mat('cart_body', '#efece4', 0.4)
    p = [part('box', (0, 0, 0.3), (0.7, 1.1, 0.24), m=body), part('box', (0, 0.25, 0.5), (0.62, 0.3, 0.16), m=mat('seat', '#2e5a3a')),
         part('box', (0, 0.05, 1.0), (0.74, 0.95, 0.05), m=mat('tint_roof', '#2e5a3a', 0.5))]
    p += [part('cyl', (x, y, 0.65), (0.04, 0.04, 0.7), m=METAL, n=6) for x in (-0.33, 0.33) for y in (-0.38, 0.45)]
    p += [part('cyl', (x, y, 0.13), (0.26, 0.26, 0.1), rot=(0, math.radians(90), 0), m=BLACK, n=10) for x in (-0.35, 0.35) for y in (-0.38, 0.38)]
    return model('golf_cart', p)


# ---------- Intérieurs ----------
def barrel():
    p = [part('cyl', (0, 0, 0.36), (0.66, 0.66, 0.72), m=WOOD, n=14, smooth=True)]
    p += [part('torus', (0, 0, z), (0.68, 0.68, 0.68), m=METAL, minor=0.04) for z in (0.12, 0.6)]
    p.append(part('cyl', (0, 0, 0.725), (0.6, 0.6, 0.01), m=WOOD_D, n=14))
    return model('barrel', p)


def table():
    p = [part('cyl', (0, 0, 0.5), (0.8, 0.8, 0.06), m=WOOD_L, n=16), part('cyl', (0, 0, 0.25), (0.1, 0.1, 0.5), m=WOOD_D, n=8),
         part('cyl', (0, 0, 0.02), (0.4, 0.4, 0.04), m=WOOD_D, n=10)]
    for i, (x, y, c) in enumerate([(-0.12, 0.05, '#5a7a3a'), (0.14, -0.06, '#8a2a28')]):
        p.append(part('cyl', (x, y, 0.68), (0.1, 0.1, 0.3), m=mat(f'tablebottle{i}', c, 0.2), n=8))
        p.append(part('cyl', (x, y, 0.88), (0.04, 0.04, 0.12), m=mat(f'tablebottle{i}', c), n=6))
    return model('table', p)


def counter():
    return model('counter', [part('box', (0, 0, 0.42), (1.0, 0.8, 0.84), m=WOOD_D),
                             part('box', (0, 0, 0.87), (1.04, 0.88, 0.06), m=WOOD_L),
                             part('box', (0, -0.41, 0.42), (1.0, 0.02, 0.6), m=WOOD)])


def shelf():
    p = [part('box', (0, 0.15, 0.75), (1.0, 0.1, 1.5), m=WOOD_D)]
    p += [part('box', (x, 0, 0.75), (0.06, 0.4, 1.5), m=WOOD_D) for x in (-0.48, 0.48)]
    cols = ['#5a7a3a', '#8a2a28', '#d8a22a', '#e8eef0', '#2a4a7a', '#5a3018', '#a8d890']
    for z in (0.08, 0.55, 1.02):
        p.append(part('box', (0, 0, z), (0.96, 0.4, 0.04), m=WOOD))
        for i in range(6):
            c = random.choice(cols)
            x = -0.38 + i * 0.152
            p.append(part('cyl', (x, -0.02, z + 0.15), (0.11, 0.11, 0.24), m=mat(f'shelfbottle_{c}', c, 0.2), n=8))
            p.append(part('cyl', (x, -0.02, z + 0.32), (0.04, 0.04, 0.12), m=mat(f'shelfbottle_{c}', c), n=6))
    return model('shelf', p)


def market_shelf():
    p = [part('box', (0, 0.12, 0.7), (1.0, 0.08, 1.4), m=WHITE)]
    cols = ['#d84a3a', '#3a8ad8', '#f0c43a', '#5ab05a', '#e8eef0', '#f08a3a']
    for z in (0.1, 0.55, 1.0):
        p.append(part('box', (0, 0, z), (1.0, 0.36, 0.04), m=STEEL))
        for i in range(5):
            c = random.choice(cols)
            p.append(part('box', (-0.38 + i * 0.19, -0.03, z + 0.13), (0.16, 0.2, 0.22), m=mat(f'product_{c}', c, 0.5)))
    return model('market_shelf', p)


def freezer():
    return model('freezer', [part('box', (0, 0, 0.38), (1.0, 0.8, 0.76), m=WHITE),
                             part('box', (0, 0, 0.78), (0.94, 0.74, 0.04), m=GLASS),
                             part('box', (0, 0, 0.62), (0.86, 0.66, 0.3), m=mat('ice', '#cfe8f4', 0.2))])


def promo_bin():
    p = [part('box', (0, 0, 0.3), (0.86, 0.86, 0.6), m=mat('promo', '#e8402a', 0.5))]
    for i in range(6):
        p.append(part('ico', (random.uniform(-0.28, 0.28), random.uniform(-0.28, 0.28), 0.62), (0.22, 0.22, 0.16), m=random.choice([YELLOW, WHITE, LEAF[1]])))
    return model('promo_bin', p)


def register():
    return model('register', [part('box', (0, 0, 0.42), (1.0, 0.7, 0.84), m=mat('checkout', '#3a3640', 0.5)),
                              part('box', (0, 0, 0.86), (1.0, 0.74, 0.04), m=METAL),
                              part('box', (0.2, 0.05, 1.0), (0.36, 0.3, 0.22), m=BLACK),
                              part('box', (0.2, -0.05, 1.18), (0.28, 0.04, 0.16), rot=(math.radians(-20), 0, 0), m=mat('screen', '#7ad0ff', 0.3, 0, 2.0))])


def crate():
    p = [part('box', (0, 0, 0.32), (0.66, 0.66, 0.64), m=WOOD_L)]
    p += [part('box', (0, -0.335, z), (0.68, 0.02, 0.06), m=WOOD) for z in (0.1, 0.32, 0.54)]
    return model('crate', p)


def candle():
    return model('candle', [part('box', (0, 0.4, 0.9), (0.14, 0.04, 0.2), m=METAL),
                            part('cyl', (0, 0.32, 0.98), (0.07, 0.07, 0.16), m=WHITE, n=8),
                            part('cone', (0, 0.32, 1.1), (0.06, 0.06, 0.1), m=FLAME, n=6)])


def rubble():
    p = [part('ico', (random.uniform(-0.3, 0.3), random.uniform(-0.3, 0.3), 0.1), (s, s, s * 0.7), m=random.choice([STONE, STONE_D]), jitter=0.03)
         for s in (0.4, 0.3, 0.26, 0.22)]
    p.append(part('box', (0.1, 0, 0.12), (0.5, 0.08, 0.08), rot=(0, 0, 0.6), m=WOOD_D))
    return model('rubble', p)


# ---------- Personnages (pièces articulées) ----------
SKIN = mat('tint_skin', '#e8b994', 0.6)
TOP = mat('tint_top', '#3a5878', 0.8)
BOTTOM = mat('tint_bottom', '#33405a', 0.85)
SHOES = mat('tint_shoes', '#e9e6df', 0.6)
HAIR = mat('tint_hair', '#4a3020', 0.8)
HAT = mat('tint_hat', '#8e2b28', 0.7)
EYE = mat('eye', '#1a1210', 0.3)


def char_parts():
    # Torse (épaules à la taille) : origine au sol, posé de 0.36 à 0.68
    model('char_torso', [part('cyl', (0, 0, 0.52), (0.36, 0.24, 0.34), m=TOP, n=10, smooth=True),
                         part('sphere', (0, 0, 0.67), (0.36, 0.24, 0.1), m=TOP)])
    model('char_hips', [part('cyl', (0, 0, 0.36), (0.32, 0.22, 0.06), m=BOTTOM, n=10)])
    # Tête : origine au cou ; yeux tournés vers l'avant (-Y)
    model('char_head', [part('sphere', (0, 0, 0.17), (0.34, 0.32, 0.34), m=SKIN, smooth=True),
                        part('sphere', (-0.065, -0.15, 0.18), (0.05, 0.03, 0.06), m=EYE),
                        part('sphere', (0.065, -0.15, 0.18), (0.05, 0.03, 0.06), m=EYE),
                        part('sphere', (0, -0.165, 0.13), (0.05, 0.04, 0.05), m=SKIN),
                        part('sphere', (-0.17, 0, 0.16), (0.06, 0.05, 0.08), m=SKIN),
                        part('sphere', (0.17, 0, 0.16), (0.06, 0.05, 0.08), m=SKIN)])
    # Cheveux et chapeaux : même origine que la tête
    model('char_hair_short', [part('sphere', (0, 0.02, 0.22), (0.36, 0.34, 0.3), m=HAIR, smooth=True)])
    model('char_hair_long', [part('sphere', (0, 0.02, 0.22), (0.36, 0.34, 0.3), m=HAIR, smooth=True),
                             part('box', (0, 0.1, 0.06), (0.32, 0.14, 0.34), m=HAIR)])
    model('char_hair_bun', [part('sphere', (0, 0.02, 0.22), (0.36, 0.34, 0.3), m=HAIR, smooth=True),
                            part('sphere', (0, 0.12, 0.36), (0.14, 0.14, 0.14), m=HAIR, smooth=True)])
    model('char_hair_tail', [part('sphere', (0, 0.02, 0.22), (0.36, 0.34, 0.3), m=HAIR, smooth=True),
                             part('cone', (0, 0.2, 0.12), (0.1, 0.1, 0.26), rot=(math.radians(-20), 0, 0), m=HAIR, n=6)])
    model('char_hair_wild', [part('ico', (0, 0.02, 0.24), (0.42, 0.4, 0.32), m=HAIR, jitter=0.03)])
    model('char_cap', [part('sphere', (0, 0.01, 0.25), (0.37, 0.35, 0.26), m=HAT, smooth=True),
                       part('cyl', (0, -0.17, 0.25), (0.26, 0.2, 0.02), m=HAT, n=10)])
    model('char_beanie', [part('sphere', (0, 0.01, 0.26), (0.37, 0.35, 0.3), m=HAT, smooth=True)])
    model('char_beard', [part('sphere', (0, -0.1, 0.06), (0.26, 0.16, 0.18), m=HAIR)])
    # Jambe : origine à la hanche, vers le bas (balancement autour de X)
    model('char_leg', [part('cyl', (0, 0, -0.14), (0.12, 0.12, 0.3), m=BOTTOM, n=8, smooth=True),
                       part('box', (0, -0.03, -0.3), (0.12, 0.2, 0.07), m=SHOES)])
    # Bras : origine à l'épaule
    model('char_arm', [part('cyl', (0, 0, -0.13), (0.09, 0.09, 0.26), m=TOP, n=8, smooth=True),
                       part('sphere', (0, 0, -0.28), (0.08, 0.08, 0.08), m=SKIN)])


for fn in (tree_round, tree_pine, bush, sunflower, vine, rock, fence, mesh_fence, lantern, bench, sign, campfire, flag, stall, car,
           golf_cart, barrel, table, counter, shelf, market_shelf, freezer, promo_bin, register, crate, candle, rubble):
    fn()
# Personnages détaillés (voir characters.py)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import characters
characters.build(mat, part, model)

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', export_yup=True, export_apply=True)
print('EXPORT', OUT, len(bpy.data.objects), 'objets')
