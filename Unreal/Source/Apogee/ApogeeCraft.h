#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "ApogeeCraft.generated.h"

class UMaterialInterface;
class UMaterialInstanceDynamic;
class UPointLightComponent;
class UProceduralMeshComponent;
class USceneComponent;

/**
 * Visual flight model. Gameplay owns the actor pose and collision response.
 * All component coordinates are centimetres, +X forward, +Y right, +Z up.
 */
UCLASS()
class APOGEE_API AApogeeCraft : public AActor
{
    GENERATED_BODY()

public:
    AApogeeCraft();

    /** Biomes 0..6 are Caldera, Meridian, Pelagos, orbit, launch, ISS and Mars. */
    UFUNCTION(BlueprintCallable, Category = "Apogee|Vehicle")
    void Configure(int32 Biome, int32 Variant, FLinearColor Paint);

    /** Speed is in m/s. Bank is already applied to the parent actor, in degrees. */
    UFUNCTION(BlueprintCallable, Category = "Apogee|Vehicle")
    void SetFlight(float Speed, float Bank, bool bBoost, bool bInterior, bool bOnFoot);

    /** Empty vehicle left behind when the pilot disembarks. */
    UFUNCTION(BlueprintCallable, Category = "Apogee|Vehicle")
    void SetParked(bool bParked);

    /** First-person camera origin in actor-local centimetres. */
    UFUNCTION(BlueprintPure, Category = "Apogee|Vehicle")
    FVector Eye() const;

    virtual void Tick(float DeltaSeconds) override;

private:
    UProceduralMeshComponent* AddMesh(USceneComponent* Parent, bool bShadow);
    UProceduralMeshComponent* LoadPart(int32 Id, USceneComponent* Parent, bool bShadow);
    void BuildDrives(int32 Id);
    void BuildWalker();
    void BuildDuneRide();
    void BuildInstruments();
    void UpdateWalker(float DeltaSeconds);
    void UpdateDigits();
    void UpdateThrust(float DeltaSeconds);
    void RefreshVisibility();
    void ResetParts();

    UPROPERTY(VisibleAnywhere, Category = "Apogee|Vehicle")
    TObjectPtr<USceneComponent> Anchor;

    UPROPERTY(VisibleAnywhere, Category = "Apogee|Vehicle")
    TObjectPtr<UPointLightComponent> DriveLight;

    UPROPERTY(VisibleAnywhere, Category = "Apogee|Vehicle")
    TObjectPtr<UPointLightComponent> PanelLight;

    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> Body;
    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> Rider;
    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> RiderChest;
    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> RiderHelmet;
    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> Cockpit;
    UPROPERTY(Transient)
    TObjectPtr<UProceduralMeshComponent> Readout;

    /** 0 = pelvis and torso. Then paired upper limbs, thighs, shins and shoes. */
    UPROPERTY(Transient)
    TArray<TObjectPtr<UProceduralMeshComponent>> Suit;
    UPROPERTY(Transient)
    TArray<TObjectPtr<UProceduralMeshComponent>> Thrusters;

    UPROPERTY(Transient)
    TObjectPtr<UMaterialInterface> Fallback;
    UPROPERTY(Transient)
    TObjectPtr<UMaterialInterface> CraftMaterial;
    UPROPERTY(Transient)
    TObjectPtr<UMaterialInterface> StencilMaterial;
    UPROPERTY(Transient)
    TObjectPtr<UMaterialInterface> FlameMaterial;
    UPROPERTY(Transient)
    TObjectPtr<UMaterialInstanceDynamic> Glow;

    int32 Environment = INDEX_NONE;
    int32 Hull = 0;
    FLinearColor Livery = FLinearColor::White;
    FVector GaugeCenter = FVector::ZeroVector;
    FVector GaugeRight = FVector::ZeroVector;
    FVector GaugeUp = FVector::ZeroVector;
    int32 LastSpeed = INDEX_NONE;
    float Velocity = 0.0f;
    float Roll = 0.0f;
    float Throttle = 0.0f;
    float Age = 0.0f;
    float StepPhase = 0.0f;
    float Stride = 0.0f;
    bool bVacant = false;
    bool bInside = false;
    bool bWalking = false;
    bool bBurn = false;
};
