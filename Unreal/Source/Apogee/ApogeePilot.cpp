#include "ApogeeGame.h"
#include "ApogeeCraft.h"
#include "ApogeeWorld.h"
#include "ApogeeMaterials.h"
#include "Camera/CameraActor.h"
#include "Components/PointLightComponent.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/ConfigCacheIni.h"
#include "Sound/SoundBase.h"
#include "InputCoreTypes.h"
#include "TimerManager.h"
#include "Engine/Engine.h"
#include "GameFramework/GameUserSettings.h"
#include "Misc/App.h"
#include "HAL/PlatformProcess.h"

namespace {
FVector UnrealPos(apo::V V){return FVector(V.x*100,V.y*100,V.z*100);}
float Analog(float Axis){return FMath::Abs(Axis)<.14f?0.f:Axis;}
const FLinearColor HullPaint[7]={
    {.82f,.86f,.91f},{.93f,.17f,.035f},{.015f,.37f,.65f},{.11f,.125f,.15f},
    {.66f,.32f,.09f},{.06f,.56f,.44f},{.53f,.12f,.37f}};
}
AApogeePilot::AApogeePilot(){
    bAutoManageActiveCameraTarget=false;
    bShowMouseCursor=true;
}
void AApogeePilot::BeginPlay(){
    Super::BeginPlay();
    if(!IsLocalController())return;
    GConfig->GetInt(TEXT("Apogee"),TEXT("XP"),TotalXP,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("Apogee"),TEXT("Paint"),Paint,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("Apogee"),TEXT("Ship"),Selection,GGameUserSettingsIni);
    GConfig->GetInt(TEXT("Apogee"),TEXT("Tune"),Handling,GGameUserSettingsIni);
    int32 Specified=Selection;
    if(FParse::Value(FCommandLine::Get(),TEXT("Airframe="),Specified))Selection=Specified;
    Paint=FMath::Clamp(Paint,0,6);Selection=FMath::Clamp(Selection,0,6);Handling=FMath::Clamp(Handling,0,3);
    bStream=FParse::Param(FCommandLine::Get(),TEXT("ApogeeHost")) ||
        FCString::Stristr(FCommandLine::Get(),TEXT("-PixelStreamingConnectionURL="))!=nullptr;
    bOffscreen=FParse::Param(FCommandLine::Get(),TEXT("RenderOffscreen"));
    GConfig->GetInt(TEXT("Apogee"),TEXT("Graphics"),Graphics,GGameUserSettingsIni);
    Graphics=FMath::Clamp(Graphics,0,2);
    ApplyGraphics();
    Camera=GetWorld()->SpawnActor<ACameraActor>();
    Fill=NewObject<UPointLightComponent>(Camera.Get());
    Fill->SetMobility(EComponentMobility::Movable);
    Fill->SetIntensityUnits(ELightUnits::Candelas);
    Fill->SetIntensity(340.f);
    Fill->SetLightColor(FLinearColor(.74f,.85f,1.f));
    Fill->SetAttenuationRadius(2050.f);
    Fill->SetCastShadows(false);
    Fill->RegisterComponent();
    auto* C=Camera->GetCameraComponent();
    C->bConstrainAspectRatio=false;
    auto& PP=C->PostProcessSettings;
    PP.bOverride_AutoExposureMethod=true;PP.AutoExposureMethod=AEM_Manual;
    PP.bOverride_AutoExposureApplyPhysicalCameraExposure=true;PP.AutoExposureApplyPhysicalCameraExposure=false;
    PP.bOverride_AutoExposureBias=true;PP.AutoExposureBias=0;
    PP.bOverride_BloomIntensity=true;PP.BloomIntensity=.37f;
    PP.bOverride_VignetteIntensity=true;PP.VignetteIntensity=.35f;
    PP.bOverride_MotionBlurAmount=true;PP.MotionBlurAmount=0;
    PP.bOverride_ColorSaturation=true;PP.ColorSaturation=FVector4(1,1,1,.94);
    PP.bOverride_ColorContrast=true;PP.ColorContrast=FVector4(1,1,1,1.04);
    SetViewTarget(Camera.Get());
    for(const TCHAR* Name:{TEXT("Starfire"),TEXT("Thruster"),TEXT("Cabin"),TEXT("Descent"),TEXT("Hull"),TEXT("Breakup"),TEXT("Beacon"),TEXT("Pulse"),TEXT("Fold"),TEXT("Switch")}){
        USoundBase* Wave=LoadObject<USoundBase>(nullptr,*FString::Printf(TEXT("/Game/Apogee/%s.%s"),Name,Name));
        if(Wave)AudioBank.Add(FName(Name),Wave);
    }
    Loop(ScoreSound,TEXT("Starfire"),.36f);
    Loop(EngineSound,TEXT("Thruster"),.01f);
    Loop(Ambience,TEXT("Cabin"),.08f);
    const bool Direct=GetNetMode()!=NM_Standalone||FParse::Param(FCommandLine::Get(),TEXT("Fly"))||FParse::Param(FCommandLine::Get(),TEXT("Duel"));
    Menu(Direct?0:1);
    bClean=FParse::Param(FCommandLine::Get(),TEXT("Clean"));
    bCockpit=FParse::Param(FCommandLine::Get(),TEXT("Cockpit"));
    bReady=true;
    int32 JoinPort=0;
    static bool Attempted=false;
    if(!Attempted&&GetNetMode()==NM_Standalone&&FParse::Value(FCommandLine::Get(),TEXT("-ApogeeJoinPort="),JoinPort)
        &&JoinPort>1023&&JoinPort<65536){
        Attempted=true;
        FTimerHandle Pending;
        GetWorldTimerManager().SetTimer(Pending,FTimerDelegate::CreateWeakLambda(this,[this,JoinPort](){
            ClientTravel(FString::Printf(TEXT("127.0.0.1:%d"),JoinPort),TRAVEL_Absolute);
        }),.6f,false);
    }
}
const TCHAR* AApogeePilot::GraphicsName() const {
    return Graphics==0?TEXT("Eco"):Graphics==1?TEXT("Balanced"):TEXT("Cinema");
}
void AApogeePilot::UpdateFrameLimit(){
    if(!GEngine||GIsEditor||FApp::IsBenchmarking())return;
    // Keep offscreen streaming interactive and avoid slowing a listen server
    // below the snapshot rate when its owner switches apps.
    const bool Background=!bStream&&!bOffscreen&&!FApp::HasFocus();
    const int32 Target=Background&&GetNetMode()==NM_Standalone?15:
        (PageId!=0||Background||Graphics==0||bStream)?30:60;
    if(LimitApplied!=Target){GEngine->SetMaxFPS(float(Target));LimitApplied=Target;}
}
void AApogeePilot::ApplyGraphics(){
    if(!GEngine||GIsEditor||FApp::IsBenchmarking())return;
    if(UGameUserSettings* Settings=GEngine->GetGameUserSettings()){
        const bool Eco=Graphics==0;
        Settings->SetResolutionScaleValueEx(Eco?67.f:Graphics==1?83.f:100.f);
        Settings->SetShadowQuality(Eco?1:2);
        Settings->SetGlobalIlluminationQuality(Eco?1:2);
        Settings->SetReflectionQuality(Eco?1:2);
        Settings->SetPostProcessingQuality(Eco?1:3);
        Settings->SetVisualEffectQuality(Eco?1:2);
        Settings->SetFrameRateLimit(Eco||bStream?30:60);
        Settings->ApplyNonResolutionSettings();
        LimitApplied=-1;
        UpdateFrameLimit();
    }
}
void AApogeePilot::SaveProfile(){
    GConfig->SetInt(TEXT("Apogee"),TEXT("Graphics"),Graphics,GGameUserSettingsIni);
    GConfig->SetInt(TEXT("Apogee"),TEXT("XP"),TotalXP,GGameUserSettingsIni);
    GConfig->SetInt(TEXT("Apogee"),TEXT("Paint"),Paint,GGameUserSettingsIni);
    GConfig->SetInt(TEXT("Apogee"),TEXT("Ship"),Selection,GGameUserSettingsIni);
    GConfig->SetInt(TEXT("Apogee"),TEXT("Tune"),Handling,GGameUserSettingsIni);
    GConfig->Flush(false,GGameUserSettingsIni);
}
void AApogeePilot::Loop(UAudioComponent*& Output,FName Sound,float Gain){
    if(auto* S=AudioBank.Find(Sound)){
        Output=UGameplayStatics::SpawnSound2D(this,S->Get(),Gain,1,0,nullptr,false,false);
    }
}
void AApogeePilot::Tone(FName Sound,float Gain,float Pitch){
    if(!bSilent)if(auto* S=AudioBank.Find(Sound))UGameplayStatics::PlaySound2D(this,S->Get(),Gain,Pitch);
}
void AApogeePilot::Notice(FString Text,float Seconds){Message=MoveTemp(Text);MessageFor=Seconds;}
int32 AApogeePilot::Follow() const {
    if(Seat>=0)return Seat;
    for(int n=0;n<4;++n)if(Frame.ships[(View+n)%4].live)return (View+n)%4;
    return 0;
}
FString AApogeePilot::Callsign(int32 Id) const {
    static const TCHAR* Bots[]={TEXT("HUSH"),TEXT("SABLE"),TEXT("VEGA"),TEXT("WRAITH")};
    return Frame.ships[Id].bot?FString(Bots[Id]):FString::Printf(TEXT("NOVA %02d"),Id+1);
}
FString AApogeePilot::SectorName(int32 Id) const{
    static const TCHAR* Names[]={TEXT("Caldera"),TEXT("Meridian"),TEXT("Pelagos"),TEXT("Earth orbit"),TEXT("Cape Canaveral"),TEXT("ISS interior"),TEXT("Mars")};
    return Names[FMath::Clamp(Id,0,6)];
}
FString AApogeePilot::PortName(int32 Id) const {
    static const TCHAR* OrbitNames[]={TEXT("ISS docking port"),TEXT("Roadster"),TEXT("Starlink train"),TEXT("Helix Citadel"),TEXT("Mars gateway")};
    static const TCHAR* IssNames[]={TEXT("Destiny"),TEXT("Quest"),TEXT("Kibo"),TEXT("Cupola"),TEXT("Zvezda")};
    Id=FMath::Clamp(Id,0,4);
    if(apo::surface(Frame.world))return AApogeeWorld::PortName(Frame.world,Id);
    return Frame.world==apo::Station?IssNames[Id]:OrbitNames[Id];
}
void AApogeePilot::Present(const apo::Match& State,int32 NewSeat,int32 Place,int32 Total,int32 HumanCount,bool CanTravel){
    if(!bReady)return;
    if(Seat!=NewSeat||LastScene!=State.world||Position!=Place||Waiting!=Total||Active!=HumanCount)
        UE_LOG(LogTemp,Display,TEXT("APOGEE sector=%d seat=%d active=%d queue=%d position=%d"),State.world,NewSeat,HumanCount,Total,Place);
    const bool Change=LastScene!=State.world||Frame.round!=State.round;
    if(LocalScene.Sector!=State.world)LocalScene.Enter(GetWorld(),State.world);
    if(State.world==apo::City&&LocalScene.Planet.IsValid()&&Frame.chase.active!=State.chase.active)
        LocalScene.Planet->NightLighting(State.chase.active);
    if(Change||Seat!=NewSeat){
        if(LastScene>=0){
            Transition=.86f;
            Tone(TEXT("Fold"),.52f);
            if(Seat<0&&NewSeat>=0)Notice(TEXT("Your seat is ready    /    You have control"));
        }
        bSnap=true;bGarageView=false;Waypoint=-1;LookYaw=LookPitch=0;
        if(State.world==apo::Station)bCockpit=true;
        if(LastScene==apo::Station&&State.world!=apo::Station)bCockpit=false;
        if(NewSeat>=0)ServerAction(apo::Fit,Selection+7*Paint+49*Handling);
    }
    if(!Change&&Seat==NewSeat&&Seat>=0){
        const int Reward=State.ships[Seat].xp-Frame.ships[Seat].xp;
        if(Reward>0){TotalXP+=Reward;SaveProfile();Tone(TEXT("Beacon"),.6f);Waypoint=-1;
            if(State.battle)Notice(FString::Printf(TEXT("Interception     +%d XP"),Reward));
            else if(Reward>=300)Notice(TEXT("Rescue complete     +300 XP"),4.f);
            else Notice(FString::Printf(TEXT("Signal secured     +%d XP"),Reward));}
    }
    if(NewSeat>=0 && NewSeat<4 && Seat==NewSeat && !Change && State.battle &&
       State.intermission>0 && Frame.intermission<=0){
        ResultWorld=State.world;
        ResultPoints=State.ships[NewSeat].score;
        ResultBots=0;
        for(const auto& Pilot:State.ships)if(Pilot.live&&Pilot.bot)++ResultBots;
        bWonRound=State.winner==NewSeat;
        bDraw=State.winner<0;
    }
    LastScene=State.world;Frame=State;Seat=NewSeat;Position=Place;Active=HumanCount;Waiting=Total;bDirector=CanTravel;
    ElapsedSinceFrame=0;
}
void AApogeePilot::Menu(int32 Page){
    PageId=Page;Buttons.Reset();if(Page!=7)bMap=false;
    bShowMouseCursor=Page!=0;
    if(Page){FInputModeGameAndUI Mode;Mode.SetHideCursorDuringCapture(false);SetInputMode(Mode);}
    else {FInputModeGameOnly Mode;Mode.SetConsumeCaptureMouseDown(true);SetInputMode(Mode);}
}
void AApogeePilot::Handle(int32 Code){
    Tone(TEXT("Switch"),.35f);
    if(Code==128){
        if(!bDirector){Notice(TEXT("Only the host can start the chase"));return;}
        ServerAction(apo::Pursue,0);Menu(0);bMap=false;bCockpit=false;
    }else if(Code>=100&&Code<=106){
        if(!bDirector){Notice(TEXT("Only the host can move the group"));return;}
        ServerAction(apo::Travel,Code-100);Menu(0);bMap=false;bCockpit=Code==105;
    }else if(Code>=120&&Code<=126){
        if(!bDirector){Notice(TEXT("Only the host can start the match"));return;}
        ServerAction(apo::ToggleBattle,Code-120);Menu(0);bMap=false;bCockpit=false;
    }else if(Code>=140&&Code<=144){
        Waypoint=Code-140;Menu(0);bMap=false;
        if(Seat>=0)ServerAction(apo::Guide,Waypoint);
    }else if(Code>=150&&Code<=153){
        if(Seat<0){View=Code-150;bSnap=true;}
        else ServerAction(apo::Guide,5+Code-150);
        Menu(0);bMap=false;
    }else if(Code==1){Menu(0);}
    else if(Code==2){Menu(2);}
    else if(Code==3){Menu(3);}
    else if(Code==4){Menu(4);}
    else if(Code==5){Menu(1);}
    else if(Code==6){bSilent=!bSilent;}
    else if(Code==7){UGameplayStatics::OpenLevel(this,TEXT("/Engine/Maps/Entry"),true,TEXT("listen?Sector=1?Battle=1"));}
    else if(Code==8){ServerAction(Seat>=0||Position?apo::LeaveSeat:apo::RequestSeat,0);Menu(0);}
    else if(Code==9){UGameplayStatics::OpenLevel(this,TEXT("/Engine/Maps/Entry"),true);}
    else if((Code>=10&&Code<=14)||(Code>=40&&Code<=43)){
        if(Code>=40)Selection=Code-37;
        if(Code<=12)Selection=Code-10;
        if(Code==13)Paint=(Paint+1)%7;
        if(Code==14)Handling=(Handling+1)%4;
        ServerAction(apo::Fit,Selection+7*Paint+49*Handling);SaveProfile();
    }else if(Code==20){Menu(0);ServerAction(apo::Start,0);}
    else if(Code==21){Menu(0);ServerAction(apo::Skip,0);}
    else if(Code==22){Menu(0);ServerAction(apo::Reset,0);}
    else if(Code==23){View=(Follow()+1)%4;bSnap=true;}
    else if(Code==24){bCockpit=!bCockpit;bSnap=true;LookPitch=LookYaw=0;}
    else if(Code==25){
        bMap=!bMap;
        if(!bMap&&PageId==7)Menu(0);
        else if(bMap)Menu(7);
    }
    else if(Code==26){Menu(5);}
    else if(Code==27){UKismetSystemLibrary::QuitGame(this,this,EQuitPreference::Quit,false);}
    else if(Code==28){
        Graphics=(Graphics+2)%3;
        ApplyGraphics();SaveProfile();
        Notice(FString(TEXT("Graphics    /    "))+GraphicsName(),1.7f);
    }
    else if(Code==32&&!bStream)Menu(8);
    else if(Code==33&&!bStream&&PageId==8){
        // No player input, session data, local host addresses or LAN links.
        FString Draft=TEXT("Join me for a round of APOGEE in your browser. Four seats. First to 10 wins.");
        if(ResultWorld>=0){
            Draft=FString::Printf(TEXT("I %s in APOGEE on Mac. %s. Score %d. Bots %d. Who is up for a round in the web arena?"),
                bDraw?TEXT("tied"):bWonRound?TEXT("won"):TEXT("finished a round"),*SectorName(ResultWorld),ResultPoints,ResultBots);
        }
        Draft.ReplaceInline(TEXT(" "),TEXT("%20"));
        const FString URL=FString(TEXT("https://x.com/intent/tweet?text="))+Draft+
            TEXT("&url=https%3A%2F%2Fapogee-sim.vercel.app%2F%3Flive%3D1");
        FString Error;
        FPlatformProcess::LaunchURL(*URL,nullptr,&Error);
        if(!Error.IsEmpty())Notice(TEXT("Could not open X in your browser"));
    }
    else if(Code==30){HostAddress.Reset();Menu(6);}
    else if(Code==31){
        TArray<FString> Parts;HostAddress.ParseIntoArray(Parts,TEXT("."),false);
        bool Good=Parts.Num()==4;
        for(const auto& Part:Parts)Good&=Part.IsNumeric()&&Part.Len()<=3&&FCString::Atoi(*Part)<=255;
        if(!Good){Notice(TEXT("Enter the four numbers in the host IP"));return;}
        Menu(0);ClientTravel(HostAddress,TRAVEL_Absolute);
    }
}
void AApogeePilot::Controls(float Dt){
    auto Press=[this](FKey K){return WasInputKeyJustPressed(K);};
    auto Down=[this](FKey K){return IsInputKeyDown(K);};
    apo::Input Input;
    if(Press(EKeys::Tab)||Press(EKeys::Escape)||Press(EKeys::Gamepad_Special_Right))Menu(PageId?0:2);
    if(Press(EKeys::M))Handle(25);
    if(Press(EKeys::H))bClean=!bClean;
    if(Press(EKeys::P))Handle(28);
    if(Press(EKeys::T)&&!bStream)Menu(PageId==8?0:8);
    if(Press(EKeys::V))Handle(6);
    if(Press(EKeys::C)||Press(EKeys::Gamepad_FaceButton_Right))Handle(24);
    if(Press(EKeys::L)){LookYaw=0;LookPitch=0;}
    if(PageId){
        if(PageId==6){
            const FKey Numbers[]={EKeys::Zero,EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five,EKeys::Six,EKeys::Seven,EKeys::Eight,EKeys::Nine};
            for(int j=0;j<10;j++)if(Press(Numbers[j])&&HostAddress.Len()<15)HostAddress+=FString::FromInt(j);
            if(Press(EKeys::Period)&&HostAddress.Len()<15)HostAddress+=TEXT(".");
            if(Press(EKeys::BackSpace)&&HostAddress.Len())HostAddress.LeftChopInline(1);
        }
        if(Press(EKeys::Enter)||Press(EKeys::Gamepad_FaceButton_Bottom))Handle(PageId==6?31:PageId==1&&bDirector?121:1);
        else if(Press(EKeys::LeftMouseButton)){
            float X=0,Y=0;
            if(GetMousePosition(X,Y)){
                int Hit=0;
                for(auto& Btn:Buttons){
                    auto D=FVector2D(X,Y)-Btn.TopLeft;
                    if(D.X>=0&&D.X<=Btn.Size.X&&D.Y>=0&&D.Y<=Btn.Size.Y)Hit=Btn.Action;
                }
                if(Hit)Handle(Hit);
            }
        }
    }else{
        float DX=0,DY=0;GetInputMouseDelta(DX,DY);
        LookYaw=apo::delta(LookYaw+DX*.135f+Analog(GetInputAnalogKeyState(EKeys::Gamepad_RightX))*Dt*128);
        const float Up=LookPitch+DY*.11f+Analog(GetInputAnalogKeyState(EKeys::Gamepad_RightY))*Dt*90;
        LookPitch=FMath::Clamp(Up,-72.f,75.f);
        if(Press(EKeys::N)&&Frame.world==apo::Dust&&!Frame.battle){
            bGarageView=!bGarageView;bCockpit=false;bSnap=true;
            LookYaw=bGarageView?133:0;LookPitch=bGarageView?-7:0;
        }
        if(bGarageView&&(Down(EKeys::W)||Down(EKeys::S)||Press(EKeys::L)||Press(EKeys::C))){
            bGarageView=false;bSnap=true;LookYaw=LookPitch=0;
        }
        if(Press(EKeys::B))Handle(3);
        if(Press(EKeys::J))Handle(4);
        if(Seat<0){
            if(Press(EKeys::Left)){View=(Follow()+3)%4;bSnap=true;}
            if(Press(EKeys::Right)||Press(EKeys::SpaceBar))Handle(23);
            if(Press(EKeys::F))Handle(8);
        }else if(Frame.world==apo::Launch){
            if(Press(EKeys::SpaceBar)||Press(EKeys::Enter))Handle(20);
            if(Press(EKeys::K))Handle(21);
        }else{
            if(Down(EKeys::W)) Input.bits|=apo::Forward;
            if(Down(EKeys::S)) Input.bits|=apo::Reverse;
            if(Down(EKeys::A)||Down(EKeys::Left))Input.bits|=apo::Left;
            if(Down(EKeys::D)||Down(EKeys::Right))Input.bits|=apo::Right;
            if(Down(EKeys::E)||Down(EKeys::Up))Input.bits|=apo::Rise;
            if(Down(EKeys::Q)||Down(EKeys::Down))Input.bits|=apo::Dive;
            if(Down(EKeys::LeftShift)||Down(EKeys::Gamepad_LeftShoulder))Input.bits|=apo::Boost;
            if(Down(EKeys::SpaceBar)||Down(EKeys::Gamepad_LeftTrigger))Input.bits|=Frame.ships[Seat].foot?apo::Jump:apo::Brake;
            if(Down(EKeys::LeftMouseButton)||Down(EKeys::Gamepad_RightTrigger))Input.bits|=apo::Shoot;
            Input.turn=Analog(GetInputAnalogKeyState(EKeys::Gamepad_LeftX));
            Input.gas=Analog(GetInputAnalogKeyState(EKeys::Gamepad_LeftY));
            if(Down(EKeys::Gamepad_RightShoulder))Input.lift=1;
            if(Down(EKeys::Gamepad_FaceButton_Left))Input.lift=-1;
            if(Press(EKeys::F)||Press(EKeys::Gamepad_FaceButton_Bottom))ServerAction(apo::Interact,0);
            if(Press(EKeys::R))Handle(22);
            if(Press(EKeys::G)){
                const auto& Body=Frame.ships[Seat];
                const int Mark=Waypoint>=0?Waypoint:Frame.target(Body);
                ServerAction(apo::Guide,Body.guide>=0?-1:Mark);
                if(Body.guide<0){LookYaw=LookPitch=0;}
            }
            if(Press(EKeys::X)&&Frame.world==apo::Orbit)ServerAction(apo::Ping,0);
        }
    }
    SendIn-=Dt;
    if(Seat>=0&&(SendIn<=0||Input.bits!=LastInput.bits)){
        LastInput=Input;ServerSteer(Input.bits,Input.turn,Input.lift,Input.gas);SendIn=1.f/45;
    }
}
void AApogeePilot::SyncModels(){
    if(Frame.chase.active){
        if(!Courier.IsValid()){
            auto* Lead=GetWorld()->SpawnActor<AApogeeCraft>();
            Lead->Configure(apo::City,1,FLinearColor(1.f,.32f,.016f));
            Lead->SetActorScale3D(FVector(1.32));
            Courier=Lead;
        }
        const float Progress=Frame.chase.along+(Frame.chase.outcome?0:ElapsedSinceFrame*53.f);
        const auto Point=apo::NightRun::at(Progress);
        const auto Delta=apo::NightRun::at(Progress+5)-Point;
        Courier->SetActorLocationAndRotation(UnrealPos(Point),FRotator(Delta.pitch(),Delta.yaw(),14*std::sin(Progress*.02f)));
        Courier->SetFlight(55.f,0.f,true,false,false);
    }else if(Courier.IsValid()){Courier->Destroy();Courier.Reset();}
    const int32 Target=Follow();
    for(int i=0;i<4;i++){
        const auto& S=Render[i];
        const bool Show=S.live&&(Frame.world!=apo::Launch||i==Target)&&S.dead<=0;
        const int32 Id=Frame.world*100+S.model*10+S.tint;
        if(Appearance[i]!=Id){
            if(Models[i].IsValid())Models[i]->Destroy();
            if(Parked[i].IsValid())Parked[i]->Destroy();
            Appearance[i]=Id;Models[i].Reset();Parked[i].Reset();
        }
        if(!Show){
            if(Models[i].IsValid())Models[i]->SetActorHiddenInGame(true);
            if(Parked[i].IsValid())Parked[i]->SetActorHiddenInGame(true);
            continue;
        }
        auto Spawn=[&](){
            auto* A=GetWorld()->SpawnActor<AApogeeCraft>();
            A->Configure(Frame.world,S.model,HullPaint[S.tint]);return A;
        };
        if(!Models[i].IsValid())Models[i]=Spawn();
        auto* A=Models[i].Get();A->SetActorHiddenInGame(false);
        FVector Location=UnrealPos(S.p);
        if(Frame.world==apo::Station)Location.Z-=140;
        const bool Preview=i==Target&&(Frame.world==apo::Orbit||Frame.world==apo::City)&&(PageId==1||PageId==3);
        const float Seconds=GetWorld()->GetTimeSeconds();
        const FRotator Pose=Preview?FRotator(2,-131+9*FMath::Cos(Seconds*.21f),-5+6*FMath::Sin(Seconds*.24f)):FRotator(S.pitch,S.yaw,S.bank);
        if(Preview)Location.Z+=12*FMath::Sin(Seconds*.48f);
        A->SetActorLocationAndRotation(Location,Pose);
        const bool Inside=i==Target&&(bCockpit||Frame.world==apo::Station)&&PageId!=1&&PageId!=3;
        A->SetFlight(S.v.len(),S.bank,S.fast,Inside,S.foot);
        if(S.foot&&Frame.world!=apo::Station){
            if(!Parked[i].IsValid()){
                Parked[i]=Spawn();Parked[i]->SetParked(true);
            }
            Parked[i]->SetActorHiddenInGame(false);
            Parked[i]->SetActorLocationAndRotation(UnrealPos(S.park),FRotator(0,S.parkYaw,0));
        }else if(Parked[i].IsValid())Parked[i]->SetActorHiddenInGame(true);
    }
}
void AApogeePilot::Cameras(float Dt){
    if(!Camera.IsValid())return;
    const int32 Target=Follow();const auto& S=Render[Target];
    const bool Rocket=Frame.world==apo::Launch, Bike=Frame.world==apo::Dust, ISS=Frame.world==apo::Station;
    const bool Hero=(PageId==1||PageId==3)&&!ISS&&!Rocket;
    const bool First=(bCockpit||ISS)&&!Hero&&!S.dead;
    const float T=GetWorld()->GetTimeSeconds();
    auto* C=Camera->GetCameraComponent();
    C->PostProcessSettings.AutoExposureBias=Rocket?-.3f:0;
    float Yaw=S.yaw+LookYaw,Pitch=LookPitch+S.pitch*(First?.76f:.27f);
    if(Frame.chase.active&&!Hero&&!S.dead){
        const auto Delta=apo::NightRun::at(Frame.chase.along)-S.p;
        Pitch=LookPitch+FMath::Clamp(Delta.pitch()*.81f,-28.f,26.f);
        if(!First)Yaw+=FMath::Clamp(apo::delta(Delta.yaw()-S.yaw),-17.f,17.f)*.54f;
    }
    if(Hero){Yaw=S.yaw+132+22*FMath::Sin(T*.16f);Pitch=-13+3*FMath::Cos(T*.13f);}
    if(Hero&&Frame.world==apo::Orbit){Yaw=10+3*FMath::Sin(T*.11f);Pitch=-6;}
    if(Hero&&Frame.world==apo::City){Yaw=1.5f+2.4f*FMath::Sin(T*.11f);Pitch=-8;}
    if(Rocket&&!First){Yaw=LookYaw+22+Frame.elapsed*.9f;Pitch=LookPitch+19-36*FMath::Clamp(Frame.elapsed/18,0.f,1.f);}
    const float K=bSnap?1:apo::lag(0,1,First?22:9,Dt);
    ViewYaw+=apo::delta(Yaw-ViewYaw)*K;
    ViewPitch+=(Pitch-ViewPitch)*K;
    FRotator Rotation(ViewPitch,ViewYaw,0);
    FVector Pos=UnrealPos(S.p);
    const bool Canal=Frame.world==apo::City&&!S.foot;
    float Fov=First?102:Hero?46:Canal?74:68;
    if(First&&Models[Target].IsValid()){
        if(!ISS)Pos=Models[Target]->GetActorTransform().TransformPosition(Models[Target]->Eye());
    }else if(Rocket){
        const double Scale=S.model==1?1.31:S.model==2?.72:1.;
        Pos+=FVector(0,0,3200*Scale)-Rotation.Vector()*float(11000*Scale+FMath::Min(5000.f,Frame.elapsed*240));
        Fov=66;
    }else{
        float Dist=Hero?(S.model==5?1850:2220):Bike?1150:S.foot?385:S.model==5?1660:1920;
        if(bGarageView&&Bike&&!S.dead&&!Hero){Fov=50;Dist=575;}
        if(S.dead>0)Dist+=580*(3.25f-S.dead);
        const FVector Origin=Pos+FVector(0,0,S.foot?153:Bike?130:95);
        FVector Offset=-Rotation.Vector()*Dist;
        if(Hero)Offset-=Rotation.RotateVector(FVector(0,Dist*.126f,0));
        else Offset.Z+=S.foot?50:Bike?95:Frame.chase.active?548:243;
        // Leave room for overhead traffic in the waterways, with the ship
        // in the lower third and a level horizon independent of its bank.
        if(!Hero)Rotation.Pitch-=S.foot?6:Frame.chase.active?7:Canal?2.25:6.5;
        Pos=Origin+Offset;
        if(apo::surface(Frame.world)){
            for(int j=1;j<=16;j++){
                const FVector Test=Origin+Offset*(j/16.);
                apo::V M={float(Test.X*.01),float(Test.Y*.01),float(Test.Z*.01)};
                if(LocalScene.blocked(M,.24f)){Pos=Origin+Offset*FMath::Max(.18,(j-1)/16.);break;}
            }
            Pos.Z=FMath::Max(Pos.Z,100.*LocalScene.floor({float(Pos.X*.01),float(Pos.Y*.01),0})+48.);
        }
    }
    if(bGarageView&&Bike&&!S.dead&&!Hero&&!First)
        Rotation=(UnrealPos(S.p)+FVector(0,0,57)-Pos).Rotation();
    if(!Hero&&!First)Fov+=FMath::Min(8.f,S.v.len()*.035f)+(S.fast?6:0);
    if(S.dead>0)Fov+=6;
    if(Transition>0)Fov+=22*Transition;
    if(Fill.IsValid()){
        Fill->SetVisibility(Hero&&(Frame.world==apo::Orbit||Frame.world==apo::City));
        Fill->SetWorldLocation(UnrealPos(S.p)+FVector(-405,420,525));
    }
    ViewOrigin=Pos;
    Camera->SetActorLocationAndRotation(Pos,Rotation);
    C->SetFieldOfView(bSnap?Fov:apo::lag(C->FieldOfView,Fov,5,Dt));
    if(GetViewTarget()!=Camera.Get())SetViewTarget(Camera.Get());
    bSnap=false;
}

#include "ApogeeFX.h"

void AApogeePilot::Effects(float Dt){
    if(!Sparks.IsValid())Sparks=GetWorld()->SpawnActor<AApogeeFX>();
    const int Id=Follow();
    const auto& Self=Render[Id];
    for(int i=0;i<4;i++){
        const auto& S=Render[i];if(!S.live) continue;
        auto P=UnrealPos(S.p);
        if(SeenShot[i]!=S.shots&&S.flash>0){
            Tone(TEXT("Pulse"),i==Id?.29f:.095f,1.05f+FMath::FRandRange(-.08f,.1f));
            const FRotator R(S.pitch,S.yaw,S.bank);
            for(float Side:{-1.f,1.f})Sparks->Beam(P+R.RotateVector(FVector(190,Side*151,-20)),P+UnrealPos(S.ray),i!=Id);
        }
        SeenShot[i]=S.shots;
        if(S.crashes!=SeenDeath[i]&&S.dead>0){Sparks->Burst(P,195);Tone(TEXT("Breakup"),i==Id?.8f:.34f);}
        SeenDeath[i]=S.crashes;
        if(S.lastHit>PreviousHit[i]+.025f&&S.dead<=0){
            Sparks->Burst(P,18);Tone(TEXT("Hull"),i==Id?.49f:.07f,FMath::FRandRange(.84f,1.19f));
        }
        PreviousHit[i]=S.lastHit;
    }
    const float Speed=Self.v.len();
    // A short, unobtrusive cue for a projected impact. Predict only across
    // the next second and use the exact same colliders as the simulation.
    Threat=FMath::Max(0.f,Threat-Dt);CueIn-=Dt;CheckIn-=Dt;
    if(PageId||Seat<0||Self.foot||Self.dead>0||Self.guide>=0||Speed<18.f||
            Frame.world==apo::Launch||Frame.world==apo::Station)Threat=0;
    else if(CheckIn<=0){
        CheckIn=.1f;
        const float Radius=apo::radius(Frame.world);
        const int Steps=FMath::Clamp(FMath::CeilToInt(Speed/(Radius*1.6f)),8,48);
        for(int Step=1;Step<=Steps;++Step){
            const auto Future=Self.p+Self.v*(float(Step)/Steps);
            if(LocalScene.blocked(Future,Radius)||
              (apo::surface(Frame.world)&&Self.v.z< -14&&Future.z<LocalScene.floor(Future)+apo::clearance(Frame.world))){
                if(Threat<=0&&CueIn<=0){Tone(TEXT("Switch"),.45f,.68f);CueIn=2.5f;}
                Threat=.21f;
                break;
            }
        }
    }
    TrailTime-=Dt;
    if(TrailTime<=0&&Speed>6&&!Self.dead&&!Self.foot&&
        (Frame.world==apo::Tide||Frame.world==apo::Launch||
        (apo::surface(Frame.world)&&Self.p.z-LocalScene.floor(Self.p)<4))){
        TrailTime=.018f;
        const FVector Offset=Frame.world==apo::Launch?FVector(0,0,-300):UnrealPos(apo::aim(Self.yaw)*-2);
        Sparks->Wake(UnrealPos(Self.p)+Offset,UnrealPos(Self.v),Frame.world);
    }
    Sparks->Advance(ViewOrigin,Dt);
    if(ScoreSound)ScoreSound->SetVolumeMultiplier(bSilent?.0001f:Frame.battle?.29f:.42f);
    if(Ambience)Ambience->SetVolumeMultiplier(bSilent?.0001f:bCockpit?.13f:.045f);
    if(EngineSound){
        const float Accel=FMath::Min(1.f,Speed/120);
        EngineSound->SetVolumeMultiplier(bSilent||Self.foot||Self.dead?.0001f:.026f+Accel*.23f+(Self.fast?.125f:0));
        EngineSound->SetPitchMultiplier(Frame.world==apo::Launch?.58f:.79f+Accel*.92f);
    }
}
void AApogeePilot::PlayerTick(float DeltaSeconds){
    Super::PlayerTick(DeltaSeconds);
    if(!bReady||!IsLocalController()||LastScene<0)return;
    const float Dt=FMath::Min(.08f,DeltaSeconds);
    Transition=FMath::Max(0.f,Transition-Dt*1.2f);
    MessageFor=FMath::Max(0.f,MessageFor-Dt);
    Controls(Dt);
    UpdateFrameLimit();
    ElapsedSinceFrame=FMath::Min(.08f,ElapsedSinceFrame+Dt);
    for(int i=0;i<4;i++){
        const auto Old=Render[i];Render[i]=Frame.ships[i];auto& S=Render[i];
        if(!bSnap&&S.live&&Old.live&&(Old.p-S.p).len()<80&&!HasAuthority()){
            const float K=apo::lag(0,1,18,Dt);
            S.p=Old.p+(S.p+S.v*ElapsedSinceFrame-Old.p)*K;
            S.yaw=Old.yaw+apo::delta(S.yaw-Old.yaw)*K;
            S.pitch=Old.pitch+(S.pitch-Old.pitch)*K;
            S.bank=Old.bank+(S.bank-Old.bank)*K;
        }
    }
    LocalScene.Stream(Render[Follow()].p,Frame.elapsed,Render[Follow()].yaw);
    SyncModels();Cameras(Dt);Effects(Dt);
#if !UE_BUILD_SHIPPING
    Review(Dt);
#endif
}
