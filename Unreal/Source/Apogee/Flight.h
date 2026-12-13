#pragma once
// Shared fixed-step simulation. Distances are in metres, angles in degrees.
// No dependency on rendering, frame rate or platform libraries.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace apo {
constexpr float rad = .01745329252f, tick = 1.f / 120;
constexpr int capacity = 4;
constexpr int maxclients = 32;
enum Sector { Dust, City, Tide, Orbit, Launch, Station, Mars };
inline bool fleet(int sector) {return sector==City||sector==Orbit||sector==Mars;}
inline int frameFor(int sector,int choice){return fleet(sector)?choice:choice%3;}
inline int airframeClass(int id){return id==3?0:id==4?2:id>=5?1:id;}
enum Button { Forward=1, Reverse=2, Left=4, Right=8, Rise=16, Dive=32, Boost=64, Brake=128, Shoot=256, Jump=512 };
enum Action { Interact=1, Reset, LeaveSeat, RequestSeat, Respawn, ToggleBattle, Travel, Fit, Ping, Start, Skip, Refit, Guide, Pursue };
inline float sat(float x) { return std::clamp(x,0.f,1.f); }
inline float lag(float x,float y,float k,float dt) { return x+(y-x)*(-std::expm1(-k*dt)); }
inline float delta(float d) { return std::remainder(d,360.f); }
struct V {
    float x=0,y=0,z=0;
    V operator+(V v) const { return {x+v.x,y+v.y,z+v.z}; }
    V operator-(V v) const { return {x-v.x,y-v.y,z-v.z}; }
    V operator*(float s) const { return {x*s,y*s,z*s}; }
    float dot(V v) const { return x*v.x+y*v.y+z*v.z; }
    float len() const { return std::sqrt(dot(*this)); }
    V unit() const { return *this*(1.f/std::max(.0001f,len())); }
    float yaw() const { return std::atan2(y,x)/rad; }
    float pitch() const { return std::atan2(z,std::hypot(x,y))/rad; }
};
inline V aim(float yaw,float pitch=0) {
    return {std::cos(yaw*rad)*std::cos(pitch*rad),std::sin(yaw*rad)*std::cos(pitch*rad),std::sin(pitch*rad)};
}
inline bool surface(int scene) {return scene<Orbit || scene==Mars;}
inline float clearance(int scene) { return scene==Dust?.9f:1.2f; }
inline float radius(int scene) {return scene==Dust?1.15f:2.65f;}
struct Input {
    int bits=0; float turn=0, lift=0, gas=0;
    bool down(int mask) const {return (bits&mask)!=0;}
    void axes() {
        turn = std::clamp(turn+float(down(Right))-float(down(Left)),-1.f,1.f);
        lift = std::clamp(lift+float(down(Rise))-float(down(Dive)),-1.f,1.f);
        gas = std::clamp(gas+float(down(Forward))-float(down(Reverse)),-1.f,1.f);
    }
};
struct Body {
    V p, v, park, ray;
    float yaw=0,pitch=0,bank=0,yawRate=0,liftRate=0,parkYaw=0,thrust=0;
    float hp=100, power=1, shield=0, dead=0, cd=0, lastHit=0,flash=0;
    int guide=-1,model=0,tint=0,tune=0,stage=0,xp=0,score=0,shots=0,crashes=0;
    bool foot=false, fast=false, live=false, bot=false;
};
struct Roster {
    std::array<int,capacity> seats{};
    std::array<int,maxclients> line{};
    int waiting=0;
    int seat(int id) const {
        if(id>0) for(int i=0;i<capacity;++i) if(seats[i]==id) return i;
        return -1;
    }
    int position(int id) const {
        for(int i=0;i<waiting;i++) if(line[i]==id) return i+1;
        return 0;
    }
    int count() const {
        int n=0; for(int p:seats) if(p>0) ++n;
        return n;
    }
    void join(int id) {
        if(id<=0||seat(id)>=0||position(id)||waiting>=maxclients) return;
        for(int& s:seats) if(!s){s=id;return;}
        line[waiting++]=id;
    }
    void leave(int id) {
        int s=seat(id), i=position(id)-1;
        if(s>=0) {
            seats[s]=waiting ? line[0] : 0;
            if(waiting) i=0;
        }
        if(i>=0) {for(int j=i;j<waiting-1;j++)line[j]=line[j+1];line[--waiting]=0;}
    }
    int rotation=0;
    void rotate() {
        const int n=std::min(waiting,capacity);
        for(int i=0;i<n;++i){int who=seats[rotation++%capacity];leave(who);join(who);}
    }
};

// The game and regression suite both supply this terrain interface.
struct Space {
    virtual ~Space()=default;
    virtual V port(int i) const=0;
    virtual float floor(V p) const=0;
    virtual bool blocked(V p,float r) const=0;
};

// Shared pursuit. A single time base drives the courier on the server and
// every pilot contributes to the same signal, even as seats change hands.
struct NightRun {
    bool active=false;
    int leg=0, outcome=0;
    float along=52, link=1, scan=0, resultTime=0;
    static float channel(float x) {
        constexpr float Y[]={0,-180,140,-160,110};
        int k=std::clamp(int(x/900),0,3);
        return Y[k]+(Y[k+1]-Y[k])*sat((x-k*900)/900.f);
    }
    static V at(float x){
        constexpr float X[]={0,125,228,468,806,989,1266,1525,1860,1960,2120,2360,2720,3060,3375};
        constexpr float Z[]={53,45,38,27,105,114,55,32,63,51,29,25,120,54,34};
        int k=0;
        while(k<13&&x>X[k+1])++k;
        float a=sat((x-X[k])/(X[k+1]-X[k]));
        a=a*a*(3-2*a);
        return {x,channel(x)+11.f*std::sin(x*.012f)+6.f*std::sin(x*.022f),Z[k]+a*(Z[k+1]-Z[k])};
    }
    static float lane(int i){return (i==0?0.f:i==1?-11.f:i==2?11.f:-22.f);}
    void place(Body& s,int i) const {
        s.p=at(along-52.f-5*i);
        s.p.y+=lane(i);
        s.yaw=(at(s.p.x+13)-at(s.p.x)).yaw();
        s.v=aim(s.yaw)*50.f;
    }
};
struct Match {
    NightRun chase;
    std::array<Body,capacity> ships{};
    std::array<Input,capacity> keys{};
    int world=Orbit,round=1,winner=-1;
    float elapsed=0,remain=180,intermission=0;
    bool battle=false, countdown=false;
    static constexpr int path[5]={1,2,3,4,0};
    int target(const Body& s) const {return world==Orbit || world==Station?s.stage%5:path[s.stage%5];}
    float range() const {return world==Station?2.45f:world==Orbit?47.f:22.f;}
    void spawn(int i,const Space& env,bool reset=false) {
        auto& s=ships[i]; auto old=s;
        s={}; s.live=old.live;s.bot=old.bot;s.model=old.model;s.tint=old.tint;s.tune=old.tune;s.xp=old.xp;
        if(!reset){s.stage=old.stage;s.score=old.score;}
        s.crashes=old.crashes;s.shots=old.shots;
        s.shield=battle?2.5f:0;
        if(chase.active){chase.place(s,i);return;}
        if(world==Station){s.foot=true;s.p={float(-i)*1.5f,0,1.4f};return;}
        if(world==Launch) return;
        if(battle){
            float phi=i*90.f+(round%6)*14.f;
            const V center=world==Orbit?V{310,0,18}:env.port(0)+V{0,0,world==Dust?5.f:80.f};
            s.p=center+aim(phi)*float(world==Orbit?310:148);
            if(surface(world)) s.p.z=std::max(s.p.z,env.floor(s.p)+(world==Dust?4.f:32.f));
            s.yaw=phi+180;
            if(env.blocked(s.p,radius(world))) s.p=center+V{float(i)*9,0,12};
        }else if(world==Orbit){s.p={0,12.f*i,0};s.yaw=(env.port(0)-s.p).yaw();}
        else {
            s.p=env.port(0)+V{0.f,float(i)*7.f-6.f,0};
            s.p.z=env.floor(s.p)+(world==Dust?2.f:10.f);
            s.yaw=(env.port(1)-s.p).yaw();
        }
    }
    void damage(int i,float amount,int by) {
        auto& s=ships[i];
        if(!s.live||s.dead>0||s.shield>0||s.foot) return;
        s.lastHit=3.0f;s.guide=-1;
        s.hp=std::max(0.f,s.hp-amount);
        if(s.hp>0) return;
        s.dead=3.2f;s.fast=false;s.v={};s.crashes++;
        if(by>=0&&by!=i){ships[by].score++;ships[by].xp+=100;}
    }
    bool interact(int i,const Space& env) {
        auto& s=ships[i];
        if(!s.live||s.dead>0||world==Launch) return false;
        if((s.p-env.port(target(s))).len()<range() && !battle && (world==Station || s.v.len()<(world==Orbit?36.f:14.f))){
            ++s.stage;s.xp+=s.stage%5?75:300;s.hp=100;
            return true;
        }
        if(battle||!surface(world)) return false;
        if(s.foot) {
            if((s.park-s.p).len()>8) return false;
            s.p=s.park;s.yaw=s.parkYaw;s.foot=false;
        }else {
            if(s.p.z-env.floor(s.p)>6 || s.v.len()>9) return false;
            V step=s.p+aim(s.yaw+90)*4.3f;
            step.z=env.floor(step);
            if(env.blocked(step+V{0,0,1},.4f)||std::abs(step.z-env.floor(s.p))>1.5f) return false;
            s.park=s.p;s.park.z=env.floor(s.p)+clearance(world);s.parkYaw=s.yaw;
            s.p=step;s.foot=true;
        }
        s.v={};s.pitch=s.bank=s.thrust=s.yawRate=s.liftRate=0;return true;
    }
    Input autoPilot(int i) const {
        const auto& s=ships[i]; int victim=-1;float dist=1e6f;
        for(int k=0;k<capacity;++k) if(k!=i&&ships[k].live&&!ships[k].dead){
            float d=(ships[k].p-s.p).len()*(ships[k].bot?1.15f:1.f);
            if(d<dist){dist=d;victim=k;}
        }
        Input in;
        if(victim<0) return in;
        V offset=ships[victim].p-s.p;
        const float err=delta(offset.yaw()-s.yaw);
        in.turn=std::clamp((err-.24f*s.yawRate)/35.f,-1.f,1.f);
        in.lift=std::clamp((offset.pitch()-s.pitch)/21.f,-1.f,1.f);
        in.gas=std::abs(err)<65.f?std::clamp((dist-95)/245.f,-.18f,.76f):.07f;
        if(std::abs(err)<8 && std::abs(offset.pitch()-s.pitch)<9 && dist<670 && std::sin(elapsed*2+i)>.1) in.bits=Shoot;
        return in;
    }
    Input guidance(int i,const Space& env) {
        auto& self=ships[i]; Input command=keys[i];
        if(self.guide<0)return command;
        if(world==Station||self.foot||self.dead||self.guide>8||
           command.bits||std::abs(command.turn)+std::abs(command.gas)+std::abs(command.lift)>.12f){
            self.guide=-1;return command;
        }
        const int pilot=self.guide-5;
        if(pilot>=0&&(pilot==i||!ships[pilot].live||ships[pilot].dead)){
            self.guide=-1;return command;
        }
        V destination=pilot<0?env.port(self.guide):ships[pilot].p;
        if(pilot<0&&surface(world))destination.z+=clearance(world)+.85f;
        const V diff=destination-self.p;
        const float arrive=pilot<0?range()*.36f:52.f;
        const float speed=self.v.len(),planar=std::hypot(diff.x,diff.y);
        if(diff.len()<arrive){
            command.bits=Brake;
            if(speed<2.5f||pilot>=0) self.guide=-1;
            return command;
        }
        const float err=delta(diff.yaw()-self.yaw);
        const float climb=surface(world)?std::min(world==Dust?3.f:39.f,planar*.11f):0.f;
        const float desired=std::clamp(.65f*(diff.z+climb)-.18f*self.v.z,-45.f,45.f);
        const float strength=(world==Orbit?50.f:world==Dust?7.f:27.f)+speed*(world==Dust?.19f:.64f);
        command.lift=std::clamp(desired/strength,-1.f,1.f);
        command.turn=planar>3?std::clamp((err-self.yawRate*.24f)/24.f,-1.f,1.f):0.f;
        float cruise=world==Orbit?165.f:world==City?100.f:world==Tide?55.f:world==Dust?68.f:90.f;
        float fraction=sat(1.f-std::abs(err)/64.f);
        float slow=std::max(0.f,planar-.72f*speed);
        command.gas=fraction*sat(slow/(cruise*1.14f));
        if((std::abs(err)>64||planar<.66f*speed)&&speed>10) command.bits|=Brake;
        return command;
    }
    void pulse(int i,const Space& env) {
        Body& s=ships[i];s.cd=s.bot?.37f:.205f;s.flash=.115f;s.shots++;
        V f=aim(s.yaw,s.pitch);float nearest=900;int mark=-1;
        for(int j=0;j<capacity&&battle;++j) {
            const Body& other=ships[j];if(j==i||!other.live||other.dead>0) continue;
            const V d=other.p-s.p;float along=d.dot(f);
            if(along<=0||along>nearest) continue;
            if((d-f*along).len()<radius(world)+along*(s.bot?.052f:.079f)){
                mark=j;nearest=along;
            }
        }
        s.ray=(mark<0?f*nearest:ships[mark].p-s.p);
        if(surface(world)||world==Orbit) {
            const int n=std::max(1,int(s.ray.len()/3));
            for(int j=1;j<n;++j){
                V part=s.ray*(float(j)/n); V point=s.p+part;
                if((surface(world)&&point.z<env.floor(point))||env.blocked(point,.15f)){
                    s.ray=part;mark=-1;break;
                }
            }
        }
        if(mark>=0) damage(mark,s.bot?7.f:12.5f,i);
    }
    void fly(int i,Input in,const Space& env,float dt) {
        auto& s=ships[i];
        if(!s.live) return;
        if(s.dead>0) {
            s.dead-=dt;if(s.dead<=0)spawn(i,env);
            return;
        }
        if(world==Launch){
            float t=std::clamp(elapsed-3,0.f,35.f);
            s.p.z=t*t*(1.9f+.135f*t);
            s.v.z=t*(3.8f+.405f*t);s.fast=t>0;
            return;
        }
        in.axes();
        s.cd=std::max(0.f,s.cd-dt);s.flash=std::max(0.f,s.flash-dt);
        s.lastHit=std::max(0.f,s.lastHit-dt);s.shield=std::max(0.f,s.shield-dt);
        if(s.lastHit<=0) s.hp=std::min(100.f,s.hp+dt*4);
        const bool walk=s.foot, sand=world==Dust;
        const float maxTurn=walk?115.f:(sand?83.f:61.f)*(s.tune==1?1.19f:1.f)*(airframeClass(s.model)==2?.86f:1.f);
        s.yawRate=lag(s.yawRate,in.turn*maxTurn,walk?10.f:(s.tune==1?6.5f:4.7f),dt);
        s.yaw=delta(s.yaw+s.yawRate*dt);
        s.liftRate=lag(s.liftRate,in.lift,5.f,dt);
        s.bank=lag(s.bank,walk?0.f:-s.yawRate*(sand?.29f:.49f),4.5f,dt);
        s.pitch=lag(s.pitch,walk?0.f:s.liftRate*(sand?12.f:41.f),4.f,dt);
        s.fast=!walk && in.down(Boost)&&s.power>.015f&&!in.down(Brake);
        s.power=sat(s.power+dt*(s.fast?-.19f:in.down(Boost)?0.f:(s.tune==3?.155f:.097f)));
        const float maxSpeed=(world==Orbit?176.f:world==City?105.f:world==Tide?56.f:sand?68.f:93.f)
            *(s.tune==2?1.115f:1.f)*(airframeClass(s.model)==1?1.07f:airframeClass(s.model)==2?.91f:1.f);
        const bool stop=in.down(Brake);
        const float speed=walk?(world==Station?3.4f:in.down(Boost)?8.f:4.2f):maxSpeed;
        float cmd=stop?0.f:s.fast?1.65f:in.gas*(in.gas<0&&!walk?.32f:1.f);
        s.thrust=lag(s.thrust,cmd,walk?12.f:stop?9.f:2.35f,dt);
        V wanted=aim(s.yaw,s.pitch)*(s.thrust*speed);
        wanted.z+=s.liftRate*(walk?2.3f:sand?7.f:world==Orbit?50.f:27.f);
        float blend=lag(0,1,walk?12.f:stop?7.f:sand?5.8f:3.85f,dt);
        if(walk&&world!=Station){
            wanted.z=s.v.z-9.81f*dt;
            if(in.down(Jump)&&s.p.z<=env.floor(s.p)+.01f) wanted.z=4.4f;
            s.v.z=wanted.z;
        }
        s.v=s.v+(wanted-s.v)*blend;
        V next=s.p+s.v*dt;
        if(surface(world)){
            const float floor=env.floor(next)+(walk?0:clearance(world));
            if(!walk&&sand&&in.lift<=0) s.v.z+=std::clamp((floor-next.z)*10.f,-65.f,65.f)*dt;
            next.z=std::min(next.z,world==Tide?285.f:1750.f);
            if(next.z<floor){
                if(!walk&&s.v.z<-14) damage(i,(-s.v.z-10)*3,-1);
                if(walk&&floor-s.p.z>.65f) next=s.p;
                else next.z=floor;
                s.v.z=0;
            }
        }
        const float r=walk?.33f:radius(world);
        const V head=walk&&world!=Station?V{0,0,1}:V{};
        if(env.blocked(next+head,r)){
            if(!walk&&s.v.len()>4&&s.lastHit<2.8f) damage(i,std::max(7.f,s.v.len()*1.7f),-1);
            // Axis-separated slide in narrow passages. No tunneling through walls.
            V tx={next.x,s.p.y,s.p.z},ty={s.p.x,next.y,s.p.z},tz={s.p.x,s.p.y,next.z};
            if(!env.blocked(tx+head,r)&&std::abs(s.v.x)>.01f) next=tx;
            else if(!env.blocked(ty+head,r)&&std::abs(s.v.y)>.01f) next=ty;
            else if(!env.blocked(tz+head,r))next=tz;
            else next=s.p;
            if(!walk){s.v=s.v*(-.19f);s.thrust=0;}
        }
        s.p=next;
        if(s.p.len()>24000) spawn(i,env);
        if(in.down(Shoot)&&!walk&&s.cd==0&&!s.dead) pulse(i,env);
    }
    void followCourier(const Space& env,float dt){
        auto& c=chase;
        if(c.outcome){
            c.resultTime+=dt;
            if(c.resultTime>=5){
                c.active=false;
                for(auto& s:ships){s.guide=-1;s.thrust=0;}
            }
            return;
        }
        const float cruise=51+4*std::sin(c.along*.013f)+c.leg*3;
        c.along+=cruise*dt;
        const V target=NightRun::at(c.along);
        bool inRange=false;
        for(int i=0;i<capacity;i++){
            auto& s=ships[i];if(!s.live)continue;
            if(s.dead>0){s.dead-=dt;if(s.dead<=0)spawn(i,env);continue;}
            Input in=keys[i];in.axes();
            const bool help=s.guide>=0;
            const float dx=c.along-s.p.x;
            const float gas=in.down(Brake)?-1:in.gas;
            s.fast=in.down(Boost)&&s.power>.01f;
            s.power=sat(s.power+(s.fast?-.28f:.16f)*dt);
            const float speed=std::clamp(cruise+(dx-52-5*i)*1.13f+gas*30+(s.fast?30:0),10.f,106.f);
            V desired=NightRun::at(s.p.x+12);
            const float trim=help?desired.y:NightRun::channel(s.p.x+19);
            const float rate=help?4.7f:2.f*(1-std::abs(in.turn));
            const float across=(trim+NightRun::lane(i)-s.p.y)*rate+in.turn*(s.tune==1?54.f:43.f);
            const float climb=(help?(desired.z-s.p.z)*4.7f:0)+in.lift*41;
            s.v={lag(s.v.x,speed,3.8f,dt),lag(s.v.y,std::clamp(across,-48.f,48.f),6,dt),
                 lag(s.v.z,std::clamp(climb,-41.f,41.f),6,dt)};
            s.bank=lag(s.bank,-s.v.y*.64f,5,dt);
            s.yaw=lag(s.yaw,s.v.yaw()*.8f,6,dt);
            s.pitch=lag(s.pitch,s.v.pitch()*.81f,6,dt);
            s.p=s.p+s.v*dt;
            const V diff=target-s.p;
            if(env.blocked(s.p,2.65f)||s.p.z<env.floor(s.p)+2.f||diff.len()<9.f){
                damage(i,200,-1);continue;
            }
            if(diff.x<9||diff.x>105||std::abs(diff.z)>34||std::abs(diff.y)>54)continue;
            bool line=true;
            for(int j=1;j<16&&line;j++)line=!env.blocked(s.p+diff*(j/16.f),.2f);
            inRange|=line;
        }
        if(inRange)c.scan=std::min(9.f,c.scan+dt);
        c.link=sat(c.link+dt*(inRange?.16f:-.19f));
        if(c.link<=0)c.outcome=-1;
        constexpr float end[]={1160,2250,3375};
        if(c.along>=end[c.leg]){
            if(c.scan<9)c.outcome=-1;
            else if(c.leg==2)c.outcome=1;
            else{++c.leg;c.scan=0;}
        }
        if(c.outcome)for(auto& s:ships){s.fast=false;s.v={};s.bank=0;}
    }
    void step(const Space& env,float dt=tick){
        if(world==Launch&&!countdown)return;
        elapsed+=dt;
        if(intermission>0){intermission=std::max(0.f,intermission-dt);return;}
        if(chase.active)followCourier(env,dt);
        else for(int i=0;i<capacity;++i) fly(i,ships[i].bot?autoPilot(i):guidance(i,env),env,dt);
        if(world==Launch||world==Station)return;
        for(int i=0;i<capacity;i++)for(int j=i+1;j<capacity;j++){
            auto& a=ships[i];auto& b=ships[j];
            if(!a.live||!b.live||a.dead||b.dead||a.foot||b.foot) continue;
            V d=a.p-b.p; const float gap=d.len(),size=2*radius(world);
            if(gap>=size)continue;
            V n=gap<.0001f?V{1,0,0}:d.unit();
            const float speed=std::max(0.f,-(a.v-b.v).dot(n));
            a.p=a.p+n*((size-gap)*.51f);b.p=b.p-n*((size-gap)*.51f);
            a.v=a.v+n*(speed*.76f);b.v=b.v-n*(speed*.76f);
            if(speed>6) {
                damage(i,speed*1.72f,j);damage(j,speed*1.72f,i);
                a.thrust=0;b.thrust=0;
            }
        }
        if(battle){
            remain-=dt; int leader=-1, best=-1;
            for(int i=0;i<capacity;i++)if(ships[i].live){
                if(ships[i].score>best){best=ships[i].score;leader=i;}
                else if(ships[i].score==best)leader=-1;
            }
            if(remain<=0||best>=10){winner=leader;intermission=6;}
        }
    }
};
} // namespace apo
