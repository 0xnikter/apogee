"""Hull 42 • twin-wing studio study. Blender 4.5, metres, +X nose.
Build: nice -n 10 python -I Tools/Twin.py
Set TWIN_PREVIEW=1 for two EEVEE studio proofs. Writes only the source and an
isolated raw mesh chunk. Assembly into an APC2 library is a separate step.
Proportions from the Episode IV model and StarWars.com TIE Fighter databank.
All shapes, surface treatments, camera and lighting are procedural.
"""
import math, os, random, struct, bpy, bmesh
from math import cos,sin,pi,tau,sqrt
from mathutils import Vector as V
from pathlib import Path
from io import BytesIO
import zstandard as zstd

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT.parent/'twin'
OUT.mkdir(exist_ok=True)
ASSET=ROOT/'SourceMedia'/'Twin.blend'
rng=random.Random(42)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='APOGEE    /    42    •    Twin'
sc.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0

def finish(name,rgb,m=.42,r=.395,emit=0,paint=False,aged=True):
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*rgb,1)
    mat.use_nodes=True
    mat['weathered']=aged
    mat['livery']=paint
    b=mat.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*rgb,1)
    b.inputs['Emission Color'].default_value=(*rgb,1)
    b.inputs['Emission Strength'].default_value=emit
    b.inputs['Roughness'].default_value=r
    b.inputs['Metallic'].default_value=m
    if aged:
        nodes=mat.node_tree.nodes
        connect=mat.node_tree.links.new
        coord=nodes.new('ShaderNodeTexCoord'); coord.location=(-1100,-90)
        noise=nodes.new('ShaderNodeTexNoise'); noise.location=(-850,-90)
        noise.inputs['Scale'].default_value=31
        noise.inputs['Detail'].default_value=6
        noise.inputs['Roughness'].default_value=.73
        connect(coord.outputs['Object'],noise.inputs['Vector'])
        oxide=nodes.new('ShaderNodeValToRGB');oxide.location=(-575,70)
        for elem,pos,f in zip(oxide.color_ramp.elements,(.32,.62),(.59,1.08)):
            elem.position=pos; elem.color=(*(v*f for v in rgb),1)
        connect(noise.outputs['Fac'],oxide.inputs['Fac'])
        connect(oxide.outputs['Color'],b.inputs['Base Color'])
        bump=nodes.new('ShaderNodeBump');bump.location=(-375,-185)
        bump.inputs['Strength'].default_value=.18
        bump.inputs['Distance'].default_value=.0015
        connect(noise.outputs['Fac'],bump.inputs['Height'])
        connect(bump.outputs['Normal'],b.inputs['Normal'])
    return mat

shell=finish('Pale silver lacquer',(.443,.493,.553))
trim=finish('Edge wear',(.594,.649,.716))
shadow=finish('Old plating',(.252,.298,.36))
gun=finish('Spring steel',(.117,.147,.179),.69,.325)
ink=finish('Seam graphite',(.009,.013,.021),.24,.5,aged=False)
black=finish('Collector black',(.004,.006,.009),.87,.59,aged=False)
cell=finish('Silicon dioxide',(.019,.024,.036),.87,.59,aged=False)
etch=finish('Fine conductor',(.044,.054,.064),.87,.59,aged=False)
glass=finish('Obsidian glazing',(.009,.021,.036),.69,.127,aged=False)
ruby=finish('Running light',(.995,.005,.002),.13,.28,3.8,aged=False)
paint=finish('Squadron trim',(.818,.853,.882),paint=True)
plates=[shell,shell,shell,shadow,trim]
X,Y,Z=[V(v) for v in [(1,0,0),(0,1,0),(0,0,1)]]
O=V((0,0,0))
group=None
batch={}

def flush():
    for (name,mat,bevel,smooth),(vv,ff) in batch.items():
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(vv,[],ff); mesh.materials.append(mat); mesh.update()
        bm=bmesh.new();bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        for edge in bm.edges:
            edge.smooth=smooth and edge.calc_face_angle(0)<.62
        bm.to_mesh(mesh);bm.free()
        if smooth:
            for p in mesh.polygons: p.use_smooth=True
        ob=bpy.data.objects.new(name,mesh);group.objects.link(ob)
        if bevel:
            mod=ob.modifiers.new('Milled edges','BEVEL')
            mod.width=bevel;mod.segments=2 if bevel>=.005 else 1
            mod.limit_method='ANGLE';mod.angle_limit=.49
            mod.harden_normals=True
            ob.modifiers.new('Surface normals','WEIGHTED_NORMAL').keep_sharp=True
    batch.clear()

def section(name):
    global group
    flush()
    group=bpy.data.collections.new(name)
    sc.collection.children.link(group)

def loft(name,rings,mat,bevel=0,smooth=False,loop=False):
    vs,fs=batch.setdefault((name,mat,bevel,smooth),([],[]))
    off=len(vs); n=len(rings[0]);k=len(rings)
    vs.extend(tuple(a) for ring in rings for a in ring)
    if not loop:
        fs.extend([tuple(off+j for j in reversed(range(n))),tuple(off+n*(k-1)+j for j in range(n))])
    for i in range(k if loop else k-1):
        a,b=off+i*n,off+((i+1)%k)*n
        for j in range(n):
            t=(j+1)%n
            fs.append((a+j,a+t,b+t,b+j))

def plate(name,p,normal,depth,mat,b=0):
    loft(name,[[V(q)+side*normal*depth*.5 for q in p] for side in (-1,1)],mat,b)

def box(name,c,size,mat,b=0,u=X,v=Y,w=Z):
    a,d,h=size
    plate(name,[V(c)+u*(i*a*.5)+v*(j*d*.5) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],w,h,mat,b)

def rod(name,p,q,r,mat,n=10):
    a,b=V(p),V(q)
    d=(b-a).normalized()
    u=d.cross(Y if abs(d.y)<.8 else X).normalized()
    v=d.cross(u)
    loft(name,[[c+r*(cos(i*tau/n)*u+sin(i*tau/n)*v) for i in range(n)] for c in (a,b)],mat,0,n>10)

def ring(name,base,axis,profile,mat,n=48,angle=0,loop=False,smooth=True):
    u=Y if abs(axis.x)>.5 else X
    v=axis.cross(u)
    angles=[angle+tau*i/n for i in range(n)]
    loft(name,[[V(base)+axis*x+r*(u*cos(a)+v*sin(a)) for a in angles]
          for x,r in profile],mat,0,smooth,loop)

def rim(name,base,axis,d,r,w,h,mat,n=48,angle=0):
    s=min(w,h)*.19
    ring(name,base,axis,[(d,r-w),(d,r),(d+h-s,r),(d+h,r-s),(d+h,r-w+s),(d+h-s,r-w)],mat,n,angle,True,n>14)

def polar(a):
    return Y*cos(a)+Z*sin(a)

section('01    Pressure shell')
# A truncated sphere keeps the canopy and aft window wells recessed.
def shape(a,R=.718):return (R*cos(a),R*sin(a))
ring('Pressure vessel',O,X,[shape(.702+i*(2.715-.702)/36) for i in range(37)],gun,80)
def patch(a,b,t,v,R,mat,n=6,m=6):
    rings=[]
    for i in range(n+1):
        f=a+(b-a)*i/n
        rings.append([length*(cos(f)*X+sin(f)*polar(t+(v-t)*j/m))
                     for length,js in [(R,range(m+1)),(R-.017,range(m,-1,-1))] for j in js])
    loft('Curved armour',rings,mat,0,True)

for row,(a,b,N) in enumerate([(.69,1.15,8),(1.15,1.586,12),(1.586,2.074,12),(2.074,2.438,12),(2.438,2.729,10)]):
    for i in range(N):
        f=tau*i/N
        patch(a+.004,b-.004,f+.003,f+tau/N-.003,.731+rng.random()*.002,shell,6,8)
        if (row+i)%3!=0:
            patch(a+.065,a+.132,f+.065,f+.159,.737,shadow if i%2 else trim,2,2)
for i in range(8):
    a=1.585
    patch(a-.017,a+.017,i*pi/4+.007,(i+1)*pi/4-.007,.742,trim,2,7)

# Panel latches in the dorsal and ventral shoulder recesses.
for s in (-1,1):
    for side in (-1,1):
        for i in range(3):
            angle=(.788+.038*i)*side+(pi if s<0 else 0)
            patch(1.838,2.012,angle-.012,angle+.012,.739,gun,3,2)
            patch(.899,.982,angle-.011,angle+.011,.74,shadow,2,2)
        a=(.591*side)+(pi if s<0 else 0)
        patch(2.121,2.292,a-.107,a+.107,.742,shadow,3,3)
        patch(2.152,2.254,a-.086,a+.086,.749,shell,3,3)
        patch(2.181,2.207,a-.074,a+.074,.755,gun,2,3)

section('02    Eight-pane canopy')
# The outer arc of each pane is circular. Its inner edge is one of
# eight flat sides. Both edges share a staggered double glazing bead.
rim('Fairing',O,X,.522,.487,.082,.084,shell,72)
rim('Rubber gasket',O,X,.589,.462,.056,.045,ink,72)
rim('Canopy retaining band',O,X,.6,.476,.028,.034,trim,72)
rim('Window lip',O,X,.628,.445,.024,.021,gun,72)
for i in range(8):
    a=i*pi/4;b=(i+1)*pi/4
    corners=[polar(a),polar(b)]
    arc=[polar(a+j*pi/32) for j in range(9)]
    loft('Sloping glass',[[X*x+r*v for v in vec]+[X*(x-.033)+r*v for v in vec[::-1]]
         for x,r,vec in [(.632,.434,arc),(.739,.211,[corners[0].lerp(corners[1],j/8) for j in range(9)])]],glass,0,True)
    along=polar(a);across=polar(a+pi/2)
    for offset,width,col in [(0,.0195,ink),(.009,.0125,gun),(.014,.006,shadow)]:
        loft('Window web',[[X*(x+dx+offset)+along*r+across*width*k for dx,k in [(0,-1),(0,1),(-.029,1),(-.029,-1)]]
            for x,r in [(.649,.433),(.759,.21)]],col,.0015)
    for j in [-1,1]:
        a1=a+j*.063
        rod('Rim stud',.632*X+.464*polar(a1),.638*X+.464*polar(a1),.0075,gun,8)
ring('Centre glazing',O,X,[(.701,.215),(.748,.217)],glass,8,smooth=False)
rim('Octagonal seal',O,X,.726,.235,.047,.03,ink,8)
rim('Octagonal frame',O,X,.743,.231,.03,.021,gun,8)
rim('Pressure bead',O,X,.755,.207,.008,.01,trim,8)
for s in (-1,1):
    y=s*.43
    box('Brow support',(.422,y,.361),(.116,.127,.234),shadow,.024)
    box('Rounded brow',(.475,y,.368),(.076,.097,.238),shell,.031)
    box('Brow trim',(.507,y,.383),(.021,.069,.175),trim,.01)
    for i in range(2):
        box('Cheek latch',(.48,s*(.528+i*.044),.015),(.128,.032,.066),shadow,.005)
    box('Cheek hinge',(.542,s*.542,.011),(.034,.118,.026),gun,.005)
    for sign in (-1,1):
        box('Inspection plate',(.485,s*.5,sign*.096),(.037,.068,.025),gun,.002)
    y=s*.225
    rod('Lower housing',(.368,y,-.492),(.517,y,-.492),.094,shadow,16)
    rod('Lens shoulder',(.502,y,-.492),(.55,y,-.492),.066,shell,16)
    rod('Dark lens',(.542,y,-.492),(.562,y,-.492),.042,ink,16)
    rim('Lens bead',V((0,y,-.492)),X,.551,.043,.012,.014,gun,16)
box('Keel housing',(.463,0,-.551),(.119,.155,.091),shadow,.017)
rod('Keel port',(.512,0,-.55),(.565,0,-.55),.042,gun,20)

section('03    Dorsal and ventral hatches')
for side in [-1,1]:
    A=side*Z
    rim('Panel seam',O,A,.551,.471,.034,.033,ink)
    rim('Hatch coaming',O,A,.56,.468,.04,.038,shell)
    rim('Inner seal',O,A,.577,.439,.018,.036,gun)
    for k in range(12):
        a,b=(k+.025)*pi/6,(k+.975)*pi/6
        rings=[]
        for r in [.422,.35,.28,.21,.153,.102]:
            h=sqrt(.747**2-r*r)+.003
            rings.append([A*(h-d)+r*(X*cos(t)+Y*sin(t))
                          for d,js in [(0,range(6)),(.028,range(5,-1,-1))]
                          for j in js for t in [a+(b-a)*j/5]])
        loft('Segmented hatch',rings,shell if k%4 else shadow,0,True)
        u=X*cos((a+b)*.5)+Y*sin((a+b)*.5)
        v=Z.cross(u)
        rod('Hatch fastener',u*.37+A*.636,u*.37+A*.661,.009,gun,8)
        if k%3==0:
            for j in range(4):
                r=.204+.034*j
                h=sqrt(.75**2-r*r)
                box('Cooling slit',u*r+A*h,(.012,.086,.009),ink,0,u,v,Z)
    ring('Hatch crown',O,A,[(.724,.147),(.752,.137),(.759,.107)],trim,24)
    rod('Pressure pin',A*.747,A*.81,.046,shadow,12)
    rim('Pin collar',O,A,.755,.074,.022,.021,gun,24)
    for s in (-1,1):
        box('Step',(.118,s*.42,side*.576),(.113,.041,.046),trim,.006)

section('04    Aft window and twin lights')
A=-X
rim('Aft flare',O,A,.53,.463,.08,.078,shadow)
ring('Engine access',O,A,[(.568,.433),(.626,.407),(.666,.365),(.707,.341)],shell,48)
rim('Service ring',O,A,.666,.367,.046,.045,trim)
rim('Inspection seam',O,A,.698,.329,.038,.023,gun)
ring('Black viewport',O,A,[(.715,.302),(.731,.302)],ink,6,0,smooth=False)
rim('Hexagon bezel',O,A,.711,.304,.032,.037,trim,6)
rim('Window shadow',O,A,.734,.274,.021,.013,gun,6)
for i in range(-4,5):
    z=.045*i
    box('Aft blind',(-.736,0,z),(.009,.453-abs(z)*1.13,.013),shadow,.001)
for i in range(18):
    u=polar(tau*i/18)
    rod('Bezel screw',u*.345+A*.704,u*.345+A*.715,.009,gun,8)
drives=[]
for s in [-1,1]:
    q=Y*s*.476
    for dz in [-.19,.19]:
        d=q+Z*dz
        box('Cooling ridge',d+A*.5,(.108,.163,.077),shadow,.01)
        for j in range(4):
            box('Louvres',d+A*.552+Y*(j-1.5)*.032,(.033,.013,.081),trim,.002)
    box('Light shroud',q+A*.532,(.134,.15,.25),gun,.021)
    for x,r,col in [(.575,.109,shell),(.605,.084,ink),(.626,.071,shadow),(.639,.052,gun)]:
        rod('Drive casing',q+A*(x-.033),q+A*x,r,col,24)
    rim('Drive bezel',q,A,.626,.063,.017,.024,ink,24)
    rod('Red engine',q+A*.632,q+A*.651,.043,ruby,24)
    drives.extend([-.654,s*.476,0,.041])
    for j in [-1,1]:
        box('Latch',(-.578,s*.333,j*.297),(.066,.095,.115),shadow,.008)
        box('Lock',(-.608,s*.333,j*.297),(.037,.045,.089),trim,.005)
    for j in range(5):
        d=V((-.47,s*(.064+j*.03),.527))
        box('Heat flutes',d,(.14,.015,.031),gun,.002,(X+Z).normalized(),Y,(Z-X).normalized())

# Tapered pylons with fins, inner copper runs and exposed outer brace work.
for s in [-1,1]:
    section('05    Port yoke' if s>0 else '06    Starboard yoke')
    A=Y*s
    ring('Tapered yoke',O,A,[(.491,.424),(.697,.372),(.884,.314),(1.2,.263),(1.374,.203),
          (1.533,.168),(1.777,.171),(1.93,.243)],shell,40)
    for y,r,t in [(.649,.383,.082),(.793,.345,.034),(1.23,.265,.056),(1.322,.245,.023),
                  (1.447,.189,.037),(1.677,.19,.015),(1.803,.22,.031)]:
        rim('Yoke band',O,A,y,r+.011,.041,t,shadow,36)
        rim('Band highlight',O,A,y+t*.15,r+.014,.013,t*.23,trim,36)
    for f in [-1,1]:
        p=[(.423,.565),(.715,.541),(.856,.397),(1.273,.307),(1.392,.228),(1.697,.218),
           (1.911,.322),(1.911,.102),(.504,.19)]
        plate('Torsion web',[(f*x,s*y,0) for y,x in p],Z,.082,shell,.008)
        for t in [-1,1]:
            plate('Web facing',[(f*x,s*y,t*.051) for y,x in
                  [(.665,.513),(.753,.465),(1.26,.299),(1.299,.272),(.679,.374)]],Z,.022,shadow,.006)
            plate('Canted brace',[(f*x,s*y,t*z) for y,x,z in
                  [(.595,.328,.318),(1.236,.237,.212),(1.285,.304,.045),(.598,.51,.045)]],
                  V((f*.7,0,t*.7)),.032,trim,.004)
            for i in range(5):
                y=.861+.07*i
                box('Relay comb',(f*(.385-.27*(y-.86)),s*y,t*.125),(.055,.024,.135),shell,.005)
        box('Tension lock',(f*.212,s*1.443,0),(.066,.092,.183),shadow,.008)
        box('Latch cap',(f*.251,s*1.443,0),(.022,.048,.118),trim,.005)
        box('Flight colour',(f*.265,s*1.443,.011),(.009,.051,.041),paint)
        rod('Long conduit',(f*.116,s*1.293,.155),(f*.116,s*1.857,.155),.022,gun)
        rod('Long conduit',(f*.116,s*1.293,-.155),(f*.116,s*1.857,-.155),.022,gun)
    for t in [-1,1]:
        A=Y*s
        web=[(.46,.484),(.72,.391),(1.21,.283),(1.35,.208),(1.21,.183),(.52,.233)]
        plate('Top reinforcement',[(0,s*y,t*z) for y,z in web],X,.151,shell,.008)
        rod('Ridge pipe',(0,s*.735,t*.394),(0,s*1.206,t*.292),.016,trim,10)
        for k in range(5):
            box('Strip',(0,s*(.934+k*.052),t*(.35-k*.011)),(.104,.025,.02),gun,.003)
        box('Brake',(0,s*1.332,t*.247),(.106,.098,.073),shadow,.006)

# Dark wafer fields and metallic lattice are modelled on both sides. The
# etched conductors are shallow and batched to avoid per-object overhead.
outline=[V((x,0,z)) for x,z in [(2.063,0),(1.218,2.60),(-1.218,2.60),(-2.063,0),(-1.218,-2.60),(1.218,-2.60)]]
for s in [-1,1]:
    section('07    Port collector' if s>0 else '08    Starboard collector')
    mid=Y*(1.909*s)
    plate('Carbon substrate',[mid+v*.994 for v in outline],Y,.041,black,.003)
    for i,a in enumerate(outline):
        b=outline[(i+1)%6]
        u=(b-a).normalized()
        v=Y.cross(u)
        if v.dot(a)<0:v=-v
        plate('Hexagon rail',[mid+e for e in [a,b,b*.967,a*.967]],Y,.086,shell,.007)
        for direction in [-1,1]:
            A=s*direction*Y
            center=mid+.023*A
            # Sixth of a radial array; primary bus lines run across
            # the full cell. Finer lines distinguish adjacent strings.
            for j in range(-18,19):
                a1=(a+b)*.5+(b-a)*(j/39)
                r=abs(j)/19.5
                d=a1-((b-a)*j/39)
                start=max(.15,r+.022)
                end=.954
                if start>=end: continue
                q=center+(b-a)*j/39+d*((end+start)*.5)
                box('Cell channels',q,((end-start)*d.length,.003,.008 if j%4 else .012),
                    cell if j%4 else etch,0,d.normalized(),Y,u)
            for j in range(1,11):
                t=.05+.081*j
                box('Cell strings',center+.002*A+(a+b)*.5*t,((a-b).length*t*.957,.002,.0035),cell,0,u,Y,v)
            for scale,depth,width,col in [(.969,.043,.013,gun),(.98,.047,.015,trim)]:
                box('Collector seam',mid+A*depth+(a+b)*(.5*scale),((b-a).length*scale*.983,.008,width),col,0,u,Y,v)
            for j in [.18,.52,.827]:
                point=mid+A*.045+(a.lerp(b,j))*.981
                box('Rail clip',point,(.092,.014,.056),shadow,.002,u,Y,v)
                box('Clip inlay',point+A*.008,(.064,.004,.014),trim,0,u,Y,v)
            ray=a.normalized()
            cross=Y.cross(ray)
            d=a.length
            def brace(name,profile,offset,h,col,bevel):
                plate(name,[mid+A*offset+ray*x+cross*w for x,w in profile],A,h,col,bevel)
            brace('Radial spar',[(.192,-.102),(.55,-.073),(d-.05,-.045),(d-.05,.045),(.55,.073),(.192,.102)],.042,.052,shell,.004)
            brace('Spar channel',[(.34,-.04),(d-.12,-.019),(d-.12,.019),(.34,.04)],.07,.008,gun,0)
            for k in [-1,1]:
                rod('Spar bead',mid+A*.069+ray*.39+cross*k*.051,mid+A*.069+ray*(d-.092)+cross*k*.03,.009,trim,6)
            for k in range(5):
                x=.426+k*(d-.65)/4
                box('Splice',mid+A*.076+ray*x,(.08,.014,.077),shadow,0,ray,Y,cross)
                box('Seam',mid+A*.085+ray*x,(.026,.009,.075),trim,0,ray,Y,cross)
            brace('Corner gusset',[(d-.212,-.039),(d-.095,-.087),(d-.036,0),(d-.095,.087),(d-.212,.039)],.074,.015,shell,.002)
    for direction in [-1,1]:
        A=s*direction*Y
        for offset,r,m in [(.08,.422,gun),(.102,.38,shell),(.13,.317,shadow),(.149,.278,trim)]:
            ring('Hub block',mid,A,[(offset-.066,r),(offset-.012,r),(offset,r-.024)],m,6,0,smooth=False)
        for k in range(6):
            ray=outline[k].normalized(); across=Y.cross(ray)
            pos=mid+A*.113+ray*.297
            box('Hub arm',pos,(.202,.061,.116),shell,.006,ray,Y,across)
            box('Hub recess',pos+A*.031,(.139,.015,.064),gun,.002,ray,Y,across)
            for a in [-1,1]:
                rod('Hub lock',pos+ray*.039*a+A*.036,pos+ray*.039*a+A*.052,.024,trim,8)
        if direction==1:
            rod('Cap',mid+A*.144,mid+A*.161,.216,gun,24)
            rim('Cap seal',mid,A,.159,.217,.022,.024,trim,28)
            ring('Centre hub',mid,A,[(.158,.148),(.183,.148),(.208,.113)],shell,6,smooth=False)
            rim('Cap facet',mid,A,.204,.1,.036,.018,shadow,6)
            for k in range(12):
                u=V((cos(k*pi/6),0,sin(k*pi/6)))
                box('Service pack',mid+A*.179+u*.175,(.042,.035,.043),rng.choice(plates),.003,u,Y,Y.cross(u))

section('09    Studio')
def point(ob):
    ob.rotation_euler=(-ob.location).to_track_quat('-Z','Y').to_euler()
def soft(name,p,energy,size,color):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.energy,lamp.size,lamp.color=energy,size,color
    lamp.use_shadow=False
    ob=bpy.data.objects.new(name,lamp);group.objects.link(ob)
    ob.location=p;point(ob)
soft('High key',(4,-3,7),820,4,(1,.91,.816))
soft('Sky',(-3,4,4),1010,3,(.485,.735,1))
soft('Forward strip',(6,1,-1.7),290,3,(.643,.81,1))
soft('Aft strip',(-6,-1,.3),330,3,(.688,.784,1))
soft('Glint',(-1,-6,-2),200,3,(.66,.794,1))
cam=bpy.data.objects.new('Twin    /    Profile',bpy.data.cameras.new('Studio perspective'))
group.objects.link(cam);sc.camera=cam
cam.location=(11.4,-5.75,3.54);cam.data.lens=55;point(cam)
sc.world=bpy.data.worlds.new('Studio backdrop')
sc.world.color=(.012,.018,.03)
sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage=1100,1000,100
sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.threads_mode='FIXED';sc.render.threads=2
# Work around the Metal shadow cache issue in standalone bpy 4.5.
sc.eevee.use_shadows=False
sc.eevee.taa_render_samples=24
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=-.38
sc['drive_centres']=drives
sc['asset_id']=42
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.color_type='MATERIAL';space.shading.show_cavity=True
        space.region_3d.view_distance=9
        space.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(ASSET),compress=True)
with zstd.ZstdDecompressor().stream_reader(BytesIO(ASSET.read_bytes())) as reader:raw=reader.read()
name=str(ASSET).encode();home=str(Path.home()).encode()
raw=raw.replace(name,b'Twin.blend'.ljust(len(name),b'\0')).replace(home,b'//'.ljust(len(home),b'\0'))
assert b'/Users/' not in raw and b'/home/' not in raw
ASSET.write_bytes(zstd.ZstdCompressor(level=7).compress(raw))
# Restrict the shared exporter to its mesh serializer. Never execute the
# pack writer, its entry point or load the Vesper source.
from ast import parse,Module,FunctionDef
source=ROOT/'Tools'/'BakeVesper.py'
geo=next(n for n in parse(source.read_text()).body if isinstance(n,FunctionDef) and n.name=='geometry')
exec(compile(Module(body=[geo],type_ignores=[]),str(source),'exec'))
data=geometry()
(OUT/'42.raw').write_bytes(data)
print('Twin 42',len(data),'raw bytes',flush=True)
if os.getenv('TWIN_PREVIEW'):
    for path,loc in [('front',(11.4,-5.75,3.54)),('aft',(-11.5,-4.75,3.04))]:
        cam.location=loc;point(cam)
        sc.render.filepath=str(OUT/(path+'.png'))
        bpy.ops.render.render(write_still=True)
