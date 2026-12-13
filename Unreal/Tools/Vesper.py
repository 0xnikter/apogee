"""Build the Vesper deep range courier in Blender 4.5 (metres, +X nose).
Uses bpy 4.5 and zstandard to keep the archived project path-independent.
Run BakeVesper.py separately to update the packaged hull. Optional
VESPER_RENDER=/path/to/preview.png produces an EEVEE studio proof.
"""
import os
import math
from math import cos, sin, tau
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
ASSET = ROOT / 'SourceMedia' / 'Vesper.blend'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'APOGEE    /    Vesper 19'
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


def point(obj, target=(0,0,.2)):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def softbox(name, xyz, size, power, color):
    light = bpy.data.lights.new(name, 'AREA')
    light.energy, light.color, light.size = power,color,size
    obj = bpy.data.objects.new(name, light)
    collection.objects.link(obj)
    obj.location = xyz
    point(obj)


# Vesper 19: a long-range service courier, built around an off-axis induction
# drum, a razor-thin folding sun sail and a long instrument outrigger.
ceramic=finish('Bone enamel',(.747,.719,.65),.32,.37)
dye=finish('Contract paint',(.928,.894,.832),.32,.37,dye=True)
jade=finish('Oxide turquoise',(.019,.294,.284),.43,.31)
jade2=finish('Deck green',(.012,.116,.128),.43,.31)
dark=finish('Pressed carbon',(.026,.034,.045),.52,.38)
rubber=finish('Black seals',(.008,.009,.013),.07,.59)
steel=finish('Blue steel',(.153,.192,.218),.82,.33)
silver=finish('Titanium',(.384,.445,.495),.82,.33)
gold=finish('Heat foil',(.588,.218,.048),.74,.35)
red=finish('Vermilion',(.832,.059,.009),.32,.37)
glass=finish('Smoked sapphire',(.025,.069,.097),.655,.104,.087)
ice=finish('Induction glow',(.041,.838,.886),.08,.24,4.7)
ember=finish('Position lights',(1,.235,.034),.08,.24,4.7)
lamp=finish('Forward lamps',(.835,.952,1),.08,.24,5.1)
# Light break-up at two scales for the art source. Runtime coating uses a
# separate procedural panel texture from the game's shared material library.
for mat in (ceramic,dye,jade,jade2,steel,silver,gold,red,dark):
    mat['weathered']=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    shader=nodes.get('Principled BSDF')
    tex=nodes.new('ShaderNodeTexCoord');tex.location=(-970,-320)
    noise=nodes.new('ShaderNodeTexNoise');noise.location=(-730,-300)
    noise.inputs['Scale'].default_value=34
    noise.inputs['Detail'].default_value=7
    link(tex.outputs['Object'],noise.inputs['Vector'])
    patina=nodes.new('ShaderNodeValToRGB');patina.location=(-480,210)
    rgb=shader.inputs['Base Color'].default_value[:3]
    ramp=patina.color_ramp
    for elem,pos,factor in zip(ramp.elements,(.25,.62),(.74,1.068)):
        elem.position=pos;elem.color=(*(factor*v for v in rgb),1)
    link(noise.outputs['Fac'],patina.inputs['Fac'])
    link(patina.outputs['Color'],shader.inputs['Base Color'])
    bump=nodes.new('ShaderNodeBump');bump.location=(-225,-300)
    bump.inputs['Strength'].default_value=.146
    bump.inputs['Distance'].default_value=.002
    link(noise.outputs['Fac'],bump.inputs['Height'])
    link(bump.outputs['Normal'],shader.inputs['Normal'])

def bridge(name,poly,z,t,mat,bevel=.012):
    return plate(name,poly,z,t,mat,bevel,.064)

def spar(name,points,r,mat,n=8):
    rows=[]
    for i,point_ in enumerate(points):
        tangent=Vector(points[min(i+1,len(points)-1)])-Vector(points[max(0,i-1)])
        a=tangent.cross(Vector((0,0,1))).normalized()
        b=tangent.cross(a).normalized()
        rows.append([Vector(point_)+r*(a*cos(k*tau/n)+b*sin(k*tau/n)) for k in range(n)])
    loft(name,rows,mat)

def fin(poly,offset,depth,mat):
    loft('Vertical solar vane',[[(x,.74+.37*z+v,z) for x,z in poly]
        for v in (offset-depth/2,offset+depth/2)],mat,.009,False)

collection=group('01   Cabin • pressure cell')
hull('Monocoque',[(-2.87,.36,.33,.13),(-2.27,.816,.563,.09),(-.78,.975,.695,.04),
    (.78,.811,.608,.071),(1.89,.688,.469,-.006),(2.881,.341,.169,-.113),
    (3.043,.239,.132,-.09)],dark,n=32,power=.61)
hull('Belly pan',[(-2.04,.588,.21,-.307),(-.71,.873,.237,-.465),(1.239,.686,.251,-.373),
    (2.59,.523,.122,-.269),(2.874,.335,.123,-.193)],steel,power=.61)
hull('Radome',[(1.429,.693,.383,.097),(2.08,.695,.429,.026),(2.482,.661,.342,-.026),
    (2.906,.48,.233,-.051),(3.134,.25,.16,-.053)],ceramic,n=32,power=.72)
hull('Sensor bezel',[(2.766,.609,.302,-.049),(2.89,.536,.251,-.057),(3.081,.431,.223,-.051),
    (3.188,.316,.171,-.051)],jade,power=.66)
hull('Approach lamp',[(3.15,.326,.086,-.063),(3.21,.242,.062,-.063)],rubber,power=.49)
hull('Approach slit',[(3.181,.257,.027,-.06),(3.22,.202,.024,-.06)],lamp,power=.52)
hull('Aft shoulders',[(-2.77,.439,.406,.185),(-2.33,.827,.512,.201),(-1.07,.946,.58,.31),
    (-.44,.824,.587,.409),(.087,.709,.46,.39)],dye,power=.67)
hull('Canopy coaming',[(-1.405,.593,.439,.527),(-.675,.735,.516,.55),(.636,.739,.479,.506),
    (1.679,.645,.29,.319),(2.222,.431,.184,.284)],rubber,power=.67)
hull('Raised cockpit',[(-1.329,.431,.384,.553),(-.582,.668,.637,.624),(.347,.667,.714,.592),
    (.863,.622,.618,.548),(1.657,.581,.277,.405),(2.159,.46,.164,.312)],glass,power=.67,n=56)
for x,w,h,z in [(-.612,.696,.669,.623),(-.481,.696,.691,.621),(.801,.661,.676,.548),(1.688,.596,.307,.395)]:
    hull('Compression hoop',[(x-.025,w,h,z),(x+.025,w,h,z)],gold if x==-.481 else steel,power=.67,n=36)
for s in (-1,1):
    spar('Canopy latch rail',[(-1.13,s*.669,.716),(-.52,s*.729,.673),(.83,s*.69,.612),
        (1.588,s*.606,.514),(2.126,s*.45,.366)],.038,silver)
    hull('Sill', [(-1.711,.181,.254,.421),(-.41,.205,.226,.438),(1.368,.112,.156,.321),
        (1.916,.103,.119,.217),(2.148,.076,.082,.14)],jade if s>0 else dye,y=s*.748,power=.61,n=16)
    hull('Sill terminal',[(1.756,.136,.173,.242),(1.869,.129,.142,.214),
        (2.177,.095,.102,.136),(2.251,.071,.074,.093)],steel,y=s*.748,power=.67,n=16)
    hull('Towing lamp',[(2.181,.097,.049,.107),(2.263,.059,.038,.089)],ember,y=s*.748,power=.68,n=12)
    spar('Seat rail',[(-1.617,s*.913,.443),(-.73,s*.952,.457),(.19,s*.931,.426),
        (1.353,s*.87,.335),(1.78,s*.85,.258)],.018,steel)
    for i in range(5):
        block('Airlock latch',-.92+.132*i,s*.867,.608,.077,.139,.032,steel,.003)
hull('Backbone',[(-2.91,.191,.228,.176),(-2.041,.417,.352,.509),(-.842,.424,.315,.816),
    (-.511,.323,.204,.957)],jade2,power=.64)
for j in range(11):
    x=-2.354+j*.139
    block('Heat sink',x,0,.802+j*.032,.083,.579,.081,steel if j%3 else gold,.009)

collection=group('02   Port side • folding sail')
bridge('Carrier',[(2.296,.48),(1.489,1.152),(-1.486,4.107),(-2.697,4.316),(-2.567,3.713),
    (-1.482,2.973),(-2.278,1.928),(-2.056,.647)],-.018,.153,dark,.026)
bridge('Fore spar',[(2.224,.547),(1.519,1.217),(-1.509,4.131),(-1.927,4.163),
    (.738,1.203),(1.571,.526)],.05,.14,silver)
bridge('Port root',[(1.881,.596),(.49,1.933),(-1.353,1.93),(-1.982,1.496),
    (-2.087,.765),(-.109,.716)],.131,.252,dye,.036)
bridge('Root racing band',[(1.57,.907),(.461,1.972),(-1.183,1.932),(-1.09,1.702),(.497,1.692),
    (1.251,.924)],.263,.047,jade)
for i in range(5):
    x=-1.52+i*.174
    bridge('Exhaust grille',[(x,1.063),(x+.107,1.063),(x+.282,1.514),(x+.182,1.514)],.268,.038,steel,.005)
bridge('Primary surface',[(.401,1.994),(-.649,3.116),(-1.584,3.067),(-1.586,2.864),
    (-1.805,1.994)],.048,.107,ceramic)
bridge('Solar tip',[(-.701,3.157),(-1.61,4.047),(-2.539,4.195),(-2.453,3.733),
    (-1.711,3.159)],.051,.111,jade)
bridge('Tip flash',[(-1.087,3.55),(-1.253,3.71),(-2.376,3.823),(-2.224,3.667)],.112,.031,ceramic,.004)
bridge('Trim tab',[(-1.818,2.083),(-1.638,2.936),(-1.934,2.658),(-2.257,2.041)],.044,.13,steel)
for i in range(3):
    x=-1.025+.149*i
    bridge('Chevron',[(x,2.082),(x+.067,2.082),(x-.263,2.82),(x-.33,2.82)],.108,.014,jade2,.003)
for y in [2.019,3.119,3.929]:
    for j in range(7):
        x=(.243 if y<3 else -.978 if y<3.8 else -1.771)-j*(.263 if y<3 else .096)
        block('Lock stud',x,y,.109+.064*y,.031,.032,.011,gold,0)
fin([(-2.474,.102),(-2.698,1.799),(-2.308,1.948),(-.564,.398)],0,.115,steel)
for side in [-1,1]:
    fin([(-2.431,.281),(-2.608,1.721),(-2.33,1.815),(-.831,.486)],.064*side,.019,dye)
    fin([(-2.487,.981),(-2.555,1.468),(-1.979,1.423),(-1.502,.981)],.078*side,.012,jade)
    fin([(-2.353,1.071),(-2.409,1.367),(-2.325,1.367),(-2.272,1.071)],.089*side,.011,ceramic)
fin([(-2.681,1.721),(-2.703,1.835),(-2.281,1.969),(-2.149,1.817)],0,.128,red)
collection=group('03   Starboard • instrument boom')
Y=-1.829
Z=.073
# Open structural truss between the pilot and the main drive.
plate('Main bridge',[(1.979,-.43),(1.748,-1.747),(-2.732,-1.755),(-2.285,-.564)],-.052,.294,dark,.061)
for i in range(3):
    x=1.543-i*1.596
    plate('Lock bridge',[(x,-.693),(x-.093,-1.397),(x-.461,-1.402),(x-.639,-.742)],.142,.301,
        jade if i!=1 else steel,.037)
    for dx in [-.11,-.296]:
        block('Titanium bracket',x+dx,-1.054,.302,.038,.452,.046,gold,.007)
for j in range(4):
    y=-.887-j*.081
    spar('Service pipe',[(-1.949,y,.267),(-.855,y,.362),(-.041,y,.371),
        (.633,y,.375),(1.377,y,.218)],.031,steel if j%2 else gold,10)
hull('Outrigger', [(-2.676,.582,.591,Z),(-1.333,.645,.656,Z),(.347,.63,.621,Z),
    (1.713,.461,.466,Z),(2.914,.261,.254,Z),(3.957,.125,.129,Z)],dark,y=Y,n=40)
for x,r,w,m in [(-2.55,.769,.086,steel),(-1.372,.723,.062,jade),(-1.197,.707,.123,steel),
    (-1.069,.683,.04,ice),(-.629,.71,.116,gold),(-.447,.722,.079,silver),(.519,.681,.083,steel),
    (.647,.669,.055,gold),(1.941,.475,.119,steel),(2.099,.437,.048,ember),(2.226,.415,.088,jade),
    (2.845,.377,.065,steel),(3.306,.268,.052,jade),(3.476,.242,.054,steel)]:
    collar('Service band',x,Y,Z,w,r,m,32)
for i in range(10):
    t=tau*i/10+.019
    petal('Segmented shell',Y,Z,[(-.39,.708),(.124,.729),(.491,.684)],t,t+.587,
        dye if i not in (0,5,8) else jade2,4,.065,.008)
    petal('Nose fairing',Y,Z,[(.711,.669),(.962,.66),(1.585,.546),(1.881,.485)],t,t+.585,
        ceramic if i not in (2,5,7) else jade,5,.054,.006)
    petal('Service chevron',Y,Z,[(1.407,.595),(1.532,.571)],t+.078,t+.354,
        red if i==2 else steel,3,.038,0)
    petal('Induction shoe',Y,Z,[(-1.026,.689),(-.714,.711)],t+.021,t+.339,steel,4,.061,.003)
for i in range(12):
    a=tau*i/12
    petal('Compressor',Y,Z,[(-2.483,.813),(-2.31,.815),(-1.45,.741)],a+.022,a+.497,
        jade if i%4!=3 else steel,4,.092,.008)
    petal('Compressor ribs',Y,Z,[(-2.449,.843),(-2.34,.836)],a+.068,a+.456,silver,4,.046,.006)
    for x,r in [(-2.179,.817),(-1.717,.776)]:
        petal('Shear lug',Y,Z,[(x-.051,r),(x+.051,r)],a+.189,a+.319,gold,2,.073,.005)
hull('Probe casing',[(2.233,.392,.388,Z),(2.804,.321,.309,Z),(3.446,.196,.183,Z),
    (3.855,.176,.153,Z),(4.122,.132,.104,Z)],dye,y=Y,power=.67,n=24)
hull('Survey visor',[(3.557,.219,.176,Z),(3.846,.213,.16,Z),(4.139,.166,.142,Z),
    (4.288,.097,.083,Z)],jade2,y=Y,power=.65,n=24)
for x,r,l,m in [(4.283,.11,.053,steel),(4.326,.083,.045,rubber),(4.355,.067,.041,ice)]:
    collar('Lidar',x,Y,Z,l,r,m,24)
for side in [-1,1]:
    spar('Boom rail',[(1.237,Y+.573*side,.083),(1.978,Y+.467*side,.073),(3.377,Y+.229*side,.041),
        (4.14,Y+.183*side,.023)],.034,steel)
    spar('Luminous strip',[(3.376,Y+.251*side,.043),(4.137,Y+.205*side,.023)],.012,lamp)
# Slender cutaway swept foil cradling the large nacelle.
plate('Starboard rake',[(1.597,-2.14),(.87,-2.527),(-.81,-3.478),(-2.88,-3.209),
    (-2.331,-2.347)],.046,.134,dark,.022)
plate('Pressure surface',[(1.357,-2.197),(-.768,-3.346),(-1.123,-3.26),(-.271,-2.461)],
    .121,.085,jade,.014)
plate('Tip rib',[(-.769,-3.366),(-2.787,-3.139),(-2.464,-2.711),(-1.188,-2.718)],
    .118,.077,dye,.014)
plate('Trailing rim',[(-.835,-3.45),(-2.875,-3.241),(-2.993,-3.111),(-.832,-3.353)],
    .109,.155,steel,.016)
for i in range(7):
    x=-2.311+.145*i
    plate('Air grille',[(x,-2.807),(x+.053,-2.807),(x-.074,-3.058),(x-.127,-3.058)],
        .167,.026,jade2,.004)
block('Starboard position',-2.878,-3.183,.158,.146,.11,.092,ice,.011)

collection=group('04   Turbine • induction drum')
# The floating inductor and dark inset leave negative space all around the core.
for i in range(24):
    a=tau*i/24
    petal('Ring shell',Y,Z,[(-3.401,1.034),(-3.231,1.049),(-2.936,1.012),(-2.701,.908)],
        a+.011,a+.249,dye if i%6 not in (0,1) else jade,3,.087,.007)
    petal('Aft trim',Y,Z,[(-3.443,1.016),(-3.389,1.04)],a+.009,a+.251,steel,3,.123,.002)
    petal('Cold filament',Y,Z,[(-3.422,.909),(-3.196,.916)],a+.032,a+.225,
        ice if i%3 else gold,3,.049,0)
    petal('Fan collar',Y,Z,[(-3.065,.711),(-2.823,.763),(-2.581,.729)],
        a+.016,a+.245,steel if i%4 else gold,3,.061,.006)
    petal('Flow shingles',Y,Z,[(-3.724,.638),(-3.376,.672),(-3.104,.731)],
        a+.019,a+.242,silver if i%4 else jade2,3,.061,.004)
    if i%3==0:
        t=a+.132
        def radial(x,r):
            return (x,Y+r*cos(t),Z+r*sin(t))
        spar('Cage yoke',[radial(-3.222,.613),radial(-3.289,.981)],.066,gold)
        spar('Drive carrier',[radial(-2.592,.616),radial(-2.772,.916)],.079,steel)
        petal('Clamp',Y,Z,[(-3.239,1.081),(-3.092,1.065)],a+.049,a+.205,gold,2,.07,.004)
for x,r,w,m in [(-2.886,.707,.618,rubber),(-3.348,.617,.456,dark),(-3.554,.627,.083,steel),
    (-3.713,.599,.056,gold),(-3.747,.562,.037,ice),(-3.768,.506,.031,steel),
    (-3.798,.446,.041,rubber),(-3.827,.36,.027,ice),(-3.848,.302,.024,dark)]:
    collar('Primary throat',x,Y,Z,w,r,m,48)

collection=group('05   Auxiliary drives')
jets=[(-3.876,Y,Z,.387)]
def vernier(x,y,z,r):
    jets.append((x-.033,y,z,r*.648))
    hull('Thrust spool',[(x+r*t,r*w,r*w,z) for t,w in
        [(.243,.826),(.771,.949),(1.514,.96),(2.25,.78),(3.12,.403)]],dark,y,n=28)
    for dx,w,l,m in [(1.901,.901,.127,silver),(1.243,.973,.128,steel),(1.076,.959,.12,gold),
        (.904,.926,.127,jade),(.299,.901,.114,steel),(.169,.861,.111,ice),(.064,.761,.12,rubber)]:
        collar('Secondary ring',x+dx*r,y,z,l*r,r*w,m,28)
    for i in range(12):
        t=i*tau/12
        petal('Vector petals',y,z,[(x,.959*r),(x+.769*r,1.01*r)],
            t+.019,t+.499,steel if i%4 else silver,2,.041,.002)
vernier(-3.212,.094,.081,.51)
vernier(-3.063,1.594,.149,.365)
vernier(-2.901,3.966,.318,.246)
for y,z,x,r in [(1.594,.149,-2.579,.365),(3.966,.318,-2.551,.242)]:
    hull('Engine cover',[(x+t*r,w*r,w*r,z) for t,w in [(0,.888),(.881,1.114),
        (2.19,1.18),(3.064,.989),(5.138,.334)]],jade if y>3 else ceramic,y,n=24)
    collar('Fairing band',x+1.399*r,y,z,.097,1.177*r,steel,24)
    collar('Fairing light',x+4.911*r,y,z,.051,.435*r,ember,16)
    for k in range(4):
        block('Vent',x+(1.79+.199*k)*r,y,z+1.131*r,.041,.733*r,.051,steel,.006)
block('Port lock',-2.662,3.962,.574,.247,.111,.063,red,.009)

collection=group('06   Stencils and inspection ports')
# Fleet number cut from individual foil strokes.
def glyph(cx,cy,number,span=.18):
    for bit,(dx,dy,w,h) in enumerate([(0,1,.84,.114),(.5,.5,.122,.867),(.5,-.5,.122,.866),
        (0,-1,.867,.122),(-.5,-.5,.122,.866),(-.5,.5,.122,.866),(0,0,.867,.115)]):
        if number&(1<<bit):
            block('Fleet 19',cx+dx*span,cy+dy*span,.168,w*span,h*span,.006,jade2,0)
glyph(-1.384,-2.973,0x06,.153)
glyph(-1.202,-2.973,0x6f,.153)
# Reinforced titanium treads and tiny stepped loading marks.
for i in range(8):
    x=-.557+i*.067
    bridge('Warning hatch',[(x,1.42),(x+.031,1.42),(x+.123,1.601),(x+.089,1.601)],
        .268,.036,red if i%2 else jade2,.002)
for i in range(10):
    x=-1.419+i*.076
    bridge('Access seam',[(x,2.038),(x+.034,2.038),(x+.038,2.104),(x,2.104)],
        .123,.014,steel,.002)

collection=group('07   Metrology and service panels')
# Mast, reinforced window rail and conformal service covers.
for sign in [-1,1]:
    spar('Windscreen seal',[(-.595,sign*.515,1.128),(.341,sign*.51,1.169),
        (.819,sign*.477,1.047),(1.658,sign*.45,.647),(2.161,sign*.355,.425)],.016,steel)
    for j in range(4):
        x=-.09+j*.137
        block('Latch stud',x,sign*.93,.511-j*.01,.047,.039,.037,gold,0)
    hull('Shoulder end cap',[(-1.793,.193,.263,.408),(-1.671,.198,.274,.412),
        (-1.516,.189,.251,.426)],steel,y=sign*.748,n=16,power=.64)
    spar('Rescue decal',[(.521,sign*.85,.519),(.814,sign*.829,.483)],.016,red)
# Flush geodesic sensors on the survey fairing. Each skin edge follows
# the taper of the underlying shell.
hull('Thermal break',[(2.334,.699,.399,-.001),(2.399,.693,.391,-.011)],steel,n=32,power=.69)
hull('Access panel',[(2.201,.192,.078,.367),(2.422,.277,.079,.304),
    (2.658,.222,.068,.254),(2.788,.132,.054,.225)],jade2,n=20,power=.53)
for i in range(4):
    block('Metering window',2.315+i*.084,0,.434-.018*i,.039,.346,.039,silver if i else ember,.004)
hull('Foil nose rail',[(2.709,.145,.041,.238),(2.908,.119,.052,.17),(3.113,.069,.044,.102)],
    steel,n=18,power=.61)
for i in range(7):
    x=2.327+.064*i
    r=.395-i*.009
    petal('Telemetry louvers',Y,Z,[(x-.016,r),(x+.016,r)],1.073,2.067,steel,4,.049,0)
for i in range(8):
    angle=tau*i/8
    petal('Boom collar',Y,Z,[(2.817,.391),(2.926,.365)],angle+.038,angle+.746,
        jade if i%2 else silver,4,.052,.004)
    petal('Maintenance bay',Y,Z,[(3.038,.311),(3.266,.267)],angle+.026,angle+.757,
        jade2 if i%2 else dye,4,.056,.003)
for i in range(6):
    x=.792+i*.087
    petal('Inspection taps',Y,Z,[(x,.699-i*.011),(x+.051,.692-i*.011)],1.372,1.798,steel,2,.079,.003)
# Little running lights and service plates picked out in copper.
for i in range(6):
    x=-2.24+i*.114
    petal('Thermal relay',Y,Z,[(x,.853-.008*i),(x+.06,.846-.008*i)],
        1.258,1.801,steel if i%2 else gold,3,.091,.004)
for i in range(4):
    x=-.264+.129*i
    petal('Skin marker',Y,Z,[(x,.733+i*.005),(x+.053,.739+i*.005)],
        2.013,2.429,red if i<2 else jade2,3,.059,.004)
for side in [-1,1]:
    for j in range(8):
        x=-2.166+.162*j
        block('Service rectangle',x,side*.457,.805+.029*j,.105,.129,.043,steel,.006)
    spar('Aft cable', [(-2.641,side*.471,.543),(-2.105,side*.522,.781),
        (-1.04,side*.537,.962),(-.703,side*.518,.974)],.032,steel)
    spar('Copper conduit',[(-2.538,side*.412,.614),(-2.178,side*.422,.792),
        (-1.06,side*.451,.964),(-.734,side*.419,1.067)],.021,gold)
# Coaxial rings around each drive disappear behind the animating thrust.
for idx,(x,y,z,rr) in enumerate(jets):
    r=rr/.648 if idx else .505
    for d,rad,mat in [(.058,.643,steel),(.047,.496,rubber),(.031,.38,ice),(.012,.304,steel)]:
        collar('Recessed ignition',x+d*r,y,z,.022*r,rad*r,mat,24)
    if idx:
        for i in range(12):
            a=i*tau/12
            petal('Nozzle clasp',y,z,[(x+r*.135,r*.997),(x+r*.271,r*1.013)],
                a+.039,a+.459,gold if i%3==0 else silver,2,.045,0)
# Stepped mission crest in the primary surface.
for i in range(2):
    x=-.48+i*.148
    bridge('Gold mark',[(x,2.111),(x+.067,2.111),(x-.264,2.824),(x-.33,2.824)],.111,.015,
        jade if i else gold,.003)

collection=group('08   Messenger • lower deck')
# Dense ballast spine connects the deck grille to the thermal carrier.
hull('Thermal bridge',[(-2.511,.41,.109,.578),(-2.313,.459,.164,.651),
    (-1.02,.443,.169,.945),(-.755,.41,.141,.984)],jade2,n=20,power=.46)
hull('Radiator inset',[(-2.471,.311,.088,.661),(-2.32,.314,.11,.676),
    (-.989,.319,.121,.983),(-.846,.313,.094,1.028)],rubber,n=20,power=.41)
for sign in [-1,1]:
    spar('Service spine',[(-2.58,sign*.332,.598),(-2.319,sign*.341,.772),
        (-1.009,sign*.339,1.068),(-.696,sign*.32,1.131)],.032,silver)
    # Underbody skids, narrow-lens lamps and de-icing conductors.
    hull('Landing shoe',[(-1.831,.073,.103,-.482),(-1.233,.166,.134,-.622),
          (.553,.171,.128,-.618),(1.157,.111,.098,-.563),(1.788,.064,.067,-.427)],
         jade2,y=sign*.552,n=16,power=.52)
    hull('Titanium runner',[(-1.366,.122,.073,-.649),(-.966,.142,.095,-.707),
        (.126,.146,.094,-.706),(.92,.116,.061,-.652)],steel,y=sign*.552,n=16,power=.48)
    spar('Working lamp',[(-.52,sign*.701,-.678),(.113,sign*.702,-.676)],.018,ice)
    for i in range(5):
        block('Rear clip',-1.771+i*.107,sign*.766,-.383,.074,.059,.11,steel,.004)
hull('Intake keel',[(-2.39,.214,.114,-.34),(-1.241,.333,.244,-.534),
    (.287,.328,.277,-.536),(1.541,.245,.144,-.483),(2.056,.191,.164,-.287)],
    dye,n=20,power=.58)
for i in range(8):
    block('Lower grille',-.861+.141*i,0,-.806,.081,.411,.04,steel,.004)
# Arctic stripe and guard on the remote foil. Rivets are flush with the metal.
bridge('Folding hinge',[(-1.042,3.519),(-1.589,4.104),(-1.88,4.137),(-1.211,3.468)],
    .152,.069,steel,.012)
bridge('Blade mark',[(-1.396,3.861),(-1.549,4.036),(-1.813,4.069),(-1.641,3.876)],
    .191,.022,red,.004)
bridge('Hinge rail',[(1.063,1.588),(.58,2.127),(-.866,3.39),(-1.286,3.539),
    (.906,1.386)],.106,.054,steel,.006)
# Slipway vents low in the shoulder plates.
for sign in [-1,1]:
    for j in range(4):
        x=-1.751+.133*j
        block('Gauge slit',x,sign*.898,.658,.063,.029,.056,steel,.002)
        block('Gauge status',x,sign*.914,.659,.037,.014,.026,ember if j==0 else silver,0)
    hull('Pilot trim',[(.944,.119,.059,.535),(1.127,.131,.063,.501),
        (1.551,.108,.052,.429)],jade2,y=sign*.749,n=12,power=.49)

collection=group('09   Studio')
softbox('Key',(3,-5,9),6,1360,(1,.84,.735))
softbox('Rim',(-4,5,3),4.5,1240,(.46,.74,1))
softbox('Edge',(6,4,.25),4,760,(1,.517,.246))
softbox('Belly',(-4,-6,1),3.7,680,(.534,.824,1))
cam=bpy.data.objects.new('Vesper • catalogue',bpy.data.cameras.new('Studio perspective'))
collection.objects.link(cam)
sc.camera=cam
cam.location=(9.3,-11.4,8.77)
cam.data.lens=55
point(cam)
sc.world=bpy.data.worlds.new('Studio')
sc.world.color=(.019,.028,.041)
sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage=1728,1080,100
sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.threads_mode='FIXED'
sc.render.threads=3
sc.eevee.taa_render_samples=32
sc['drive_centres']=[v for jet in jets for v in jet]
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
bpy.ops.wm.save_as_mainfile(filepath=str(ASSET),compress=True)
# Blender keeps the current absolute save name in its DNA header even when
# all dependencies are embedded. Clear just that field before distribution.
import zstandard as zstd
from io import BytesIO
with zstd.ZstdDecompressor().stream_reader(BytesIO(ASSET.read_bytes())) as reader:
    raw=reader.read()
name=str(ASSET).encode()
raw=raw.replace(name,b'Vesper.blend'.ljust(len(name),b'\0'))
home=str(Path.home()).encode()
raw=raw.replace(home,b'//'.ljust(len(home),b'\0'))
assert b'/Users/' not in raw and b'/home/' not in raw
ASSET.write_bytes(zstd.ZstdCompressor(level=7).compress(raw))
if dest:=os.getenv('VESPER_RENDER'):
    sc.render.filepath=dest
    bpy.ops.render.render(write_still=True)
    cam.location=(-10.6,-7.2,6.83);cam.data.lens=39;point(cam,(-.55,-.166,.17))
    sc.render.filepath=dest.replace('.png','-aft.png')
    bpy.ops.render.render(write_still=True)
    cam.location=(10.5,8,11);cam.data.lens=51;point(cam)
    sc.render.filepath=dest.replace('.png','-port.png')
    bpy.ops.render.render(write_still=True)
