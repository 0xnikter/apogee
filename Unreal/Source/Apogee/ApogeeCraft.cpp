#include "ApogeeCraft.h"

#include <initializer_list>

#include "ApogeeMaterials.h"
#include "Components/PointLightComponent.h"
#include "Components/SceneComponent.h"
#include "Engine/Texture.h"
#include "Engine/Texture2D.h"
#include "TextureResource.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/Compression.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "UObject/ConstructorHelpers.h"

namespace ApogeeCraftData
{
using V = FVector;
using C = FLinearColor;
using UV = FVector2D;

constexpr int32 Bike = 0, Ocean = 2, Launch = 4, Station = 5;
constexpr uint32 PaintFlag = 1u, MaskFlag = 2u, DisplayFlag = 4u, TextureBase = 1000u;
constexpr double Circle = 6.283185307179586;

// The APC2 file is a directory followed by individually deflated parts.
// Only requested hulls, rig pieces and textures are decoded. Data is
// little-endian on all target platforms. No serialized UObject dependencies.
struct FReader
{
    const TArray<uint8>& Data;
    int32 Cursor = 0;
    bool bValid = true;

    explicit FReader(const TArray<uint8>& In) : Data(In) {}

    bool Has(int32 Bytes) const
    {
        return bValid && Bytes >= 0 && Bytes <= Data.Num() - Cursor;
    }

    template<typename T>
    T Read()
    {
        T Value{};
        if (!Has(sizeof(T)))
        {
            bValid = false;
            return Value;
        }
        FMemory::Memcpy(&Value, Data.GetData() + Cursor, sizeof(T));
        Cursor += sizeof(T);
        return Value;
    }

    V Vector()
    {
        const float X = Read<float>();
        const float Y = Read<float>();
        const float Z = Read<float>();
        return V(X, Y, Z);
    }
};

struct FChunk
{
    int32 Offset;
    int32 Packed;
    int32 Raw;
};

struct FDiskVertex
{
    float XYZ[3];
    int16 Normal[4];
    float Coord[2];
    uint8 Tint[4];
};
static_assert(sizeof(FDiskVertex) == 32, "APC2 vertex stride changed");

struct FCraftMesh
{
    TArray<V> Position;
    TArray<V> Normal;
    TArray<UV> Coord;
    TArray<C> Color;
    TArray<FProcMeshTangent> Tangent;
    TArray<int32> Index;

    int32 Push(const V& P, const V& N, const C& Tint, const UV& St = UV::ZeroVector)
    {
        const int32 At = Position.Add(P);
        Normal.Add(N);
        Coord.Add(St);
        Color.Add(Tint);
        const V Ref = FMath::Abs(N.Z) > 0.94 ? V::RightVector : V::UpVector;
        Tangent.Emplace(V::CrossProduct(Ref, N).GetSafeNormal(), false);
        return At;
    }

    void Triangle(int32 A, int32 B, int32 D, const V& Out)
    {
        const V Axis = V::CrossProduct(Position[B] - Position[A], Position[D] - Position[A]);
        Index.Add(A);
        if (V::DotProduct(Axis, Out) > 0.0) { Index.Add(D); Index.Add(B); }
        else { Index.Add(B); Index.Add(D); }
    }

    void Upload(UProceduralMeshComponent* Target, int32 Section) const
    {
        Target->CreateMeshSection_LinearColor(Section, Position, Index, Normal, Coord,
                                             Color, Tangent, false, false);
    }
};

struct FPartSection : FCraftMesh
{
    uint32 Flags = 0;
    uint32 Texture = 0;
    float Metallic = 0.0f;
    float Roughness = 0.5f;
    float Emission = 0.0f;
};

struct FNozzle
{
    V Center;
    float Radius;
};

struct FCraftModel
{
    TArray<FPartSection> Sections;
    TArray<FNozzle> Jets;
    V Center = V::ZeroVector;
    V Right = V::ZeroVector;
    V Up = V::ZeroVector;

    bool Decode(const TArray<uint8>& Bytes)
    {
        FReader R(Bytes);
        const int32 Count = R.Read<int32>();
        const int32 JetCount = R.Read<int32>();
        const int32 Gauge = R.Read<int32>();
        if (Count < 1 || Count > 64 || JetCount < 0 || JetCount > 32 ||
            (Gauge != 0 && Gauge != 9)) return false;
        for (int32 J = 0; J < JetCount; ++J)
        {
            const V P = R.Vector();
            const float Radius = R.Read<float>();
            if (P.ContainsNaN() || !FMath::IsFinite(Radius) || Radius < 0.1f || Radius > 300.0f) return false;
            Jets.Add(FNozzle{P, Radius});
        }
        if (Gauge != 0)
        {
            Center = R.Vector();
            Right = R.Vector();
            Up = R.Vector();
            if (Center.ContainsNaN() || Right.ContainsNaN() || Up.ContainsNaN()) return false;
        }
        Sections.Reserve(Count);
        for (int32 I = 0; I < Count; ++I)
        {
            FPartSection& S = Sections.AddDefaulted_GetRef();
            S.Flags = R.Read<uint32>();
            S.Texture = R.Read<uint32>();
            const int32 N = R.Read<int32>();
            const int32 K = R.Read<int32>();
            S.Metallic = R.Read<float>();
            S.Roughness = R.Read<float>();
            S.Emission = R.Read<float>();
            if (N < 3 || N > 250000 || K < 3 || K > 900000 || K % 3 != 0 ||
                !R.Has(N * 32 + K * 4) || !FMath::IsFinite(S.Metallic) ||
                !FMath::IsFinite(S.Roughness) || !FMath::IsFinite(S.Emission)) return false;
            S.Position.Reserve(N);
            S.Normal.Reserve(N);
            S.Coord.Reserve(N);
            S.Tangent.Reserve(N);
            S.Color.Reserve(N);
            for (int32 J = 0; J < N; ++J)
            {
                const FDiskVertex D = R.Read<FDiskVertex>();
                const V P(D.XYZ[0], D.XYZ[1], D.XYZ[2]);
                const V RawNormal(D.Normal[0], D.Normal[1], D.Normal[2]);
                if (P.ContainsNaN() || !FMath::IsFinite(D.Coord[0]) || !FMath::IsFinite(D.Coord[1])) return false;
                const V Unit = RawNormal.IsNearlyZero() ? V::UpVector : RawNormal.GetSafeNormal();
                const C Tint(D.Tint[0] / 255.f, D.Tint[1] / 255.f, D.Tint[2] / 255.f, D.Tint[3] / 255.f);
                S.Push(P, Unit, Tint, UV(D.Coord[0], D.Coord[1]));
            }
            S.Index.SetNumUninitialized(K);
            for (int32& At : S.Index)
            {
                At = R.Read<int32>();
                if (At < 0 || At >= N) return false;
            }
        }
        return R.bValid && R.Cursor == Bytes.Num();
    }
};

class FLibrary
{
    TArray<uint8> Data;
    TMap<uint32, FChunk> Table;
    TMap<uint32, TSharedPtr<FCraftModel>> Geometry;
    TMap<uint32, TWeakObjectPtr<UTexture2D>> Textures;

    bool Inflate(uint32 Key, TArray<uint8>& Result) const
    {
        const FChunk* Chunk = Table.Find(Key);
        if (!Chunk) return false;
        Result.SetNumUninitialized(Chunk->Raw);
        return FCompression::UncompressMemory(NAME_Zlib, Result.GetData(), Chunk->Raw,
                                             Data.GetData() + Chunk->Offset, Chunk->Packed);
    }

public:
    FLibrary()
    {
        const FString Path = FPaths::Combine(FPaths::ProjectContentDir(), TEXT("Craft/Apogee.apcraft"));
        if (!FFileHelper::LoadFileToArray(Data, *Path))
        {
            UE_LOG(LogTemp, Error, TEXT("Apogee craft data missing: %s. Verify Craft UFS staging."), *Path);
            return;
        }
        FReader R(Data);
        const uint32 Magic = R.Read<uint32>();
        const uint32 Version = R.Read<uint32>();
        const int32 Count = R.Read<int32>();
        if (Magic != 0x32435041u || Version != 2u || Count <= 0 || Count > 256 || !R.Has(Count * 16))
        {
            UE_LOG(LogTemp, Error, TEXT("Invalid Apogee craft directory in %s"), *Path);
            return;
        }
        for (int32 I = 0; I < Count; ++I)
        {
            const uint32 Key = R.Read<uint32>();
            const int32 Offset = R.Read<int32>();
            const int32 Packed = R.Read<int32>();
            const int32 Raw = R.Read<int32>();
            if (Offset < 12 + Count * 16 || Packed <= 0 || Packed > Data.Num() - Offset ||
                Raw <= 0 || Raw > 32 * 1024 * 1024 || Table.Contains(Key))
            {
                Table.Reset();
                UE_LOG(LogTemp, Error, TEXT("Invalid craft chunk %u"), Key);
                return;
            }
            Table.Add(Key, FChunk{Offset, Packed, Raw});
        }
    }

    const FCraftModel* Model(uint32 Key)
    {
        if (const auto* Cached = Geometry.Find(Key)) return Cached->Get();
        TArray<uint8> Raw;
        TSharedPtr<FCraftModel> Mesh = MakeShared<FCraftModel>();
        if (!Inflate(Key, Raw) || !Mesh->Decode(Raw))
        {
            UE_LOG(LogTemp, Error, TEXT("Failed to load Apogee craft part %u"), Key);
            return nullptr;
        }
        Geometry.Add(Key, Mesh);
        return Mesh.Get();
    }

    UTexture2D* Texture(uint32 Key)
    {
        if (Key < TextureBase) return nullptr;
        if (const auto* Cached = Textures.Find(Key))
        {
            if (UTexture2D* Existing = Cached->Get()) return Existing;
        }
        TArray<uint8> Raw;
        if (!Inflate(Key, Raw)) return nullptr;
        FReader R(Raw);
        const int32 Width = R.Read<int32>();
        const int32 Height = R.Read<int32>();
        const int32 Levels = R.Read<int32>();
        if (Width < 1 || Height < 1 || Width > 2048 || Height > 2048 ||
            Levels < 1 || Levels > 12 || !FMath::IsPowerOfTwo(Width) || !FMath::IsPowerOfTwo(Height)) return nullptr;
        int32 Size = 0;
        for (int32 I = 0; I < Levels; ++I)
            Size += 4 * FMath::Max(1, Width >> I) * FMath::Max(1, Height >> I);
        if (!R.Has(Size) || R.Cursor + Size != Raw.Num()) return nullptr;

        UTexture2D* Image = UTexture2D::CreateTransient(Width, Height, PF_B8G8R8A8);
        if (!Image || !Image->GetPlatformData()) return nullptr;
        auto& Mips = Image->GetPlatformData()->Mips;
        for (int32 I = 0; I < Levels; ++I)
        {
            if (I >= Mips.Num()) Mips.Add(new FTexture2DMipMap());
            FTexture2DMipMap& Mip = Mips[I];
            Mip.SizeX = static_cast<uint16>(FMath::Max(1, Width >> I));
            Mip.SizeY = static_cast<uint16>(FMath::Max(1, Height >> I));
            Mip.SizeZ = 1;
            const int32 ByteCount = Mip.SizeX * Mip.SizeY * 4;
            Mip.BulkData.Lock(LOCK_READ_WRITE);
            void* Pixels = Mip.BulkData.Realloc(ByteCount);
            FMemory::Memcpy(Pixels, Raw.GetData() + R.Cursor, ByteCount);
            Mip.BulkData.Unlock();
            R.Cursor += ByteCount;
        }
        Image->SRGB = true;
        Image->NeverStream = true;
        Image->Filter = TF_Trilinear;
        Image->UpdateResource();
        Textures.Add(Key, TWeakObjectPtr<UTexture2D>(Image));
        return Image;
    }
};

static FLibrary& Library()
{
    check(IsInGameThread());
    static FLibrary Instance;
    return Instance;
}

static UMaterialInstanceDynamic* Finish(UObject* Owner, UMaterialInterface* Base, const C& Tint,
                                        float Metal, float Rough, float Emission, uint32 Texture = 0)
{
    if (!Base) return nullptr;
    UMaterialInstanceDynamic* M = UMaterialInstanceDynamic::Create(Base, Owner);
    if (!M) return nullptr;
    M->SetVectorParameterValue(TEXT("Tint"), Tint);
    M->SetScalarParameterValue(TEXT("Metallic"), Metal);
    M->SetScalarParameterValue(TEXT("Roughness"), Rough);
    M->SetScalarParameterValue(TEXT("Emission"), Emission);
    if (UTexture2D* Image = Library().Texture(Texture)) M->SetTextureParameterValue(TEXT("Albedo"), Image);
    return M;
}

// Projects created without the authored materials can still inspect the
// complete geometry. BasicShapeMaterial has no vertex-color input, so cluster
// each section into a small palette to keep the sill, lights and armor legible.
static void FallbackSection(UProceduralMeshComponent* Target, int32& Next, const FPartSection& Section,
                            const C& Tint, UMaterialInterface* Base)
{
    if ((Section.Flags & MaskFlag) != 0u) return;
    struct FPalette
    {
        FCraftMesh Mesh;
        C Sum = C(0,0,0,0);
        TMap<int32, int32> Remap;
    };
    TMap<int32,FPalette> Palette;
    for (int32 I = 0; I < Section.Index.Num(); I += 3)
    {
        const C Color = Section.Color[Section.Index[I]] * Tint;
        int32 Band = Color.R + Color.G + Color.B > 1.65f ? 3 :
                     Color.R + Color.G + Color.B > 0.36f ? 2 :
                     Color.R + Color.G + Color.B > 0.065f ? 1 : 0;
        if (Color.B > 1.85f * Color.R) Band += 4;
        else if (Color.R > 1.84f * Color.B) Band += 8;
        FPalette& Bucket = Palette.FindOrAdd(Band);
        for (int32 J = 0; J < 3; ++J)
        {
            const int32 Old = Section.Index[I+J];
            int32* Found = Bucket.Remap.Find(Old);
            if (!Found)
            {
                const int32 NewIndex = Bucket.Mesh.Push(Section.Position[Old], Section.Normal[Old],
                                                       Section.Color[Old], Section.Coord[Old]);
                Bucket.Remap.Add(Old, NewIndex);
                Bucket.Mesh.Index.Add(NewIndex);
                Bucket.Sum += Section.Color[Old] * Tint;
            }
            else Bucket.Mesh.Index.Add(*Found);
        }
    }
    for (auto& Pair : Palette)
    {
        FPalette& Bucket = Pair.Value;
        Bucket.Mesh.Upload(Target, Next);
        if (Base)
        {
            auto* M = UMaterialInstanceDynamic::Create(Base, Target);
            M->SetVectorParameterValue(TEXT("Color"), Bucket.Sum * (1.f / Bucket.Mesh.Position.Num()));
            Target->SetMaterial(Next, M);
        }
        ++Next;
    }
}
} // namespace ApogeeCraftData

namespace ApogeeCraftData
{
// Local +X is the nozzle axis, with the plume extending towards -X. Each
// coaxial bank can change length without moving its sockets on the hull.
static void Jet(FCraftMesh& Mesh, const V& Origin, float Radius, int32 Biome)
{
    // Keep the annular vanes readable from directly astern, even at boost.
    if (Biome == Bike) Radius *= .837f;
    const bool bHot = Biome == Launch;
    const bool bWater = Biome == Ocean;
    const V Back(-1,0,0);
    const C White(0.94f,1.f,1.f);
    const C Rim = bHot ? C(1.f,.31f,.042f) : bWater ? C(.019f,.74f,.85f) : C(.031f,.42f,1.f);
    const C Flame = bHot ? C(1.f,.113f,.018f) : bWater ? C(.011f,.34f,.45f) : C(.037f,.207f,1.f);
    const float Length = bHot ? 29.f : bWater ? 3.2f : 5.2f;
    constexpr int32 Sides = 20;
    auto Radial = [](int32 I)
    {
        const double Angle = Circle * I / Sides;
        return V(0,FMath::Cos(Angle),FMath::Sin(Angle));
    };
    const int32 Center = Mesh.Push(Origin, Back, White * (bWater ? .05f : 1.f));
    for (int32 J = 0; J < Sides; ++J)
        Mesh.Push(Origin + Radial(J) * (Radius * .876), Back, Rim * (bWater ? .3f : .69f));
    for (int32 J = 0; J < Sides; ++J)
        Mesh.Triangle(Center, Center + J + 1, Center + (J+1)%Sides + 1, Back);

    const float Along[] = {0.f, .064f, .14f, .26f, .4f, .57f, .77f, 1.f};
    const float Width[] = {.978f, .859f, .709f, .784f, .459f, .507f, .241f, .013f};
    const float Burn[] = {.83f, .63f, .39f, .27f, .195f, .096f, .042f, 0.f};
    for (int32 Pass = 0; Pass < (bWater ? 1 : 2); ++Pass)
    {
        const int32 Base = Mesh.Position.Num();
        for (int32 Row = 0; Row < 8; ++Row)
        {
            const float Fraction = Along[Row];
            const float Reach = Radius * Length * Fraction * (Pass == 0 ? 1.f : .53f);
            const float R = Radius * (bWater ? .81f + .62f*Fraction :
                                      Width[Row] * (Pass == 0 ? 1.f : .52f));
            const C Shade = Pass == 0 ? Rim * (1.f - Fraction) + Flame * Fraction :
                                        White * (1.f - Fraction) + Rim * Fraction;
            for (int32 J = 0; J < Sides; ++J)
            {
                const V Out = Radial(J);
                const float Pulse = (J + Row) % 3 == 0 ? .788f : 1.f;
                const C Light = Shade * (Burn[Row] * Pulse * (bWater ? .254f : 1.f));
                Mesh.Push(Origin + Back*Reach + Out*R, Out, Light);
            }
            if (Row == 0) continue;
            for (int32 J = 0; J < Sides; ++J)
            {
                const V Out = Radial(J);
                const int32 A = Base + Sides * (Row - 1) + J;
                const int32 B = Base + Sides * (Row - 1) + (J + 1) % Sides;
                Mesh.Triangle(A,B,A+Sides,Out);
                Mesh.Triangle(A+Sides,B,B+Sides,Out);
            }
        }
    }
}

static UMaterialInstanceDynamic* LitSurface(UObject* Owner, UMaterialInterface* Material,
                                            UMaterialInterface* Backup, C Color, float Energy)
{
    if (Material) return Finish(Owner, Material, Color, .1f, .35f, Energy);
    if (!Backup) return nullptr;
    auto* M = UMaterialInstanceDynamic::Create(Backup, Owner);
    if (M) M->SetVectorParameterValue(TEXT("Color"), Color);
    return M;
}

// Centimetres, relative to the running gear. Separate material batches for
// woven cloth, hard surfaces, visor and lamps. No per-frame vertex updates.
struct FCalderaKit
{
    enum ELayer { Weave, Alloy, Lens, Lamp, Layers };
    struct FCourse { V P; double Width, Depth; };
    FPartSection Layer[Layers];
    V Origin;
    explicit FCalderaKit(V P=V::ZeroVector) : Origin(P) {}
    static C Ink(uint32 RGB)
    {
        return C::FromSRGBColor(FColor(uint8(RGB>>16),uint8(RGB>>8),uint8(RGB)));
    }
    void Apply(UProceduralMeshComponent* Part, UMaterialInterface* Material, UMaterialInterface* Backup)
    {
        constexpr float Metals[]={.04f,.59f,.86f,.13f}, Rough[]={.76f,.315f,.112f,.31f};
        int32 Index=Part->GetNumSections();
        for(int32 I=0;I<Layers;++I)
        {
            FPartSection& Section=Layer[I];
            if(Section.Position.IsEmpty()) continue;
            if(!Material) { FallbackSection(Part,Index,Section,C::White,Backup); continue; }
            Section.Upload(Part,Index);
            Part->SetMaterial(Index++,Finish(Part,Material,C::White,Metals[I],Rough[I],
                I==Lamp?2.75f:I==Lens?.17f:0.f));
        }
    }

    // Successive cross-sections may differ in both aspect and centre.
    // Differentiate the rails so the lighting follows the tailored surface.
    void Loft(int32 L, C Dye, V BasisX, V BasisY, std::initializer_list<FCourse> Forms, int32 Sides=14)
    {
        FPartSection& M=Layer[L];
        const auto* Rows=Forms.begin();
        const int32 Count=int32(Forms.size()), Start=M.Position.Num();
        for(int32 J=0; J<Count; ++J)
        {
            for(int32 I=0;I<Sides;++I)
            {
                const double T=Circle*I/Sides;
                const double A=FMath::Cos(T), B=FMath::Sin(T);
                auto At=[&](int32 K) {return Rows[K].P+BasisX*(A*Rows[K].Width)+BasisY*(B*Rows[K].Depth);};
                const V P=At(J);
                const V Sweep=At(FMath::Min(Count-1,J+1))-At(FMath::Max(0,J-1));
                const V Around=BasisY*(A*Rows[J].Depth)-BasisX*(B*Rows[J].Width);
                V N=V::CrossProduct(Around,Sweep).GetSafeNormal();
                if(V::DotProduct(N,P-Rows[J].P)<0) N=-N;
                const float Patina=L==Alloy||L==Weave?.855f+.145f*float((I*31+J*107+Start)%19)/18.f:1.f;
                M.Push(P-Origin,N,Dye*Patina,UV(double(I)/Sides,double(J)/(Count-1)));
            }
            if(J==0) continue;
            for(int32 I=0; I<Sides; ++I)
            {
                const int32 A=Start+(J-1)*Sides+I, B=Start+(J-1)*Sides+(I+1)%Sides;
                const V N=M.Normal[A]+M.Normal[A+Sides]+M.Normal[B]+M.Normal[B+Sides];
                M.Triangle(A,B,A+Sides,N);
                M.Triangle(B,B+Sides,A+Sides,N);
            }
        }
        const V Top=(Rows[Count-1].P-Rows[0].P).GetSafeNormal();
        for(int32 End : {0,Count-1})
        {
            const V Out=End==0?-Top:Top;
            const int32 Hub=M.Push(Rows[End].P-Origin,Out,Dye);
            const int32 Row=Start+End*Sides;
            for(int32 J=0; J<Sides; ++J)
                M.Triangle(Hub,Row+J,Row+(J+1)%Sides,Out);
        }
    }
    void Rod(int32 L, C Dye, V A, V B, double R, double R2=-1, int32 Sides=9)
    {
        const V D=(B-A).GetSafeNormal();
        const V BasisX=V::CrossProduct(D,FMath::Abs(D.Z)>.95?V::RightVector:V::UpVector).GetSafeNormal();
        if(R2<0) R2=R;
        Loft(L,Dye,BasisX,V::CrossProduct(D,BasisX),{{A,R,R},{B,R2,R2}},Sides);
    }
    void Oval(int32 L,C Dye,V P,V R,int32 Sides=14)
    {
        const V BasisZ(0,0,R.Z);
        Loft(L,Dye,V::ForwardVector,V::RightVector,{
            {P-BasisZ,R.X*.13,R.Y*.13},{P-BasisZ*.82,R.X*.58,R.Y*.58},
            {P-BasisZ*.49,R.X*.872,R.Y*.872},{P,R.X,R.Y},
            {P+BasisZ*.49,R.X*.872,R.Y*.872},{P+BasisZ*.82,R.X*.58,R.Y*.58},
            {P+BasisZ,R.X*.13,R.Y*.13}},Sides);
    }
    void Seam(int32 L,C Dye,double R,std::initializer_list<V> Path)
    {
        for(auto It=Path.begin()+1; It!=Path.end(); ++It)
            Rod(L,Dye,*(It-1),*It,R,R,7);
    }

    const V X=V::ForwardVector, Y=V::RightVector, Z=V::UpVector;
    const C Hide=Ink(0x342c28), Coal=Ink(0x171e29), Gunmetal=Ink(0x485561), Sand=Ink(0xc6a06b);
    const C Pearl=Ink(0xe4ddca), Rust=Ink(0xc14d24), Copper=Ink(0xaa643a), Rim=Ink(0x96a7ad);
    const C Ice=Ink(0x5ef7ff), Amber=Ink(0xff8238), Cloth=Ink(0x616456);

    void Helmet()
    {
        const V P(30,0,110);
        Loft(Alloy,Pearl,X,Y,{
          {P-Z*15.3+X*3,11.8,11.3},{P-Z*13.8+X*2,16.3,14.4},
          {P-Z*5.2,18.3,15.8},{P+Z*5.23-X,18.9,16.1},
          {P+Z*11.7-X,16.6,14.4},{P+Z*16.6-X*1.7,11.4,10.6},
          {P+Z*19.42-X*2,4.2,4.6}},32);
        // A raised, curved copper sun shield under a soft, dark rubber seal.
        Oval(Weave,Coal,P+X*8.9+Z*1.6,V(13.45,16.46,12.76),30);
        Oval(Lens,Ink(0xb46727),P+X*10.08+Z*1.73,V(13.05,16.15,11.87),32);
        Oval(Alloy,Gunmetal,P+X*16.46-Z*10.6,V(6.7,9.3,4.3));
        for(int32 I=-2;I<=2;++I)
            Rod(Weave,Coal,P+V(22.36,I*1.95,-11.94),P+V(22.83,I*1.95,-9.41),.55);
        for(int32 S : {-1,1})
        {
            const V Out=Y*S;
            const V Ear=P-X*2.15+Out*14.37;
            Rod(Weave,Coal,Ear,Ear+Out*3.47,6.86,6.37,20);
            Rod(Alloy,Copper,Ear+Out*3.45,Ear+Out*4.25,5.91,5.04,20);
            Rod(Alloy,Gunmetal,Ear+Out*4.25,Ear+Out*4.53,4.57,4.57,18);
            Rod(Lamp,Ice,Ear+Out*4.54,Ear+Out*4.64,1.33,1.33,14);
            Seam(Alloy,Rust,1.64,{P+V(-16.42,S*5.,-9),P+V(-18.88,S*5.,2.6),
                P+V(-16.06,S*5.,11),P+V(-11,S*5.,16.6),P+V(-2,S*4.,19.26),
                P+V(7,S*4.,17.67),P+V(15,S*5.,12.31)});
            Seam(Alloy,Coal,1.11,{Ear-X*1.7+Z*4.3,P+V(6,S*13.6,10.73),
                P+V(15,S*9.36,11.6),P+V(18.9,0,13)});
            for(int32 I=0;I<3;++I)
                Rod(Alloy,Coal,P+V(-15,8.34*S,-5+I*2),P+V(-10.2,13*S,-4+I*2),.59);
        }
        Oval(Alloy,Coal,P+V(-18.2,0,-1),V(2.62,8.33,3.8));
        Rod(Lamp,Amber,P+V(-20.62,-5,-.51),P+V(-20.62,5,-.51),.61);
    }
    void Chest()
    {
        Loft(Weave,Cloth,X,Y,{
          {V(-22,0,33),14,17},{V(-18,0,44),15.5,17.4},{V(-14,0,49),15,17},
          {V(-8,0,55),17,20.8},{V(-3,0,62),17.85,22.64},{V(4,0,69),18.1,24.3},
          {V(11,0,79),17.61,25.9},{V(15,0,86),15.9,24.69},
          {V(18,0,91),11.35,15.72},{V(23,0,96),9.16,10.94}},22);
        // Fitted chest plate, cinch belt and pressure collar.
        Loft(Alloy,Gunmetal,X,Y,{
          {V(4,0,54),5,12},{V(10,0,62),8,19.77},{V(19,0,72),8.36,20.4},
          {V(24,0,80),6.89,17.16},{V(25,0,84),4.12,12.7}},18);
        Loft(Weave,Hide,X,Y,{{V(-21,0,36),16.7,19},{V(-17,0,44),16.6,18}},22);
        Rod(Weave,Coal,V(17,0,84),V(28,0,102),12.8,11.9,20);
        for(int32 I=0;I<4;++I)
            Oval(Weave,I%2?Rust:Ink(0x9e321b),V(13.5+I*3.1,-.82*I,87+I*2.41),
                 V(19-I*.97,20-I*1.6,5.57),22);

        // A flexible, vented pack nests against a raked spine. Shoulder
        // yokes wrap under it, leaving clearance behind the helmet.
        const V Back(-.793,0,.61), Rise(.61,0,.793), Pack(-21.7,0,70.5);
        Loft(Weave,Coal,Back,Y,{{Pack-Rise*22,5.1,12.3},{Pack-Rise*17,9,16.9},
            {Pack+Rise*13,8.48,15.44},{Pack+Rise*18,5.9,12.4}},18);
        const V Cover=Pack+Back*6;
        Loft(Alloy,Pearl,Back,Y,{{Cover-Rise*16,2.4,8.6},{Cover-Rise*12,4.2,12.5},
            {Cover+Rise*12,4.4,12.41},{Cover+Rise*16,2.7,9.23}},16);
        Rod(Alloy,Gunmetal,Cover+Back*3.69-Rise*12,Cover+Back*3.69+Rise*12,4.95,4.13);
        for(int32 I=-3; I<=3; ++I)
        {
            const V Q=Cover+Back*8.15+Rise*(I*2.36);
            Rod(I>1?Lamp:Alloy,I>1?Ice:Coal,Q-Y*3.58,Q+Y*3.58,.613);
        }
        for(int32 S : {-1,1})
        {
            const V Out=Y*S;
            const V Tank=Pack+Out*13.97+Back*2.5;
            Rod(Alloy,Copper,Tank-Rise*15,Tank+Rise*11,3.83,3.83,14);
            Rod(Alloy,Coal,Tank+Rise*11,Tank+Rise*13,3.74,2.23);
            for(double T:{-12.,-7.5,6.4,9.})
                Rod(Alloy,Rim,Tank+Rise*T,Tank+Rise*(T+1.23),4.04);
            Seam(Weave,Hide,2.11,{Tank+Rise*8,V(2,S*19,87),V(15,S*19.8,88),
                 V(24,S*17,81),V(21,S*16,71),V(12,S*16,63),V(-1,S*13,48)});
            Rod(Alloy,Sand,V(18,S*16,67),V(21,S*16,70.4),2.52);
            Oval(Weave,Sand,V(-18,S*18.84,40),V(9,4.24,6.39));
            Rod(Alloy,Coal,V(-21,S*22.87,40),V(-14,S*22.87,40),.94);
            const V Cap(13,S*26.36,79);
            Oval(Weave,Coal,Cap,V(13.6,11.7,13));
            Oval(Alloy,Pearl,Cap+Out*2.9+Z*2,V(12.36,10.48,12.45),20);
            Oval(Alloy,Rust,Cap+Out*9.67+Z*2,V(8.43,4.39,7.77));
            Rod(Alloy,Rim,Cap+Out*13.88-Z*.5,Cap+Out*13.88+Z*5.1,.78);
            for(int32 I=0;I<4;++I)
                Rod(Weave,Hide,V(-26+I*4.92,12*S,48+I*5.4),V(-15+I*5,18.3*S,46+I*5.5),1.24);
        }
        // Filter return on just one side, a cloth knot on the other.
        Seam(Weave,Coal,1.88,{Pack+Y*14.1+Rise*12,V(-7,21,89),V(7,22,93),V(24,16,96)});
        Seam(Weave,Rust,2.95,{V(11,-12.2,92),V(-6,-18.5,90),V(-19,-20.4,82),V(-30,-20,74)});
    }

    void Glove(V P,int32 S,double Scale)
    {
        const V Out=Y*S;
        const V A=X*Scale, B=Out*Scale, U=Z*Scale;
        Oval(Weave,Coal,P-A*4.8+U*2.2,V(6.62,8.92,5.78)*Scale);
        for(int32 I=0; I<4; ++I)
        {
            const V Knuckle=P+B*((I-1.5)*3.17)+U*(5.07-.37*I);
            Seam(Weave,Hide,1.62*Scale,{Knuckle-A*4.63,Knuckle+A*2.13,
                Knuckle+A*4.82-U*2.4,Knuckle+A*4.66-U*5.71,
                Knuckle+A*2.71-U*8.03,Knuckle-A*.34-U*8.52});
            Oval(Alloy,I==0?Rust:Gunmetal,Knuckle-A*1.72+U*1.33,V(2.94,1.53,1.33)*Scale,9);
            Rod(Weave,Coal,Knuckle+A*2.34,Knuckle+A*4.46-U*2.28,1.77*Scale);
        }
        Seam(Weave,Coal,2.11*Scale,{P-A*6.37-B*6,P-A*4.84-B*6.38-U*3.4,P+A*.32-B*4-U*4.71});
        Rod(Alloy,Sand,P-A*6.39-B*5.37+U*7.33,P-A*6.39+B*5.37+U*7.33,.68*Scale);
    }

    void Limbs()
    {
        Oval(Weave,Hide,V(-23,0,32),V(19.2,21.5,14.4),20);
        for(int32 S:{-1,1})
        {
            const V Out=Y*S, Hip(-24,S*13,31), Knee(26,S*39,9), Ankle(-4,S*39,-49);
            const V Thigh=Knee-Hip, Calf=Ankle-Knee;
            const V Up=V::CrossProduct(Thigh,Y).GetSafeNormal();
            const V Side=V::CrossProduct(Up,Thigh).GetSafeNormal();
            Loft(Weave,Cloth,Side,Up,{{Hip,10,12},{Hip+Thigh*.21,14.72,15.8},
                {Hip+Thigh*.53,12.84,13.8},{Hip+Thigh*.81,10.69,11.43},{Knee,9,10}});
            Rod(Weave,Hide,Hip+Thigh*.39,Hip+Thigh*.49,14.5,14.19,16);
            Rod(Weave,Coal,Knee,Ankle,9.85,7.44,15);
            Rod(Alloy,Gunmetal,Knee+Calf*.32,Knee+Calf*.76,11.39,8.8,16);
            Rod(Alloy,Copper,Knee+Calf*.34,Knee+Calf*.39,11.67,11.59,16);
            Oval(Weave,Coal,Knee,V(12,11,11.5));
            Oval(Alloy,Pearl,Knee+V(7,2.5*S,.17),V(8.11,9.18,10));
            Rod(Alloy,Gunmetal,Knee+Out*8.37,Knee+Out*12.01,6.58,5.75,16);
            Rod(Alloy,Rust,Knee+Out*12.01,Knee+Out*12.67,3.49);
            const V Toe=Ankle+X*11.83-Z*7.34;
            Oval(Weave,Hide,Ankle-Z*1.9,V(12,9.65,13.97));
            Oval(Weave,Coal,Toe,V(18,9.59,9.48));
            Oval(Alloy,Gunmetal,Toe+X*9.22+Z*.48,V(9.25,9.23,7.83));
            Rod(Weave,Coal,Ankle-Z*14.97-X*5,Toe+X*12.4-Z*7.74,3.24);
            for(int32 I=0;I<4;++I)
            {
                const V A=Knee+Calf*(.81+.04*I);
                Rod(Weave,I%2?Coal:Hide,A,A+Calf*.037,9.33);
            }

            // Fixed hands and feet. The shoulder pauldrons move with the
            // torso over the top of the sleeves as the pilot banks.
            const V Shoulder(13,27*S,79), Elbow(31,43*S,45), Palm(86.2,50.3*S,58);
            const V Upper=Elbow-Shoulder, Lower=Palm-Elbow;
            Rod(Weave,Cloth,Shoulder,Elbow,10.5,8.38,16);
            for(int32 I=0;I<5;++I)
            {
                const V Q=Shoulder+Upper*(.36+.117*I);
                Rod(Weave,I==1?Sand:Cloth,Q,Q+Upper*.078,10.87-.34*I,9.83-.31*I,14);
            }
            Oval(Weave,Coal,Elbow,V(9.58,9.26,9.66));
            Oval(Alloy,Gunmetal,Elbow+Out*4.98-Z*2,V(9.4,6.26,8.13));
            Rod(Weave,Coal,Elbow,Palm-X*3.5,9.51,5.88,16);
            Rod(Alloy,Pearl,Elbow+Lower*.12,Elbow+Lower*.64,10.36,7.88,18);
            Rod(Alloy,Copper,Elbow+Lower*.21,Elbow+Lower*.27,10.32,10.03);
            Rod(Alloy,Coal,Elbow+Lower*.63,Elbow+Lower*.74,8.12,7.7);
            Rod(Lamp,Ice,Elbow+Lower*.69,Elbow+Lower*.71,8.11,8.05,16);
            Glove(Palm,S,1.);
        }
    }
    void Hardware(int32 Variant,C Paint)
    {
        Loft(Weave,Hide,X,Y,{{V(-36,0,14.4),39,19.5},{V(-37,0,18.42),38.37,21.14},
            {V(-39,0,21.36),35.7,19.86}},24);
        for(int32 I=0;I<5;++I)
            Rod(Weave,Coal,V(-63+I*8,-16,19.84),V(-63+I*8,16,19.84),1.33);
        const V RollBag(-127,0,50.34);
        Rod(Weave,Sand,RollBag-Y*32,RollBag+Y*32,14.69,14.69,20);
        for(int32 S : {-1,1})
        {
            const V Out=Y*S;
            const V Plug=RollBag+Out*32;
            Rod(Weave,Hide,Plug,Plug+Out*1.14,13.4,11.44,18);
            Rod(Weave,Sand,Plug+Out*1.14,Plug+Out*2.39,9.78,8.52,18);
            for(double Width:{15.,25.7})
            {
                const V Strap=RollBag+Out*Width;
                Rod(Weave,Hide,Strap,Strap+Out*3.43,15.15,15.15,18);
                Seam(Weave,Hide,1.88,{Strap+Out*1.72-X*14.9,Strap+Out*1.72+V(-13,0,-13),
                    Strap+Out*1.72+V(-3,0,-26)});
                Rod(Alloy,Copper,Strap-X*15.25,Strap-X*15.25+Out*4.3,1.61);
            }
            // Machine-stitched welt along the lumbar rise and a foot guard.
            Seam(Weave,Sand,.81,{V(1,17*S,17),V(-29,21*S,18),V(-51,22*S,20),
                 V(-78,25*S,29.3),V(-99,20*S,31.7)});
            Seam(Alloy,Gunmetal,2.1,{V(-41,24*S,-37),V(-23,46*S,-65),V(14,46*S,-65),V(31,30*S,-37)});
            for(int32 I=0;I<6;++I)
                Rod(Alloy,Rim,V(-16+I*5,28*S,-65.94),V(-16+I*5,46*S,-65.94),.87);
            // Split levers, pivot bearings, insulated throttle lead.
            const V Pivot(90.8,38.2*S,59);
            Rod(Alloy,Gunmetal,Pivot-Z*5,Pivot+Z*5,4.35);
            Rod(Alloy,Rim,Pivot+Z*5,Pivot+Z*5.7,2.21);
            Seam(Alloy,Copper,1.09,{Pivot,Pivot+X*6+Out*3,Pivot+X*6.92+Out*19.4,
                Pivot+X*4.31+Out*24.1});
            Oval(Alloy,Rim,Pivot+X*4.31+Out*24.1,V(1.65,1.65,1.65),8);
            Seam(Weave,Coal,1.28,{Pivot,V(77,32*S,49),V(69,29*S,38),V(78,23*S,31)});
            for(int32 I=0;I<4;++I)
                Rod(Weave,Coal,V(86.2,(58+I)*S,58),V(86.2,(58.62+I)*S,58),3.9);

            const double Width=Variant==1?65.7:Variant==2?87.9:74.3;
            const double Radius=Variant==1?23.3:Variant==2?33.1:27.1;
            const V Pod(-272.63,Width*S,-11.3);
            // Annular vanes frame a recessed hot core. Each vent is hollow,
            // leaving an unobstructed view down the plume at chase distance.
            for(int32 J=0;J<24;++J)
            {
                const double T=J*Circle/24;
                const V Rad=Y*FMath::Cos(T)+Z*FMath::Sin(T);
                const V Edge=Y*FMath::Cos(T+.257)+Z*FMath::Sin(T+.257);
                const V Bolt=Pod+Rad*(Radius*1.19)-X*1.22;
                Rod(Alloy,J%3?Gunmetal:Copper,Bolt,Pod+Edge*(Radius*1.19)-X*1.22,2.14);
                Rod(Alloy,J%4?Gunmetal:Rim,Bolt,Bolt+X*26.44+Rad*3.1,1.59,2.79);
                if(J%2==0) Rod(Alloy,Rim,Bolt-X*1.94,Bolt-X*3.19,1.11,1.03,7);
                if(J%4==0) Rod(Lamp,Amber,Bolt+Rad*1.6,Bolt+Rad*1.6+X*6.9,.85);
            }
            const V Fin(-178,Width*S,27.2);
            const V Tip=Fin+V(-55,S*13.8,Variant==1?44.:34.);
            Loft(Alloy,Gunmetal,X,Y,{{Fin-Z*6,39,7.2},{Fin+Z*5,36,6.6},
                {Tip+X*8-Z*8,19.17,4.3},{Tip,11.7,2.24}},12);
            Rod(Alloy,Paint,Fin-X*34,Tip-X*10.79,4.7,2.46);
            Rod(Lamp,S==1?Ice:Amber,Tip-X*11.18,Tip+X*9.41,1.26);
            const V Duct(-146,S*(Width-21),27);
            Seam(Alloy,Copper,2.65,{V(-88,32*S,17),Duct+X*12,Duct+Z*6,Duct-X*46,
                Duct-X*74-Z*3,Duct-X*91-Z*14+Out*7});
            Seam(Weave,Coal,2.13,{V(-75,24*S,21),Duct-X*16+Z*3-Out*4,
                Duct-X*71-Out*4,Duct-X*99-Z*18+Out*5});
            for(int32 J=0;J<6;++J)
            {
                const V Q=Duct+V(-3-7*J,0,5.62-J*.87);
                Rod(Alloy,J==2?Rust:Rim,Q,Q-X*1.93,3.54);
            }
            // Chipped leading edge on the ceramic stabiliser.
            for(int32 I=0;I<13;++I)
            {
                const double T=.08+.0647*I;
                const V Scuff=(Fin-X*34)*(1-T)+(Tip-X*10.79)*T-X*(4.46-T*2.1);
                Rod(Alloy,I%3?Rim:Hide,Scuff,Scuff+Out*(.63+I%4)+Z*.39,.27,.11,5);
            }
        }
        Rod(Lamp,Amber,V(-244,-7.7,31.1),V(-244,7.7,31.1),1.36);
    }

    void Dash()
    {
        for(int32 S:{-1,1})
        {
            const V Out=Y*S, P(65.2,51.6*S,-35.7);
            const V Sleeve(47,47.8*S,-46.8);
            const V Along=V(.853,.19*S,.485).GetSafeNormal();
            Glove(P,S,1.39);
            Rod(Weave,Hide,Sleeve-Along*10,Sleeve,10.48,9.98,20);
            for(int32 I=0;I<5;++I)
                Rod(Weave,I==1?Rust:Coal,Sleeve-Along*(I*1.77),Sleeve-Along*(I*1.77+.74),10.57+.12*I,10.67+.12*I,20);
            const V Wrist=Sleeve+V(-5.3,-1.23*S,5.59);
            Oval(Alloy,Gunmetal,Wrist,V(6.7,7.43,3.82));
            for(int32 I=-1;I<=1;++I)
            {
                const V Q=Wrist+V(I*1.69,0,3.77+I*.4);
                Rod(Lamp,I<1?Ice:Amber,Q-Out*3.8,Q+Out*(2.71-I*.82),.32);
            }
            for(int32 I=0;I<5;++I)
            {
                const V Q(69.7+I*1.12,(72-I)*S,-31.1+I*.63);
                Rod(Alloy,I==2?Copper:Gunmetal,Q,Q+V(2.42,-.33*S,2.74),.38);
            }
            Seam(Weave,Coal,.57,{V(58,26*S,-43),V(53,29*S,-42),V(53,30*S,-38),V(57,32*S,-36)});
        }
    }
};

static int32 BodyId(int32 Environment, int32 Variant)
{
    switch (Environment)
    {
        case Bike: return 4 + Variant;
        case Ocean: return 7 + Variant;
        case Launch: return 10 + Variant;
        case Station: return INDEX_NONE;
        default: return Variant >= 3 ? 37 + Variant : 1 + Variant;
    }
}
} // namespace ApogeeCraftData

AApogeeCraft::AApogeeCraft()
{
    PrimaryActorTick.bCanEverTick = true;
    SetActorEnableCollision(false);
    Anchor = CreateDefaultSubobject<USceneComponent>(TEXT("CraftOrigin"));
    Anchor->SetMobility(EComponentMobility::Movable);
    SetRootComponent(Anchor);
    DriveLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("DriveBounce"));
    PanelLight = CreateDefaultSubobject<UPointLightComponent>(TEXT("InstrumentBounce"));
    for (UPointLightComponent* Lamp : {DriveLight.Get(), PanelLight.Get()})
    {
        Lamp->SetupAttachment(Anchor);
        Lamp->SetMobility(EComponentMobility::Movable);
        Lamp->SetCastShadows(false);
        Lamp->SetVisibility(false);
    }
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> Basic(
        TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    if (Basic.Succeeded()) Fallback = Basic.Object;
    else Fallback = UMaterial::GetDefaultMaterial(MD_Surface);
}

UProceduralMeshComponent* AApogeeCraft::AddMesh(USceneComponent* Parent, bool bShadow)
{
    auto* Part = NewObject<UProceduralMeshComponent>(this);
    Part->SetMobility(EComponentMobility::Movable);
    Part->SetupAttachment(Parent);
    Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Part->SetGenerateOverlapEvents(false);
    Part->SetCanEverAffectNavigation(false);
    Part->SetCastShadow(bShadow);
    Part->RegisterComponent();
    return Part;
}

UProceduralMeshComponent* AApogeeCraft::LoadPart(int32 Id, USceneComponent* Parent, bool bShadow)
{
    using namespace ApogeeCraftData;
    UProceduralMeshComponent* Mesh = AddMesh(Parent, bShadow);
    const FCraftModel* Data = Library().Model(Id);
    if (!Data) return Mesh;

    int32 Next = 0;
    for (const FPartSection& Section : Data->Sections)
    {
        const C Tint = (Section.Flags & PaintFlag) != 0u ? Livery : C::White;
        UMaterialInterface* Base = (Section.Flags & MaskFlag) != 0u ? StencilMaterial.Get() : CraftMaterial.Get();
        if (!Base)
        {
            FallbackSection(Mesh, Next, Section, Tint, Fallback);
            continue;
        }
        uint32 Texture = Section.Texture;
        if ((Section.Flags & DisplayFlag) != 0u)
            Texture += Hull % 3 + (Environment == Launch ? 3 : 0);
        auto* Material = Finish(Mesh, Base, Tint, Section.Metallic, Section.Roughness,
                                Section.Emission, Texture);
        Section.Upload(Mesh, Next);
        Mesh->SetMaterial(Next++, Material);
    }
    return Mesh;
}

void AApogeeCraft::BuildDuneRide()
{
    using namespace ApogeeCraftData;
    // Keep grips, pegs and saddle contacts fixed in chassis coordinates.
    // The spine and helmet pivot independently above these constraints.
    const V Hip(-23,0,32), Neck(23,0,94);
    Rider=AddMesh(Anchor,true);
    RiderChest=AddMesh(Rider,true);
    RiderChest->SetRelativeLocation(Hip);
    RiderHelmet=AddMesh(RiderChest,true);
    RiderHelmet->SetRelativeLocation(Neck-Hip);
    FCalderaKit Chassis, Seat, Jacket(Hip), Head(Neck);
    Chassis.Hardware(Hull,Livery);
    Chassis.Apply(Body,CraftMaterial,Fallback);
    Seat.Limbs();
    Seat.Apply(Rider,CraftMaterial,Fallback);
    Jacket.Chest();
    Jacket.Apply(RiderChest,CraftMaterial,Fallback);
    Head.Helmet();
    Head.Apply(RiderHelmet,CraftMaterial,Fallback);
}

void AApogeeCraft::BuildDrives(int32 Id)
{
    using namespace ApogeeCraftData;
    const FCraftModel* Craft = Library().Model(Id);
    if (!Craft || Craft->Jets.IsEmpty()) return;
    const bool bVertical = Environment == Launch;
    const FRotator Rotation(bVertical ? 90.0 : 0.0, 0.0, 0.0);
    const C DriveColor = bVertical ? C(1.f,.54f,.176f) :
                         Environment == Ocean ? C(.126f,.96f,1.f) : C(.274f,.622f,1.f);
    Glow = LitSurface(this, FlameMaterial ? FlameMaterial.Get() : CraftMaterial.Get(),
                      Fallback, FlameMaterial ? C::White : DriveColor, 3.1f);

    TMap<int32,FCraftMesh> Banks;
    V Center = V::ZeroVector;
    for (const FNozzle& Socket : Craft->Jets)
    {
        const V Local = Rotation.UnrotateVector(Socket.Center);
        const int32 Plane = FMath::RoundToInt(Local.X);
        Jet(Banks.FindOrAdd(Plane), V(0, Local.Y, Local.Z), Socket.Radius, Environment);
        Center += Socket.Center;
    }
    for (auto& Pair : Banks)
    {
        UProceduralMeshComponent* JetMesh = AddMesh(Anchor, false);
        JetMesh->SetRelativeLocationAndRotation(Rotation.RotateVector(V(Pair.Key,0,0)), Rotation);
        Pair.Value.Upload(JetMesh, 0);
        JetMesh->SetMaterial(0, Glow);
        Thrusters.Add(JetMesh);
    }
    Center /= Craft->Jets.Num();
    Center += Rotation.RotateVector(V(bVertical ? -130 : -41, 0, 0));
    DriveLight->SetRelativeLocation(Center);
    DriveLight->SetAttenuationRadius(bVertical ? 2150.f : Environment == Bike ? 238.f : 434.f);
    DriveLight->SetLightColor(DriveColor);
    DriveLight->SetIntensity(0.0f);
}

void AApogeeCraft::ResetParts()
{
    // Destroy children before their mount so editor previews can be rebuilt
    // repeatedly without accumulating components or material instances.
    if (Readout) Readout->DestroyComponent();
    if (Cockpit) Cockpit->DestroyComponent();
    for (int32 I = Suit.Num() - 1; I >= 0; --I) Suit[I]->DestroyComponent();
    for (auto& Part : Thrusters) Part->DestroyComponent();
    if (RiderHelmet) RiderHelmet->DestroyComponent();
    if (RiderChest) RiderChest->DestroyComponent();
    if (Rider) Rider->DestroyComponent();
    if (Body) Body->DestroyComponent();
    Suit.Reset();
    Thrusters.Reset();
    Readout = nullptr;
    Cockpit = nullptr;
    Body = nullptr;
    RiderHelmet = nullptr;
    RiderChest = nullptr;
    Rider = nullptr;
    Glow = nullptr;
    LastSpeed = INDEX_NONE;
    PanelLight->SetVisibility(false);
    DriveLight->SetVisibility(false);
}

void AApogeeCraft::Configure(int32 Biome, int32 Variant, FLinearColor Paint)
{
    using namespace ApogeeCraftData;
    const int32 NewEnvironment = FMath::Clamp(Biome, 0, 6);
    const int32 NewHull = FMath::Clamp(Variant, 0, (NewEnvironment==1 || NewEnvironment==3 || NewEnvironment==6) ? 6 : 2);
    Paint.A = 1.f;
    if (Environment == NewEnvironment && Hull == NewHull && Livery.Equals(Paint)) return;
    ResetParts();
    Environment = NewEnvironment;
    Hull = NewHull;
    Livery = Paint;
    bVacant = false;
    bInside = false;
    bBurn = false;
    bWalking = Environment == Station;
    Velocity = Roll = Throttle = Age = Stride = StepPhase = 0.f;
    if (!CraftMaterial) CraftMaterial = ApogeeMaterials::Load(TEXT("M_Craft"));
    if (!StencilMaterial) StencilMaterial = ApogeeMaterials::Load(TEXT("M_Stencil"));
    if (!FlameMaterial) FlameMaterial = ApogeeMaterials::Load(TEXT("M_Jet"));

    const int32 Id = BodyId(Environment, Hull);
    if (Id != INDEX_NONE)
    {
        Body = LoadPart(Id, Anchor, true);
        if (Environment == Bike) BuildDuneRide();
        BuildDrives(Id);
    }
    if (bWalking) BuildWalker();
    RefreshVisibility();
}

FVector AApogeeCraft::Eye() const
{
    using namespace ApogeeCraftData;
    if (bWalking || Environment == Station) return V(13,0,169);
    if (Environment == Bike) return V(52,0,119);
    if (Environment == Launch)
    {
        static constexpr double Seat[] = {6550,8550,3680};
        return V(0,0,Seat[Hull]);
    }
    const V Fighters[] = {V(102.2,0,82.8), V(76.2,0,77.3), V(100,0,111.3),
        V(-31,0,68), V(205,266.6,42.2), V(43,0,5), V(-14,0,54)};
    const V Divers[] = {V(136.9,0,89.7), V(119.3,0,84.3), V(128.9,0,102.9)};
    return Environment == Ocean ? Divers[Hull] : Fighters[Hull];
}

void AApogeeCraft::SetParked(bool bParked)
{
    if (bVacant == bParked) return;
    bVacant = bParked;
    RefreshVisibility();
}

void AApogeeCraft::SetFlight(float Speed, float Bank, bool bBoost, bool bInterior, bool bOnFoot)
{
    if (Environment == INDEX_NONE) return;
    Velocity = FMath::IsFinite(Speed) ? FMath::Clamp(FMath::Abs(Speed), 0.f, 99999.f) : 0.f;
    Roll = FMath::IsFinite(Bank) ? FMath::Clamp(Bank, -180.f, 180.f) : 0.f;
    const bool bNextWalking = bOnFoot || Environment == ApogeeCraftData::Station;
    const bool bChanged = bWalking != bNextWalking || bInside != bInterior || bBurn != bBoost;
    bWalking = bNextWalking;
    bInside = bInterior;
    bBurn = bBoost;
    if (bWalking && !bInside && Suit.IsEmpty()) BuildWalker();
    if (!bWalking && bInside && !Cockpit) BuildInstruments();
    if (bChanged) RefreshVisibility();
}

void AApogeeCraft::RefreshVisibility()
{
    const bool bExternal = bVacant || (!bWalking && !bInside);
    const bool bCanopy = !bWalking && bInside && !bVacant;
    if (Body) Body->SetVisibility(bExternal);
    if (Rider) Rider->SetVisibility(bExternal && !bVacant, true);
    if (Cockpit) Cockpit->SetVisibility(bCanopy, true);
    if (!Suit.IsEmpty()) Suit[0]->SetVisibility(bWalking && !bInside && !bVacant, true);
    PanelLight->SetVisibility(bCanopy);
    UpdateThrust(0.f);
    if (bCanopy) UpdateDigits();
}

void AApogeeCraft::BuildWalker()
{
    using namespace ApogeeCraftData;
    if (!Suit.IsEmpty()) return;
    Suit.SetNum(9);
    Suit[0] = LoadPart(21, Anchor, true);
    for (int32 I = 0; I < 2; ++I)
    {
        const double Side = I == 0 ? -1.0 : 1.0;
        Suit[1+I] = LoadPart(22+I, Suit[0], true);
        Suit[1+I]->SetRelativeLocation(V(2, 22.4*Side, 48.9));
        Suit[3+I] = LoadPart(24+I, Suit[0], true);
        Suit[3+I]->SetRelativeLocation(V(0, 11.1*Side, 0));
        Suit[5+I] = LoadPart(26+I, Suit[3+I], true);
        Suit[5+I]->SetRelativeLocation(V(0, 1.3*Side, -44.5));
        Suit[7+I] = LoadPart(28+I, Suit[5+I], true);
        Suit[7+I]->SetRelativeLocation(V(0, .7*Side, -43.4));
    }
    UpdateWalker(0.f);
}

void AApogeeCraft::UpdateWalker(float DeltaSeconds)
{
    using namespace ApogeeCraftData;
    if (Suit.IsEmpty()) return;
    const float Target = FMath::Clamp(Velocity / 1.76f, 0.f, 1.f);
    Stride += (Target - Stride) * (1.f - FMath::Exp(-DeltaSeconds * 9.f));
    const float Cadence = FMath::Clamp(Velocity / 1.25f, .52f, 2.45f);
    StepPhase = FMath::Fmod(StepPhase + DeltaSeconds * Cadence, 1.f);
    const double Spread = FMath::Abs(1.0 - 4.0 * FMath::Fmod(StepPhase, .5f));
    const double Pelvis = 95.75 - Stride * (1.9 + 5.25 * Spread * Spread);
    const double Breath = .28 * (1.0 - Stride) * FMath::Sin(2.36 * Age);
    const double Sway = FMath::Sin(StepPhase * Circle) * Stride;
    Suit[0]->SetRelativeLocationAndRotation(V(0, -1.5*Sway, Pelvis+Breath), FRotator(0, 3.1*Sway, 0));

    // The contact foot travels backward at a constant rate. The returning
    // foot follows a raised arc. Solve two links to place each ankle, then
    // cancel the knee and hip angles at the planted sole.
    constexpr double Thigh = 44.5, Calf = 43.4;
    for (int32 I = 0; I < 2; ++I)
    {
        const double Side = I == 0 ? -1.0 : 1.0;
        const double Phase = FMath::Fmod(StepPhase + .5 * I, 1.0);
        const double Angle = (Phase - .5) * Circle;
        const double Sweep = Phase < .5 ? 1.0 - 4.0 * Phase : -FMath::Cos(Angle);
        const double Lift = Phase < .5 ? 0.0 : FMath::Square(FMath::Sin(Angle));
        const double Reach = 31.0 * Stride * Sweep;
        const double Drop = Pelvis + Breath - 8.25 - 13.0 * Stride * Lift;
        const double Dist = FMath::Clamp(FMath::Sqrt(Drop*Drop + Reach*Reach), 1.101, Thigh+Calf-.001);
        const double CosHip = (Thigh*Thigh + Dist*Dist - Calf*Calf) / (2.0 * Thigh * Dist);
        const double CosKnee = (Dist*Dist - Thigh*Thigh - Calf*Calf) / (2.0 * Thigh * Calf);
        const double Hip = FMath::RadiansToDegrees(FMath::Atan2(Reach, Drop) + FMath::Acos(CosHip));
        const double Knee = FMath::RadiansToDegrees(FMath::Acos(CosKnee));
        const double Toe = Stride * Lift * (Sweep * 15.0 - 8.0);
        Suit[3+I]->SetRelativeRotation(FRotator(Hip,0,0));
        Suit[5+I]->SetRelativeRotation(FRotator(-Knee,0,0));
        Suit[7+I]->SetRelativeRotation(FRotator(Knee-Hip+Toe,0,0));
        Suit[1+I]->SetRelativeRotation(FRotator(3.0 - 24.0*Stride*Sweep + Breath*3.0, 0, -5.0*Side));
    }
}

void AApogeeCraft::BuildInstruments()
{
    using namespace ApogeeCraftData;
    const int32 Id = Environment == Bike ? 32 : Environment == Ocean ? 31 : 30;
    Cockpit = LoadPart(Id, Anchor, false);
    if (Environment==Bike)
    {
        FCalderaKit HandControls;
        HandControls.Dash();
        HandControls.Apply(Cockpit,CraftMaterial,Fallback);
    }
    // Seat rake keeps the readout inside a 102-degree horizontal field of view.
    const FRotator Rake(Environment == Bike ? 6.7 : 5.35, 0, 0);
    Cockpit->SetRelativeLocationAndRotation(Eye(), Rake);
    const C Hue = Environment == Ocean ? C(.14f,1.f,.82f) : C(.26f,.76f,1.f);
    PanelLight->SetRelativeLocation(Eye() + Rake.RotateVector(V(45,0,-12)));
    PanelLight->SetLightColor(Hue);
    PanelLight->SetAttenuationRadius(168.f);
    PanelLight->SetIntensity(.96f);

    const FCraftModel* Data = Library().Model(Id);
    if (!Data || Data->Right.IsNearlyZero() || Data->Up.IsNearlyZero()) return;
    GaugeCenter = Data->Center;
    GaugeRight = Data->Right;
    GaugeUp = Data->Up;
    Readout = AddMesh(Cockpit, false);
    Readout->SetMaterial(0, LitSurface(Readout, CraftMaterial, Fallback, Hue*.55f + C::White*.45f, 1.7f));
    LastSpeed = INDEX_NONE;
    UpdateDigits();
}

void AApogeeCraft::UpdateDigits()
{
    using namespace ApogeeCraftData;
    const int32 Value = FMath::RoundToInt(Velocity);
    if (!Readout || LastSpeed == Value) return;
    LastSpeed = Value;
    static constexpr uint8 Codes[] = {0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f};
    FCraftMesh Geometry;
    const V Normal = V::CrossProduct(GaugeUp, GaugeRight).GetSafeNormal();
    // Keep topology fixed. Unlit strokes collapse to zero area so a change
    // of speed never rebuilds the scene proxy or the index buffer.
    auto Bar = [&](bool bVisible, double X, double Y, double HalfWidth, double HalfHeight)
    {
        if (!bVisible) HalfWidth = HalfHeight = 0.0;
        const V Mid = GaugeCenter + GaugeRight*X + GaugeUp*Y;
        const V Right = GaugeRight*HalfWidth;
        const V Up = GaugeUp*HalfHeight;
        const int32 Base = Geometry.Push(Mid-Right-Up, Normal, C::White);
        Geometry.Push(Mid+Right-Up, Normal, C::White);
        Geometry.Push(Mid+Right+Up, Normal, C::White);
        Geometry.Push(Mid-Right+Up, Normal, C::White);
        Geometry.Index.Add(Base);
        Geometry.Index.Add(Base+1);
        Geometry.Index.Add(Base+2);
        Geometry.Index.Add(Base);
        Geometry.Index.Add(Base+2);
        Geometry.Index.Add(Base+3);
    };

    int32 Count = 1;
    for (int32 N = Value; N > 9; N /= 10) ++Count;
    const double Step = FMath::Min(.55, 1.92 / Count);
    const double Half = Step * .342;
    const double Stroke = Step * .061;
    int32 Left = Value;
    for (int32 I = 0; I < 5; ++I)
    {
        const double X = I < Count ? (.5 * (Count-1) - I) * Step : 0.0;
        const uint8 Bits = I < Count ? Codes[Left % 10] : 0;
        Left /= 10;
        Bar((Bits & 1) != 0,X,.86,Half,.071);
        Bar((Bits & 2) != 0,X+Half,.43,Stroke,.341);
        Bar((Bits & 4) != 0,X+Half,-.43,Stroke,.341);
        Bar((Bits & 8) != 0,X,-.86,Half,.071);
        Bar((Bits & 16) != 0,X-Half,-.43,Stroke,.341);
        Bar((Bits & 32) != 0,X-Half,.43,Stroke,.341);
        Bar((Bits & 64) != 0,X,0,Half,.071);
    }
    if (Readout->GetNumSections() == 0) Geometry.Upload(Readout, 0);
    else Readout->UpdateMeshSection_LinearColor(0, Geometry.Position, Geometry.Normal, Geometry.Coord,
                                              Geometry.Color, Geometry.Tangent, false);
}

void AApogeeCraft::UpdateThrust(float DeltaSeconds)
{
    using namespace ApogeeCraftData;
    if (Thrusters.IsEmpty()) return;
    const bool bLaunch = Environment == Launch;
    const bool bShow = !bInside && !bWalking && !bVacant && (!bLaunch || Velocity > .18f || bBurn);
    if (DriveLight->GetVisibleFlag() != bShow) DriveLight->SetVisibility(bShow);
    for (auto& JetMesh : Thrusters)
        if (JetMesh->GetVisibleFlag() != bShow) JetMesh->SetVisibility(bShow);
    if (!bShow)
    {
        Throttle = 0.f;
        return;
    }
    const float Cruise = bLaunch ? .78f : FMath::Clamp(.08f + Velocity*.013f, .08f, .72f);
    const float Target = bBurn ? 1.f : Cruise;
    Throttle = DeltaSeconds > 0.f ? FMath::FInterpTo(Throttle, Target, DeltaSeconds, 6.f) : Target;
    const float Ripple = 1.f + .042f*FMath::Sin(Age*32.1f) + .019f*FMath::Sin(Age*22.f);
    const float Length = (.047f + Throttle*1.17f) * Ripple;
    for (auto& JetMesh : Thrusters)
        JetMesh->SetRelativeScale3D(V(Length,1,1));
    if (Glow && (FlameMaterial || CraftMaterial))
    {
        const float Intensity = Environment == Bike ? .81f + 3.2f*Throttle : 1.28f + 4.1f*Throttle;
        Glow->SetScalarParameterValue(TEXT("Emission"), Intensity*Ripple);
    }
    const float Power = bLaunch ? 9100.f : Environment == Bike ? 14.f : Environment == Ocean ? 17.f : 49.f;
    DriveLight->SetIntensity(Power * (.145f+.855f*Throttle)*Ripple);
    if (RiderChest && RiderHelmet)
    {
        const float Tuck = -3.64f*Throttle + .46f*FMath::Sin(Age*2.39f);
        const float Lean = FMath::Clamp(Roll*.129f,-5.2f,5.2f);
        RiderChest->SetRelativeRotation(FRotator(Tuck,Lean*.36f,Lean));
        const float Look = FMath::Clamp(Roll*.43f,-21.f,21.f)
            + (1.f-Throttle)*6.1f*FMath::Sin(Age*1.72f);
        RiderHelmet->SetRelativeRotation(FRotator(-Tuck*.78f + .69f*FMath::Sin(Age*3.1f),
                                                   Look,-Lean*1.78f));
    }
}

void AApogeeCraft::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (Environment == INDEX_NONE || bVacant || IsHidden()) return;
    Age = FMath::Fmod(Age + DeltaSeconds, 8192.f);
    if (bWalking)
    {
        if (!bInside) UpdateWalker(DeltaSeconds);
    }
    else if (bInside) UpdateDigits();
    else UpdateThrust(DeltaSeconds);
}
