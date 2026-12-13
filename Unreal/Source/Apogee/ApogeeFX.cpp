#include "ApogeeFX.h"
#include "ApogeeMaterials.h"
#include "ProceduralMeshComponent.h"
#include "Flight.h"

AApogeeFX::AApogeeFX(){
    Sprites=CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Plasma"));
    SetRootComponent(Sprites);
    Sprites->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Sprites->SetCastShadow(false);
    Sprites->SetTranslucentSortPriority(4);
}
void AApogeeFX::Burst(FVector P,int Count){
    for(int i=0;i<Count&&Particles.Num()<1100;++i){
        const bool Spark=i%4!=0;
        const FVector Velocity=FMath::VRand()*FMath::FRandRange(200.f,Spark?5000.f:1200.f);
        Particles.Add({P,Velocity,Spark?FLinearColor(1,.54,.11,.95):FLinearColor(1,.25,.04,.45),
            0,FMath::FRandRange(.4f,1.9f),Spark?FMath::FRandRange(3.f,15.f):FMath::FRandRange(75.f,416.f),Spark?.06f:0.f});
    }
}
void AApogeeFX::Wake(FVector P,FVector V,int Sector){
    if(Particles.Num()>=1100)return;
    const bool Sea=Sector==apo::Tide;
    const bool Launch=Sector==apo::Launch;
    const auto Color=Sea?FLinearColor(.35,.8,1,.48):Launch?FLinearColor(1,.47,.12,.43):FLinearColor(.98,.58,.29,.27);
    for(int j=0;j<(Launch?5:2);j++){
        Particles.Add({P+FMath::VRand()*64,V*.03+FMath::VRand()*(Launch?530.f:144.f)+FVector(0,0,Launch?-2500:105),
            Color,0,FMath::FRandRange(.3f,1.5f),Launch?700.f:Sea?12.f:130.f,0});
    }
}
void AApogeeFX::Glow(FVector P,FVector X,FVector Y,FLinearColor Color){
    int32 Start=Vertices.Num();
    Vertices.Add(P);Colors.Add(Color);
    Color.A=0;
    for(int32 j=0;j<8;++j){
        const float A=j*.785398f;
        Vertices.Add(P+X*FMath::Cos(A)+Y*FMath::Sin(A));Colors.Add(Color);
        Indices.Add(Start);Indices.Add(Start+j+1);Indices.Add(Start+(j+1)%8+1);
    }
}
void AApogeeFX::Beam(FVector From,FVector To,bool Hot){
    if(Particles.Num()>1040)return;
    const FVector Offset=To-From;
    const FLinearColor Color=Hot?FLinearColor(1,.15,.035,1):FLinearColor(.1,.77,1,1);
    Particles.Add({From+Offset*.5,FVector::ZeroVector,Color,0,.12f,12.f,0});
    Particles.Last().Velocity=Offset;
    Particles.Last().Stretch=-1;
}
void AApogeeFX::Advance(FVector Eye,float Dt){
    if(!Sprites->GetMaterial(0))Sprites->SetMaterial(0,ApogeeMaterials::Load(TEXT("M_Veil")));
    Vertices.Reset();Colors.Reset();Indices.Reset();
    for(int i=Particles.Num()-1;i>=0;--i){
        auto& M=Particles[i];M.Age+=Dt;
        if(M.Age>=M.Life){Particles.RemoveAtSwap(i);continue;}
        float T=M.Age/M.Life;
        auto Col=M.Color;Col.A*=1.f-T;
        FVector N=(Eye-M.Location).GetSafeNormal();
        if(M.Stretch<0){
            FVector Along=M.Velocity*.51;
            FVector Across=FVector::CrossProduct(Along,N).GetSafeNormal();
            Glow(M.Location,Along,Across*24,Col);
            Glow(M.Location,Along,Across*7,FLinearColor(.92,1,1,Col.A));
            continue;
        }
        M.Location+=M.Velocity*Dt;
        M.Velocity*=FMath::Exp(-1.3f*Dt);
        FVector X,Y;
        N.FindBestAxisVectors(X,Y);
        float Size=M.Size*(1+T);
        if(M.Stretch>0){
            X=FVector::CrossProduct(N,M.Velocity).GetSafeNormal();
            Y=FVector::CrossProduct(X,N).GetSafeNormal();
        }
        Glow(M.Location,X*Size,Y*(Size+M.Velocity.Size()*M.Stretch),Col);
    }
    if(!Vertices.Num()){Sprites->ClearAllMeshSections();return;}
    Sprites->CreateMeshSection_LinearColor(0,Vertices,Indices,TArray<FVector>(),TArray<FVector2D>(),Colors,TArray<FProcMeshTangent>(),false,false);
}
