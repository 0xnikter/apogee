#include "ApogeeWorld.h"

#include "ApogeeMaterials.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SceneComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/TextRenderComponent.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "ProceduralMeshComponent.h"
#include "UObject/UObjectGlobals.h"

#include <algorithm>
#include <cmath>

// Work in metres around the actor. Only the API and component uploads use cm.
// Meshes have tile-local coordinates to keep vertex precision at long range.
namespace ApogeeLandscape
{
using V = FVector;
constexpr double Tau = 6.283185307179586;
constexpr double Unit = 100.0;
constexpr int32 Grid = 56;
constexpr double Step = 8.0;
constexpr double Span = Grid * Step;
constexpr int32 NumPorts = 5;
constexpr double WaterRoof = 320.0;
constexpr double PortRadius = 22.0;
constexpr int32 Caldera = 0, Meridian = 1, Pelagos = 2, Mars = 6;
enum EFinish : int32 { Surface, Dune, Rock, Concrete, Water, Glass, Veil, FinishCount };

static double Sat(double T) { return std::clamp(T, 0.0, 1.0); }
static double Mix(double A, double B, double T) { return A + (B-A)*T; }
static double Ramp(double A, double B, double T)
{
    const double F = Sat((T-A)/(B-A));
    return F*F*(3.0-2.0*F);
}
static double Sq(double X) { return X*X; }
static V UnitVector(V P)
{
    const double D = P.SizeSquared();
    return D > 1.e-14 ? P / std::sqrt(D) : V(0,0,1);
}
static V Cross(V A, V B) { return V::CrossProduct(A,B); }
static double Dot(V A, V B) { return V::DotProduct(A,B); }
static V Polar(double R, double A, double Z = 0.0)
{
    return V(R*std::cos(A), R*std::sin(A), Z);
}

// Integer noise keeps ridge outlines, colours and collision solids identical
// when a cell is unloaded and later approached from the opposite direction.
static uint32 Hash(int32 X, int32 Y, uint32 Salt)
{
    uint32 H = uint32(X)*0x9e3779b9u ^ uint32(Y)*0x85ebca77u ^ Salt;
    H ^= H>>16; H *= 0x7feb352du; H ^= H>>15; H *= 0x846ca68bu;
    return H ^ (H>>16);
}
struct FSeed
{
    uint32 State;
    double Next()
    {
        State = State * 1664525u + 1013904223u;
        return double(State >> 8) / 16777216.0;
    }
    double Range(double Lo, double Hi) { return Mix(Lo,Hi,Next()); }
};
static double Noise(double X, double Y)
{
    const int32 I = int32(std::floor(X)), J = int32(std::floor(Y));
    const double U = Ramp(0,1,X-I), W = Ramp(0,1,Y-J);
    auto At = [](int32 A, int32 B) { return (Hash(A,B,7199u)&65535u)/32767.5-1.0; };
    return Mix(Mix(At(I,J),At(I+1,J),U),Mix(At(I,J+1),At(I+1,J+1),U),W);
}

static V PortAxis(int32 Index)
{
    constexpr double Y[] = {0,-180,140,-160,110};
    const int32 I = std::clamp(Index,0,NumPorts-1);
    return V(900.0*I,Y[I],0);
}
static double Channel(double X)
{
    if (X < 0) return 80.0*std::sin(X*.0027);
    if (X >= 3600) return 110.0+94.0*std::sin((X-3600)*.0034);
    const int32 I = int32(X / 900.0);
    return Mix(PortAxis(I).Y,PortAxis(I+1).Y,(X-I*900.0)/900.0);
}
// The outbound leg bends through four ports. A narrower return passage
// rejoins the first port directly instead of dead-ending against a cliff.
static double ReturnGap(double X,double Y)
{
    const double U=std::clamp(X,0.0,3600.0);
    return std::hypot(X-U,Y-U*(110.0/3600.0));
}
static V NearestPort(double X)
{
    return PortAxis(int32(std::floor((X+450.0)/900.0)));
}
static double PortBase(int32 Biome, V C)
{
    if (Biome == Meridian) return 0.0;
    return (Biome == Pelagos ? -6.0 : 6.0)*std::sin(C.X*.0031);
}
static double DeckLevel(int32 Biome, V C)
{
    return PortBase(Biome,C) + (Biome == Meridian ? 3.8 : Biome == Pelagos ? 1.9 : 1.2);
}

static double Sample(int32 Biome, double X, double Y)
{
    if (Biome == Meridian) return 0;
    const V Port = NearestPort(X);
    const double Blend = Ramp(82,142,std::hypot(X-Port.X,Y-Port.Y));
    if (Blend <= 0.0) return PortBase(Biome,Port);
    const double Side = Y - Channel(X);
    const double Shelf = Ramp(84,304,std::abs(Side))*Ramp(31,83,ReturnGap(X,Y));
    const double N = Noise(X*.0064,Y*.0064);
    const double Ridges = 1.0-std::abs(Noise(X*.0091+N*.39,Y*.0106));
    const double Fine = Noise(X*.029,Y*.029);
    double Height;
    if (Biome == Pelagos)
    {
        Height = 6.8*N + 2.4*Fine + 1.8*std::sin(Y*.055 + X*.03);
        Height += Shelf*(12 + 43*Ridges + 24*N + 9*Fine);
    }
    else
    {
        const double Wind = std::sin(.057*X+.035*Y+2.7*N);
        Height = 4.7*N + 1.2*Fine + 1.52*Wind + .27*std::sin(.113*X+.071*Y+5.4*N);
        Height += Shelf*(8.1+27*Ridges+15.0*N+2.7*Fine);
        if (Biome == Mars)
        {
            // Low, broad impact basins, with a raised lip and central depression.
            const double U = X-224.0*std::round(X/224.0);
            const double W = Y-224.0*std::round(Y/224.0);
            const double D = std::hypot(U,W);
            Height += (.25+.75*Shelf)*(7.3*std::exp(-Sq((D-66.0)/10.0))-11.7*(1.0-Ramp(15,67,D)));
        }
    }
    return Mix(PortBase(Biome,Port),Height,Blend);
}

// Exact barycentric interpolation on the same diagonal used by Terrain().
static double Ground(int32 Biome, double X, double Y)
{
    const V Port = NearestPort(X);
    const double D = std::hypot(X-Port.X,Y-Port.Y);
    if (D <= PortRadius) return DeckLevel(Biome,Port);
    if (D < 34.0) return Mix(DeckLevel(Biome,Port),PortBase(Biome,Port),(D-PortRadius)/(34.0-PortRadius));
    if (Biome == Meridian) return 0;
    const double X0 = Step*std::floor(X/Step), Y0 = Step*std::floor(Y/Step);
    const double U = (X-X0)/Step, W = (Y-Y0)/Step;
    const double B = Sample(Biome,X0+Step,Y0), C = Sample(Biome,X0,Y0+Step);
    if (U+W < 1.0) return Sample(Biome,X0,Y0)*(1.0-U-W)+B*U+C*W;
    return Sample(Biome,X0+Step,Y0+Step)*(U+W-1.0)+B*(1.0-W)+C*(1.0-U);
}

static FColor Paint(uint32 RGB, double Shade = 1.0, double Glow = 0)
{
    // Procedural mesh vertex colours are already linear. Alpha is the
    // emissive mask on solids, or opacity on the optional additive veil.
    const auto ChannelByte = [Shade](uint32 C)
    {
        const double T = (C&255u)/255.0;
        return uint8(Sat(T*T*Shade)*255.0+.5);
    };
    return FColor(ChannelByte(RGB>>16),ChannelByte(RGB>>8),ChannelByte(RGB),uint8(Sat(Glow)*255+.5));
}

struct FSolid
{
    V A, B;
    double Radius; // >0 capsule, zero rectangular solid, <0 elliptical column

    bool Touches(V P, double R) const
    {
        if (Radius > 0)
        {
            const V AB = B-A;
            const double T = Sat(Dot(P-A,AB)/std::max(1.e-8,AB.SizeSquared()));
            return (P-(A+AB*T)).SizeSquared() <= Sq(Radius+R);
        }
        const V D = P-A;
        const double DX=std::abs(D.X)-B.X, DY=std::abs(D.Y)-B.Y, DZ=std::abs(D.Z)-B.Z;
        if (DX>R || DY>R || DZ>R) return false;
        if (Radius < 0)
            return Sq(D.X/(B.X+R))+Sq(D.Y/(B.Y+R)) <= 1.0;
        return Sq(std::max(0.0,DX))+Sq(std::max(0.0,DY))+Sq(std::max(0.0,DZ)) <= Sq(R);
    }
};

struct FSection
{
    TArray<V> P, N;
    TArray<int32> I;
    TArray<FVector2D> UV;
    TArray<FColor> Ink;
    TArray<FProcMeshTangent> T;

    int32 Vertex(V Position, V Normal, V Along, double U, double W, FColor C)
    {
        N.Add(Normal); UV.Emplace(U,W); Ink.Add(C);
        T.Emplace(UnitVector(Along-Normal*Dot(Along,Normal)),false);
        return P.Add(Position*Unit);
    }
    // Unreal's procedural mesh expects clockwise front faces.
    void Face(int32 A, int32 B, int32 C)
    {
        const V Geom = Cross(P[C]-P[A],P[B]-P[A]);
        if (Geom.SizeSquared()<1.e-7) return;
        I.Add(A);
        if (Dot(Geom,N[A]+N[B]+N[C]) >= 0.0) { I.Add(B); I.Add(C); }
        else { I.Add(C); I.Add(B); }
    }
    void Pair(int32 A, int32 B, int32 C, int32 D)
    {
        Face(A,B,C); Face(A,C,D);
    }
};

struct FKit
{
    V Origin;
    FSection Sections[FinishCount];
    TArray<FSolid> Solids;
    bool PhysicsOnly;
    explicit FKit(V Centre, bool CollisionPass=false) : Origin(Centre), PhysicsOnly(CollisionPass) {}

    void Solid(V Centre, V Half, bool Round = false)
    {
        Solids.Add(FSolid{Centre,Half,Round?-1.0:0.0});
    }
    void SpanSolid(V A, V B, double Radius)
    {
        Solids.Add(FSolid{A,B,Radius});
    }

    void Panel(int32 Mat, V A, V B, V C, V D, FColor Colour, V Out)
    {
        if (PhysicsOnly) return;
        FSection& S = Sections[Mat];
        V Normal = UnitVector(Cross(B-A,D-A));
        if (Dot(Normal,Out)<0) Normal = -Normal;
        const double W=(B-A).Size(), H=(D-A).Size();
        const int32 I=S.Vertex(A-Origin,Normal,B-A,0,0,Colour);
        S.Vertex(B-Origin,Normal,B-A,W,0,Colour);
        S.Vertex(C-Origin,Normal,B-A,W,H,Colour);
        S.Vertex(D-Origin,Normal,B-A,0,H,Colour);
        S.Pair(I,I+1,I+2,I+3);
    }
    void Box(V C, V Size, FColor Colour, int32 Mat=Surface, double Yaw=0)
    {
        if (PhysicsOnly) return;
        const V X=Polar(Size.X*.5,Yaw), Y=Polar(Size.Y*.5,Yaw+Tau*.25), Z(0,0,Size.Z*.5);
        for (int32 Sign : {-1,1})
        {
            const V U=X*double(Sign), W=Y*double(Sign), H=Z*double(Sign);
            Panel(Mat,C+U-Y-Z,C+U+Y-Z,C+U+Y+Z,C+U-Y+Z,Colour,U);
            Panel(Mat,C+W-X-Z,C+W+X-Z,C+W+X+Z,C+W-X+Z,Colour,W);
            Panel(Mat,C+H-X-Y,C+H+X-Y,C+H+X+Y,C+H-X+Y,Colour,H);
        }
    }
    void Pipe(V A, V B, double R, FColor Colour, int32 Segments=8, int32 Mat=Surface, double R2=-1.0, bool Caps=true)
    {
        if (PhysicsOnly) return;
        const V Axis = UnitVector(B-A);
        if (R2<0) R2=R;
        const double H=(B-A).Size();
        if (H<.0001) return;
        const V X=UnitVector(Cross(Axis,std::abs(Axis.Z)<.85?V(0,0,1):V(0,1,0)));
        const V Y=Cross(Axis,X);
        FSection& S=Sections[Mat];
        const int32 Start=S.P.Num();
        for (int32 J=0; J<=Segments; ++J)
        {
            const double U=double(J)/Segments, Angle=Tau*U;
            const V D=X*std::cos(Angle)+Y*std::sin(Angle);
            const V Side=Cross(Axis,D);
            const V Normal=UnitVector(D*H+Axis*(R-R2));
            S.Vertex(A-Origin+D*R,Normal,Side,Tau*U*R,0,Colour);
            S.Vertex(B-Origin+D*R2,Normal,Side,Tau*U*R2,H,Colour);
            if (J)
            {
                const int32 I=Start+J*2;
                S.Pair(I-2,I-1,I+1,I);
            }
        }
        if (!Caps) return;
        for (int32 End=0; End<=1; ++End)
        {
            const V Centre=(End?B:A)-Origin;
            const double Width=End?R2:R;
            if (Width<.001) continue;
            const V Normal=End?Axis:-Axis;
            const int32 Base=S.Vertex(Centre,Normal,X,0,0,Colour);
            for (int32 J=0; J<=Segments; ++J)
            {
                const double U=Width*std::cos(Tau*J/Segments), W=Width*std::sin(Tau*J/Segments);
                S.Vertex(Centre+X*U+Y*W,Normal,X,U,W,Colour);
                if (J) S.Face(Base,Base+J,Base+J+1);
            }
        }
    }
    void Drum(V C, double Bottom, double Top, double R, double TopR, FColor Colour, int32 Segments=16, int32 Mat=Surface)
    {
        Pipe(C+V(0,0,Bottom),C+V(0,0,Top),R,Colour,Segments,Mat,TopR);
    }
    void Orb(V C, V Radii, FColor Colour, int32 Mat=Surface, int32 Sides=14, int32 Rows=8)
    {
        if (PhysicsOnly) return;
        FSection& S=Sections[Mat];
        for (int32 I=0; I<=Rows; ++I)
        {
            const double T=double(I)/Rows, Phi=(T-.5)*Tau*.5;
            for (int32 J=0; J<=Sides; ++J)
            {
                const double U=double(J)/Sides;
                const V D=Polar(std::cos(Phi),Tau*U,std::sin(Phi));
                const V P(D.X*Radii.X,D.Y*Radii.Y,D.Z*Radii.Z);
                const V Normal=UnitVector(V(D.X/Radii.X,D.Y/Radii.Y,D.Z/Radii.Z));
                const int32 Index=S.Vertex(C-Origin+P,Normal,Polar(1,Tau*(U+.25)),U*Tau*Radii.X,T*Tau*.5*Radii.Z,Colour);
                if (I&&J) S.Pair(Index-Sides-2,Index-Sides-1,Index,Index-1);
            }
        }
    }
    void Band(V C, double Inner, double Outer, FColor Colour, int32 Segments=48, double Start=0, double Sweep=Tau)
    {
        if (PhysicsOnly) return;
        FSection& S=Sections[Surface];
        for (int32 J=0; J<=Segments; ++J)
        {
            const double Angle=Start+Sweep*J/Segments;
            const V D=Polar(1,Angle);
            const int32 I=S.Vertex(C-Origin+D*Inner,V(0,0,1),D,Inner,Angle*Inner,Colour);
            S.Vertex(C-Origin+D*Outer,V(0,0,1),D,Outer,Angle*Outer,Colour);
            if (J) S.Pair(I-2,I-1,I+1,I);
        }
    }
};

static void WaterPlane(FKit& K,bool Submerged)
{
    // One uninterrupted world-space UV field keeps the animated surface free
    // of visible seams. Keep UV magnitudes representable even on half floats.
    FSection& S=K.Sections[Water];
    const V Up(0,0,Submerged?-1:1),Axis(1,0,0);
    const FColor Colour=Submerged?Paint(0x70dae2,1,.16):Paint(0x41879f);
    constexpr double R=32768;
    const V P[]={V(-R,-R,0),V(R,-R,0),V(R,R,0),V(-R,R,0)};
    for (V X:P)
    {
        if (Submerged) X.Z=WaterRoof;
        S.Vertex(X,Up,Axis,X.X,X.Y,Colour);
    }
    S.Pair(0,1,2,3);
}

static void Terrain(FKit& K, int32 Biome)
{
    if (K.PhysicsOnly || Biome==Meridian) return;
    const bool Wet = Biome == Pelagos;
    const bool Red = Biome == Mars;

    // One halo of elevation samples makes normals continuous across cells.
    constexpr int32 Stride=Grid+3;
    double Height[Stride][Stride];
    const V Base=K.Origin-V(Span*.5,Span*.5,0);
    for (int32 J=0; J<Stride; ++J)
        for (int32 I=0; I<Stride; ++I)
            Height[J][I]=Sample(Biome,Base.X+(I-1)*Step,Base.Y+(J-1)*Step);

    FSection& S=K.Sections[Wet?Rock:Dune];
    for (int32 J=0; J<=Grid; ++J)
    {
        for (int32 I=0; I<=Grid; ++I)
        {
            const V P=Base+V(I*Step,J*Step,Height[J+1][I+1]);
            const V X(2*Step,0,Height[J+1][I+2]-Height[J+1][I]);
            const V Y(0,2*Step,Height[J+2][I+1]-Height[J][I+1]);
            const V N=UnitVector(Cross(X,Y));
            const double T=Noise(P.X*.016,P.Y*.016);
            const uint32 C=Wet ? (N.Z>.92?0x72a399:0x366675) :
                Red ? (N.Z>.93?0xd4673d:0x9c4631) : (N.Z>.94?0xe1ad76:0xc57948);
            double Shade=.86+.16*T+.18*Noise(P.X*.003,P.Y*.003)+.08*std::sin(P.Z*.92);
            if (Biome==Caldera && P.X>31 && P.X<856)
            {
                const double Width=std::abs(P.Y-Channel(P.X));
                const double Reach=Ramp(31,71,P.X)*(1-Ramp(798,856,P.X));
                Shade*=1-.31*Reach*(1-Ramp(7.1,16.9,Width));
            }
            const int32 Index=S.Vertex(P-K.Origin,N,X,P.X,P.Y,Paint(C,Shade));
            if (I && J)
            {
                const int32 A=Index-Grid-2;
                S.Face(A,A+Grid+1,A+1);
                S.Face(A+1,A+Grid+1,Index);
            }
        }
    }
}

// Lathed, eroded rock sections. The folded side profile carries bands of
// sediment continuously around each mesa and the exposed tops have caps.
static void Mesa(FKit& K, int32 Biome, V C, double RX, double RY, double H, uint32 Key, bool Large)
{
    const bool Wet=Biome==Pelagos, Red=Biome==Mars;
    const int32 N=Large?16:9;
    constexpr double Levels[] = {-.24,.04,.16,.28,.31,.36,.53,.58,.77,.91,.94,.98,1};
    constexpr double Widths[] = {1.31,1.22,1.03,.921,.94,.857,.83,.76,.737,.686,.728,.685,.542};
    constexpr double SmallLevels[] = {-.56,.14,.53,.95,1};
    constexpr double SmallWidths[] = {1.24,1.03,.921,.71,.47};
    constexpr uint32 Rust[] = {0x904123,0xd66f39,0xb64c2c,0xe68846,0x793329};
    constexpr uint32 Ochre[] = {0xab573b,0xdb9257,0xae5e3b,0xe3aa71,0x873f2a};
    constexpr uint32 Reef[] = {0x41696a,0x5d8780,0x435f68,0x649482,0x2d4559};
    const uint32* Palette = Wet?Reef:Red?Rust:Ochre;
    const int32 Count=Large?13:5;
    FSeed Random{Key};
    const double Phase=Random.Range(0,Tau), Lean=Random.Range(-.27,.27);
    const double Aspect=Random.Range(.61,.97), Skew=Random.Range(-.151,.151);
    const double Grain=Random.Range(.76,1.18);
    auto Form = [Aspect](double T) { return std::copysign(std::pow(std::abs(T),Aspect),T); };
    V Radials[16];
    for (int32 J=0; J<N && !K.PhysicsOnly; ++J)
    {
        const double A=Tau*J/N;
        const double R=Random.Range(.86,1.01)+.079*std::sin(3*A+Phase)+.054*std::sin(7*A-Phase);
        Radials[J]=V(Form(std::cos(A))*R,Form(std::sin(A))*R,Random.Range(-.027,.027));
    }
    FSection& S=K.Sections[Rock];
    double OldScale=1,OldT=0;
    for (int32 I=0; I<Count; ++I)
    {
        const double T=Large?Levels[I]:SmallLevels[I];
        const double R=(Large?Widths[I]:SmallWidths[I])*(1+Skew*std::sin(T*5.2));
        const V Offset=C+V(RX*T*Lean,RY*Skew*T,H*T);
        const uint32 Col=Palette[(I+int32(Key%5))%5];
        for (int32 J=0; J<=N && !K.PhysicsOnly; ++J)
        {
            const V A=Radials[J%N];
            const V Side=Radials[(J+1)%N]-Radials[(J+N-1)%N];
            const double Ridge=R*(1+.024*std::sin(I*3.47+J%N*5.49));
            const V P=Offset+V(RX*A.X*Ridge,RY*A.Y*Ridge,H*(A.Z+A.X*.026-A.Y*.021));
            const double Tilt=I?std::clamp((OldScale-R)*RX/(H*(T-OldT)),-1.7,1.7):.04;
            const V Along=UnitVector(V(Side.X*RX,Side.Y*RY,0));
            const V Normal=UnitVector(V(Along.Y,-Along.X,Tilt));
            const double Shade=Grain*(.77+.22*Sat(T*3.87)+A.Z*3);
            const int32 B=S.Vertex(P-K.Origin,Normal,Along,Tau*J*(RX+RY)*.5/N,P.Z,Paint(Col,Shade));
            if (I&&J) S.Pair(B-N-2,B-N-1,B,B-1);
        }
        if (I&&H>1.8)
        {
            const double Width=(R+OldScale)*.49;
            const double F=.5*(T+OldT);
            K.Solid(C+V(RX*F*Lean,RY*Skew*F,H*F),V(RX*Width,RY*Width,H*(T-OldT)*.5),true);
        }
        OldScale=R; OldT=T;
    }
    if (K.PhysicsOnly) return;
    const int32 Rim=S.P.Num()-(N+1);
    const V Centre=C+V(RX*Lean,RY*Skew,H*1.012)-K.Origin;
    const int32 Top=S.Vertex(Centre,V(0,0,1),V(1,0,0),0,0,Paint(Palette[3],Grain));
    for (int32 J=0; J<=N; ++J)
    {
        const V P=S.P[Rim+J]/Unit;
        const V D=P-Centre;
        const int32 B=S.Vertex(P,V(0,0,1),V(1,0,0),D.X,D.Y,Paint(Palette[3],Grain));
        if (J) S.Face(Top,B-1,B);
    }
}

static void Arch(FKit& K, int32 Biome, double X, int32 Id)
{
    const double Y=Channel(X)+(Id==0?69.5:0.0), H=Id==0?103.0:116.0+15*std::sin(Id*1.617);
    const double Width=Id==0?166.0:111+11*std::cos(Id*1.18);
    const V Origin(X,Y,0);
    const bool Red=Biome==Mars;
    FSection& S=K.Sections[Rock];
    V Last(0,0,0);
    constexpr int32 Length=38, Sides=17;
    for (int32 I=0; I<=Length; ++I)
    {
        const double A=Tau*.555*(I/double(Length)-.5);
        const double U=std::sin(A), W=std::cos(A);
        const V Centre=Origin+V(9*std::sin(3*A+Id),U*Width, H*W*(1+.136*U));
        const V Radial(0,U,W);
        const double Size=18.8+14*U*U+3*std::sin(6*A+Id);
        for (int32 J=0; J<=Sides && !K.PhysicsOnly; ++J)
        {
            const double B=Tau*J/Sides;
            const V Normal=Radial*std::cos(B)+V(std::sin(B),0,0);
            const V Position=Centre+Normal*(Size*(1+.072*std::cos(5*B+Id)+.045*std::sin(12*A+7*B)));
            const V Along=V(std::cos(B),0,0)-Radial*std::sin(B);
            const double Shade=.7+.112*std::sin(Position.Z*.73)+.16*std::cos(B)+.163*std::sin(Position.Z*.263);
            const int32 B0=S.Vertex(Position-K.Origin,Normal,Along,B*Size,A*H,Paint(Red?0xd05932:0xc97443,Shade));
            if (I&&J) S.Pair(B0-Sides-2,B0-Sides-1,B0,B0-1);
        }
        if (I) K.SpanSolid(Last,Centre,Size*.975);
        Last=Centre;
    }
    for (int32 D : {-1,1})
    {
        const V P(X+4,Y+D*Width,0);
        Mesa(K,Biome,P,56,39,H*.57,Hash(Id,D,92),true);
        Mesa(K,Biome,P+V(-23,D*31,0),42,25,H*.94,Hash(Id,D,719),true);
    }
}

static void Dunes(FKit& K, int32 Biome, FSeed& Random)
{
    const bool Red=Biome==Mars;
    for (int32 I=0; I<28; ++I)
    {
        const double X=K.Origin.X+Random.Range(-Span*.5,Span*.5);
        const double Y=K.Origin.Y+Random.Range(-Span*.5,Span*.5);
        const double RX=Random.Range(19,54), RY=Random.Range(19,45);
        if (std::abs(Y-Channel(X))<98+RY+RX*.42 || ReturnGap(X,Y)<30+RY*1.94) continue;
        const double H=(32+157*Sq(Random.Next()))*(Red?.78:1);
        const V P(X,Y,Sample(Biome,X,Y)-11);
        const uint32 Key=Random.State;
        Mesa(K,Biome,P,RX,RY,H,Key,true);
        const double Side=(Random.Next()>.5?1:-1);
        Mesa(K,Biome,P+V(RX*.72,RY*.76*Side,0),RX*.69,RY*.79,H*.62,Key^1777u,true);
        if ((I%3)==1) Mesa(K,Biome,P+V(-RX*.91,0,0),RX*.23,RY*.28,H*.77,Key^101u,true);
    }
    for (int32 I=0; I<91; ++I)
    {
        const double X=K.Origin.X+Random.Range(-Span*.5,Span*.5);
        const double Y=K.Origin.Y+Random.Range(-Span*.5,Span*.5);
        const V C=NearestPort(X);
        if (std::hypot(X-C.X,Y-C.Y)<92) continue;
        const bool Edge=std::abs(Y-Channel(X))>60 && ReturnGap(X,Y)>34;
        const double R=.56+Sq(Random.Next())*(Edge?10.7:.66);
        const double H=R*Random.Range(.53,Edge?1.39:.55);
        const V P(X,Y,Ground(Biome,X,Y)-.21*H);
        Mesa(K,Biome,P,R,R*.77,H,Random.State,false);
    }
    for (int32 I=0; I<4; ++I)
    {
        constexpr double Along[]={603,1508,2075,3491};
        const double X=Along[I];
        if (Red && I!=1 && I!=3) continue;
        if (std::abs(K.Origin.X-X)<Span*.5 && std::abs(K.Origin.Y-Channel(X))<Span*.5)
            Arch(K,Biome,X,I);
    }
}

// A tapered eight-sided footprint with a signed shoulder at each corner.
static void Prism(FKit& K, V Centre, double X, double Y, double H, double Chamfer,
    double Taper, FColor Colour, int32 Material)
{
    if (K.PhysicsOnly) return;
    const double A=X-Chamfer, B=Y-Chamfer;
    const V Rim[] = { V(X,B,0),V(A,Y,0),V(-A,Y,0),V(-X,B,0),
                      V(-X,-B,0),V(-A,-Y,0),V(A,-Y,0),V(X,-B,0) };
    const V Top=Centre+V(0,0,H);
    for (int32 I=0; I<8; ++I)
    {
        const V U=Rim[I], W=Rim[(I+1)%8];
        K.Panel(Material,Centre+U,Centre+W,Top+W*Taper,Top+U*Taper,Colour,U+W);
    }
    FSection& S=K.Sections[Material];
    const int32 Root=S.Vertex(Top-K.Origin,V(0,0,1),V(1,0,0),0,0,Colour);
    for (int32 I=0; I<=8; ++I)
    {
        const V P=Rim[I%8]*Taper;
        const int32 Id=S.Vertex(Top+P-K.Origin,V(0,0,1),V(1,0,0),P.X,P.Y,Colour);
        if (I) S.Face(Root,Id-1,Id);
    }
}

static void Tower(FKit& K, V P, double HX, double HY, double H, uint32 Key, bool Near)
{
    constexpr uint32 Cladding[] = {0x475476,0x293449,0x55647c,0x485773,0x273650};
    constexpr uint32 Lamps[] = {0xff825d,0x61e7fa,0xb9a7fe,0xff6497,0xf2da90};
    FSeed R{Key};
    const int32 Style=int32(Key%5);
    const FColor Deck=Paint(0x303b4f), Frame=Paint(0x8496ab), Dark=Paint(0x192139);
    const FColor Body=Paint(Cladding[Style]), Neon=Paint(Lamps[Style],1,.82);
    const double Cut=std::min(HX,HY)*R.Range(.19,.62);
    Prism(K,P,HX+3,HY+3,8.9,5.1,.98,Deck,Concrete);
    Prism(K,P+V(0,0,8.9),HX,HY,H-9,Cut,1,Body,Glass);
    Prism(K,P+V(0,0,H-.14),HX+.25,HY+.25,2.4,Cut,.99,Frame,Surface);
    K.Solid(P+V(0,0,4.4),V(HX+3,HY+3,4.5));
    K.Solid(P+V(0,0,(H+11)*.5),V(HX,HY,(H-7)*.5));

    const double Bay=Near ? 5.2 : 8.6;
    for (int32 F=0; F<4; ++F)
    {
        const V Out=Polar(1,Tau*.25*F), A(-Out.Y,Out.X,0);
        const double Width=(F%2?HX:HY)-Cut, Depth=F%2?HY:HX;
        const V Axis=P+Out*(Depth+.18);
        for (double Z=11.2; Z<H-2.7; Z+=Bay)
        {
            const bool On = R.Next() > .31;
            const double Bright = R.Range(.12,.49);
            const FColor Light=On?Paint((F+Style)%3?0xffd49f:0x96d5fa,.71,Bright):Dark;
            const double Offset=R.Range(-.57,.25);
            const double Radius=R.Range(.25,.68);
            const V L=Axis+A*(Width*Offset)+V(0,0,Z);
            // Clip each bank to the chamfer; nothing hangs beyond the facade.
            const V U=L+A*(Width*std::min(Radius*1.74,.978-Offset)), W(0,0,Near?1.64:2.13);
            if (!Near || F==0) K.Panel(Surface,L,U,U+W,L+W,Light,Out);
            else if (!K.PhysicsOnly)
            {
                const V D=Axis+V(0,0,Z-.6);
                K.Panel(Surface,D-A*Width,D+A*Width,D+A*Width+V(0,0,.37),D-A*Width+V(0,0,.37),Deck,Out);
                // Separate the occupied part of a floor into recessed bays.
                // Keep the building random sequence independent of detailing.
                const int32 Count=std::max(2,int32((U-L).Size()/2.03));
                const V Stride=(U-L)/double(Count);
                for (int32 J=0; J<Count; ++J)
                {
                    const V S=L+Stride*(J+.051), E=S+Stride*.892;
                    const uint32 Variant=Hash(J+17*F,int32(Z),Key);
                    const V Top=W*(Variant%6==0?.48:1.);
                    const FColor PanelInk=Variant%5==1?Paint(0x283547):Light;
                    K.Panel(Surface,S,E,E+Top,S+Top,PanelInk,Out);
                    if (On && Variant%3==1)
                    {
                        const V Blind=S+Top*.6+Out*.027;
                        const V SpanA=Stride*.892, Lip(0,0,.153);
                        K.Panel(Surface,Blind,Blind+SpanA,Blind+SpanA+Lip,Blind+Lip,Deck,Out);
                    }
                }
            }
        }
        if (Near && F%2 && Out.Y*(P.Y-Channel(P.X))<0 && !K.PhysicsOnly)
        {
            // Ground floor shopping arcade behind an anodised canopy.
            const V Centre=P+Out*(Depth+2.99)+V(0,0,3.54);
            const V Z(0,0,1);
            const double WidthArc=HX*.71;
            const double Angle=Tau*.25*F;
            K.Box(Centre+Z*2.15,V(.21,WidthArc*2,4.3),Paint(0x314866),Glass,Angle);
            K.Box(Centre+Z*4.42+Out*.41,V(1.48,WidthArc*2+.71,.39),Frame,Surface,Angle);
            K.Box(Centre+Z*4.34+Out*1.16,V(.056,WidthArc*2+.34,.084),Neon,Surface,Angle);
            for (int32 J=-4; J<=4; ++J)
            {
                const V Post=Centre+A*(J*WidthArc*.25)+Out*.17;
                const V Cap=Post+Z*4.38;
                K.Panel(Surface,Post-A*.087,Post+A*.087,Cap+A*.087,Cap-A*.087,Deck,Out);
                if (J<4)
                {
                    const V Lamp=Post+A*(WidthArc*.034)+Z*3.86;
                    const V End=Lamp+A*(WidthArc*.181);
                    K.Panel(Surface,Lamp,End,End+Z*.094,Lamp+Z*.094,Paint(0xffc595,1,.34),Out);
                }
            }
        }
        // Tall mullions divide the strips into independent window bays.
        const int32 Bays=Near?7:3;
        for (int32 I=0; I<=Bays; ++I)
        {
            const V L=Axis+A*((2.0*I/Bays-1.0)*Width)+Out*.169+V(0,0,9);
            const V U=L+V(0,0,H-9);
            K.Panel(Surface,L-A*.414,L+A*.414,U+A*.414,U-A*.414,I==0?Frame:Deck,Out);
        }
        if (F%2==Style%2)
        {
            const V L=Axis+Out*.616-A*Width*.93+V(0,0,H*.378);
            const V U=L+V(0,0,H*.622);
            K.Panel(Surface,L-A*.692,L+A*.692,U+A*.692,U-A*.692,Neon,Out);
        }
    }
    if (Style%2==0)
    {
        Prism(K,P+V(0,0,H+2.2),HX*.73,HY*.75,9.3,Cut*.5,.92,Dark,Glass);
        Prism(K,P+V(0,0,H+11.5),HX*.69,HY*.696,.64,Cut*.48,.99,Neon,Surface);
        const double Rise=R.Range(12,46);
        K.Drum(P,H+12,H+Rise,.83,.21,Frame,6);
        K.Orb(P+V(0,0,H+Rise),V(.48,.48,.68),Paint(0xff4029,1,1),Surface,6,3);
        K.Solid(P+V(0,0,H+7),V(.73*HX,.75*HY,5.2));
        K.SpanSolid(P+V(0,0,H+12),P+V(0,0,H+Rise),.73);
    }
    else
    {
        for (int32 I : {-1,1})
        {
            const V Q=P+V(I*HX*.67,0,H+3.1);
            K.Box(Q,V(7,HY*1.56,2.3),Deck);
            K.Box(Q+V(0,0,1.34),V(6.7,HY*1.51,.71),Neon);
            K.Solid(Q,V(3.54,HY*.78,1.96));
        }
    }
}

static void Skyway(FKit& K, double X, int32 Id)
{
    const double Height=93+18*std::sin(Id*1.86);
    const V C(X,Channel(X),Height);
    const FColor Silver=Paint(0x8394ae), Slate=Paint(0x19273b);
    const FColor Lamps=Paint(Id%2?0x37eeff:0xfd6fa3,1,.91);
    K.Box(C,V(21,302,5.65),Silver,Concrete);
    K.Solid(C,V(10.5,151,2.825));
    for (int32 Side : {-1,1})
    {
        const V Post=C+V(0,Side*101,-Height);
        for (int32 Face : {-1,1})
        {
            const V Foot=Post+V(Face*15,0,-1),Cap=Post+V(Face*6,0,Height+62);
            K.Pipe(Foot,Cap,5.74,Silver,8,Concrete,2.881);
            K.SpanSolid(Foot,Cap,4.51);
            K.Orb(Cap,V(2.84,2.84,3.8),Lamps,Surface,10,5);
            for (int32 J=0; J<9; ++J)
            {
                const V End=C+V(Face*9,Side*(6+10.2*J),3.7);
                const V Start=Cap-V(0,0,J*4.349);
                K.Pipe(Start,End,.293,Silver,5,Surface,-1,false);
                K.SpanSolid(Start,End,.32);
            }
        }
        K.Box(C+V(Side*9.18,0,4.45),V(2.58,302,3.6),Slate);
        K.Box(C+V(Side*10.56,0,4.98),V(.52,302,.84),Lamps);
        for (int32 I=-7; I<=7; ++I)
        {
            const V Q=C+V(Side*10.56,18*I,-1.7);
            K.Box(Q,V(.26,13.16,.65),Lamps);
        }
    }
}

static bool Owns(const FKit& K, double X, double Y)
{
    const V D=V(X,Y,0)-K.Origin;
    return D.X>=-Span*.5 && D.X<Span*.5 && D.Y>=-Span*.5 && D.Y<Span*.5;
}
// At water level, sightlines and size cues matter more than the total number
// of towers. The docks and viaduct sit in the approach cell of Port 0.
static void MarketPalm(FKit& K,V P,double H,uint32 Seed)
{
    if(K.PhysicsOnly)return;
    const V Crown=P+V(.34,.18,H);
    K.Drum(P,0,.81,.82,.95,Paint(0xa78870),10,Concrete);
    K.Drum(P,.78,.96,1.02,1.02,Paint(0xffd0a1,1,.26),10);
    K.Pipe(P,Crown,.235,Paint(0x725542),8,Surface,.112);
    FSeed R{Seed};
    for(int Leaf=0;Leaf<13;++Leaf){
        const double A=Leaf*2.4+R.Next()*.27, Reach=H*R.Range(.27,.53);
        const V Tangent=Polar(1,A+Tau*.25);
        const FColor LeafHue=Paint(Leaf%3?0x379b7f:0x7eb356,R.Range(.6,1.28),.012);
        const double Slope=R.Range(-.33,.29);
        auto Stem=[&](double T){return Crown+Polar(Reach*T,A,Reach*(T*Slope+.37*std::sin(T*3.35)));};
        for(int J=0;J<6;++J){
            const double T=J/6., U=T+.154;
            const double Width=Reach*(.028+.126*std::sin(.4+T*2.74));
            for(int Side:{-1,1}){
                const V Edge=Tangent*(Side*Width)+Polar(.11*Reach,A,-Width*.63);
                K.Panel(Surface,Stem(T),Stem(U),Stem(U)+Edge*.86,Stem(T)+Edge,LeafHue,V(0,0,1));
            }
        }
    }
}

static void PortRail(FKit& K,V P,double Width,int Side)
{
    const FColor Metal=Paint(0x485763);
    for(double Z:{.44,1.14})
        K.Pipe(P+V(-Width*.5,0,Z),P+V(Width*.5,0,Z),.048,Metal,5,Surface,-1,false);
    for(double X=-Width*.5;X<=Width*.5;X+=2.5){
        K.Box(P+V(X,0,.56),V(.109,.13,1.2),Metal);
        K.Box(P+V(X,-Side*.075,.9),V(.105,.058,.15),Paint(0xffb76b,1,.43));
    }
}

// Rotunda with recessed glazing, ventilated fins, service core, layered
// balconies, a projecting observation gallery and a perimeter service ring.
static void Exchange(FKit& K,V P,int Side,int Index)
{
    const V Z(0,0,1);
    const FColor Ivory=Paint(0xdac6a6), Hull=Paint(0x4c5c6e), Steel=Paint(0x243344);
    const FColor Sun=Paint(0xff9a47,1,.78), Ice=Paint(0x6aeee6,1,.75);
    const FColor Trim=Side<0?Sun:Ice, Tint=Side<0?Paint(0xb34624):Paint(0x217e87);
    const double H=Index==0?37.:Index==1?50.:29.;
    K.Drum(P,-3,8.5,11,10.38,Hull,24,Concrete);
    K.Drum(P,8.5,H,9.42,8.94,Paint(0x345166),32,Glass);
    K.Solid(P+Z*(H*.5),V(10.24,10.24,H*.5),true);
    for(int I=0;I<36;++I){
        const double A=I*Tau/36;
        const V U=Polar(1,A),T(-U.Y,U.X,0);
        const V B=P+U*9.68;
        K.Box(B+Z*(H*.5+4),V(.78,.32,H-8),I%3?Hull:Ivory,Surface,A);
        if(I%3==0)K.Box(B+U*.42+Z*(H*.5+4),V(.12,.157,H-11),Trim,Surface,A);
        for(double Level=10.5;Level<H-3;Level+=4.65){
            if((I+int(Level)*7+Index)%5<2)continue;
            const V L=B+U*.07+Z*Level;
            K.Panel(Surface,L+T*.18,L+T*1.41,L+T*1.41+Z*1.38,L+T*.18+Z*1.38,
                Paint((I+Index)%4?0xffc991:0x6cdde5,1,.17),U);
        }
    }
    for(double Level=9;Level<=H-2;Level+=4.65){
        K.Drum(P,Level-.28,Level,10.31,10.76,Steel,36);
        K.Drum(P,Level,Level+.36,10.76,10.73,Ivory,36);
    }
    for(double Level:{7.4,H-2.9}){
        K.Drum(P,Level-1,Level,10.5,13.2,Tint,32);
        K.Drum(P,Level,Level+.32,13.28,13.28,Trim,32);
        K.Drum(P,Level+.32,Level+3.46,12.53,12.73,Paint(0x172b3b),32,Glass);
        K.Drum(P,Level+3.46,Level+4.18,13.58,13.2,Ivory,32);
        K.Solid(P+Z*(Level+1.6),V(13.15,13.15,2.52),true);
        for(int I=0;I<40;++I){
            const double A=Tau*I/40;
            K.Box(P+Polar(12.88,A,Level+1.95),V(.34,.23,3.33),Hull,Surface,A);
            if(I%4)K.Box(P+Polar(12.86,A+Tau/80,Level+1.22),V(.057,1.39,.33),I%3?Sun:Trim,Surface,A+Tau/80);
        }
    }
    K.Drum(P,H+1,H+5.23,7.2,6.8,Hull,24,Concrete);
    K.Drum(P,H+5.23,H+5.67,7.02,7.02,Trim,24);
    K.Solid(P+Z*(H+3),V(7,7,2.7),true);
    for(int J=-2;J<=2;++J){
        const V T=P+V(J*1.92,0,H+5.45);
        K.Drum(T,0,3.2,.64,.41,Steel,8);
        K.Drum(T,3.2,8.45-std::abs(J)*1.3,.081,.052,Ivory,6);
        K.Orb(T+Z*(8.45-std::abs(J)*1.3),V(.181,.184,.237),Sun,Surface,6,3);
    }
}

static void Breakwater(FKit& K,int Side)
{
    const V Z(0,0,1);
    const FColor Shell=Paint(0xb4b5aa), Lead=Paint(0x1d2b37), Trim=Paint(0xed6c2b);
    const FColor Blue=Paint(0x69efff,1,.69), Gold=Paint(0xffbc68,1,.59);
    for(int Block=0;Block<4;++Block){
        const double X=54+Block*48;
        // The eastern bank follows the return lane. The western bank
        // follows the outbound route, leaving both autopilot paths clear.
        const V Pier(X,Side<0?Channel(X)-40.:27.+X*.034,0);
        const V Out(0,-Side,0);
        const V Base=Pier-Out*10.4;
        K.Box(Base+Z*1.22,V(47.96,21,3.4),Paint(0x767d80),Concrete);
        K.Solid(Base+Z*1.22,V(24,10.48,1.72));
        if(Block<3){
            const V Rear=Base-Out*8.15;
            Exchange(K,Rear,Side,(Block+(Side>0?1:0))%3);
        }
        // Overhanging promenade with a fender wall, patches of hazard
        // striping, low bollards, guard rails and landing moorings.
        K.Box(Pier+Z*2.93,V(48,2.53,.39),Shell,Concrete);
        K.Box(Pier+Z*2.64+Out*1.16,V(47.95,.26,.18),Side<0?Gold:Blue);
        for(int I=0;I<8;++I){
            const V Q=Pier+V(-21+I*6,0,0);
            K.Box(Q+Out*.36+Z*.7,V(.68,.82,3.5),Lead);
            K.Box(Q+Out*.811+Z*1.87,V(.66,.09,.55),Trim);
            K.Box(Q+Out*.84+Z*2.23,V(.65,.12,.17),Shell);
            const V B=Q+Out*.5+Z*3.13;
            K.Drum(B,0,.47,.23,.17,Lead,8);
            K.Drum(B,.47,.57,.28,.28,Trim,8);
        }
        for(int End:{-1,1}){
            const V Q=Pier+V(End*13,0,3.12);
            PortRail(K,Q,20,Side);
            if(Block<3)MarketPalm(K,Q-Out*2.48,6.35+End*.91,Hash(Block,End,530u));
            const V Lamp=Q+V(End*3.25,0,0)-Out*.8;
            K.Pipe(Lamp,Lamp+Z*6,.16,Lead,7,Surface,.078);
            K.Pipe(Lamp+Z*6,Lamp+Z*6+Out*2,.085,Lead,5);
            K.Box(Lamp+Z*5.93+Out*1.4,V(.26,1.4,.15),Gold);
            K.Box(Lamp+Z*4.28+V(.52,0,0),V(.95,.12,2.53),End==1?Trim:Paint(0x038c96));
            for(int I=0;I<3;++I)K.Box(Lamp+V(.5,0,3.67+.26*I)+Out*.071,V(.79-.14*I,.025,.085),Shell);
        }
        // Market counter and a fabric roof on tension stays.
        for(int I=0;I<3&&Block<3;++I){
            const V Q=Pier-Out*4.9+V((I-1)*6.12,0,2.97);
            const FColor Cloth=(I+Block)%3==0?Paint(0xf26238):Paint(0xe4cba3);
            K.Box(Q+Z*.5,V(5.5,1,1),Lead);
            K.Box(Q+Z*1.13,V(5.68,1.07,.2),Gold);
            const V R=Q+Z*3.38+Out*1.41, S=Q+Z*4.48-Out*1.95, L(3.02,0,0);
            K.Panel(Surface,R-L,R+L,S+L,S-L,Cloth,Z);
            K.Box(R-Z*.16,V(6,.12,.42),Cloth);
            if(!K.PhysicsOnly)
            {
                // Lit stock displays and hand-painted stripes under the awning.
                const FColor Accent=Side<0?Gold:Blue;
                const V Sign=R-Z*.78-Out*.31;
                K.Box(Sign,V(3.43,.17,.56),Lead);
                K.Box(Sign+Out*.098+Z*.181,V(3.28,.031,.048),Accent);
                for(int N=-3;N<=3;++N)
                {
                    const V Line=Sign+Out*.098+V(N*.37,0,-.041);
                    K.Box(Line,V(N%2?.19:.26,.027,.063+.039*((N+3+I)%4)),Shell);
                    const V Stripe=R+V(N*.842,0,-.166)+Out*.066;
                    K.Box(Stripe,V(.194,.016,.372),Trim);
                }
                for(int D:{-1,1})
                {
                    const V Hook=R+V(D*1.48,0,0)-Out*.31;
                    K.Pipe(Hook+Out*.31,Hook-Z*.67,.03,Lead,5);
                    K.Box(Q+V(D*1.82,0,.56)+Out*.51,V(1.31,.044,.54),Shell);
                    K.Box(Q+V(D*1.82,0,.56)+Out*.54,V(1.14,.033,.41),Lead);
                    const V Bulb=Q+V(D*2.37,0,2.69)+Out*.69;
                    K.Pipe(Bulb,Bulb+Z*1.06,.031,Lead,5);
                    K.Drum(Bulb,-.33,0,.193,.109,Accent,8);
                    K.Drum(Bulb,0,.092,.127,.106,Lead,8);
                }
                for(int N=-2;N<=2;++N)
                {
                    const V Tray=Q+V(N*.96,0,1.27);
                    K.Box(Tray,V(.868,.81,.146),Paint(0x754533));
                    const FColor Stock=Paint((N+I)%3==0?0xc04529:N%2?0x869849:0xeb9848);
                    for(int J=0;J<3;++J)
                    {
                        const V Crate=Tray+V((J-1)*.243,0,.18+.037*((N+I+3+J)%3));
                        K.Box(Crate,V(.206,.646,.27),Stock);
                    }
                }
            }
            K.Solid(Q+Z*1.99,V(2.94,1.36,2.1));
            for(int D:{-1,1})K.Pipe(Q+L*D+Out*1.4,R+L*D,.07,Shell,5);
        }
    }
}

// Single moving, articulated light-rail train, built once in local space.
static void LineTrain(FKit& K)
{
    const auto Shell=Paint(0xe1dfd0),Glazing=Paint(0x102336), Signal=Paint(0xff7c37,1,.64);
    for(int I=-1;I<=1;++I){
        const V C(0,10.73*I,0);
        K.Box(C,V(3.13,10.26,2.82),Shell);
        K.Box(C+V(0,0,1.48),V(2.52,9,.36),Glazing);
        K.Box(C+V(0,0,-1.45),V(2.61,10.55,.47),Glazing);
        for(int D:{-1,1}){
            K.Box(C+V(D*1.596,0,.285),V(.1,10.31,1.23),Glazing,Glass);
            K.Box(C+V(D*1.581,0,-.61),V(.16,10.29,.21),Signal);
            for(int N=-4;N<=4;++N){
                K.Box(C+V(D*1.656,N*1.066,.28),V(.058,.747,.84),
                    N==0?Glazing:Paint(N%3?0xffce96:0x98f1ff,1,.42));
            }
        }
        if(I!=0){
            K.Orb(C+V(0,I*4.97,-.21),V(1.58,2.05,1.23),Shell,Surface,16,8);
            K.Orb(C+V(0,I*5.32,.37),V(1.52,1.54,.82),Glazing,Glass,16,8);
            for(int D:{-1,1})K.Box(C+V(D*.9,I*6.37,-.43),V(.54,.54,.26),Signal);
        }
    }
}

static void RailCrossing(FKit& K,double X,double H,double Drift)
{
    const V Origin(X,Channel(X),H);
    const FColor Girder=Paint(0x546179), Lining=Paint(0xccbe9e), Rail=Paint(0x192331);
    const FColor Marker=Paint(0xff8736,1,.71), White=Paint(0x9fe5ef,1,.48);
    const V Z(0,0,1);
    auto Path=[&](double U){return Origin+V(Drift*U,112*U,0);};
    const double Yaw=std::atan2(-Drift,112.);
    const double Length=2*std::hypot(Drift,112.);
    K.Box(Origin,V(9.45,Length,1.96),Girder,Concrete,Yaw);
    K.Box(Origin+Z*1.13,V(10.7,Length,.37),Lining,Surface,Yaw);
    for(int Side:{-1,1}){
        const V Offset=Polar(Side,Yaw);
        K.Box(Origin+Offset*4.78,V(.45,Length,1.84),Rail,Surface,Yaw);
        K.Box(Origin+Offset*5.09+Z*.14,V(.25,Length,.28),Side==1?Marker:White,Surface,Yaw);
        K.Box(Origin+Offset*1.02+Z*1.42,V(.29,Length,.29),Rail,Surface,Yaw);
        K.Box(Origin+Offset*3.44-Z*.92,V(.44,Length,.62),Lining,Surface,Yaw);
    }
    for(int I=-16;I<=16;++I){
        const V Q=Path(I/16.);
        K.Box(Q-Z*1.21,V(9.87,.59,.78),Rail,Surface,Yaw);
        K.Box(Q-Z*1.65,V(6.7,.25,.13),I%4?Lining:Marker,Surface,Yaw);
        if(I<16){
            const V End=Path((I+1)/16.);
            K.Solid((Q+End)*.5,V(5.1+std::abs(Drift)/32.,3.52,1.72));
        }
    }
    for(int Side:{-1,1}){
        const V Q=Path(Side*.756)-Z*H;
        K.Drum(Q,-2,4,7,6,Girder,12,Concrete);
        K.Drum(Q,4,5,6.25,6.25,Marker,12);
        K.Drum(Q,5,H-3,4,2.83,Lining,10,Concrete);
        K.Solid(Q+Z*(H*.5),V(4.5,4.5,H*.5),true);
        for(int D:{-1,1}){
            const V End=Q+V(D*Drift*.2,D*22.4,H-1.42);
            K.Pipe(Q+Z*(H*.59),End,2.43,Girder,8,Concrete,1.23);
            K.SpanSolid(Q+Z*(H*.59),End,1.85);
        }
    }
}

static void MeridianExchange(FKit& K)
{
    for(int Side:{-1,1})Breakwater(K,Side);
    RailCrossing(K,118,22,0);
    RailCrossing(K,191,65,-34);
    // A row of alternating lights just above the surface tells a pilot
    // which part of the central channel is clear at a glance.
    for(int I=0;I<13;++I)for(int Side:{-1,1}){
        const double X=27+I*14;
        const V Q(X,Channel(X)+Side*15.3,0);
        K.Drum(Q,-.3,.63,.87,.61,Paint(0x1f3849),8);
        K.Drum(Q,.63,.88,.62,.62,Paint(Side==1?0x59efcb:0xff7843,1,.98),8);
        K.Drum(Q,.88,1.11,.45,.2,Paint(0xd5e1ed),8);
    }
}

static void City(FKit& K, FSeed& Random)
{
    if(Owns(K,0,0))MeridianExchange(K);
    for (int32 I=0; I<4; ++I)
    {
        const double X=K.Origin.X+(I-1.5)*112.0;
        for (int32 J=0; J<4; ++J)
        {
            const double Y=K.Origin.Y+(J-1.5)*112.0;
            if (std::abs(Y-Channel(X))<213 || ReturnGap(X,Y)<74) continue;
            const double HX=Random.Range(23,44),HY=Random.Range(23,44);
            const double H=Random.Range(72,166)+std::pow(Random.Next(),2.54)*272;
            Tower(K,V(X,Y,-.41),HX,HY,H,Random.State,false);
        }
    }
    for (int32 I=0; I<6; ++I)
    {
        const double X=K.Origin.X+((I+.5)/6.0-.5)*Span;
        for (int32 Side : {-1,1})
        {
            const double Y=Channel(X)+Side*144;
            if (!Owns(K,X,Y) || ReturnGap(X,Y)<58 || ReturnGap(X,Y-Side*38)<34) continue;
            const double H=Random.Range(47,145)+84*Sq(Random.Next());
            Tower(K,V(X,Y,-.38),24.7,28.5,H,Random.State,true);
            const V Quay(X,Y-Side*38.0,1.63);
            K.Box(Quay,V(56,15,3.43),Paint(0x546376),Concrete);
            K.Solid(Quay,V(28,7.53,1.73));
            K.Box(Quay-V(0,Side*7.57,-1.22),V(55,.161,.31),Paint(0x79ebff,1,.77));
            for (int32 J=0; J<6; ++J)
            {
                const V Q=Quay+V(-23+9.2*J,Side*1.93,2.21);
                K.Box(Q,V(3.8,4.11,1.37),Paint(J%3?0x35485d:0xc36247));
            }
        }
    }
    for (int32 I=0; I<4; ++I)
    {
        constexpr double Along[]={249,1516,2083,3400};
        const double X=Along[I];
        if (Owns(K,X,Channel(X))) Skyway(K,X,I);
    }
}

static void Polyps(FKit& K, V C, FSeed& R, double H)
{
    const FColor Skin=Paint(0xb64561), Glow=Paint(R.Next()>.5?0x72ffd1:0xff845e,1,.78);
    const V Root=C-V(0,0,.45);
    for (int32 J=0; J<5; ++J)
    {
        const double A=J*Tau/5, Reach=H*R.Range(.24,.51);
        const V Elbow=Root+Polar(Reach*.42,A,H*.47);
        const V End=Root+Polar(Reach,A,H*R.Range(.65,1.23));
        K.Pipe(Root,Elbow,H*.064,Skin,5,Surface,H*.043,false);
        K.Pipe(Elbow,End,H*.043,Skin,5,Surface,H*.023,false);
        K.Orb(End,V(.081,.081,.11)*H,Glow,Surface,6,3);
        if (H>4) K.SpanSolid(Elbow,End,H*.068);
    }
    if (H>4) K.SpanSolid(Root,C+V(0,0,H*.62),H*.21);
}

static void Column(FKit& K, V P, double H)
{
    const FColor Patina=Paint(0x43736d), Brass=Paint(0xcea862), Light=Paint(0x4af2ce,1,.795);
    K.Drum(P,-8,6,8.88,7.4,Patina,12,Rock);
    K.Drum(P,6,H,5.35,4.67,Patina,14,Rock);
    for (int32 I=0; I<9; ++I)
    {
        const V A=P+Polar(5.36,Tau*I/9,7.21);
        const V B=P+Polar(4.65,Tau*I/9,H-4.1);
        K.Pipe(A,B,.39,I%3?Brass:Light,5,Surface,-1,false);
    }
    for (double Z : {6.1,H-4.1,H})
    {
        K.Drum(P,Z-.91,Z+.91,6.34,6.56,Brass,14);
        K.Drum(P,Z-.281,Z+.281,6.77,6.77,Light,14);
    }
    K.Solid(P+V(0,0,H*.5),V(5.71,5.71,H*.5+1),true);
    K.Solid(P-V(0,0,.5),V(8.67,8.67,7.265),true);
}

static void Vault(FKit& K, double X, int32 Id)
{
    const double H=44+12.6*std::sin(Id*1.131);
    const V C(X,Channel(X),H);
    const FColor Light=Paint(0x71fff2,1,.892), Gold=Paint(0xae9364), Stone=Paint(0x336164);
    for (int32 Side : {-1,1})
    {
        for (int32 N=0; N<3; ++N)
        {
            const V Base=C+V(24*(N-1),Side*80,-H-14);
            Column(K,Base,H+16);
        }
        const V Crown=C+V(0,Side*80,3);
        K.Box(Crown,V(66,21,5),Stone,Rock);
        K.Box(Crown+V(0,0,2.5),V(66.1,21.2,.72),Light);
        K.Solid(Crown,V(33,10.6,3));
    }
    for (int32 Row : {-1,1})
    {
        V Last(0,0,0);
        for (int32 I=0; I<=28; ++I)
        {
            const double A=Tau*.5*I/28.0;
            const V D(0,std::cos(A),std::sin(A));
            const V P=C+V(Row*24,0,0)+D*80;
            if (I)
            {
                K.Pipe(Last,P,6.11,I%4?Stone:Gold,8,Rock);
                K.SpanSolid(Last,P,6.36);
                K.Pipe(Last+V(-6.07,0,0),P+V(-6.07,0,0),.624,Light,6,Surface,-1,false);
            }
            if (I%4==2)
            {
                K.Orb(P-V(6.8,0,0),V(1.38,2.26,2.26),Light,Surface,8,4);
                if (Row==1)
                {
                    K.Pipe(P,P-V(48,0,0),2.88,Gold,8);
                    K.SpanSolid(P,P-V(48,0,0),2.88);
                }
            }
            Last=P;
        }
    }
}

static void Reef(FKit& K, FSeed& Random)
{
    for (int32 J=0; J<22; ++J)
    {
        const double X=K.Origin.X+Random.Range(-224,224), Y=K.Origin.Y+Random.Range(-224,224);
        if (std::abs(Y-Channel(X))<135 || ReturnGap(X,Y)<84) continue;
        const V C(X,Y,Ground(Pelagos,X,Y)-4.5);
        const double HX=Random.Range(16,39), HY=Random.Range(18,34), H=Random.Range(27,103);
        Mesa(K,Pelagos,C,HX,HY,H,Random.State,true);
        Polyps(K,C+V(0,0,H*.97),Random,Random.Range(8,21));
    }
    for (int32 I=0; I<46; ++I)
    {
        const double X=K.Origin.X+Random.Range(-224,224), Y=K.Origin.Y+Random.Range(-224,224);
        const V P=NearestPort(X);
        if (std::hypot(X-P.X,Y-P.Y)<82) continue;
        const bool Edge=std::abs(Y-Channel(X))>60 && ReturnGap(X,Y)>34;
        const V C(X,Y,Ground(Pelagos,X,Y));
        if (Edge && I%5==1) Column(K,C,Random.Range(33,106));
        else Polyps(K,C,Random,Random.Range(1.62,Edge?12.4:3.71));
    }
    for (int32 I=0; I<7; ++I)
    {
        const double X=K.Origin.X+Random.Range(-224,224),Y=K.Origin.Y+Random.Range(-224,224);
        const V C(X,Y,WaterRoof-1);
        const double R=Random.Range(11,38);
        // Faint sunbeams through breaks in the distant water surface.
        if (K.PhysicsOnly) continue;
        // Intersecting ribbons have transparent edges and also attenuate
        // toward the sea bed. No hard side wall when swimming through one.
        FSection& S=K.Sections[Veil];
        for (int32 J=0; J<3; ++J)
        {
            const V Across=Polar(1,J*Tau/6);
            const V Fall(112,-51,-315);
            const V N=UnitVector(Cross(Across,Fall));
            for (int32 Row=0; Row<=3; ++Row)
            {
                const double T=Row/3.0;
                for (int32 L=-2; L<=2; ++L)
                {
                    const double U=L*.5;
                    const V Spot=C+Across*(R*U*(.56+.75*T))+Fall*T;
                    const double Power=.071*(1-T*T)*Sq(1-U*U);
                    const int32 Index=S.Vertex(Spot-K.Origin,N,Across,U,T,Paint(0x65eee2,1,Power));
                    if (Row && L>-2) S.Pair(Index-6,Index-5,Index,Index-1);
                }
            }
        }
    }
    for (int32 I=0; I<4; ++I)
    {
        constexpr double Along[]={186,1454,2075,3469};
        const double X=Along[I];
        if (Owns(K,X,Channel(X))) Vault(K,X,I);
    }
}

struct FPalette
{
    uint32 Body, Accent, Guide, Trim;
};
static FPalette Livery(int32 Biome)
{
    switch (Biome)
    {
        case Meridian: return {0x314467,0xff558d,0x68faff,0x9ca9cc};
        case Pelagos: return {0x427b85,0x60fccf,0xffbd4c,0xdbead7};
        case Mars: return {0xe8dbc4,0xff7443,0x78eaff,0x774f43};
        default: return {0xba663f,0xffae51,0x69fcff,0xfdc97a};
    }
}
static V PortCentre(int32 Biome, int32 Index)
{
    const V P=PortAxis(Index);
    return P+V(0,0,DeckLevel(Biome,P));
}
static int32 PortSide(int32 Index) { return Index%2==0 ? -1 : 1; }
static double MastHeight(int32 Biome) { return Biome==Meridian ? 28.0 : Biome==Mars ? 17.0 : 20.0; }
static V MastBase(int32 Biome, int32 Index)
{
    const V C=PortAxis(Index);
    return C+V(0,PortSide(Index)*54,PortBase(Biome,C));
}

// The far side of the concourse is visible behind the player's craft in the
// fitting view. Keep this local landmark clear of both approach directions.
static void Balloon(FKit& K, V Base, int32 Id)
{
    const V Z(0,0,1);
    const FColor Line=Paint(0x584336), Trim=Paint(0xf4d9a8), Basket=Paint(0xab6843);
    const FColor Fire=Paint(0xffaa52,1,.95);
    const uint32 Cloth[]={0xa9432a,0xe37531,0xb24337,0x33797d,0xda913d};
    const double Lift=6.3+2.55*((Id+1)%3);
    const V Car=Base+Z*Lift;
    K.Drum(Base,-.31,.434,3.8,3.52,Line,14,Concrete);
    K.Box(Car+Z*.91,V(3.681,3.524,1.841),Basket,Concrete);
    K.Box(Car+Z*1.72,V(3.922,3.722,.186),Trim);
    K.Solid(Car+Z*.91,V(1.96,1.86,.94));
    for (int32 I=0; I<8; ++I)
    {
        const double A=I*Tau/8;
        const V P=Car+Polar(1.773,A,1.68);
        const V B=Base+Polar(3.328,A,.437);
        K.Pipe(P,Car+Polar(2.823,A,6.34),.054,Line,5);
        if (I%2)
        {
            K.Pipe(B,P,.055,Line,5);
            K.SpanSolid(B,P,.052);
        }
    }
    K.Drum(Car,2.38,2.84,.77,.641,Line,12);
    K.Drum(Car,2.82,5.81,.577,.054,Fire,9);
    K.Drum(Car,2.91,7.99,1.21,.42,Paint(0xff8911,1,.213),9,Veil);
    constexpr double Levels[]={5.75,7.94,12.41,17.42,20.18,23.36,26.24,28.46,30.23,31.38,31.61};
    constexpr double Widths[]={2.42,4.271,7.96,10.06,10.263,9.81,8.314,6.41,4.11,1.83,.083};
    for (int32 I=0; I<10; ++I)
    {
        const double Low=Levels[I],High=Levels[I+1];
        const double R=(Widths[I]+Widths[I+1])*.492;
        K.Solid(Car+Z*((Low+High)*.5),V(R,R,(High-Low)*.5),true);
        for (int32 J=0; J<64; ++J)
        {
            const double A=J*Tau/64, B=(J+1)*Tau/64;
            const double R1=1-.048*std::cos(A*16), R2=1-.048*std::cos(B*16);
            const V P=Car+Polar(Widths[I]*R1,A,Low),Q=Car+Polar(Widths[I]*R2,B,Low);
            const V S=Car+Polar(Widths[I+1]*R1,A,High),T=Car+Polar(Widths[I+1]*R2,B,High);
            const bool Stripe=(J/4)%3==0 || I==3 || I==8;
            const FColor C=Stripe?Trim:Paint(Cloth[Id],J%4==0?.79:1);
            K.Panel(Surface,P,Q,T,S,C,Polar(1,A,0));
            if (J%4==0) K.Pipe(P,S,.035,Line,4,Surface,-1,false);
        }
    }
    K.Drum(Car,31.47,31.65,.871,.491,Trim,10);
    // Wind-tossed, double-sided pennants on a slack rope.
    for (int32 D : {-1,1})
    {
        const V Post=Base+V(22*D,0,0);
        const V Tip=Post+Z*7.72;
        K.Pipe(Post,Tip,.139,Line);
        K.SpanSolid(Post,Tip,.16);
        auto Catenary=[&](double T)
        {
            return Tip+(Car+Z*1.72-Tip)*T-Z*(10*T*(1-T));
        };
        for (int32 I=0; I<15; ++I)
        {
            const V A=Catenary(I/15.),B=Catenary((I+1)/15.);
            K.Pipe(A,B,.039,Line,4,Surface,-1,false);
            const V Delta((B.X-A.X)*.26,0,0);
            const V Tail=(A+B)*.5+V(.34,.26+.36*std::sin(I*1.86),-1.11);
            const FColor C=I%3?Trim:Paint(Cloth[Id]);
            for (int32 Sign : {-1,1}) K.Panel(Surface,A+Delta*.5,B-Delta*.5,Tail+Delta*.17,Tail-Delta*.17,C,V(0,Sign,0));
        }
    }
}

static void Ferry(FKit& K,V P,int32 Id)
{
    const FColor Cabin=Paint(0x233141), Stripe=Paint(0x563d65);
    const FColor Shell=Paint(0xd0d5df), Neon=Paint(Id%2?0x57f9ff:0xfb538d,1,.69);
    const FColor Lamp=Paint(0xffc97f,1,.62);
    const V Z(0,0,1);
    // Paired deep-V pontoons with a forward deck projecting over the water.
    for (int32 D : {-1,1})
    {
        const V Keel=P+V(0,4.16*D,-.81);
        K.Pipe(Keel-V(15,0,0),Keel+V(11,0,0),2.651,Cabin,12,Surface,2.79);
        K.Pipe(Keel+V(11,0,0),Keel+V(18.47,0,1.66),2.79,Shell,12,Surface,.426);
        K.SpanSolid(Keel-V(15,0,0),Keel+V(15,0,1),2.39);
        K.Box(P+V(-.611,D*6.156,1.741),V(29.16,.411,.29),Neon);
    }
    Prism(K,P+Z*1.18,15.77,6.46,1.46,2.57,.984,Shell,Surface);
    Prism(K,P+Z*2.59,11.31,5.12,3.44,2.14,.91,Stripe,Surface);
    Prism(K,P+Z*6.03,11.41,5.24,.36,2.14,.99,Neon,Surface);
    const V Bridge=P+V(2.44,0,6.37);
    Prism(K,Bridge,6.51,4.714,3.451,1.63,.901,Cabin,Glass);
    Prism(K,Bridge+Z*3.43,6.82,4.45,.436,1.61,.96,Shell,Surface);
    K.Solid(P+Z*1.63,V(15.74,6.48,1.24));
    K.Solid(P+Z*4.571,V(11.45,5.17,1.97));
    K.Solid(Bridge+Z*1.87,V(6.71,4.54,1.97));
    for (int32 D : {-1,1})
    {
        for (int32 I=-5; I<=5; ++I)
        {
            K.Box(P+V(I*1.653,D*4.997,4.49),V(1.31,.162,1.937),(I+Id)%4?Lamp:Cabin,Glass);
            const V Foot=P+V(I*2.45,D*5.88,2.57);
            K.Pipe(Foot,Foot+Z*1.217,.049,Shell,5);
        }
        K.Box(P+V(0,D*5.88,3.779),V(24.68,.083,.086),Shell);
        K.Box(Bridge+V(0,D*4.56,1.86),V(7.84,.236,.74),Lamp);
    }
    const V Top=Bridge+Z*8.371;
    K.Pipe(Bridge+Z*3.51,Top,.291,Shell,8,Surface,.116);
    K.Pipe(Top-Z*.74-V(0,2.76,0),Top-Z*.74+V(0,2.76,0),.104,Cabin);
    K.Orb(Top,V(.37,.37,.31),Neon,Surface,8,4);
    K.SpanSolid(Bridge+Z*3.51,Top,.29);
    for (int32 I=-2; I<=2; ++I)
    {
        const V Tag=P+V(I*5,0,0);
        K.Box(Tag+V(0,-6.531,.91),V(2.61,.271,.371),Shell);
        K.Box(Tag+V(0,6.531,.91),V(2.61,.271,.371),Shell);
    }
}

static void Garden(FKit& K,V P,int32 Id)
{
    FSeed R{Hash(196,Id,562)};
    for (int32 I=0; I<10; ++I)
    {
        const V Root=P+V(R.Range(-19,19),R.Range(-9,9),-.11);
        const double Height=R.Range(8,27);
        const double Shift=R.Range(0,Tau);
        const FColor Green=Paint(I%3?0x2d8464:0x5da67a);
        const FColor Glow=Paint(I%2?0x93ffaa:0x4fe0d4,1,.66);
        V Last=Root;
        for (int32 J=1; J<=18; ++J)
        {
            const double T=J/18.0;
            const V Now=Root+V(1.4*std::sin(Shift+T*9.41)+3.7*T*T,T*.6,T*Height);
            K.Pipe(Last,Now,.079,Green,5,Surface,.061,false);
            if (J%2)
            {
                const double Angle=J*1.51+Shift;
                const V D=Polar(1,Angle), Left(-D.Y,D.X,0),Z(0,0,1);
                const V End=Now+D*(3.28-1.72*T)+Z*(1.9+T*.97);
                const V Mid=(Now+End)*.5-Z*.267;
                const V Front=Left*(.42-.218*T);
                for (int32 Sign : {-1,1})
                {
                    K.Panel(Surface,Now-Front*.11,Now+Front*.11,Mid+Front,Mid-Front,Green,Z*Sign);
                    K.Panel(Surface,Mid-Front,Mid+Front,End+Front*.04,End-Front*.04,Green,Z*Sign);
                }
                K.Orb(End,V(.111,.118,.185),Glow,Surface,6,3);
            }
            Last=Now;
        }
    }
    for (int32 I=-1; I<=1; ++I)
    {
        const V Outcrop=P+V(I*11,0,-1.331);
        Mesa(K,Pelagos,Outcrop,6.87,4.99,5+I*1.3,Hash(I,Id,545),false);
        Polyps(K,Outcrop+V(0,0,4),R,R.Range(3,8.41));
    }
}

static void Observatory(FKit& K,V Base,int32 Id)
{
    const V Z(0,0,1);
    const FColor Shell=Paint(0xe5ddd7),Strut=Paint(0x53423e),Bronze=Paint(0xb27952);
    const FColor Beacon=Paint(0xe87528,1,.71);
    const double Azimuth=(Id%2?1:-1)*1.13;
    const V Axis=UnitVector(Polar(1,Azimuth,1.21)), A=UnitVector(Cross(Z,Axis)),B=Cross(Axis,A);
    const V C=Base+Z*13.89;
    K.Drum(Base,-.41,1.27,8.67,8.11,Strut,16,Concrete);
    K.Drum(Base,1.26,11.36,4.42,3.14,Shell,12);
    K.Drum(Base,3.93,4.61,4.381,4.34,Bronze,12);
    K.Drum(Base,10.42,12.31,3.91,4.41,Strut,16);
    K.Drum(Base,11.43,11.96,4.363,4.369,Beacon,16);
    K.Solid(Base+Z*5.76,V(4.44,4.44,6.13),true);
    K.Solid(Base+Z*.64,V(8.63,8.63,.67),true);
    for (int32 D : {-1,1})
    {
        const V Foot=Base+A*(D*4.611)+Z*1.08;
        const V Cap=C+A*(D*4.3);
        K.Pipe(Foot,Cap,.79,Bronze,9);
        K.Pipe(Cap,Cap+A*(D*.85),1.32,Shell,12);
        K.SpanSolid(Foot,Cap,.81);
    }
    auto Dish=[&](double Angle,double R)
    {
        return C+(A*std::cos(Angle)+B*std::sin(Angle))*R+Axis*(.027*R*R);
    };
    for (int32 I=0; I<40; ++I)
    {
        const double U=Tau*I/40, W=Tau*(I+1)/40;
        for (int32 J=0; J<7; ++J)
        {
            const double R=J*1.68+.21;
            const V P=Dish(U,R),Q=Dish(W,R),S=Dish(U,R+1.66),T=Dish(W,R+1.66);
            K.Panel(Surface,P,Q,T,S,(I+J)%8?Shell:Paint(0xb6afb1),Axis);
            K.Panel(Surface,P,Q,T,S,Bronze,-Axis);
            if (I%2==0) K.Pipe(P,S,.094,Strut,5,Surface,-1,false);
            if (J%2==0) K.Pipe(S,T,.063,Strut,5,Surface,-1,false);
            if (I%2==0 && J%2==0) K.SpanSolid(P,T,1.01);
        }
        if (I%10==0)
        {
            const V Rod=Dish(U,11.43), Focus=C+Axis*10.135;
            K.Pipe(Rod,Focus,.151,Bronze,6);
            K.SpanSolid(Rod,Focus,.174);
        }
    }
    K.Pipe(C+Axis*9.311,C+Axis*10.683,.721,Strut,12,Surface,.461);
    K.Orb(C+Axis*10.582,V(.38,.38,.38),Beacon,Surface,8,4);
}

static void Landing(FKit& K, int32 Biome, int32 Id)
{
    const V C=PortCentre(Biome,Id), Z(0,0,1);
    const double Raise=C.Z-PortBase(Biome,C);
    const FPalette L=Livery(Biome);
    const FColor Deck=Paint(0x293848), Dark=Paint(0x18202d), Brass=Paint(L.Trim);
    const FColor A=Paint(L.Accent,1,.46), B=Paint(L.Guide,1,.57), White=Paint(0xc8d7de,1,.142);
    const FColor Stencil=Paint(0x9ebabf,1,.105), Grip=Paint(0x3e555f);

    // One uninterrupted approach slope. Ground() evaluates this same profile.
    K.Drum(C,-Raise,0,34,PortRadius,Deck,80,Concrete);
    K.Band(C+Z*.012,20.83,21.68,B,80);
    K.Band(C+Z*.016,16.22,16.44,White,72);
    K.Band(C+Z*.016,11.31,11.87,White,72);
    K.Band(C+Z*.016,12.41,12.54,Brass,72);
    for (int32 I=0; I<32; ++I)
    {
        const double Angle=Tau*I/32;
        K.Band(C+Z*.021,14.4,15.2,I%4?Brass:A,3,Angle,.144);
        K.Band(C+Z*.022,17.1,19.9,I%4?Dark:A,2,Angle,.017);
        K.Band(C+Z*.024,20.08,20.64,I%2?B:A,3,Angle,.121);
    }
    for (int32 D : {-1,1})
    {
        // Painted, recessed H. A dark centre behind the vehicle stays legible
        // in direct sunlight, under the emission rings and below the HUD.
        const V Arm=C+V(0,D*4.86,.008);
        K.Box(C+V(D*1.251,0,.032),V(.301,7.36,.018),Stencil);
        K.Box(Arm,V(14.5,2.77,.035),Grip,Concrete);
        for (int32 Sign : {-1,1})
        {
            K.Box(Arm+V(0,Sign*1.22,.023),V(14.5,.312,.018),Stencil);
            K.Box(Arm+V(Sign*7.096,0,.023),V(.31,2.74,.018),Stencil);
        }
        for (int32 J=-3; J<=3; ++J)
        {
            const V Tie=Arm+V(J*1.95,0,.027);
            K.Box(Tie,V(.164,1.22,.019),Dark);
            for (int32 E : {-1,1})
                K.Drum(Tie+V(0,E*.78,0),0,.017,.081,.078,Brass,6);
        }
        for (int32 I=0; I<3; ++I)
        {
            const V P=C+V(D*(16.95+I*.84),0,.031);
            for (int32 J : {-1,1})
                K.Box(P+V(0,.74*J,.012),V(.286,1.66,.044),B,Surface,-D*J*.526);
        }
    }
    K.Box(C+Z*.011,V(2.84,7.08,.031),Grip,Concrete);

    const double Side=PortSide(Id);
    const V M=MastBase(Biome,Id), Base(C.X,C.Y,M.Z);
    const double Tall=MastHeight(Biome);
    const V Landmark=Base+V(-21+3.33*Id,-Side*61.41,0);
    if (Biome==Caldera) Balloon(K,Landmark,Id);
    else if (Biome==Meridian) Ferry(K,Landmark,Id);
    else if (Biome==Pelagos) Garden(K,Landmark,Id);
    else if (Biome==Mars) Observatory(K,Landmark,Id);
    const V Board=Base+V(0,Side*37,9.9);
    K.Box(Board,V(22.7,.45,4.52),Dark);
    for (int32 D : {-1,1})
    {
        K.Box(Board+V(0,0,D*2.169),V(22.8,.481,.174),A);
        const V Leg=Base+V(D*10.48,Side*37,0);
        K.Pipe(Leg,Leg+Z*9.24,.249,Brass);
        K.SpanSolid(Leg,Leg+Z*9.24,.249);
    }
    K.Solid(Board,V(11.38,.27,2.27));
    K.Drum(M,-.42,3.8,9.12,8.34,Dark,12,Concrete);
    K.Drum(M,3.8,Tall-2.8,7.64,5.911,Paint(L.Body),12);
    K.Drum(M,Tall-3,Tall-.77,6.32,6.32,Dark,16,Glass);
    K.Drum(M,Tall-.77,Tall,7.101,6.92,Brass,16);
    for (int32 J=0; J<16; ++J)
    {
        const double Angle=J*Tau/16;
        const V Point=M+Polar(6.404,Angle,Tall-1.833);
        K.Box(Point,V(.159,1.636,1.427),J%3?A:B,Surface,Angle);
        if (J%2==0)
            K.Pipe(M+Polar(8.145,Angle,2.85),M+Polar(6.392,Angle,Tall-2.972),.371,Brass,6);
    }
    K.Solid(M+Z*(Tall*.5),V(8.66,8.66,Tall*.5),true);
    K.Solid(M+Z*(Tall+1.6),V(9.69,9.69,1.65),true);
    // The projected locator floats over the concourse, not over the runway.
    K.Pipe(M+Z*(Tall+2),M+Z*(Tall+49),1.44,Paint(L.Guide,1,.161),22,Veil,6.76,false);
    for (int32 J=0; J<6; ++J)
    {
        const double Angle=J*Tau/6;
        K.Pipe(M+Polar(2.83,Angle,Tall+2),M+Polar(5.41,Angle,Tall+35),.185,B,5,Veil,.031,false);
    }
    const V Mark=M+Z*(Tall+37);
    for (int32 D : {-1,1}) K.Box(Mark+V(0,D*3.18,0),V(.364,1.95,11.334),B);
    K.Box(Mark,V(.367,5.23,1.88),B);
    for (int32 I=0; I<32; ++I)
    {
        const auto Point=[&](int32 J) { return Mark+V(0,9.292*std::cos(Tau*J/32),9.292*std::sin(Tau*J/32)); };
        if (I%8!=0) K.Pipe(Point(I),Point(I+1),.408,A,5,Surface,-1,false);
    }

    for (int32 D : {-1,1})
    {
        const V Lodge=Base+V(19.2*D,Side*49,0);
        const FColor Enamel=Paint((Id+D+1)%3==0?L.Accent:L.Trim);
        if (Biome == Meridian)
        {
            const int32 Tiers=3+(Id+D+1)%3;
            K.Box(Lodge+Z*1.72,V(17.5,18.1,4.35),Dark,Concrete);
            for (int32 I=0; I<Tiers; ++I)
            {
                const V Level=Lodge+Z*(3.74+I*3.81);
                Prism(K,Level,8.34,8.46,3.37,2.71,1,Paint(L.Body),Glass);
                Prism(K,Level+Z*3.37,8.86,8.95,.49,2.7,.99,Brass,Surface);
                for (int32 J=0; J<7; ++J)
                {
                    const V W=Level+V((J-3)*1.57,-Side*8.48,1.9);
                    const uint32 Bay=Hash(I*19+J,D,uint32(Id+43));
                    const FColor Interior=Bay%4==0?Paint(0x213846):Paint(Bay%3?0xffbe86:0x96dae9,.84,.29);
                    K.Box(W,V(1.32,.081,2.02),Interior);
                    K.Box(W+V(.74,-Side*.09,-.21),V(.148,.32,3.37),Dark);
                    K.Box(W+V(0,-Side*.062,.63),V(1.34,.073,.079),Brass);
                    if(Bay%3==1)
                        K.Box(W+V(0,-Side*.074,-.57),V(1.33,.038,.45),Dark);
                }
                K.Box(Level+V(0,-Side*8.986,3.469),V(12.611,.069,.235),B);
            }
            K.Solid(Lodge+Z*(2+Tiers*1.91),V(8.84,9.02,2+Tiers*1.91));
        }
        else if (Biome == Caldera)
        {
            K.Drum(Lodge,-.41,6.6,8.817,8.271,Paint(L.Body),12,Concrete);
            K.Drum(Lodge,6.56,7.43,8.681,8.72,Brass,12);
            K.Orb(Lodge+Z*7.26,V(8.21,8.21,4.22),Enamel,Surface,18,8);
            for (int32 I=0; I<12; ++I)
            {
                const double Angle=I*Tau/12;
                K.Box(Lodge+Polar(8.432,Angle,4.06),V(.269,1.52,2.04),Dark,Surface,Angle);
                K.Box(Lodge+Polar(8.6,Angle,4.08),V(.101,.978,1.46),I%3?A:B,Surface,Angle);
            }
            // Stitched market awnings, with a different valance at each stop.
            for (int32 I=0; I<13; ++I)
            {
                const double U=I-6;
                const V Out=Lodge+V(U,-Side*13.48,3.45+.028*U*U);
                const V Back=Lodge+V(U,-Side*6.41,6.32);
                const V Offset(.538,0,0);
                const FColor Cloth=Paint((I+Id)%3?0xab412b:0xf8c68a);
                K.Panel(Surface,Back-Offset,Out-Offset,Out+Offset,Back+Offset,Cloth,Z);
                K.Panel(Surface,Back-Offset,Out-Offset,Out+Offset,Back+Offset,Cloth,-Z);
                K.Box(Out-Z*.238,V(1.061,.12,.476),Cloth);
                if (I%2==0) K.Orb(Out-Z*.69,V(.189,.189,.291),I%4?A:B,Surface,8,4);
            }
            K.Box(Lodge+V(0,-Side*11.54,.851),V(11.91,2.184,1.7),Brass,Concrete);
            for (int32 I : {-1,1})
            {
                const V Post=Lodge+V(6*I,-Side*13.48,0);
                K.Pipe(Post,Post+Z*4.76,.126,Dark,6);
            }
            K.Solid(Lodge+Z*5.61,V(8.71,8.71,5.75),true);
            K.Solid(Lodge+V(0,-Side*11.32,2.174),V(6.291,2.21,2.38));
        }
        else
        {
            const bool Sea=Biome==Pelagos;
            K.Drum(Lodge,-.33,2.26,9.166,8.21,Dark,16,Concrete);
            K.Orb(Lodge+Z*5.57,V(8.561,8.561,6.21),Sea?Paint(0x358a97):Paint(0xe5ddd2),Sea?Glass:Surface,24,12);
            for (double H : {3.89,6.26,7.75})
                K.Drum(Lodge,H,H+.362,8.448,8.491,H<5?B:Enamel,20);
            for (int32 I=0; I<10; ++I)
            {
                const double Angle=I*Tau/10;
                V Before=Lodge+Polar(8.64,Angle,5.64);
                for (int32 J=1; J<=6; ++J)
                {
                    const double F=Tau*J/24;
                    const V P=Lodge+Polar(8.64*std::cos(F),Angle,5.64+6.261*std::sin(F));
                    K.Pipe(Before,P,.12,Brass,5,Surface,-1,false);
                    Before=P;
                }
            }
            const V Collar=Lodge-V(0,Side*7.412,-4.7);
            K.Pipe(Collar,Collar-V(0,Side*2.418,0),2.981,Enamel,18);
            K.Pipe(Collar-V(0,Side*2.417,0),Collar-V(0,Side*2.666,0),2.534,Dark,18,Glass);
            K.Pipe(Collar-V(0,Side*2.667,0),Collar-V(0,Side*2.768,0),1.937,Sea?A:B,18);
            K.Solid(Lodge+Z*6,V(9.04,9.04,6.12),true);
            if (!Sea)
            {
                // Tilted photovoltaic racks and airlock pressure vessels.
                for (int32 J=0; J<3; ++J)
                {
                    const V BaseRack=Lodge+V(12.8*D,Side*(J-1)*7.21,1.61);
                    const V A1(3.616,0,1.247), B1(0,3.435,0);
                    K.Panel(Glass,BaseRack-A1-B1,BaseRack+A1-B1,BaseRack+A1+B1,BaseRack-A1+B1,Paint(0x293858),Z);
                    for (int32 N=-3; N<=3; ++N)
                    {
                        const V Line=BaseRack+Z*.052+B1*(N/3.0);
                        K.Pipe(Line-A1,Line+A1,.036,Brass,4,Surface,-1,false);
                    }
                    K.Pipe(BaseRack-Z*1.62,BaseRack,.224,Dark,6);
                    K.Solid(BaseRack,V(3.71,3.52,1.61));
                }
            }
        }
        // Slotted freight cases with recessed doors, corners and tie rails.
        // On the canal these sit on a section of the floating quay.
        const bool Canal=Biome==Meridian;
        const double Lift=Canal?.62:0;
        const V Raft=Base+V(D*36,Side*39,0);
        if (Canal)
        {
            Prism(K,Raft-Z*.29,4.59,3.43,.93,.91,.94,Dark,Concrete);
            Prism(K,Raft+Z*.38,4.51,3.32,.177,.91,.99,Brass,Surface);
            K.Solid(Raft+Z*.24,V(4.59,3.43,.51));
            for (int32 Sign : {-1,1})
            {
                const V Cap=Raft+V(Sign*3.68,-Side*2.83,.56);
                K.Drum(Cap,0,1.39,.191,.146,Dark,7);
                K.Drum(Cap,1.39,1.63,.163,.161,B,7);
            }
        }
        for (int32 I=0; I<6; ++I)
        {
            const V P=Base+V(D*(34+2.35*(I%3)),Side*(38+(I/3)*2.46),1.121+Lift);
            const FColor Colour=Paint((Id+I)%3==0?L.Body:(I%3?L.Trim:0x46525c));
            K.Box(P,V(2.18,2.32,2.242),Colour,Concrete);
            K.Box(P+Z*.981,V(2.213,2.367,.282),Dark);
            K.Box(P-Z*.888,V(2.205,2.352,.204),Dark);
            for (int32 Sign : {-1,1})
            {
                K.Box(P+V(Sign*.81,0,.131),V(.106,2.391,2.062),Brass);
                K.Box(P+V(0,Sign*.811,.131),V(2.242,.119,2.072),Dark);
            }
            if (I<3)
            {
                K.Box(P+V(0,-Side*1.181,.218),V(1.16,.057,.679),Dark);
                K.Box(P+V(0,-Side*1.218,.241),V(.757,.031,.104),I%2?B:A);
            }
            K.Box(P+V(D*1.121,0,.731),V(.061,1.113,.121),I%2?A:B);
        }
        K.Solid(Raft+Z*(1.147+Lift),V(3.81,2.49,1.15));
    }
}

// One small moving mesh per family avoids a per-frame procedural rebuild.
static void Turbine(FKit& K, int32 Biome)
{
    const FPalette L=Livery(Biome);
    const FColor Enamel=Paint(L.Trim), Beacon=Paint(L.Guide,1,.89), Copper=Paint(L.Accent);
    K.Drum(V(0,0,0),0,3.19,1.021,.72,Enamel,12);
    for (int32 I=0; I<6; ++I)
    {
        const double A=Tau*I/6;
        const V Hub=Polar(1,A,1.56),Tip=Polar(8.98,A,2.04);
        K.Pipe(Hub,Tip,.219,Enamel,6);
        K.Box(Polar(6.68,A,1.971),V(4.521,1.819,.383),Copper,Surface,A);
        K.Box(Tip,V(.352,1.948,.51),Beacon,Surface,A);
    }
}
// Commuter hydrofoils and the longer overnight canal liners. The segmented
// belt follows the radius of the pressure hull rather than a flat box. A
// single airframe is uploaded once and moved as a unit along its flight lane.
static void MeridianLiner(FKit& K, int32 Id)
{
    const bool LongHaul=Id%3==0;
    const bool Daylight=Id%3==1;
    const double Size=LongHaul?1.19:Daylight?.86:1.04;
    const FColor Ceramic=Paint(LongHaul?0xf0dfbb:Daylight?0xebb97b:0x71a1ae);
    const FColor Carbon=Paint(0x152535), Steel=Paint(0x495768), Chrome=Paint(0xbabfc4);
    const FColor LiveryBand=Paint(LongHaul?0xbe4828:Daylight?0x248588:0xd9ccb4);
    const FColor Accent=Paint(Daylight?0xff9638:0x64fcff,1,.91);
    const FColor Glow=Paint(0xffe6bc,1,.84), Lens=Paint(0x19364b);
    const V Forward(1,0,0), Up(0,0,1);
    // Axis, half-beam, keel and cabin roof in metres.
    struct FMeridianLoft { double X,Y,Base,Roof; };
    const FMeridianLoft Hull[]={
        {-14.6,1.08,-.03,1.66}, {-11.7,2.95,-1.13,2.34},
        {-7.6,3.54,-2.14,2.75}, {5.8,3.54,-2.04,2.75},
        {9.7,3.18,-1.65,2.42}, {14.5,2.16,-1.02,1.38}, {16.41,.63,-.35,.61}};
    auto Point=[Size,&Hull](int Index,int Side,int Row) {
        const FMeridianLoft& Frame=Hull[Index];
        constexpr double Widths[]={0,.72,.971,1,.924,.756,0};
        constexpr double Levels[]={0,.047,.294,.532,.817,.952,1};
        return V(Frame.X,Side*Frame.Y*Widths[Row],Mix(Frame.Base,Frame.Roof,Levels[Row]))*Size;
    };
    for(int Side : {-1,1})
    {
        const V Out(0,Side,0);
        const FColor Signal=Paint(Side==1?0x5dfed4:0xff4942,1,1);
        for(int I=0;I<6;++I)
        {
            for(int J=0;J<6;++J)
            {
                const bool Window=J==3 || (I>=4 && J==4);
                const FColor Colour=Window?Lens:J==2?LiveryBand:J==0?Carbon:J==1?Steel:Ceramic;
                const V N=Out+Up*((J-2.5)*.81)+Forward*((I-2.5)*.26);
                K.Panel(Window?Glass:Surface,Point(I,Side,J),Point(I+1,Side,J),
                    Point(I+1,Side,J+1),Point(I,Side,J+1),Colour,N);
            }
            const int Edge=Side>0?6:0;
            // The very first frame row tapers to a point. Start that
            // cap at its wide edge to keep the surface normal well defined.
            const int A=I==0?1:I, B=I==0?0:I+1;
            K.Panel(Surface,Point(Edge,-1,A),Point(Edge,1,A),
                Point(Edge,1,B),Point(Edge,-1,B),Steel,Forward*Side);
            K.Pipe(Point(I,Side,3),Point(I+1,Side,3),.084*Size,
                I==2?Accent:Chrome,5,Surface,-1,false);
        }
        // Recessed cabin lights, separated by structural mullions.
        for(int I=-4;I<=3;++I)
        {
            const V P=V(I*1.63-.93,Side*3.47,.84)*Size;
            K.Box(P,V(1.33,.142,.694)*Size,(I+Id)%4?Paint(0xffcd86,1,.47):Carbon);
            K.Box(P+Forward*(.775*Size),V(.116,.17,1.17)*Size,Chrome);
        }
        const V Root(3.82,Side*2.85,.19), Leading(-2.51,Side*7.48,-.47);
        const V Back(-10.23,Side*7.05,-.36), Inner(-8.98,Side*2.58,.22);
        for(int D : {-1,1})
        {
            const V Lift=Up*(D*.21);
            K.Panel(Surface,(Root+Lift)*Size,(Leading+Lift)*Size,(Back+Lift)*Size,
                (Inner+Lift)*Size,D>0?Ceramic:Steel,Up*D);
        }
        K.Pipe(Root*Size,Leading*Size,.219*Size,Chrome,6);
        K.Pipe(Back*Size,Inner*Size,.218*Size,Carbon,6);
        // Long, underslung lift pods with a stepped collar and running lights.
        const V Pod=V(-6.43,Side*7.04,-.34)*Size;
        const V X=Forward*Size;
        K.Pipe(Pod-X*5.2,Pod+X*3.22,1.13*Size,Ceramic,10,Surface,1.31*Size);
        K.Pipe(Pod+X*3.21,Pod+X*5.74,1.31*Size,LiveryBand,10,Surface,.67*Size);
        K.Pipe(Pod+X*5.74,Pod+X*5.82,.57*Size,Glow,8);
        K.Pipe(Pod-X*5.2,Pod-X*6.08,1.23*Size,Carbon,10,Surface,.88*Size);
        K.Pipe(Pod-X*6.08,Pod-X*6.35,.78*Size,Accent,10,Surface,.702*Size);
        K.Pipe(Pod-X*6.35,Pod-X*9.17,.69*Size,Paint(0x79ecfd,1,.24),8,Veil,.22*Size,false);
        K.Pipe(Pod+Out*1.24*Size-X*3.68,Pod+Out*1.28*Size+X*2.68,.125*Size,Signal,5);
        const V Lower=Pod+Up*(.55*Size)-X*3.8;
        const V Upper=Lower+V(-2.94,Side*1.51,LongHaul?4.13:2.91)*Size;
        for(int D : {-1,1})
            K.Panel(Surface,Lower-X,Lower+X*4.12,Upper+X*1.24,Upper-X*.61,LiveryBand,Out*D);
        K.Pipe(Upper-X*.63,Upper+X*1.26,.152*Size,Signal,6);
        K.Pipe(V(-8.36,Side*1.42,-1.77)*Size,V(6.6,Side*1.42,-1.86)*Size,.18*Size,Accent,6);
        K.Orb(V(14.86,Side*1.54,-.061)*Size,V(.68,.42,.29)*Size,Glow,Surface,8,4);
    }
    if(LongHaul)
    {
        K.Orb(V(-2.35,0,3.02)*Size,V(7.21,2.31,.91)*Size,Carbon,Glass,14,6);
        K.Orb(V(-3.04,0,3.37)*Size,V(6.44,2.19,.67)*Size,Ceramic,Surface,14,5);
    }
}

static void Shuttle(FKit& K, int32 Biome, int32 Id)
{
    const FPalette L=Livery(Biome);
    const FColor Shell=Paint(Id%2?L.Trim:0xe6e1d8), Paintwork=Paint(L.Body);
    const FColor Cabin=Paint(0x132537), Engine=Paint(L.Guide,1,.96);
    K.Orb(V(0,0,0),V(6.682,2.304,1.498),Shell,Surface,14,7);
    K.Orb(V(2.18,0,.833),V(3.748,2.01,1.117),Cabin,Glass,12,6);
    for (int32 D : {-1,1})
    {
        const V Tail(-3.968,2.537*D,.021);
        K.Pipe(Tail,Tail+V(4.822,0,0),.863,Paintwork,9,Surface,.469);
        K.Pipe(Tail,Tail-V(.217,0,0),.719,Engine,8);
        K.Pipe(Tail,Tail-V(6,0,0),.651,Paint(L.Guide,1,.43),8,Veil,.012,false);
        for (int32 J=0; J<5; ++J)
            K.Box(V(-2.87+J*.83,2.13*D,.361),V(.49,.125,.431),Paint(L.Accent,1,.76));
        const V A(2.118,D*1.282,.146), B(-2.452,D*6.326,.29), C(-4.59,D*5.85,.218), W(-3.16,D*1.421,.021);
        K.Panel(Surface,A,B,C,W,Paintwork,V(0,0,1));
        K.Panel(Surface,A,B,C,W,Paintwork,V(0,0,-1));
        K.Orb(B,V(.261,.199,.157),Engine,Surface,7,3);
    }
    // Vented belly, running lights, swept tail fins and a pair of scoops.
    const FColor Under=Paint(0x252f41), Rim=Paint(L.Accent,1,.21);
    K.Orb(V(-.632,0,-.674),V(5.463,1.94,.991),Under,Surface,10,5);
    K.Pipe(V(-5.09,0,-1.253),V(3.37,0,-1.91),.28,Paintwork,6,Surface,.143);
    for (int32 D : {-1,1})
    {
        const V Root(-5.272,D*1.482,.28);
        const V Tip=Root+V(-.715,D*.789,2.986);
        const V Offset(1.093,0,0);
        const V N(0,D,-.16);
        for (int32 Sign : {-1,1})
        {
            K.Panel(Surface,Root-Offset,Root+Offset*1.76,Tip+Offset*.58,Tip-Offset*.41,Paintwork,N*Sign);
            K.Panel(Surface,Root+Offset*2,Root+Offset*2.69,Tip+Offset*.64,Tip+Offset*.49,Rim,N*Sign);
        }
        K.Pipe(Tip-Offset*.472,Tip+Offset*.531,.082,Rim,5);
        K.Pipe(V(-5.213,D*1.72,-.791),V(2.41,D*1.318,-1.187),.172,Paintwork,6,Surface,.096);
        K.Pipe(V(-2.611,D*.916,-1.534),V(1.304,D*.813,-1.542),.069,Engine,5);
        K.Orb(V(5.21,D*.781,-.647),V(.262,.312,.194),Paint(0xfffbdb,1,.96),Surface,7,4);
        K.Pipe(V(3.04,D*1.08,-1.139),V(4.376,D*.931,-.779),.231,Under,6,Surface,.172);
    }
    for (int32 I=0; I<5; ++I)
        K.Box(V(-2.241+I*.444,0,-1.638),V(.187,1.483,.136),Paintwork);
}
static void Shoal(FKit& K, int32 Id)
{
    FSeed R{Hash(182,Id,296)};
    for (int32 I=0; I<13; ++I)
    {
        const double X=R.Range(-12,12), Y=R.Range(-7,7), Z=R.Range(-4,3);
        const V P(X,Y,Z);
        const double W=R.Range(.57,1.58);
        const FColor Fin=Paint(I%2?0x538dab:0x68d4ce), Lamp=Paint(0x83ffcc,1,.76);
        K.Orb(P,V(1.82,.38,.612)*W,Fin,Surface,7,4);
        for (int32 D : {-1,1})
        {
            const V A=P-V(1.22,0,-.139*D)*W, B=P-V(2.35,0,-.897*D)*W;
            const V C=P-V(2.04,0,0)*W, F=P-V(1.17,0,.043*D)*W;
            K.Panel(Surface,A,B,C,F,Lamp,V(0,D,0));
            K.Panel(Surface,A,B,C,F,Lamp,V(0,-D,0));
            K.Orb(P+V(1.08,D*.28,.134)*W,V(.102,.075,.102)*W,Lamp,Surface,5,3);
        }
    }
    if (Id%3==0)
    {
        // A broad gliding ray shepherds some of the schools.
        const V Centre(2,0,6.87);
        const FColor Back=Paint(0x294375),Belly=Paint(0x68bbc8),Bio=Paint(0x68ffd3,1,.73);
        K.Orb(Centre,V(4.61,2.18,1.227),Back,Surface,12,6);
        for (int32 D : {-1,1})
        {
            auto Edge=[&](double T)
            {
                return Centre+V(3.51-5.67*T*T,D*(.56+9.1*T),1.15*std::sin(T*5.2));
            };
            for (int32 I=0; I<12; ++I)
            {
                const double U=I/12.,W=(I+1)/12.;
                const V A=Edge(U),B=Edge(W);
                const V T=A-V(6.6-6.46*U,0,0),N=B-V(6.6-6.46*W,0,0);
                K.Panel(Surface,A,B,N,T,Back,V(0,0,1));
                K.Panel(Surface,A,B,N,T,Belly,V(0,0,-1));
                K.Pipe(A,B,.086,Bio,5,Surface,-1,false);
                if (I%2) K.Orb(T,V(.132,.12,.17),Bio,Surface,6,3);
            }
            K.Orb(Centre+V(2.25,D*1.87,.12),V(.319,.218,.204),Bio,Surface,7,4);
        }
        K.Pipe(Centre-V(3,0,0),Centre-V(13.71,.56,1.17),.387,Back,6,Surface,.027);
    }
}

// The physical 5 x 5 neighbourhood is surrounded by a much cheaper vista.
// Every inner sample coincides with the high-detail grid. Outward spacing
// grows with distance, preserving the silhouette even high above the canyon.
static void Highlands(FKit& K, int32 Biome)
{
    const bool Wet=Biome==Pelagos,Red=Biome==Mars;
    const uint32 Sand=Wet?0x477f81:Red?0xc95939:0xd49766;
    const uint32 Stone=Wet?0x366675:Red?0x8c3629:0x9d573c;
    constexpr double Radius[]={Span*1.48,Span*2.39,Span*2.5,
        1165,1220,1280,1345,1415,1490,1570,1655,1745,1840,1940,2050,
        2160,2280,2410,2550,2700,2860,3030,3210,3410,3630,3870,4130,4420,
        4750,5110,5500,5920,6380,6910,7520,8280,9300,11200,13800,17800,24000,41000};
    constexpr int32 Steps=sizeof(Radius)/sizeof(Radius[0]);
    FSection& S=K.Sections[Wet?Rock:Dune];
    auto Density=[](int32 Row){return Grid*5/(Row<3?1:Row<29?2:4);};
    for (int32 Side=0; Side<4; ++Side)
    {
        const V Forward=Polar(1,Tau*Side*.25);
        const V Right(-Forward.Y,Forward.X,0);
        int32 Starts[Steps];
        const int32 FirstIndex=S.I.Num();
        for (int32 J=0; J<Steps; ++J)
        {
            Starts[J]=S.P.Num();
            const int32 Count=Density(J);
            const double R=Radius[J];
            const double L=Ramp(1120,3250,R);
            const double Rise=Ramp(1830,8400,R);
            for (int32 I=0; I<=Count; ++I)
            {
                const V D=Forward+Right*(2.0*I/Count-1.0);
                V P=K.Origin+D*R;
                double T;
                if (J<=1)
                {
                    P.Z=-46;
                    T=.2;
                }
                else if (J==2)
                {
                    P.Z=Sample(Biome,P.X,P.Y);
                    T=.88;
                }
                else
                {
                    const double N=Noise(P.X*.0017,P.Y*.0017);
                    const double Fold=1.0-std::abs(Noise(P.X*.00156+N*.39,P.Y*.0014));
                    const double Fine=Noise(P.X*.00547,P.Y*.0052);
                    const double Grain=Noise(P.X*.0111,P.Y*.0112);
                    const double Shelf=Ramp(.46,.79,Fold+.19*N+.11*Fine);
                    const double High=1.0-std::abs(Noise(P.X*.0004,P.Y*.00043));
                    P.Z=23+32*Fold+27*N+19*Fine+11*Grain;
                    P.Z+=L*(58+119*Shelf+138*Sq(Fold)+69*N+27*Fine+16*Grain);
                    P.Z+=Rise*(141+353*Sq(High)+92*N);
                    if (Wet) P.Z*=.074;
                    T=Sat(.52+.31*Fine+.19*N+.16*Grain);
                }
                const FColor Colour=Paint((T>.64)?Sand:Stone,.63+.54*T);
                const int32 A=S.Vertex(P-K.Origin,V(0,0,1),Right,P.X*.41+P.Z*.39,P.Y*.41,Colour);
                if (J && I)
                {
                    const int32 Ratio=Density(J-1)/Count;
                    const int32 Prev=Starts[J-1]+I*Ratio;
                    if (Ratio==1) S.Pair(Prev-1,Prev,A,A-1);
                    else
                    {
                        // Stitch a pair of full-resolution edges to one outer
                        // edge. There are no T junctions in the horizon mesh.
                        S.Face(Prev-2,Prev-1,A-1);
                        S.Face(A-1,Prev-1,A);
                        S.Face(Prev-1,Prev,A);
                    }
                }
            }
        }
        for (int32 J=2; J<Steps; ++J)
        {
            const int32 Count=Density(J);
            for (int32 I=0; I<=Count; ++I)
            {
                const int32 A=Starts[J]+I;
                const V Across=S.P[A+(I<Count?1:0)]-S.P[A-(I>0?1:0)];
                const int32 Before=J>2?Starts[J-1]+I*Density(J-1)/Count:A;
                const int32 After=J<Steps-1?Starts[J+1]+I*Density(J+1)/Count:A;
                const V Away=S.P[After]-S.P[Before];
                const V Slope=UnitVector(Cross(Away,Across));
                const V N=UnitVector(Slope+V(0,0,.61));
                S.N[A]=N;
                S.T[A]=FProcMeshTangent(UnitVector(V(1,0,0)-N*N.X),false);
            }
        }
        // A very sharp fold can leave a smoothed normal pointing into a
        // neighbouring face. Correct just those vertices toward the zenith.
        for (int32 I=FirstIndex; I<S.I.Num(); I+=3)
        {
            const V A=S.P[S.I[I]];
            const V Geom=Cross(S.P[S.I[I+2]]-A,S.P[S.I[I+1]]-A);
            for (int32 J=I; J<I+3; ++J)
            {
                const int32 Vertex=S.I[J];
                V& N=S.N[Vertex];
                const double Alignment=Dot(N,Geom);
                if (Alignment>=0) continue;
                N=UnitVector(N+V(0,0,.01-Alignment/std::max(.0001,Geom.Z)));
                S.T[Vertex]=FProcMeshTangent(UnitVector(V(1,0,0)-N*N.X),false);
            }
        }
    }
}

static void Skyline(FKit& K, int32 X, int32 Y)
{
    // Match the near skyline's footprints and roof heights on the first ring.
    const FColor Colours[]={Paint(0x465679),Paint(0x2d3b58),Paint(0x354971)};
    for (int32 I=-7; I<=7; ++I)
    {
        for (int32 J=-7; J<=7; ++J)
        {
            const int32 D=std::max(std::abs(I),std::abs(J));
            if (D<3) continue;
            const V C=K.Origin+V(I*Span,J*Span,0);
            FSeed R{Hash(X+I,Y+J,2821u+uint32(Meridian)*101u)};
            const int32 Side=D<=4?4:2;
            for (int32 U=0; U<Side; ++U)
            {
                for (int32 W=0; W<Side; ++W)
                {
                    const V P=C+V((U+.5)/Side-.5,(W+.5)/Side-.5,0)*Span;
                    if (std::abs(P.Y-Channel(P.X))<213 || ReturnGap(P.X,P.Y)<74) continue;
                    const double HX=R.Range(23,44),HY=R.Range(23,44);
                    const double H=R.Range(72,166)+std::pow(R.Next(),2.54)*272;
                    const FColor Tint=Colours[R.State%3];
                    const double S=D<=4?1:1.75;
                    K.Box(P+V(0,0,H*.5),V(HX*2*S,HY*2*S,H),Tint,Glass);
                    if (D<5 || H>298)
                    {
                        const V Roof=P+V(0,0,H);
                        K.Box(Roof,V(HX*1.86*S,HY*1.86*S,1.58),
                              Paint(R.State%4?0x7dd5ff:0xf9859b,1,.49));
                    }
                }
            }
        }
    }
}

// Small, irregular moons and sparse pinpoints above the thin Martian sky.
// They follow the observer at infinity with no parallax against the rocks.
static void MarsSky(FKit& K)
{
    FSeed R{7305u};
    const V Up(0,0,1);
    for (int32 I=0; I<1350; ++I)
    {
        const double Z=R.Range(.09,1);
        const V D=Polar(std::sqrt(1-Z*Z),R.Range(0,Tau),Z);
        const V P=D*4800;
        const double Size=(.82+3.78*std::pow(R.Next(),6));
        const V A=UnitVector(Cross(Up,D))*Size, B=Cross(D,A);
        const FColor Hue=Paint(I%6==0?0xffccaf:0xc4e4ff,1,R.Range(.28,.92));
        K.Panel(Veil,P-A-B,P+A-B,P+A+B,P-A+B,Hue,-D);
    }
    K.Orb(Polar(3920,-.469,856),V(121,142,107),Paint(0xb79c82),Rock,29,17);
    K.Orb(Polar(4100,-.621,1244),V(39,44,37),Paint(0x9d8582),Rock,20,11);
}

// Caldera • the overland passage through a half-buried solar collector.
// The ring axis is X. The inner race turns as one rigid mesh while the two
// outer collars, thrust bearings and cable stays form a static flying buttress.
static V SunCentre() { return V(286,-25.5,9.6); }
static V SunArc(double R,double Angle,double Axial)
{
    return V(Axial,R*std::cos(Angle),R*std::sin(Angle));
}

static void SunBand(FKit& K,V Centre,double R1,double R2,double X1,double X2,
                    double Start,double Sweep,int32 Count,FColor Colour,int32 Finish=Surface)
{
    if (K.PhysicsOnly) return;
    const V X(1,0,0);
    for (int32 I=0; I<Count; ++I)
    {
        const double A=Start+Sweep*I/Count,B=Start+Sweep*(I+1)/Count;
        const V Along=X*(X2-X1);
        const V P=Centre+SunArc(R1,A,X1),Q=Centre+SunArc(R2,A,X1);
        const V S=Centre+SunArc(R1,B,X1),T=Centre+SunArc(R2,B,X1);
        const V D=SunArc(1,(A+B)*.5,0);
        K.Panel(Finish,P,Q,T,S,Colour,-X);
        K.Panel(Finish,P+Along,Q+Along,T+Along,S+Along,Colour,X);
        K.Panel(Finish,Q,T,T+Along,Q+Along,Colour,D);
        K.Panel(Finish,P,S,S+Along,P+Along,Colour,-D);
        if (I==0) K.Panel(Finish,P,Q,Q+Along,P+Along,Colour,Cross(D,X));
        if (I==Count-1) K.Panel(Finish,S,T,T+Along,S+Along,Colour,Cross(X,D));
    }
}

static void SunRace(FKit& K)
{
    const V O(0,0,0);
    const FColor Brass=Paint(0xc18147), Enamel=Paint(0xffe9bd);
    const FColor ArcLight=Paint(0x71fbff,1,.97), Dark=Paint(0x293443);
    SunBand(K,O,56.9,59.32,-3.3,3.3,0,Tau,112,Dark);
    for (int32 I=0; I<48; ++I)
    {
        const double A=I*Tau/48;
        SunBand(K,O,57.48,59.23,-4.65,-3.21,A,.12,3,I%4?Brass:Enamel);
        SunBand(K,O,56.72,57.51,-4.68,3.34,A+.019,.083,2,I%3?ArcLight:Brass);
        const V U=SunArc(56.96,A,-3.52),W=SunArc(56.96,A+.11,3.61);
        const V M=SunArc(54.9,A+.064,-3.33),N=SunArc(54.9,A+.174,3.45);
        K.Panel(Surface,U,W,N,M,Brass,SunArc(-1,A,0));
        K.Panel(Surface,U,W,N,M,Enamel,SunArc(1,A,0));
        if (I%3==0)
            K.Pipe(M,N,.186,ArcLight,5,Surface,-1,false);
    }
}

static void SunPylon(FKit& K,int32 Side)
{
    const V Z(0,0,1), Shoulder=SunCentre()+V(-4,Side*101,0);
    const double H=Side<0?66:34;
    const V Base(Shoulder.X,Shoulder.Y,0);
    const FColor Clay=Paint(0xaa613c), Steel=Paint(0x404550), Ivory=Paint(0xfde5b7);
    const FColor GlassBlue=Paint(0x236878), Lamp=Paint(0xffb255,1,.91);
    Prism(K,Base-Z*11,18,16,H*.49+11,5.3,.68,Clay,Concrete);
    Prism(K,Base+Z*(H*.46),13.1,11.8,H*.54,4.1,.68,Ivory,Concrete);
    K.Solid(Base+Z*(H*.245-4),V(16.6,14.7,H*.245+7));
    K.Solid(Base+Z*(H*.73),V(11.9,10.64,H*.27));
    for (int32 J=0; J<3; ++J)
    {
        const double R=11.2-J*.64;
        const V Floor=Base+Z*(H-8.3+4.1*J);
        Prism(K,Floor,R,R*.88,3.68,3.3,.96,GlassBlue,Glass);
        Prism(K,Floor+Z*3.68,R+.43,R*.88+.47,.52,3.45,1,Steel,Surface);
        const V Strip=Floor+V(-R-.19,0,2.1);
        K.Box(Strip,V(.29,11.51,.49),Lamp);
    }
    K.Solid(Base+Z*(H+1.85),V(10.3,9.1,2.32));
    for (int32 D : {-1,1})
    {
        const V Foot=Base+V(D*14,Side*6,-4);
        const V Peak=Base+V(D*8,Side*6,H+8.1);
        K.Pipe(Foot,Peak,2.24,Steel,8,Concrete,1.05);
        K.SpanSolid(Foot,Peak,1.89);
        K.Pipe(Peak,Peak+Z*4.32,.18,Ivory,6);
        K.Orb(Peak+Z*4.28,V(.48,.48,.52),Lamp,Surface,7,4);
        for (int32 J=0; J<5; ++J)
        {
            const V Cable=Peak-Z*(J*1.72);
            const double A=.17+.124*J;
            const V End=SunCentre()+SunArc(69,Side<0?Tau*.5-A:A,D*5.3);
            K.Pipe(Cable,End,.198,Steel,6);
            K.SpanSolid(Cable,End,.23);
            K.Pipe(End,End+(Cable-End)*.14,.568,Ivory,6,Surface,.34);
        }
        const V Hinge=SunCentre()+V(D*5.1,Side*65,9.4);
        K.Pipe(Foot,Hinge,4.11,Steel,8,Concrete,2.64);
        K.SpanSolid(Foot,Hinge,3.52);
    }
    // A projecting elevator with stacked slatted copper sunshades.
    const V Lift=Base+V(-14.4,-Side*5,0);
    const double Elevation=H*.65;
    K.Box(Lift+Z*(Elevation*.5),V(5.4,6.7,Elevation),Steel);
    K.Solid(Lift+Z*(Elevation*.5),V(2.71,3.36,Elevation*.5));
    for (double Level=1.6; Level<Elevation; Level+=2.33)
    {
        const V Deck=Lift+V(-2.87,0,Level);
        K.Box(Deck,V(.69,6.13,.37),Ivory);
        K.Box(Deck+V(.049,0,.54),V(.26,5.61,.332),Lamp);
    }
    // Grounding struts and two insulated pipe runs into the scree.
    for (int32 J=0; J<2; ++J)
    {
        const V A=Lift+V(-2,Side*(6+4*J),7.1);
        const V B=A+V(-30,Side*6,0);
        K.Pipe(A,B,1.62,Steel,10);
        K.Pipe(B,B-Z*15,1.59,Steel,10);
        K.SpanSolid(A,B,1.61);
        K.SpanSolid(B,B-Z*15,1.6);
        for (int32 I=0; I<8; ++I)
        {
            const V Start=A+(B-A)*(I*.119);
            K.Pipe(Start,Start+(B-A)*.016,1.761,I%2?Clay:Ivory,9);
        }
    }
}

static void SunMill(FKit& K)
{
    const V C=SunCentre(),X(1,0,0);
    const FColor Bronze=Paint(0xb76735),Porcelain=Paint(0xf5dfb4),Slate=Paint(0x293647);
    const FColor Light=Paint(0xffbd66,1,.91),Arc=Paint(0x6bfdff,1,.89);
    const double Start=-Tau*.071, Sweep=Tau*.642;
    SunBand(K,C,60.09,67.18,-5.7,6.3,Start,Sweep,85,Slate);
    SunBand(K,C,60.13,61.64,-8.13,7.88,Start,Sweep,85,Bronze);
    SunBand(K,C,60.38,60.82,-8.26,-8.12,Start,Sweep,85,Light);
    SunBand(K,C,67.06,68.12,-6.8,7.4,Start,Sweep,85,Porcelain);
    SunBand(K,C,63.26,63.79,-7.53,-5.31,Start,Sweep,85,Slate);
    // Segmented heat shield, slits between its tiles, then running lights.
    for (int32 I=0; I<42; ++I)
    {
        const double A=Start+I*Sweep/42;
        const FColor Shell=I%7==1?Bronze:I%7==0?Slate:Paint(0xf3deb3,.77+.22*std::cos(A*31));
        SunBand(K,C,63.97,67.08,-7.1,-5.54,A,.089,2,Shell,Concrete);
        SunBand(K,C,61.71,63.01,-7.03,-5.52,A+.041,.042,1,I%4?Bronze:Arc);
        SunBand(K,C,60.93,62.76,6.13,8.35,A,.078,2,Shell);
        if (I%3==1)
        {
            SunBand(K,C,65.41,69.16,-8.02,8.52,A+.019,.029,1,Slate);
            SunBand(K,C,68.03,68.72,-8.23,-7.91,A+.021,.024,1,Light);
        }
        const V Joint=C+SunArc(64.13,A,-7.183);
        K.Pipe(Joint,Joint-X*.44,.346,Bronze,6);
    }
    // A closed collision envelope at the blade tips stays invariant under roll.
    for (int32 I=0; I<48; ++I)
    {
        const double A=Start+I*Sweep/48, B=Start+(I+1)*Sweep/48;
        for (int32 Side : {-1,1})
            K.SpanSolid(C+SunArc(62.23,A,Side*3.65),C+SunArc(62.23,B,Side*3.65),7.15);
    }
    for (int32 Side : {-1,1})
    {
        SunPylon(K,Side);
        const V Bearing=C+V(0,Side*65.6,.7);
        K.Pipe(Bearing-X*10,Bearing+X*11,8.32,Bronze,18);
        K.Pipe(Bearing-X*11.54,Bearing-X*9.92,7.2,Slate,18);
        K.Pipe(Bearing-X*11.91,Bearing-X*11.5,4.51,Arc,16);
        K.Pipe(Bearing-X*12.33,Bearing-X*11.82,3.96,Slate,16);
        K.SpanSolid(Bearing-X*5,Bearing+X*4,8.23);
        for (int32 J=0; J<12; ++J)
        {
            const V Bolt=Bearing+SunArc(5.88,Tau*J/12,-11.44);
            K.Pipe(Bolt,Bolt-X*.69,.394,Porcelain,6);
        }
    }
}

// Short wind vanes and louvred posts give a changing parallax reference at
// bike height. Long silk tails follow a single prevailing crosswind.
static void WindPost(FKit& K,V Root,int32 Side,int32 Id)
{
    const V Z(0,0,1);
    const FColor Iron=Paint(0x3c4652), Bone=Paint(0xfde5b4);
    const FColor Hue=Paint(Id%3?0xc34b22:0x148b97);
    const FColor Lamp=Paint(0xffcf7a,1,.84);
    const double H=Id%3?8.21:12.45;
    const V Top=Root+V(-.96,Side*2.35,H);
    K.Drum(Root,-1.56,1.48,.852,.63,Iron,7,Concrete);
    K.Drum(Root,.87,1.28,.81,.76,Lamp,7);
    K.Pipe(Root,Top,.31,Iron,6,Surface,.149);
    K.Pipe(Top,Top+Z*.43,.21,Lamp,7);
    K.SpanSolid(Root,Top,.34);
    K.Solid(Root+Z*.45,V(.76,.76,1.1),true);
    if (K.PhysicsOnly) return;
    auto Tip=[&](double T)
    {
        return Top+V(7.21*T,1.52*std::sin(T*5.21+Id)*T,-.45-2.27*T+.61*std::sin(T*5.92));
    };
    for (int32 J=0; J<9; ++J)
    {
        const double U=J/9.,W=(J+1)/9.;
        const V A=Tip(U),B=Tip(W);
        const V C=B-Z*(3.74-3.54*W),D=A-Z*(3.74-3.54*U);
        for (int32 Face : {-1,1})
            K.Panel(Surface,A,B,C,D,J==1||J==6?Bone:Hue,V(0,Face,0));
    }
}

// Small way stations made from braced ribs, curved cloth and water tanks.
static void WindShelter(FKit& K,V Foot,int32 Side,int32 Id)
{
    const V Z(0,0,1),X(1,0,0),Y(0,Side,0);
    const FColor Brass=Paint(0xb16a35),Frame=Paint(0x394659),Canvas=Paint(0xe4c38f);
    const FColor Painted=Paint(Id%2?0xa73d25:0x1f6872),Lamp=Paint(0xffcb70,1,.73);
    const V Plinth=Foot+Z*1.14;
    K.Box(Plinth-Z*2.49,V(25.71,12.41,4.96),Brass,Concrete);
    K.Box(Plinth-Z*.211,V(26.47,12.83,.423),Frame);
    K.Solid(Plinth-Z*2.23,V(13.13,6.32,2.25));
    for (int32 D : {-1,1})
    {
        const V Post=Plinth+X*(11.41*D);
        K.Pipe(Post-Y*5.67,Post-Y*6.45+Z*7.61,.184,Frame,6);
        K.Pipe(Post+Y*4,Post+Y*3+Z*11.54,.236,Brass,6);
        K.SpanSolid(Post-Y*5.67,Post-Y*6.45+Z*7.61,.19);
        K.SpanSolid(Post+Y*4,Post+Y*3+Z*11.54,.25);
        const V Tank=Post+Y*3+X*(D*4.83);
        K.Drum(Tank,-5,6.7,3.24,2.61,Canvas,12);
        K.Orb(Tank+Z*6.76,V(2.61,2.61,1.38),Painted,Surface,10,5);
        K.Drum(Tank,4.89,5.75,2.884,2.78,Frame,12);
        K.Drum(Tank,5.05,5.26,2.908,2.891,Lamp,12);
        K.Solid(Tank+Z*1.43,V(3.21,3.21,6.47),true);
    }
    K.Box(Plinth+Y*2.5+Z*2.87,V(20.37,5.11,5.67),Frame);
    K.Solid(Plinth+Y*2.5+Z*2.87,V(10.21,2.59,2.89));
    for (int32 J=0; J<10; ++J)
    {
        const V Panel=Plinth+X*(J*1.95-8.76)-Y*.14;
        K.Box(Panel+Z*2.92,V(1.71,.32,3.77),Paint(0x236573),Glass);
        K.Box(Panel+Z*4.24-Y*.19,V(1.26,.084,.524),Lamp);
    }
    auto Cloth=[&](double U,double W)
    {
        return Plinth+X*(U*11.64)+Y*(3.17-W*9.72)+Z*(10.82-3.32*W-3.1*W*(1-W)-1.96*(1-U*U));
    };
    for (int32 I=0; I<12; ++I)
    {
        const double U=I/6.-1,W=(I+1)/6.-1;
        for (int32 J=0; J<5; ++J)
        {
            const V P=Cloth(U,J*.2),Q=Cloth(W,J*.2);
            const V T=Cloth(W,(J+1)*.2),S=Cloth(U,(J+1)*.2);
            for (int32 D : {-1,1})
                K.Panel(Surface,P,Q,T,S,I%3?Canvas:Painted,Z*D);
        }
        const V Base=Cloth(U,1);
        K.Pipe(Base,Cloth(W,1),.115,Brass,5);
        if (I%2==0) K.Orb(Base-Z*.37,V(.225,.225,.38),Lamp,Surface,6,3);
        K.SpanSolid(Base,Cloth(U,0),.78);
    }
}

static void SunPass(FKit& K)
{
    const V C=SunCentre();
    if (Owns(K,C.X,C.Y)) SunMill(K);
    if (std::abs(K.Origin.Y)>Span || K.Origin.X<0 || K.Origin.X>2*Span) return;
    const V Z(0,0,1);
    const FColor Iron=Paint(0x4b4441),Ceramic=Paint(0xebd2ac);
    const FColor Beacon=Paint(0xffb757,1,.78);
    for (int32 Side : {-1,1})
    {
        // A staggered low strip each side of the firm, darker ribbon of sand.
        // Flush inlays are deliberately rideable. Raised posts start beyond it.
        for (int32 I=0; I<60; ++I)
        {
            const double X=39.1+I*13.21, Y=Channel(X)+Side*13.9;
            if (!Owns(K,X,Y) || K.PhysicsOnly) continue;
            const V P(X,Y,Ground(Caldera,X,Y));
            K.Box(P-Z*.147,V(2.84,.93,.482),Iron,Concrete,-.197396);
            K.Box(P+Z*.095,V(2.57,.72,.097),I%4?Ceramic:Beacon,Surface,-.197396);
        }
        constexpr double Marks[]={52,86,127,185,235,336,385,441,509,563,659,764};
        int32 Index=0;
        for (double X:Marks)
        {
            ++Index;
            double Y=Channel(X)+Side*(Index%3?21.41:26.15);
            if (Side>0 && X<125) Y=X*.030556+23.55;
            if (ReturnGap(X,Y)<18 || !Owns(K,X,Y)) continue;
            const V P(X,Y,Ground(Caldera,X,Y));
            WindPost(K,P,Side,Index);
        }
        constexpr double Stops[]={87,128,169,361};
        for (int32 I=0; I<4; ++I)
        {
            const double X=Stops[I]+(Side>0?13:0);
            const double Y=Side<0?Channel(X)-48+I*2:X*.030556+41.61+I*2.49;
            if (Owns(K,X,Y)) WindShelter(K,V(X,Y,Ground(Caldera,X,Y)),Side,I);
        }
    }
}

// Fine dust lifting off the flats. One additive mesh, no per-frame particles
// or collision, with feathered horizontal and vertical attenuation.
static void Drift(FKit& K)
{
    FSection& S=K.Sections[Veil];
    FSeed Random{971u};
    const V N(-1,0,0),Right(0,1,0);
    for (int32 I=0; I<16; ++I)
    {
        const double X=Random.Range(64,451);
        const double Y=Channel(X)+Random.Range(-38,48);
        const double Width=Random.Range(17,44),H=Random.Range(1.64,6.23);
        const V P(X,Y,Ground(Caldera,X,Y));
        for (int32 Row=0; Row<=4; ++Row)
        {
            const double T=Row/4.;
            for (int32 J=0; J<=9; ++J)
            {
                const double U=J/4.5-1;
                const V D=P+V(0,U*Width+T*2.22,T*H-.467+std::sin(U*5.97+X)*.53);
                const double A=.037*Sq(1-U*U)*std::sin(T*Tau*.5);
                const int32 Vtx=S.Vertex(D,N,Right,U,T,Paint(0xffb778,1,A));
                if (J && Row) S.Pair(Vtx-11,Vtx-10,Vtx,Vtx-1);
            }
        }
    }
}

struct FTile
{
    int32 X, Y;
    UProceduralMeshComponent* Mesh;
    TArray<FSolid> Barriers;
};
using FMaterials=TArray<TObjectPtr<UMaterialInterface>>;

template<class T>
static T* Part(AApogeeWorld* World)
{
    T* Item=NewObject<T>(World);
    World->AddInstanceComponent(Item);
    Item->SetupAttachment(World->GetRootComponent());
    Item->SetMobility(EComponentMobility::Movable);
    return Item;
}

static UProceduralMeshComponent* Upload(AApogeeWorld* World, FKit& K, const FMaterials& Materials, bool Shadows=true)
{
    UProceduralMeshComponent* Mesh=Part<UProceduralMeshComponent>(World);
    Mesh->SetRelativeLocation(K.Origin*Unit);
    Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Mesh->SetGenerateOverlapEvents(false);
    Mesh->SetCanEverAffectNavigation(false);
    Mesh->SetCastShadow(Shadows);
    int32 Slot=0;
    for (int32 I=0; I<FinishCount; ++I)
    {
        const FSection& S=K.Sections[I];
        if (!S.I.Num() || !Materials[I]) continue;
        Mesh->CreateMeshSection(Slot,S.P,S.I,S.N,S.UV,S.Ink,S.T,false);
        Mesh->SetMaterial(Slot++,Materials[I].Get());
    }
    Mesh->RegisterComponent();
    return Mesh;
}

#include "Workshop.inl"

static void Generate(FKit& K, int32 Biome, int32 X, int32 Y)
{
    FSeed R{Hash(X,Y,2821u+uint32(Biome)*101u)};
    Terrain(K,Biome);
    if (Biome==Meridian) City(K,R);
    else if (Biome==Pelagos) Reef(K,R);
    else
    {
        Dunes(K,Biome,R);
        if (Biome==Caldera) SunPass(K);
    }
}
}

// Registered components are owned by the actor. The state indexes them for
// streaming and supports rebuilding the same actor without leaving old lights.
struct FApogeeWorldState
{
    int32 Biome=0;
    TArray<ApogeeLandscape::FTile> Cells;
    TArray<ApogeeLandscape::FSolid> Barriers;
    TArray<USceneComponent*> Fixed, Rotors, Traffic;
    USkyLightComponent* Sky=nullptr;
    USceneComponent* Transit=nullptr;
    USceneComponent* PitCrew[5]={};
    USceneComponent* SolarRace=nullptr;
    USceneComponent* Spindrift=nullptr;
    double TrainY=0;
    UProceduralMeshComponent* Vista=nullptr;
    UProceduralMeshComponent* Stars=nullptr;
    int32 VistaX=0,VistaY=0;

    // A listen server renders just one pilot. Other players can be kilometres
    // apart. Their obstacle queries generate the identical solids without ever
    // uploading a mesh, regardless of which camera the host is following.
    TArray<ApogeeLandscape::FTile> Remote;
    int32 NextRemote=0;

    const TArray<ApogeeLandscape::FSolid>& Obstacles(int32 X,int32 Y)
    {
        using namespace ApogeeLandscape;
        for (const FTile& T:Cells)
            if (T.X==X && T.Y==Y) return T.Barriers;
        for (const FTile& T:Remote)
            if (T.X==X && T.Y==Y) return T.Barriers;
        FKit K(V(X*Span,Y*Span,0),true);
        Generate(K,Biome,X,Y);
        FTile Tile{X,Y,nullptr,MoveTemp(K.Solids)};
        if (Remote.Num()<64)
        {
            const int32 Index=Remote.Add(MoveTemp(Tile));
            return Remote[Index].Barriers;
        }
        const int32 Slot=NextRemote;
        NextRemote=(NextRemote+1)%64;
        Remote[Slot]=MoveTemp(Tile);
        return Remote[Slot].Barriers;
    }

    void Clear()
    {
        if (IsValid(Vista)) Vista->DestroyComponent();
        for (auto& Tile:Cells)
            if (IsValid(Tile.Mesh)) Tile.Mesh->DestroyComponent();
        for (auto* Item:Fixed)
            if (IsValid(Item)) Item->DestroyComponent();
    }

    template<class T> T* Install(AApogeeWorld* World)
    {
        T* Item=ApogeeLandscape::Part<T>(World);
        Fixed.Add(Item);
        return Item;
    }

    void Illuminate(AApogeeWorld* World)
    {
        using namespace ApogeeLandscape;
        const bool CitySky=Biome==Meridian, Red=Biome==Mars, Wet=Biome==Pelagos;
        if (!Wet)
        {
            auto* Air=Install<USkyAtmosphereComponent>(World);
            Air->SetRelativeLocation(V(0,0,-5800));
            if (Red)
            {
                Air->SetRayleighScattering(FLinearColor(1.f,.42f,.265f));
                Air->SetRayleighScatteringScale(.009f);
                Air->SetMieScatteringScale(.0021f);
                Air->SetOtherAbsorptionScale(.0001f);
            }
            else
            {
                Air->SetRayleighScatteringScale(CitySky?.033f:.027f);
                Air->SetMieScatteringScale(CitySky?.0056f:.0063f);
            }
            Air->SetMieAnisotropy(.77f);
            Air->RegisterComponent();
        }

        auto* Sun=Install<UDirectionalLightComponent>(World);
        Sun->SetRelativeRotation(FRotator(Wet?-62:Red?-19:CitySky?-10:-10.7,CitySky?174:Biome==Caldera?-168:-161,0));
        Sun->SetIntensity(Wet?3.7f:Red?5.8f:CitySky?8.7f:8.83f);
        Sun->SetLightColor(Wet?FLinearColor(.29f,.92f,1):Red?FLinearColor(1,.77f,.58f):
            CitySky?FLinearColor(1,.656f,.415f):FLinearColor(1,.756f,.494f));
        Sun->SetAtmosphereSunLight(!Wet);
        Sun->SetLightSourceAngle(Red?.41f:Wet?4.1f:1.55f);
        Sun->SetCastShadows(true);
        Sun->SetDynamicShadowDistanceMovableLight(44000.f);
        Sun->RegisterComponent();

        auto* Fill=Install<UDirectionalLightComponent>(World);
        Fill->SetRelativeRotation(FRotator(-44,21,0));
        Fill->SetIntensity(Wet?.81f:Red?.49f:CitySky?1.27f:1.56f);
        Fill->SetLightColor(Wet?FLinearColor(.11f,.58f,1):Red?FLinearColor(.88f,.56f,.44f):FLinearColor(.46f,.65f,1));
        Fill->SetAtmosphereSunLight(false);
        Fill->SetCastShadows(false);
        Fill->RegisterComponent();

        auto* Mist=Install<UExponentialHeightFogComponent>(World);
        Mist->SetFogDensity(Wet?.046f:Red?.0045f:CitySky?.015f:.0101f);
        Mist->SetFogHeightFalloff(Wet?.052f:.125f);
        Mist->SetFogInscatteringColor(Wet?FLinearColor(.011f,.198f,.252f):Red?FLinearColor(.48f,.157f,.073f):
            CitySky?FLinearColor(.175f,.122f,.197f):FLinearColor(.49f,.331f,.255f));
        Mist->SetVolumetricFog(true);
        Mist->SetVolumetricFogDistance(Wet?47000.f:73000.f);
        Mist->SetVolumetricFogAlbedo(Wet?FColor(52,192,209):Red?FColor(214,129,83):FColor(230,220,210));
        Mist->SetVolumetricFogScatteringDistribution(Wet?.65f:.47f);
        Mist->RegisterComponent();

        Sky=Install<USkyLightComponent>(World);
        Sky->SetIntensity(Wet?1.18f:Red?1.25f:1.6f);
        Sky->SetLowerHemisphereColor(Wet?FLinearColor(.013f,.064f,.075f):Red?FLinearColor(.092f,.035f,.023f):
            CitySky?FLinearColor(.044f,.058f,.096f):FLinearColor(.114f,.081f,.059f));
        Sky->RegisterComponent();
    }

    void Station(AApogeeWorld* World,int32 Id,const ApogeeLandscape::FMaterials& Materials)
    {
        using namespace ApogeeLandscape;
        const V C=PortCentre(Biome,Id), Base=MastBase(Biome,Id);
        FKit K(C);
        Landing(K,Biome,Id);
        Fixed.Add(Upload(World,K,Materials));
        Barriers.Append(MoveTemp(K.Solids));

        const int32 Side=PortSide(Id);
        auto* Sign=Install<UTextRenderComponent>(World);
        Sign->SetText(FText::FromString(AApogeeWorld::PortName(Biome,Id)));
        Sign->SetHorizontalAlignment(EHTA_Center);
        Sign->SetVerticalAlignment(EVRTA_TextCenter);
        Sign->SetWorldSize(238.f);
        Sign->SetRelativeLocation(V(C.X,C.Y+Side*36.704,Base.Z+9.9)*Unit);
        Sign->SetRelativeRotation(FRotator(0,-Side*90,0));
        Sign->SetTextRenderColor(FColor(235,249,255));
        Sign->RegisterComponent();

        auto* Lamp=Install<UPointLightComponent>(World);
        Lamp->SetRelativeLocation(V(C.X,C.Y+Side*32,Base.Z+10.1)*Unit);
        Lamp->SetAttenuationRadius(2830.f);
        Lamp->SetIntensity(1650.f);
        Lamp->SetLightColor(FLinearColor(.49f,.87f,1));
        Lamp->SetCastShadows(false);
        Lamp->RegisterComponent();

        FKit Kinetic(V(0,0,0));
        Turbine(Kinetic,Biome);
        auto* Rotor=Upload(World,Kinetic,Materials);
        Rotor->SetRelativeLocation((Base+V(0,0,MastHeight(Biome)))*Unit);
        Fixed.Add(Rotor);
        Rotors.Add(Rotor);
    }
};

AApogeeWorld::AApogeeWorld()
{
    PrimaryActorTick.bCanEverTick=false;
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("WorldRoot")));
}

const TCHAR* AApogeeWorld::PortName(int32 Biome,int32 Index)
{
    static const TCHAR* const Names[][ApogeeLandscape::NumPorts]={
        { TEXT("Kite Market"),TEXT("Copper Pass"),TEXT("Glassworks"),TEXT("Saffron Well"),TEXT("Sundial") },
        { TEXT("Nova Quay"),TEXT("Prism Pier"),TEXT("Exchange"),TEXT("Skyline"),TEXT("Port Indigo") },
        { TEXT("Pearl Gate"),TEXT("Kelp Nursery"),TEXT("Deep Archive"),TEXT("Coral Post"),TEXT("Pelagic Lab") },
        { TEXT("Ares Field"),TEXT("Tharsis"),TEXT("Borealis"),TEXT("Aurora"),TEXT("Sol Station") }
    };
    return Names[Biome==ApogeeLandscape::Mars?3:std::clamp(Biome,0,2)][std::clamp(Index,0,ApogeeLandscape::NumPorts-1)];
}

void AApogeeWorld::Build(int32 Biome)
{
    using namespace ApogeeLandscape;
    if (WorldState) WorldState->Clear();
    WorldState.Reset();
    TerrainMaterials.Reset();
    if (Biome!=Caldera && Biome!=Meridian && Biome!=Pelagos && Biome!=Mars) return;
    WorldState=MakeShared<FApogeeWorldState>();
    auto& State=*WorldState;
    State.Biome=Biome;

    static const TCHAR* const Assets[FinishCount]={
        TEXT("M_Surface"),TEXT("M_Dune"),TEXT("M_Rock"),TEXT("M_Concrete"),
        TEXT("M_Water"),TEXT("M_Glass"),TEXT("M_Veil")
    };
    for (int32 I=0; I<FinishCount; ++I)
    {
        auto* Mat=ApogeeMaterials::Load(FName(Assets[I]));
        if (!Mat && I!=Veil)
        {
            if (I!=Surface) Mat=TerrainMaterials[Surface].Get();
            else
            {
                Mat=LoadObject<UMaterialInterface>(nullptr,TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
                if (!Mat) Mat=UMaterial::GetDefaultMaterial(MD_Surface);
            }
        }
        TerrainMaterials.Add(Mat);
    }
    State.Illuminate(this);
    if (Biome==Pelagos || Biome==Meridian)
    {
        // The ocean ceiling must not shadow the submerged world.
        FKit Sea(V(0,0,0));
        WaterPlane(Sea,Biome==Pelagos);
        State.Fixed.Add(Upload(this,Sea,TerrainMaterials,false));
    }
    if (Biome==Meridian)
    {
        FKit Train(V(0,0,0));
        LineTrain(Train);
        State.Transit=Upload(this,Train,TerrainMaterials);
        State.Fixed.Add(State.Transit);
    }
    if (Biome==Caldera)
    {
        using MakePart=void (*)(FKit&);
        const MakePart Parts[]={MakeSwitchFrame,MakeSwitchHead,MakeBrassFrame,MakeBrassHead,MakeMote};
        for(int I=0;I<5;I++){
            FKit Rig(V(0,0,0));Parts[I](Rig);
            auto* Component=Upload(this,Rig,TerrainMaterials);
            State.PitCrew[I]=Component;
            State.Fixed.Add(Component);
            Component->SetRelativeScale3D(V(I<2?1.31:I<4?1.19:.90));
            if(I<4){
                const double X=I<2?4.7:7.45,Y=I<2?-13.68:1.55;
                Component->SetRelativeLocationAndRotation(V(X,Y,Ground(Caldera,X,Y))*Unit,FRotator(0,I<2?-53:37,0));
            }
        }
        FKit Race(V(0,0,0));
        SunRace(Race);
        State.SolarRace=Upload(this,Race,TerrainMaterials);
        State.SolarRace->SetRelativeLocation(SunCentre()*Unit);
        State.Fixed.Add(State.SolarRace);
        FKit Airborne(V(0,0,0));
        Drift(Airborne);
        State.Spindrift=Upload(this,Airborne,TerrainMaterials,false);
        State.Fixed.Add(State.Spindrift);
    }
    if (Biome==Mars)
    {
        FKit Firmament(V(0,0,0));
        MarsSky(Firmament);
        State.Stars=Upload(this,Firmament,TerrainMaterials,false);
        State.Fixed.Add(State.Stars);
    }
    for (int32 I=0; I<NumPorts; ++I) State.Station(this,I,TerrainMaterials);
    const int32 Count=Biome==Meridian?11:Biome==Pelagos?9:Biome==Caldera?6:3;
    for (int32 I=0; I<Count; ++I)
    {
        FKit K(V(0,0,0));
        if (Biome==Pelagos) Shoal(K,I);
        else if (Biome==Meridian) MeridianLiner(K,I);
        else Shuttle(K,Biome,I);
        auto* Item=Upload(this,K,TerrainMaterials,false);
        State.Fixed.Add(Item);
        State.Traffic.Add(Item);
    }
    Stream(Port(0),0);
    State.Sky->RecaptureSky();
}

FVector AApogeeWorld::Port(int32 Index) const
{
    if (!WorldState) return GetActorLocation();
    return GetActorLocation()+ApogeeLandscape::PortCentre(WorldState->Biome,Index)*ApogeeLandscape::Unit;
}

float AApogeeWorld::GroundAt(FVector Location) const
{
    using namespace ApogeeLandscape;
    if (!WorldState) return float(GetActorLocation().Z);
    const V P=(Location-GetActorLocation())/Unit;
    return float(GetActorLocation().Z+Ground(WorldState->Biome,P.X,P.Y)*Unit);
}

bool AApogeeWorld::Obstructed(FVector Location,float Radius) const
{
    using namespace ApogeeLandscape;
    if (!WorldState) return false;
    const V P=(Location-GetActorLocation())/Unit;
    const double R=std::max(0.f,Radius)/Unit;
    if (WorldState->Biome==Pelagos && P.Z+R>=WaterRoof) return true;
    if (WorldState->Transit && std::abs(P.X-118)<R+1.7){
        const FSolid Car{V(118,WorldState->TrainY,25.25),V(1.7,17.4,1.66),0};
        if(Car.Touches(P,R))return true;
    }
    for (const FSolid& Obstacle:WorldState->Barriers)
        if (Obstacle.Touches(P,R)) return true;
    // A cantilever or bridge may extend across the source cell boundary.
    const double Reach=200+R;
    auto Cell=[](double Coordinate){return int32(std::floor(Coordinate/Span+.5));};
    for (int32 X=Cell(P.X-Reach); X<=Cell(P.X+Reach); ++X)
        for (int32 Y=Cell(P.Y-Reach); Y<=Cell(P.Y+Reach); ++Y)
            for (const FSolid& Obstacle:WorldState->Obstacles(X,Y))
                if (Obstacle.Touches(P,R)) return true;
    return false;
}

void AApogeeWorld::NightLighting(bool Enabled)
{
    TArray<UDirectionalLightComponent*> Sources;
    GetComponents(Sources);
    for(auto* Source:Sources){
        const bool Key=Source->GetRelativeRotation().Yaw>100;
        if(Key){
            Source->SetRelativeRotation(FRotator(Enabled?-21:-10,174,0));
            Source->SetAtmosphereSunLight(!Enabled);
            Source->SetIntensity(Enabled?1.54f:8.7f);
            Source->SetLightColor(Enabled?FLinearColor(.29f,.59f,1):FLinearColor(1,.656f,.415f));
        }else{Source->SetIntensity(Enabled?.51f:1.27f);}
    }
    if(auto* Mist=FindComponentByClass<UExponentialHeightFogComponent>()){
        Mist->SetFogDensity(Enabled?.022f:.015f);
        Mist->SetFogInscatteringColor(Enabled?FLinearColor(.014f,.073f,.143f):FLinearColor(.175f,.122f,.197f));
        Mist->SetVolumetricFogAlbedo(Enabled?FColor(66,149,204):FColor(230,220,210));
    }
    if(auto* Bounce=FindComponentByClass<USkyLightComponent>()){
        Bounce->SetIntensity(Enabled?.41f:1.6f);
        Bounce->RecaptureSky();
    }
}

void AApogeeWorld::Stream(FVector Location,float Seconds,float Heading)
{
    using namespace ApogeeLandscape;
    if (!WorldState) return;
    auto& State=*WorldState;
    const V P=(Location-GetActorLocation())/Unit;
    const int32 X=int32(std::floor(P.X/Span+.5)),Y=int32(std::floor(P.Y/Span+.5));
    if (State.Transit)
    {
        State.TrainY=Channel(118)+88.*std::sin((Seconds-3.)*.244);
        State.Transit->SetRelativeLocation(V(118,State.TrainY,25.25)*Unit);
    }
    if (State.SolarRace)
    {
        State.PitCrew[1]->SetRelativeRotation(FRotator(0,-53+31*std::sin(Seconds*1.52),0));
        State.PitCrew[3]->SetRelativeRotation(FRotator(0,37+47*std::sin(Seconds*.92),0));
        const V Scout=P+FRotator(0,Heading,0).RotateVector(V(2.84,4.27+.24*std::cos(Seconds*1.19),1.27+.166*std::sin(Seconds*2.39)));
        State.PitCrew[4]->SetRelativeLocationAndRotation(Scout*Unit,
            FRotator(5*std::cos(Seconds*2.6),Heading+19+16*std::sin(Seconds*.783),8*std::cos(Seconds*1.71)));
        State.SolarRace->SetRelativeRotation(FRotator(0,0,Seconds*5.31));
        const V Wind(0,7.36*std::sin(Seconds*.337),.58*std::sin(Seconds*.611));
        State.Spindrift->SetRelativeLocation(Wind*Unit);
    }
    if (State.Stars) State.Stars->SetRelativeLocation(P*Unit);
    if (!State.Vista || X!=State.VistaX || Y!=State.VistaY)
    {
        FKit Background(V(X*Span,Y*Span,0));
        if (State.Biome==Meridian) Skyline(Background,X,Y);
        else Highlands(Background,State.Biome);
        if (State.Vista) State.Vista->DestroyComponent();
        State.Vista=Upload(this,Background,TerrainMaterials,false);
        State.VistaX=X;
        State.VistaY=Y;
    }
    for (int32 I=State.Cells.Num()-1; I>=0; --I)
    {
        auto& Cell=State.Cells[I];
        if (std::abs(Cell.X-X)>2 || std::abs(Cell.Y-Y)>2)
        {
            Cell.Mesh->DestroyComponent();
            State.Cells.RemoveAtSwap(I);
        }
    }

    // The local neighbourhood is synchronous even after a jump. Stream the
    // horizon at one new cell per frame, prioritising the closest missing tile.
    int32 Limit=1;
    for (int32 Ring=0; Ring<=2; ++Ring)
    {
        for (int32 DX=-Ring; DX<=Ring; ++DX)
        {
            for (int32 DY=-Ring; DY<=Ring; ++DY)
            {
                if (std::max(std::abs(DX),std::abs(DY))!=Ring || (Ring==2 && Limit==0)) continue;
                const int32 A=X+DX,B=Y+DY;
                if (State.Cells.ContainsByPredicate([A,B](const FTile& T){return T.X==A && T.Y==B;})) continue;
                FKit K(V(A*Span,B*Span,0));
                Generate(K,State.Biome,A,B);
                State.Cells.Add(FTile{A,B,Upload(this,K,TerrainMaterials),MoveTemp(K.Solids)});
                if (Ring==2) --Limit;
            }
        }
    }
    for (int32 I=0; I<State.Rotors.Num(); ++I)
        State.Rotors[I]->SetRelativeRotation(FRotator(0,Seconds*29.0+I*62,0));
    const bool Wet=State.Biome==Pelagos;
    for (int32 I=0; I<State.Traffic.Num(); ++I)
    {
        const double D=I%2?1:-1;
        // Each stream has a distinct cruising level. Distribute craft by a
        // golden-ratio offset so the two directions never form a single clump.
        const int32 LaneId=(I/2)%3;
        const double Speed=Wet?3.1+LaneId*.69:31+LaneId*10.2;
        const double Run=(Wet?102:State.Biome==Meridian?166:218)+I*1045.7135+D*Seconds*Speed;
        const double U=Run-std::floor((Run-P.X+846)/1692)*1692;
        const double Sway=std::sin(Seconds*.31+I*2.13);
        double Lane=Channel(U)+D*(Wet?17+LaneId*7:21+LaneId*6)+Sway*(Wet?7:3);
        double Z=(Wet?17:31)+LaneId*(Wet?11:12)+Sway*(Wet?4:2);
        if (State.Biome==Meridian)
        {
            // Above the moving tram and below the second viaduct. The
            // middle of the approach stays clear even at maximum bank.
            Lane=Channel(U)+D*(18.1+LaneId*3.14)+Sway*1.62;
            Z=36.4+LaneId*7.83+Sway*1.21;
        }
        if (State.Biome==Caldera)
        {
            // Fly through the collector aperture with room for both lanes.
            const double Approach=1-Ramp(31,202,std::abs(U-SunCentre().X));
            Lane=Mix(Lane,SunCentre().Y+D*14+Sway*2,Approach);
            Z=Mix(Z,23+LaneId*8+Sway*2,Approach);
        }
        const double Yaw=std::atan2(Channel(U+10)-Channel(U-10),20.0)*360/Tau+(D>0?0:180);
        State.Traffic[I]->SetRelativeLocationAndRotation(V(U,Lane,Z)*Unit,FRotator(Sway*1.7,Yaw,Sway*4));
    }
}
