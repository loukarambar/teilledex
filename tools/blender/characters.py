# Personnages de TeilleDex (pièces lissées, assemblées et colorées par le jeu selon chaque style).
# Chargé par build_models.py. Repère : Z vers le haut, le personnage regarde vers -Y (= vers la caméra en jeu).
# Origines : torse / hanches / jupe / blouse au sol ; tête et accessoires de tête à la base du cou ;
# jambe à la hanche ; bras à l'épaule ; objets tenus au niveau de la main.
import bpy, bmesh, math, random


def build(mat, part, model):
    SKIN = mat('tint_skin', '#e8b994', 0.55)
    TOP = mat('tint_top', '#3a5878', 0.85)
    INNER = mat('tint_inner', '#e6e1d6', 0.85)
    COAT = mat('tint_coat', '#f1efe8', 0.8)
    BOTTOM = mat('tint_bottom', '#33405a', 0.9)
    SHOES = mat('tint_shoes', '#2a2a2a', 0.5)
    SOLE = mat('sole', '#1a1612', 0.8)
    HAIR = mat('tint_hair', '#4a3020', 0.75)
    HAT = mat('tint_hat', '#8e2b28', 0.75)
    APRON = mat('tint_apron', '#efe6d4', 0.85)
    TIE = mat('tint_tie', '#7a2a30', 0.6)
    PACK = mat('tint_pack', '#a87a34', 0.8)
    IRIS = mat('tint_iris', '#4a3a2a', 0.3)
    WHITE = mat('eye_white', '#f6f2ec', 0.4)
    PUPIL = mat('pupil', '#0e0a0a', 0.2)
    MOUTH = mat('mouth', '#9a4a48', 0.6)
    BELT = mat('belt', '#2a1e18', 0.5)
    FRAME = mat('frame', '#2a2a30', 0.3, 0.6)
    LENS = mat('lens', '#202630', 0.1, 0.2, 0, 0.55)
    GLASSM = mat('held_glass', '#cfe8f2', 0.05, 0, 0, 0.4)
    LIQ = mat('held_liquid', '#e0a040', 0.2)
    STEEL = mat('held_steel', '#c8ccd4', 0.25, 0.9)

    def lathe(profile, m, seg=20, cap_top=True, cap_bot=True, off=(0, 0, 0)):
        """Surface de révolution elliptique : profile = [(z, rx, ry)]."""
        me = bpy.data.meshes.new('lathe')
        bm = bmesh.new()
        rings = []
        for (z, rx, ry) in profile:
            rings.append([bm.verts.new((off[0] + math.cos(a) * rx, off[1] + math.sin(a) * ry, off[2] + z))
                          for a in [i * 2 * math.pi / seg for i in range(seg)]])
        for r0, r1 in zip(rings, rings[1:]):
            for i in range(seg):
                bm.faces.new((r0[i], r0[(i + 1) % seg], r1[(i + 1) % seg], r1[i]))
        if cap_bot:
            bm.faces.new(list(reversed(rings[0])))
        if cap_top:
            bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new('lathe', me)
        bpy.context.collection.objects.link(o)
        o.data.materials.append(m)
        return o

    def smooth(o, levels=1, solid=0.0):
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        if solid:
            mod = o.modifiers.new('solid', 'SOLIDIFY')
            mod.thickness = solid
            bpy.ops.object.modifier_apply(modifier=mod.name)
        if levels:
            mod = o.modifiers.new('sub', 'SUBSURF')
            mod.levels = levels
            mod.render_levels = levels
            bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.shade_smooth()
        return o

    def shell(loc, size, m, keep, n=28, rings=18, solid=0.012, jitter=0.0):
        """Calotte : une sphère dont on ne garde que les sommets où keep(x, y, z) est vrai (repère local, rayon 0.5)."""
        o = part('sphere', loc, size, m=m, n=n, rings=rings)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        dead = [v for v in bm.verts if not keep(v.co.x, v.co.y, v.co.z)]
        bmesh.ops.delete(bm, geom=dead, context='VERTS')
        if jitter:
            for v in bm.verts:
                v.co += v.co.normalized() * random.uniform(-jitter, jitter) if v.co.length else v.co * 0
        bm.to_mesh(o.data)
        bm.free()
        return smooth(o, 1, solid)

    def rbox(loc, size, m, rot=(0, 0, 0), levels=2):
        o = part('box', loc, size, rot=rot, m=m)
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bev = o.modifiers.new('bev', 'BEVEL')
        bev.width = min(size) * 0.3
        bev.segments = 2
        bpy.ops.object.modifier_apply(modifier=bev.name)
        return smooth(o, levels - 1 if levels > 1 else 0)

    # ---------- Corps ----------
    model('c2_torso', [smooth(lathe([(0.40, 0.125, 0.082), (0.46, 0.12, 0.078), (0.55, 0.132, 0.084), (0.64, 0.155, 0.093),
                                      (0.705, 0.158, 0.092), (0.74, 0.12, 0.075), (0.755, 0.055, 0.045)], TOP), 1),
                       part('cyl', (0, 0, 0.415), (0.255, 0.168, 0.025), m=BELT, n=24, smooth=True)])
    model('c2_inner', [rbox((0, -0.088, 0.6), (0.075, 0.014, 0.25), INNER, levels=1),
                       part('cone', (0, -0.085, 0.715), (0.09, 0.02, 0.05), rot=(math.pi, 0, 0), m=INNER, n=3)])
    model('c2_hips', [smooth(lathe([(0.32, 0.115, 0.075), (0.36, 0.128, 0.084), (0.42, 0.127, 0.083)], BOTTOM), 1)])
    model('c2_skirt', [smooth(lathe([(0.43, 0.13, 0.086), (0.33, 0.17, 0.12), (0.20, 0.2, 0.15)], BOTTOM, cap_bot=False, cap_top=False), 1, 0.01)])
    model('c2_coat', [smooth(lathe([(0.755, 0.06, 0.05), (0.73, 0.135, 0.087), (0.70, 0.168, 0.1), (0.62, 0.165, 0.1), (0.48, 0.145, 0.098),
                                    (0.34, 0.15, 0.1), (0.22, 0.155, 0.105)], COAT, cap_bot=False), 1, 0.01),
                      part('box', (0, -0.104, 0.42), (0.008, 0.01, 0.4), m=mat('coat_line', '#8a8478', 0.8))])

    # Jambe (pantalon + chaussure), origine à la hanche
    def leg(name, legmat):
        model(name, [smooth(lathe([(0.0, 0.062, 0.062), (-0.12, 0.056, 0.056), (-0.2, 0.046, 0.048), (-0.31, 0.043, 0.045), (-0.335, 0.045, 0.047)], legmat), 1),
                     rbox((0, -0.025, -0.348), (0.075, 0.14, 0.05), SHOES),
                     part('box', (0, -0.025, -0.372), (0.074, 0.138, 0.01), m=SOLE)])
    leg('c2_leg', BOTTOM)
    leg('c2_leg_bare', SKIN)

    # Bras, origine à l'épaule ; manche longue / courte / sans manche
    def arm(name, sleeve_to):
        parts = [part('sphere', (0, 0, -0.01), (0.078, 0.074, 0.08), m=TOP if sleeve_to > 0 else SKIN, smooth=True)]
        parts.append(smooth(lathe([(0, 0.05, 0.05), (-0.13, 0.043, 0.043), (-0.255, 0.036, 0.036)], SKIN), 1))
        if sleeve_to > 0:
            parts.append(smooth(lathe([(0.005, 0.054, 0.054), (-sleeve_to * 0.6, 0.048, 0.048), (-sleeve_to, 0.045, 0.045)], TOP, cap_top=False), 1, 0.006))
        parts.append(part('sphere', (0, -0.006, -0.285), (0.072, 0.062, 0.085), m=SKIN, smooth=True))
        parts.append(part('sphere', (0.022, -0.02, -0.27), (0.03, 0.03, 0.045), m=SKIN, smooth=True))  # pouce
        model(name, parts)
    arm('c2_arm', 0.25)
    arm('c2_arm_short', 0.1)
    arm('c2_arm_bare', 0)

    # ---------- Tête (origine à la base du cou) ----------
    model('c2_head', [
        part('cyl', (0, 0, 0.015), (0.085, 0.08, 0.07), m=SKIN, n=16, smooth=True),
        smooth(lathe([(0.04, 0.05, 0.05), (0.06, 0.1, 0.095), (0.1, 0.122, 0.118), (0.17, 0.13, 0.125), (0.24, 0.124, 0.12),
                      (0.285, 0.095, 0.095), (0.31, 0.04, 0.04)], SKIN, seg=24), 2),
        part('sphere', (-0.128, 0.005, 0.165), (0.035, 0.05, 0.068), m=SKIN, smooth=True),
        part('sphere', (0.128, 0.005, 0.165), (0.035, 0.05, 0.068), m=SKIN, smooth=True),
        part('sphere', (0, -0.125, 0.145), (0.034, 0.042, 0.048), m=SKIN, smooth=True),
        part('sphere', (0, -0.112, 0.092), (0.05, 0.02, 0.014), m=MOUTH, smooth=True),
    ])
    eyes = []
    for k in (-1, 1):
        eyes.append(part('sphere', (0.046 * k, -0.115, 0.172), (0.042, 0.028, 0.044), m=WHITE, smooth=True))
        eyes.append(part('sphere', (0.046 * k, -0.127, 0.17), (0.026, 0.012, 0.028), m=IRIS, smooth=True))
        eyes.append(part('sphere', (0.046 * k, -0.131, 0.17), (0.013, 0.006, 0.015), m=PUPIL, smooth=True))
        eyes.append(part('sphere', (0.041 * k, -0.134, 0.178), (0.006, 0.003, 0.006), m=WHITE))  # reflet
    model('c2_eyes', eyes)
    model('c2_brows', [part('box', (0.05 * k, -0.126, 0.215), (0.05, 0.012, 0.012), rot=(0, 0.12 * k, 0), m=HAIR) for k in (-1, 1)])

    # ---------- Cheveux ----------
    face = lambda x, y, z: not (y < -0.12 and z < 0.18) and z > -0.12  # garde tout sauf le visage et le dessous
    model('c2_hair_short', [shell((0, 0.008, 0.18), (0.285, 0.275, 0.31), HAIR, face)])
    model('c2_hair_buzz', [shell((0, 0.004, 0.17), (0.268, 0.262, 0.3), HAIR, lambda x, y, z: not (y < -0.1 and z < 0.22) and z > -0.02, solid=0.004)])
    model('c2_hair_slick', [shell((0, 0.012, 0.175), (0.278, 0.272, 0.3), HAIR, lambda x, y, z: not (y < -0.06 and z < 0.27) and z > -0.05)])
    model('c2_hair_wild', [shell((0, 0.01, 0.2), (0.33, 0.31, 0.33), HAIR, face, jitter=0.02)])
    model('c2_hair_long', [shell((0, 0.01, 0.17), (0.29, 0.28, 0.33), HAIR, lambda x, y, z: not (y < -0.12 and z < 0.2) and (z > -0.12 or y > -0.02)),
                           smooth(lathe([(0.17, 0.13, 0.05), (0.02, 0.13, 0.045), (-0.08, 0.11, 0.04)], HAIR, off=(0, 0.075, 0)), 1)])
    model('c2_hair_bun', [shell((0, 0.008, 0.18), (0.285, 0.275, 0.31), HAIR, face),
                          part('sphere', (0, 0.1, 0.3), (0.12, 0.12, 0.11), m=HAIR, smooth=True)])
    model('c2_hair_tail', [shell((0, 0.008, 0.18), (0.285, 0.275, 0.31), HAIR, face),
                           smooth(lathe([(0.24, 0.035, 0.035), (0.14, 0.045, 0.045), (0.02, 0.03, 0.03), (-0.06, 0.008, 0.008)], HAIR, off=(0, 0.15, 0)), 1)])

    # ---------- Couvre-chefs ----------
    model('c2_cap', [shell((0, 0.01, 0.2), (0.3, 0.29, 0.26), HAT, lambda x, y, z: z > -0.02),
                     rbox((0, -0.13, 0.205), (0.2, 0.12, 0.012), HAT, rot=(-0.12, 0, 0)),
                     part('sphere', (0, 0.01, 0.33), (0.025, 0.025, 0.02), m=HAT, smooth=True)])
    model('c2_beret', [smooth(lathe([(0.26, 0.13, 0.125), (0.285, 0.16, 0.155), (0.315, 0.15, 0.145), (0.33, 0.07, 0.07)], HAT, seg=24, off=(0.025, 0.01, 0)), 1),
                       part('cyl', (0.025, 0.01, 0.34), (0.012, 0.012, 0.03), m=HAT)])
    model('c2_beanie', [shell((0, 0.008, 0.2), (0.3, 0.29, 0.3), HAT, lambda x, y, z: z > -0.04),
                        part('torus', (0, 0.008, 0.205), (0.29, 0.28, 0.4), m=HAT, minor=0.1)])

    # ---------- Visage : barbe, moustache, lunettes ----------
    model('c2_beard', [shell((0, -0.01, 0.15), (0.275, 0.27, 0.3), HAIR, lambda x, y, z: y < 0.12 and z > -0.42 and (z < -0.13 or (abs(x) > 0.3 and z < 0.06)))])
    model('c2_goatee', [part('sphere', (0, -0.11, 0.06), (0.06, 0.035, 0.06), m=HAIR, smooth=True)])
    model('c2_mustache', [part('sphere', (0.022 * k, -0.125, 0.113), (0.05, 0.022, 0.018), rot=(0, 0.25 * k, 0), m=HAIR, smooth=True) for k in (-1, 1)])
    glasses = [part('torus', (0.047 * k, -0.134, 0.172), (0.064, 0.064, 0.064), rot=(math.pi / 2, 0, 0), m=FRAME, minor=0.09) for k in (-1, 1)]
    glasses.append(part('box', (0, -0.13, 0.175), (0.03, 0.006, 0.006), m=FRAME))
    model('c2_glasses', glasses)
    model('c2_shades', [part('cyl', (0.05 * k, -0.132, 0.172), (0.062, 0.062, 0.008), rot=(math.pi / 2, 0, 0), m=LENS, n=16) for k in (-1, 1)]
          + [part('box', (0, -0.132, 0.178), (0.15, 0.006, 0.008), m=FRAME)])

    # ---------- Vêtements et accessoires ----------
    model('c2_apron_bib', [rbox((0, -0.095, 0.55), (0.2, 0.012, 0.3), APRON, levels=1),
                           part('box', (0, -0.08, 0.715), (0.17, 0.008, 0.012), m=APRON)])
    model('c2_apron_waist', [rbox((0, -0.092, 0.31), (0.25, 0.012, 0.22), APRON, levels=1)])
    model('c2_tie', [part('box', (0, -0.098, 0.6), (0.034, 0.008, 0.2), m=TIE), part('sphere', (0, -0.1, 0.71), (0.035, 0.02, 0.03), m=TIE)])
    model('c2_bowtie', [part('cone', (0.03 * k, -0.098, 0.725), (0.05, 0.03, 0.045), rot=(0, -k * math.pi / 2, 0), m=TIE, n=8) for k in (-1, 1)])
    model('c2_backpack', [rbox((0, 0.13, 0.56), (0.22, 0.1, 0.25), PACK)]
          + [part('box', (0.07 * k, 0.03, 0.62), (0.025, 0.16, 0.012), rot=(0.25, 0, 0), m=PACK) for k in (-1, 1)])
    model('c2_badge', [part('cyl', (-0.07, -0.095, 0.66), (0.035, 0.035, 0.008), rot=(math.pi / 2, 0, 0), m=mat('badge', '#e0c060', 0.3, 0.8), n=12)])

    # Objets tenus (origine à la main)
    model('c2_held_glass', [part('cyl', (0, -0.04, -0.03), (0.07, 0.07, 0.1), m=GLASSM, n=14), part('cyl', (0, -0.04, -0.05), (0.06, 0.06, 0.06), m=LIQ, n=14)])
    model('c2_held_shaker', [part('cone', (0, -0.04, -0.02), (0.08, 0.08, 0.16), rot=(math.pi, 0, 0), m=STEEL, n=14, top=0.35),
                             part('cyl', (0, -0.04, 0.08), (0.05, 0.05, 0.05), m=STEEL, n=14, smooth=True)])
    model('c2_held_flask', [part('sphere', (0, -0.04, -0.04), (0.1, 0.1, 0.1), m=GLASSM, smooth=True),
                            part('cyl', (0, -0.04, 0.04), (0.03, 0.03, 0.08), m=GLASSM, n=10),
                            part('sphere', (0, -0.04, -0.06), (0.08, 0.08, 0.06), m=mat('flask_liq', '#7ad0a0', 0.2), smooth=True)])
    model('c2_held_tray', [part('cyl', (0, -0.08, 0.03), (0.26, 0.26, 0.012), m=STEEL, n=24),
                           part('cyl', (0.03, -0.08, 0.07), (0.05, 0.05, 0.08), m=GLASSM, n=10)])
    model('c2_held_tastevin', [part('cyl', (0, -0.05, -0.01), (0.1, 0.1, 0.02), m=STEEL, n=16, smooth=True)])
