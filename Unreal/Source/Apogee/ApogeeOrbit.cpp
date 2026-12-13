#include "ApogeeOrbit.h"

#include "ApogeeMaterials.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SceneComponent.h"
#include "Engine/Texture.h"
#include "Engine/Texture2D.h"
#include "TextureResource.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"

namespace ApogeeOrbitDetail
{
using V = FVector;
using C = FLinearColor;
using UV = FVector2D;

constexpr double Circle = 6.283185307179586;
constexpr double Half = Circle * 0.5;
constexpr double Quarter = Circle * 0.25;
const V X(1,0,0), Y(0,1,0), Z(0,0,1), O(0,0,0);
const V Sun = V(1.0,0.61,0.32).GetSafeNormal();

static C Paint(uint32 Hex, float Light = 0.f)
{
    C Result = C::FromSRGBColor(FColor(uint8(Hex >> 16), uint8(Hex >> 8), uint8(Hex), 255));
    Result.A = Light;
    return Result;
}

static C Mix(const C& A, const C& B, double T)
{
    const float S = float(FMath::Clamp(T,0.0,1.0));
    return A * (1.f-S) + B * S;
}

static C Value(C A, double Factor)
{
    A.R *= float(Factor);
    A.G *= float(Factor);
    A.B *= float(Factor);
    return A;
}

const C White = Paint(0xe4e9ec), Porcelain = Paint(0xc9d1d6), Ivory = Paint(0xdcd6bf);
const C Nickel = Paint(0x929da9), Iron = Paint(0x536171), Basalt = Paint(0x273446);
const C Black = Paint(0x101b28), Window = Paint(0x12283b), Brass = Paint(0xb28a4c);
const C Foil = Paint(0xf1b457), Orange = Paint(0xff6929), Red = Paint(0xb91d28);
const C Cold = Paint(0x63eaff,.7f), Warm = Paint(0xff983a,.65f), Pearl = Paint(0xe0f3ff,.5f);
const C Green = Paint(0x49ffb2,.66f), Ruby = Paint(0xff4131,.69f), Violet = Paint(0xc68cff,.74f);

static double Dot(const V& A, const V& B) { return V::DotProduct(A,B); }
static V Cross(const V& A, const V& B) { return V::CrossProduct(A,B); }
static V Plane(const V& A, const V& B, double Angle)
{
    return A * FMath::Cos(Angle) + B * FMath::Sin(Angle);
}
static V Globe(double Longitude, double Latitude)
{
    return Plane(X,Y,Longitude) * FMath::Cos(Latitude) + Z * FMath::Sin(Latitude);
}
static void Frame(const V& N, V& U, V& W)
{
    U = Cross(FMath::Abs(N.Z) > .95 ? Y : Z,N).GetSafeNormal();
    W = Cross(N,U).GetSafeNormal();
}

// Each batch has a single material and a local pivot. Atlas coordinates on
// untextured panels are in metres, so the same mesh can use a tiled finish.
struct FBatch
{
    TArray<V> P, N;
    TArray<UV> UVs;
    TArray<C> Colours;
    TArray<int32> I;

    int32 Point(const V& Pos, const V& Normal, const C& Tint, const UV& Tex)
    {
        const int32 Index = P.Add(Pos);
        N.Add(Normal);
        Colours.Add(Tint);
        UVs.Add(Tex);
        return Index;
    }

    // UE renders clockwise faces. Check every patch against the requested
    // outward normal, including the inside of a module and the celestial dome.
    void Triangle(int32 A, int32 B, int32 D, const V& Out)
    {
        const V Axis = Cross(P[B]-P[A],P[D]-P[A]);
        if (Axis.SizeSquared() < 1.e-13) return;
        I.Add(A);
        if (Dot(Axis,Out) > 0) { I.Add(D); I.Add(B); }
        else { I.Add(B); I.Add(D); }
    }

    void Cell(int32 A, int32 B, int32 D, int32 E, const V& Out)
    {
        Triangle(A,B,D,Out);
        Triangle(A,D,E,Out);
    }

    void Face(const V& A,const V& B,const V& D,const V& E,const V& Out,const C& Tint)
    {
        const V Normal = Out.GetSafeNormal();
        const double L = (B-A).Size()*.01;
        const double H = (E-A).Size()*.01;
        const int32 K = Point(A,Normal,Tint,UV(0,0));
        Point(B,Normal,Tint,UV(L,0));
        Point(D,Normal,Tint,UV(L,H));
        Point(E,Normal,Tint,UV(0,H));
        Cell(K,K+1,K+2,K+3,Normal);
    }

    void Panel(V Centre,V U,V W,V Out,const C& Tint)
    {
        Face(Centre-U-W,Centre+U-W,Centre+U+W,Centre-U+W,Out,Tint);
    }

    // U, W and H are half-axes, not Euler angles.
    void Solid(V Centre,V U,V W,V H,const C& Tint)
    {
        Panel(Centre+U,W,H, U,Tint); Panel(Centre-U,W,H,-U,Tint);
        Panel(Centre+W,U,H, W,Tint); Panel(Centre-W,U,H,-W,Tint);
        Panel(Centre+H,U,W, H,Tint); Panel(Centre-H,U,W,-H,Tint);
    }

    void Box(V Centre,V Size,const C& Tint)
    {
        Solid(Centre,X*(Size.X*.5),Y*(Size.Y*.5),Z*(Size.Z*.5),Tint);
    }

    void Beam(V A,V B,double Width,double Height,const C& Tint)
    {
        V U,W;
        const V Direction = (B-A).GetSafeNormal();
        Frame(Direction,U,W);
        Solid((A+B)*.5,(B-A)*.5,U*(Width*.5),W*(Height*.5),Tint);
    }

    void Tube(V A,V B,double RA,double RB,const C& Tint,int32 Count=16,bool Caps=true)
    {
        const double Length = (B-A).Size();
        if (Length < .001) return;
        const V Direction = (B-A)/Length;
        V U,W;
        Frame(Direction,U,W);
        for (int32 J=0; J<=Count; ++J)
        {
            const double T = double(J)/Count;
            const V Radial = Plane(U,W,Circle*T);
            const V Normal = (Radial + Direction*((RA-RB)/Length)).GetSafeNormal();
            const int32 K = Point(A+Radial*RA,Normal,Tint,UV(T*Circle*RA*.01,0));
            Point(B+Radial*RB,Normal,Tint,UV(T*Circle*RB*.01,Length*.01));
            if (J>0) Cell(K-2,K,K+1,K-1,Normal);
        }
        if (!Caps) return;
        for (int32 Side=0; Side<2; ++Side)
        {
            const V Normal = Side ? Direction : -Direction;
            const V Base = Side ? B : A;
            const double R = Side ? RB : RA;
            if (R < .01) continue;
            const int32 K = Point(Base,Normal,Tint,UV(.5,.5));
            for (int32 J=0; J<=Count; ++J)
            {
                const double T = Circle*J/Count;
                Point(Base+Plane(U,W,T)*R,Normal,Tint,UV(.5+.5*FMath::Cos(T),.5+.5*FMath::Sin(T)));
                if (J>0) Triangle(K,K+J,K+J+1,Normal);
            }
        }
    }

    void Rod(V A,V B,double R,const C& Tint,int32 Count=8)
    {
        Tube(A,B,R,R,Tint,Count,false);
    }

    void Band(V Centre,V Axis,double Inner,double Outer,double Depth,const C& Tint,
              int32 Count=32,double Start=0,double Span=Circle)
    {
        const V D=Axis.GetSafeNormal();
        V U,W;
        Frame(D,U,W);
        const V H=D*(Depth*.5);
        for (int32 J=0; J<Count; ++J)
        {
            const V A=Plane(U,W,Start+Span*J/Count);
            const V B=Plane(U,W,Start+Span*(J+1)/Count);
            const V P0=Centre+A*Inner, P1=Centre+A*Outer, P2=Centre+B*Outer, P3=Centre+B*Inner;
            Face(P0+H,P1+H,P2+H,P3+H,D,Tint);
            if (Depth<=0) continue;
            Face(P0-H,P1-H,P2-H,P3-H,-D,Tint);
            Face(P1-H,P2-H,P2+H,P1+H,A+B,Tint);
            Face(P0-H,P3-H,P3+H,P0+H,-A-B,Tint);
            if (Span<Circle-.0001)
            {
                if (J==0) Face(P0-H,P1-H,P1+H,P0+H,Cross(A,D),Tint);
                if (J==Count-1) Face(P3-H,P2-H,P2+H,P3+H,Cross(D,B),Tint);
            }
        }
    }

    void Torus(V Centre,V Axis,double R,double Width,const C& Tint,int32 Steps=28,int32 Sides=8)
    {
        const V D=Axis.GetSafeNormal();
        V U,W;
        Frame(D,U,W);
        for (int32 I0=0; I0<=Steps; ++I0)
        {
            const V Radial=Plane(U,W,Circle*I0/Steps);
            for (int32 J=0; J<=Sides; ++J)
            {
                const V Normal=Plane(Radial,D,Circle*J/Sides);
                const int32 K=Point(Centre+R*Radial+Width*Normal,Normal,Tint,
                                    UV(Circle*R*.01*I0/Steps,Circle*Width*.01*J/Sides));
                if (I0&&J) Cell(K-Sides-2,K-Sides-1,K,K-1,Normal);
            }
        }
    }

    template<typename Shade>
    void Sphere(V Centre,V Radii,int32 Steps,int32 Rings,bool Inward,Shade Colour,double Offset=0,
                const FQuat& Orientation=FQuat::Identity)
    {
        for(int32 J=0; J<=Rings; ++J)
        {
            const double V0=double(J)/Rings;
            const double Lat=Quarter-Half*V0;
            for(int32 K=0; K<=Steps; ++K)
            {
                const double U0=double(K)/Steps;
                const V D=Orientation.RotateVector(Globe(Circle*U0,Lat));
                V Normal=V(D.X/Radii.X,D.Y/Radii.Y,D.Z/Radii.Z).GetSafeNormal(1.e-25);
                if(Inward) Normal=-Normal;
                const int32 L=Point(Centre+Radii*D,Normal,Colour(D),UV(U0+Offset,V0));
                if(J&&K) Cell(L-Steps-2,L-Steps-1,L,L-1,Normal);
            }
        }
    }

    void Ball(V Centre,V Radii,const C& Tint,int32 Steps=20,int32 Rings=12)
    {
        Sphere(Centre,Radii,Steps,Rings,false,[Tint](const V&){return Tint;});
    }

    // Facing the viewer: the right and up directions orient both the decal
    // and the small stencilled characters on hulls and instrument panels.
    void Sign(V Centre,V Right,V Up,double Height,const TCHAR* Word,const C& Tint)
    {
        static constexpr uint8 Glyphs[][7] = {
            {14,17,17,31,17,17,17},{30,17,17,30,17,17,30},{15,16,16,16,16,16,15},
            {30,17,17,17,17,17,30},{31,16,16,30,16,16,31},{31,16,16,30,16,16,16},
            {15,16,16,19,17,17,15},{17,17,17,31,17,17,17},{31,4,4,4,4,4,31},
            {7,2,2,2,2,18,12},{17,18,20,24,20,18,17},{16,16,16,16,16,16,31},
            {17,27,21,21,17,17,17},{17,25,25,21,19,19,17},{14,17,17,17,17,17,14},
            {30,17,17,30,16,16,16},{14,17,17,17,21,18,13},{30,17,17,30,20,18,17},
            {15,16,16,14,1,1,30},{31,4,4,4,4,4,4},{17,17,17,17,17,17,14},
            {17,17,17,17,17,10,4},{17,17,17,21,21,21,10},{17,17,10,4,10,17,17},
            {17,17,10,4,4,4,4},{31,1,2,4,8,16,31},
            {14,17,19,21,25,17,14},{4,12,4,4,4,4,14},{14,17,1,2,4,8,31},
            {30,1,1,14,1,1,30},{2,6,10,18,31,2,2},{31,16,16,30,1,1,30},
            {14,16,16,30,17,17,14},{31,1,2,4,8,8,8},{14,17,17,14,17,17,14},
            {14,17,17,15,1,1,14},{0,0,0,31,0,0,0}
        };
        const V Normal=Cross(Up,Right);
        const double Pixel=Height/7.0;
        const int32 Length=FCString::Strlen(Word);
        for(int32 L=0; L<Length; ++L)
        {
            const TCHAR Ch=Word[L];
            int32 Index=-1;
            if (Ch>='A'&&Ch<='Z') Index=Ch-'A';
            if (Ch>='0'&&Ch<='9') Index=26+Ch-'0';
            if (Ch=='-') Index=36;
            if (Index<0) continue;
            for(int32 Row=0; Row<7; ++Row)
            {
                const uint8 Bits=Glyphs[Index][Row];
                for(int32 Col=0; Col<5;)
                {
                    if(!(Bits & (16>>Col))) { ++Col; continue; }
                    const int32 Begin=Col++;
                    while (Col<5 && (Bits & (16>>Col))) ++Col;
                    const double U0=L*6.0+(Begin+Col)*.5-(Length*6.0-1.0)*.5;
                    Panel(Centre+Right*(U0*Pixel)+Up*((3-Row)*Pixel),
                        Right*((Col-Begin)*Pixel*.5),Up*(Pixel*.505),Normal,Tint);
                }
            }
        }
    }
};
}

struct FApogeeOrbitBuilder
{
    using FBatch = ApogeeOrbitDetail::FBatch;
    using V = FVector;
    using C = FLinearColor;
    AApogeeOrbit& World;
    UMaterialInterface* Surface;
    UMaterialInterface* Coating;
    UMaterialInterface* Unlit;
    UMaterialInterface* Veil;
    UMaterialInterface* Haze;

    explicit FApogeeOrbitBuilder(AApogeeOrbit& InWorld) : World(InWorld)
    {
        Surface = ApogeeMaterials::Load(TEXT("M_Surface"));
        Coating = ApogeeMaterials::Load(TEXT("M_Craft"));
        Unlit = ApogeeMaterials::Load(TEXT("M_Exhaust"));
        Veil = ApogeeMaterials::Load(TEXT("M_Veil"));
        Haze = ApogeeMaterials::Load(TEXT("M_Haze"));
        if (!Surface) Surface = LoadObject<UMaterialInterface>(nullptr,
            TEXT("/Engine/EngineDebugMaterials/VertexColor.VertexColor"));
        if (!Surface) Surface = UMaterial::GetDefaultMaterial(MD_Surface);
    }

    template<typename T>
    T* Part(USceneComponent* Parent=nullptr)
    {
        T* Item=NewObject<T>(&World);
        Item->SetMobility(EComponentMobility::Movable);
        Item->SetupAttachment(Parent ? Parent : World.GetRootComponent());
        World.Pieces.Add(Item);
        return Item;
    }

    USceneComponent* Pivot(V Pos,USceneComponent* Parent=nullptr)
    {
        USceneComponent* Item=Part<USceneComponent>(Parent);
        Item->SetRelativeLocation(Pos);
        Item->RegisterComponent();
        return Item;
    }

    UMaterialInstanceDynamic* Finish(UMaterialInterface* Base,float Metal,float Roughness,
                                    float Emission=0.f,const TCHAR* Image=nullptr)
    {
        UMaterialInstanceDynamic* Mat=UMaterialInstanceDynamic::Create(Base?Base:Surface,&World);
        if (!Mat) return nullptr;
        Mat->SetVectorParameterValue(TEXT("Tint"),C::White);
        Mat->SetScalarParameterValue(TEXT("Metallic"),Metal);
        Mat->SetScalarParameterValue(TEXT("Roughness"),Roughness);
        Mat->SetScalarParameterValue(TEXT("Emission"),Emission);
        if (Image)
        {
            const FString Path=FString::Printf(TEXT("/Game/Apogee/%s.%s"),Image,Image);
            if (UTexture2D* Map=LoadObject<UTexture2D>(nullptr,*Path))
                Mat->SetTextureParameterValue(TEXT("Albedo"),Map);
        }
        return Mat;
    }

    UProceduralMeshComponent* Upload(const FBatch& Data,UMaterialInterface* Mat,
                                    USceneComponent* Parent=nullptr,bool Shadows=true)
    {
        if (Data.I.Num()==0) return nullptr;
        UProceduralMeshComponent* Item=Part<UProceduralMeshComponent>(Parent);
        Item->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Item->SetGenerateOverlapEvents(false);
        Item->SetCanEverAffectNavigation(false);
        Item->SetCastShadow(Shadows);
        TArray<FProcMeshTangent> Tangents;
        Tangents.Reserve(Data.N.Num());
        for(const V& Normal: Data.N)
        {
            const V Ref=FMath::Abs(Normal.Z)>.95 ? V(0,1,0) : V(0,0,1);
            Tangents.Emplace(V::CrossProduct(Ref,Normal).GetSafeNormal(),false);
        }
        Item->CreateMeshSection_LinearColor(0,Data.P,Data.I,Data.N,Data.UVs,Data.Colours,Tangents,false,false);
        Item->SetMaterial(0,Mat?Mat:Surface);
        Item->RegisterComponent();
        return Item;
    }

    void Directional(const V& TowardSun,C Hue,float Lux,bool Shadows)
    {
        UDirectionalLightComponent* Lamp=Part<UDirectionalLightComponent>();
        Lamp->SetRelativeRotation((-TowardSun).Rotation());
        Lamp->SetIntensity(Lux);
        Lamp->SetLightColor(Hue);
        Lamp->SetCastShadows(Shadows);
        Lamp->RegisterComponent();
    }

    void LampAt(V Position,C Hue,float Intensity,float Reach)
    {
        UPointLightComponent* Lamp=Part<UPointLightComponent>();
        Lamp->SetRelativeLocation(Position);
        Lamp->SetIntensity(Intensity);
        Lamp->SetLightColor(Hue);
        Lamp->SetAttenuationRadius(Reach);
        Lamp->SetCastShadows(false);
        Lamp->RegisterComponent();
    }

    int32 Block(V A,V B,double Radius)
    {
        return World.Barriers.Add(FApogeeOrbitBarrier{A,B,Radius});
    }

    void BoxBlock(V Centre,V Size)
    {
        World.Buildings.Emplace(Centre-Size*.5,Centre+Size*.5);
    }

    void Space(bool Interior);
    void Station();
    void Roadster();
    void Train();
    void Citadel();
    void Gateway();
    void Launch();
    void Inside();
};

namespace ApogeeOrbitDetail
{
// Smooth concentric gradients, used for the sun's corona, scattered light,
// window reflections and the optically thin material around the gate.
static void Disc(FBatch& Mesh,V Centre,V U,V W,const C& Hue,int32 Segments=32,double Falloff=2.0)
{
    const V Normal=Cross(U,W).GetSafeNormal();
    constexpr int32 Rings=7;
    for(int32 J=0;J<=Rings;++J)
    {
        const double R=double(J)/Rings;
        C Tone=Hue;
        Tone.A*=float(FMath::Pow(1.-R*R,Falloff));
        for(int32 K=0;K<=Segments;++K)
        {
            const double T=Circle*K/Segments;
            const int32 L=Mesh.Point(Centre+Plane(U,W,T)*R,Normal,Tone,
                                     UV(.5+.5*R*FMath::Cos(T),.5+.5*R*FMath::Sin(T)));
            if(J&&K) Mesh.Cell(L-Segments-2,L-Segments-1,L,L-1,Normal);
        }
    }
}

static void SunDisk(FBatch& Solid,FBatch& Air,V Direction,double Distance,double Size)
{
    const V N=Direction.GetSafeNormal();
    V U,W;
    Frame(N,U,W);
    const V Centre=N*Distance;
    Solid.Ball(Centre,V(Size),Paint(0xffefd7,1),28,16);
    Disc(Air,Centre-N*Size,U*(Size*19),W*(Size*19),Paint(0xff9752,.19f),52,3.8);
    Disc(Air,Centre-N*Size,U*(Size*6),W*(Size*6),Paint(0xffcd86,.51f),52,2.4);
    Disc(Air,Centre-N*Size,U*(Size*1.83),W*(Size*1.83),Paint(0xffecd4,.9f),52,1.52);
    Disc(Air,Centre-N*Size,U*(Size*26),W*(Size*.14),Paint(0xffc694,.15f),52,2.4);
}
}

void FApogeeOrbitBuilder::Space(bool Interior)
{
    using namespace ApogeeOrbitDetail;
    World.Sky=Pivot(O);
    USceneComponent* Parent=World.Sky.Get();
    const double Far=35000000.;
    {
        FBatch Sky;
        Sky.Sphere(O,V(Far),96,48,true,[](const V& D){
            const double Dust=FMath::Pow(FMath::Max(0.,1.-FMath::Abs(D.Z+.27*D.Y)),4.);
            return Mix(Paint(0x899ac0),White,Dust);
        });
        Upload(Sky,Finish(Unlit,0,1,.75f,TEXT("T_Stars")),Parent,false);
    }
    {
        FBatch Points;
        FRandomStream RNG(54121);
        const C Tones[]={Paint(0xb4dbff,.17f),Paint(0xffdfbd,.18f),Paint(0xdcd9ff,.28f),Pearl};
        for(int32 I=0;I<3400;++I)
        {
            const V D=RNG.VRand();
            const V Pos=D*(Far*.94);
            const double S=Far*(.00015+.00092*FMath::Pow(double(RNG.FRand()),7.0));
            V U,W;
            Frame(D,U,W);
            const C Tint=Value(Tones[I%4],.24+.73*RNG.FRand());
            Points.Panel(Pos,U*S,W*S,-D,Tint);
            if(I%67==0)
            {
                Points.Panel(Pos,U*(S*4.8),W*(S*.18),-D,Tint);
                Points.Panel(Pos,U*(S*.19),W*(S*3.4),-D,Tint);
            }
        }
        Upload(Points,Finish(Unlit,0,1,1.7f),Parent,false);
    }
    const V Axis=Interior?V(.06,.68,-1).GetSafeNormal():V(.28,-.04,-1).GetSafeNormal();
    const double Distance=14800000.,Radius=13900000.;
    const V Centre=Axis*Distance;
    {
        FBatch Earth;
        UMaterialInterface* Day=ApogeeMaterials::Load(TEXT("M_Earth"));
        // Put the sub-satellite point directly over the Florida launch coast.
        FRotator Facing=(-Axis).Rotation();
        Facing.Pitch-=28.5619;
        Earth.Sphere(Centre,V(Radius),224,132,false,[&](const V& N){
            if (!Day) return C::White;
            const V Look=-(Centre+N*Radius).GetSafeNormal();
            const double Mu=FMath::Max(0.,Dot(N,Look));
            const double Illumination=FMath::Clamp(Dot(N,Sun)*1.2+.22,0.,1.);
            const double Scatter=FMath::Pow(1.-Mu,3.1);
            return C(float(Illumination),float(Scatter),float(Scatter*(.25+.75*Illumination)),1.f);
        },.5-80.5772/360.,Facing.Quaternion());
        if(!Day) Day=Finish(Unlit,0,1,1.f,TEXT("T_Earth"));
        Upload(Earth,Day,Parent,false);
    }
    if (Veil)
    {
        FBatch Halo;
        V U,W;
        Frame(Axis,U,W);
        const double Angle=FMath::Asin(Radius/Distance);
        const double Depth=FMath::Sqrt(Distance*Distance-Radius*Radius)*.993;
        constexpr int32 Sectors=256;
        for(int32 J=0;J<=12;++J)
        {
            const double K=J/12.;
            const double H=Angle-.004+.057*K;
            for(int32 L=0;L<=Sectors;++L)
            {
                const V D=Axis*FMath::Cos(H)+Plane(U,W,Circle*L/Sectors)*FMath::Sin(H);
                const double Ray=.36+.64*FMath::Max(0.,Dot(Sun,D));
                C Tint=Mix(Paint(0x92e5ff),Paint(0x2353e5),K*4.);
                Tint.A=float(FMath::Exp(-5.3*K)*Ray);
                const int32 N=Halo.Point(D*Depth,-D,Tint,UV(double(L)/Sectors,K));
                if(J&&L) Halo.Cell(N-Sectors-2,N-Sectors-1,N,N-1,-D);
            }
        }
        Upload(Halo,Veil,Parent,false);
    }
    {
        FBatch Moon;
        Moon.Ball(V(8300000,-4100000,2850000),V(660000),White,72,48);
        Upload(Moon,Finish(Coating,0,.94f,.065f,TEXT("T_Moon")),Parent,false);
        FBatch Mars;
        Mars.Ball(V(9700000,5540000,1530000),V(1160000),White,72,48);
        Upload(Mars,Finish(Coating,0,.92f,.27f,TEXT("T_Mars")),Parent,false);
    }
    {
        FBatch Disk,Bloom;
        SunDisk(Disk,Bloom,Sun,17900000.,105000.);
        Upload(Disk,Finish(Unlit,0,1,15.f),Parent,false);
        if(Veil) Upload(Bloom,Veil,Parent,false);
    }
    if(!Interior)
    {
        Directional(Sun,Paint(0xffedda),5.6f,true);
        Directional(V(-.35,-.65,-1),Paint(0x70b6ff),1.44f,false);
        Directional(V(-.92,-.27,.14),Paint(0x9ab7fa),.52f,false);
    }
}

namespace ApogeeOrbitDetail
{
static void Lattice(FBatch& Mesh,V A,V B,double Width,double Height,int32 Bays,double Tube,const C& Metal)
{
    const V Direction=(B-A).GetSafeNormal();
    V U,W;
    Frame(Direction,U,W);
    const V DX=U*(Width*.5),DZ=W*(Height*.5);
    const V Corners[]={DX+DZ,-DX+DZ,-DX-DZ,DX-DZ};
    const V Step=(B-A)/double(Bays);
    for(int32 Side=0; Side<4; ++Side)
    {
        const V C0=Corners[Side],C1=Corners[(Side+1)%4];
        Mesh.Rod(A+C0,B+C0,Tube,Metal,8);
        for(int32 K=0; K<Bays; ++K)
        {
            const V P=A+Step*double(K);
            Mesh.Rod(P+C0,P+C1,Tube*.56,Metal,5);
            Mesh.Rod(P+(K%2?C1:C0),P+Step+(K%2?C0:C1),Tube*.56,Metal,5);
        }
        Mesh.Rod(B+C0,B+C1,Tube*.56,Metal,5);
    }
}

static void SolarSail(FBatch& Mesh,V Centre,V Along,V Across,double Length,double Width,int32 Rows,int32 Columns,bool Copper)
{
    const V Normal=Cross(Along,Across).GetSafeNormal();
    const V U=Along*(Length*.5),W=Across*(Width*.5);
    const double Depth=FMath::Max(1.,Width*.007);
    Mesh.Solid(Centre,U,W,Normal*Depth,Basalt);
    for(int32 Side : {-1,1})
    {
        const V Face=Normal*double(Side);
        const V Base=Centre+Face*(Depth+.19);
        const C Rim=Copper?Paint(0xbc7751):Paint(0x9caec6);
        for(int32 I=0; I<Rows; ++I)
        {
            const double T=(I+.5)/Rows;
            const C Tile=Copper?Mix(Paint(0x1e2846),Paint(0x613930),.43+.32*FMath::Cos(I*1.1)):
                Mix(Paint(0x112341),Paint(0x204e7f),.47+.28*FMath::Sin(I*1.8));
            Mesh.Panel(Base+U*(2*T-1.),U*(.972/Rows),W*.989,Face,Tile);
        }
        for(int32 I=0; I<=Columns; ++I)
        {
            const double K=I*2./Columns-1;
            Mesh.Panel(Base+W*K+Face*.31,U,Across*(I==0||I==Columns?Depth*1.36:Depth*.32),Face,Rim);
        }
        for(int32 I=0; I<=Rows; I+=2)
        {
            const double K=I*2./Rows-1;
            Mesh.Panel(Base+U*K+Face*.38,Along*(Depth*.44),W,Face,Rim);
        }
    }
}

static void LabModule(FBatch& Mesh,V A,V B,double R,const C& Body,bool Insulated)
{
    const V N=(B-A).GetSafeNormal();
    const double Length=(B-A).Size();
    const double Lip=FMath::Min(Length*.17,R*.48);
    Mesh.Tube(A-N*5,A+N*Lip,R*.62,R,Porcelain,24);
    Mesh.Rod(A+N*Lip,B-N*Lip,R,Body,32);
    Mesh.Tube(B-N*Lip,B+N*5,R,R*.62,Nickel,24);
    for(double T : {0.,1.})
    {
        const V Base=A+(B-A)*T;
        const V D=N*(1.-2*T);
        Mesh.Tube(Base-D*8,Base+D*13,R*.71,R*.71,Iron,24);
        Mesh.Tube(Base+D*(Lip-4),Base+D*(Lip+12),R*1.02,R*1.02,Nickel,28);
    }
    V U,W;
    Frame(N,U,W);
    const int32 Sections=FMath::Max(3,FMath::RoundToInt(Length/(Insulated?81.:150.)));
    for(int32 I=1;I<Sections;++I)
    {
        const V Point=A+N*(Lip+(Length-2*Lip)*I/Sections);
        Mesh.Rod(Point-N*1.7,Point+N*1.7,R+1.6,Insulated?Brass:Nickel,28);
    }
    for(int32 J=0;J<10;++J)
    {
        const V Radial=Plane(U,W,J*Circle/10.);
        const V Side=Cross(N,Radial);
        const V Centre=(A+B)*.5+Radial*(R+4);
        const double Run=Length*.5-Lip-24.;
        if(Run<18.) continue;
        Mesh.Rod(Centre-N*Run,Centre+N*Run,2.1,Insulated?Foil:Iron,5);
        if(J%2==0)
        {
            Mesh.Solid(Centre+Radial*5.,N*24.,Side*17.,Radial*5.,Insulated?Nickel:Ivory);
            Mesh.Panel(Centre+Radial*10.4,N*14.,Side*9.,Radial,Basalt);
        }
        if(J==1||J==4)
        {
            const V Rail=Centre+Radial*15.;
            Mesh.Rod(Rail-N*Run,Rail+N*Run,3.8,White,6);
            for(double T : {-.96,0.,.96})
                Mesh.Rod(Centre+N*(Run*T),Rail+N*(Run*T),3.,Brass,5);
        }
    }
}

static void Antenna(FBatch& Mesh,V Base,V Direction,double Radius)
{
    const V D=Direction.GetSafeNormal();
    V U,W;
    Frame(D,U,W);
    Mesh.Tube(Base-D*(Radius*.83),Base,Radius*.17,Radius*.14,Iron,12);
    const V Tip=Base+D*(Radius*.77);
    for(int32 J=0;J<24;++J)
    {
        const V A=Plane(U,W,J*Circle/24);
        const V B=Plane(U,W,(J+1)*Circle/24);
        const V OuterA=Base+(A+D*.326)*Radius,OuterB=Base+(B+D*.326)*Radius;
        const V InnerA=Base+(A*.52+D*.074)*Radius,InnerB=Base+(B*.52+D*.074)*Radius;
        Mesh.Face(InnerA,InnerB,OuterB,OuterA,D-A*.43,Porcelain);
        Mesh.Face(InnerA,InnerB,OuterB,OuterA,-D+A*.43,Iron);
        Mesh.Face(Base+A*(Radius*.05),Base+B*(Radius*.05),InnerB,InnerA,D,Ivory);
        if(J%6==0) Mesh.Rod(OuterA,Tip,Radius*.017,Brass,5);
    }
    Mesh.Torus(Base+D*(Radius*.326),D,Radius,Radius*.018,Nickel,28,5);
    Mesh.Tube(Tip-D*(Radius*.05),Tip+D*(Radius*.09),Radius*.084,Radius*.061,Black,12);
}
}

void FApogeeOrbitBuilder::Station()
{
    using namespace ApogeeOrbitDetail;
    const V Centre=World.Places[0]+V(6500,0,0);
    USceneComponent* Parent=Pivot(Centre);
    FBatch Shell,Arrays;
    // The cross truss, four paired wing sets and folded thermal radiators.
    Lattice(Shell,V(0,-5360,68),V(0,5360,68),260,275,44,12,Nickel);
    Block(Centre+V(0,-5360,68),Centre+V(0,5360,68),196);
    for (int32 Side : {-1,1})
    {
        const double S=Side;
        for(double K : {780.,1520.,2220.,3240.,3950.,4960.})
        {
            const V Hub(0,S*K,68);
            Shell.Box(Hub,V(302,106,291),Ivory);
            Shell.Box(Hub+Z*163.,V(182,73,56),Basalt);
            Shell.Box(Hub-X*167.,V(32,97,135),Nickel);
            Shell.Box(Hub-X*184.,V(6,66,13),K<3000?Cold:Warm);
        }
        for(int32 Pair=0;Pair<2;++Pair)
        {
            const double Tilt=.84+.18*Pair+.05*S;
            const V Normal=V(-FMath::Sin(Tilt),0,FMath::Cos(Tilt));
            const V Long=V(FMath::Cos(Tilt),0,FMath::Sin(Tilt));
            const V Hub(0,S*(Pair?4650:2520),68);
            Shell.Tube(Hub-Y*166.,Hub+Y*166.,144,144,White,22);
            Shell.Torus(Hub,Y,147,19,Brass,24,7);
            for(int32 Arm : {-1,1})
            {
                const V D=Long*double(Arm);
                const V Root=Hub+D*234.,Tip=Hub+D*3520.;
                Lattice(Shell,Root,Tip,51,51,12,4.7,White);
                Shell.Solid(Tip,D*15.,Y*605.,Normal*20.,Porcelain);
                Shell.Solid(Root,D*22.,Y*605.,Normal*23.,Nickel);
                for(double Offset : {-313.,313.})
                {
                    SolarSail(Arrays,(Root+Tip)*.5+Y*Offset,D,Y,3227.,546.,38,5,Pair==0);
                }
                // Parallel strips keep the tilted panel colliders thin.
                for(int32 J=-3;J<=3;++J)
                    Block(Centre+Root+Y*(J*180.),Centre+Tip+Y*(J*180.),112.);
            }
        }
        for(int32 Bank=0;Bank<3;++Bank)
        {
            const V Base(106,S*(690+Bank*457),-31);
            const V Out=V(.51,0,-.86).GetSafeNormal(),Up=Cross(Y,Out);
            for(int32 K=0;K<7;++K)
            {
                const V Section=Base+Out*(148.+215*K);
                Shell.Solid(Section,Out*105.,Y*173.,Up*6.,K%2?White:Porcelain);
                for(int32 R=-2;R<=2;++R)
                    Shell.Solid(Section+Y*(R*65.)+Up*7.,Out*103.,Y*2.2,Up*1.7,Nickel);
            }
            Block(Centre+Base,Centre+Base+Out*1575.,176);
        }
    }
    // A chain of pressurized modules, laboratories, berthing nodes and airlocks.
    const V Spine(0,0,-296);
    auto Room=[&](V A,V B,double R,const C& Tint,bool Insulated=false)
    {
        LabModule(Shell,A,B,R,Tint,Insulated);
        Block(Centre+A,Centre+B,R+6.);
    };
    Room(Spine-X*2950.,Spine-X*2210.,202,White);
    Room(Spine-X*2210.,Spine-X*1470.,217,Ivory);
    Room(Spine-X*1470.,Spine-X*540.,209,Porcelain);
    Room(Spine-X*540.,Spine+X*185.,219,White);
    Room(Spine+X*185.,Spine+X*1030.,210,Porcelain);
    Room(Spine+X*1030.,Spine+X*1800.,184,Brass,true);
    Room(Spine+X*1800.,Spine+X*3050.,199,White);
    const V Lab=Spine-X*1840.;
    Room(Lab+Y*197.,Lab+Y*1460.,220,White);
    Room(Lab+Y*1460.,Lab+Y*2020.,142,Nickel);
    Room(Lab-Y*194.,Lab-Y*1110.,211,Porcelain);
    Room(Spine+X*505.-Y*190.,Spine+X*505.-Y*920.,189,White);
    Room(Spine+X*1440.-Z*104.,Spine+X*1440.-Z*750.,151,Nickel);
    Room(Spine+X*2230.+Z*155.,Spine+X*2230.+Z*670.,139,White);
    Shell.Box(Spine-X*176.,V(320,312,610),Iron);
    // Docking tunnel and an illuminated approach collar facing the initial spawn.
    const V Dock=Spine-X*3430.;
    Shell.Tube(Dock,Dock+X*490.,122,158,Basalt,28);
    Shell.Tube(Dock-X*10.,Dock+X*40.,153,153,White,32);
    Shell.Band(Dock-X*18.,X,110,142,24,Nickel,40);
    Shell.Band(Dock-X*33.,X,112,117,6,Cold,40);
    Shell.Band(Dock-X*39.,X,53,102,12,Black,40);
    Shell.Tube(Dock-X*44.,Dock-X*36.,61,61,Iron,32);
    for(int32 K=0;K<12;++K)
    {
        const V D=Plane(Y,Z,Circle*K/12.);
        Shell.Tube(Dock+D*133.-X*53.,Dock+D*133.-X*24.,7,8,K%3?Brass:Green,7);
        if(K%3==0)
        {
            Shell.Rod(Dock+D*145.,Dock+D*229.,4,Nickel);
            Shell.Ball(Dock+D*231.,V(10),Green,10,6);
        }
    }
    Block(Centre+Dock,Centre+Spine-X*2950.,158.);
    Shell.Sign(Dock-X*51.,Y,Z,21,TEXT("ISS"),Pearl);
    // A stowed articulated servicing arm with visible rotary bearings.
    const V Arm[]={{-570,70,230},{-590,220,430},{-995,341,865},{-1587,649,537},{-1643,842,295}};
    for(int32 K=0;K<4;++K)
    {
        const V A=Arm[K],B=Arm[K+1];
        Shell.Tube(A,B,23,23,White,14);
        Shell.Tube(A,(B-A)*.12+A,31,31,Iron,12);
        Shell.Ball(A,V(46),Foil,12,8);
        Block(Centre+A,Centre+B,33);
    }
    Shell.Ball(Arm[4],V(41),Iron,12,8);
    Antenna(Shell,V(538,-488,408),V(-.71,-.25,.68),153);
    Antenna(Shell,Spine+V(2454,-320,233),V(-.5,-1.,.22),114);
    // A visiting capsule with a heat shield, service section and port lights.
    const V Visit=Spine+V(510,0,-173);
    Shell.Tube(Visit,Visit-Z*209.,128,181,White,26);
    Shell.Tube(Visit-Z*209.,Visit-Z*236.,181,181,Black,26);
    Shell.Tube(Visit-Z*236.,Visit-Z*528.,174,174,Basalt,26);
    Shell.Torus(Visit-Z*512.,Z,169,16,White,24);
    for(int32 K=0;K<8;++K)
    {
        const V D=Plane(X,Y,Circle*K/8);
        Shell.Rod(Visit+D*178.-Z*242.,Visit+D*178.-Z*525.,4.7,Nickel,6);
        if(K%2==0) Shell.Ball(Visit+D*151.-Z*119.,V(18,18,26),Window,12,8);
    }
    Block(Centre+Visit,Centre+Visit-Z*522.,177.);
    for(int32 Side : {-1,1})
    {
        const V Offset=Y*double(Side);
        const V CentrePanel=Spine+X*2790.+Offset*884.;
        Shell.Rod(Spine+X*2790.,CentrePanel+Offset*618.,9.,Porcelain);
        SolarSail(Arrays,CentrePanel,Offset,X,1182,390,16,4,false);
        Block(Centre+CentrePanel-Offset*590.,Centre+CentrePanel+Offset*590.,188.);
    }
    Upload(Shell,Surface,Parent);
    Upload(Arrays,Finish(Coating,.48f,.44f,.035f),Parent);
}

void FApogeeOrbitBuilder::Train()
{
    using namespace ApogeeOrbitDetail;
    FBatch Power,Bus;
    USceneComponent* Parent=Pivot(World.Places[2]);
    for(int32 I=0; I<23; ++I)
    {
        const double T=(I-7)*.043;
        const V Base(4160.+47500.*(1.-FMath::Cos(T)),47500.*FMath::Sin(T),T*7120.);
        const double Rake=.17*FMath::Sin(I*1.38);
        const V A=V(FMath::Cos(Rake),0,FMath::Sin(Rake));
        const V Up=Cross(A,Y);
        Bus.Solid(Base,A*76.,Y*181.,Up*29.,Porcelain);
        Bus.Solid(Base+Up*34.,A*72.,Y*157.,Up*7.,Nickel);
        Bus.Solid(Base-Up*19.-A*85.,A*11.,Y*44.,Up*16.,Brass);
        Bus.Solid(Base+Y*132.-A*79.,A*4.,Y*14.,Up*6.,Cold);
        for(double S : {-1.,1.})
        {
            Bus.Tube(Base+Y*(S*94.)-Up*48.,Base+Y*(S*94.)-Up*27.,35.,38.,Ivory,16);
            Bus.Rod(Base+Y*(S*162.),Base+Y*(S*267.)-Up*54.,2.,Iron,6);
        }
        const V Along=(Up*.89+A*.45).GetSafeNormal();
        Bus.Rod(Base+Up*24.,Base+Along*102.,9.,Iron);
        SolarSail(Power,Base+Along*531.,Along,Y,894.,345.,20,5,false);
        const V C0=World.Places[2]+Base;
        Block(C0-Y*168.,C0+Y*168.,79);
        Block(C0+Along*82.,C0+Along*958.,171.);
    }
    Upload(Bus,Surface,Parent);
    Upload(Power,Finish(Coating,.53f,.33f,.027f),Parent);
}

void FApogeeOrbitBuilder::Roadster()
{
    using namespace ApogeeOrbitDetail;
    World.CarAnchor=World.Places[1]+V(3020,0,45);
    World.Vehicle=Pivot(World.CarAnchor);
    World.CarCollider=Block(World.CarAnchor,World.CarAnchor,217.);
    FBatch Shell,Trim,Glass;
    const C Candy=Paint(0xca1828),Cherry=Paint(0x860b22),Rubber=Paint(0x181b20);
    const C Screen=Paint(0x8db8ce,.24f),Alloy=Paint(0xd2d8de);
    // Longitudinal coachwork stations. Radius, shoulder and sill fall away
    // towards the nose. Each wing is cut around its own wheel well.
    struct FSection { double X0, Width, Height, Sill; };
    static constexpr FSection Curves[]={
        {-205,57,14,-23},{-199,77,20,-28},{-175,87,25,-35},{-130,94,27,-37},
        {-96,93,26,-37},{-65,89,20,-38},{-36,86,13,-39},{22,84,11,-39},
        {64,86,16,-38},{97,90,17,-37},{129,92,14,-37},{154,90,9,-35},
        {180,84,2,-33},{198,73,-4,-30},{207,54,-7,-26}
    };
    auto Section=[](double A)
    {
        for(int32 J=1; J<int32(UE_ARRAY_COUNT(Curves)); ++J)
        {
            const FSection L=Curves[J-1],R=Curves[J];
            if(A>R.X0) continue;
            const double K=(A-L.X0)/(R.X0-L.X0);
            return FSection{A,L.Width+(R.Width-L.Width)*K,L.Height+(R.Height-L.Height)*K,
                L.Sill+(R.Sill-L.Sill)*K};
        }
        return Curves[UE_ARRAY_COUNT(Curves)-1];
    };
    auto Ribbon=[&](double A,double S,int32 J)
    {
        const FSection Shape=Section(A);
        const double D=FMath::Min(FMath::Abs(A-129.),FMath::Abs(A+126.));
        const double Limit=D<38.?-21.+FMath::Sqrt(38.*38.-D*D):Shape.Sill;
        const double Lift=FMath::Pow(FMath::Max(0.,1.-D*D/5200.),2.);
        const double Rim=FMath::Max(Shape.Height+Lift*13.,Limit+6.);
        const double Lower=FMath::Max(Shape.Sill,Limit);
        const double W=Shape.Width*S;
        switch(J)
        {
            case 0: return V(A,W*.925,Lower);
            case 1: return V(A,W*.983,Lower*.73+Rim*.27);
            case 2: return V(A,W,Lower*.32+Rim*.68);
            case 3: return V(A,W*.957,Rim-4.);
            case 4: return V(A,W*.835,Rim);
            case 5: return V(A,W*.725,Shape.Height+Lift*5.);
            default:return V(A,0.,Shape.Height-1.);
        }
    };
    for(double S : {-1.,1.})
    {
        const V Side=Y*S;
        for(int32 K=0;K<103;++K)
        {
            const double A=-205.+4.*K, B=A+4.;
            for(int32 J=0;J<6;++J)
            {
                if(J==5&&A>=-77.&&B<=63.) continue;
                const V P=Ribbon(A,S,J),Q=Ribbon(B,S,J),R=Ribbon(B,S,J+1),T=Ribbon(A,S,J+1);
                const V N=Cross(T-P,Q-P)*S;
                Shell.Face(P,Q,R,T,N,J?Candy:Cherry);
            }
            if(A>=-77.&&B<=63.)
            {
                const V P=Ribbon(A,S,5),Q=Ribbon(B,S,5);
                Trim.Face(P,Q,V(B,S*58,-30),V(A,S*58,-30),-Side,Black);
                Trim.Rod(P,Q,1.3,Window,5);
            }
            const V P=Ribbon(A,S,0),Q=Ribbon(B,S,0);
            Trim.Face(P,Q,V(B,S*59,-36),V(A,S*59,-36),-Z,Rubber);
        }
        Trim.Beam(V(-89,S*81,-37),V(92,S*80,-37),7.,4.,Rubber);
        Shell.Beam(V(-82,S*82,-33),V(91,S*81,-33),6.,7.,Candy);
        // Flush door handle, air intake and stalk-mounted side mirror.
        Trim.Ball(V(-54,88.4*S,3),V(9,1,1.7),Nickel,12,6);
        Trim.Ball(V(-71,89.4*S,-17),V(13,1.7,8),Window,14,7);
        Trim.Rod(V(41,76*S,14),V(38,96*S,27),2.1,Black,7);
        Shell.Ball(V(38,96*S,27),V(6,11,5),Candy,14,8);
        Trim.Ball(V(34,96*S,27),V(2.5,9,3.8),Nickel,12,7);
        Trim.Ball(V(178,S*61,6),V(15,10,3.3),Black,14,8);
        Trim.Ball(V(181,S*61,7.4),V(12,8,2.4),Pearl,14,7);
        Trim.Ball(V(158,S*80,14),V(7,2.5,2),Warm,12,6);
        Trim.Ball(V(196,S*53,-20),V(9,16,6.5),Rubber,12,6);
        Trim.Ball(V(-201,S*55,7),V(5.5,20,7),Cherry,14,7);
        for(double K : {45.,63.})
            Trim.Tube(V(-207,S*K,7),V(-200,S*K,7),5.2,5.2,Ruby,14);
        for(double A : {-126.,129.})
        {
            const V Wheel(A,S*79,-21);
            Trim.Tube(Wheel-Side*11.,Wheel+Side*11.,32.6,32.6,Rubber,36);
            Trim.Torus(Wheel+Side*8.,Y,28.,5.6,Rubber,36,9);
            Trim.Torus(Wheel-Side*8.,Y,28.,5.6,Rubber,36,9);
            for(double K : {-4.,0.,4.}) Trim.Torus(Wheel+Side*K,Y,32.6,.47,Black,30,4);
            Trim.Band(Wheel+Side*11.7,Y,18.,22.7,3.4,Alloy,36);
            Trim.Tube(Wheel+Side*11.,Wheel+Side*12.,17.,17.,Iron,28);
            Trim.Tube(Wheel+Side*12.,Wheel+Side*15.3,5.,5.,Nickel,16);
            Trim.Box(Wheel+Side*13.+X*12.,V(6,2.3,15),Red);
            for(int32 J=0;J<10;++J)
            {
                const V A0=Plane(X,Z,Circle*J/10.),B0=Plane(X,Z,Circle*(J+.33)/10.);
                Trim.Beam(Wheel+Side*14.+A0*4.,Wheel+Side*13.4+B0*20.,2.2,2.,Alloy);
                if(J%2==0) Trim.Ball(Wheel+Side*15.3+A0*3.1,V(.78),Basalt,6,4);
            }
        }
        const V Seat(-45,S*33,6);
        Trim.Ball(Seat,V(13,26,34),Rubber,20,10);
        Trim.Ball(Seat+X*5.,V(10,19,29),Iron,14,7);
        Trim.Ball(Seat-X*4.+Z*36.,V(9,15,12),Rubber,12,7);
        Trim.Torus(Seat-X*15.+Z*27.,X,19,3.8,Iron,20,6);
        Trim.Rod(V(59,S*68,16),V(8,S*60,55),2.9,Black,9);
    }
    for(double End : {-205.,207.})
    {
        const FSection Shape=Section(End);
        Shell.Box(V(End,0,(Shape.Height+Shape.Sill)*.5),V(2,Shape.Width*1.86,Shape.Height-Shape.Sill),Candy);
    }
    Trim.Box(V(0,0,-36),V(397,118,5),Black);
    Trim.Ball(V(203,0,-20),V(8,38,7),Black,16,8);
    Trim.Ball(V(196,0,-30),V(13,75,2.6),Rubber,18,8);
    Trim.Box(V(-207,0,-14),V(2,39,14),White);
    Trim.Sign(V(-208.3,0,-14),Y,Z,6.4,TEXT("ORBIT"),Black);
    Trim.Box(V(-203,0,-27),V(12,128,5),Rubber);
    Trim.Box(V(34,0,6),V(40,123,18),Black);
    Trim.Box(V(12,0,7),V(5,19,16),Window);
    Trim.Box(V(9,0,7),V(1,14,8),Cold);
    Trim.Torus(V(6,-33,14),V(-1,0,.4),16,1.8,Iron,24,7);
    Trim.Tube(V(6,-33,14),V(23,-33,8),6,4,Black,14);
    for(int32 J=0;J<18;++J)
    {
        auto Windshield=[](double K,bool Top)
        {
            return Top?V(11.-3.*K*K,60.*K,59.-4.*K*K):V(67.-8.*K*K,68.*K,17.-K*K);
        };
        const V A=Windshield(J/9.-1.,false), B=Windshield((J+1)/9.-1.,false);
        const V D=Windshield(J/9.-1.,true), E=Windshield((J+1)/9.-1.,true);
        Glass.Face(A,B,E,D,X+Z,Screen);
        Trim.Rod(D,E,2.6,Black);
        Trim.Rod(A,B,2.4,Rubber);
    }
    // A pressure-suited test driver under the open canopy.
    Trim.Ball(V(-24,-33,14),V(14,22,25),Porcelain,18,10);
    Trim.Box(V(-10,-33,19),V(5,22,14),Basalt);
    Trim.Box(V(-7,-33,20),V(1,15,3),Cold);
    for(double S : {-1.,1.})
    {
        const V Shoulder(-24,-33+19*S,28),Elbow(-12,-33+24*S,6),Palm(4,-33+15*S,16);
        Trim.Ball(Shoulder,V(8),White,12,7);
        Trim.Tube(Shoulder,Elbow,8.,6.8,Porcelain,12);
        Trim.Ball(Elbow,V(7.5),Iron,12,7);
        Trim.Tube(Elbow,Palm,6.9,4.7,White,12);
        Trim.Ball(Palm,V(5.7),Basalt,12,7);
    }
    Trim.Torus(V(-24,-33,33),Z,12,3,Window,20,7);
    const V Face(-24,-33,48);
    Trim.Ball(Face,V(17,16,17),White,24,14);
    Trim.Ball(Face+X*6.,V(14,15.4,13),Black,24,12);
    Trim.Ball(Face+X*7.,V(14.5,14,11),Brass,24,12);
    Trim.Ball(Face+V(18,-4,6),V(1.6,5,1.4),Ivory,12,7);
    Upload(Shell,Finish(Coating,.37f,.19f,.065f),World.Vehicle.Get());
    Upload(Trim,Surface,World.Vehicle.Get());
    if(Haze) Upload(Glass,Haze,World.Vehicle.Get(),false);
}

namespace ApogeeOrbitDetail
{
// Helix is a pair of pressurised hemispheres separated by a recessed transit
// channel. Keep the docking point outside the near limb. All lengths are cm.
constexpr double HullRadius=49300.;
constexpr double TrenchHalf=717.;
constexpr double TrenchFloor=HullRadius-1220.;
constexpr double EyeRadius=13800.;
constexpr double EyeFloor=40780.;
constexpr double EyeRise=6570.;
static V HelixCentre(V Dock) { return Dock+X*59800.; }
static V EyeAxis() { return V(-.864,-.207,.462).GetSafeNormal(); }
static double EyeHeight(double Q) { return EyeFloor+EyeRise*Q*Q/(EyeRadius*EyeRadius); }

// The camera-side face receives reflected daylight from the limb. Bake a
// broad gradient into the paint so it does not brighten the rest of space.
static C HelixTone(C Colour,V N)
{
    const V Key=V(-.52,.62,.68).GetSafeNormal();
    const double L=FMath::Clamp((Dot(Key,N)+.21)*.97,0.,1.);
    const double Amount=.113+1.12*L*L*(3.-2.*L);
    return Value(Colour,Amount);
}

// Suppress the pressure hull under the observatory instead of drawing a
// shallow decal over the globe. The lip covers this surface transition.
static V HelixSkin(V N,double Radius)
{
    const V Axis=EyeAxis();
    const double Along=Dot(N,Axis);
    if (Along>.924)
    {
        const V V0=N*Radius;
        const double Q=(V0-Axis*(Radius*Along)).Size();
        if (Q<EyeRadius+960.)
        {
            const double Height=EyeHeight(FMath::Min(Q,EyeRadius))-570.;
            return V0+Axis*(Height-Radius*Along);
        }
    }
    return N*Radius;
}

static void HelixPlates(FBatch& Shell,FBatch& Utility,FBatch& Lights)
{
    const V Eye=EyeAxis();
    const C Midnight=Paint(0x263244), Ice=Paint(0xc9e7ff,.423f),Gold=Paint(0xffcf97,.34f);
    FRandomStream Random(705039);
    const double Seam=FMath::Asin(TrenchHalf/HullRadius);
    // A continuous foundation is visible through recessed service alleys.
    for (double Sign : {-1.,1.})
    {
        constexpr int32 N=186;
        for (int32 J=0;J<=43;++J)
        {
            const double Lat=Sign*(Seam+(Quarter-Seam)*J/43.);
            for (int32 I=0;I<=N;++I)
            {
                const V D=Globe(Circle*I/N,Lat);
                const int32 T=Shell.Point(HelixSkin(D,HullRadius-108.),D,
                    HelixTone(Midnight,D),UV(I*.094,J*.067));
                if (J && I) Shell.Cell(T-N-2,T-N-1,T,T-1,D);
            }
        }

        // Stagger districts at three scales. Changes in panel aspect, alloy
        // and row height create the larger markings visible from Earth orbit.
        double Start=Seam;
        for (int32 Row=0;Start<Quarter-.042;++Row)
        {
            const double Height=FMath::Min(Quarter-.039-Start,
                Row%9==2?.017:Row%9==6?.058:.028+.025*Random.FRand());
            const double Gap=FMath::Min(Height*.24,Row%8==4?.0037:.00088);
            const double Centre=Start+Height*.5;
            const double Scale=FMath::Cos(Centre);
            const int32 Count=FMath::Max(12,FMath::RoundToInt(Scale*(Row%6==2?88.:119.+Random.FRand()*31.)));
            const double Step=Circle/Count;
            const double Offset=Step*Random.FRand();
            const double Level=(Row%9==2?.58:Row%8==5?.74:.96+.093*Random.FRand());
            const double Lo=Sign*(Start+Gap*.5),Hi=Sign*(Start+Height-Gap*.5);
            for (int32 Col=0;Col<Count;++Col)
            {
                const double Angle=Col*Step+Offset;
                const V D=Globe(Angle,Centre*Sign);
                const V U=Plane(Y,-X,Angle),W=Cross(D,U);
                const double Pitch=Step*(Col%13==3?.454:.487);
                const double Depth=HullRadius+Random.FRand()*88.;
                const double DU=Depth*Pitch*Scale, DW=Depth*Height*.5;
                const int32 Ward=(Col/5+Row/4*3)%11;
                const double Hue=Random.FRand();
                const C Alloy=Mix(Paint(0xa6afb8),Paint(0xfefdfa),.24+.74*Hue);
                const double Relief=Ward==1?.69:Ward==6?1.13:1.;
                const C Tile=Value(Alloy,Level*Relief*(Col%9==3?.68:1.));
                const double A=Random.FRand(),B=Random.FRand();
                const auto Corner=[&](double Side,double Latitude,double Vertical)
                {
                    const V N0=Globe(Angle+Side*Pitch,Latitude);
                    return Shell.Point(HelixSkin(N0,Depth),N0,HelixTone(Tile,N0),
                        UV(A+DU*(Side+1.)/14900.,B+DW*Vertical/7450.));
                };
                const int32 K=Corner(-1,Lo,0);
                Corner(1,Lo,0); Corner(1,Hi,1); Corner(-1,Hi,1);
                Shell.Cell(K,K+1,K+2,K+3,D);
                if (Dot(Eye,D)>.937) continue;
                const V P=D*(Depth+12.);
                // Secondary radiator bays, long slots and raised service rafts.
                const int32 Style=Random.RandRange(0,10);
                const C Dark=HelixTone(Paint(0x48515d),D),Silver=HelixTone(Paint(0xbcc6cf),D);
                if (Style==1 || Style==3)
                {
                    const V Pad=P+W*(.18*DW);
                    Utility.Solid(Pad,U*(DU*.66),W*(DW*.49),D*52.,Dark);
                    Utility.Panel(Pad+D*56.,U*(DU*.57),W*(DW*.38),D,Silver);
                    for (int32 J=-1;J<=1;++J)
                        Utility.Panel(Pad+D*60.+U*(J*DU*.31),U*(DU*.096),W*(DW*.31),D,Dark);
                }
                else if (Style%3==0)
                {
                    Utility.Panel(P+W*(DW*.51),U*(DU*.91),W*(DW*.108),D,Dark);
                    if (Style==9) Utility.Panel(P-W*(DW*.33),U*(DU*.67),W*(DW*.09),D,Dark);
                }
                if (Random.FRand()>.48f)
                {
                    const int32 Windows=Random.RandRange(2,7);
                    const V Strip=P-W*(DW*.73)+D*11.;
                    for (int32 I=0;I<Windows;++I)
                    {
                        if (Random.FRand()<.24f) continue;
                        const V Lamp=Strip+U*((I+.5-Windows*.5)*DU*1.65/Windows);
                        Lights.Panel(Lamp,U*(DU*.39/Windows),W*(8.+17.*Random.FRand()),D,
                                     (Col+Row)%8?Ice:Gold);
                    }
                }
            }
            Start+=Height;
        }
        const V Pole=Z*Sign;
        Utility.Tube(Pole*(HullRadius-215.),Pole*(HullRadius+58.),2720.,2100.,Nickel,48);
        Utility.Band(Pole*(HullRadius+76.),Pole,1450.,1920.,68.,Iron,64);
        Lights.Band(Pole*(HullRadius+87.),Pole,996.,1086.,0.,Ice,60);
    }
}

static void HelixChannel(FBatch& Structure,FBatch& Lights)
{
    const C Graphite=Paint(0x161f2c),Chrome=Paint(0x9ba7b6),Copper=Paint(0x856353);
    const C Ice=Paint(0xbeeaff,.69f), Lamp=Paint(0xffbd76,.61f);
    Structure.Tube(-Z*(TrenchHalf+29.),Z*(TrenchHalf+29.),TrenchFloor,TrenchFloor,Graphite,220,false);
    for (double Sign : {-1.,1.})
    {
        Structure.Band(Z*(Sign*(TrenchHalf+28.)),Z,TrenchFloor-80.,HullRadius+22.,148.,Basalt,216);
        Structure.Band(Z*(Sign*(TrenchHalf+94.)),Z,HullRadius-94.,HullRadius+94.,86.,Chrome,216);
        Structure.Band(Z*(Sign*504.),Z,TrenchFloor-51.,TrenchFloor+214.,115.,Iron,216);
    }
    FRandomStream Random(6397);
    for (int32 I=0;I<192;++I)
    {
        const double A=Circle*I/192.;
        const V D=Plane(X,Y,A),U=Cross(Z,D);
        const V P=D*TrenchFloor;
        const bool Berth=I%16==0;
        if (Berth)
        {
            Structure.Solid(P+D*214.,U*781.,Z*541.,D*238.,HelixTone(Chrome,D));
            Structure.Panel(P+D*455.,U*664.,Z*329.,D,Black);
            Structure.Panel(P+D*458.,U*593.,Z*258.,D,Window);
            for (int32 Side : {-1,1})
            {
                Lights.Panel(P+D*462.+Z*(Side*283.),U*643.,Z*26.,D,Ice);
                Lights.Panel(P+D*463.+U*(Side*611.),U*21.,Z*268.,D,Lamp);
            }
        }
        else
        {
            Structure.Solid(P+D*104.-U*681.,U*49.,Z*612.,D*133.,I%3?Iron:Copper);
            for (int32 J=-1;J<=1;++J)
            {
                const V Floor=P+Z*(J*289.)+D*38.;
                Structure.Panel(Floor,U*564.,Z*99.,D,I%5?Graphite:Basalt);
                for (int32 K=-2;K<=2;++K)
                {
                    if (Random.FRand()<.27f) continue;
                    Lights.Panel(Floor+U*(K*216.)+D*26.,U*70.,Z*30.,D,I%4?Ice:Lamp);
                }
            }
        }
        if (I%4==0)
            for (double Sign : {-1.,1.})
                Structure.Band(Z*(Sign*849.),Z,HullRadius-38.,HullRadius+139.,286.,
                               I%3?Iron:Chrome,4,A,.079);
    }
}

// A true dished solar observatory. Sections run down the inverse paraboloid,
// from the projecting retaining lip to the instrument deck at its floor.
static void HelixEye(FBatch& Reflector,FBatch& Structure,FBatch& Lights)
{
    const V Axis=EyeAxis();
    V East,North;
    Frame(Axis,East,North);
    constexpr int32 Rings=19,Segments=128;
    const C IvoryMetal=Paint(0xdce1df),Shade=Paint(0x687586);
    const C Copper=Paint(0xa87251), Ice=Paint(0x95d1ea,.47f);
    FRandomStream Random(41761);
    for (int32 J=0;J<Rings;++J)
    {
        const double Inner=1460.+(EyeRadius-1460.)*J/Rings;
        const double Outer=1460.+(EyeRadius-1460.)*(J+1)/Rings;
        for (int32 I=0;I<Segments;++I)
        {
            const C Metal=Mix(Shade,IvoryMetal,.22+.38*Random.FRand());
            const double Highlight=J==3||J==13||J==17?.49:J==6||J==16?1.13:.91;
            auto Place=[&](double Radius,int32 K)
            {
                const double Angle=K*Circle/Segments;
                const V D=Plane(East,North,Angle);
                const V P=Axis*EyeHeight(Radius)+D*Radius;
                const V N=(Axis-D*(2.*EyeRise*Radius/(EyeRadius*EyeRadius))).GetSafeNormal();
                const C Colour=HelixTone(Value(Metal,Highlight),N);
                return Reflector.Point(P,N,Colour,UV(Radius*FMath::Cos(Angle)/17800.,
                                                       Radius*FMath::Sin(Angle)/17800.));
            };
            const int32 T=Place(Inner,I);
            Place(Outer,I);Place(Outer,I+1);Place(Inner,I+1);
            Reflector.Cell(T,T+1,T+2,T+3,Axis);
        }
    }
    // A continuous strip follows the globe behind the circular rim. This
    // covers the otherwise jagged cut through the rectangular outer tiles.
    for (int32 I=0;I<=Segments;++I)
    {
        const double A=Circle*I/Segments;
        const V Ray=Plane(East,North,A);
        for (double Q : {14500.,15700.,17000.,18400.})
        {
            constexpr double Bed=HullRadius-69.;
            const V P=Axis*FMath::Sqrt(Bed*Bed-Q*Q)+Ray*Q;
            const V N=P.GetSafeNormal();
            const C Tint=HelixTone(Paint(0x9ca5b0),N);
            const int32 T=Reflector.Point(P,N,Tint,UV(Q/14900.,I/19.));
            if (I && Q>14500.) Reflector.Cell(T-5,T-4,T,T-1,N);
        }
    }
    const V Lip=Axis*(EyeFloor+EyeRise);
    Structure.Band(Lip-Axis*371.,Axis,13531.,14986.,901.,Basalt,128);
    Structure.Band(Lip+Axis*64.,Axis,13540.,13903.,214.,Porcelain,128);
    Structure.Band(Lip+Axis*91.,Axis,14471.,14811.,213.,Nickel,128);
    Structure.Torus(Lip+Axis*154.,Axis,14718.,86.,IvoryMetal,128,6);
    for (int32 I=0;I<48;++I)
    {
        const double A=Circle*I/48.;
        const V Ray=Plane(East,North,A);
        Structure.Band(Lip+Axis*178.,Axis,13961.,14463.,187.,I%3?Nickel:Copper,3,A,.106);
        if (I%4==0)
            Lights.Band(Lip+Axis*285.,Axis,14071.,14148.,0.,Ice,3,A+.014,.065);
        for (int32 J=0;J<6;++J)
        {
            const double R0=1900.+J*1910.,R1=R0+1904.;
            const V P=Ray*R0+Axis*(EyeHeight(R0)+34.);
            const V Q=Ray*R1+Axis*(EyeHeight(R1)+34.);
            Structure.Rod(P,Q,I%4?19.:49.,I%4?Iron:Nickel,5);
        }
    }
    for (double Q : {2650.,5930.,10434.,12450.})
    {
        const V Deck=Axis*(EyeHeight(Q)+63.);
        Structure.Torus(Deck,Axis,Q,77.,Iron,88,5);
        Structure.Torus(Deck+Axis*46.,Axis,Q+41.,43.,Nickel,88,5);
    }
    Structure.Tube(Axis*(EyeFloor-46.),Axis*(EyeFloor+315.),1913.,1750.,Basalt,56);
    Structure.Band(Axis*(EyeFloor+339.),Axis,1367.,1721.,112.,Iron,56);
    Lights.Band(Axis*(EyeFloor+418.),Axis,1407.,1451.,0.,Ice,56);
}

// Only the recessed iris rotates. Keep the silhouette, trench and all port
// coordinates stationary so the server and every client see the same surface.
static void HelixIris(FBatch& Mechanism,FBatch& Indicator)
{
    const C Teal=Paint(0x6abed2,.69f);
    for (int32 I=0;I<15;++I)
    {
        const double A=I*Circle/15.;
        const V B=Plane(Y,Z,A), D=Plane(Y,Z,A+.354);
        const V P=Plane(Y,Z,A+.63),Q=Plane(Y,Z,A+.996);
        Mechanism.Face(B*1354.,D*1354.,Q*421.+X*175.,P*421.+X*175.,X,I%3?Iron:Nickel);
        Indicator.Panel(B*1173.+X*42.,B*97.,Cross(X,B)*24.,X,Teal);
    }
    Mechanism.Tube(X*52.,X*202.,442.,379.,Black,40);
    Indicator.Band(X*215.,X,184.,298.,0.,Teal,40);
}

static bool HelixContact(V Local,double Radius)
{
    const double Range=Local.Size();
    if (Range>HullRadius+632.+Radius) return false;
    const double Height=FMath::Abs(Local.Z);
    if (Height<TrenchHalf-52.-Radius)
    {
        const double Angle=FMath::Atan2(Local.Y,Local.X);
        const double Pitch=Circle/12.;
        const double ToBerth=FMath::Abs(Angle-Pitch*FMath::RoundToInt(Angle/Pitch));
        const double Rail=ToBerth*TrenchFloor<790.+Radius?462.:219.;
        return Local.Size2D()<=TrenchFloor+Rail+Radius;
    }
    const V Axis=EyeAxis();
    const double Axial=Dot(Local,Axis);
    if (Axial>0.)
    {
        const double Q=(Local-Axis*Axial).Size();
        if (Q<13531.-Radius)
        {
            const double Slope=2.*EyeRise*Q/(EyeRadius*EyeRadius);
            const double Instrument=Q<1890.+Radius?590.:0.;
            const double Depth=FMath::Max(EyeHeight(Q)+92.,EyeFloor+Instrument);
            return Axial<=Depth+Radius*FMath::Sqrt(1.+Slope*Slope);
        }
        if (Q<14986.+Radius) return Axial<=EyeFloor+EyeRise+265.+Radius;
    }
    return Range<=HullRadius+146.+Radius;
}

// One generated alloy atlas shared by every district. Short nested runs of
// edge-lit panels, ribs, vents and patch repairs read at progressively lower
// altitude. A complete mip pyramid keeps the seams stable during a flyby.
static UTexture2D* HullAtlas()
{
    static TWeakObjectPtr<UTexture2D> Cache;
    if (UTexture2D* Previous=Cache.Get()) return Previous;
    constexpr int32 Size=1024;
    UTexture2D* Image=UTexture2D::CreateTransient(Size,Size,PF_B8G8R8A8);
    if (!Image || !Image->GetPlatformData()) return nullptr;
    TArray<FColor> Ink;
    Ink.Init(FColor(86,91,97,255),Size*Size);
    FRandomStream Dice(30971);
    auto Fill=[&](int32 Left,int32 Top,int32 Width,int32 Height,int32 Tone)
    {
        const uint8 L=uint8(FMath::Clamp(Tone,0,255));
        const int32 Right=FMath::Min(Left+Width,Size),Bottom=FMath::Min(Top+Height,Size);
        for (int32 J=Top;J<Bottom;++J)
            for (int32 I=Left;I<Right;++I)
                Ink[J*Size+I]=FColor(L,L,L,255);
    };
    for (int32 Row=0;Row<Size;)
    {
        const int32 H=Dice.RandRange(18,63), Key=Dice.RandRange(184,215);
        for (int32 Col=0;Col<Size;)
        {
            const int32 W=Dice.RandRange(22,107);
            const int32 Base=Dice.RandRange(0,8)?Key+Dice.RandRange(-27,25):Dice.RandRange(104,143);
            Fill(Col+1,Row+1,W-1,H-1,Base);
            Fill(Col+1,Row+1,W-1,1,Base+43);
            Fill(Col+W-1,Row+1,1,H-1,Base-39);
            const int32 Type=Dice.RandRange(0,6);
            if (Type==0 || Type==1)
            {
                const int32 Cut=Dice.RandRange(9,W-8);
                Fill(Col+Cut,Row+1,1,H-1,Base-49);
                Fill(Col+Cut+1,Row+1,W-Cut-2,H-2,Base+18);
                Fill(Col+2,Row+H-6,Cut-3,3,Base-36);
                Fill(Col+W-7,Row+4,3,3,Base-74);
            }
            else if (Type==2)
            {
                Fill(Col+4,Row+4,W-8,H-8,Base-103);
                for (int32 J=5;J<H-5;J+=4) Fill(Col+5,Row+J,W-10,2,Base-29);
            }
            else
            {
                for (int32 J=0;J<4;++J)
                {
                    const int32 A=Dice.RandRange(3,W-6), B=Dice.RandRange(3,H-6);
                    Fill(Col+A,Row+B,Dice.RandRange(2,W-A-1),Dice.RandRange(2,H-B-1),
                         Base+Dice.RandRange(-39,21));
                }
            }
            Col+=W;
        }
        Row+=H;
    }
    auto& Mips=Image->GetPlatformData()->Mips;
    for (int32 I=0,N=Size;N>0;++I,N/=2)
    {
        if (I>=Mips.Num()) Mips.Add(new FTexture2DMipMap());
        auto& Mip=Mips[I];
        Mip.SizeX=static_cast<uint16>(N);
        Mip.SizeY=static_cast<uint16>(N);
        Mip.SizeZ=1;
        const int32 Bytes=N*N*4;
        Mip.BulkData.Lock(LOCK_READ_WRITE);
        void* Destination=Mip.BulkData.Realloc(Bytes);
        FMemory::Memcpy(Destination,Ink.GetData(),Bytes);
        Mip.BulkData.Unlock();
        // Luminance-weighted 2 x 2 box reduction, performed in the old buffer.
        for (int32 J=0;J<N/2;++J)
        {
            for (int32 K=0;K<N/2;++K)
            {
                const int32 T=J*N*2+K*2;
                const int32 A=Ink[T].R,B=Ink[T+1].R,D=Ink[T+N].R,E=Ink[T+N+1].R;
                const uint8 Grey=uint8(FMath::Sqrt((A*A+B*B+D*D+E*E)*.25));
                Ink[J*(N/2)+K]=FColor(Grey,Grey,Grey,255);
            }
        }
    }
    Image->SRGB=true;
    Image->NeverStream=true;
    Image->Filter=TF_Trilinear;
    Image->UpdateResource();
    Cache=Image;
    return Image;
}
}

void FApogeeOrbitBuilder::Citadel()
{
    using namespace ApogeeOrbitDetail;
    const V Centre=HelixCentre(World.Places[3]);
    USceneComponent* Parent=Pivot(Centre);
    FBatch Shell,Utility,Lights,Mechanism,Indicator;
    HelixPlates(Shell,Utility,Lights);
    HelixChannel(Utility,Lights);
    HelixEye(Shell,Utility,Lights);
    HelixIris(Mechanism,Indicator);

    UMaterialInstanceDynamic* Alloy=Finish(Coating,.27f,.58f,.73f);
    if (Alloy)
        if (UTexture2D* Atlas=HullAtlas()) Alloy->SetTextureParameterValue(TEXT("Albedo"),Atlas);
    Upload(Shell,Alloy,Parent);
    UMaterialInstanceDynamic* Hardware=Finish(Coating,.46f,.49f,.31f);
    Upload(Utility,Hardware,Parent);
    Upload(Lights,Surface,Parent,false);
    World.Rotunda=Pivot(EyeAxis()*(EyeFloor+412.),Parent);
    Upload(Mechanism,Hardware,World.Rotunda.Get());
    Upload(Indicator,Surface,World.Rotunda.Get(),false);
}

namespace ApogeeOrbitDetail
{
static V TransitAxis() { return V(970.,554.,153.).GetSafeNormal(); }
}

void FApogeeOrbitBuilder::Gateway()
{
    using namespace ApogeeOrbitDetail;
    const V Axis=TransitAxis();
    const V Centre=World.Places[4]+Axis*5500.;
    World.Gate=Pivot(Centre);
    World.InnerGate=Pivot(Centre);
    FBatch FrameMesh,Shuttle,Halo;
    const C Dark=Paint(0x343542),Alloy=Paint(0x99828a),Bone=Paint(0xd0bda6);
    FrameMesh.Band(O,X,11520.,13600.,1270.,Dark,128);
    FrameMesh.Band(O,X,13240.,13660.,1680.,Alloy,128);
    FrameMesh.Band(O,X,11410.,11820.,1600.,Iron,128);
    for(double S : {-1.,1.})
    {
        FrameMesh.Torus(X*(S*893.),X,13540.,43.,Warm,126,6);
        FrameMesh.Torus(X*(S*825.),X,11425.,57.,Violet,126,6);
    }
    for(int32 J=0;J<36;++J)
    {
        const double A=Circle*J/36.;
        const V D=Plane(Y,Z,A), U=Cross(X,D);
        for(double S : {-1.,1.})
        {
            const V Face=X*S;
            FrameMesh.Band(Face*783.,X,11920.,13120.,379.,J%3?Bone:Brass,4,A-.073,.146);
            FrameMesh.Solid(D*12520.+Face*987.,D*352.,U*595.,Face*46.,Dark);
            FrameMesh.Solid(D*12520.+Face*1042.,D*53.,U*445.,Face*20.,J%6?Warm:Cold);
        }
        if(J%3==0)
        {
            const V Base=D*13730.;
            FrameMesh.Solid(Base,D*320.,U*312.,X*1110.,Dark);
            FrameMesh.Tube(Base,Base+D*1810.,323.,207.,Alloy,9);
            FrameMesh.Tube(Base+D*1770.,Base+D*2010.,202.,135.,Warm,9);
            FrameMesh.Rod(Base+U*996.,Base+D*1330.,76.,Brass,6);
            FrameMesh.Rod(Base-U*996.,Base+D*1330.,76.,Brass,6);
            Disc(Halo,Base+D*2010.,D*1310.,U*920.,Paint(0xff7230,.39f),14);
        }
    }
    Shuttle.Band(O,X,9890.,11080.,602.,Iron,128);
    Shuttle.Band(O,X,9760.,10020.,285.,Violet,128);
    for(int32 I=0;I<24;++I)
    {
        const double A=I*Circle/24.;
        const V D=Plane(Y,Z,A),U=Cross(X,D);
        Shuttle.Band(O,X,9910.,11380.,1190.,I%3?Dark:Bone,6,A-.103,.206);
        Shuttle.Solid(D*9850.,X*760.,U*200.,D*473.,Iron);
        Shuttle.Solid(D*9400.,X*790.,U*147.,D*105.,Cold);
        for(double S : {-1.,1.})
            Shuttle.Band(X*(S*646.),X,10280.,10460.,95.,Violet,6,A-.093,.186);
    }
    // A hollow central corridor keeps the glowing transit lens flyable.
    for(int32 J=0;J<=14;++J)
    {
        const double T=J/14.;
        const double R=5650.+T*4140.;
        C Tint=Mix(Paint(0x4e3fda),Paint(0xc385ff),T);
        Tint.A=float(.52*T*T*T);
        for(int32 K=0;K<=120;++K)
        {
            const double A=K*Circle/120.;
            const V D=Plane(Y,Z,A);
            const double Wobble=FMath::Sin(A*8.-T*3.1)*195.*(1.-T);
            const V P=D*(R+Wobble)+X*(390.+430.*FMath::Cos(A*3.+T*6.28));
            const int32 L=Halo.Point(P,-X,Tint,UV(K/120.,T));
            if(J&&K) Halo.Cell(L-122,L-121,L,L-1,-X);
        }
    }
    for(int32 I=0;I<7;++I)
        Halo.Torus(O,X,8410.+I*179.,18.+I*4.,Paint(0x8e94ff,.12f+I*.04f),144,4);
    const FRotator Bearing=Axis.Rotation();
    for(int32 K=0;K<64;++K)
    {
        const V P=Bearing.RotateVector(Plane(Y,Z,Circle*K/64.));
        const V Q=Bearing.RotateVector(Plane(Y,Z,Circle*(K+1)/64.));
        Block(Centre+P*12680.,Centre+Q*12680.,1510.);
        Block(Centre+P*10250.,Centre+Q*10250.,1040.);
    }
    for(int32 I=0;I<12;++I)
    {
        const V D=Bearing.RotateVector(Plane(Y,Z,I*Circle/12.));
        Block(Centre+D*13520.,Centre+D*15740.,372.);
    }
    World.Gate->SetRelativeRotation(Bearing);
    Upload(FrameMesh,Surface,World.Gate.Get());
    Upload(Shuttle,Surface,World.InnerGate.Get());
    if(Veil) Upload(Halo,Veil,World.Gate.Get(),false);
}

namespace ApogeeOrbitDetail
{
static double CoastElevation(double R)
{
    // Match the radius of the ellipsoid at Florida's latitude. Below 300 km
    // this stable expression also preserves centimetre precision at the pad.
    constexpr double Radius=637100000.;
    return -635.-R*R/(Radius+FMath::Sqrt(Radius*Radius-R*R));
}

static void CoastTile(FBatch& Mesh,double Inner,double Outer,double Width,double East,double North)
{
    constexpr int32 Steps=144;
    constexpr int32 Rows=16;
    for(int32 I=0;I<=Rows;++I)
    {
        const double R=Inner+(Outer-Inner)*I/Rows;
        for(int32 J=0;J<=Steps;++J)
        {
            const V D=Plane(X,Y,Circle*J/Steps);
            const V P=D*R+Z*CoastElevation(R);
            const V N=(Z+D*(R/637100000.)).GetSafeNormal();
            // The orthophotos use a north-positive UV origin. UE's image
            // origin is top left, so the complete vertical coordinate flips.
            const UV Tex(East+P.Y/Width,1.-North-P.X/Width);
            const int32 K=Mesh.Point(P,N,C::White,Tex);
            if(I&&J) Mesh.Cell(K-Steps-2,K-Steps-1,K,K-1,N);
        }
    }
}

// The Cape imagery is cropped to land and a narrow strip of sea. Sweep a
// continuous Atlantic mesh just offshore over the unphotographed tiles.
// Coordinates are north and east in km relative to the pad. More cross-shore
// samples near the beach keep the shallow band smooth at low altitude.
static void Atlantic(FBatch& Water)
{
    struct FShorePoint { double North,East; };
    static constexpr FShorePoint Coast[]={
        {-90.,19.},{-80.,15.4},{-66.,8.5},{-53.,4.1},{-39.,-.5},{-26.,-1.6},
        {-21.,-1.4},{-17.,-.20},{-15.,1.4},{-13.35,3.8},{-12.5,4.92},{-11.65,5.34},
        {-11.,5.03},{-9.85,4.17},{-7.35,2.84},{-5.7,2.12},{-3.2,1.56},
        {-1.35,1.21},{-.6,1.14},{0.,1.069},{.52,.98},{1.,.89},{1.6,.754},
        {2.1,.69},{2.86,.34},{3.47,-.034},{4.14,-.69},{6.,-2.14},{10.,-5.05},
        {13.,-6.84},{16.,-8.67},{19.,-10.6},{28.,-16.3},{42.,-24.25},
        {55.,-32.5},{69.,-39.23},{82.,-44.84},{90.,-47.6}
    };
    constexpr double Radius=89.4;
    constexpr int32 Columns=72;
    int32 Row=0;
    for(int32 I=1;I<int32(UE_ARRAY_COUNT(Coast));++I)
    {
        const FShorePoint A=Coast[I-1],B=Coast[I];
        const int32 Count=FMath::Max(3,FMath::RoundToInt((B.North-A.North)/.73));
        for(int32 J=(I==1?0:1);J<=Count;++J)
        {
            const double T=double(J)/Count;
            const double North=FMath::Clamp(A.North+(B.North-A.North)*T,-Radius,Radius);
            const double End=FMath::Sqrt(FMath::Max(0.,Radius*Radius-North*North));
            const double Edge=FMath::Clamp(A.East+(B.East-A.East)*T,-End,End);
            for(int32 K=0;K<=Columns;++K)
            {
                const double Delta=(End-Edge)*FMath::Pow(double(K)/Columns,2.34);
                const double East=Edge+Delta;
                const V Horizontal=V(North,East,0)*100000.;
                const V P=Horizontal+Z*(CoastElevation(Horizontal.Size())+137.);
                const V N=(Z+Horizontal/637100000.).GetSafeNormal();
                const double Bank=FMath::Exp(-Delta*.52);
                const double Stream=.93+.035*FMath::Sin(3.2*North+East*2.7)+
                    .031*FMath::Sin(North*.54-East*6.8)+.026*FMath::Cos(East*.92-North*.71);
                C Hue=Mix(Paint(0x103554,.019f),Paint(0x2d6876,.041f),Bank*Stream);
                Hue=Value(Hue,Stream);
                const int32 Index=Water.Point(P,N,Hue,UV(P.X*.001,P.Y*.001));
                if(Row&&K) Water.Cell(Index-Columns-2,Index-Columns-1,Index,Index-1,N);
            }
            ++Row;
        }
    }
}

static void CloudBank(FBatch& Cloud,V Pos,double Size,FRandomStream& Random)
{
    // Build orthogonal lobes around a common skeleton. The thin upper and lower
    // sheets are visible from oblique and overhead cameras near the tropopause.
    const V ToCentre=V(-Pos.X,-Pos.Y,0).GetSafeNormal();
    const V Lateral=Cross(ToCentre,Z);
    for(int32 K=0;K<9;++K)
    {
        const double T=K*.25-1.;
        const double Gain=(1.-T*T*.64)*(.41+.39*Random.FRand());
        const V Offset=Lateral*T+ToCentre*(Random.FRand()*.64-.32);
        const V P=Pos+Offset*Size+Z*(Gain*Size*.22);
        const double R=Size*Gain;
        const C Colour=Mix(Paint(0xe4e1dc,.43f),Paint(0xffe6c9,.57f),Random.FRand());
        Disc(Cloud,P,Lateral*R,Z*(R*.47),Colour,11,1.77);
        Disc(Cloud,P+Z*(R*.18),Lateral*R,ToCentre*(R*.74),Colour,11,1.6);
    }
}

static void Rail(FBatch& Mesh,V A,V B,int32 Count,const C& Tone)
{
    for(int32 K=0;K<=Count;++K)
    {
        const V Base=A+(B-A)*(double(K)/Count);
        Mesh.Rod(Base,Base+Z*106.,3.8,Tone,5);
    }
    Mesh.Rod(A+Z*56.,B+Z*56.,3.3,Tone,5);
    Mesh.Rod(A+Z*106.,B+Z*106.,4.7,Tone,6);
    Mesh.Beam(A+Z*8.,B+Z*8.,5.,16.,Tone);
}

static void Tower(FBatch& Steel,FBatch& Beacon,V Base,double Height)
{
    const V Top=Base+Z*Height;
    const V Offsets[]={V(1,1,0),V(-1,1,0),V(-1,-1,0),V(1,-1,0)};
    constexpr int32 Sections=15;
    auto Corner=[&](int32 Side,int32 Level)
    {
        const double T=double(Level)/Sections;
        return Base+Offsets[Side%4]*(372.-T*284.)+Z*(T*Height);
    };
    for(int32 Level=0;Level<Sections;++Level)
    {
        const C Hue=(Level>=8&&(Level/2)%2==1)?Paint(0xbf3527):Porcelain;
        for(int32 Side=0;Side<4;++Side)
        {
            const V A=Corner(Side,Level), B=Corner(Side+1,Level);
            const V D=Corner(Side,Level+1), E=Corner(Side+1,Level+1);
            Steel.Tube(A,D,19.-Level*.57,18.43-Level*.57,Hue,7,false);
            Steel.Rod(A,B,9.,Hue,6);
            Steel.Rod(A,E,6.,Hue,5);
            Steel.Rod(B,D,6.,Hue,5);
            if(Level==0) Steel.Box(A+Z*60.,V(158,158,160),Nickel);
        }
        if(Level%3==2)
        {
            const double Width=(Corner(0,Level)-Corner(2,Level)).X+54.;
            Steel.Box(Base+Z*(Height*Level/Sections),V(Width,Width,23),Hue);
        }
    }
    Steel.Box(Top,V(290,290,38),Porcelain);
    Steel.Tube(Top,Top+Z*924.,42.,16.,Ivory,12);
    Steel.Tube(Top+Z*924.,Top+Z*1221.,11.,7.,Nickel,8);
    Beacon.Ball(Top+Z*1222.,V(21,21,31),Ruby,10,7);
    for(double S : {-1.,1.})
    {
        Steel.Rod(Top+X*(S*140.),Top+X*(S*140.)+Z*226.,6.,Iron,6);
        Steel.Rod(Top+Y*(S*140.),Top+Y*(S*140.)+Z*226.,6.,Iron,6);
    }
}

static void CryoTank(FBatch& Steel,V Base,double R,double Height,bool Vertical)
{
    const V Axis=Vertical?Z:X;
    const V Bottom=Vertical?Base+Z*91.:Base+Z*(R+90.)-Axis*(Height*.5);
    const V Top=Bottom+Axis*Height;
    Steel.Tube(Bottom,Top,R,R,White,28);
    const V Cap=Vertical?V(R,R,R*.42):V(R*.42,R,R);
    Steel.Ball(Top,Cap,Porcelain,24,10);
    if(!Vertical) Steel.Ball(Bottom,Cap,Porcelain,24,10);
    for(int32 J=0;J<=5;++J)
    {
        const V Point=Bottom+Axis*(Height*J/5.);
        Steel.Rod(Point-Axis*6.,Point+Axis*6.,R+5.,J==4?Paint(0x3574a3):Nickel,24);
    }
    if(Vertical)
    {
        Steel.Tube(Base,Bottom,R*1.03,R*1.03,Iron,24);
        Steel.Torus(Top+Z*(R*.32),Z,R*.85,5.,Brass,28,5);
        for(int32 J=0;J<10;++J)
        {
            const V P=Top+Plane(X,Y,J*Circle/10.)*(R*.85);
            Steel.Rod(P,P+Z*(R*.32),5.,Brass,5);
        }
        for(double K : {-27.,27.})
            Steel.Rod(Bottom-Y*(R+13.)+X*K,Top-Y*(R+13.)+X*K+Z*147.,4.,Iron,6);
        for(double K=0.;K<Height+145.;K+=42.)
        {
            const V P=Bottom-Y*(R+13.)+Z*K;
            Steel.Rod(P-X*27.,P+X*27.,3.,Iron,5);
        }
    }
    else
    {
        for(double T : {.18,.82})
            Steel.Box(Base+Axis*(Height*(T-.5))+Z*(R*.43),V(122,R*1.67,R*.86),Iron);
    }
    Steel.Tube(Top,Top+Axis*(R*.53),R*.14,R*.14,Nickel,12);
    Steel.Rod(Top+Axis*(R*.53),Top+Axis*(R*.53)-Y*(R+99.),13.,White,8);
    const V Elbow=Top+Axis*(R*.53)-Y*(R+99.);
    Steel.Rod(Elbow,V(Elbow.X,Elbow.Y,Base.Z+35.),13.,White,8);
}

static void ServiceShed(FBatch& Trim,V Base,double Length,double Width,double Height)
{
    const C Wall=Paint(0xc0c6c7);
    Trim.Box(Base+Z*(Height*.5),V(Length,Width,Height),Wall);
    const V Roof=Base+Z*(Height+7.);
    Trim.Box(Roof,V(Length+37.,Width+37.,29),Iron);
    Trim.Box(Roof+Z*17.,V(Length,Width,11),Porcelain);
    for(double X0=-Length*.47;X0<Length*.48;X0+=147.)
    {
        Trim.Box(Roof+Z*21.+X*X0,V(12,Width,13),Nickel);
        for(double S : {-1.,1.})
            Trim.Box(Base+X*X0+Y*(S*Width*.5)+Z*(Height*.5),V(8,15,Height),Nickel);
    }
    for(double S : {-1.,1.})
    {
        const V Facade=Base+X*(S*Length*.5);
        Trim.Box(Facade+Z*(Height*.4),V(14,Width*.62,Height*.8),Iron);
        for(int32 J=0;J<10;++J)
            Trim.Box(Facade+Z*(Height*(.04+J*.078)),V(16,Width*.607,Height*.066),Nickel);
        Trim.Box(Facade+Z*(Height*.89),V(19,Width*.69,19),Window);
    }
    Trim.Box(Roof+Z*102.+X*(Length*.31),V(372,251,181),Nickel);
    for(int32 J=0;J<2;++J)
    {
        const V Fan=Roof+Z*194.+X*(Length*.31-82.+J*164.);
        Trim.Tube(Fan,Fan+Z*12.,73.,73.,Black,16);
        Trim.Torus(Fan+Z*16.,Z,73.,4.,White,16,5);
    }
}
}

void FApogeeOrbitBuilder::Launch()
{
    using namespace ApogeeOrbitDetail;
    const V Sunrise=V(.51,.91,.41).GetSafeNormal();
    World.Sky=Pivot(O);
    FRandomStream Weather(45109);
    {
        FBatch Sky,DiscMesh,Corona;
        Sky.Sphere(O,V(43800000.),112,76,true,[Sunrise](const V& D){
            const double Elev=FMath::Max(0.,D.Z);
            const double Solar=FMath::Max(0.,Dot(D,Sunrise));
            const C Horizon=Mix(Paint(0xb7d2e5),Paint(0xffcea4),FMath::Pow(Solar,4.0));
            const C Air=Mix(Paint(0x508ac9),Paint(0x123765),FMath::Pow(Elev,.68));
            C Colour=Mix(Air,Horizon,FMath::Exp(-Elev*7.7));
            Colour=Mix(Colour,Paint(0xffdda7),FMath::Pow(Solar,34.)*.54);
            if(D.Z<0.) Colour=Mix(Colour,Paint(0x8eabc0),-D.Z*2.);
            return Colour;
        });
        World.SkyTone=Finish(Unlit,0,1,1.58f);
        Upload(Sky,World.SkyTone.Get(),World.Sky.Get(),false);
        SunDisk(DiscMesh,Corona,Sunrise,37100000.,247000.);
        Upload(DiscMesh,Finish(Unlit,0,1,22.f),World.Sky.Get(),false);
        if(Veil) Upload(Corona,Veil,World.Sky.Get(),false);
    }
    Directional(Sunrise,Paint(0xffe0c3),7.65f,true);
    Directional(V(-.44,-.7,.96),Paint(0x9ac4ff),2.26f,false);
    Directional(V(-.15,.42,-.8),Paint(0xffbd9b),.71f,false);
    // Aligned orthophoto rings use the same vertices on both sides of
    // every seam. No overlaid coplanar quads or altitude-dependent popping.
    {
        struct FTile { double Inner,Outer,Width,East,North; const TCHAR* Name; };
        const FTile Tiles[]={
            {0.,145000.,429662.,.546049,.53884,TEXT("T_Cape16")},
            {145000.,1350000.,3437300.,.552631,.45798,TEXT("T_Cape13")},
            {1350000.,8940000.,20623790.,.467105,.472163,TEXT("T_Cape10")}
        };
        for(const FTile& Tile : Tiles)
        {
            FBatch Sheet;
            CoastTile(Sheet,Tile.Inner,Tile.Outer,Tile.Width,Tile.East,Tile.North);
            Upload(Sheet,Finish(Coating,0.f,.97f,.15f,Tile.Name),nullptr,false);
        }
        FBatch Water;
        Atlantic(Water);
        UMaterialInterface* Sea=ApogeeMaterials::Load(TEXT("M_Water"));
        Upload(Water,Sea?Sea:Surface,nullptr,false);
        FBatch Atmosphere,Outer;
        constexpr int32 Sections=144;
        for(int32 Row=0;Row<=44;++Row)
        {
            const double R=8940000.*FMath::Pow(Row/44.,1.8);
            for(int32 I=0;I<=Sections;++I)
            {
                const V D=Plane(X,Y,Circle*I/Sections);
                const V P=D*R+Z*(CoastElevation(R)+345.);
                const double Ray=FMath::Pow(FMath::Max(0.,Dot(D,Sunrise)),4.);
                C Hue=Mix(Paint(0xadc8df),Paint(0xf9cdab),Ray);
                Hue.A=float(FMath::Clamp(R/8090000.,0.,1.));
                const int32 K=Atmosphere.Point(P,Z,Hue,UV(0,0));
                if(I&&Row) Atmosphere.Cell(K-Sections-2,K-Sections-1,K,K-1,Z);
            }
        }
        for(int32 Row=0;Row<=20;++Row)
        {
            const double R=8940000.+1220000.*Row;
            for(int32 I=0;I<=Sections;++I)
            {
                const V D=Plane(X,Y,Circle*I/Sections);
                const V P=D*R+Z*CoastElevation(R);
                const double Ray=FMath::Pow(FMath::Max(0.,Dot(D,Sunrise)),4.);
                C Hue=Mix(Paint(0xadc8df),Paint(0xf9cdab),Ray);
                Hue=Mix(Hue,Paint(0xc3deef),Row/34.);
                const int32 K=Outer.Point(P,Z,Hue,UV(0,0));
                if(I&&Row) Outer.Cell(K-Sections-2,K-Sections-1,K,K-1,Z);
            }
        }
        if(Haze) Upload(Atmosphere,Haze,nullptr,false);
        Upload(Outer,Finish(Unlit,0,1,1.07f),nullptr,false);
    }
    if(Haze)
    {
        World.Banks=Pivot(O);
        FBatch Clouds,Shade;
        for(int32 J=0;J<49;++J)
        {
            const double T=Weather.FRand();
            const double Range=132000.+T*T*4470000.;
            const double Layer=(J%3==0?424000.:149000.)+Weather.FRand()*72000.;
            const V P=Plane(X,Y,Circle*Weather.FRand())*Range+Z*Layer;
            const double Size=(31900.+Range*.056)*(.59+Weather.FRand());
            CloudBank(Clouds,P,Size,Weather);
            const V Shadow=P-Sunrise*(Layer/Sunrise.Z);
            const V Ground=V(Shadow.X,Shadow.Y,CoastElevation(Shadow.Size())+114.);
            Disc(Shade,Ground,X*(Size*1.67),Y*Size,Paint(0x152439,.19f),12,2.1);
        }
        // Project each lobe onto the curved surface above both sea and land.
        // A flat shadow plane would slice through the ocean near the horizon.
        for(V& P : Shade.P) P.Z=CoastElevation(P.Size2D())+222.;
        Upload(Clouds,Haze,World.Banks.Get(),false);
        Upload(Shade,Haze,nullptr,false);
    }
    FBatch Deck,Steel,Marks,Flashes,BuildingsMesh;
    const C Cement=Paint(0xa6a59f),Stone=Paint(0x858889),Asphalt=Paint(0x57595b);
    const C Oxide=Paint(0xcc4628),Safety=Paint(0xf0b337),Limestone=Paint(0xc9c5b8);
    // The cradle surrounds an open exhaust well. Nothing extends through
    // the 24 m diameter flight cylinder above the zero plane.
    Deck.Box(V(0,0,-638),V(11000,11800,47),Stone);
    Deck.Box(V(-3100,0,-594),V(4200,4140,51),Cement);
    for(double S : {-1.,1.})
    {
        const V Curb(0,S*1650.,-333.);
        Deck.Box(Curb,V(5670,1630,563),Cement);
        BoxBlock(Curb,V(5670,1630,563));
        Deck.Box(V(S*2220.,0,-336.),V(1190,1660,554),Stone);
        Deck.Box(V(0,S*843.,-350),V(3660,58,514),Asphalt);
        Steel.Box(V(0,S*1280.,-55.),V(3290,819,75),Basalt);
        Steel.Box(V(0,S*1020.,-13.),V(3210,231,24),Iron);
        for(int32 I=-7;I<=7;++I)
        {
            const V P(I*197.,S*1350.,-12.);
            Steel.Box(P,V(140,602,18),I%3?Nickel:Iron);
            Steel.Box(P+Y*(S*334.),V(49,101,9),Safety);
        }
        for(int32 I=-5;I<=5;++I)
            Deck.Box(V(I*435.,S*2110.,-51.),V(430,689,14),I%2?Stone:Cement);
        Rail(Steel,V(-2820.,S*2430.,-41.),V(2820.,S*2430.,-41.),28,Safety);
        Lattice(Steel,V(-575,S*642,-204),V(585,S*642,-204),185,310,7,17,Iron);
        Lattice(Steel,V(S*610,-712,-204),V(S*610,712,-204),176,296,7,17,Nickel);
        // Fire-water headers, sleeves and the elbows feeding the spray bars.
        for(int32 J=0;J<3;++J)
        {
            const double R=J==0?44.:19.;
            const V A(-2720.,S*(1800.+131.*J),19.);
            const V B(2680.,A.Y,A.Z);
            Steel.Rod(A,B,R,J?Ivory:Oxide,12);
            Steel.Rod(B,V(2680.,A.Y,-583.),R,J?Ivory:Oxide,12);
            for(int32 K=0;K<12;++K)
            {
                const V P=A+X*(K*473.);
                Steel.Rod(P-X*7.,P+X*7.,R+5.,Nickel,12);
                Steel.Box(P-Z*36.,V(28,92,58),Iron);
            }
        }
        // Down-sloping access ramps to the apron.
        const V Start(-2800.,S*1660.,-61.),End(-5480.,S*1660.,-566.);
        Deck.Beam(Start,End,1040.,86.,Cement);
        for(double K : {-445.,445.})
            Marks.Beam(Start+Y*K+Z*45.,End+Y*K+Z*45.,12.,8.,Safety);
    }
    Steel.Band(V(0,0,-51),Z,384,835,101,Iron,56);
    Steel.Band(V(0,0,-17),Z,423,737,30,Nickel,56);
    for(int32 I=0;I<32;++I)
    {
        const V D=Plane(X,Y,I*Circle/32.);
        const V U=Cross(Z,D);
        Steel.Solid(D*578.-Z*5.,D*151.,U*24.,Z*4.,I%2?Black:Iron);
        Steel.Tube(D*786.-Z*8.,D*786.,13.,13.,Nickel,7);
    }
    Deck.Beam(V(-1180,0,-543),V(0,0,-296),1590.,115.,Asphalt);
    Deck.Beam(V(0,0,-296),V(1170,0,-562),1590.,115.,Asphalt);
    // Service tower: climbing cage, lift shaft, truss bays, access decks,
    // tapering lightning mast and the retracted upper crew access walkway.
    const V Core(823,2590,0);
    BoxBlock(Core+Z*3510.,V(1110,1120,7360));
    Lattice(Steel,Core-Z*545.,Core+Z*7140.,986.,1007.,17,31.,Porcelain);
    Steel.Box(Core+Z*3190.,V(387,411,7380),Iron);
    for(double S : {-1.,1.})
    {
        Steel.Box(Core+Y*(S*218.)+Z*3190.,V(334,23,7360),Nickel);
        Steel.Box(Core+X*(S*194.)+Z*3190.,V(17,331,7360),Basalt);
        for(int32 J=0;J<3;++J)
            Steel.Rod(Core+V(S*318.,-122.+95.*J,-540.),Core+V(S*318.,-122.+95.*J,6940.),
                18.-J*4.,J?Nickel:Oxide,10);
    }
    for(int32 Level=0;Level<10;++Level)
    {
        const V Base=Core+Z*(Level*776.-13.);
        Steel.Box(Base,V(1085,1190,32),Iron);
        Steel.Box(Base+Z*18.,V(1060,1165,12),Level%3?Nickel:Oxide);
        for(double S : {-1.,1.})
        {
            Rail(Steel,Base+V(523.*S,-570.,20.),Base+V(523.*S,571.,20.),6,Safety);
            Rail(Steel,Base+V(-516.,571.*S,20.),Base+V(516.,571.*S,20.),6,Safety);
            Steel.Box(Base+V(-553.,S*422.,-4.),V(11,97,28),Pearl);
        }
        if(Level<9)
        {
            const double Sign=(Level%2?1.:-1.);
            const V Lower=Base+V(-328.,Sign*382.,24.);
            const V Upper=Base+V(328.,Sign*382.,800.);
            Steel.Beam(Lower,Upper,163.,31.,Nickel);
            for(int32 K=0;K<25;++K)
                Steel.Box(Lower+(Upper-Lower)*(double(K)/25.)+Z*17.,V(37,156,9),Iron);
            for(double K : {-83.,83.})
                Steel.Rod(Lower+Y*K+Z*91.,Upper+Y*K+Z*91.,4.,Safety);
        }
        if(Level==2||Level==5||Level==8)
        {
            const V End=Base+V(-511.,-1240.,0);
            Lattice(Steel,Base-Y*534.,End,278.,162.,5,11.,White);
            Steel.Box(End+Z*91.,V(301,128,251),Level==8?White:Iron);
            Steel.Rod(Base+Z*498.,End+Z*124.,6.,Nickel,6);
            Steel.Rod(Base+V(-410.,-480.,587.),End+Z*155.,6.,Nickel,6);
            BoxBlock(End+V(188.,311.,40.),V(615,737,312));
        }
    }
    Steel.Box(Core+Z*7220.,V(970,968,426),Porcelain);
    Steel.Box(Core+V(-492.,0,7255),V(19,976,129),Basalt);
    Steel.Box(Core+V(0,-491.,7255),V(973,18,129),Window);
    Steel.Sign(Core+V(-498.,0,7082.),Y,Z,98.,TEXT("LC 40"),Black);
    Steel.Box(Core+Z*7476.,V(1035,1087,93),Oxide);
    Steel.Tube(Core+Z*7510.,Core+Z*9090.,64.,16.,White,13);
    Flashes.Ball(Core+Z*9090.,V(24),Ruby,10,7);
    // High perimeter towers and the slack grounded cables between them.
    const V Masts[]={{-4690.,-4910.,-608.},{4410.,-4910.,-608.},{4760.,4810.,-608.},{-4690.,4810.,-608.}};
    for(int32 I=0;I<4;++I)
    {
        const V Base=Masts[I];
        Tower(Steel,Flashes,Base,9470.);
        const V A=Base+Z*9660.,B=Masts[(I+1)%4]+Z*9660.;
        Block(Base,A,316.);
        for(int32 J=0;J<16;++J)
        {
            const double T=J/16.,T1=(J+1)/16.;
            const V P=A+(B-A)*T-Z*(1350.*T*(1.-T));
            const V Q=A+(B-A)*T1-Z*(1350.*T1*(1.-T1));
            Steel.Rod(P,Q,4.,Iron,5);
        }
        const V Outer=V(A.X,A.Y,0).GetSafeNormal();
        for(double S : {-1.,1.})
        {
            const V Anchor=Base+Outer*7510.+Cross(Outer,Z)*(S*2450.);
            Steel.Rod(A-Z*220.,Anchor,5.3,Iron,6);
            Deck.Box(Anchor,V(310.,240.,172.),Cement);
        }
    }
    // A broad paved apron and access road connect to the visible causeway.
    for(double S : {-1.,1.})
    {
        Deck.Box(V(0,S*10120.,-634.),V(12650,8390,52),Cement);
        Deck.Box(V(S*9480.,0,-636.),V(8070,10240,36),Stone);
        for(int32 I=0;I<=23;++I)
        {
            const V P(-5990.+I*519.,S*6590.,-601.);
            Marks.Box(P,V(258,18,6),White);
            Marks.Box(P+Y*(S*355.),V(504,16,6),Safety);
        }
    }
    Deck.Beam(V(-4900.,0,-625.),V(-23700.,-3640.,-625.),1250.,53.,Asphalt);
    for(double K : {-573.,573.})
        Marks.Beam(V(-4900.,K,-593.),V(-23700.,-3640.+K,-593.),17.,5.,Limestone);
    for(int32 I=0;I<3;++I)
    {
        const V Base(-4430.+I*2610.,-11110.,-601.);
        CryoTank(BuildingsMesh,Base,864.,2657.+I*411.,true);
        Block(Base,Base+Z*(2730.+I*411.),890.);
        const V Foot=V(-3870.+I*3940.,9430.,-603.);
        CryoTank(BuildingsMesh,Foot,429.,2760.,false);
        CryoTank(BuildingsMesh,Foot+Y*1550.,429.,2760.,false);
        BoxBlock(Foot+V(0,750,476),V(3170,2510,980));
    }
    ServiceShed(BuildingsMesh,V(-8630,2990,-614),4610.,2670.,1190.);
    ServiceShed(BuildingsMesh,V(8690,-1860,-614),3260.,4380.,1820.);
    ServiceShed(BuildingsMesh,V(-20100,-3100,-629),6540.,3100.,2600.);
    BoxBlock(V(-8630,2990,-19),V(4610,2670,1190));
    BoxBlock(V(8690,-1860,296),V(3260,4380,1820));
    BoxBlock(V(-20100,-3100,671),V(6540,3100,2600));
    // Elevated water reservoir and gravity line to the pad.
    const V Water(9060,3530,-614);
    for(int32 I=0;I<8;++I)
    {
        const V P=Water+Plane(X,Y,Circle*I/8.)*674.;
        const V Q=Water+Plane(X,Y,Circle*(I+1)/8.)*674.;
        BuildingsMesh.Tube(P,P+Z*3970.,62.,41.,White,10);
        for(int32 J=0;J<4;++J)
            BuildingsMesh.Rod(P+Z*(J*956.),Q+Z*((J+1)*956.),13.,Iron,6);
    }
    BuildingsMesh.Rod(Water,Water+Z*4220.,163.,Porcelain,18);
    BuildingsMesh.Ball(Water+Z*4270.,V(1260,1260,930),White,32,18);
    BuildingsMesh.Torus(Water+Z*4190.,Z,1259.,18.,Nickel,32,6);
    BuildingsMesh.Tube(Water+Z*4980.,Water+Z*5330.,165.,165.,White,12);
    BuildingsMesh.Rod(Water+Z*104.,V(3070.,2590.,-494.),115.,White,16);
    Flashes.Ball(Water+Z*5340.,V(26),Ruby,10,7);
    Block(Water,Water+Z*3960.,713.);
    Block(Water+Z*4270.,Water+Z*4270.,1190.);
    // Sparse coastal scrub breaks up the nearby horizon at human scale.
    for(int32 I=0;I<320;++I)
    {
        const double A=Weather.FRand()*Circle;
        const double Range=20800.+Weather.FRand()*44100.;
        const V Pos=Plane(X,Y,A)*Range+Z*CoastElevation(Range);
        if(FMath::Abs(Pos.Y-Pos.X*.18)<4910.||Pos.Y>51000.) continue;
        const double R=190.+Weather.FRand()*322.;
        const C Hue=Mix(Paint(0x233d30),Paint(0x76824f),Weather.FRand()*.85);
        BuildingsMesh.Ball(Pos+Z*(R*.17),V(R*1.52,R,R*.81),Hue,7,4);
        if(I%5==1) BuildingsMesh.Ball(Pos+V(120.,-313.,R*.4),V(R*.6,R*.78,R*1.12),Hue,7,4);
    }
    UMaterialInterface* Concrete=ApogeeMaterials::Load(TEXT("M_Concrete"));
    Upload(Deck,Concrete?Concrete:Surface);
    Upload(Steel,Surface);
    Upload(Marks,Surface,nullptr,false);
    Upload(BuildingsMesh,Surface);
    World.Beacons=Pivot(O);
    Upload(Flashes,Surface,World.Beacons.Get(),false);
    // Independent rolls of condensation and steam expand along the trench
    // as thrust rises. Front, side and top layers remain visible on ascent.
    if(Haze)
    {
        for(int32 I=0;I<10;++I)
        {
            USceneComponent* Parent=Pivot(O);
            World.Plumes.Add(Parent);
            FBatch Vapour;
            for(int32 J=0;J<9;++J)
            {
                const double T=J/8.;
                const double S=.69+Weather.FRand()*.6;
                const V P(2310.*T,Weather.FRand()*1180.-590.,T*842.+Weather.FRand()*337.);
                const C A=Mix(Paint(0xd0c2ae,.65f),Paint(0xece9df,.37f),T);
                Disc(Vapour,P,Y*(S*895.),Z*(S*694.),A,11,1.66);
                Disc(Vapour,P,X*(S*1310.),Z*(S*973.),A,11,2.4);
                Disc(Vapour,P+Z*190.,X*(S*1170.),Y*(S*1020.),A,11,2.2);
            }
            Upload(Vapour,Haze,Parent,false);
            Parent->SetVisibility(false,true);
        }
    }
}

namespace ApogeeOrbitDetail
{
// All module fittings use an orthogonal local frame. N points out of the
// pressure volume and R points to the viewer's right when facing that rack.
static void InstrumentRack(FBatch& Cabin,FBatch& Displays,V Base,V N,double Width,int32 Style)
{
    const V R=Cross(Z,N);
    const double HalfWidth=Width*.5;
    const C Panel=Style%4==0?Ivory:Style%4==2?Porcelain:White;
    const C Denim=Paint(0x2a4664),Straps=Paint(0x556676),Sky=Paint(0x4389d4,.14f);
    const V Front=Base-N*9.;
    auto Plate=[&](double X0,double Z0,double Deep,double W,double H,double D,const C& Tone)
    {
        Cabin.Solid(Front+R*X0+Z*Z0-N*Deep,R*(W*.5),Z*(H*.5),N*(D*.5),Tone);
    };
    auto Decal=[&](double X0,double Z0,double Deep,double W,double H,const C& Tone)
    {
        Displays.Panel(Front+R*X0+Z*Z0-N*Deep,R*(W*.5),Z*(H*.5),-N,Tone);
    };
    Plate(0,158.,-3.,Width-2.,213.,6.,Panel);
    Plate(0,121.,.1,Width-6.,1.4,.4,Nickel);
    Plate(0,232.,.1,Width-6.,1.2,.5,Nickel);
    Plate(-HalfWidth+2.,157.,.4,2.,206.,1.,Iron);
    // Retention handles, lever latches and a colour-coded rack identifier.
    for(double K : {81.,245.})
    {
        const V P=Front+Z*K+R*(HalfWidth-14.);
        Cabin.Rod(P-R*9.,P-R*9.-N*6.,1.27,Nickel,5);
        Cabin.Rod(P+R*9.,P+R*9.-N*6.,1.27,Nickel,5);
        Cabin.Rod(P-R*9.-N*6.,P+R*9.-N*6.,1.47,Style%3?Denim:Orange,6);
    }
    Decal(-HalfWidth+15.,245.,.32,17.,10.,White);
    Decal(-HalfWidth+15.,248.,.53,16.,2.,Style%3?Denim:Red);
    Decal(-HalfWidth+16.,244.,.54,11.,1.,Iron);
    Decal(-HalfWidth+15.,242.,.54,13.,1.,Nickel);
    for(double K : {-1.,1.})
    {
        const double A=K*Width*.232;
        Plate(A,103.,1.,Width*.39,18.,2.,Nickel);
        for(int32 I=-2;I<=2;++I)
            Decal(A,103.+I*2.9,2.4,Width*.36,1.3,Black);
    }
    switch(Style%6)
    {
        case 0:
        case 4:
        {
            // Demountable workstation with a telemetry graph and a keyboard.
            const V P=Front+Z*174.-N*9.;
            const double W=FMath::Min(44.,HalfWidth-8.);
            Cabin.Solid(P+N*4.,R*W,Z*31.,N*4.,Basalt);
            Decal(0,174.,9.26,2.*W-5.,55.,Window);
            Decal(0,196.,9.5,2.*W-9.,5.,Sky);
            for(int32 K=-2;K<=2;++K)
                Decal(0,171.+K*8.,9.43,2.*W-9.,.48,Denim);
            for(int32 K=0;K<21;++K)
            {
                const double T=K/20.;
                const double Height=3.+18.*(.5+.5*FMath::Sin(T*10.+Style))*FMath::Sin(T*Half);
                Decal((T-.5)*(2.*W-16.),157.+Height*.5,9.78,(W-8.)*.078,Height,K%7?Cold:Warm);
            }
            Plate(0,138.,7.,2.*W+2.,3.,15.,Iron);
            for(int32 J=0;J<4;++J)
                Displays.Panel(Front+Z*139.8-N*(5.+2.45*J),R*(W-6.),N*.84,Z,Black);
            Plate(0,218.,1.,2.*W,11.,3.,Denim);
            for(int32 I=-3;I<=3;++I)
                Decal(I*7.,218.,2.83,3.,3.,I==3?Warm:I%2?Green:Nickel);
            break;
        }
        case 1:
        {
            // Soft stowage bags in a crossed restraint web.
            const C Canvas=Paint(0xc9be9e);
            for(int32 K=0;K<2;++K)
            {
                const double A=(K?.24:-.24)*Width;
                Plate(A,176.,3.8,Width*.445,89.,7.,K?Canvas:Ivory);
                for(double J : {-1.,1.})
                    Plate(A+J*Width*.14,176.,7.7,3.8,91.,1.3,Straps);
                Decal(A,196.,8.63,Width*.23,14.,White);
                Decal(A,199.,8.85,Width*.21,3.,Red);
                Decal(A,194.,8.86,Width*.19,2.,Black);
            }
            for(double K : {152.,184.})
                Plate(0,K,8.7,Width-7.,3.,.8,Denim);
            break;
        }
        case 2:
        {
            // Environmental experiment rack, sample tubes behind a dark bezel.
            Plate(0,176.,1.8,Width-16.,86.,3.6,Iron);
            Decal(0,176.,3.94,Width-24.,77.,Window);
            for(int32 J=-2;J<=2;++J)
            {
                const V P=Front+R*(Width*J*.137)-N*6.;
                Cabin.Tube(P+Z*145.,P+Z*208.,4.,4.,J%2?Nickel:Porcelain,9);
                Cabin.Tube(P+Z*154.,P+Z*(168.+8.*(J+2)),4.36,4.36,J%2?Sky:Paint(0x75b28c,.12f),9);
                Cabin.Tube(P+Z*206.,P+Z*211.,4.7,4.7,Ruby,8);
            }
            Decal(0,141.,9.2,Width-24.,3.,Cold);
            break;
        }
        case 3:
        {
            for(int32 J=0;J<4;++J)
            {
                const double H=140.+J*24.;
                Plate(0,H,1.46,Width-12.,21.,2.82,J%2?Porcelain:Ivory);
                Decal(0,H,3.,31.,6.,Basalt);
                Plate(0,H,3.3,22.,1.94,1.25,Nickel);
                Decal(HalfWidth-14.,H,3.1,4.,7.,J==0?Orange:Denim);
            }
            break;
        }
        default:
        {
            Plate(0,179.,1.,Width-10.,87.,2.,Denim);
            for(int32 J=0;J<3;++J)
            {
                const double X0=Width*(J-1)*.243;
                const V Dial=Front+R*X0+Z*199.;
                Cabin.Tube(Dial,Dial-N*4.,10.,10.,Iron,14);
                Cabin.Tube(Dial-N*4.,Dial-N*5.,8.,8.,White,14);
                const V Pointer=Plane(R,Z,.65+J*.77);
                Cabin.Beam(Dial-N*5.2-Pointer*2.,Dial-N*5.2+Pointer*7.,.55,.59,Red);
                for(int32 K=0;K<3;++K)
                    Decal(X0,177.-K*13.,2.4,Width*.147,5.,K==J?Warm:Cold);
            }
            const C Cable[]={Iron,Red,White};
            for(int32 J=0;J<3;++J)
            {
                const V P=Front+Z*(151.+J*1.72)-N*(4.+J*2.);
                const V A=P-R*26.,B=P+R*28.;
                const V Mid=P-Z*(19.+J*2.);
                Cabin.Rod(A,Mid-R*11.,1.19,Cable[J],6);
                Cabin.Rod(Mid-R*11.,Mid+R*6.,1.19,Cable[J],6);
                Cabin.Rod(Mid+R*6.,B,1.19,Cable[J],6);
            }
            break;
        }
    }
}

static void Passage(FBatch& Cabin,FBatch& Displays,V A,V B,int32 Style)
{
    const V D=(B-A).GetSafeNormal(),U=Cross(Z,D);
    const double Length=(B-A).Size();
    const V Mid=(A+B)*.5,Along=(B-A)*.5;
    const int32 Count=FMath::Max(1,FMath::RoundToInt(Length/126.));
    const double Step=Length/Count;
    const C Alloy=Paint(0xa6a7a5),Blue=Paint(0x316999),Tile=Paint(0xd0cec7);
    Cabin.Panel(Mid,Along,U*148.,Z,Iron);
    Cabin.Panel(Mid+Z*320.,Along,U*148.,-Z,Iron);
    for(double S : {-1.,1.})
    {
        const V N=U*S;
        const V Wall=Mid+N*148.;
        Cabin.Panel(Wall+Z*160.,Along,Z*111.,-N,Iron);
        Cabin.Face(A+N*93.,B+N*93.,B+N*148.+Z*50.,A+N*148.+Z*50.,Z-N,Alloy);
        Cabin.Face(A+N*93.+Z*320.,B+N*93.+Z*320.,B+N*148.+Z*270.,A+N*148.+Z*270.,-Z-N,White);
        const V Lower=Mid+N*94.+Z*6.;
        Cabin.Rod(Lower-Along,Lower+Along,2.4,Iron,7);
        // Long conduits and insulated bundles disappear into the next hatch.
        const C Colours[]={Ivory,Nickel,Blue,Orange};
        for(int32 K=0;K<4;++K)
        {
            const V P=Wall-N*(13.+K*6.2)+Z*(270.+K*5.5);
            Cabin.Rod(P-Along,P+Along,K==0?5.:2.79,Colours[K],8);
        }
        const V RailPos=Wall-N*19.+Z*65.;
        Cabin.Rod(RailPos-Along,RailPos+Along,2.27,Style%3==2?Orange:Blue,8);
        for(int32 K=0;K<Count;++K)
        {
            const V Base=A+D*(Step*(K+.5));
            InstrumentRack(Cabin,Displays,Base+N*148.,N,Step,Style+K+(S>0?3:0));
            Cabin.Rod(Base+N*129.+Z*65.,Base+N*145.+Z*65.,2.,Nickel,6);
            Cabin.Solid(Base+N*116.+Z*281.,D*3.1,(N-Z)*17.,(N+Z)*2.1,Nickel);
            // Diagonal kick panels, orienting stripes, grab loops and ceiling LEDs.
            Cabin.Solid(Base+N*113.+Z*25.,D*(Step*.45),(N+Z)*17.,(Z-N)*2.,Tile);
            Cabin.Solid(Base+N*70.+Z*314.,D*(Step*.47),N*8.,Z*5.,Nickel);
            Cabin.Solid(Base+N*70.+Z*308.,D*(Step*.422),N*6.,Z*1.3,K%5?Pearl:Warm);
            const V Loop=Base+N*111.+Z*278.;
            Cabin.Rod(Loop-D*27.,Loop+D*27.,1.85,Blue,7);
            for(double L : {-27.,27.})
                Cabin.Rod(Loop+D*L,Loop+D*L+N*11.+Z*12.,1.8,Nickel,6);
            Cabin.Panel(Base+N*81.+Z*.42,D*(Step*.481),N*5.,Z,Porcelain);
            Displays.Panel(Base+N*80.+Z*.65,D*(Step*.375),N*1.64,Z,K%5?Cold:Warm);
        }
    }
    for(int32 K=0;K<Count;++K)
    {
        const V Base=A+D*(Step*(K+.5));
        const V Beam=D*(Step*.488);
        Cabin.Panel(Base+Z*.22,Beam,U*73.,Z,K%2?Tile:Porcelain);
        Cabin.Panel(Base+Z*319.6,Beam,U*54.,-Z,K%3?White:Ivory);
        Cabin.Solid(Base+Z*314.,D*12.,U*39.,Z*4.,Porcelain);
        for(int32 I=-2;I<=2;++I)
            Cabin.Panel(Base+D*(I*3.7)+Z*309.7,D*.7,U*33.,-Z,Iron);
        for(double K0 : {-1.,1.})
        {
            Cabin.Panel(Base+U*(K0*60.)+Z*.41,D*(Step*.345),U*2.8,Z,Nickel);
            Cabin.Panel(Base+U*(K0*49.)+Z*.45,D*11.,U*1.8,Z,Iron);
        }
    }
}

// One octagonal opening profile drives both the actual rings and the walk
// volume test. Each profile is expressed in a transverse u,z plane.
static constexpr double DoorWidth=106., DoorBottom=9., DoorTop=293., Cut=38.;
static V Opening(V Base,V Side,int32 I,double Extra)
{
    const double W=DoorWidth+Extra,Low=DoorBottom-Extra,High=DoorTop+Extra;
    const double Chamfer=Cut+.42*Extra;
    switch(I%8)
    {
        case 0:return Base-Side*(W-Chamfer)+Z*Low;
        case 1:return Base+Side*(W-Chamfer)+Z*Low;
        case 2:return Base+Side*W+Z*(Low+Chamfer);
        case 3:return Base+Side*W+Z*(High-Chamfer);
        case 4:return Base+Side*(W-Chamfer)+Z*High;
        case 5:return Base-Side*(W-Chamfer)+Z*High;
        case 6:return Base-Side*W+Z*(High-Chamfer);
        default:return Base-Side*W+Z*(Low+Chamfer);
    }
}

struct FBulkhead
{
    V Base, Axis;
    const TCHAR* Front;
    const TCHAR* Rear;
};
static const FBulkhead Doors[]={
    {V(-2130,0,0),X,TEXT("HUB"),TEXT("QUEST")},
    {V(-792,0,0),X,TEXT("HUB"),TEXT("QUEST")},
    {V(873,0,0),X,TEXT("DESTINY"),TEXT("HUB")},
    {V(2160,0,0),X,TEXT("NODE 2"),TEXT("DESTINY")},
    {V(3060,0,0),X,TEXT("ZVEZDA"),TEXT("NODE 2")},
    {V(400,-970,0),Y,TEXT("HUB"),TEXT("KIBO")},
    {V(400,849,0),Y,TEXT("CUPOLA"),TEXT("HUB")},
    {V(2600,-783,0),Y,TEXT("NODE 2"),TEXT("AIRLOCK")},
    {V(2600,927,0),Y,TEXT("RELAY"),TEXT("NODE 2")}
};

static void Bulkhead(FBatch& Cabin,FBatch& Displays,const FBulkhead& Door)
{
    const V D=Door.Axis,U=Cross(Z,D),Base=Door.Base;
    for(int32 J=0;J<8;++J)
    {
        const V A=Opening(Base,U,J,0.),B=Opening(Base,U,J+1,0.);
        const V C0=Opening(Base,U,J,17.),D0=Opening(Base,U,J+1,17.);
        const V Normal=Base+Z*151.-(A+B)*.5;
        Cabin.Face(A-D*12.,B-D*12.,B+D*12.,A+D*12.,Normal,Iron);
        for(double S : {-1.,1.})
        {
            const V F=D*S;
            const V K=F*12.;
            Cabin.Face(A+K,B+K,D0+K,C0+K,F,Porcelain);
            Cabin.Rod(A+K,B+K,1.54,Nickel,6);
            if(J==1||J==3||J==5||J==7)
                Cabin.Rod(A+K+F*2.,B+K+F*2.,1.69,Green,6);
            // Bridge the outer ring to the rectangular liner.
            const V Ends[]={
                -U*90.,U*90.,U*148.+Z*50.,U*148.+Z*270.,
                U*90.+Z*320.,-U*90.+Z*320.,-U*148.+Z*270.,-U*148.+Z*50.
            };
            Cabin.Face(C0+K,D0+K,Base+Ends[(J+1)%8]+K,Base+Ends[J]+K,F,Nickel);
        }
    }
    for(double S : {-1.,1.})
    {
        const V Face=D*S;
        const V Right=U*(-S);
        const V Sign=Base+Z*306.+Face*16.;
        Cabin.Solid(Sign,Right*77.,Z*11.,Face*3.2,Basalt);
        Displays.Sign(Sign+Face*3.4,Right,Z,15.,S<0?Door.Front:Door.Rear,Pearl);
        Cabin.Solid(Base+Right*119.+Z*167.,Right*10.,Z*17.,Face*18.,Window);
        Displays.Panel(Base+Right*119.+Z*171.+Face*18.6,Right*6.,Z*5.,Face,Green);
        Displays.Panel(Base+Right*119.+Z*157.+Face*18.6,Right*6.,Z*1.6,Face,Warm);
        for(double K : {-1.,1.})
        {
            const V Handle=Base+U*(K*117.)+Face*19.+Z*100.;
            Cabin.Rod(Handle-Z*21.,Handle+Z*21.,2.,Orange,7);
            for(double H : {-21.,21.})
                Cabin.Rod(Handle+Z*H,Handle+Z*H-Face*9.,1.9,Nickel,6);
        }
    }
}
}

namespace ApogeeOrbitDetail
{
static void EndModule(FBatch& Cabin,FBatch& Displays,FBatch& Glass,V Base,V N,bool Dome,const TCHAR* Word)
{
    const V Right=Cross(Z,N),Eye=Base+Z*160.;
    const double R=Dome?119.:79.;
    const V Front=Eye-N*7.;
    // A solid ring connects the circular end to the square pressure hull.
    for(int32 I=0;I<64;++I)
    {
        const V A=Plane(Right,Z,Circle*I/64.);
        const V B=Plane(Right,Z,Circle*(I+1)/64.);
        const double RA=240.,RB=240.;
        Cabin.Face(Eye+A*R,Eye+B*R,Eye+B*RB,Eye+A*RA,-N,Porcelain);
    }
    Cabin.Band(Front,N,R-4.,R+19.,16.,Nickel,48);
    Cabin.Band(Front-N*10.,N,R+4.,R+9.,4.,Iron,48);
    Cabin.Torus(Front-N*12.,N,R-2.,3.,Ivory,48,7);
    for(int32 I=0;I<16;++I)
    {
        const V D=Plane(Right,Z,I*Circle/16.);
        const V P=Front+D*(R+14.);
        Cabin.Tube(P-N*7.,P-N*11.,2.38,2.38,Iron,6);
        if(I%4==0) Cabin.Tube(P-N*11.,P-N*12.,1.4,1.4,Green,8);
    }
    if(Dome)
    {
        // Six outward-facing windows and the central hexagonal observation
        // pane leave the sky dome and the Earth's limb unobstructed.
        const V Lens=Eye+N*86.;
        for(int32 I=0;I<6;++I)
        {
            const double T=Circle*I/6.;
            const V D=Plane(Right,Z,T),E=Plane(Right,Z,T+Circle/6.);
            const V P=Lens+D*54.,Q=Lens+E*54.;
            const V A=Eye+D*121.,B=Eye+E*121.;
            Cabin.Beam(P,Q,8.5,8.5,White);
            Cabin.Beam(A,P,9.,12.,Nickel);
            Cabin.Rod(A-N*5.,P-N*5.,2.3,White,7);
            Cabin.Beam(A,B,9.,14.,Iron);
            Cabin.Ball(P,V(6.6),White,10,6);
            const C Tint=I%3?Paint(0x5ca4bc,.066f):Paint(0x81d0ed,.11f);
            Glass.Face(A,B,Q,P,-N-D,Tint);
            Glass.Face(Lens,Lens+D*.1,P,Q,-N,Paint(0x80e5ff,.036f));
        }
        // External equipment silhouettes beyond the edge of the windows.
        const V Mount=Eye+N*358.+Right*303.-Z*96.;
        Lattice(Cabin,Mount-Z*333.,Mount+Z*398.,73.,74.,6,3.8,Nickel);
        SolarSail(Cabin,Mount+Right*328.+Z*169.,Right,Z,579.,281.,10,5,false);
        Antenna(Cabin,Eye+N*348.-Right*248.-Z*183.,N+Right*.45+Z*.8,72.);
        Cabin.Solid(Eye-N*19.-Z*105.,Right*75.,N*23.,Z*6.,Iron);
        for(int32 J=-3;J<=3;++J)
        {
            const V Panel=Eye-N*23.-Z*98.+Right*(J*19.);
            Displays.Panel(Panel,N*10.,Right*8.6,Z,Window);
            Displays.Panel(Panel+N*4.+Z*.29,N*1.2,Right*7.,Z,J%3?Green:Warm);
        }
    }
    else
    {
        Cabin.Tube(Eye,Eye-N*9.,R,R,White,42);
        Cabin.Band(Eye-N*11.,N,47.,58.,5.,Porcelain,36);
        Cabin.Tube(Eye-N*12.,Eye-N*18.,13.,13.,Basalt,16);
        Cabin.Torus(Eye-N*21.,N,31.,2.6,Orange,28,6);
        for(int32 J=0;J<6;++J)
        {
            const V D=Plane(Right,Z,Circle*J/6.);
            Cabin.Rod(Eye-N*18.+D*9.,Eye-N*21.+D*31.,1.7,Orange,6);
            Cabin.Solid(Eye+D*69.-N*13.,D*7.,Cross(N,D)*4.,N*4.,Nickel);
        }
        for(double K : {-1.,1.})
        {
            const V A=Eye+Right*(K*109.)-N*20.;
            Cabin.Rod(A-Z*53.,A+Z*53.,2.56,Orange,7);
            for(double H : {-53.,53.})
                Cabin.Rod(A+Z*H,A+Z*H+N*19.,2.5,Nickel,6);
        }
        Displays.Panel(Eye-N*3.-Z*121.,Right*49.,Z*9.,-N,Paint(0xce3f29));
        Displays.Sign(Eye-N*3.4-Z*121.,Right,Z,9.,TEXT("SEALED"),White);
    }
    Cabin.Solid(Eye+Z*139.-N*9.,Right*64.,Z*12.,N*8.,Basalt);
    Displays.Sign(Eye+Z*139.-N*17.4,Right,Z,14.,Word,Pearl);
}

// Fit a short octagonal node at each four-way junction. Illuminated markers
// on all four corners can be read from either the laboratory or the spine.
static void Node(FBatch& Cabin,FBatch& Displays,V Base,int32 Which)
{
    Cabin.Panel(Base,X*148.,Y*148.,Z,Porcelain);
    Cabin.Panel(Base+Z*320.,X*148.,Y*148.,-Z,White);
    Cabin.Tube(Base+Z*319.,Base+Z*313.,77.,77.,Nickel,24);
    Cabin.Band(Base+Z*310.,Z,59.,69.,6.,Pearl,28);
    Cabin.Band(Base+Z*.48,Z,68.,74.,.4,Iron,24);
    Cabin.Band(Base+Z*.66,Z,41.,47.,.44,Paint(0x357699),24);
    const TCHAR* LabelsA[]={TEXT("DESTINY"),TEXT("CUPOLA"),TEXT("QUEST"),TEXT("KIBO")};
    const TCHAR* LabelsB[]={TEXT("ZVEZDA"),TEXT("RELAY"),TEXT("DESTINY"),TEXT("AIRLOCK")};
    for(int32 J=0;J<4;++J)
    {
        const V D=Plane(X,Y,Quarter*J),U=Cross(Z,D);
        const V P=Base+D*148.;
        const V Sign=P+Z*298.;
        Cabin.Solid(Sign,D*8.,U*95.,Z*16.,Paint(0x263e58));
        Displays.Sign(Sign-D*8.4,U,Z,18.,Which?LabelsB[J]:LabelsA[J],Pearl);
        Cabin.Rod(P+U*145.,P+U*145.+Z*320.,6.,Nickel,8);
        for(double H : {0.,320.})
        {
            const V Offset=Z*H, Rise=Z*(H==0?50.:-50.);
            for(double S : {-1.,1.})
            {
                const V A=P+U*(S*92.)+Offset,B=P+U*(S*148.)+Offset;
                Cabin.Face(A,B,B+Rise,A+Rise*.01,-D,Ivory);
            }
        }
        const V Arrow=Base+D*109.+Z*.6;
        for(double S : {-1.,1.})
            Displays.Beam(Arrow+D*14.,Arrow-D*12.+U*(S*18.),3.,.34,Cold);
    }
}
}

void FApogeeOrbitBuilder::Inside()
{
    using namespace ApogeeOrbitDetail;
    FBatch Cabin,Displays,Glass;
    const V Start(-2900,0,0),End(3900,0,0);
    const V A(400,0,0),B(2600,0,0);
    // Keep the passage liner continuous. Raised hatch rims are centred on
    // service bays and each lip has a matching spherical collision test.
    auto Run=[&](V From,V To,int32 Index)
    {
        const V Along=(To-From).GetSafeNormal();
        V Tail=From;
        for(const FBulkhead& Door : Doors)
        {
            if(Dot(Door.Axis,Along)<.99 || FMath::Abs(Dot(Door.Base-From,Cross(Z,Along)))>.1) continue;
            if(Dot(Door.Base-From,Along)<=0 || Dot(To-Door.Base,Along)<=0) continue;
            Passage(Cabin,Displays,Tail,Door.Base-Along*12.,Index++);
            Tail=Door.Base+Along*12.;
        }
        Passage(Cabin,Displays,Tail,To,Index);
        const int32 Count=FMath::Max(1,FMath::RoundToInt((To-From).Size()/490.));
        for(int32 I=0;I<Count;++I)
        {
            const V P=From+(To-From)*((I+.5)/Count)+Z*229.;
            const C Hue=(I+Index)%4?Paint(0xe4f0ff):Paint(0xffeddb);
            LampAt(P,Hue,12.4f,542.f);
        }
    };
    Run(Start,A-X*148.,0);
    Run(A+X*148.,B-X*148.,1);
    Run(B+X*148.,End,4);
    for(int32 I=0;I<2;++I)
    {
        const V Hub=I?B:A;
        Run(Hub-Y*1550.,Hub-Y*148.,I+2);
        Run(Hub+Y*148.,Hub+Y*1800.,I+4);
        Node(Cabin,Displays,Hub,I);
        LampAt(Hub+Z*208.,Paint(0xd0eaff),12.8f,521.f);
    }
    for(const FBulkhead& Door : Doors) Bulkhead(Cabin,Displays,Door);
    EndModule(Cabin,Displays,Glass,Start,-X,false,TEXT("QUEST"));
    EndModule(Cabin,Displays,Glass,End,X,false,TEXT("ZVEZDA"));
    EndModule(Cabin,Displays,Glass,A-Y*1550.,-Y,false,TEXT("KIBO"));
    EndModule(Cabin,Displays,Glass,A+Y*1800.,Y,true,TEXT("CUPOLA"));
    EndModule(Cabin,Displays,Glass,B-Y*1550.,-Y,false,TEXT("AIRLOCK"));
    EndModule(Cabin,Displays,Glass,B+Y*1800.,Y,false,TEXT("RELAY"));
    LampAt(A+Y*1703.+Z*196.,Paint(0x82c4ff),14.7f,452.f);
    // The survey locations are marked on the actual floor. The label is
    // also legible when the HUD is hidden for a first-person exploration.
    const TCHAR* Names[]={TEXT("DESTINY"),TEXT("QUEST"),TEXT("KIBO"),TEXT("CUPOLA"),TEXT("ZVEZDA")};
    for(int32 J=0;J<5;++J)
    {
        const V D=J==1?-X:J==2?-Y:J==3?Y:X, Right=Cross(Z,D);
        const V P=World.Places[J]-Z*138.;
        Displays.Panel(P,Right*64.,D*22.,Z,Basalt);
        Displays.Panel(P+D*19.+Z*.2,Right*64.,D*1.5,Z,Cold);
        Displays.Sign(P+Z*.3,Right,D,15.,Names[J],Pearl);
    }
    Upload(Cabin,Surface,nullptr,false);
    Upload(Displays,Surface,nullptr,false);
    if(Haze) Upload(Glass,Haze,nullptr,false);
}

AApogeeOrbit::AApogeeOrbit()
{
    PrimaryActorTick.bCanEverTick=false;
    USceneComponent* Origin=CreateDefaultSubobject<USceneComponent>(TEXT("OrbitOrigin"));
    SetRootComponent(Origin);
    Origin->SetMobility(EComponentMobility::Movable);
}

void AApogeeOrbit::Build(int32 Biome)
{
    using namespace ApogeeOrbitDetail;
    for(int32 I=Pieces.Num()-1;I>=0;--I)
        if(IsValid(Pieces[I].Get())) Pieces[I]->DestroyComponent();
    Pieces.Reset();
    Plumes.Reset();
    Barriers.Reset();
    Buildings.Reset();
    Sky=nullptr;
    Vehicle=nullptr;
    Rotunda=nullptr;
    Gate=nullptr;
    InnerGate=nullptr;
    Banks=nullptr;
    Beacons=nullptr;
    SkyTone=nullptr;
    CarAnchor=O;
    CarCollider=INDEX_NONE;
    Mode=Biome;
    for(V& Place : Places) Place=O;
    FApogeeOrbitBuilder Builder(*this);
    switch(Mode)
    {
        case 3:
            Places[0]=V(96000,-28000,8500);
            Places[1]=V(129000,124000,18500);
            Places[2]=V(38000,-181000,36500);
            Places[3]=V(252000,-14000,24000);
            Places[4]=V(302000,174000,-22000);
            Builder.Space(false);
            Builder.Station();
            Builder.Roadster();
            Builder.Train();
            Builder.Citadel();
            Builder.Gateway();
            break;
        case 4:
            Builder.Launch();
            break;
        case 5:
            Places[0]=V(1200,0,140);
            Places[1]=V(-2400,0,140);
            Places[2]=V(400,-1300,140);
            Places[3]=V(400,1580,140);
            Places[4]=V(3300,0,140);
            Builder.Space(true);
            Builder.Inside();
            break;
        default: break;
    }
    Stream(GetActorLocation(),0.f);
}

FVector AApogeeOrbit::Port(int32 Index) const
{
    return GetActorTransform().TransformPosition(Places[FMath::Clamp(Index,0,4)]);
}

void AApogeeOrbit::Stream(FVector Location,float Seconds)
{
    using namespace ApogeeOrbitDetail;
    const V Local=GetActorTransform().InverseTransformPosition(Location);
    const double Time=FMath::IsFinite(Seconds)?double(Seconds):0.;
    if(Sky) Sky->SetRelativeLocation(Local);
    if(Mode==3)
    {
        // A slow tumble. Keep the centre fixed for network games
        // where a dedicated server has no local camera or animation tick.
        if(Vehicle) Vehicle->SetRelativeRotation(FRotator(
            -7.+13.*FMath::Sin(Time*.23),61.+Time*6.8,11.+Time*3.47));
        if(Rotunda)
        {
            FRotator Iris=EyeAxis().Rotation();
            Iris.Roll=Time*3.1;
            Rotunda->SetRelativeRotation(Iris);
        }
        if(InnerGate)
        {
            FRotator Rotation=TransitAxis().Rotation();
            Rotation.Roll=Time*5.45;
            InnerGate->SetRelativeRotation(Rotation);
        }
    }
    if(Mode==4)
    {
        const double Altitude=FMath::Max(0.,Local.Z);
        if(SkyTone)
        {
            const C Tint=Mix(C::White,C(.46f,.64f,.87f,1.f),Altitude/874000.);
            SkyTone->SetVectorParameterValue(TEXT("Tint"),Tint);
        }
        if(Banks) Banks->SetRelativeLocation(V(Time*361.,Time*710.,0));
        if(Beacons) Beacons->SetVisibility(FMath::Fmod(Time,1.52)<.87,true);
        const double Age=FMath::Sqrt(Altitude/213.);
        for(int32 I=0;I<Plumes.Num();++I)
        {
            USceneComponent* Puff=Plumes[I].Get();
            const double T=Age-.19*I;
            const double Gain=FMath::Clamp(T*1.78,0.,1.)*FMath::Clamp(1.-(T-15.)/12.,0.,1.);
            Puff->SetVisibility(Gain>.004,true);
            if(Gain<=.004) continue;
            const double Angle=(I%2?Half:0.)+(I/2-2)*.49+.12*FMath::Sin(T*.37+I);
            const double S=(.6+FMath::Sqrt(T)*.72)*Gain;
            const V Bias=Y*(T*T*4.1)+Z*(172.*T-278.);
            Puff->SetRelativeLocation(Plane(X,Y,Angle)*(T*(326.+I*54.))+Bias);
            Puff->SetRelativeRotation(FRotator(0.,Angle*360./Circle,0.));
            Puff->SetRelativeScale3D(V(S*1.31,S*(1.13+.14*FMath::Sin(T+I)),S*.89));
        }
    }
}

bool AApogeeOrbit::Obstructed(FVector Location,float Radius) const
{
    using namespace ApogeeOrbitDetail;
    const V P=GetActorTransform().InverseTransformPosition(Location);
    const double R=FMath::Max(0.,double(Radius));
    if(Mode==5)
    {
        if(P.Z<R||P.Z>320.-R) return true;
        // The spherical probe slides between the floor and ceiling bevels.
        // Leave the full junction open where the two runs overlap.
        const double ZGap=FMath::Min(P.Z,320.-P.Z);
        const double Limit=FMath::Min(124.-R,93.+ZGap*1.10-1.487*R);
        const bool Spine=P.X>=-2873.+R&&P.X<=3873.-R&&FMath::Abs(P.Y)<=Limit;
        const double Side=FMath::Min(FMath::Abs(P.X-400.),FMath::Abs(P.X-2600.));
        const bool Lab=P.Y>=-1523.+R&&P.Y<=1773.-R&&Side<=Limit;
        if(!Spine&&!Lab) return true;
        for(const FBulkhead& Door : Doors)
        {
            const V Offset=P-Door.Base;
            const double Gap=FMath::Max(0.,FMath::Abs(Dot(Offset,Door.Axis))-14.);
            if(Gap>R) continue;
            const double U=FMath::Abs(Dot(Offset,Cross(Z,Door.Axis)));
            // A parallel passage can have a door at the same axial station.
            if(U>148.+R) continue;
            const double Margin=FMath::Sqrt(FMath::Max(0.,R*R-Gap*Gap));
            if(U+Margin>DoorWidth || P.Z<DoorBottom+Margin || P.Z>DoorTop-Margin) return true;
            const double Dist=FMath::Min(P.Z-DoorBottom,DoorTop-P.Z);
            if(U+Margin*1.414214>DoorWidth-Cut+Dist) return true;
        }
        return false;
    }
    if(Mode==3 && HelixContact(P-HelixCentre(Places[3]),R)) return true;
    if(Mode==4&&P.Z<CoastElevation(FMath::Min(33000000.,P.Size2D()))+R) return true;
    for(const FBox& Box : Buildings)
        if(Box.ComputeSquaredDistanceToPoint(P)<=R*R) return true;
    for(const FApogeeOrbitBarrier& Barrier : Barriers)
    {
        const V Segment=Barrier.End-Barrier.Start;
        const double L2=Segment.SizeSquared();
        const double T=L2>1.e-8?FMath::Clamp(Dot(P-Barrier.Start,Segment)/L2,0.,1.):0.;
        const double Padding=R+Barrier.Radius;
        if((P-Barrier.Start-Segment*T).SizeSquared()<=Padding*Padding) return true;
    }
    return false;
}
