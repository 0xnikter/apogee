"""Original procedural Millennium Falcon miniature for Apogee.
Blender 4.5 / Python 3.11 with bpy and zstandard. Studio-model references:
https://www.starwars.com/news/ships-of-the-galaxy-the-millennium-falcon
https://www.starwars.com/databank/millennium-falcon
No external models, image files, fonts, or texture downloads. Metres, +X bow.
FREIGHTER_RENDER=/absolute/path.png also renders a second -aft view.
FREIGHTER_CHUNK=/absolute/41.raw writes an uncompressed standalone APC2 hull.
This tool never changes the game archive.
"""
import os
import math
from math import cos, sin, tau
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
ASSET = ROOT / 'SourceMedia' / 'Freighter.blend'
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'APOGEE    /    Falcon • 41'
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


from random import Random
from math import pi, atan2, hypot, radians
rand=Random(83041)
pick=rand.choice
U=rand.uniform
# A low-chroma palette lets light from the set dictate colour temperature.
bone=finish('Baked enamel',(.602,.563,.48),.24,.49)
putty=finish('Old filler',(.514,.467,.388),.24,.49)
pale=finish('Replacement tile',(.696,.657,.578),.24,.49)
grey=finish('Smoke grey',(.361,.352,.332),.24,.49)
cool=finish('Cold alloy',(.47,.481,.467),.24,.49)
tarnish=finish('Oxidized steel',(.194,.178,.149),.47,.52)
rust=finish('Red oxide primer',(.228,.041,.015),.28,.51)
red=finish('Red repair panel',(.363,.051,.026),.28,.51)
ochre=finish('Ochre',(.639,.341,.062),.28,.51)
charcoal=finish('Air grilles',(.055,.051,.049),.43,.44)
soot=finish('Soot',(.014,.014,.016),.11,.61)
steel=finish('Exposed metal',(.271,.262,.241),.69,.363)
chrome=finish('Bare steel',(.464,.465,.454),.69,.363)
black=finish('Glazing',(.009,.027,.039),.75,.12,.02)
phosphor=finish('Hyperdrive • ice',(.047,.45,1.),.06,.22,4.7)
arc=finish('Hyperdrive • edge',(.004,.139,1),.06,.22,3.8)
warm=finish('Tungsten',(1,.271,.039),.06,.22,4.)
white=finish('Docking lamp',(.589,.826,1),.06,.22,4.)
paints=[bone,bone,bone,pale,putty,putty,cool,grey]
relics=[tarnish,charcoal,grey,steel,putty,cool]
for mat in (bone,putty,pale,grey,cool,tarnish,red,rust,ochre,steel,chrome,charcoal):
    mat['weathered']=True
    tree=mat.node_tree
    make=tree.nodes.new
    link=tree.links.new
    b=tree.nodes.get('Principled BSDF')
    tex=make('ShaderNodeTexCoord');tex.location=(-1020,-290)
    grit=make('ShaderNodeTexNoise');grit.location=(-790,20)
    grit.inputs['Scale'].default_value=7.8
    grit.inputs['Detail'].default_value=8.5
    grit.inputs['Roughness'].default_value=.711
    link(tex.outputs['Object'],grit.inputs['Vector'])
    patina=make('ShaderNodeValToRGB');patina.location=(-524,150)
    ramp=patina.color_ramp
    ramp.elements.new(.44)
    rgb=mat.diffuse_color[:3]
    for e,ps,m in zip(ramp.elements,(.262,.449,.646),(.121,.678,1.084)):
        e.position=ps;e.color=(*(m*v for v in rgb),1)
    link(grit.outputs['Fac'],patina.inputs['Fac'])
    link(patina.outputs['Color'],b.inputs['Base Color'])
    dent=make('ShaderNodeBump');dent.location=(-266,-260)
    dent.inputs['Strength'].default_value=.193
    dent.inputs['Distance'].default_value=.003
    link(grit.outputs['Fac'],dent.inputs['Height'])
    link(dent.outputs['Normal'],b.inputs['Normal'])

# Batch the small overlapping sheet-metal parts by layer and surface.
bins={}
def small(name,rows,mat):
    verts,faces=bins.setdefault((name,mat),([],[]))
    n,k=len(rows[0]),len(verts)
    verts.extend(tuple(v) for row in rows for v in row)
    faces.append(tuple(range(k,k+n))[::-1])
    for j in range(len(rows)-1):
        for i in range(n):
            a=k+j*n+i;b=k+j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    a=k+n*(len(rows)-1)
    faces.append(tuple(range(a,a+n)))

def flush():
    for (name,m),(verts,faces) in bins.items():
        put(name+' • '+m.name,verts,faces,m,0,False)
    bins.clear()

UP=Vector((0,0,1))
FWD=Vector((1,0,0))
LEFT=Vector((0,1,0))
def basis(axis):
    w=Vector(axis).normalized()
    u=(LEFT if abs(w.y)<.9 else FWD).cross(w).normalized()
    return u,w.cross(u),w

def lathe(name,base,axis,rows,m,n=24,round_=True):
    u,v,w=basis(axis);ctr=Vector(base)
    strip=[[ctr+z*w+r*(cos(i*tau/n)*u+sin(i*tau/n)*v) for i in range(n)] for z,r in rows]
    if round_:loft(name,strip,m,0,True)
    else:small(name,strip,m)

def tube(a,b,r,m,n=7,name='Conduits'):
    P,Q=Vector(a),Vector(b)
    if (Q-P).length>.0001:lathe(name,P,Q-P,[(0,r),((Q-P).length,r)],m,n,False)

def panel(name,xy,h,t,m):
    small(name,[[(x,y,h(x,y)+dz) for x,y in xy] for dz in (-t,0)],m)

def box(x,y,z,dx,dy,dz,m,a=0,name='Detail castings'):
    corners=[(x+.5*(i*dx*cos(a)-j*dy*sin(a)),y+.5*(i*dx*sin(a)+j*dy*cos(a)))
             for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    panel(name,corners,lambda x,y:z+dz*.5,dz,m)

def disc(x,y,z,r,h,m,n=24):
    lathe('Cup',(x,y,z),UP,[(-h*.5,r),(h*.5,r)],m,n,False)

def band(name,center,axis,r,dr,start,stop,z,h,m,n=12):
    ctr=Vector(center)
    u,v,w=basis(axis)
    rows=[]
    for i in range(n+1):
        a=start+(stop-start)*i/n
        p=u*cos(a)+v*sin(a)
        rows.append([ctr+w*t+p*rad for t,rad in [(z,r),(z+h,r),(z+h,r+dr),(z,r+dr)]])
    small(name,rows,m)

def ring(x,y,z,r,dr,h,m,n=32):
    band('Annular stiffeners',(x,y,z-h*.5),UP,r-dr,dr,0,tau-.001,0,h,m,n)

# Coordinates in game-scale metres. Keep the centre of the dish aft of the
# actor origin so the fork, not the circular edge, determines total length.
X=-1.396
R=3.393
def crown(x,y):
    return .721-.151*hypot(x-X,y)
def polar(r,a):
    return X+r*cos(a),r*sin(a)
def radial(layer,r,r2,start,end,offset,m,t=.024,s=1,n=3):
    rows=[]
    for k in range(n+1):
        a=start+(end-start)*k/n
        row=[]
        for rr,d in [(r,-t),(r2,-t),(r2,0),(r,0)]:
            x,y=polar(rr,a)
            row.append((x,y,s*(crown(x,y)+offset+d)))
        rows.append(row)
    small(layer,rows,m)

collection=group('01   Saucer • radial tiles')
lathe('Pressure shell',(X,0,0),UP,[(-.621,.48),(-.183,R),(-.141,R),(-.129,R-.107),
    (.129,R-.107),(.141,R),(.183,R),(.621,.48)],charcoal,112)
for s in (1,-1):
    for j,(ra,rb,count) in enumerate([(.53,1.098,24),(1.107,1.667,32),(1.678,2.437,36),
                                        (2.449,3.039,48),(3.046,3.406,56)]):
        for i in range(count):
            angle=tau*i/count
            if (j>=2 and abs(angle-pi)<.86):continue
            if (j>=2 and abs(angle-pi)<.888 and s<0):continue
            offset=U(-.008,.009)
            base=pick(paints[:6]) if U(0,1)<.86 else pick(paints)
            if (j,i) in [(2,11),(3,38),(1,25),(4,9),(3,15)]:base=red
            elif (j,i) in [(4,14),(4,41),(2,26),(1,2)]:base=grey
            A=angle+.0026
            B=angle+tau/count-.0026
            radial('Pressure plates',ra,rb,A,B,offset,base,.041,s)
            # offset repair strips, snipped corners and narrow seams
            split=U(.3,.75)
            if U(0,1)<.684:
                m=pick(paints) if U(0,1)<.97 else pick((rust,red))
                lo,hi=(A,A+(B-A)*split) if i%2 else (A+(B-A)*split,B)
                radial('Repair skin',ra+.013,ra+(rb-ra)*U(.46,.975),lo,hi,offset+.015,m,.023,s)
            if s>0 or j>2:
                for k in range(rand.randint(0,2)):
                    aa=U(A,B-.023)
                    radial('Panel catches',rb-.087,rb-.026,aa,aa+.019,offset+.019,
                        pick((grey,tarnish,pale,steel)),.027,s,1)
            if s>0 and j>=2 and U(0,1)<.42:
                # wear drawn downstream of the fasteners, represented by
                # shallow trapezoids in the unwrapped radial coordinates.
                aa=U(A,B-.024)
                rr=U(ra+.104,rb-.124)
                radial('Inspection ports',rr-.069,rr+.077,aa,aa+.028,.023,tarnish,.025,s,1)
                for k in range(3):
                    radial('Fuse fins',rr-.047+.039*k,rr-.028+.039*k,aa+.002,aa+.026,.035,
                        pick((pale,steel)),.021,s,1)
flush()

collection=group('02   Exposed rim • service recesses')
for i in range(120):
    a=tau*(i+.5)/120
    if abs(a-pi)<.956:continue
    for s in (-1,1):
        radial('Chamfered rim',3.24,3.423,a-.0249,a+.0249,-.011,pick(paints),.053,s,1)
    # Dense layered strip running between the upper and lower hulls.
    x,y=polar(3.308,a)
    box(x,y,0,.148,.156,.272,steel if i%5 else charcoal,a)
    for k in range(3):
        x,y=polar(U(3.365,3.403),a+U(-.018,.018))
        box(x,y,U(-.098,.089),.061,U(.051,.147),U(.047,.112),pick(relics),a)
    if i%4==0:
        x,y=polar(3.431,a)
        box(x,y,0,.049,.043,.278,grey,a)
    else:
        for j in range(2):
            x,y=polar(3.421,a)
            box(x,y,-.066+.128*j,.028,.143,.021,pick((steel,putty)),a)
flush()

collection=group('03   Fork and transfer trunk')
def outer(x):return 3.074-.339*x
def inner(x):return .536+.019*(x-2.6)
def slabtop(x,y):return .49-.047*x-.023*abs(y)
def skin(name,coords,s,facing,offset,depth,m):
    panel(name,[(x,s*y) for x,y in coords],lambda x,y:facing*(slabtop(x,y)+offset),depth*facing,m)
for s in (-1,1):
    shape=[(-.017,.51),(4.931,inner(4.931)),(4.931,outer(4.931)),(-.017,outer(-.017))]
    scaled=[(x,s*y) for x,y in shape]
    loft('Freight mandible', [[(x,y,k*(slabtop(x,y)-.059)) for x,y in scaled] for k in (-1,1)],
         charcoal,.023,False)
    for f in (1,-1):
        skin('Inner skin',shape,s,f,-.027,.058,grey)
        cuts=(.08,.65,1.247,1.884,2.416,3.032,3.639,4.18,4.609,4.943)
        for i in range(len(cuts)-1):
            a,b=cuts[i]+.006,cuts[i+1]-.006
            pivot=U(.328,.643)
            def corner(x,t):return (x,inner(x)*(1.-t)+outer(x)*t)
            for u,v in [(0,pivot-.004),(pivot+.004,1)]:
                color=pick(paints[:6])
                if i==4 and u>0 and s==1:color=red
                if i==6 and u>0 and s<0:color=rust
                skin('Mandible plates',[corner(a,u),corner(b,u),corner(b,v),corner(a,v)],
                     s,f,U(-.008,.005),.043,color)
                if i%2==0:
                    skin('Reinforcement',[corner(a+.02,u+.024),corner(a+.15,u+.024),
                        corner(a+.15,v-.069),corner(a+.02,v-.068)],s,f,.014,.035,pick(paints))
        for j in (inner,outer):
            for i in range(14):
                a=.141+i*.342;b=a+.328
                d=-.143 if j==outer else .131
                skin('Edge tiles',[(a,j(a)),(b,j(b)),(b,j(b)+d),(a,j(a)+d)],s,f,.021,.049,
                    pick(paints if i%5 else [grey,tarnish]))
    for k in (inner,outer):
        edge=1 if k==outer else -1
        for i in range(26):
            x=.22+.181*i
            a=atan2((k(x+.1)-k(x))*s,.1)
            y=s*(k(x)+edge*.003)
            box(x,y,0,.159,.05,slabtop(x,y)*1.291,tarnish,a)
            for j in range(2):
                box(x+U(-.038,.039),y+s*edge*.033,-.079+j*.157,U(.074,.187),.066,
                    U(.032,.119),pick(relics),a)
            if i%4==1:box(x,y+s*edge*.059,0,.037,.036,slabtop(x,y)*1.54,putty,a)
        for z in (-.039,.039):
            tube((.17,s*(k(.17)+edge*.076),z),(4.879,s*(k(4.879)+edge*.076),z),
                .015,steel,8)
    for j in range(9):
        y=s*(.619+j*.094)
        box(4.934,y,0,.076,.085,.359,steel)
        box(4.978,y,.109,.032,.069,.083,pick(relics))
        box(4.977,y,-.111,.031,.072,.089,pick(relics))
        if j in (2,3,7):box(4.981,y,.012,.043,.075,.069,white)
        else:box(4.982,y,0,.04,.063,.078,charcoal)
    # Grapple wells and their exposed hydraulic castings.
    for j,x in enumerate((2.367,3.841)):
        y=(1.433 if j==0 else 1.18)*s
        r=.368 if j==0 else .307
        h=slabtop(x,y)-.046
        for f in (-1,1):
            disc(x,y,f*(h+.034),r,.079,tarnish,40)
            disc(x,y,f*(h+.073),r*.892,.026,soot,36)
            ring(x,y,f*(h+.092),r+.004,.059,.046,pale,36)
            ring(x,y,f*(h+.087),r-.067,.025,.038,steel,36)
            for i in range(14):
                a=tau*i/14
                xx=x+r*.544*cos(a);yy=y+r*.544*sin(a)
                box(xx,yy,(h+.098)*f,U(.061,.155),.046,.048,pick(relics),a)
            for i in range(4):
                xx=x-.151+i*.093
                box(xx,y,(h+.114)*f,.049,.339,.036,pick((steel,grey,charcoal)))
            disc(x+.059,y-.065*s,(h+.132)*f,.071,.044,steel,12)
            disc(x+.059,y-.065*s,(h+.155)*f,.046,.017,charcoal,12)
        for a in range(4):
            t=tau*a/4
            box(x+(r+.025)*cos(t),y+(r+.025)*sin(t),h+.119,.089,.059,.03,pick((grey,rust)),t)
    for j in range(6):
        x=3.201+j*.067
        y=.867*s
        box(x,y,slabtop(x,y)+.029,.041,.286,.042,steel)
    for j in range(3):
        y=(.719+.081*j)*s
        tube((1.72,y,slabtop(1.72,y)+.056),(2.837,y,slabtop(2.837,y)+.056),.024,
            chrome if j!=1 else tarnish,8)
flush()

# Short central tongue sets the depth of the cutout between the two claws.
block('Cargo coupling',1.53,0,.012,1.877,1.044,.788,steel,.039)
for sign in (-1,1):
    loft('Slanted access tube',[[(x,y,sign*z) for y,z in
        [(-w,.18),(w,.18),(w,h-.146),(.77*w,h),(-.77*w,h),(-w,h-.146)]]
        for x,w,h in [(-1.32,.617,.826),(.855,.544,.651),(2.56,.418,.426)]],putty,.012,False)
    for i in range(10):
        x=-.682+.314*i
        for j in (-1,1):
            p=lambda xx,yy:sign*(.801-.096*(xx+1.104)-.035*max(xx-.855,0)+.025)
            y=.074*j
            panel('Central corridor',[(x,y),(x+.297,y),(x+.297,y+.243*j),(x,y+.243*j)],
                p,.043*sign,pick(paints))
for i in range(7):
    box(2.527,-.307+i*.104,.002,.117,.091,.581,steel if i%2 else charcoal)
flush()
collection=group('04   Transverse tunnel and docking collars')
for s in (-1,1):
    x=X+.041
    for f in (-1,1):
        loft('Transfer corridor', [[(x+u,s*y,f*z) for u,z in
              [(-w,.066),(w,.066),(w,h-.159),(w*.75,h),(-w*.75,h),(-w,h-.159)]]
              for y,w,h in [(.275,.657,.813),(1.827,.554,.611),(3.274,.467,.462)]],
              putty,.014,False)
        for j in range(10):
            y=(.488+j*.273)*s
            for k in (-1,1):
                w=(.412-.029*abs(y))*k
                surface=lambda xx,yy:f*(.894-.124*abs(yy)+.015)
                panel('Tunnel covers',[(x+.016*k,y),(x+w,y),(x+w,y+s*.261),(x+.016*k,y+s*.261)],
                    surface,.085*f,pick(paints))
    for k in (-1,1):
        for j in range(2):
            xx=x+k*(.511+.081*j)
            tube((xx,.898*s,.671-j*.051),(xx,3.012*s,.379-j*.051),.036,steel)
    ctr=(x,0,.026)
    axis=s*LEFT
    lathe('Transfer lock',ctr,axis,[(2.871,.514),(3.136,.521),(3.381,.41),(3.538,.367)],
          grey,40)
    for dx,r,d,m in [(3.123,.526,.069,pale),(3.201,.501,.068,steel),(3.374,.429,.083,pale),
          (3.488,.39,.088,steel),(3.566,.389,.072,bone),(3.606,.351,.036,charcoal),
          (3.638,.31,.033,pale),(3.649,.266,.027,steel),(3.658,.23,.012,soot)]:
        lathe('Collar',ctr,axis,[(dx-d,r),(dx,r)],m,36,False)
    for i in range(16):
        a=tau*i/16
        band('Hatch reinforcement',ctr,axis,.362,.033,a+.026,a+.353,3.484,.109,
            pick((grey,bone,pale)),2)
    for i in range(6):
        a=tau*i/6
        band('Transfer ring',ctr,axis,.163,.052,a+.077,a+.962,3.654,.016,steel,4)
        band('Guide lugs',ctr,axis,.12,.064,a+.106,a+.347,3.652,.031,grey,1)
    box(x,3.667*s,.014,.026,.016,.196,steel)
    box(x,3.668*s,.014,.193,.018,.033,steel)
flush()

collection=group('05   Starboard flight deck')
CY=-2.666
CZ=.422
# Elbow from the main saucer into the offset flight-deck tube.
elbow=Vector((.531,CY,CZ))
base=Vector((X+.045,-1.23,.487))
dist=(elbow-base).length
heading=(elbow-base).normalized()
lathe('Angled access tunnel',base,heading,[(0,.493),(dist-.19,.468),(dist+.133,.469)],putty,36)
for i in range(11):
    d=.19+i*.207
    lathe('Splice',base,heading,[(d,.487),(d+.036,.487)],grey if i%3 else steel,28,False)
for i in range(8):
    a=tau*i/8
    for j in range(3):
        band('Elbow cover',base,heading,.451,.031,a+.018,a+.748,.249+j*.649,.618,pick(paints),5)
hull('Command tube',[(.239,.284,.327,CZ),(.484,.46,.472,CZ),(.981,.479,.479,CZ),
    (1.848,.484,.485,CZ),(2.101,.471,.476,CZ)],putty,CY,48)
for i in range(14):
    a=i*tau/14
    for j in range(3):
        x=.457+j*.511
        petal('Tube skin',CY,CZ,[(x,.478 if j==0 else .498),(x+.496,.501)],
            a+.008,a+.434,pick(paints),3,.035,0)
for x,r,w,m in [(.434,.491,.049,steel),(.512,.493,.063,pale),(.957,.513,.043,cool),
    (1.532,.518,.059,pale),(1.803,.515,.066,grey),(1.922,.53,.106,pale),
    (1.988,.516,.071,steel),(2.029,.517,.059,putty)]:
    collar('Canopy hoop',x,CY,CZ,w,r,m,36)
for i in range(7):
    x=.984+i*.053
    petal('Air returns',CY,CZ,[(x,.51),(x+.031,.51)],1.893,2.489,charcoal,4,.028,0)
for j in range(2):
    a=1.214+j*.112
    tube((.55,CY+.514*cos(a),CZ+.514*sin(a)),(1.796,CY+.514*cos(a),CZ+.514*sin(a)),
        .023,chrome)
# Black faceted windscreen surrounded by radial mullions, forward viewport,
# thick upper blind and a shallow step at the nose.
lathe('Glazing',(.0,CY,CZ),FWD,[(2.017,.486),(2.247,.433),(2.707,.288)],black,24)
for x,r,w,m in [(2.066,.495,.026,steel),(2.297,.433,.041,tarnish),
    (2.665,.329,.037,steel),(2.71,.316,.075,putty),(2.751,.279,.033,steel),
    (2.763,.239,.022,black)]:
    collar('Windscreen ring',x,CY,CZ,w,r,m,36)
for i in range(12):
    a=i*tau/12
    petal('Windscreen web',CY,CZ,[(2.012,.507),(2.28,.439),(2.715,.318)],a-.041,a+.041,
        bone,2,.046,0)
    if i>=6:
        petal('Lower shield',CY,CZ,[(2.07,.495),(2.266,.437),(2.678,.311)],
            a+.026,a+.493,grey if i%3 else bone,3,.019,0)
    if i%2==0:
        tube((2.778,CY+.232*cos(a),CZ+.232*sin(a)),(2.778,CY+.06*cos(a),CZ+.06*sin(a)),
            .011,grey,6)
collar('Pilot viewport',2.782,CY,CZ,.024,.081,steel,16)
collar('Pilot lens',2.808,CY,CZ,.014,.064,black,16)
for j in range(3):
    a=2.428+j*.086
    petal('Marking',CY,CZ,[(1.251,.508),(1.416,.508)],a,a+.05,red,2,.018,0)
flush()

collection=group('06   Communications reflector')
DX,DY=-.693,2.076
disc(DX,DY,.469,.487,.157,tarnish,40)
disc(DX,DY,.573,.381,.097,grey,36)
disc(DX,DY,.641,.247,.12,steel,28)
for sign in (-1,1):
    box(DX,DY+.127*sign,.802,.221,.103,.341,pale)
    tube((DX-.321,DY+.191*sign,.531),(DX-.041,DY+.159*sign,.983),.057,grey)
    tube((DX+.338,DY+.152*sign,.539),(DX+.092,DY+.127*sign,.908),.061,steel)
c=Vector((DX,DY,1.067))
N=Vector((.765,.374,.624)).normalized()
eu,ev,N=basis(N)
# Parabolic shell with individually plated ribs. Split surfaces preserve
# highlights across the lip without turning the bowl into a flat disc.
for i in range(36):
    a=tau*i/36
    rows=[]
    for r in (.077,.241,.413,.567,.683):
        z=.407*r*r
        rows.append([c+N*(z+d)+r*(eu*cos(aa)+ev*sin(aa)) for aa,d in
                    [(a,-.041),(a+.173,-.041),(a+.173,0),(a,0)]])
    small('Segmented reflector',rows,pick((pale,bone,bone,putty,cool)))
    if i%3==0:
        t=a+.084
        ax=eu*cos(t)+ev*sin(t)
        for r,q in [(.127,.393),(.393,.657)]:
            tube(c+ax*r+N*(.407*r*r-.054),c+ax*q+N*(.407*q*q-.054),.019,grey)
        tube(c+ax*.169+N*.019,c+ax*.65+N*.178,.008,steel,5)
    if i in (0,12,24):
        pos=c+.558*(eu*cos(a)+ev*sin(a))+N*.133
        tube(pos,c+N*.506,.019,steel)
        tube(pos,c+N*.269,.012,grey)
band('Reflector rim',c,N,.658,.032,0,tau-.001,.135,.067,grey,64)
lathe('Reflector pivot',c,N,[(-.252,.119),(-.113,.179),(.047,.128),(.207,.072),(.522,.041)],
    steel,24)
lathe('Feed cap',c,N,[(.445,.061),(.524,.051)],pale,16)
flush()

collection=group('07   Central observation cups')
for f in (-1,1):
    axis=UP*f
    centre=(X,0,0)
    lathe('Central riser',centre,axis,[(.671,.779),(.833,.721),(.927,.55),(.943,.449)],grey,56)
    for z,r,h,m in [(.821,.716,.045,steel),(.871,.638,.061,bone),(.923,.553,.062,pale),
            (.957,.484,.038,tarnish),(.982,.386,.033,putty),(1.003,.329,.018,black)]:
        disc(X,0,z*f,r,h,m,48)
    for i in range(18):
        a=tau*i/18
        band('Sensor rim',centre,axis,.478,.144,a+.016,a+.317,.886,.048,pick(paints),3)
        if i%2==0:
            tube((X+.297*cos(a),.297*sin(a),1.02*f),(X+.077*cos(a),.077*sin(a),1.02*f),
                .013,grey,6)
    disc(X,0,1.024*f,.091,.026,steel,18)
    ring(X,0,1.023*f,.327,.029,.041,grey,32)
    # Paired narrow aerials, held off the central observation window.
    for sign in (-1,1):
        box(X+.373,sign*.154,1.011*f,.336,.156,.121,tarnish)
        box(X+.311,sign*.154,1.071*f,.137,.11,.041,pale)
        for level in (.987,1.077):
            tube((X+.423,sign*.154,level*f),(X+1.052,sign*.154,level*f),.021,steel)
            tube((X+.551,sign*.154,level*f),(X+.714,sign*.154,level*f),.031,grey)
flush()

collection=group('08   Engine deck • vents and thermal streaks')
# Broad aft surface, scalloped at the outer edge. Side panels retain the
# angle of the circular skin where they meet the engine cowling.
def deck(x,y):
    return .799+.102*(x-X)-.049*abs(y)
for sign in (-1,1):
    for i in range(22):
        a=pi-.978+i*1.956/22
        b=a+1.956/22-.004
        for j,(r,q) in enumerate(((.86,1.427),(1.438,2.121),(2.132,2.829),(2.843,3.413))):
            points=[polar(r,a),polar(r,b),polar(q,b),polar(q,a)]
            c0=pick(paints[:6]) if i%3 else pick(paints)
            if j==3 and i in (2,18):c0=rust
            panel('Thermal deck',points,lambda x,y:sign*deck(x,y),.253*sign,c0)
            if j==3:
                panel('Cooling flap',[polar(3.016,a+.004),polar(3.024,b-.004),
                    polar(3.46,b-.004),polar(3.46,a+.004)],lambda x,y:sign*(deck(x,y)+.036),
                    .103*sign,steel if i%6==0 else pick((grey,bone,putty)))
            if j>=2 and sign>0:
                x,y=polar(q-.113,a+.027)
                box(x,y,deck(x,y)+.033,.085,.064,.043,tarnish,a)
    for i in range(39):
        a=pi+U(-.89,.89)
        r=U(1.28,3.03)
        width=U(.003,.019)
        panel('Weather streaks',[polar(r,a),polar(r,a+width),polar(r+.33,a+width*.377)],
           lambda x,y:sign*(deck(x,y)+.007),.021*sign,pick((grey,putty,tarnish)))
# Six recessed heat exchangers in a staggered pair of shallow arcs.
for j,(offset,space,r) in enumerate(((1.468,.787,.324),(2.352,.935,.366))):
    for k in (-1,0,1):
        x=X-offset+.172*abs(k)
        y=k*space
        h=deck(x,y)-.057
        disc(x,y,h+.027,r+.077,.141,charcoal,40)
        ring(x,y,h+.099,r+.08,.049,.043,pick((grey,bone,putty)),40)
        disc(x,y,h+.103,r+.018,.031,soot,40)
        ring(x,y,h+.121,r+.028,.027,.039,tarnish,40)
        for l in range(24):
            a=tau*l/24
            box(x+.189*cos(a),y+.189*sin(a),h+.138,r-.035,.026,.021,charcoal,a+.17)
            if l%4==0:
                box(x+(r+.052)*cos(a),y+(r+.052)*sin(a),h+.132,.069,.061,.041,steel,a)
        for rr in (.114,.193,.272):
            ring(x,y,h+.155,rr,.014,.019,tarnish,24)
        disc(x,y,h+.161,.079,.053,steel,16)
        disc(x,y,h+.192,.045,.02,charcoal,12)
        for m in (-1,0,1):
            box(x,y+.094*m,h+.179,r*1.818,.019,.018,grey,pi*.071)
for s in (-1,1):
    for i in range(4):
        y=s*(1.412+.073*i)
        tube((X-1.228,y,deck(X-1.228,y)+.07),(X-2.468,y,deck(X-2.468,y)+.07),
            .024,steel if i%2 else chrome)
    for j in range(6):
        x=X-1.734-.112*j
        y=s*1.744
        box(x,y,deck(x,y)+.027,.073,.245,.093,pick(relics))
    for i in range(3):
        y=s*(.356+.038*i)
        tube((X-.916,y,deck(X-.916,y)+.081),(X-2.743,y,deck(X-2.743,y)+.061),
             .017,pick((tarnish,steel,grey)),6)
flush()

collection=group('09   Blue thrust arc')
back=(X,0,0)
for z,r,d,th,m in [(-.189,3.293,.132,.378,steel),(-.152,3.392,.051,.304,arc),
    (-.119,3.428,.039,.238,phosphor),(-.062,3.459,.016,.124,white)]:
    band('Ion ribbon',back,UP,r,d,pi-.951,pi+.951,z,th,m,88)
for i in range(37):
    a=pi-.95+i*1.9/36
    x,y=polar(3.474,a)
    box(x,y,0,.024,.019,.294,arc,a)
    for sign in (-1,1):
        box(x,y,sign*.168,.047,.049,.038,steel,a)
for sign in (-1,1):
    for i in range(24):
        a=pi-.963+i*1.926/24
        band('Upper baffle',back,UP,3.356,.142,a+.002,a+.078,.161*sign,.079*sign,pick(paints),4)
        p=[polar(3.354,a),polar(3.354,a+.075),polar(3.488,a+.075),polar(3.488,a)]
        panel('Aft deflectors',p,lambda x,y:sign*(deck(x,y)+.011),
            sign*max(.174,deck(*polar(3.488,a))-.19),grey)
jets=[]
for i in range(21):
    a=pi-.876+i*.0876
    x,y=polar(3.495,a)
    jets.extend([x,y,0.,.062])
sc['drive_centres']=jets
flush()
collection=group('10   Inspection gaps and service trunk')
def trunk(x):
    return .826-(x+1.32)*.08065 if x<.855 else .651-(x-.855)*.132
# Platework over the centre wedge. Fine gap strips make the panels read
# at grazing angles, even with no baked-in contact shadow.
for i in range(10):
    start=-.43+.288*i
    end=start+.278
    w=.417-.044*(end+.351)
    H=lambda xx,yy:trunk(xx)+.027
    for side in (-1,1):
        m=pick((putty,bone,grey,cool))
        panel('Centre skin',[(start,.027*side),(end,.027*side),(end,w*side),
            (start,(w+.013)*side)],H,.032,m)
        box(start,w*.58*side,trunk(start)+.026,.018,.68*w,.016,tarnish)
        if i%2==0:
            xx=end-.043
            box(xx,side*w*.887,trunk(xx)+.042,.059,.046,.026,steel)
    if i%2:
        box(start+.092,0,trunk(start+.092)+.039,.213,.041,.018,grey)
for s in (-1,1):
    tube((-.407,s*.449,.759),(.845,s*.398,.656),.022,steel)
    tube((.845,s*.398,.656),(2.415,s*.316,.463),.022,steel)
    # Floating narrow channels filled with nested machinery.
    for j in range(7):
        x=.361+j*.156
        y=.712*s
        box(x,y,slabtop(x,y)+.036,.15,.197,.052,charcoal)
        for k in range(2):
            yy=y+(.047-.093*k)*s
            box(x,yy,slabtop(x,yy)+.073,.1,U(.042,.083),.043,pick(relics))
            box(x+.016,yy,slabtop(x,yy)+.098,.041,.024,.021,pick((pale,steel)))
    for y in (.607,.832):
        tube((.237,y*s,.52),(1.392,y*s,.466),.023,grey)
    # Rim lift equipment and radiators. Each is a full 3D assembly.
    for i,(cx,cy,w,d) in enumerate(((1.46,1.905,.51,.268),(3.029,1.586,.213,.282),
                   (4.532,.935,.28,.218),(.314,1.51,.383,.442))):
        cy*=s
        level=slabtop(cx,cy)
        box(cx,cy,level+.022,w+.041,d+.041,.051,tarnish)
        box(cx,cy,level+.052,w,d,.031,soot)
        for j in range(5):
            x=cx-w*.412+j*w*.201
            box(x,cy,level+.076,w*.121,d*.832,.037,steel if i%2 else grey)
            if i%2==0:box(x,cy+.031,level+.103,.021,.046,.018,putty)
        if i%2==0:
            tube((cx-w*.564,cy-.025,level+.112),(cx+w*.552,cy-.025,level+.112),.012,chrome)
    for i in range(7):
        x=4.221+i*.092
        y=outer(x)-.098
        box(x,s*y,slabtop(x,y)+.028,.051,.097,.022,grey,-.328*s)
    # Alternating mandible repair patches and thin scoring.
    for i in range(62):
        x=U(.12,4.846);y=U(inner(x)+.128,outer(x)-.128)
        h=slabtop(x,y)
        length=U(.022,.174);w=U(.009,.037)
        box(x,y*s,h+.019,length,w,.015,pick((grey,grey,putty,bone,tarnish)))
    for j in range(6):
        x=1.697+.087*j
        y=outer(x)-.129
        box(x,y*s,slabtop(x,y)+.043,.044,.171,.035,red if j==2 else steel,-.318*s)
    for i in range(5):
        x=3.276+i*.092
        y=1.662-.025*i
        box(x,y*s,slabtop(x,y)+.031,.066,.192,.032,grey if i%2==0 else putty,-.331*s)
    # Enclose the crew tunnel recess with longitudinal reflective fillets.
    for sign in (-1,1):
        x=X+.041+sign*.526
        tube((x,s*.768,.718),(x,s*2.844,.462),.041,tarnish)
        for j in range(6):
            y=(1.1+j*.298)*s
            z=.88-.124*abs(y)
            box(x,y,z-.067,.123,.064,.148,pick((grey,putty,tarnish)))
            box(x,y,z+.016,.066,.028,.031,steel)
    for i in range(8):
        y=(1.088+i*.254)*s
        x=X+.057+U(-.124,.124)
        z=.915-.124*abs(y)
        box(x,y,z,.135,.062,.032,pick((steel,pale,cool,tarnish)))
        box(x+.124,y,z,.055,.061,.033,grey)
# Weathered castings in the open wedges between the corridors.
for x,y,a in [(-2.362,-1.647,.96),(-2.421,1.821,1.063),(-2.12,-2.548,.254),(-2.103,2.553,-.248)]:
    z=crown(x,y)
    box(x,y,z+.031,.392,.257,.069,charcoal,a)
    for i in range(8):
        dx=U(-.158,.158);dy=U(-.08,.08)
        box(x+dx*cos(a)-dy*sin(a),y+dx*sin(a)+dy*cos(a),z+.083,.058,.094,
            U(.041,.107),pick(relics),a)
    tube((x-.184*cos(a),y-.184*sin(a),z+.131),(x+.184*cos(a),y+.184*sin(a),z+.131),.018,grey)
# Auxiliary fixtures on the angular cockpit entry.
for i in range(4):
    p=base+heading*(.765+i*.288)+UP*.485
    box(*p,.124,.141,.032,pick((grey,putty,bone)),atan2(heading.y,heading.x))
    box(*p+UP*.025,.034,.099,.011,steel,atan2(heading.y,heading.x))
for t in (.879,1.063):
    off=UP*.392+Vector((-.155,-.221,.0))*t
    tube(base+heading*.479+off,base+heading*2.012+off,.023,pick((steel,grey)),8)
# Scorch marks and hot lips on the engine deck.
for s in (-1,1):
    for j in range(5):
        y=s*(.098+j*.047)
        tube((X-2.838,y,deck(X-2.838,y)+.059),(X-3.32,y,deck(X-3.32,y)+.052),.018,
            pick((tarnish,steel,grey)))
    for j in range(21):
        a=pi+s*U(.1,.695);r=U(2.77,3.239)
        xx,yy=polar(r,a);h=deck(xx,yy)
        box(xx,yy,h+.049,U(.049,.267),U(.011,.043),.028,pick((grey,putty,tarnish)),a)
flush()

collection=group('11   Studio')
softbox('Daylight',(4,-4,8),5,1110,(1,.847,.761))
softbox('Rim',(-4,6,3),4.6,1230,(.487,.681,1))
softbox('Fill',(-5,-6,3),4.6,675,(.494,.737,1))
softbox('Belly',(4,1,-4),4,410,(.615,.73,1))
cam=bpy.data.objects.new('Freighter • proof',bpy.data.cameras.new('Studio perspective'))
collection.objects.link(cam)
sc.camera=cam
cam.location=(12,-9.6,8.17)
cam.data.lens=49
point(cam,(-.31,-.34,.1))
sc.world=bpy.data.worlds.new('Studio')
sc.world.color=(.009,.013,.024)
sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage=1640,1040,100
sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.threads_mode='FIXED'
sc.render.threads=3
sc.eevee.taa_render_samples=24
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.color_type='MATERIAL'
        space.shading.show_cavity=True
        space.region_3d.view_distance=14
        space.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
bpy.context.view_layer.update()
ASSET.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ASSET),compress=True)
import zstandard as zstd
from io import BytesIO
with zstd.ZstdDecompressor().stream_reader(BytesIO(ASSET.read_bytes())) as reader:
    raw=reader.read()
name=str(ASSET).encode()
raw=raw.replace(name,b'Freighter.blend'.ljust(len(name),b'\0'))
home=str(Path.home()).encode()
raw=raw.replace(home,b'//'.ljust(len(home),b'\0'))
assert b'/Users/' not in raw and b'/home/' not in raw
ASSET.write_bytes(zstd.ZstdCompressor(level=7).compress(raw))

import struct

def geometry():
    if bpy.data.filepath != str(ASSET):
        bpy.ops.wm.open_mainfile(filepath=str(ASSET))
    deps=bpy.context.evaluated_depsgraph_get()
    parts={}
    for o in sorted(bpy.context.scene.objects,key=lambda a:a.name):
        if o.type!='MESH' or o.hide_render:
            continue
        model=o.evaluated_get(deps)
        mesh=model.to_mesh()
        mesh.calc_loop_triangles()
        normals=mesh.corner_normals
        transform=model.matrix_world
        rotation=transform.to_3x3().inverted_safe().transposed()
        materials=[]
        for mat in mesh.materials:
            node=mat.node_tree.nodes.get('Principled BSDF').inputs
            texture=1002 if mat.get('weathered') else 0
            params=(int(mat.get('livery',False)),texture,node['Metallic'].default_value,
                    node['Roughness'].default_value,node['Emission Strength'].default_value)
            color=tuple(min(255,max(0,round(c*255))) for c in node['Base Color'].default_value[:3])
            materials.append((parts.setdefault(params,({},[])),color,texture))
        for tri in mesh.loop_triangles:
            (vertices,indices),color,texture=materials[tri.material_index]
            if tri.area<1e-10:
                continue
            # A common planar grain on each exposed face, without UV seams
            # across a coplanar plate. APC2 texture 1002 is already shared
            # by our original Pelagos subs and Caldera speeders.
            axis=max(range(3),key=lambda j:abs((rotation@tri.normal)[j]))
            loops=tri.loops if transform.to_3x3().determinant()>0 else tuple(reversed(tri.loops))
            for ix in loops:
                p=transform@mesh.vertices[mesh.loops[ix].vertex_index].co
                n=(rotation@normals[ix].vector).normalized()
                uv=(p.y*.272,p.z*.272) if axis==0 else (p.x*.272,p.z*.272) if axis==1 else (p.x*.272,p.y*.272)
                if not texture:
                    uv=(0.,0.)
                data=struct.pack('<3f4h2f4B',p.x*100,-p.y*100,p.z*100,round(n.x*32767),
                                 -round(n.y*32767),round(n.z*32767),0,*uv,*color,255)
                indices.append(vertices.setdefault(data,len(vertices)))
        model.to_mesh_clear()
    sockets=bpy.context.scene['drive_centres']
    assert 0<len(parts)<=64 and len(sockets)%4==0
    data=bytearray(struct.pack('<III',len(parts),len(sockets)//4,0))
    for k in range(0,len(sockets),4):
        x,y,z,r=sockets[k:k+4]
        data.extend(struct.pack('<4f',x*100,-y*100,z*100,r*100))
    for (flags,texture,metal,rough,emit),(vertices,idx) in sorted(parts.items()):
        assert 0<len(vertices)<=250000 and 0<len(idx)<=900000
        data.extend(struct.pack('<4I3f',flags,texture,len(vertices),len(idx),metal,rough,emit))
        data.extend(b''.join(vertices.keys()))
        data.extend(struct.pack('<%dI'%len(idx),*idx))
    print('Freighter',len(parts),'material groups,',sum(len(i)//3 for v,i in parts.values()),'triangles')
    return data


if chunk:=os.getenv('FREIGHTER_CHUNK'):
    Path(chunk).write_bytes(geometry())
if dest:=os.getenv('FREIGHTER_RENDER'):
    # Headless EEVEE/Metal proof. Keep shadow settings intact in the source.
    sc.eevee.use_shadows=False
    for light in bpy.data.lights:light.use_shadow=False
    sc.render.filepath=dest
    bpy.ops.render.render(write_still=True)
    cam.location=(-12,-8,6.45);cam.data.lens=44;point(cam,(-.54,-.061,.12))
    sc.render.filepath=dest.replace('.png','-aft.png')
    bpy.ops.render.render(write_still=True)
    cam.location=(.05,0,16);cam.data.lens=33;point(cam,(.05,0,0))
    cam.rotation_euler.z=0
    sc.render.filepath=dest.replace('.png','-dorsal.png')
    bpy.ops.render.render(write_still=True)
