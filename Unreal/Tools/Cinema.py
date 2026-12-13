"""Parametric flight miniatures. AIRFRAME=40 or 43, Blender Python 4.5.
Build the meshes from sections and patch curves. No imported geometry.
Frame in metres, shortened to fit Apogee's existing flight lanes.
"""
import os, struct, random, zstandard
from pathlib import Path
src=Path(__file__).with_name('Kestrel.py').read_text()
exec(src[:src.index("collection = group('01")])
idx=int(os.getenv("AIRFRAME","40"))
assert idx in (40,43)
title={40:"T65",43:"N1"}[idx]
ASSET=ROOT/'SourceMedia'/(title+'.blend')
out=Path(os.environ.get("FLEET_OUT", ROOT.parent/'filmfleet'))
out.mkdir(exist_ok=True,parents=True)
sc.name='Apogee / '+title
rng=random.Random(idx)
drives=[]
chalk=finish('Porcelain oxide',(.82,.785,.698),.27,.45)
pearl=finish('Bone white',(.97,.949,.858),.27,.45)
dove=finish('Repaired fairings',(.51,.514,.494),.27,.45)
red=finish('Oxide red',(.61,.041,.018),.21,.43)
rust=finish('Repainted tiles',(.38,.022,.011),.21,.43)
for m in (chalk,pearl,dove,red,rust):m['weathered']=True
rose=finish('Violet red exhaust',(1,.052,.23),.1,.19,4.2)
glass=finish('Polarised canopy',(.023,.055,.093),.65,.105,.07)
yellow=finish('Solar yellow',(.995,.597,.008),.23,.22)
chrome=finish('Polished chrome',(.86,.917,.965),.78,.128)
forged=finish('Light alloy',(.56,.64,.76),.67,.24)
lilac=finish('Sapphire drive',(.256,.3,1),.07,.26,4)
def tube(name,rows,mat,y=0,z=0,n=28):
    hull(name,[(x,r,r,z) for x,r in rows],mat,y,n)
def band(name, x,r,z,y,mat,length=.05,n=28):
    collar(name,x,y,z,length,r,mat,n)
def shape(name, rows, mat,bevel=.012):
    return hull(name, rows, mat, n=12, power=.46, bevel=bevel)
def frame(name,a,b,r,mat):
    axis=Vector(b)-Vector(a)
    up=axis.orthogonal().normalized()*r
    right=axis.normalized().cross(up)
    loft(name,[[Vector(p)+up*cos(t*tau/10)+right*sin(t*tau/10) for t in range(10)] for p in (a,b)],mat)
if idx==40:
    collection=group('01  Keel and avionics')
    shape('Reactor bay',[(-3.13,.53,.49,.02),(-2.87,.67,.53,.02),(-1.01,.67,.523,0),(-.28,.53,.44,0)],dove)
    shape('Forward fuselage',[(-1.25,.592,.51,0),(-.2,.53,.442,-.015),(3.66,.25,.237,-.13),(4.13,.24,.221,-.13)],chalk)
    shape('Seal',[(3.76,.262,.248,-.13),(3.88,.261,.24,-.13)],steel)
    shape('Nose cone',[(3.82,.278,.26,-.13),(4.22,.241,.205,-.13),(4.38,.13,.106,-.13)],dove)
    for s in [-1,1]:
        for a,b,mat in [(-1.46,-1.03,rust),(-1,.35,red),(.39,1.12,rust),(1.19,3.18,red),(3.24,3.71,red)]:
            loft('Broken racing stripe', [[(x,s*(.528-.071*x+j),-.028-.03*x+v*(.105-.013*x)) for j,v in ((-.043,-1),(.009,-1),(.009,1),(-.043,1))] for x in (a,b)],mat,.003,False)
        for i in range(6):
            frame('Access seam',(i*.54+.47,s*(.36-.023*i),.08),(.47+i*.54,s*(.225-.02*i),.363-.029*i),.008,steel)
    block('Heat sink',-2.27,0,.546,1.63,.88,.065,dark)
    for s in [-1,1]:
        for i in range(8):
            block('Service lid',-2.936+i*.194,.464*s,.549,.184,.146,.048,rng.choice([chalk,dove,pearl]),.004)
        for i in range(4):
            collar('Coolant line',-2.378,.095*(i+.48)*s,.593,1.05,.037,[steel,silver,gold,dark][i],12)
        for i in range(5):block('Cover',-2.89+i*.212,.198*s,.62,.094,.36,.065,dove if i%2 else steel)
    for i in range(9):block('Aft vent',-3.137,0,-.339+i*.087,.046,.78,.045,steel)
    for s in [-1,1]:
        block('Tail bar',-3.143,.45*s,.023,.056,.075,.68,pearl)
        for i in range(3):band('Rear repeater',-3.19,.028,.12*i-.098,.452*s,port,.032,12)
    collection=group('02  Glazed canopy')
    shape('Cockpit rail',[(-1.5,.447,.29,.45),(-1.21,.452,.34,.482),(-.66,.413,.321,.48),(.57,.328,.085,.34)],steel)
    shape('Canopy',[(-1.28,.411,.321,.517),(-1.106,.439,.336,.524),(-.588,.407,.286,.528),(.521,.32,.073,.354)],glass)
    shape('Head fairing',[(-1.72,.359,.116,.506),(-1.36,.453,.33,.514),(-1.176,.459,.352,.529)],chalk)
    for x,w,z,h in [(-1.148,.448,.535,.348),(-.632,.422,.529,.315),(.418,.34,.398,.092)]:
        shape('Canopy cross member',[(x-.035,w,h,z),(x+.035,w,h,z)],dove)
    for s in (-1,1):
        for a,b in [((-1.221,.344*s,.824),(-.637,.32*s,.794)),((-.637,.32*s,.794),(.503,.245*s,.416)),((-1.21,.454*s,.588),(.502,.333*s,.376))]:
            frame('Canopy spar',a,b,.027,dove)
    for s in [-1,1]:
      for v in [-1,1]:
        collection=group('Foil / '+str(s)+' '+str(v))
        def foil(name,xy,h,t,mat,bev=.004):
            if name in ('Wing stripe','Five tally bars','Inset'):
                plate(name,[(x,s*y) for x,y in xy],v*(.213-h),t,mat,bev,v*.261)
            plate(name,[(x,s*y) for x,y in xy],v*(.213+h),t,mat,bev,v*.261)
        foil('Structural wing',[(-2.87,.43),(-.444,.43),(-1.15,3.898),(-2.69,3.898)],0,.115,dove,.014)
        for j in range(6):
            y=1.18+j*.44
            for i in range(3):
                def xy(f,u):return (-2.89+u*.046+(2.533-u*.249)*f,u)
                l=i/3+.006;r=l+.321
                foil('Panel',[xy(l,y),xy(r,y),xy(r,y+.425),xy(l,y+.425)],.062,.018,rng.choice([chalk,chalk,pearl,dove]))
        foil('Wing stripe',[(-2.541,2.644),(-.921,2.644),(-1.023,3.079),(-2.551,3.079)],.076,.016,red)
        foil('Inset',[(-2.666,1.396),(-2.252,1.396),(-2.358,2.46),(-2.61,2.397)],.078,.014,steel)
        for i in range(9):
            y=1.44+i*.104
            foil('Louvre',[(-2.635,y),(-2.34,y),(-2.34,y+.046),(-2.635,y+.046)],.091,.02,silver,.002)
        for i in range(5):
            x=-2.565+.302*i
            foil('Five tally bars',[(x,3.16),(x+.204,3.16),(x+.17,3.626),(x-.035,3.626)],.078,.016,red if i!=1 else rust)
        y=s*3.823;z=v*1.214
        tube('Outboard spindle',[(-2.891,.065),(-2.757,.119),(-1.566,.113),(-1.508,.071),(.669,.045),(1.752,.037),(1.892,.057),(2.262,.04)],steel,y,z,16)
        for x,r,l,m in [(-2.346,.136,.658,chalk),(-1.736,.122,.31,dove),(-1.461,.085,.114,dark),(-.515,.063,1.492,chalk),(1.86,.078,.147,silver),(2.195,.049,.12,chalk)]:
            band('Spindle ring',x,r,z,y,m,l,16)
        for i in range(5):band('Black trim',.29+i*.109,.062,z,y,rubber,.055,12)
        band('Beacon',-2.894,.048,z,y,port if s<0 else stbd,.016,12)
        y=s*1.015;z=v*.523
        tube('Inlet case',[(-2.702,.313),(-2.214,.398),(-.598,.411),(-.249,.421),(-.19,.406)],chalk,y,z,40)
        for q in range(6):
            petal('Intake shell',y,z,[(-2.55,.379),(-2.08,.41),(-.655,.421)],q*tau/6+.016,(q+1)*tau/6-.016,[pearl,chalk,dove,chalk,red,dove][q],6,.02,0)
        for x,r,l,m in [(-.493,.426,.068,red),(-.241,.439,.113,dove),(-.19,.37,.036,steel),(-.172,.338,.036,rubber),(-.143,.137,.08,dove),(-.092,.095,.049,dark),(-.069,.057,.024,silver)]:
            band('Intake ring',x,r,z,y,m,l,36)
        block('Inlet brace',-.142,y,z,.086,.733,.049,dove)
        block('Inlet brace',-.142,y,z-v*.184,.083,.05,.344,dove)
        tube('Aft shaft',[(-3.993,.289),(-3.485,.243),(-3.445,.282),(-2.32,.284)],dark,y,z)
        for q in range(12):
            a=q*tau/12
            band('External conduit',-2.961,.031,z+.282*sin(a),y+.282*cos(a),silver if q%3 else gold,.803,10)
        for i in range(6):band('Exchanger',-3.387+i*.137,.31,z,y,steel,.045)
        for q in range(14):petal('Petal',y,z,[(-4.029,.313),(-3.875,.333),(-3.532,.309)],q*tau/14+.012,(q+1)*tau/14-.012,steel if q%2 else dove,3,.038,0)
        for x,r,l,m in [(-3.527,.327,.072,red),(-3.8,.34,.028,dark),(-4.012,.326,.056,silver),(-4.045,.279,.037,rubber),(-4.063,.231,.03,rose),(-4.081,.146,.019,warm)]:
            band('Drive diffuser',x,r,z,y,m,l)
        drives.append((-4.086,y,z,.212))
else:
    collection=group('01   Polished keel')
    # Two dissimilar arcs share the same shoulder line.
    body=[(-4.36,.009,.009,.011),(-4.17,.029,.026,.008),(-2.87,.074,.066,0),(-2.37,.118,.123,.012),(-2.133,.182,.183,.034),(-1.56,.345,.258,.058),(-1.08,.46,.312,.061),(-.32,.527,.363,.04),(.38,.534,.38,.001),(1,.484,.359,-.038),(1.72,.34,.292,-.116),(2.21,.208,.216,-.123),(2.494,.09,.097,-.114),(2.565,.014,.02,-.096)]
    def half(name,rows,mat,sign):
        loft(name,[[(x,w*cos(i*tau/56),z+h*sign*sin(i*tau/56)) for i in range(29)] for x,w,h,z in rows],mat)
    half('Hand-polished lower shell',body,chrome,-1)
    half('Enamelled fairing',body[:-3]+[(2.09,.234,.234,-.125)],yellow,1)
    half('Nose cap',[(2.09,.234,.234,-.125)]+body[-3:],chrome,1)
    band('Tail coupling',-2.505,.12,.011,0,forged,.135)
    for x,w,h,z in body[3:-3]:
        if x>0:continue
        for sign in (-1,1):
            band('Hull fastener',x,.028,z+.023,w*sign,steel,.052,12)
    collection=group('02   Flight deck')
    canopy=[(-1.11,.162,.065,.336),(-.832,.33,.138,.376),(-.54,.389,.206,.406),(-.127,.369,.278,.41),(.135,.311,.244,.382),(.371,.21,.157,.355),(.486,.056,.05,.345)]
    hull('Frame',[(x,w+.036,h*.738,z-.016) for x,w,h,z in canopy],chrome,n=36)
    hull('Smoke glass',canopy,glass,n=44)
    hull('Crown rail',[(x,.019,.013,z+h) for x,w,h,z in canopy],forged,n=10)
    hull('Rear cowl',[(-1.682,.132,.066,.291),(-1.32,.208,.144,.358),(-1.13,.205,.152,.364),(-.849,.192,.075,.377)],yellow,n=32)
    hull('Receiver cap',[(-1.615,.062,.032,.347),(-1.496,.158,.157,.39),(-1.411,.156,.159,.39),(-1.305,.098,.068,.416)],chrome)
    for s in (-1,1):
        collection=group('03   Swept wing '+str(s))
        stations=[(.055,2.273,-.728,-.042,.206),(.332,2.04,-.619,-.068,.183),(.6,1.975,-.329,-.078,.153),(1.05,1.942,.106,-.054,.133),(1.597,1.804,.47,-.017,.108),(2.05,1.73,.649,.025,.089),(2.452,1.69,.706,.059,.085),(2.806,1.795,.626,.1,.132),(3.029,1.874,.553,.128,.145)]
        def surf(name,start,end,mat):
            rings=[]
            for y,lead,trail,z,h in stations:
                def p(f,side):
                    u=(1-cos(math.pi*f))*.5
                    return (lead+(trail-lead)*u,s*y,z+h*(.087+sin(math.pi*f)*(1.36-u))*(1 if side else -.65))
                values=[start+(end-start)*k/14 for k in range(15)]
                rings.append([p(f,1) for f in values]+[p(f,0) for f in reversed(values)])
            loft(name,rings,mat)
        surf('Chrome leading edge',0,.242,chrome)
        surf('Sunburst lacquer',.242,.91,yellow)
        surf('Trailing edge',.91,1,forged)
        for i in range(6):
            y=(.69+i*.089)*s
            frame('Flush vents',(1.18,y,.072),(1.441,y,.116),.014,steel)
        collection=group('04  Ion spindle '+str(s))
        y=2.961*s;z=.127
        tube('Nacelle',[(-.336,.066),(-.132,.107),(.442,.193),(1.038,.302),(1.711,.352),(2.241,.352),(2.553,.327)],yellow,y,z,48)
        tube('Polished inlet',[(2.534,.327),(2.857,.297),(3.13,.234),(3.313,.156),(3.419,.08),(3.448,.01)],chrome,y,z,48)
        for x,r,l,m in [(2.545,.334,.036,forged),(2.052,.357,.034,chrome),(.724,.262,.074,steel),(.672,.251,.086,chrome),(.127,.16,.054,forged),(-.246,.143,.321,steel),(-.352,.158,.074,chrome),(-.398,.128,.037,lilac)]:
            band('Ring',x,r,z,y,m,l,40)
        tube('Trailing stinger',[(-2.534,.005),(-1.661,.028),(-.501,.063),(-.389,.086)],chrome,y,z)
        for k in range(13):
            a=k*tau/13
            petal('Ceramic inset',y,z,[(1.161,.32),(1.47,.343),(1.815,.36)],a+.1,a+.257,dark,5,.021,0)
        for k in range(4):
            a=(.093+k*.065)*tau
            petal('Drive recess',y,z,[(2.705,.32),(2.839,.306),(2.991,.275)],a,a+.112,steel,4,.037,0)
        for x in [-.53,-.693,-.861]:band('Glow band',x,.072,z,y,lilac,.031)
        drives.append((-.404,y,z,.139))

exec(src[src.index("collection = group('08"):src.index("sc['drive_centres']")])
cam.location=(11.1,-10,6)
cam.data.lens=46 if idx==40 else 50
point(cam)
sc.eevee.use_shadows=False
for lamp in bpy.data.lights: lamp.use_shadow=False
sc['drive_centres']=[v for d in drives for v in d]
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
raw=zstandard.ZstdDecompressor().stream_reader(ASSET.read_bytes()).read()
home=str(Path.home()).encode()
ASSET.write_bytes(zstandard.ZstdCompressor(level=7).compress(raw.replace(home,b'//'.ljust(len(home),b'\0'))))
bake=(ROOT/'Tools'/'BakeVesper.py').read_text()
exec(bake[bake.index('def geometry()'):bake.index('def write_hull(')].replace("'Vesper'","title"))
(out/(str(idx)+'.raw')).write_bytes(geometry())
