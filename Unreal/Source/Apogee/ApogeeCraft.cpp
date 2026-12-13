#include "ApogeeCraft.h"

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
    if (Rider) Rider->DestroyComponent();
    if (Body) Body->DestroyComponent();
    Suit.Reset();
    Thrusters.Reset();
    Readout = nullptr;
    Cockpit = nullptr;
    Body = nullptr;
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
        if (Environment == Bike)
        {
            Rider = LoadPart(20, Anchor, true);
            Rider->SetRelativeLocation(V(-34.6,0,27.7));
        }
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
    if (Rider) Rider->SetVisibility(bExternal && !bVacant);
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
        Glow->SetScalarParameterValue(TEXT("Emission"), (1.28f + 4.1f*Throttle)*Ripple);
    const float Power = bLaunch ? 9100.f : Environment == Bike ? 14.f : Environment == Ocean ? 17.f : 49.f;
    DriveLight->SetIntensity(Power * (.145f+.855f*Throttle)*Ripple);
    if (Rider)
    {
        const double Pitch = -1.76 * Throttle + .44 * FMath::Sin(Age*2.39f);
        Rider->SetRelativeRotation(FRotator(Pitch,0,FMath::Clamp(Roll*.12f,-9.f,9.f)));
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
