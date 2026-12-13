#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/HUD.h"
#include "Flight.h"
#include "ApogeeGame.generated.h"

class AApogeeCraft;
class AApogeeWorld;
class AApogeeOrbit;
class AApogeePilot;
class ACameraActor;
class UAudioComponent;
class USoundBase;
class AApogeeFX;
class UPointLightComponent;

struct FApogeeScene final : apo::Space {
    TWeakObjectPtr<AApogeeWorld> Planet;
    TWeakObjectPtr<AApogeeOrbit> SpaceView;
    int32 Sector=-1;
    void Enter(UWorld* World, int32 Destination);
    void Stream(apo::V Position,float Time,float Heading=0);
    apo::V port(int Index) const override;
    float floor(apo::V Position) const override;
    bool blocked(apo::V Position,float Radius) const override;
};

UCLASS()
class APOGEE_API AApogeeMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AApogeeMode();
    virtual void BeginPlay() override;
    virtual void PostLogin(APlayerController* NewPlayer) override;
    virtual void Logout(AController* Exiting) override;
    virtual void Tick(float DeltaSeconds) override;
    void Command(AApogeePilot* Pilot,int32 What,int32 Argument);
    void Enter(int32 Destination,bool Duel,bool Pursuit=false);
    void UpdateSeats(bool Restart=false);
    void Broadcast();
    apo::Match Sim;
    apo::Roster Roster;
    FApogeeScene Scene;
    TArray<TWeakObjectPtr<AApogeePilot>> Members;
    double Debt=0;
    float SendTime=0;
    int32 NextId=1;
    int32 Director=0;
    int32 Crew[4]={};
};

struct FApogeeButton {
    FVector2D TopLeft;
    FVector2D Size;
    int32 Action;
};

UCLASS()
class APOGEE_API AApogeePilot : public APlayerController
{
    GENERATED_BODY()
public:
    AApogeePilot();
    virtual void BeginPlay() override;
    virtual void PlayerTick(float DeltaSeconds) override;

    UFUNCTION(Server,Unreliable)
    void ServerSteer(int32 Keys,float Turn,float Lift,float Gas);
    UFUNCTION(Server,Reliable)
    void ServerAction(int32 Code,int32 Argument);
    UFUNCTION(Client,Unreliable)
    void ClientSnapshot(const TArray<uint8>& Data);
    void Present(const apo::Match& State,int32 NewSeat,int32 Place,int32 Total,int32 HumanCount,bool CanTravel);
    void Handle(int32 Code);
    void Menu(int32 Page);
    void SyncModels();
    void Cameras(float Dt);
    void Effects(float Dt);
    void Controls(float Dt);
    void ApplyGraphics();
    void UpdateFrameLimit();
    const TCHAR* GraphicsName() const;
    int32 Graphics=1, LimitApplied=-1;
    bool bStream=false,bOffscreen=false;
    float Threat=0,CheckIn=0,CueIn=0;
    void Review(float Dt);
    int32 ReviewStep=0;
    float ReviewTime=0;
    void Tone(FName Sound,float Gain=1.f,float Pitch=1.f);
    void Loop(UAudioComponent*& Output,FName Sound,float Gain);
    void SaveProfile();
    void Notice(FString Message,float Seconds=2.4f);
    FString Callsign(int32 Id) const;
    FString SectorName(int32 Id) const;
    FString PortName(int32 Id) const;
    int32 Follow() const;
    int32 PlayerNumber=0, Seat=-1, Waiting=0, Watching=0, Position=0, Active=0, View=0;
    int32 PageId=1, Selection=3, Paint=0, Handling=0, Waypoint=-1, TotalXP=0;
    int32 LastScore=0, LastScene=-1;
    // Local recap kept across automatic restarts. Never store another seat's stats.
    int32 ResultWorld=-1, ResultPoints=0, ResultBots=0;
    bool bWonRound=false,bDraw=false;
    bool bGarageView=false,bDirector=false,bReady=false,bCockpit=false,bSilent=false,bClean=false,bSnap=true,bMap=false;
    float SendIn=0,LookYaw=0,LookPitch=0,ViewYaw=0,ViewPitch=0,MessageFor=0,Transition=0;
    float ActionTime=0,TrailTime=0,ElapsedSinceFrame=0;
    apo::Match Frame;
    apo::Input LastInput;
    FApogeeScene LocalScene;
    TArray<FApogeeButton> Buttons;
    FString Message;
    FString HostAddress;
    FVector ViewOrigin=FVector::ZeroVector;
    TWeakObjectPtr<ACameraActor> Camera;
    TWeakObjectPtr<AApogeeFX> Sparks;
    TWeakObjectPtr<UPointLightComponent> Fill;
    TWeakObjectPtr<AApogeeCraft> Models[4],Parked[4],Courier;
    int32 Appearance[4]={-1,-1,-1,-1};
    apo::Body Render[4];
    int32 SeenShot[4]={},SeenDeath[4]={};
    float PreviousHit[4]={};
    UPROPERTY(Transient)
    TMap<FName,TObjectPtr<USoundBase>> AudioBank;
    UPROPERTY(Transient)
    UAudioComponent* ScoreSound=nullptr;
    UPROPERTY(Transient)
    UAudioComponent* EngineSound=nullptr;
    UPROPERTY(Transient)
    UAudioComponent* Ambience=nullptr;
};

UCLASS()
class APOGEE_API AApogeeHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
