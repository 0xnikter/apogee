#include "ApogeeGame.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Styling/CoreStyle.h"
#include "Framework/Application/SlateApplication.h"
#include "Fonts/FontMeasure.h"
#include "Rendering/SlateRenderer.h"
#include "CanvasItem.h"

namespace {
const FLinearColor White(.94,.97,.99),Paper(.56,.71,.78),Cyan(.12,.95,.89),Amber(1,.48,.12),Red(1,.14,.08);
const FLinearColor Night(.005,.012,.022,.92), Slate(.023,.054,.072,.85);
FLinearColor Shade(FLinearColor C,float Alpha){C.A=Alpha;return C;}
FString Dist(float M){
    if(M>=1000)return FString::Printf(TEXT("%.2f km"),M*.001f);
    if(M<10)return FString::Printf(TEXT("%.1f m"),M);
    return FString::Printf(TEXT("%.0f m"),M);
}
}

void AApogeeHUD::DrawHUD(){
    Super::DrawHUD();
    auto* P=Cast<AApogeePilot>(GetOwningPlayerController());
    if(!Canvas||!P||!P->bReady||P->LastScene<0)return;
    const auto& F=P->Frame;
    const int Id=P->Follow(),Sector=F.world;
    const auto& S=P->Render[Id];
    const int Goal=P->Waypoint>=0?P->Waypoint:F.target(S);
    const apo::V Where=P->LocalScene.port(Goal), Diff=Where-S.p;
    const float Distance=Diff.len();
    const float Scale=FMath::Min(Canvas->SizeX/1440.f,Canvas->SizeY/860.f);
    if(Scale<=0)return;
    const float W=Canvas->SizeX/Scale,H=Canvas->SizeY/Scale,X=W*.5f,Y=H*.5f;
    float MouseX=-1,MouseY=-1;
    P->GetMousePosition(MouseX,MouseY);
    MouseX/=Scale;MouseY/=Scale;
    P->Buttons.Reset();

    auto Line=[&](float A,float B,float C,float D,FLinearColor Color,float T=1){
        DrawLine(A*Scale,B*Scale,C*Scale,D*Scale,Color,FMath::Max(1.f,T*Scale));
    };
    auto Box=[&](float A,float B,float C,float D,FLinearColor Color){
        DrawRect(Color,A*Scale,B*Scale,C*Scale,D*Scale);
    };
    // Rasterize each glyph at its final pixel size. Do not enlarge a
    // low-resolution font atlas for headings or stretch it on Retina displays.
    const auto Measure=FSlateApplication::Get().GetRenderer()->GetFontMeasureService();
    auto Text=[&](const FString& Str,float A,float B,float Size,FLinearColor Color=White,float Align=0.f,bool Shadow=true,int Tracking=0){
        const auto Face=Size>=24||Tracking>0?FName(TEXT("Bold")):FName(TEXT("Regular"));
        const float Points=FMath::Max(8.f,FMath::RoundToFloat(Size*Scale*.65f));
        auto Font=FCoreStyle::GetDefaultFontStyle(Face,Points);
        Font.LetterSpacing=Tracking;
        const FVector2D Bounds=Measure->Measure(Str,Font);
        const FVector2D At(FMath::RoundToFloat(A*Scale-Align*Bounds.X),
            FMath::RoundToFloat((B+Size*.5f)*Scale-Bounds.Y*.5f));
        // This canvas path needs a runtime UFont for HasValidText and
        // cache selection even when the style uses a composite Slate font.
        FCanvasTextItem Item(At,FText::FromString(Str),GEngine->GetLargeFont(),Color);
        Item.SlateFontInfo=Font;
        if(Shadow)Item.EnableShadow(FLinearColor(0,0,0,.60f),FVector2D(0,1));
        Canvas->DrawItem(Item);
    };
    auto Cycle=[&](float A,float B,float Rad,FLinearColor Color,int Steps=40){
        float OldX=A+Rad,OldY=B;
        for(int i=1;i<=Steps;i++){
            const float Theta=2*PI*i/Steps;
            const float NX=A+Rad*FMath::Cos(Theta),NY=B+Rad*FMath::Sin(Theta);
            Line(OldX,OldY,NX,NY,Color,1.3);
            OldX=NX;OldY=NY;
        }
    };
    auto Button=[&](int Code,float A,float B,float Width,float Height,FString Label,bool Primary=false,bool Selected=false){
        bool Over=MouseX>=A&&MouseX<A+Width&&MouseY>=B&&MouseY<B+Height;
        const bool Light=Over||Primary;
        const FLinearColor Surface=Selected?FLinearColor(.017f,.107f,.14f,.92f):FLinearColor(.007f,.014f,.024f,.87f);
        Box(A,B,Width,Height,Light?(Over?White:Cyan):Surface);
        if(!Light)Box(A,B+Height-1,Width,1,Shade(Paper,.22f));
        if(Selected||Over)Box(A,B,3,Height,Cyan);
        const float LabelSize=Width<=264?21.f:23.f;
        Text(Label,A+20,B+(Height-LabelSize)*.5f,LabelSize,Light?Night:White,0,false,Primary?8:0);
        if(Width>200){
            Line(A+Width-28,B+Height/2-5,A+Width-23,B+Height/2,Light?Night:Cyan,2);
            Line(A+Width-23,B+Height/2,A+Width-28,B+Height/2+5,Light?Night:Cyan,2);
        }
        P->Buttons.Add({FVector2D(A*Scale,B*Scale),FVector2D(Width*Scale,Height*Scale),Code});
    };
    auto Brand=[&](float A,float B){
        Line(A,B+26,A+14,B,Cyan,3);Line(A+14,B,A+28,B+26,Cyan,3);Line(A+8,B+22,A+29,B+14,White,2);
        Text(TEXT("A P O G E E"),A+47,B,27,White);
    };
    auto Vehicle=[&](int Model)->FString{
        static const TCHAR* Names[]={TEXT("Kestrel"),TEXT("Vesper"),TEXT("Atlas"),TEXT("X-wing T-65"),TEXT("Millennium Falcon"),TEXT("TIE fighter"),TEXT("Naboo N-1")};
        static const TCHAR* Rockets[]={TEXT("Falcon 9"),TEXT("SLS"),TEXT("Soyuz")};
        return Sector==apo::Launch?Rockets[Model%3]:Names[Model];
    };
    int32 Bots=0;
    for(const auto& Craft:F.ships) if(Craft.live&&Craft.bot) ++Bots;
    const bool Network=P->GetNetMode()!=NM_Standalone;
    const FString Room=P->bStream?TEXT("STREAM ROOM"):Network?TEXT("LAN MATCH"):TEXT("LOCAL GAME");
    const FString Active=FString::Printf(TEXT("%s     %d/4 %s     %d %s     %d waiting"),
        *Room,P->Active,P->bStream?TEXT("seats"):TEXT("players"),Bots,Bots==1?TEXT("bot"):TEXT("bots"),P->Waiting);
    const FString Profile=FString::Printf(TEXT("RANK %02d      %d XP"),1+P->TotalXP/500,P->TotalXP);
    const bool Home=P->PageId==1;
    if(P->PageId&&P->PageId!=7){
        const float Top=Y-310,Left=78,Width=420;
        const FLinearColor Ink(.001f,.003f,.009f,1);
        for(int i=0;i<200;i++){
            const int From=Canvas->SizeX*i/200,To=Canvas->SizeX*(i+1)/200;
            const float Fade=FMath::SmoothStep(.11f,Home?.59f:.82f,i/200.f);
            DrawRect(Shade(Ink,.947f-.92f*Fade),From,0,To-From,Canvas->SizeY);
        }
        for(int Band=0;Band<40;++Band){
            const auto ShadeTop=Shade(Ink,.68f*FMath::Square(1-Band/40.f));
            Box(0,Band*4,W,4,ShadeTop);Box(0,H-(Band+1)*4,W,4,ShadeTop);
        }
        if(!Home)Brand(Left,43);
        else Text(Profile,Left,53,18,Paper,0,false,76);
        if(P->PageId!=5){
            const float Edge=W-65;
            Box(Edge-466,30,466,96,Shade(Ink,.82f));
            Box(Edge-466,30,3,96,Network?Cyan:Paper);
            Text(Room,Edge-442,43,17,Network?Cyan:Paper,0,false,90);
            Text(P->Seat>=0?TEXT("YOU ARE FLYING"):TEXT("SPECTATING"),Edge-21,43,16,Paper,1,false,54);
            Text(FString::Printf(TEXT("%d / 4   %s"),P->Active,P->bStream?TEXT("seats"):TEXT("players")),Edge-442,76,24,White,0,false);
            Text(FString::Printf(TEXT("%d %s"),Bots,Bots==1?TEXT("bot"):TEXT("bots")),Edge-245,76,24,White,0,false);
            Text(FString::Printf(TEXT("%d waiting"),P->Waiting),Edge-21,76,24,White,1,false);
        }
        if(Home){
            Text(TEXT("APOGEE"),Left-4,Top+32,97,White,0,false,132);
            Box(Left+3,Top+153,51,3,Cyan);
            Text(P->bDirector?TEXT("Meridian     /     City battle"):TEXT("Your host controls travel"),Left+72,Top+140,24,Paper,0,false);
            Button(P->bDirector?121:1,Left,Top+223,Width,70,P->bDirector?TEXT("Play city battle"):TEXT("Resume flight"),true);
            if(P->bDirector){
                Button(128,Left,Top+305,205,62,TEXT("Night chase"));
                Button(26,Left+215,Top+305,205,62,TEXT("Multiplayer"));
            }else Button(26,Left,Top+305,Width,62,TEXT("Multiplayer"));
            Button(P->bDirector?104:1,Left,Top+375,Width,58,P->bDirector?TEXT("Start at Cape Canaveral"):TEXT("Fly now"));
            Button(2,Left,Top+441,Width,58,TEXT("Free roam     /     Choose a world"));
            Button(3,Left,Top+507,205,56,TEXT("Choose ship"));
            Button(4,Left+215,Top+507,205,56,TEXT("Controls"));
            Text(P->SectorName(Sector).ToUpper(),W-65,H-111,18,Cyan,1,true,90);
            Text(Vehicle(S.model),W-65,H-86,33,White,1);
            Text(TEXT("@0xnick__"),W*.5f,H-60,17,Paper,.5f);
        }else if(P->PageId==2){
            Text(TEXT("Navigation"),Left,Top,54);
            Text(P->bDirector?TEXT("Choose where to fly next"):TEXT("Only your host can change sectors"),Left,Top+69,23,Paper);
            static const TCHAR* Sites[]={TEXT("Caldera     /     Dune runner"),TEXT("Meridian     /     City flight"),TEXT("Pelagos     /     Submersible"),
                TEXT("Earth orbit     /     Free flight"),TEXT("Cape Canaveral     /     Launch"),TEXT("ISS     /     Explore inside"),TEXT("Mars     /     Red frontier")};
            int n=0;
            for(int j:{1,0,2,6,3,5,4})Button(100+j,Left,Top+117+n++*59,Width,52,Sites[j],false,Sector==j);
            Button(1,Left,Top+553,Width,56,TEXT("Return to flight"),true);
            Button(3,Left+Width+32,Top+117,264,52,TEXT("Hangar"));
            Button(26,Left+Width+32,Top+176,264,52,TEXT("Multiplayer"));
            Button(4,Left+Width+32,Top+235,264,52,TEXT("Controls"));
            Button(5,Left+Width+32,Top+294,264,52,TEXT("Main menu"));
            Button(28,Left+Width+32,Top+353,264,52,FString(TEXT("Graphics    /    "))+P->GraphicsName());
            Button(27,Left+Width+32,Top+412,264,52,TEXT("Quit"));
            if(!P->bStream)Button(32,Left+Width+32,Top+471,264,52,P->ResultWorld>=0?TEXT("Share result"):TEXT("Invite on X"));
            if(Sector!=apo::Launch&&!F.battle){
                const float TX=W-385;
                Box(TX-20,Top+75,338,384,Shade(Night,.74f));
                Text(TEXT("LOCAL WAYPOINTS"),TX,Top+95,18,Cyan);
                for(int j=0;j<5;++j){
                    const float D=(P->LocalScene.port(j)-S.p).len();
                    Button(140+j,TX,Top+142+j*61,298,54,P->PortName(j)+TEXT("   ")+Dist(D),false,Goal==j);
                }
            }
        }else if(P->PageId==3){
            Text(TEXT("Hangar"),Left,Top,54);
            const bool Fleet=apo::fleet(Sector);
            const int Chosen=apo::frameFor(Sector,P->Selection);
            const float Span=Fleet?488:Width;
            Text(Fleet?TEXT("Choose a ship for orbit, Meridian and Mars."):TEXT("Choose your craft and tune its handling."),Left,Top+70,21,Paper);
            if(Fleet){
                for(int n=0;n<4;n++)Button(40+n,Left,Top+109+n*56,291,49,Vehicle(3+n),false,Chosen==3+n);
                for(int n=0;n<3;n++)Button(10+n,Left+304,Top+109+n*56,184,49,Vehicle(n),false,Chosen==n);
                static const TCHAR* Sizes[]={TEXT("13.4 m"),TEXT("34.75 m"),TEXT("8.99 m"),TEXT("11 m")};
                if(Chosen>=3)Text(FString(TEXT("Length   "))+Sizes[Chosen-3],Left+310,Top+292,18,Cyan);
            }else for(int n=0;n<3;n++)Button(10+n,Left,Top+115+n*68,Width,58,Vehicle(n),false,Chosen==n);
            static const TCHAR* PaintNames[]={TEXT("Glacier"),TEXT("Flare"),TEXT("Ion"),TEXT("Graphite"),TEXT("Copper"),TEXT("Lagoon"),TEXT("Orchid")};
            static const TCHAR* Tunes[]={TEXT("Balanced"),TEXT("Agile"),TEXT("High speed"),TEXT("Endurance")};
            if(Chosen<3)Button(13,Left,Top+341,Span,58,FString(TEXT("Paint    /    "))+PaintNames[P->Paint]);
            else Text(TEXT("Original colours    /    Flight scale"),Left,Top+359,20,Paper);
            Button(14,Left,Top+410,Span,58,FString(TEXT("Handling    /    "))+Tunes[P->Handling]);
            Button(1,Left,Top+504,Span,61,TEXT("Fly this craft"),true);
        }else if(P->PageId==4){
            Text(TEXT("Flight controls"),Left,Top,49);
            const TCHAR* Keys[]={TEXT("W  /  S"),TEXT("A  /  D"),TEXT("E  /  Q    or    Up  /  Down"),TEXT("Shift  /  Space"),TEXT("Mouse  /  L"),TEXT("C  /  H"),TEXT("F  /  X"),
               TEXT("Left click"),TEXT("M  /  Tab"),TEXT("B  /  J"),TEXT("R  /  V"),TEXT("Space  /  K")};
            const TCHAR* Phrases[]={TEXT("Accelerate  /  reverse"),TEXT("Steer left  /  right"),TEXT("Climb  /  descend"),TEXT("Boost  /  brake or jump"),
              TEXT("Look around  /  recenter"),TEXT("Cockpit  /  hide HUD"),TEXT("Interact  /  enter orbital gateway"),TEXT("Fire pulse"),TEXT("Radar  /  navigation"),
              TEXT("Hangar  /  controls"),TEXT("Recover in free flight  /  mute"),TEXT("Launch  /  skip ascent")};
            for(int i=0;i<12;i++){
                Text(Keys[i],Left,Top+90+i*36,20,Cyan);
                Text(Phrases[i],Left+245,Top+90+i*36,20);
            }
            Button(1,Left,Top+557,Width,58,TEXT("Return to flight"),true);
        }else if(P->PageId==8){
            const bool Recap=P->ResultWorld>=0;
            Text(Recap?TEXT("Last round"):TEXT("Fly together"),Left,Top+4,55);
            Box(Left,Top+105,585,160,Shade(Night,.84f));
            Box(Left,Top+105,4,160,Cyan);
            if(Recap){
                Text(P->SectorName(P->ResultWorld).ToUpper(),Left+24,Top+122,18,Cyan,0,false,88);
                Text(P->bDraw?TEXT("Draw"):P->bWonRound?TEXT("Victory"):TEXT("Round complete"),Left+24,Top+156,35);
                Text(FString::Printf(TEXT("Score   %d        Players   %d        Bots   %d"),P->ResultPoints,4-P->ResultBots,P->ResultBots),Left+24,Top+215,22,Paper);
            }else{
                Text(TEXT("WEB ARENA"),Left+24,Top+129,19,Cyan,0,false,88);
                Text(TEXT("Four seats in orbit"),Left+24,Top+164,35);
                Text(TEXT("Join or watch from a browser."),Left+24,Top+218,22,Paper);
            }
            Text(TEXT("The post links to the public web arena."),Left,Top+303,22,Paper);
            Text(TEXT("Your local session stays private."),Left,Top+336,22,Paper);
            Button(33,Left,Top+395,Width,62,TEXT("Open draft on X"),true);
            Button(1,Left,Top+470,Width,54,TEXT("Return to flight"));
#if PLATFORM_MAC
            Text(TEXT("Record a clip on Mac with Shift + Cmd + 5."),Left,Top+556,19,Cyan);
#endif
        }else if(P->PageId==6){
            Text(TEXT("Join a pilot"),Left,Top+50,54);
            Text(TEXT("Enter the host's local IPv4 address."),Left,Top+132,23,Paper);
            Box(Left,Top+189,Width,68,Night);
            Text(P->HostAddress+TEXT("_"),Left+16,Top+205,32,Cyan);
            Button(31,Left,Top+288,Width,58,TEXT("Connect"),true);
            Button(26,Left,Top+358,Width,58,TEXT("Back"));
        }else{
            Text(TEXT("Multiplayer"),Left,Top,53);
            Text(Network?TEXT("Your party shares this session."):TEXT("Start a local match or join a friend on Wi-Fi."),Left,Top+72,21,Paper);
            if(!Network){
                Button(7,Left,Top+124,Width,62,TEXT("Host a LAN match"),true);
                Button(30,Left,Top+196,Width,56,TEXT("Join by IP"));
            }else{
                Button(1,Left,Top+124,Width,62,TEXT("Resume match"),true);
                if(!P->bStream)Button(9,Left,Top+196,Width,56,P->bDirector?TEXT("End LAN match"):TEXT("Leave LAN match"));
            }
            if(P->bDirector){
                Text(Network?TEXT("START A ROUND"):TEXT("LOCAL FLIGHTS"),Left,Top+286,17,Cyan,0,false,88);
                Button(121,Left,Top+321,Width,53,TEXT("Meridian skirmish"));
                Button(123,Left,Top+381,Width,53,TEXT("Orbital skirmish"));
                Button(120,Left,Top+441,Width,48,TEXT("Caldera skirmish"));
                Button(128,Left,Top+495,Width,48,TEXT("Night chase"));
            }
            Button(2,Left,Top+551,Width,52,TEXT("Back to navigation"));
            const float Panel=W-655;
            Box(Panel,Top+22,586,573,Shade(Ink,.90f));
            Text(Room,Panel+32,Top+52,18,Cyan,0,false,100);
            Text(FString::Printf(TEXT("%d of 4 %s"),P->Active,P->bStream?TEXT("seats occupied"):TEXT("players flying")),Panel+30,Top+87,36);
            for(int i=0;i<4;i++){
                const auto& Other=F.ships[i];
                const float Row=Top+159+i*58;
                Box(Panel+30,Row-8,526,1,Shade(Paper,.24f));
                const auto Color=i==P->Seat?Cyan:Other.bot&&Other.live?Amber:Paper;
                const FString Who=Other.live?P->Callsign(i):TEXT("Empty seat");
                const TCHAR* Role=!Other.live?TEXT("Open"):i==P->Seat?TEXT("You"):Other.bot?TEXT("Bot"):P->bStream?TEXT("Seat"):TEXT("Player");
                Text(FString::Printf(TEXT("0%d"),i+1),Panel+33,Row+6,19,Paper);
                Text(Who,Panel+98,Row+4,23,Other.live?White:Paper);
                Text(Role,Panel+550,Row+4,23,Color,1);
            }
            Text(FString::Printf(TEXT("%d %s       %d watching       %d waiting"),Bots,Bots==1?TEXT("bot"):TEXT("bots"),P->Watching,P->Waiting),Panel+32,Top+404,22,Paper);
            Text(P->Position?FString::Printf(TEXT("Your place in the queue     %d"),P->Position):FString(TEXT("Bots give up their seat when a player joins.")),Panel+32,Top+451,19,Paper);
            Button(8,Panel+30,Top+508,526,56,P->Seat>=0||P->Position?TEXT("Spectate only"):TEXT("Join queue"));
        }
        Text(Home?TEXT("ENTER    City battle"):TEXT("TAB    Close"),Left,H-62,18,Paper);
        Text(FString(TEXT("P    "))+P->GraphicsName(),Left+205,H-62,18,Paper);
        Text(P->bSilent?TEXT("V    Unmute"):TEXT("V    Mute"),Left+358,H-62,18,Paper);
        if(P->MessageFor>0)Text(P->Message,X,H-90,22,Cyan,.5);
        return;
    }
    if(P->Transition>0)Box(0,0,W,H,FLinearColor(.29,.75,1,FMath::Square(P->Transition)*.85f));
    if(P->bClean&&!P->bMap)return;
    const bool Watch=P->Seat<0;
    const bool Launch=Sector==apo::Launch;
    const bool AtGoal=Distance<F.range();
    const float Speed=S.v.len();
    const FLinearColor Hull=S.hp<31?Red:Cyan;
    if(S.lastHit>2.65f){
        float Alpha=(S.lastHit-2.65f)*.8f;
        Box(0,0,W,12,Shade(Red,Alpha));Box(0,H-12,W,12,Shade(Red,Alpha));
    }
    Box(38,33,316,79,Shade(Night,.63));
    Box(38,33,3,79,Cyan);
    Text(P->SectorName(Sector).ToUpper(),57,45,24);
    Text(S.foot?TEXT("ON FOOT"):Vehicle(S.model).ToUpper(),57,79,17,Paper);
    Text(Profile,W-43,42,18,White,1);
    Text(Active,W-43,69,18,Cyan,1);
    if(Watch){
        Box(X-244,30,488,83,Night);
        Text(FString::Printf(TEXT("Watching   %s"),*P->Callsign(Id)),X,39,24,White,.5);
        Text(P->Position?FString::Printf(TEXT("QUEUE    %d / %d      •      LEFT / RIGHT    Switch"),P->Position,P->Waiting):TEXT("LEFT / RIGHT    Switch        F    Join queue"),X,77,18,Cyan,.5);
    }
    if(F.battle){
        int Sec=FMath::Max(0,FMath::CeilToInt(F.remain));
        Text(FString::Printf(TEXT("%02d:%02d      /      %02d of 10"),Sec/60,Sec%60,S.score),X,Watch?138:50,26,White,.5);
    }
    auto Pin=[&](apo::V V,FString Label,FLinearColor Color){
        const auto Point=FVector(V.x*100,V.y*100,V.z*100);
        FVector2D At;
        if(!P->ProjectWorldLocationToScreen(Point,At,true))return;
        const float A=At.X/Scale,B=At.Y/Scale;
        if(A<50||A>W-50||B<86||B>H-76)return;
        Cycle(A,B,13,Color,4);
        Text(Label,A,B-43,19,Color,.5);
    };
    if(F.chase.active&&!S.dead){
        const auto Lead=apo::NightRun::at(F.chase.along);
        Pin(Lead+apo::V{0,0,6},TEXT("COURIER    ")+Dist((Lead-S.p).len()),Amber);
    }else if(!Launch&&!F.battle&&!S.dead){
        if(!AtGoal)Pin(Where,P->PortName(Goal)+TEXT("    ")+Dist(Distance),Cyan);
        if(S.foot&&Sector!=apo::Station)Pin(S.park,TEXT("Parked"),Amber);
    }
    for(int i=0;i<4;i++)if(i!=Id&&P->Render[i].live&&P->Render[i].dead<=0){
        auto& Other=P->Render[i];
        Pin(Other.p,P->Callsign(i)+TEXT("    ")+Dist((Other.p-S.p).len()),F.battle?Amber:Cyan);
    }
    if(!Launch&&!S.foot&&!S.dead){
        const apo::V Aim=S.p+apo::aim(S.yaw,S.pitch)*400;
        FVector2D Dot;
        if(P->ProjectWorldLocationToScreen(FVector(Aim.x*100,Aim.y*100,Aim.z*100),Dot,true)){
            float A=Dot.X/Scale,B=Dot.Y/Scale;
            const auto Ret=Shade(White,.77f);
            Line(A-20,B,A-8,B,Ret,1.3);Line(A+8,B,A+20,B,Ret,1.3);
            Line(A,B-12,A,B-6,Ret,1.3);Box(A-1.6f,B-1.6f,3.2f,3.2f,Cyan);
        }
    }
    if(P->Threat>0&&!Watch&&!P->bMap&&!S.dead){
        Box(X-119,Y+76,238,37,Shade(Night,.84f));
        Line(X-119,Y+76,X+119,Y+76,Amber,2);
        Text(TEXT("BRAKE     /     SPACE"),X,Y+82,19,Amber,.5);
    }
    if(!S.dead&&(!P->bCockpit||F.battle)){
        Box(38,H-162,265,121,Shade(Night,.7));
        Text(FString::Printf(TEXT("%03.0f"),Speed),56,H-154,37);
        Text(TEXT("m/s"),132,H-141,18,Paper);
        Text(FString::Printf(TEXT("%.0f%%"),S.hp),282,H-140,19,Hull,1);
        Box(56,H-101,226,5,Slate);Box(56,H-101,2.26f*S.hp,5,Hull);
        Box(56,H-85,226,3,Slate);Box(56,H-85,226*S.power,3,Amber);
        Text(S.fast?TEXT("BOOST"):S.foot?TEXT("SUIT"):TEXT("HULL    /    POWER"),56,H-72,15,Paper);
    }
    if(P->bMap){
        Box(0,0,W,H,Shade(Night,.945f));
        Brand(62,46);
        Text(P->SectorName(Sector).ToUpper(),W-65,45,21,Cyan,1);
        Text(TEXT("Tactical map"),76,Y-312,48);
        Text(Watch?TEXT("Choose a pilot to follow"):F.battle?TEXT("Select another pilot to approach"):TEXT("Pick a waypoint for flight assist"),76,Y-244,21,Paper);
        if(!F.battle&&!Launch&&!Watch){
            Text(FString::Printf(TEXT("SURVEY    %d / 5      %s"),S.stage%5,*P->PortName(F.target(S))),76,Y-215,15,Cyan);
        }
        float List=Y-193;
        if(!Launch&&!F.battle&&!Watch)for(int n=0;n<5;++n){
            Button(140+n,76,List,382,44,P->PortName(n)+TEXT("     ")+Dist((S.p-P->LocalScene.port(n)).len()),false,n==Goal);List+=51;
        }
        for(int n=0;n<4;++n)if((n!=P->Seat)&&P->Render[n].live&&!Launch){
            auto& Other=P->Render[n];
            Button(150+n,76,List,382,44,P->Callsign(n)+TEXT("     ")+Dist((Other.p-S.p).len()),false,n==S.guide-5);
            List+=51;
        }
        if(Launch)Text(TEXT("Radar becomes available in orbit."),76,List+16,20,Paper);
        Button(1,76,H-115,382,55,TEXT("Return to flight"),true);
        Text(TEXT("M    Close       /       G    Flight assist"),W-70,H-77,19,Paper,1);
    }
    if(!Launch&&(!P->bCockpit||P->bMap||F.battle)){
        bool Big=P->bMap;
        float R=Big?290:90;
        const float A=Big?W*.658f:W-46-R,B=Big?Y-17:H-62-R;
        const float Reach=Big?(Sector==apo::Station?58:F.battle?850:4080):F.battle?850:Sector==apo::Station?58:1350;
        Box(A-R-12,B-R-12,2*R+24,2*R+51,Shade(Night,.72));
        for(int i=1;i<=3;i++)Cycle(A,B,i*R/3,Shade(Paper,.31),64);
        Line(A-R,B,A+R,B,Shade(Paper,.24));Line(A,B-R,A,B+R,Shade(Paper,.24));
        auto Mark=[&](apo::V Place,FString Label,FLinearColor Color,float Size,int Code){
            auto Offset=Place-S.p;
            const float Forward=Offset.dot(apo::aim(S.yaw));
            const float Across=Offset.dot(apo::aim(S.yaw+90));
            float Gain=R/FMath::Max(Reach,std::hypot(Forward,Across)*1.03f);
            float TX=A+Gain*Across,TY=B-Gain*Forward;
            Box(TX-Size,TY-Size,Size*2,Size*2,Color);
            if(Big){
                Text(Label,TX,TY-24,16,Color,.5);
                if(Code>0){
                    P->Buttons.Add({FVector2D((TX-40)*Scale,(TY-24)*Scale),FVector2D(80*Scale,41*Scale),Code});
                    if(FMath::Abs(MouseX-TX)<=40&&FMath::Abs(MouseY-TY+4)<21)Cycle(TX,TY,11,Cyan,4);
                }
            }
        };
        if(F.chase.active)Mark(apo::NightRun::at(F.chase.along),TEXT("Courier"),Amber,6,0);
        else if(!F.battle)for(int j=0;j<5;j++)if(Big||Goal==j)Mark(P->LocalScene.port(j),P->PortName(j),j==Goal?Cyan:Paper,4,Watch?0:140+j);
        for(int j=0;j<4;j++)if(j!=Id&&F.ships[j].live&&F.ships[j].dead<=0)Mark(P->Render[j].p,P->Callsign(j),F.battle?Amber:White,5,150+j);
        Line(A-6,B+6,A,B-7,White,2);Line(A,B-7,A+6,B+6,White,2);
        Text(Big?TEXT("M    Close radar"):TEXT("M    Radar"),A,B+R+12,16,Paper,.5);
    }
    FString Main,Guide;
    if(!F.battle){
        Main=P->PortName(Goal)+TEXT("    /    ")+Dist(Distance);
        if(AtGoal)Guide=Speed>(Sector==apo::Orbit?36.f:14.f)?TEXT("SPACE    Slow down to scan"):TEXT("F    Scan beacon");
        else if(S.foot&&Sector!=apo::Station)Guide=TEXT("F    Board when near your craft");
        else if(Sector==apo::Station)Guide=TEXT("W S    Move      A D    Turn      E Q    Float");
        else if(apo::surface(Sector)&&Speed<10&&S.p.z-P->LocalScene.floor(S.p)<6)Guide=TEXT("F    Park and walk       W    Drive");
        else Guide=TEXT("W   Thrust     A D   Turn     E Q   Climb / dive     G   Assist");
        if(AtGoal&&Goal!=F.target(S))Guide=TEXT("Waypoint reached    /    M   Select another destination");
        if(AtGoal&&Goal==F.target(S)&&Speed<(Sector==apo::Orbit?36.f:14.f)){
            static const TCHAR* Steps[]={TEXT("F    Pick up the flight recorder"),TEXT("F    Recover the telemetry"),TEXT("F    Decode the distress signal"),TEXT("F    Relay the coordinates"),TEXT("F    Deliver the rescue data")};
            Guide=Steps[S.stage%5];
        }
        if(Sector==apo::Orbit&&Speed<40&&P->bDirector){
            if((S.p-P->LocalScene.port(0)).len()<52)Guide=TEXT("F    Scan       X    Dock and enter ISS");
            if((S.p-P->LocalScene.port(4)).len()<52)Guide=TEXT("F    Scan       X    Descend to Mars");
        }
    }else{
        Main=TEXT("First to 10");
        Guide=TEXT("SHIFT    Boost       CLICK    Fire       SPACE    Brake");
    }
    if(Launch){
        Main=F.countdown?(F.elapsed<3?FString::Printf(TEXT("T - %02d"),FMath::CeilToInt(3-F.elapsed)):FString::Printf(TEXT("Altitude     %s"),*Dist(S.p.z))):TEXT("Ready for liftoff");
        Guide=F.countdown?TEXT("C    Switch camera       K    Skip to orbit"):TEXT("SPACE    Launch       B    Choose rocket");
    }
    if(S.guide>=0){
        Main=S.guide<5?P->PortName(S.guide)+TEXT("    /    ")+Dist(Distance):FString(TEXT("Intercept    /    "))+P->Callsign(S.guide-5);
        Guide=TEXT("FLIGHT ASSIST    /    G or manual input to disengage");
    }
    if(Watch)Guide=TEXT("LEFT / RIGHT    Cycle pilots       F    Join or leave queue");
    if(S.dead>0)Main=FString::Printf(TEXT("Hull lost     /     Returning in %d"),FMath::CeilToInt(S.dead));
    if(F.intermission>0&&F.winner>=0)Main=FString::Printf(TEXT("%s wins    /    Next round in %d"),*P->Callsign(F.winner),FMath::CeilToInt(F.intermission));
    if(F.intermission>0&&F.winner<0)Main=FString::Printf(TEXT("Draw    /    Next round in %d"),FMath::CeilToInt(F.intermission));
    if(F.intermission>0&&!Watch&&!P->bStream)Guide=TEXT("T    Share result       TAB    Navigation");
    if(P->MessageFor>0)Main=P->Message;
    if(!Watch&&!F.battle&&!Launch&&!S.foot&&S.guide<0&&!AtGoal&&F.elapsed>17&&Goal==F.target(S))
        Main=FString::Printf(TEXT("%d / 5    %s"),1+S.stage%5,*Main);
    if(!P->bMap){
        if(F.chase.active){
            const auto& Run=F.chase;
            const auto Lead=apo::NightRun::at(Run.along);
            const float Above=Lead.z-S.p.z;
            const TCHAR* Cue=Above>15?TEXT("Climb"):Above< -15?TEXT("Dive"):TEXT("Follow");
            Main=FString::Printf(TEXT("%d / 3    %s    %d / 9 s    Link %d%%"),Run.leg+1,Cue,int(Run.scan),FMath::RoundToInt(100*Run.link));
            Guide=S.guide>=0?TEXT("G   Manual control    /    F   Host ends chase"):TEXT("A D   Steer     E Q   Altitude     G   Assist     F   End");
            if(S.dead>0)Main=TEXT("Hull lost    /    Rejoining the chase");
            if(Run.outcome){
                Main=Run.outcome>0?TEXT("Transmission recovered"):TEXT("Courier lost");
                Guide=TEXT("Returning to free flight");
            }
        }
        const bool TopDeck=P->bCockpit&&!Watch&&!F.battle;
        const float Baseline=TopDeck?28.f:H-129.f;
        const bool Brief=F.elapsed<20||Launch||P->MessageFor>0||AtGoal||Watch||S.dead>0;
        const bool Hint=F.chase.active||S.guide>=0||F.elapsed<16||Launch||AtGoal||S.foot||Watch;
        Box(X-272,Baseline,544,Hint?98:45,Shade(Night,.69));
        Text(Main,X,Baseline+7,24,S.dead?Amber:White,.5);
        if(Hint){
            Text(Guide,X,Baseline+40,17,Cyan,.5);
            Text(TEXT("TAB    Navigation        C    Camera        J    Controls        H    Hide"),X,Baseline+68,15,Paper,.5);
        }else if(!Brief)Text(TEXT("TAB   Navigation"),X,Baseline+54,16,Paper,.5);
    }
}
