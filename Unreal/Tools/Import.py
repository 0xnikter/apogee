"""Build the editable materials and import Apogee's media in Unreal Editor."""
from pathlib import Path
import unreal as u

ROOT = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
MEDIA = ROOT / "SourceMedia"
DEST = "/Game/Apogee"
E = u.EditorAssetLibrary
L = u.MaterialEditingLibrary
P = u.MaterialProperty
ASSETS = u.AssetToolsHelpers.get_asset_tools()
E.make_directory(DEST)

def setprops(obj, **settings):
    for k, v in settings.items():
        obj.set_editor_property(k, v)
    return obj

def load(name):
    asset = E.load_asset(f"{DEST}/{name}")
    if not asset:
        raise RuntimeError(f"Missing imported asset {name}")
    return asset

def import_media():
    files = sorted(MEDIA.glob("*.jpg")) + sorted(MEDIA.glob("*.wav"))
    tasks = []
    for path in files:
        task = setprops(u.AssetImportTask(), filename=str(path), destination_path=DEST,
                        destination_name=path.stem, automated=True, save=True, replace_existing=True)
        if path.suffix == ".wav":
            task.set_editor_property("factory", u.SoundFactory())
        tasks.append(task)
    ASSETS.import_asset_tasks(tasks)
    for path in files:
        tex = load(path.stem)
        if path.stem.endswith("_Normals"):
            setprops(tex, srgb=False, compression_settings=u.TextureCompressionSettings.TC_NORMALMAP)
        if path.stem.endswith("_Rough"):
            setprops(tex, srgb=False, compression_settings=u.TextureCompressionSettings.TC_MASKS)
        if path.stem in ("T_Clouds", "T_Earth"):
            setprops(tex, max_texture_size=8192, never_stream=True)
        if path.stem.startswith("T_Cape"):
            setprops(tex, address_x=u.TextureAddress.TA_CLAMP, address_y=u.TextureAddress.TA_CLAMP)
        if path.suffix == ".wav":
            setprops(tex, looping=path.stem in ("Starfire", "Thruster", "Descent", "Cabin"))
        E.save_loaded_asset(tex, False)
    u.log(f"APOGEE imported {len(files)} source assets")

class Graph:
    def __init__(self, name, unlit=False, blend=None):
        mat = E.load_asset(f"{DEST}/{name}") if E.does_asset_exist(f"{DEST}/{name}") else None
        if not mat:
            mat = ASSETS.create_asset(name, DEST, u.Material, u.MaterialFactoryNew())
        self.mat = mat
        L.delete_all_material_expressions(mat)
        setprops(mat, two_sided=True,
                 shading_model=u.MaterialShadingModel.MSM_UNLIT if unlit else u.MaterialShadingModel.MSM_DEFAULT_LIT,
                 blend_mode=blend or u.BlendMode.BLEND_OPAQUE)
        self.n = 0
        self.v = self.node("VertexColor")

    def node(self, kind, **settings):
        out = L.create_material_expression(self.mat, getattr(u, "MaterialExpression"+kind),
                                           -2000+220*(self.n//7), (self.n%7)*235)
        self.n += 1
        return setprops(out, **settings)

    def wire(self, src, dest, pin):
        obj, socket = src if isinstance(src, tuple) else (src, "")
        if not L.connect_material_expressions(obj, socket, dest, pin):
            raise RuntimeError(f"{self.mat.get_name()}: {obj.get_name()}.{socket} to {dest.get_name()}.{pin}")
        return dest

    def send(self, src, prop):
        obj, socket = src if isinstance(src, tuple) else (src, "")
        if not L.connect_material_property(obj, socket, getattr(P, "MP_"+prop)):
            raise RuntimeError(f"Failed to connect {self.mat.get_name()} {prop}")

    def scalar(self, n):
        return self.node("Constant", r=float(n))

    def control(self, param, value):
        return self.node("ScalarParameter", parameter_name=param, default_value=float(value))

    def binary(self, kind, a, b):
        out = self.node(kind)
        self.wire(a, out, "A")
        return self.wire(self.scalar(b) if isinstance(b, (float,int)) else b, out, "B")

    def mul(self, a, b):
        return self.binary("Multiply", a, b)

    def plus(self, a, b):
        return self.binary("Add", a, b)

    def rgb(self, r,g,b):
        return self.node("Constant3Vector", constant=u.LinearColor(r,g,b,1.0))

    def sample(self, name, uv=None, sampler="COLOR"):
        obj = self.node("TextureSample", texture=load(name),
                        sampler_type=getattr(u.MaterialSamplerType, "SAMPLERTYPE_"+sampler))
        if uv:
            self.wire(uv, obj, "UVs")
        return obj

    def save(self):
        L.layout_material_expressions(self.mat)
        # Headless import saves the graph. The client and cook compile it for their RHI.
        if not E.save_loaded_asset(self.mat, False):
            raise RuntimeError(f"Failed to save {self.mat.get_name()}")

def terrain(name, scale, roughness, metallic):
    g = Graph("M_"+name)
    rgb = g.v
    rough = g.scalar(roughness)
    if name in ("Rock","Concrete","Dune"):
        uv = g.node("TextureCoordinate", u_tiling=1.0/scale, v_tiling=1.0/scale)
        tex = g.sample("T_"+name+"_Color", uv)
        rgb = g.mul(rgb, g.mul(tex, 2.45 if name != "Rock" else 3.8))
        g.send(g.sample("T_"+name+"_Normals", uv, "NORMAL"), "NORMAL")
        rough = (g.sample("T_"+name+"_Rough", uv, "MASKS"),"R")
    if name == "Water":
        # Two opposing flows at unequal wavelengths create wind ripples.
        slopes = []
        for wave,sx,sy in ((1.0,0.011,-0.009),(2.47,-0.016,0.003)):
            uv = g.node("TextureCoordinate", u_tiling=wave/scale, v_tiling=wave/scale)
            pan = g.node("Panner", speed_x=sx, speed_y=sy)
            g.wire(uv, pan, "Coordinate")
            slopes.append(g.sample("T_Dune_Normals", pan, "NORMAL"))
        normal = g.plus(g.plus(*slopes),g.rgb(0,0,1.4))
        g.send(g.wire(normal,g.node("Normalize"),""),"NORMAL")
    g.send(rgb,"BASE_COLOR")
    g.send(rough,"ROUGHNESS")
    g.send(g.scalar(metallic),"METALLIC")
    g.send(g.mul(rgb, g.mul((g.v,"A"),6.0)),"EMISSIVE_COLOR")
    g.save()

def craft(name, unlit=False, blend=None):
    g = Graph(name,unlit,blend)
    tint = g.node("VectorParameter", parameter_name="Tint", default_value=u.LinearColor(1,1,1,1))
    white = u.load_asset("/Engine/EngineResources/WhiteSquareTexture")
    if not white:
        raise RuntimeError("Engine white texture missing")
    tex = g.node("TextureSampleParameter2D", parameter_name="Albedo", texture=white,
                 sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR)
    rgb = g.mul(g.mul(g.v,tint),tex)
    if not unlit:
        g.send(rgb,"BASE_COLOR")
        g.send(g.control("Roughness",.38),"ROUGHNESS")
        g.send(g.control("Metallic",.52),"METALLIC")
    g.send(g.mul(rgb, g.control("Emission",1 if unlit else 0)),"EMISSIVE_COLOR")
    if name == "M_Stencil":
        g.send((tex,"A"),"OPACITY_MASK")
    if name == "M_Jet":
        g.send(g.scalar(1),"OPACITY")
    g.save()

def earth():
    g = Graph("M_Earth",True)
    day = g.sample("T_Earth")
    night = g.sample("T_Night")
    clouds = g.sample("T_Clouds")
    lit = (g.v,"R")
    inv = g.wire(lit,g.node("OneMinus"),"")
    cloudy = g.node("LinearInterpolate")
    g.wire(day,cloudy,"A")
    g.wire(g.rgb(1.15,1.22,1.32),cloudy,"B")
    fine = g.sample("T_Clouds",g.node("TextureCoordinate",u_tiling=13.0,v_tiling=13.0))
    detail = g.sample("T_Clouds",g.node("TextureCoordinate",u_tiling=4.0,v_tiling=4.0))
    weight = g.plus(g.mul((clouds,"R"),.59), g.plus(g.mul((detail,"R"),.25), g.mul((fine,"R"),.21)))
    g.wire(weight,cloudy,"Alpha")
    surface = g.plus(g.mul(lit,cloudy),g.mul(night,g.mul(inv,1.7)))
    rim = g.plus(g.mul((g.v,"G"),g.rgb(.038,.19,.55)),g.mul((g.v,"B"),g.rgb(.05,.46,1.65)))
    g.send(g.plus(surface,rim),"EMISSIVE_COLOR")
    g.save()

def make_all():
    import_media()
    for name,scale,r,m in [("Surface",1,.6,.14),("Glass",1,.16,.68),("Dune",12,.89,0),
                            ("Rock",10,.74,.03),("Concrete",8,.67,.04),("Water",22,.11,.21)]:
        terrain(name,scale,r,m)
    craft("M_Craft")
    craft("M_Stencil",False,u.BlendMode.BLEND_MASKED)
    craft("M_Exhaust",True)
    craft("M_Jet",True,u.BlendMode.BLEND_ADDITIVE)
    for name,blend in [("M_Veil",u.BlendMode.BLEND_ADDITIVE),("M_Haze",u.BlendMode.BLEND_TRANSLUCENT)]:
        g = Graph(name,True,blend)
        g.send(g.v,"EMISSIVE_COLOR")
        g.send((g.v,"A"),"OPACITY")
        g.save()
    earth()
    E.save_directory(DEST, only_if_is_dirty=False, recursive=True)
    (ROOT/"Saved"/"ApogeeImported").write_text("OK")
    u.log("APOGEE IMPORT COMPLETE")

if __name__ == "__main__":
    make_all()
