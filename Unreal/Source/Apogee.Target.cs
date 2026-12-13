using UnrealBuildTool;

public class ApogeeTarget : TargetRules
{
    public ApogeeTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Apogee");
    }
}
