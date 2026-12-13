#include "../Source/Apogee/Flight.h"
#include <cassert>
#include <cstdio>
struct Planet:apo::Space {
    apo::V goal;
    apo::V port(int) const override{return goal;}
    float floor(apo::V) const override{return 0;}
    bool blocked(apo::V,float) const override{return false;}
};
int main(){
    Planet e;
    for(int location:{0,1,2,3,6}){
        for(int angle:{0,64,-155}){
            apo::Match m;m.world=location;
            auto& a=m.ships[0];a.live=true;a.p={0,0,location==0?2.f:10.f};a.yaw=float(angle);
            e.goal={960,-280,location==3?85.f:0.f};
            a.guide=0;
            int idx=0;
            while(a.guide>=0&&idx<120*45){m.step(e);++idx;}
            std::printf("world=%d yaw=%d  %.1fs dist=%.1fm speed=%.1f\n", location,angle,idx/120.f,(a.p-e.goal).len(),a.v.len());
            assert(!a.dead&&a.guide==-1&&(a.p-e.goal).len()<m.range()&&a.v.len()<4.f);
            a.guide=1;m.keys[0].bits=apo::Left;m.step(e);
            assert(a.guide==-1&&a.yawRate<0);
        }
    }
    puts("PASS 15 guided approaches, stop and manual override");
}
