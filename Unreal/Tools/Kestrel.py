"""Model the Kestrel courier in Blender and bake the evaluated hull into APC2.

Use Python 3.11 with bpy==4.5.17, or Blender 4.5 in background mode.
Authoring uses metres, nose along +X. The game uses centimetres and flips Y.
"""
import math
from math import cos, sin, tau
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
ASSET = ROOT / 'SourceMedia' / 'Kestrel.blend'
PACK = ROOT / 'Content' / 'Craft' / 'Apogee.apcraft'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'APOGEE    /    Kestrel 07'
sc.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0


def finish(name, rgb, metal, rough, emit=0, dye=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color = (*rgb, 1)
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Emission Color'].default_value = (*rgb, 1)
    b.inputs['Emission Strength'].default_value = emit
    m['livery'] = dye
    return m


ivory = finish('Porcelain  /  hangar livery', (.94,.93,.87),.34,.27,dye=True)
silver = finish('Satin aluminium', (.43,.49,.53),.78,.27)
steel = finish('Heat treated titanium', (.16,.183,.21),.82,.33)
dark = finish('Graphite', (.042,.057,.076),.52,.38)
rubber = finish('Pressure seals', (.012,.016,.02),.09,.55)
gold = finish('Bronze shielding', (.63,.295,.088),.83,.22)
orange = finish('Rescue orange', (.94,.122,.016),.37,.28)
blue = finish('Cobalt glass', (.02,.11,.2),.53,.1,.09)
glow = finish('Ion corona', (.055,.67,.95),.12,.27,3.8)
warm = finish('Running lights', (1,.44,.12),.12,.23,4.2)
port = finish('Port lamp', (1,.019,.008),.1,.2,3.2)
stbd = finish('Starboard lamp', (.015,.84,.42),.1,.2,2.7)


def group(name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


def put(name, points, faces, mat, bevel=0, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(mat)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    for edge in bm.edges:
        edge.smooth = smooth and edge.calc_face_angle(0) < .57
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    if bevel:
        b = obj.modifiers.new('Machined edges', 'BEVEL')
        b.width, b.segments = bevel, 2
        b.limit_method, b.angle_limit = 'ANGLE', .38
        b.harden_normals = True
        n = obj.modifiers.new('Face highlights', 'WEIGHTED_NORMAL')
        n.keep_sharp = True
    return obj


def loft(name, rings, mat, bevel=0, smooth=True):
    n = len(rings[0])
    f = [tuple(reversed(range(n))), tuple(range((len(rings)-1)*n,len(rings)*n))]
    for j in range(len(rings)-1):
        for k in range(n):
            a = j*n+k
            b = j*n+(k+1)%n
            f.append((a,b,b+n,a+n))
    return put(name, sum(rings, []), f, mat, bevel, smooth)


def hull(name, rows, mat, y=0, n=32, power=1, bevel=0):
    def curve(x):
        return math.copysign(abs(x)**power, x)
    return loft(name, [[(x,y+w*curve(cos(a*tau/n)),z+h*curve(sin(a*tau/n)))
                        for a in range(n)] for x,w,h,z in rows], mat, bevel)


def plate(name, xy, z, thickness, mat, bevel=.008, rise=0):
    return loft(name, [[(x,y,z+rise*abs(y)+v) for x,y in xy]
                       for v in (-thickness*.5,thickness*.5)], mat, bevel, False)


def block(name, x, y, z, dx, dy, dz, mat, bevel=.007):
    plate(name, [(x+i*dx*.5,y+j*dy*.5) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],
          z, dz, mat, bevel)


def collar(name, x, y, z, length, r, mat, n=40):
    inset = min(.012, length*.21)
    hull(name, [(xx,rr,rr,z) for xx,rr in [(x-length*.5,r-inset),
         (x-length*.5+inset,r),(x+length*.5-inset,r),(x+length*.5,r-inset)]], mat, y, n)


def petal(name, y, z, profile, start, end, mat, cuts=5, depth=.024, bevel=.003):
    rings = []
    for x,r in profile:
        arc = [start+(end-start)*k/cuts for k in range(cuts+1)]
        rings.append([(x,y+rr*cos(a),z+rr*sin(a))
                      for rr,aa in ((r,arc),(r-depth,arc[::-1])) for a in aa])
    return loft(name, rings, mat, bevel)


collection = group('01   Monocoque')
hull('Ventral keel', [(-2.51,.63,.36,-.03),(-1.96,.97,.53,.01),
     (-.35,1.08,.61,.09),(1.04,.83,.54,.035),(2.47,.56,.38,-.085),
     (3.85,.218,.14,-.146),(4.18,.042,.062,-.164)],dark,power=.67)
hull('Ceramic nose', [(1.04,.83,.519,.111),(1.52,.773,.51,.069),
     (2.47,.582,.401,-.057),(3.83,.257,.16,-.133),(4.11,.107,.079,-.144)],
     ivory,power=.74,bevel=.012)
hull('Radome', [(3.68,.306,.205,-.128),(3.77,.29,.191,-.13),
     (4.11,.136,.092,-.152),(4.21,.046,.048,-.166)],steel,power=.76)
hull('Aft fairing', [(-2.54,.59,.22,.21),(-2.25,.84,.39,.244),(-1.41,.84,.44,.327),
     (-.64,.8,.44,.35),(.02,.791,.492,.324)],ivory,power=.68,bevel=.014)
hull('Engine spine', [(-2.58,.27,.15,.46),(-1.72,.42,.242,.651),
     (-.69,.488,.31,.662),(.15,.55,.31,.661)],dark,power=.79)
for i in range(10):
    t = i/10
    block('Heat exchanger %02d'%i, -2.29+i*.142,0,.733+min(t,.41)*.38+t*.113,
          .092,.49+t*.17,.063,steel if i%4 else gold,.014)
collection = group('02   Flight deck')
hull('Canopy rim', [(-.72,.675,.26,.61),(-.21,.674,.465,.626),(.66,.663,.486,.596),
     (1.42,.575,.396,.475),(2.33,.429,.173,.287),(2.53,.261,.051,.284)],rubber,power=.89)
hull('Polarized bubble', [(-.53,.624,.431,.68),(-.12,.689,.582,.731),
     (.43,.683,.68,.652),(.89,.64,.676,.591),(1.48,.555,.516,.521),
     (2.16,.421,.237,.363),(2.4,.327,.122,.313)],blue,n=48,power=.9)
for i,(x,w,h,z) in enumerate([(-.45,.681,.496,.67),(.014,.723,.677,.701),(1.54,.593,.524,.51)]):
    hull('Canopy frame %d'%i,[(x-.029,w,h,z),(x+.029,w,h,z)],gold if not i else steel,
         n=40,power=.9,bevel=.008)
for s in [-1,1]:
    def mirrored(poly):
        return [(x,s*y) for x,y in poly]
    collection = group('03   Port wing' if s>0 else '04   Starboard wing')
    def wing(name, poly, height, thickness, mat, bevel=.012):
        plate(name,mirrored(poly),height,thickness,mat,bevel,.052)
    wing('Tapered spar',[(2.53,.46),(1.59,1.14),(-1.38,3.89),(-2.36,3.97),
         (-2.21,3.11),(-1.97,2.07),(-2.35,.72)],-.055,.145,dark,.026)
    wing('Leading edge',[(2.42,.511),(1.57,1.17),(-1.41,3.912),(-1.68,3.926),
         (-1.59,3.678),(.99,1.139),(1.96,.536)],.014,.115,silver)
    wing('Inboard shell',[(2.36,.41),(.83,1.47),(-1.64,1.547),(-1.9,.755),
         (.14,.629)],.09,.271,ivory,.046)
    wing('Orange chine',[(1.94,.683),(.825,1.46),(-1.69,1.413),(-1.71,1.237),
         (.856,1.273)],.243,.025,orange,.004)
    wing('Main foil',[(.455,1.99),(-.32,2.695),(-1.979,2.72),(-1.86,1.996)],.025,.108,ivory)
    wing('Outboard foil',[(-.354,2.735),(-1.11,3.421),(-2.05,3.469),
         (-1.991,2.759)],.021,.096,ivory)
    wing('Visibility stripe',[(-1.15,3.462),(-1.472,3.774),(-2.123,3.814),
         (-2.06,3.509)],.018,.094,orange)
    for xx in [-1.47,-1.34,-1.21]:
        wing('Hull identifiers',[(xx,2.906),(xx+.068,2.906),(xx-.039,3.239),
             (xx-.117,3.239)],.077,.018,dark,.003)
    wing('Wing fence',[(-1.21,3.8),(-1.41,3.943),(-2.47,4.002),
         (-2.257,3.845)],.044,.15,steel,.025)
    block('Navigation light',-2.382,3.937*s,.262,.184,.073,.058,port if s>0 else stbd)
    for k in range(3):
        y=2.19+.511*k
        wing('Flaperon %d'%k,[(-1.76,y),(-1.779,y+.45),(-2.27-.09*k,y+.45),
             (-2.257-.09*k,y)],.044,.081,steel if k==1 else silver)
        block('Hinge',-2.021,s*(y+.388),.213,.68,.066,.094,dark)
    for k in range(5):
        x=-1.396+.246*k
        wing('Thermal slot',[(x,2.172),(x+.094,2.172),(x-.201,2.515),
             (x-.297,2.515)],.082,.021,steel,.003)
    # Canted vertical surfaces grow out of the nacelle shoulders.
    def fin(name,uv,offset,mat,thick):
        loft(name,[[(x,s*(1.59+.675*z+v),z) for x,z in uv]
                   for v in (offset-thick,offset+thick)],mat,.011,False)
    fin('Raked tail',[(-2.27,.45),(-2.94,1.72),(-2.45,1.69),(-.62,.45)],0,steel,.071)
    for side in [-1,1]:
        fin('Tail porcelain',[(-2.294,.655),(-2.72,1.466),(-2.186,1.447),(-1.054,.655)],.071*side,ivory,.013)
        fin('Fleet marking',[(-2.272,.763),(-2.608,1.359),(-2.483,1.359),(-2.146,.763)],.089*side,orange,.006)
        fin('Identification',[(-2.12,.763),(-2.454,1.359),(-2.407,1.359),(-2.082,.763)],.089*side,dark,.006)
    fin('Fin cap',[(-2.94,1.724),(-2.831,1.509),(-2.213,1.49),(-2.461,1.711)],0,orange,.077)
    for k in range(4):
        x=-1.977+.188*k
        block('Battery cooling',x,s*.771,.53,.112,.187,.216,rubber,.015)
    hull('Shoulder', [(-1.67,.121,.08,.56),(-.43,.246,.235,.599),(.85,.207,.204,.432),
         (1.68,.145,.116,.221),(1.921,.103,.08,.17)],ivory,y=s*.784,n=20,power=.61)
    hull('Shoulder end',[(1.887,.113,.087,.184),(1.986,.092,.063,.151),
         (2.12,.055,.036,.133)],steel,y=s*.784,n=20)
    hull('Approach light',[(2.09,.058,.032,.131),(2.14,.047,.021,.129)],warm,y=s*.784,n=16)
    for k in range(6):
        x=-.22+.115*k
        block('Air grille',x,s*.784,.81-.129*(x+.22),.056,.194,.033,steel,.006)
    collection = group('05   Port drive' if s>0 else '06   Starboard drive')
    y,z=s*1.637,.213
    hull('Flow duct',[(x,r,r,z) for x,r in [(-2.962,.489),(-2.456,.559),(-1.836,.599),
         (-1.16,.598),(-.67,.568),(.286,.534),(.69,.481),(1.13,.321),(1.38,.208)]],dark,y,n=48)
    for x,r,l,m in [(-2.984,.514,.064,silver),(-2.89,.525,.068,gold),(-2.41,.596,.08,steel),
                    (-2.186,.617,.171,gold),(-1.087,.644,.081,silver),(-.947,.621,.043,glow),
                    (-.83,.623,.089,steel),(.47,.557,.081,steel),(.582,.549,.081,orange)]:
        collar('Drive band',x,y,z,l,r,m)
    for i in range(20):
        a=tau*i/20
        petal('Ceramic vane %02d'%i,y,z,[(-3.079,.55),(-2.71,.602),(-2.448,.587)],
              a+.018,a+tau/20-.018,steel if i%3 else silver,2,.061,.006)
        petal('Coupler %02d'%i,y,z,[(-2.38,.615),(-2.28,.615)],
              a+.05,a+.218,rubber,2,.062,.004)
    for i in range(8):
        a=i*tau/8+.018
        petal('Service hatch %d'%i,y,z,[(-2.071,.613),(-1.868,.652),(-1.154,.654)],
              a,a+.739,ivory if i%4<3 else silver,7,.069,.009)
        petal('Forward casing %d'%i,y,z,[(-.74,.61),(.372,.563),(.42,.551)],
              a,a+.745,ivory,7,.077,.009)
    hull('Intake cone',[(x,r,r,z) for x,r in [(.666,.516),(.826,.465),(1.194,.36),
            (1.521,.25),(1.643,.246)]],silver,y,n=32)
    collar('Inlet lip',1.646,y,z,.06,.244,steel)
    collar('Intake mesh',1.681,y,z,.025,.201,rubber)
    collar('Shroud',1.698,y,z,.017,.127,gold)
    collar('Cowl',1.72,y,z,.06,.103,dark)
    for x,r,l in [(.755,.49,.038), (1.138,.39,.069),(1.535,.26,.042)]:
        collar('Cowl seam',x,y,z,l,r,orange if x==1.138 else dark)
    for a in [tau*.25-.51,tau*.25+.36]:
        petal('Hatch marker',y,z,[(-.476,.619),(-.265,.607)],a,a+.16,orange,3,.035,.002)
    collar('Turbine liner',-3.013,y,z,.114,.467,rubber)
    collar('Charge ring',-3.076,y,z,.036,.448,glow)
    collar('Shield ring',-3.097,y,z,.033,.405,steel)
    collar('Aperture',-3.121,y,z,.032,.361,blue)
    y,z=.434*s,-.092
    for x,r,l,m in [(-2.31,.397,.81,steel),(-2.609,.42,.181,steel),(-2.71,.377,.094,gold),
                    (-2.782,.359,.079,dark),(-2.833,.318,.041,silver),(-2.859,.299,.019,warm),
                    (-2.877,.269,.023,rubber)]:
        collar('Vernier',x,y,z,l,r,m,32)
collection=group('07   Tail lamps')
for s in [-1,1]:
    block('Aft running light',-2.552,.459*s,.371,.038,.244,.041,warm)
    block('Aft lock',-2.545,.302*s,.448,.057,.072,.089,gold)

collection = group('08   Studio')
def point(obj, target=(0,0,.2)):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def softbox(name, xyz, size, power, color):
    light = bpy.data.lights.new(name, 'AREA')
    light.energy, light.color, light.size = power,color,size
    obj = bpy.data.objects.new(name, light)
    collection.objects.link(obj)
    obj.location = xyz
    point(obj)


softbox('Daylight', (4,-3,8), 6, 1050,(1,.91,.808))
softbox('Rim', (-3,5,3), 5, 960,(.39,.65,1))
softbox('Nose', (8,2,1.3), 4, 540,(1,.492,.183))
softbox('Bounce',(-5,-6,1),4,440,(.75,.84,1))
cam = bpy.data.objects.new('Courier',bpy.data.cameras.new('Courier'))
collection.objects.link(cam)
sc.camera=cam
cam.location = (10,-10.9,6.8)
cam.data.lens = 51
point(cam)
sc.world = bpy.data.worlds.new('Studio')
sc.world.color = (.064,.079,.114)
sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage=1600,1000,100
sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.threads_mode='FIXED'
sc.render.threads=3
sc['drive_centres'] = [v for s in [-1,1] for nozzle in
                       [(-3.145,s*1.637,.213,.316),(-2.898,s*.434,-.092,.208)] for v in nozzle]
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.color_type='MATERIAL'
        space.shading.show_cavity=True
        space.region_3d.view_distance=12
        space.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
bpy.context.view_layer.update()
ASSET.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ASSET), compress=True)
exec(compile((ROOT/'Tools'/'BakeKestrel.py').read_text(),'BakeKestrel.py','exec'))
