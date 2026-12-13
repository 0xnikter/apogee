using UnrealBuildTool;

public class Apogee : ModuleRules
{
    public Apogee(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] {
            "Core", "CoreUObject", "Engine", "InputCore", "ProceduralMeshComponent"
        });
        PrivateDependencyModuleNames.AddRange(new[] {"Slate", "SlateCore", "RenderCore", "RHI"});
    }
}
