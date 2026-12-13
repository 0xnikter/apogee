#include "ApogeeGame.h"
#include "ApogeeOrbit.h"
#include "ApogeeWorld.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Serialization/MemoryReader.h"
#include "Serialization/MemoryWriter.h"

namespace {
FVector Cm(apo::V V) {return FVector(V.x*100,V.y*100,V.z*100);}
apo::V Metres(FVector V) {return {float(V.X*.01),float(V.Y*.01),float(V.Z*.01)};}
void Point(FArchive& Ar,apo::V& V){ Ar<<V.x<<V.y<<V.z; }
void Pack(FArchive& Ar,apo::Match& M){
    Ar<<M.world<<M.round<<M.winner<<M.elapsed<<M.remain<<M.intermission<<M.battle<<M.countdown;
    for(auto& S:M.ships){
        Ar<<S.live;
        if(!S.live) continue;
        Point(Ar,S.p);Point(Ar,S.v);Point(Ar,S.park);Point(Ar,S.ray);
        Ar<<S.yaw<<S.pitch<<S.bank<<S.parkYaw<<S.hp<<S.power<<S.shield<<S.dead<<S.lastHit<<S.flash
          <<S.guide<<S.model<<S.tint<<S.tune<<S.stage<<S.xp<<S.score<<S.shots<<S.crashes<<S.bot<<S.fast<<S.foot;
    }
    // Append the optional mission state after the original ship records.
    if(!Ar.IsLoading()||!Ar.AtEnd()){
        auto& C=M.chase;Ar<<C.active;
        if(C.active)Ar<<C.along<<C.leg<<C.link<<C.scan<<C.outcome;
    }
}
}
void FApogeeScene::Enter(UWorld* World,int32 Destination){
    if(Planet.IsValid()) Planet->Destroy();
    if(SpaceView.IsValid()) SpaceView->Destroy();
    Planet.Reset();SpaceView.Reset();Sector=Destination;
    if(apo::surface(Sector)){
        Planet=World->SpawnActor<AApogeeWorld>();
        Planet->Build(Sector);
    }else{
        SpaceView=World->SpawnActor<AApogeeOrbit>();
        SpaceView->Build(Sector);
    }
}
void FApogeeScene::Stream(apo::V P,float Time,float Heading){
    if(Planet.IsValid()) Planet->Stream(Cm(P),Time,Heading);
    if(SpaceView.IsValid()) SpaceView->Stream(Cm(P),Time);
}
apo::V FApogeeScene::port(int I) const {
    if(Planet.IsValid()) return Metres(Planet->Port(I));
    if(SpaceView.IsValid()) return Metres(SpaceView->Port(I));
    return {};
}
float FApogeeScene::floor(apo::V P) const {
    return Planet.IsValid()?Planet->GroundAt(Cm(P))*.01f:0;
}
bool FApogeeScene::blocked(apo::V P,float R) const {
    if(Planet.IsValid())return Planet->Obstructed(Cm(P),100*R);
    return SpaceView.IsValid()&&SpaceView->Obstructed(Cm(P),100*R);
}
AApogeeMode::AApogeeMode(){
    PrimaryActorTick.bCanEverTick=true;
    PlayerControllerClass=AApogeePilot::StaticClass();
    HUDClass=AApogeeHUD::StaticClass();
    DefaultPawnClass=nullptr;
    SpectatorClass=nullptr;
    bStartPlayersAsSpectators=true;
}
void AApogeeMode::BeginPlay(){
    Super::BeginPlay();
    // In a packaged game the normal map-override URL is not consumed.
    // The local stream host explicitly starts a listen server in the current world.
    if(GetNetMode()==NM_Standalone && FParse::Param(FCommandLine::Get(),TEXT("ApogeeHost"))){
        int32 Port=7798;
        FParse::Value(FCommandLine::Get(),TEXT("-port="),Port);
        FURL Address=GetWorld()->URL;
        Address.Port=FMath::Clamp(Port,1024,65535);
        if(!GetWorld()->Listen(Address)){
            UE_LOG(LogTemp,Error,TEXT("Could not start Apogee session on port %d"),Address.Port);
        }
    }
    const bool OrbitProbe = FParse::Param(FCommandLine::Get(),TEXT("ApogeeProbe")) ||
        FParse::Param(FCommandLine::Get(),TEXT("ApogeeTour"));
    int32 Sector=UGameplayStatics::GetIntOption(OptionsString,TEXT("Sector"),OrbitProbe?apo::Orbit:apo::City);
    bool Battle=UGameplayStatics::GetIntOption(OptionsString,TEXT("Battle"),0)!=0;
    FParse::Value(FCommandLine::Get(),TEXT("Sector="),Sector);
    if(FParse::Param(FCommandLine::Get(),TEXT("NightChase")))Enter(apo::City,false,true);
    else Enter(FMath::Clamp(Sector,0,6), Battle||FParse::Param(FCommandLine::Get(),TEXT("Duel")));
}
void AApogeeMode::PostLogin(APlayerController* NewPlayer){
    Super::PostLogin(NewPlayer);
    if(auto* Pilot=Cast<AApogeePilot>(NewPlayer)){
        Pilot->PlayerNumber=NextId++;
        if(!Director) Director=Pilot->PlayerNumber;
        Members.Add(Pilot);Roster.join(Pilot->PlayerNumber);
        if(Scene.Sector>=0)UpdateSeats();
    }
}
void AApogeeMode::Logout(AController* Exiting){
    if(auto* Pilot=Cast<AApogeePilot>(Exiting)){
        Roster.leave(Pilot->PlayerNumber);
        Members.RemoveAll([Pilot](auto& P){return !P.IsValid()||P.Get()==Pilot;});
        if(Director==Pilot->PlayerNumber)Director=Members.Num()?Members[0]->PlayerNumber:0;
        if(Scene.Sector>=0)UpdateSeats();
    }
    Super::Logout(Exiting);
}
void AApogeeMode::Enter(int32 Destination,bool Duel,bool Pursuit){
    if(Destination<0||Destination>6)return;
    if(Scene.Sector!=Destination)Scene.Enter(GetWorld(),Destination);
    Sim.chase={};Sim.chase.active=Pursuit&&Destination==apo::City&&!Duel;
    Sim.world=Destination;Sim.elapsed=0;Sim.intermission=0;Sim.remain=180;Sim.winner=-1;
    Sim.battle=Duel&&Destination!=apo::Launch&&Destination!=apo::Station;
    Sim.countdown=false;Sim.round++;Debt=0;
    UpdateSeats(true);
}
void AApogeeMode::UpdateSeats(bool Restart){
    for(int i=0;i<4;i++){
        int id=Roster.seats[i];
        if(!Restart&&Crew[i]==id) continue;
        auto& S=Sim.ships[i];
        if(Crew[i]!=id||!id)S={};
        Crew[i]=id;
        S.live=id>0||Sim.battle;S.bot=!id&&Sim.battle;
        if(S.bot){S.model=apo::fleet(Sim.world)?(i==1?5:i==2?4:i==3?6:3):(i+1)%3;S.tint=i+2;}
        S.model=apo::frameFor(Sim.world,S.model);
        Sim.keys[i]={};Sim.spawn(i,Scene,true);
    }
    SendTime=0;
}
void AApogeeMode::Command(AApogeePilot* P,int32 What,int32 Argument){
    const int Id=P->PlayerNumber;
    if(!Id||Scene.Sector<0)return;
    if(What==apo::LeaveSeat||What==apo::RequestSeat){
        if(What==apo::LeaveSeat)Roster.leave(Id);else Roster.join(Id);
        UpdateSeats();return;
    }
    const int i=Roster.seat(Id);
    if(i<0)return;
    auto& S=Sim.ships[i];
    if(What==apo::Guide&&Argument>=-1&&Argument<=8&&Sim.world!=apo::Station&&Sim.world!=apo::Launch&&!S.foot&&S.dead<=0){
        S.guide=Argument;
    }
    if(What==apo::Fit&&Argument>=0&&Argument<196){
        S.model=apo::frameFor(Sim.world,Argument%7); S.tint=(Argument/7)%7; S.tune=Argument/49;
    }
    if(What==apo::Pursue&&Id==Director){Enter(apo::City,false,true);return;}
    if(What==apo::Interact&&Sim.chase.active){
        if(Id==Director){
            Sim.chase.active=false;
            for(auto& Ship:Sim.ships){Ship.guide=-1;Ship.thrust=0;}
        }
        return;
    }
    if(What==apo::Interact||What==apo::Ping){
        if(What==apo::Ping&&Sim.world==apo::Orbit&&Id==Director&&!Sim.battle&&S.v.len()<40){
            if((S.p-Scene.port(0)).len()<52){S.xp+=100;Enter(apo::Station,false);return;}
            if((S.p-Scene.port(4)).len()<52){S.xp+=150;Enter(apo::Mars,false);return;}
        }
        if(What==apo::Interact)Sim.interact(i,Scene);
    }
    if(What==apo::Reset&&!Sim.battle)Sim.spawn(i,Scene);
    if(Id!=Director) return;
    if(What==apo::Travel)Enter(Argument,false);
    if(What==apo::ToggleBattle)Enter(Argument,true);
    if(What==apo::Start&&Sim.world==apo::Launch)Sim.countdown=true;
    if(What==apo::Skip&&Sim.world==apo::Launch)Enter(apo::Orbit,false);
}
void AApogeeMode::Tick(float DeltaSeconds){
    Super::Tick(DeltaSeconds);
    if(Scene.Sector<0||Members.IsEmpty())return;
    Debt+=FMath::Min(.1f,DeltaSeconds);
    while(Debt>=apo::tick){
        const bool Finishing=Sim.intermission>0;
        Sim.step(Scene);Debt-=apo::tick;
        if(Finishing&&!Sim.intermission){Roster.rotate();Enter(Sim.world,true);break;}
        if(Sim.world==apo::Launch&&Sim.elapsed>38){Enter(apo::Orbit,false);break;}
    }
    SendTime-=DeltaSeconds;
    Broadcast();
    if(SendTime<=0) SendTime=1.f/24;
}
void AApogeeMode::Broadcast(){
    for(const auto& P:Members){
        if(!P.IsValid())continue;
        int32 Index=Roster.seat(P->PlayerNumber),Slot=Roster.position(P->PlayerNumber);
        int32 N=Roster.count(),Size=Roster.waiting;bool Can=P->PlayerNumber==Director;
        int32 Observers=FMath::Max(0,Members.Num()-N-Size);
        if(P->IsLocalController()){
            P->Watching=Observers;
            P->LocalScene=Scene;
            P->Present(Sim,Index,Slot,Size,N,Can);continue;
        }
        if(SendTime>0) continue;
        TArray<uint8> Data;FMemoryWriter Ar(Data);
        Ar<<Index<<Slot<<Size<<N<<Can<<Observers;Pack(Ar,Sim);
        P->ClientSnapshot(Data);
    }
}
void AApogeePilot::ClientSnapshot_Implementation(const TArray<uint8>& Data){
    FMemoryReader Ar(Data);
    int32 Index=0,Slot=0,Size=0,N=0;bool Can=false;
    Ar<<Index<<Slot<<Size<<N<<Can<<Watching;
    apo::Match Net;Pack(Ar,Net);
    if(!Ar.IsError()&&Net.world>=0&&Net.world<=6)Present(Net,Index,Slot,Size,N,Can);
}
void AApogeePilot::ServerSteer_Implementation(int32 Keys,float Turn,float Lift,float Gas){
    auto* GM=GetWorld()->GetAuthGameMode<AApogeeMode>();
    if(!GM)return;
    const int I=GM->Roster.seat(PlayerNumber);
    if(I<0||!FMath::IsFinite(Turn)||!FMath::IsFinite(Lift)||!FMath::IsFinite(Gas))return;
    GM->Sim.keys[I]={Keys&1023,FMath::Clamp(Turn,-1.f,1.f),FMath::Clamp(Lift,-1.f,1.f),FMath::Clamp(Gas,-1.f,1.f)};
}
void AApogeePilot::ServerAction_Implementation(int32 Code,int32 Argument){
    if(auto* GM=GetWorld()->GetAuthGameMode<AApogeeMode>())GM->Command(this,Code,Argument);
}
