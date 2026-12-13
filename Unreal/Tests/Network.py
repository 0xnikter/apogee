"""Launch five native UE processes over loopback and assert actual seat promotion."""
from pathlib import Path
import os, signal, subprocess, time, sys, re
root=Path(__file__).resolve().parents[1]
logdir=root/"Saved"/"Network"
logdir.mkdir(parents=True,exist_ok=True)
engine=Path(os.environ.get("UE_ROOT","/Users/Shared/Epic Games/UE_5.9"))
app=engine/"Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor"
args=[str(app),str(root/"Apogee.uproject")]
if len(sys.argv)>1: args=[sys.argv[1]]
clients=[]
def start(name, address, *flags):
    log=logdir/(name+".txt")
    out=open(log,"wb")
    cmd=args+[address,"-game","-nullrhi","-nosound","-unattended","-nocrashreports","-nosplash","-NoScreenMessages",
              "-stdout","-FullStdOutLogOutput","-NoSteam","-NoVerifyGC","-ExecCmds=t.MaxFPS 35",
              "-abslog="+str(logdir/(name+".log")), *flags]
    p=subprocess.Popen(cmd,cwd=root,stdout=out,stderr=subprocess.STDOUT)
    clients.append((p,log))
    return log
def wait(log,pattern,limit=220):
    deadline=time.time()+limit
    while time.time()<deadline:
        data=log.read_text(errors="replace")
        result=re.search(pattern,data)
        if result:
            print(log.stem,result.group(0), flush=True)
            return
        for p,path in clients:
            if p.poll() is not None:
                raise RuntimeError(f"{path.stem} stopped ({p.returncode})")
        time.sleep(.5)
    raise RuntimeError(f"timeout {log.stem} {pattern}")
try:
    host=start("host","/Engine/Maps/Entry?listen?Battle=1?Sector=3","-port=17927","-multihome=127.0.0.1")
    wait(host,r"APOGEE sector=3 seat=0 active=1")
    for i in range(1,5):
        c=start(f"client{i}","127.0.0.1:17927",*(["-QueueProbe"] if i==1 else []))
        if i<4:wait(c,fr"APOGEE sector=3 seat={i} active={i+1}")
    wait(c,r"APOGEE sector=3 seat=-1 active=4 queue=1 position=1")
    wait(c,r"APOGEE sector=3 seat=1 active=4 queue=0 position=0")
    wait(clients[1][1],r"APOGEE sector=3 seat=-1 active=4 queue=0 position=0")
    print("PASS five local processes, spectator to pilot handover")
finally:
    for p,_ in reversed(clients):
        if p.poll() is None:p.terminate()
    for p,_ in clients:
        try:p.wait(timeout=12)
        except subprocess.TimeoutExpired:p.kill()
