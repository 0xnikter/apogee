#include "ApogeeGame.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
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
    auto Text=[&](const FString& Str,float A,float B,float Size,FLinearColor Color=White,float Align=0.f,bool Shadow=true){
        UFont* Font=GEngine->GetLargeFont();
        float Width=0,Height=0;GetTextSize(Str,Width,Height,Font,1.f);
        const float Zoom=Size*Scale/FMath::Max(1.f,Height);
        FCanvasTextItem Item(FVector2D(FMath::RoundToFloat(A*Scale-Align*Width*Zoom),FMath::RoundToFloat(B*Scale)),FText::FromString(Str),Font,Color);
        Item.Scale=FVector2D(Zoom,Zoom);
        if(Shadow)Item.EnableShadow(FLinearColor(0,0,0,.7),FVector2D(1,1));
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
        Box(A,B,Width,Height,Light?(Over?White:Cyan):Selected?FLinearColor(.025,.16,.18,.96):Slate);
        if(Selected)Box(A,B,3,Height,Cyan);
        Text(Label,A+18,B+(Height-22)/2,22,Light?Night:White,0,false);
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
    auto Title=[&](float A,float B){
        auto Segment=[&](int Glyph,float X0,float Y0,float X1,float Y1,FLinearColor Ink=White){
            Line(A+Glyph*74+X0,B+Y0,A+Glyph*74+X1,B+Y1,Ink,6.1f);
        };
        Segment(0,0,57,27,0);Segment(0,25,0,53,57);Segment(0,13,44,55,31,Cyan);
        Segment(1,2,57,2,0);Segment(1,0,2,41,2);Segment(1,39,2,51,13);
        Segment(1,50,12,50,24);Segment(1,51,23,41,33);Segment(1,43,32,1,32);
        for(int J:{2,3}){
            Segment(J,10,2,44,2);Segment(J,9,2,1,12);Segment(J,2,11,2,46);
            Segment(J,1,45,11,55);Segment(J,10,54,44,54);
            Segment(J,43,55,53,45);Segment(J,52,47,52,J==2?11:29);
            if(J==2)Segment(J,53,12,43,1);else Segment(J,55,29,30,29,Cyan);
        }
        for(int J:{4,5}){
            Segment(J,0,2,51,2);Segment(J,3,1,3,55);Segment(J,0,54,51,54);
            Segment(J,3,28,40,28);
        }
    };
    auto Vehicle=[&](int Model)->FString{
        static const TCHAR* Names[]={TEXT("Kestrel"),TEXT("Vesper"),TEXT("Atlas")};
        static const TCHAR* Rockets[]={TEXT("Falcon 9"),TEXT("SLS"),TEXT("Soyuz")};
        return Sector==apo::Launch?Rockets[Model]:Names[Model];
    };
    const FString Active=FString::Printf(TEXT("%d / 4   PILOTS     %d   WAITING"),P->Active,P->Waiting);
    const FString Profile=FString::Printf(TEXT("RANK %02d    /    %d XP"),1+P->TotalXP/500,P->TotalXP);
    const bool Home=P->PageId==1;
    if(P->PageId&&P->PageId!=7){
        const float Top=Y-315,Left=78,Width=408;
        for(int i=0;i<200;i++){
            float Frac=i/200.f;
            const int From=Canvas->SizeX*i/200,To=Canvas->SizeX*(i+1)/200;
            const float Fade=FMath::SmoothStep(.1f,Home?.63f:.76f,Frac);
            DrawRect(Shade(Night,.965f-.95f*Fade),From,0,To-From,Canvas->SizeY);
        }
        Box(0,0,W,13,Night);Box(0,H-13,W,13,Night);
        if(!Home)Brand(Left,43);
        Text(Profile,W-65,44,18,Paper,1);
        Text(Active,W-65,72,17,Cyan,1);
        if(Home){
            Text(TEXT("O R B I T A L      F L I G H T      S Y S T E M S"),Left+4,Top+35,16,Cyan);
            Title(Left+5,Top+91);
            Text(TEXT("From the launchpad to the outer frontier."),Left+4,Top+184,23,Paper);
            Button(104,Left,Top+266,Width,68,TEXT("Start at Cape Canaveral"),true);
            Button(1,Left,Top+345,Width,57,TEXT("Fly now"));
            Button(2,Left,Top+411,Width,57,TEXT("Choose a destination"));
            Button(26,Left,Top+477,Width,57,TEXT("Multiplayer"));
            Button(3,Left,Top+546,198,54,TEXT("Hangar"));
            Button(4,Left+210,Top+546,198,54,TEXT("Controls"));
            Text(P->SectorName(Sector).ToUpper()+TEXT("    /    ")+Vehicle(S.model).ToUpper(),W-65,H-89,19,White,1);
            Text(TEXT("@0xnick__"),W-65,H-59,17,Paper,1);
        }else if(P->PageId==2){
            Text(TEXT("Navigation"),Left,Top,54);
            Text(P->bDirector?TEXT("Choose where to fly next"):TEXT("Only your host can change sectors"),Left,Top+69,23,Paper);
            static const TCHAR* Sites[]={TEXT("Caldera     /     Dune runner"),TEXT("Meridian     /     City flight"),TEXT("Pelagos     /     Submersible"),
                TEXT("Earth orbit     /     Free flight"),TEXT("Cape Canaveral     /     Launch"),TEXT("ISS     /     Explore inside"),TEXT("Mars     /     Red frontier")};
            int n=0;
            for(int j:{4,3,5,0,1,2,6})Button(100+j,Left,Top+117+n++*59,Width,52,Sites[j],false,Sector==j);
            Button(1,Left,Top+553,Width,56,TEXT("Return to flight"),true);
            Button(3,Left+Width+32,Top+117,264,52,TEXT("Hangar"));
            Button(26,Left+Width+32,Top+176,264,52,TEXT("Multiplayer"));
            Button(4,Left+Width+32,Top+235,264,52,TEXT("Controls"));
            Button(5,Left+Width+32,Top+294,264,52,TEXT("Main menu"));
            Button(27,Left+Width+32,Top+353,264,52,TEXT("Quit"));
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
            Text(TEXT("Choose your craft and tune its handling."),Left,Top+70,21,Paper);
            for(int n=0;n<3;n++)Button(10+n,Left,Top+115+n*68,Width,58,Vehicle(n),false,P->Selection==n);
            static const TCHAR* PaintNames[]={TEXT("Glacier"),TEXT("Flare"),TEXT("Ion"),TEXT("Graphite"),TEXT("Copper"),TEXT("Lagoon"),TEXT("Orchid")};
            static const TCHAR* Tunes[]={TEXT("Balanced"),TEXT("Agile"),TEXT("High speed"),TEXT("Endurance")};
            Button(13,Left,Top+341,Width,58,FString(TEXT("Paint    /    "))+PaintNames[P->Paint]);
            Button(14,Left,Top+410,Width,58,FString(TEXT("Handling    /    "))+Tunes[P->Handling]);
            Button(1,Left,Top+504,Width,61,TEXT("Fly this craft"),true);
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
        }else if(P->PageId==6){
            Text(TEXT("Join a pilot"),Left,Top+50,54);
            Text(TEXT("Enter the host's local IPv4 address."),Left,Top+132,23,Paper);
            Box(Left,Top+189,Width,68,Night);
            Text(P->HostAddress+TEXT("_"),Left+16,Top+205,32,Cyan);
            Button(31,Left,Top+288,Width,58,TEXT("Connect"),true);
            Button(26,Left,Top+358,Width,58,TEXT("Back"));
        }else{
            Text(TEXT("Multiplayer"),Left,Top,53);
            Text(Active,Left,Top+75,19,Cyan);
            Button(7,Left,Top+122,Width,60,TEXT("Host a LAN match"),true);
            Button(123,Left,Top+195,Width,54,TEXT("Orbital skirmish"));
            Button(121,Left,Top+258,Width,54,TEXT("Meridian skirmish"));
            Button(120,Left,Top+321,Width,54,TEXT("Caldera skirmish"));
            Button(8,Left,Top+384,Width,54,P->Seat>=0||P->Position?TEXT("Spectate only"):TEXT("Join queue"));
            Button(30,Left,Top+448,Width,54,TEXT("Join by IP"));
            Text(TEXT("Bots fill empty seats. Pilots rotate after each round."),Left,Top+569,20,Paper);
            Text(TEXT("Host and join on the same local network."),Left,Top+599,20,Paper);
        }
        Text(Home?TEXT("ENTER    Quick flight      /      V    Audio"):TEXT("TAB    Close      /      V    Audio"),Left,H-62,17,Paper);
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
    Text(Active,W-43,69,16,Cyan,1);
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
    if(!Launch&&!F.battle&&!S.dead){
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
        if(!F.battle)for(int j=0;j<5;j++)if(Big||Goal==j)Mark(P->LocalScene.port(j),P->PortName(j),j==Goal?Cyan:Paper,4,Watch?0:140+j);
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
    if(P->MessageFor>0)Main=P->Message;
    if(!Watch&&!F.battle&&!Launch&&!S.foot&&S.guide<0&&!AtGoal&&F.elapsed>17&&Goal==F.target(S))
        Main=FString::Printf(TEXT("%d / 5    %s"),1+S.stage%5,*Main);
    if(!P->bMap){
        const bool TopDeck=P->bCockpit&&!Watch&&!F.battle;
        const float Baseline=TopDeck?28.f:H-129.f;
        const bool Brief=F.elapsed<20||Launch||P->MessageFor>0||AtGoal||Watch||S.dead>0;
        const bool Hint=S.guide>=0||F.elapsed<16||Launch||AtGoal||S.foot||Watch;
        Box(X-272,Baseline,544,Hint?98:45,Shade(Night,.69));
        Text(Main,X,Baseline+7,24,S.dead?Amber:White,.5);
        if(Hint){
            Text(Guide,X,Baseline+40,17,Cyan,.5);
            Text(TEXT("TAB    Navigation        C    Camera        J    Controls        H    Hide"),X,Baseline+68,15,Paper,.5);
        }else if(!Brief)Text(TEXT("TAB   Navigation"),X,Baseline+54,16,Paper,.5);
    }
}
