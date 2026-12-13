"""Export edited SourceMedia/Kestrel.blend over hull 1 of the existing craft library."""
from pathlib import Path
import math
import struct
import zlib
import bpy

ROOT=Path(__file__).resolve().parents[1]
ASSET=ROOT/'SourceMedia'/'Kestrel.blend'
PACK=ROOT/'Content'/'Craft'/'Apogee.apcraft'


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
            params=(int(mat.get('livery',False)),0,node['Metallic'].default_value,
                    node['Roughness'].default_value,node['Emission Strength'].default_value)
            color=tuple(min(255,max(0,round(c*255))) for c in node['Base Color'].default_value[:3])
            materials.append((parts.setdefault(params,({},[])),color))
        for tri in mesh.loop_triangles:
            (vertices,indices),color=materials[tri.material_index]
            if tri.area<1e-10:
                continue
            loops=tri.loops if transform.to_3x3().determinant()>0 else tuple(reversed(tri.loops))
            for ix in loops:
                p=transform@mesh.vertices[mesh.loops[ix].vertex_index].co
                n=(rotation@normals[ix].vector).normalized()
                data=struct.pack('<3f4h2f4B',p.x*100,-p.y*100,p.z*100,round(n.x*32767),
                                 -round(n.y*32767),round(n.z*32767),0,0,0,*color,255)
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
    print('Kestrel',len(parts),'material groups,',sum(len(i)//3 for v,i in parts.values()),'triangles')
    return data


def write_hull(data):
    src=PACK.read_bytes()
    magic,version,count=struct.unpack_from('<4sII',src)
    assert magic==b'APC2' and version==2
    table=bytearray(src[:12+count*16])
    tail=bytearray()
    found=False
    for i in range(count):
        key,start,length,raw=struct.unpack_from('<4I',src,12+i*16)
        chunk=src[start:start+length]
        if key==1:
            found=True
            chunk=zlib.compress(data,9)
            raw=len(data)
        assert len(zlib.decompress(chunk))==raw
        struct.pack_into('<4I',table,12+i*16,key,len(table)+len(tail),len(chunk),raw)
        tail.extend(chunk)
    assert found
    pending=PACK.with_suffix('.tmp')
    pending.write_bytes(table+tail)
    pending.replace(PACK)


write_hull(geometry())
