#include "ApogeeGame.h"
#if !UE_BUILD_SHIPPING
#include "UnrealClient.h"
#include "TimerManager.h"
#include "Misc/Paths.h"
#include "HAL/FileManager.h"
#include "Misc/CommandLine.h"
#include "Engine/World.h"
#if WITH_EDITOR
#include "ShaderCompiler.h"
#endif

// Opt-in review run used on the real game viewport. Never changes public sessions.
void AApogeePilot::Review(float Dt){
    // Exercise the real procedural colliders without rendering or moving a
    // player's pawn. All four approach lines must clear the lower viaduct.
    static const bool Harbor=FParse::Param(FCommandLine::Get(),TEXT("HarborProbe"));
    if(Harbor&&GetNetMode()==NM_Standalone&&Seat>=0&&!ReviewStep){
        ++ReviewStep;
        const float R=apo::radius(apo::City);
        const bool Deck=LocalScene.blocked({118,-23.6f,22},R);
        const bool Under=LocalScene.blocked({118,-23.6f,12},R);
        const bool Facade=LocalScene.blocked({54,-69.35f,22},R);
        bool Pass=Frame.world==apo::City&&Deck&&!Under&&Facade;
        UE_LOG(LogTemp,Display,TEXT("HARBOR CHECK viaduct=%d clear=%d tower=%d"),int(Deck),int(!Under),int(Facade));
        for(int Pilot=0;Pilot<4;++Pilot){
            apo::Match Test;
            Test.world=apo::City;
            auto& Ship=Test.ships[Pilot]; Ship.live=true;
            Test.spawn(Pilot,LocalScene,true);
            Ship.guide=1;
            for(int Step=0;Step<4200&&Ship.guide>=0;++Step)Test.step(LocalScene);
            const float Distance=(Ship.p-LocalScene.port(1)).len();
            Pass=Pass&&Ship.hp>=99.99f&&Ship.crashes==0&&Distance<Test.range()&&Ship.v.len()<4;
            UE_LOG(LogTemp,Display,TEXT("HARBOR CHECK seat=%d distance=%.1fm hp=%.1f crashes=%d"),Pilot,Distance,Ship.hp,Ship.crashes);
        }
        UE_LOG(LogTemp,Display,TEXT("HARBOR CHECK result=%s"),Pass?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    static const bool Check=FParse::Param(FCommandLine::Get(),TEXT("ApogeeProbe"));
    if(Check&&GetNetMode()==NM_Standalone&&Seat>=0){
        auto* StageMode=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!StageMode)return;
        auto& Flight=StageMode->Sim;
        auto& Craft=Flight.ships[Seat];
        ReviewTime+=Dt;
        if(ReviewStep==0){
            Menu(0);ServerAction(apo::Guide,0);ReviewStep=1;ReviewTime=0;
        }else if(ReviewStep==1&&ReviewTime>1&&Craft.guide<0){
            UE_LOG(LogTemp,Display,TEXT("APOGEE PROBE orbit approach %.2fm hp %.1f"),(Craft.p-LocalScene.port(0)).len(),Craft.hp);
            ServerAction(apo::Ping,0);ReviewStep=2;ReviewTime=0;
        }else if(ReviewStep==2&&ReviewTime>1){
            UE_LOG(LogTemp,Display,TEXT("APOGEE PROBE ISS sector %d"),Flight.world);
            Handle(100);ReviewStep=3;ReviewTime=0;
        }else if(ReviewStep==3&&ReviewTime>1){
            ServerAction(apo::Interact,0);const int Walking=Craft.foot?1:0;
            ServerAction(apo::Interact,0);
            UE_LOG(LogTemp,Display,TEXT("APOGEE PROBE walking %d back aboard %d"),Walking,int(!Craft.foot));
            Handle(25);ReviewStep=4;ReviewTime=0;
        }else if(ReviewStep==4&&ReviewTime>1){
            const auto Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Review"));
            IFileManager::Get().MakeDirectory(*Dir,true);
            FScreenshotRequest::RequestScreenshot(Dir/TEXT("Map.png"),false,false,false);
            ReviewStep=5;ReviewTime=0;
        }else if(ReviewStep==5&&ReviewTime>.4f){
            Handle(141);ReviewStep=6;ReviewTime=0;
        }else if(ReviewStep==6&&ReviewTime>1&&Craft.guide<0){
            ServerAction(apo::Interact,0);
            UE_LOG(LogTemp,Display,TEXT("APOGEE PROBE ground distance %.2fm stage %d hp %.1f"),(Craft.p-LocalScene.port(1)).len(),Craft.stage,Craft.hp);
            Handle(123);ReviewStep=7;ReviewTime=0;
        }else if(ReviewStep==7&&ReviewTime>2){
            UE_LOG(LogTemp,Display,TEXT("APOGEE PROBE battle %d bots %d"),int(Flight.battle),int(Flight.ships[1].bot)+int(Flight.ships[2].bot)+int(Flight.ships[3].bot));
            FPlatformMisc::RequestExit(false);
        }
        if(ReviewTime>44){
            UE_LOG(LogTemp,Error,TEXT("APOGEE PROBE timed out at %d"),ReviewStep);
            FPlatformMisc::RequestExit(false);
        }
        return;
    }
    // One uninterrupted flight with normal thrust, clearance and contact
    // handling. Capture only in a local development run at 30 fixed fps.
    // Reproducible, controller-driven camera passes for a development build.
    static const bool SyncReview=FParse::Param(FCommandLine::Get(),TEXT("NightSync"));
    if(SyncReview&&Seat>=0){
        if(bDirector&&Active>1&&!ReviewStep){Handle(128);ReviewStep=1;}
        if(Frame.chase.active&&ReviewStep<2){
            ServerAction(apo::Guide,0);
            UE_LOG(LogTemp,Display,TEXT("NightSync pilot=%d roster=%d"),Seat,Active);
            ReviewStep=2;
        }
        if(ReviewStep==2&&Frame.chase.scan>6&&Frame.chase.along>410){
            UE_LOG(LogTemp,Display,TEXT("NightSync signal seat=%d link=%.2f"),Seat,Frame.chase.link);
            ReviewStep=3;
        }
        return;
    }
    static const bool NightReview=FParse::Param(FCommandLine::Get(),TEXT("NightReview"));
    if(NightReview&&GetNetMode()==NM_Standalone&&Seat>=0){
        auto* Stage=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!Stage||FScreenshotRequest::IsScreenshotRequested())return;
        const int F=ReviewStep++;
        auto Grab=[](FString Name){
            const FString Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Review"));
            IFileManager::Get().MakeDirectory(*Dir,true);
            FScreenshotRequest::RequestScreenshot(Dir/Name,false,false,false);
        };
        if(F==62)Grab(TEXT("NightHome.png"));
        if(F==66)Handle(128);
        if(F==70){
            Stage->Sim.ships[Seat].guide=0;
            for(int Count:{1,4}){
                auto Trial=Stage->Sim;
                for(int i=0;i<Count;i++){
                    Trial.ships[i].live=true;
                    Trial.spawn(i,Stage->Scene,true);
                    Trial.ships[i].guide=0;
                }
                for(int j=0;j<120*84&&!Trial.chase.outcome;j++)Trial.step(Stage->Scene);
                UE_LOG(LogTemp,Display,TEXT("NightRun seats=%d outcome=%d progress=%.1f leg=%d impacts=%d,%d,%d,%d"),Count,Trial.chase.outcome,Trial.chase.along,Trial.chase.leg,Trial.ships[0].crashes,Trial.ships[1].crashes,Trial.ships[2].crashes,Trial.ships[3].crashes);
            }
        }
        if(F==155)Grab(TEXT("NightPursuit.png"));
        if(F==182)bClean=true;
        if(F==244)Grab(TEXT("NightCanal.png"));
        if(F==285){
            Stage->Sim.chase.along=828;
            Stage->Sim.chase.place(Stage->Sim.ships[Seat],Seat);
        }
        if(F==330)Grab(TEXT("NightDrop.png"));
        if(F>356)FPlatformMisc::RequestExit(false);
        return;
    }
    static const bool HarborReview=FParse::Param(FCommandLine::Get(),TEXT("HarborReview"));
    if(HarborReview&&GetNetMode()==NM_Standalone&&Seat>=0){
        auto* Stage=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!Stage||FScreenshotRequest::IsScreenshotRequested())return;
        const int F=ReviewStep++;
        auto Grab=[](FString Name){
            const FString Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Review"));
            IFileManager::Get().MakeDirectory(*Dir,true);
            FScreenshotRequest::RequestScreenshot(Dir/Name,false,false,false);
        };
        if(F==84)Grab(TEXT("HarborHome.png"));
        if(F==87)Handle(3);
        if(F==120)Grab(TEXT("HarborShips.png"));
        if(F==127)Handle(121);
        if(F==185)Grab(TEXT("HarborBattle.png"));
        if(F==207){Handle(101);bClean=true;}
        if(F>=233&&F<347)Stage->Sim.keys[Seat]={0,0,0,.37f};
        if(F==308)Grab(TEXT("HarborDistrict.png"));
        if(F>353)FPlatformMisc::RequestExit(false);
        return;
    }
    static const bool FleetPass=FParse::Param(FCommandLine::Get(),TEXT("FleetPass"));
    if(FleetPass&&GetNetMode()==NM_Standalone&&Seat>=0){
        auto* Stage=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!Stage||FScreenshotRequest::IsScreenshotRequested())return;
        constexpr int Lead=60,Roll=96;
        const int Clip=ReviewStep/(Lead+Roll), F=ReviewStep%(Lead+Roll)-Lead;
        if(Clip>=5){FPlatformMisc::RequestExit(false);return;}
        constexpr int Hulls[]={3,4,5,6,3};
        auto& Ship=Stage->Sim.ships[Seat];
        if(F==-Lead){
            Menu(0);bClean=true;bCockpit=false;Selection=Hulls[Clip];
            Stage->Enter(Clip==3?apo::City:apo::Orbit,false);
            Ship.model=Selection;
            LookYaw=LookPitch=0;bSnap=true;
            if(Clip==0)Ship.p={380,0,85};
            if(Clip==1)Ship.p={125,-580,105};
            if(Clip==2)Ship.p={-325,150,55};
            if(Clip==4)Ship.p={2270,-747,155};
        }
        const float T=FMath::Clamp(F/float(Roll),0.f,1.f);
        const float Sweep=FMath::SmoothStep(0.f,1.f,T);
        apo::Input Key={0,0,0,F>=-17?.91f:0.f};
        if(Clip==0){
            LookYaw=-18+19*Sweep;LookPitch=6.9f+1.5f*Sweep;
            Key.turn=(T<.41f&&T>.12f)?.19f:T>.5f?-.16f:0.f;
        }else if(Clip==1){
            LookYaw=109-94*Sweep;LookPitch=-24+16*Sweep;
            Key.turn=T>.55f?.28f:-.038f;
        }else if(Clip==2){
            LookYaw=-152+68*Sweep;LookPitch=-14+8*Sweep;
            Key.turn=T>.45f?-.31f:.096f;
        }else if(Clip==3){
            LookYaw=-27+36*Sweep;LookPitch=-8+9*Sweep;
            Key.gas=F>=-10?.455f:0.f;
        }else{
            LookYaw=21+17*Sweep;LookPitch=4.f+T*4.f;
            Key.lift=T>.6f?.16f:0.f;
            if(F>14)Key.bits=apo::Boost;
        }
        Stage->Sim.keys[Seat]=Key;
        if(F>=0){
            if(F%30==0)UE_LOG(LogTemp,Display,TEXT("FLEET PASS %d frame %d speed %.2f hp %.2f"),Clip,F,Ship.v.len(),Ship.hp);
            const FString Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("FleetPass"));
            if(!F)IFileManager::Get().MakeDirectory(*Dir,true);
            FScreenshotRequest::RequestScreenshot(Dir/FString::Printf(TEXT("V%04d.png"),Clip*Roll+F),false,false,false);
        }
        ++ReviewStep;
        return;
    }
    static const bool FleetReview=FParse::Param(FCommandLine::Get(),TEXT("FleetReview"));
    if(FleetReview&&GetNetMode()==NM_Standalone&&Seat>=0){
        auto* Stage=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!Stage||FScreenshotRequest::IsScreenshotRequested())return;
        const int F=ReviewStep++;
        auto Grab=[&](FString Name){
            const FString Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Review"));
            IFileManager::Get().MakeDirectory(*Dir,true);
            FScreenshotRequest::RequestScreenshot(Dir/Name,false,false,false);
            UE_LOG(LogTemp,Display,TEXT("APOGEE FLEET %s frame %d"),*Name,F);
        };
        if(F==0){Selection=3;Menu(3);Stage->Enter(apo::Orbit,false);}
        if(F==65)Grab(TEXT("FleetHangar.png"));
        if(F>=70&&F<430){
            int Clip=(F-70)/90,Phase=(F-70)%90;
            if(Phase==0){
                Menu(0);bClean=true;Selection=3+Clip;
                Stage->Sim.ships[Seat].model=Selection;
                LookYaw=-4;LookPitch=9;bSnap=true;
            }
            if(Phase==39)Grab(FString::Printf(TEXT("Fleet%d.png"),Clip+40));
            if(Phase==41){LookYaw=139;LookPitch=-17;bSnap=true;}
            if(Phase==86)Grab(FString::Printf(TEXT("Bow%d.png"),Clip+40));
        }
        if(F==430){
            Selection=3;Stage->Enter(apo::Orbit,false);
            Stage->Sim.ships[Seat].model=3;
            Stage->Sim.ships[Seat].p={1540,-55,134};
            LookYaw=-4;LookPitch=9;bSnap=true;
        }
        if(F==480)Grab(TEXT("HelixFlyby.png"));
        if(F>=490)FPlatformMisc::RequestExit(false);
        return;
    }
    static const bool Garage=FParse::Param(FCommandLine::Get(),TEXT("GarageReview"));
    if(Garage&&GetNetMode()==NM_Standalone&&Seat>=0){
        auto* Stage=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!Stage||FScreenshotRequest::IsScreenshotRequested())return;
        const int F=ReviewStep++;
        auto Grab=[](const TCHAR* Name){
            const FString Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Review"));
            IFileManager::Get().MakeDirectory(*Dir,true);
            FScreenshotRequest::RequestScreenshot(Dir/Name,false,false,false);
        };
        if(F==0){Menu(0);bClean=true;Selection=0;Stage->Enter(apo::Dust,false);}
        if(F==83)Grab(TEXT("Workshop.png"));
        if(F==87){bGarageView=true;LookYaw=136;LookPitch=-11;bSnap=true;}
        if(F==118)Grab(TEXT("WorkshopBike.png"));
        if(F==122){bGarageView=false;LookYaw=0;LookPitch=0;bSnap=true;bCockpit=true;}
        if(F==149)Grab(TEXT("WorkshopCockpit.png"));
        if(F==151)bCockpit=false;
        if(F>=152&&F<310)Stage->Sim.keys[Seat]={0,0,0,.81f};
        if(F==237)Grab(TEXT("WorkshopRun.png"));
        if(F>265)FPlatformMisc::RequestExit(false);
        return;
    }
    static const bool Dailies=FParse::Param(FCommandLine::Get(),TEXT("Dailies"));
    if(Dailies&&GetNetMode()==NM_Standalone&&Seat>=0){
        auto* Stage=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!Stage||FScreenshotRequest::IsScreenshotRequested())return;
        const int F=ReviewStep++;
        auto Capture=[&](const TCHAR* Name){
            const FString Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Review"));
            IFileManager::Get().MakeDirectory(*Dir,true);
            FScreenshotRequest::RequestScreenshot(Dir/Name,false,false,false);
            UE_LOG(LogTemp,Display,TEXT("APOGEE DAILIES frame=%d %s"),F,Name);
        };
        if(F==0){Menu(0);bClean=true;Selection=0;Stage->Enter(apo::Dust,false);}
        if(F==101)Capture(TEXT("Sunmill.png"));
        if(F==105)bCockpit=true;
        if(F==133)Capture(TEXT("SunmillCockpit.png"));
        if(F==135)bCockpit=false;
        if(F>=138&&F<248)Stage->Sim.keys[Seat]={0,0,0,1};
        if(F==218)Capture(TEXT("SunmillRace.png"));
        if(F==243)Capture(TEXT("SunmillFlyby.png"));
        if(F==250){Selection=1;Stage->Enter(apo::City,false);}
        if(F==333)Capture(TEXT("Vesper.png"));
        if(F==336){LookYaw=139;LookPitch=-16;bSnap=true;}
        if(F==373)Capture(TEXT("VesperBow.png"));
        if(F==376){LookYaw=0;LookPitch=0;bSnap=true;Stage->Enter(apo::Orbit,true);Stage->Sim.remain=.35f;}
        if(F==400){bClean=false;Menu(8);}
        if(F==425)Capture(TEXT("ShareResult.png"));
        if(F>=437)FPlatformMisc::RequestExit(false);
        return;
    }
    static const bool HarborFlight=FParse::Param(FCommandLine::Get(),TEXT("HarborFlight"));
    if(HarborFlight&&GetNetMode()==NM_Standalone&&Seat>=0){
        auto* StageMode=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!StageMode||FScreenshotRequest::IsScreenshotRequested())return;
        if(!ReviewStep){
            Menu(0);bClean=true;LookPitch=-11;LookYaw=-44;bSnap=true;
            StageMode->Enter(apo::City,false);
            StageMode->Sim.ships[Seat].model=0;
        }
        const int F=ReviewStep++-55;
        const float Sec=F/30.f;
        const float Head=FMath::SmoothStep(0.f,3.8f,Sec);
        const float Away=FMath::SmoothStep(5.2f,9.f,Sec);
        LookYaw=-44*(1-Head)+Away*34;
        LookPitch=-11*(1-Head)+Head*1.1f-Away*9;
        const float Gas=FMath::SmoothStep(.35f,1.66f,Sec)*(.342f+Away*.236f);
        const auto& Ship=StageMode->Sim.ships[Seat];
        StageMode->Sim.keys[Seat]={0,0,Ship.p.x>200?.29f:0.f,Gas};
        if(F%30==0)UE_LOG(LogTemp,Display,TEXT("HARBOR FLIGHT frame=%d x=%.1fm z=%.1fm hp=%.1f crashes=%d"),F,Ship.p.x,Ship.p.z,Ship.hp,Ship.crashes);
        if(F>=270){FPlatformMisc::RequestExit(false);return;}
        if(F>=0){
            const auto Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Meridian"));
            if(!F)IFileManager::Get().MakeDirectory(*Dir,true);
            FScreenshotRequest::RequestScreenshot(Dir/FString::Printf(TEXT("M%04d.png"),F),false,false,false);
        }
        return;
    }
    static const bool Film=FParse::Param(FCommandLine::Get(),TEXT("ApogeeFilm"));
    if(Film&&GetNetMode()==NM_Standalone){
        if(FScreenshotRequest::IsScreenshotRequested())return;
        auto* StageMode=GetWorld()->GetAuthGameMode<AApogeeMode>();
        if(!StageMode||Seat<0)return;
        // A camera rehearsal for recording. Only pilot inputs drive movement.
        constexpr int Lead=72,Roll=76;
        constexpr int Locations[]={4,4,3,3,5,0,0,1,2,6,3};
        const int Clip=ReviewStep/(Lead+Roll);
        const int Time=ReviewStep%(Lead+Roll);
        if(Clip>=int(UE_ARRAY_COUNT(Locations))){FPlatformMisc::RequestExit(false);return;}
        if(!Time){
            UE_LOG(LogTemp,Display,TEXT("APOGEE film shot %d"),Clip);
            Menu(0);bClean=true;LookPitch=LookYaw=0;bSnap=true;
            StageMode->Enter(Locations[Clip],false);
            StageMode->Sim.countdown=true;
            if(Clip==0) StageMode->Sim.elapsed=2;
            if(Clip==1) StageMode->Sim.elapsed=9;
            if(Clip==2) StageMode->Sim.ships[Seat].p={470,-143,60};
            if(Clip==7) StageMode->Sim.ships[Seat].p.z+=25;
            if(Clip==8) StageMode->Sim.ships[Seat].p.z+=15;
            bCockpit=Clip==3||Clip==4||Clip==6;
        }
        // Keep simulated controls isolated from a live session.
        const float Progress=FMath::Clamp(float(Time-Lead)/Roll,0.f,1.f);
        bCockpit=Clip==3||Clip==4||Clip==6;
        if(Clip==0){LookYaw=-4+15*Progress;}
        if(Clip==1){LookYaw=-48+25*Progress;LookPitch=-18-12*Progress;}
        if(Clip==2){LookYaw=-6+6*Progress;LookPitch=3;}
        if(Clip==3){LookYaw=-23+41*Progress;LookPitch=6*Progress;}
        if(Clip==4){LookYaw=14-24*Progress;}
        if(Clip==5){LookYaw=-18+28*Progress;LookPitch=-4;}
        if(Clip==6){LookYaw=12-20*Progress;}
        if(Clip==7){LookYaw=-19+29*Progress;LookPitch=10;}
        if(Clip==8){LookYaw=15-33*Progress;LookPitch=2;}
        if(Clip==9){LookYaw=-30+48*Progress;}
        if(Clip==10){LookYaw=-8+15*Progress;LookPitch=-5;}
        static constexpr float Throttle[]={0,0,.49f,.65f,.73f,1,1,.97f,.88f,.95f,.6f};
        StageMode->Sim.keys[Seat]={0,0,0,Throttle[Clip]};
        if(Time>=Lead){
            const FString Dir=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Reel"));
            IFileManager::Get().MakeDirectory(*Dir,true);
            const int Number=Roll*Clip+Time-Lead;
            FScreenshotRequest::RequestScreenshot(Dir/FString::Printf(TEXT("F%04d.png"),Number),false,false,false);
        }
        ++ReviewStep;
        return;
    }
    static const bool Verify=FParse::Param(FCommandLine::Get(),TEXT("ApogeeTour"));
    static const bool Inspect=FParse::Param(FCommandLine::Get(),TEXT("OneShot"));
    static const bool WatchTest=FParse::Param(FCommandLine::Get(),TEXT("QueueProbe"));
    if(WatchTest){
        ReviewTime+=Dt;
        if(!ReviewStep&&Seat>=0&&Waiting>=1&&ReviewTime>6){
            ServerAction(apo::LeaveSeat,0);++ReviewStep;
            UE_LOG(LogTemp,Display,TEXT("APOGEE test seat released"));
        }
    }
    if((!Verify&&!Inspect)||GetNetMode()!=NM_Standalone)return;
    if(FScreenshotRequest::IsScreenshotRequested())return;
#if WITH_EDITOR
    if(GShaderCompilingManager&&GShaderCompilingManager->GetNumRemainingJobs()>0)return;
#endif
    ReviewTime+=Dt;
    if(ReviewTime<(ReviewStep==0?3.5f:1.55f))return;
    static const TCHAR* Views[]={TEXT("Hangar"),TEXT("Orbit"),TEXT("Cockpit"),TEXT("Launchpad"),TEXT("Ascent"),
        TEXT("Station"),TEXT("Caldera"),TEXT("Bike"),TEXT("Meridian"),TEXT("Pelagos"),TEXT("Mars"),TEXT("Battle"),TEXT("Navigation")};
    const int Count=Inspect?1:int(UE_ARRAY_COUNT(Views));
    if(ReviewStep>=Count){
        UE_LOG(LogTemp,Display,TEXT("APOGEE review complete"));
        FPlatformMisc::RequestExit(false);
        return;
    }
    const FString Root=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Review"));
    IFileManager::Get().MakeDirectory(*Root,true);
    const FString Name=Inspect?FString::Printf(TEXT("Sector%d.png"),Frame.world):FString(Views[ReviewStep])+TEXT(".png");
    FScreenshotRequest::RequestScreenshot(Root/Name,false,false,false);
    UE_LOG(LogTemp,Display,TEXT("APOGEE capture %s at %.1f fps"),*Name,1/FMath::Max(.001f,Dt));
    ++ReviewStep;
    ReviewTime=0;
    if(Inspect)return;
    // Defer changes one rendered frame so the screenshot records the requested state.
    FTimerDelegate Next;
    Next.BindWeakLambda(this,[this](){
        switch(ReviewStep){
            case 1: Handle(1);break;
            case 2: Handle(24);break;
            case 3: Handle(104);break;
            case 4: Handle(20);ReviewTime=-5.5f;break;
            case 5: Handle(105);break;
            case 6: Handle(100);break;
            case 7: Handle(24);break;
            case 8: Handle(101);break;
            case 9: Handle(102);break;
            case 10: Handle(106);break;
            case 11: Handle(123);break;
            case 12: Handle(2);break;
            default:break;
        }
    });
    FTimerHandle Pending;GetWorldTimerManager().SetTimer(Pending,Next,.23f,false);
}
#endif
