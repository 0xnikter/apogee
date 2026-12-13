#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "ApogeeFX.generated.h"

class UProceduralMeshComponent;
struct FApogeeMote {
    FVector Location,Velocity;
    FLinearColor Color;
    float Age,Life,Size,Stretch;
};

UCLASS()
class APOGEE_API AApogeeFX : public AActor
{
    GENERATED_BODY()
public:
    AApogeeFX();
    void Burst(FVector Position,int Count);
    void Wake(FVector Position,FVector Velocity,int Sector);
    void Beam(FVector From,FVector To,bool Hot);
    void Advance(FVector Eye,float Dt);
private:
    UPROPERTY()
    TObjectPtr<UProceduralMeshComponent> Sprites;
    TArray<FApogeeMote> Particles;
    TArray<FVector> Vertices;
    TArray<FLinearColor> Colors;
    TArray<int32> Indices;
    void Glow(FVector P,FVector X,FVector Y,FLinearColor Color);
};
