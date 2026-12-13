"""Rebake edited flight miniatures with Blender 4.5 Python and the shared APC2 writer.
Usage: python -I Tools/BakeFleet.py [--web ../docs/assets]
"""
import ast
from pathlib import Path
import runpy
import struct
import sys
import tempfile
import bpy

ROOT=Path(__file__).resolve().parents[1]
packer=ROOT/'Tools'/'BakeVesper.py'
geo=next(n for n in ast.parse(packer.read_text()).body if isinstance(n,ast.FunctionDef) and n.name=='geometry')
exec(compile(ast.Module(body=[geo],type_ignores=[]),str(packer),'exec'))
with tempfile.TemporaryDirectory() as temp:
    models=[]
    for index,name in enumerate(('T65','Freighter','Twin','N1'),40):
        ASSET=ROOT/'SourceMedia'/(name+'.blend')
        target=Path(temp)/(str(index)+'.raw')
        target.write_bytes(geometry())
        models.append(str(target))
    sys.argv[1:1]=models
    runpy.run_path(str(ROOT/'Tools'/'Fleet.py'),run_name='__main__')
