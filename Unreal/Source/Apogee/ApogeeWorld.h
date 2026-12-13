#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "ApogeeWorld.generated.h"

class UMaterialInterface;
struct FApogeeWorldState;

/** Runtime-built landscape, ports, moving scenery and atmosphere. World coordinates are cm. */
UCLASS()
class APOGEE_API AApogeeWorld : public AActor
{
    GENERATED_BODY()

public:
    AApogeeWorld();

    /** 0 Caldera, 1 Meridian, 2 Pelagos, 6 Mars. Other indices clear the surface. */
    void Build(int32 Biome);
    void NightLighting(bool Enabled);
    float GroundAt(FVector Location) const;
    void Stream(FVector Location, float Seconds, float Heading=0);
    FVector Port(int32 Index) const;
    static const TCHAR* PortName(int32 Biome, int32 Index);
    /** Obstacles only. Compare the vehicle's clearance with GroundAt separately. */
    bool Obstructed(FVector Location, float Radius) const;

private:
    UPROPERTY(Transient)
    TArray<TObjectPtr<UMaterialInterface>> TerrainMaterials;

    TSharedPtr<FApogeeWorldState> WorldState;
};
