#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "ApogeeOrbit.generated.h"

class UMaterialInstanceDynamic;
class USceneComponent;

struct FApogeeOrbitBarrier
{
    FVector Start;
    FVector End;
    double Radius;
};

/** All scenery, lights and collision proxies are local to this actor. Units are centimetres. */
UCLASS()
class APOGEE_API AApogeeOrbit : public AActor
{
    GENERATED_BODY()

public:
    AApogeeOrbit();
    void Build(int32 Biome);
    void Stream(FVector Location, float Seconds);
    FVector Port(int32 Index) const;
    bool Obstructed(FVector Location, float Radius) const;

private:
    friend struct FApogeeOrbitBuilder;

    UPROPERTY(Transient)
    TArray<TObjectPtr<USceneComponent>> Pieces;
    UPROPERTY(Transient)
    TObjectPtr<USceneComponent> Sky;
    UPROPERTY(Transient)
    TObjectPtr<USceneComponent> Vehicle;
    UPROPERTY(Transient)
    TObjectPtr<USceneComponent> Rotunda;
    UPROPERTY(Transient)
    TObjectPtr<USceneComponent> Gate;
    UPROPERTY(Transient)
    TObjectPtr<USceneComponent> InnerGate;
    UPROPERTY(Transient)
    TObjectPtr<USceneComponent> Banks;
    UPROPERTY(Transient)
    TObjectPtr<USceneComponent> Beacons;
    UPROPERTY(Transient)
    TArray<TObjectPtr<USceneComponent>> Plumes;
    UPROPERTY(Transient)
    TObjectPtr<UMaterialInstanceDynamic> SkyTone;

    int32 Mode = -1;
    FVector Places[5]{};
    TArray<FApogeeOrbitBarrier> Barriers;
    TArray<FBox> Buildings;
    FVector CarAnchor = FVector::ZeroVector;
    int32 CarCollider = INDEX_NONE;
};
