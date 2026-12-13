#pragma once

#include "CoreMinimal.h"
#include "Materials/MaterialInterface.h"
#include "UObject/UObjectGlobals.h"

namespace ApogeeMaterials
{
    inline UMaterialInterface* Load(FName Id)
    {
        const FString Name = Id.ToString();
        return LoadObject<UMaterialInterface>(nullptr, *FString::Printf(TEXT("/Game/Apogee/%s.%s"), *Name, *Name));
    }
}
