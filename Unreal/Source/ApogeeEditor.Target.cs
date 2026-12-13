using UnrealBuildTool;

public class ApogeeEditorTarget : TargetRules
{
    public ApogeeEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Apogee");
    }
}
