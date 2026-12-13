"""Install baked APC2 hulls in the shared archive. Optional browser export.
Example: python Tools/Fleet.py build/{40,41,42,43}.raw --web ../docs/assets
"""
import argparse
from pathlib import Path
import struct
import zlib

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('paths',nargs=4,type=Path)
    parser.add_argument('--web',type=Path)
    args=parser.parse_args()
    pack=Path(__file__).resolve().parents[1]/'Content/Craft/Apogee.apcraft'
    src=pack.read_bytes()
    magic,version,count=struct.unpack_from('<4sII',src)
    assert magic==b'APC2' and version==2
    entries={}
    for i in range(count):
        key,start,length,raw=struct.unpack_from('<4I',src,12+i*16)
        chunk=src[start:start+length]
        assert len(zlib.decompress(chunk))==raw and key not in entries
        entries[key]=(chunk,raw)
    assert {int(path.stem) for path in args.paths}==set(range(40,44))
    for path in args.paths:
        data=path.read_bytes()
        key=int(path.stem)
        groups,jets,gauges=struct.unpack_from('<3I',data)
        assert 0<groups<=64 and 0<jets<=32 and gauges==0
        pos=12+jets*16
        tris=0
        for _ in range(groups):
            _,tex,n,k=struct.unpack_from('<4I',data,pos)
            assert not tex or tex in entries
            assert 3<=n<=250000 and 3<=k<=900000 and k%3==0
            pos+=28+32*n
            assert max(struct.unpack_from('<%dI'%k,data,pos))<n
            pos+=4*k
            tris+=k//3
        assert pos==len(data)
        chunk=zlib.compress(data,9)
        entries[key]=(chunk,len(data))
        print(key,groups,'groups',jets,'drives',tris,'triangles',len(chunk),'bytes')
        if args.web:
            (args.web/('hull-%d.bin'%key)).write_bytes(chunk)
    table=bytearray(struct.pack('<4sII',magic,version,len(entries)))
    table.extend(bytes(len(entries)*16))
    tail=bytearray()
    for i,(key,(chunk,raw)) in enumerate(sorted(entries.items())):
        struct.pack_into('<4I',table,12+i*16,key,len(table)+len(tail),len(chunk),raw)
        tail.extend(chunk)
    assert pack.read_bytes()==src
    tmp=pack.with_suffix('.fleet.tmp')
    tmp.write_bytes(table+tail)
    tmp.replace(pack)

if __name__=='__main__':
    main()
