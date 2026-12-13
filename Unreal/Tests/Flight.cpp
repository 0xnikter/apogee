#include "../Source/Apogee/Flight.h"
#include <cassert>
#include <cstdio>
using namespace apo;
struct TestRange:Space {
    float wall=1e6f;
    V port(int i) const override { return {float((i+1)*200),0,0}; }
    float floor(V) const override {return 0;}
    bool blocked(V p,float r) const override {return p.x+r>=wall;}
};
int main(){
    for (int hull=0;hull<7;hull++){
        for(int zone=0;zone<7;zone++){
            int id=frameFor(zone,hull);
            assert(id>=0&&id<7);
            if(zone==Orbit||zone==City||zone==Mars)assert(id==hull);
            else assert(id>=0&&id<3);
            assert(airframeClass(id)>=0&&airframeClass(id)<3);
        }
    }
    assert(airframeClass(3)==0&&airframeClass(4)==2&&airframeClass(5)==1&&airframeClass(6)==1);
    Roster queue;
    for(int id=1;id<=12;++id){queue.join(id);queue.join(id);}
    assert(queue.count()==4 && queue.waiting==8 && queue.position(5)==1);
    queue.leave(8);queue.leave(1); assert(queue.seat(5)==0&&queue.position(9)==3);
    queue.rotate(); assert(queue.count()==4&&queue.waiting==6&&queue.seat(6)==0);
    puts("PASS 12 joins, deduplication, disconnect, FIFO promotion and round rotation");
    TestRange env;
    auto run=[&](int hz){
        Match m;auto& a=m.ships[0]; a.live=true; m.spawn(0,env);
        double time=0;
        for(int frame=0;frame<3*hz;frame++){
            m.keys[0].bits=Forward | (frame<hz?Left:0) | (frame<hz*2?Rise:0);
            time+=1.0/hz;
            while(time+1e-8>=1./120){m.step(env);time-=1./120;}
        }
        return a;
    };
    Body base=run(30);
    for(int fps : {24,60,90,120,144}) {
        Body b=run(fps);
        assert((b.p-base.p).len()<.01f&&std::abs(b.yaw-base.yaw)<.01f&&b.p.z>30);
    }
    puts("PASS identical flight across 24, 30, 60, 90, 120 and 144 Hz");
    Match m;auto& a=m.ships[0];auto& b=m.ships[1];a.live=true; b.live=true;
    m.keys[0].bits=Left|Rise;m.step(env);
    assert(std::abs(a.yaw)<.05f && a.pitch>0 && a.pitch<.1f);
    a={};a.live=true;a.p={-3,0,20};a.v={100,0,0};
    b.p={3,0,20};b.v={-100,0,0};m.step(env);
    assert(a.dead>0&&b.dead>0&&a.crashes==1&&b.crashes==1);
    for(int n=0;n<400;++n)m.step(env);
    assert(!a.dead&&!b.dead&&a.hp==100);
    puts("PASS gentle input, head-on collision, destruction and respawn");
    env.wall=11;a.p={0,0,30};a.v={200,0,0};b.live=false;
    for(int n=0;n<10;n++)m.step(env);
    assert(a.p.x<env.wall&&a.dead);
    puts("PASS high-speed impact with environment");
    env.wall=1e6f;m.world=City;a.xp=0;m.spawn(0,env);a.p={4,0,1.3f};
    assert(m.interact(0,env)&&a.foot);assert(m.interact(0,env)&&!a.foot);
    for(int n=0;n<5;++n){a.p=env.port(m.target(a));assert(m.interact(0,env));}
    assert(a.stage==5&&a.xp==600);
    puts("PASS parking, boarding, five-stop expedition and XP");
    m.world=Orbit;m.battle=true;a={};a.live=true;b={};b.live=true;b.p={200,0,0};
    m.keys[0].bits=Shoot;
    for(int n=0;n<200;++n)m.step(env);
    assert(b.dead&&a.score==1&&a.xp==100);a.score=10;m.step(env);
    assert(m.intermission>0&&m.winner==0);
    puts("PASS arcade duel, winner and intermission");
    m={};m.world=Orbit;m.battle=true;m.remain=tick*.5f;
    a.live=b.live=true;a.p={0,0,50};b.p={0,0,-50};
    m.step(env);assert(m.intermission>0&&m.winner==-1);
    puts("PASS equal scores show a draw");
    m={};m.world=Launch;a.live=true;m.countdown=true;
    for(int n=0;n<38*120;++n)m.step(env);
    assert(a.p.z>8000);
    puts("PASS ascent to orbital transition");

    for(int count:{1,4}){
        m={};m.world=City;m.chase.active=true;env.wall=1e6f;
        for(int i=0;i<count;++i){
            m.ships[i].live=true;
            m.spawn(i,env,true);
            m.ships[i].guide=0;
        }
        for(int n=0;n<85*120&&!m.chase.outcome;++n)m.step(env);
        assert(m.chase.outcome==1&&m.chase.leg==2&&m.chase.scan>=9);
        for(int i=0;i<count;++i)assert(m.ships[i].crashes==0);
        for(int n=0;n<620;++n)m.step(env);
        assert(!m.chase.active&&!m.battle&&m.world==City&&m.ships[0].guide<0);
    }
    m={};m.world=City;m.chase.active=true;a.live=true;m.spawn(0,env,true);
    for(int n=0;n<85*120&&!m.chase.outcome;++n)m.step(env);
    assert(m.chase.outcome==-1);
    puts("PASS night pursuit, four-seat signal, loss and return to free flight");
}
