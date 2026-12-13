#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
UE_ROOT="${UE_ROOT:-/Users/Shared/Epic Games/UE_5.9}"
APP="$UE_ROOT/Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor"
PROJECT="$PWD/Apogee.uproject"
BUILD="$UE_ROOT/Engine/Build/BatchFiles/Mac/Build.sh"
if [[ ! -x "$BUILD" ]]; then BUILD="$UE_ROOT/Engine/Build/BatchFiles/Build.sh"; fi
if [[ ! -f "$BUILD" || ! -x "$APP" ]]; then
    echo "Install Unreal Engine 5.9 via Epic Games Launcher, or set UE_ROOT to its directory."
    exit 1
fi
mkdir -p Saved
if ! xcrun metal --version >/dev/null 2>&1; then
    xcodebuild -downloadComponent MetalToolchain
fi
bash "$BUILD" ApogeeEditor Mac Development -Project="$PROJECT" -WaitMutex -NoHotReloadFromIDE
if [[ "${1:-}" == "build" ]]; then exit; fi
if [ ! -s SourceMedia/Starfire.wav ]; then
    afconvert -f WAVE -d LEI16@44100 SourceMedia/Starfire.mp3 SourceMedia/Starfire.wav
fi
if [ ! -f Content/Apogee/M_Earth.uasset ] || [ ! -f Saved/ApogeeImported ] || [ Tools/Import.py -nt Saved/ApogeeImported ] || [[ "${1:-}" == "import" ]]; then
    rm -f Saved/ApogeeImported
    "$APP" "$PROJECT" -unattended -nosplash -nop4 -NoSound -run=pythonscript -script="$PWD/Tools/Import.py" -stdout -FullStdOutLogOutput
    test -f Saved/ApogeeImported
fi
case "${1:-}" in
    import) exit;;
    editor) exec "$APP" "$PROJECT";;
    package) exec bash "$UE_ROOT/Engine/Build/BatchFiles/RunUAT.sh" BuildCookRun -project="$PROJECT" -platform=Mac -clientconfig=Shipping -noP4 -skipbuildeditor -build -cook -stage -pak -package -archive -archivedirectory="$PWD/Release" -unattended;;
    host) shift; exec "$APP" "$PROJECT" "/Engine/Maps/Entry?listen?Battle=1?Sector=3" -game -windowed -ResX=1440 -ResY=900 "$@";;
    join) shift; exec "$APP" "$PROJECT" "${1:?Supply the host address}" -game -windowed -ResX=1440 -ResY=900;;
    *) exec "$APP" "$PROJECT" -game -windowed -ResX=1440 -ResY=900 "$@";;
esac
