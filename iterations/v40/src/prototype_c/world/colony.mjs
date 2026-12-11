/** Each world minute advances the residents by one second of their ordinary movements. */
import {DAY_STORY_SECONDS, STORY_MINUTES_PER_SECOND} from './exhibit-clock.mjs';
const CALENDAR_DAY=DAY_STORY_SECONDS;
export const ROUND_SECONDS=10*CALENDAR_DAY;
const gameHours=duration=>Math.round(duration*24/CALENDAR_DAY);
export const BEACON_RADIUS=22;
export const BACKGROUND_FALLOUT=.45;
export const BOUNDS = Object.freeze({minX:-20, maxX:20, minZ:-16, maxZ:16});
// Knowledge is capped (KNOWLEDGE_CAP), so a run cannot buy everything: the tree asks for a choice.
// 暖 (warmth), 食 (food), 修 (mending) and 雾 (fog) lines each help a different way of getting through the winter.
export const KNOWLEDGE_CAP=30;
export const TECH = [
 {id:'joinery', name:'榫卯翻修', cost:8, requires:[], line:'修', description:'翻修老屋只要 1 份木料（平时 3 份），翻修后整座建筑像新的一样。'},
 {id:'grafting', name:'果林嫁接', cost:8, requires:[], line:'食', description:'果树和菜圃更快恢复，采食时额外收获一份。'},
 {id:'filters', name:'碑底滤芯', cost:8, requires:[], line:'暖', description:'每份石材换上的滤料多 2/3，巨碑落灰明显少一些。'},
 {id:'lanterns', name:'雾灯', cost:6, requires:[], line:'雾', description:'大雾里看得更远；投放地图上能看清更大一圈的建筑。'},
 {id:'hearth', name:'屋里火塘', cost:12, requires:['filters'], line:'暖', description:'团团屋里更暖和：在屋里的小球几乎不会受冻。'},
 {id:'husbandry', name:'栖地共养', cost:12, requires:['grafting'], line:'食', description:'居民就近照料苔兽，苔兽会更快带回可食用的菌籽。'},
 {id:'salvage', name:'分材拆解', cost:6, requires:['joinery'], line:'修', description:'拆除或重建时，回收的木料和石材翻倍。'},
 {id:'guild', name:'工匠学堂', cost:14, requires:['joinery'], line:'修', description:'作坊研究更容易得到知识，新建的居民建筑耐用一半以上。'},
 {id:'quarry', name:'石屑农床', cost:10, requires:['salvage'], line:'食', description:'拆解建筑后，居民将场地改造成一块菜圃。'},
 // Only on the tutorial's practice island: free, so the player can try the 研究 button once. Never in a real game.
 {id:'practice', name:'练习：小试牛刀', cost:0, requires:[], practiceOnly:true, description:'新手教程专用：不花知识，研究了也没有效果。真正的游戏里不会出现这一项。'}
];
export const RESIDENT_RADIUS=.32;
export const MODEL_SCALE=RESIDENT_RADIUS/.46;
export const KINDS = {
 tree:{name:'果树',radius:1.05,capacity:7,recover:13},
 ore:{name:'矿脊',radius:1.1,capacity:8,recover:22},
 grazer:{name:'苔兽',radius:.72,capacity:4,recover:20},
 home:{name:'团团屋',width:9.2*MODEL_SCALE,depth:10.78*MODEL_SCALE,radius:10.78*MODEL_SCALE/2,life:325,wood:4,stone:2},
 monolith:{name:'供能巨碑',width:3.92*MODEL_SCALE,depth:3.92*MODEL_SCALE,radius:1.96*MODEL_SCALE},
 workshop:{name:'木工坊',width:7.1*MODEL_SCALE,depth:6.105*MODEL_SCALE,radius:7.10*MODEL_SCALE/2,life:300,wood:5,stone:3},
 garden:{name:'菜圃',width:7.4*MODEL_SCALE,depth:6.4*MODEL_SCALE,radius:7.40*MODEL_SCALE/2,life:220,wood:3,stone:1,capacity:7,recover:9}
};
const R = Object.freeze({
 schema:3, tick:.1, history:96, maxSites:100, eventFocus:2, maxPetMood:.035,petMoodGap:24,
 homeCapacity:8, townRadius:12, buildSpacing:.65, residentRadius:RESIDENT_RADIUS,
 visitorRadius:.36, walkSpeed:1.8, carrySpeed:1.45, ballSpeed:2.7,
 acceleration:4.4, braking:4.8, turnRate:4.2, ballAcceleration:9, interactionGap:.64, possessTime:6, possessIdle:4, petInterval:4, petStreakWindow:14, petHeartsAt:3, jumpTime:.62, emoteMoodGap:3,
 gatherTime:2.6, deliveryTime:.65, buildTime:7.5, salvageTime:3.4, restTime:5.2,
 researchTime:14, strollTime:2.1, repairCost:2, repairAge:.68, salvageAge:.82,
 extraLife:1.55, moodBase:.5, foodNeed:.005, energyUse:.0036, foodFloor:.44,
 restFloor:.32, mealGain:.52, restGain:.62, wildRestGain:.35,
 start:{wood:5,stone:3,food:9,knowledge:6}, priorities:{wood:14,food:18,stone:8},
 scareVolume:.8, soundCooldown:7, noticeRadius:5.5, encouragementTime:12,
 pollinationRadius:5.5, pollinationBonus:1.4, hummingVolume:.1,
 maxSteps:160, catchUpLimit:ROUND_SECONDS,
 reactionSpan:1.15, attentionRadius:8, observerCooldown:2.8, reconsiderAfter:3.5,
 urgentEnergy:.19, urgentSatiety:.24, warmVisitTime:5,
 stoneHaulRadius:8,filterRequest:.26,illStrain:.68,recoveredStrain:.34,
 // Buildings wear with use as well as with age; worn, idle or resented buildings get taken down.
 // Weather and small disasters (calendar seconds): a check every weatherCheck, at most one at a time.
 weatherCheck:40,weatherChance:.2,rainLength:55,stormLength:38,rainMood:.0016,flowerWear:300,wildFlowerChance:.06,mendTime:4.2,restBedTime:9,
 // Taking a building down is rare now: little wear per use, plain repairs without any tech, long gaps.
 wearPerUse:.02,idleDemolish:420,grumpyMood:.18,demolishGap:240,plainRepairCost:3,studyChance:.4,guildStudyChance:.7,
 fogLength:48,fogSight:4,lanternSight:6.5,rebuildWood:2,damageMood:.0011,lowMoodLine:.35,lowMoodHealth:.0006,damageEnergy:.0007,damageReach:7,damageNag:40,crowdCheck:15,crowdGap:60,
 cookTime:9,toolCooldown:14,pulseCooldown:12,pulseRadius:7.5,
 traceStep:.9,traceCap:{print:16,flower:3,drop:3},traceLife:{print:26,flower:150,drop:140},traceNotice:7,printChance:.46,flowerChance:.04,slipChance:.14,flowerCarry:3,pickReach:1.05,
 walkSpacing:.9,walkCap:300,markCap:50
});
export const TRACE_LIFE=R.traceLife;
const USE_WEAR={rest:.6,eat:.5,visit:.4,study:1,gather:1.2};
const wearOf=site=>site.life>0?Math.min(1.5,site.age/site.life+(site.wear||0)):0;
export const siteCondition=wearOf;
export const BODY_RADIUS={resident:R.residentRadius,ball:R.visitorRadius};
export const PET_RADIUS=R.noticeRadius;
// Real seconds of control after taking the ball, and the idle grace after the visitor's last input.
export const CONTROL=Object.freeze({start:R.possessTime,idle:R.possessIdle});
// Faces the world ball can make (number keys 1–6). Nearby residents answer with a face of their own.
export const EMOTES=Object.freeze({happy:'开心',wink:'眨眼',angry:'生气',surprised:'惊讶',sad:'难过',love:'爱心'});
// The world ball talks to ONE resident: the nearest one it is facing. That target answers with a face
// (and a small, random mood change); at most one bystander may glance over, quietly.
const EMOTE_TO={happy:'冲{n}笑了笑',wink:'朝{n}眨了眨眼',angry:'对{n}鼓起了脸',surprised:'在{n}面前吓了一跳',
  sad:'在{n}身边垂下了眼睛',love:'朝{n}冒出了爱心'};
const EMOTE_ALONE={happy:'笑了笑',wink:'眨了眨眼',angry:'鼓起了脸',surprised:'吓了一跳',sad:'垂下了眼睛',love:'冒出了爱心'};
const EMOTE_ANSWER={happy:'也跟着笑了',love:'害羞地回了个爱心',surprised:'吓得睁大了眼睛',sad:'难过起来',
  wink:'俏皮地回眨一只眼',angry:'也鼓起了脸',none:'没有理会',flee:'被吓得走开了'};
// Reply weights for the target, and the mood each (emote → reply) pair is worth (scaled by a random 0.5–1.5).
const EMOTE_WAVES={
  happy:[{kind:'happy',w:4},{kind:'love',w:1.4},{kind:'wink',w:.7},{kind:null,w:1.4}],
  wink:[{kind:'love',w:3},{kind:'happy',w:1.4},{kind:'wink',w:1},{kind:'surprised',w:.6},{kind:null,w:1.1}],
  love:[{kind:'love',w:3.4},{kind:'happy',w:1.8},{kind:'surprised',w:.5},{kind:null,w:1}],
  angry:[{kind:'surprised',w:3},{kind:'sad',w:1.7},{kind:'angry',w:.5},{kind:null,w:1.5}],
  surprised:[{kind:'surprised',w:3},{kind:'happy',w:1},{kind:null,w:1.6}],
  sad:[{kind:'sad',w:2.4},{kind:'love',w:2.2},{kind:null,w:1.5}]
};
const EMOTE_EFFECT={
  happy:{happy:.045,love:.055,wink:.03},wink:{love:.05,happy:.035,wink:.025},love:{love:.06,happy:.04,surprised:.01},
  angry:{surprised:-.04,sad:-.055,angry:-.03},surprised:{surprised:-.005,happy:.02},sad:{sad:-.025,love:.04}
};
const EMOTE_REACH=3.6;
const GUIDE_SHOW=2.4;
export const TICK_SECONDS=R.tick;
// 生存模式 milestones, in calendar seconds since the mode was chosen. The winter starts at its slow pace,
// SURVIVAL.rate world minutes per real second (the whole winter in about 15 real minutes); the player may
// speed it up with the survival steps in SURVIVAL.paces (慢 15 min · 中 12 · 快 10 · 最快 8). At the slow pace
// 「灯火还在」 is reachable after about 2.5 minutes and 「家里有余温」 after about 5–6.
// Round 14: survival is one pure winter of 8 real minutes at every player-chosen pace (慢 / 中 / 快 / 最快).
// The winter clock runs on real time (state.run.winter), so the pace only changes how fast the小球 themselves
// move and work — 「慢」 stays slow. 「自动」 lets the exhibition pace (and the idle hand-back) take over.
export const SURVIVAL=Object.freeze({rate:16,paces:Object.freeze([1,6,12,30]),winter:480,winterFrom:330,easy:89,easyActions:3,medium:190,mediumUntil:355});
// Round 23: unlimited-time 探索旅程 — 3 过往 stories as main quest + single-shot rotating emergency events as side crises.
export const JOURNEY=Object.freeze({firstEmergency:65,gapMin:85,gapMax:140,emergencyLimit:90,
 emergencies:Object.freeze(['fog','cold','ash_sick','lightning','drought'])});
export const LANTERN_COST=Object.freeze({wood:2,stone:1});
// Round 20 (13): 探索 endings. 0 过往 → 过路人; 1–2 → 走了一半的路 (a short film of the ones you saw); all 3 → 看见了他们的
// 过往 (the full film); all 3 with all six balls still here and in good spirits (mood ≥ FAMILY_MOOD on average, nobody
// sick or lost) → 一家人 (the film ends with everyone together).
export const FAMILY_MOOD=.55;
export function exploreEnding(state){
 const pasts=state.run?.pasts||[],done=pasts.filter(p=>p.done),names=done.map(p=>PASTS.find(d=>d.id===p.id)?.who).filter(Boolean);
 if(!done.length)return {id:'passerby',title:'过路人',description:'一段过往也没听完，你就离开了。世界球的背影，慢慢走远。'};
 if(done.length<pasts.length)return {id:'partial',title:'走了一半的路',description:'你听完了'+names.join('、')+'的过往，还有 '+(pasts.length-done.length)+' 段没来得及听。世界球带着这些回忆，继续上路。'};
 const rs=state.residents||[],mood=rs.length?rs.reduce((a,r)=>a+(r.mood??0),0)/rs.length:0;
 const together=rs.length>=6&&!(state.deceased||[]).length&&!rs.some(r=>r.sick||r.frozen||r.everFrozen||(r.lostUntil||0)>state.lifeElapsed);
 if(together&&mood>=FAMILY_MOOD)return {id:'family',title:'一家人',description:'三段过往都听完了，六个小球一个都没少，心情都很好。回忆电影的最后，大家挤在一起。'};
 return {id:'memory',title:'看见了他们的过往',description:'这一趟抽中的三段过往，都看完了。它们叠在一起，成了一部暖暖的回忆电影。'};
}
const EMERGENCY_EPILOGUE={
 fog:'「雾中迷途」大雾里有人走散过一阵。',
 cold:'「余寒未散」寒流吹得大家缩作一团。',
 ash_sick:'「灰尘的印记」碑脚的灰呛得大家咳嗽了一阵。',
 lightning:'「破损的屋檐」有座建筑破破烂烂地留着雷劈的痕迹。',
 drought:'「干裂的菜地」菜圃干裂了一片，收成变少了。'
};
const EMERGENCY_CARD_META={
 fog:{icon:'🌫️',title:'雾中迷途',text:'大雾里有人走散过一阵。',enTitle:'Lost in the Mist',enText:'Someone wandered astray in the thick fog.'},
 cold:{icon:'❄️',title:'余寒未散',text:'寒流吹得大家缩作一团。',enTitle:'Lingering Chill',enText:'A bitter cold snap left everyone shivering.'},
 ash_sick:{icon:'💨',title:'灰尘的印记',text:'碑脚的灰呛得大家咳嗽了一阵。',enTitle:'Mark of Ash',enText:'Monolith dust lingered in the island air.'},
 lightning:{icon:'🏚️',title:'破损的屋檐',text:'有座建筑破破烂烂地留着雷劈的痕迹。',enTitle:'Scarred Roof',enText:'A lightning-struck building stayed battered.'},
 drought:{icon:'🥀',title:'干裂的菜地',text:'菜圃干裂了一片，收成变少了。',enTitle:'Parched Soil',enText:'The garden dried out and yielded less.'}
};
export function journeyEnding(state){
 const base=exploreEnding(state);
 const solved=state.run?.emergenciesSolved||0;
 const failed=state.run?.emergenciesFailed||[];
 const parts=[base.description];
 const epilogueCards=[];
 if(failed.length){
  for(const k of failed){
   if(EMERGENCY_EPILOGUE[k])parts.push(EMERGENCY_EPILOGUE[k]);
   if(EMERGENCY_CARD_META[k])epilogueCards.push({kind:k,positive:false,...EMERGENCY_CARD_META[k]});
  }
 }else if(solved>0){
  parts.push('「岛屿守护者」每一次突发危机（共 '+solved+' 次）都被你稳稳接住了。');
  epilogueCards.push({kind:'guardian',positive:true,icon:'🛡️',title:'岛屿守护者',text:'每一次突发危机（共 '+solved+' 次）都被你稳稳接住了。',enTitle:'Island Guardian',enText:'You steadied the island through every crisis ('+solved+' resolved).'});
 }
 if((state.energy?.pollution||0)>=.15){
  parts.push('巨碑暖过大家，碑脚也落了一层淡淡的灰。');
  epilogueCards.push({kind:'ash_trace',positive:false,icon:'🪨',title:'微暖的灰烬',text:'巨碑暖过大家，碑脚也落了一层淡淡的灰。',enTitle:'Warm Ash',enText:'The Monolith kept everyone warm, leaving soft ash at its feet.'});
 }
 return {...base,mainDesc:base.description,description:parts.join(' '),tags:failed.length?failed:['guardian'],epilogueCards};
}
export const ENDINGS16=Object.freeze({
 life:{id:'life',title:'冬末的生活',description:'大家围着篝火坐在一起，脸上都是开心的笑。'},
 lamp:{id:'lamp',title:'灯火还在',description:'剩下的小球互相看了看，蹭了蹭对方。那盏小灯还亮着。'},
 out:{id:'out',title:'灯灭了',description:'灯慢慢暗下去，雪落下来。这里没有了生机。'}
});
export const SURVIVAL_ENDINGS={
 1:{id:'tier1',title:'灯火还在',description:'你来过，至少还有小球在。这一趟有头有尾：灯还亮着。'},
 2:{id:'tier2',title:'家里有余温',description:'日子过得去：大家大体吃上了饭，也靠近过巨碑取暖。也许灰多一点、有人冻过一阵，但家里还有余温。'},
 3:{id:'tier3',title:'冬末的生活',description:'全员活到了冬末。灰没有压过村子，严寒也没有压过大家。'},
 4:{id:'tier4',title:'被记住的冬天',description:'巨碑暖而不太脏，天灾后有人修补，心情没有垮掉；你走过的路和留下的发现，都写进了这个冬天。'}
};
// name, hint, landmark, one-line flavour (shown when found), where it was found (for the 图鉴).
const RELICS=[['旧灯笼','矿脊附近好像有一点微光','ore','一盏旧油灯，玻璃上蒙着一层灰，摇一摇还有一点灯油。','矿脊附近'],
 ['小铃铛','果树下有什么在叮当响','tree','一枚小铜铃，挂在细绳上，风一吹就轻轻响。','果树下'],
 ['褪色的围巾','团团屋外边的草里有一角布','home','一条褪了色的小围巾，针脚细密，像是谁亲手织的。','团团屋外的草地'],
 ['石头小人','巨碑脚下好像有人堆过石头','monolith','几块圆石头叠成的小人，是小球们以前堆着玩的。','巨碑脚下']];
export const RELIC_INFO=Object.freeze(RELICS.map(([name,hint,near,flavor,where],i)=>({id:'relic-'+i,name,flavor,where})));
const mean=(xs,f)=>xs.length?xs.reduce((s,x)=>s+f(x),0)/xs.length:0;
// Progress bars for the HUD goal panel: each is 0–1. medium/good/great say whether a tier's conditions hold now.
export function survivalKpis(state){
 const all=state.residents.length+state.deceased.length||1,alive=state.residents.length/all;
 const warm=mean(state.residents,r=>1-Math.min(1,(r.chill||0)/.7));
 const food=state.residents.length?Math.min(1,state.resources.food/(state.residents.length*2)):0;
 const mood=mean(state.residents,r=>r.mood),fed=mean(state.residents,r=>r.satiety),dust=state.energy.pollution;
 const damaged=state.entities.filter(e=>e.damaged).length,run=state.run||{actions:0};
 const medium=state.residents.length>0&&state.deceased.length<=1&&state.resources.food>=state.residents.length&&fed>=.4&&state.energy.visits>=3&&run.actions>=10;
 const coldEach=state.energy.coldSeconds/all;
 const good=state.residents.length>0&&state.deceased.length===0&&dust<.6&&coldEach<235&&damaged===0;
 const struck=(state.run?.seen||[]).some(t=>['lightning','flood'].includes(t))||(state.stats.smashed||0)>0;
 const great=good&&dust<.4&&mood>=.55&&(!struck||(state.stats.repairs||0)>=1)&&((state.discoveries||[]).length>=3||state.tech.length>=1)&&(state.walk?.pts?.length||0)>=30;
 return {alive,warm,food,mood,fed,dust,medium,good,great,elapsed:state.elapsed-(state.run?.start||0)};
}
// Round 16 (B): 矿脊 — after the world ball picks stone, that ridge rests for a while (real seconds).
export const ORE_COOLDOWN=25;
export const LIGHT_WOOD=1;
export const LIT_SECONDS=75;
// ── Round 16 (D): 探索模式 — six 过往, three drawn per run. Each 过往 belongs to one resident; its 信物 appears
// only after the earlier beats, and the memory cutscene plays only after the 信物 is picked up.
export const FRAGMENT_IDS=Object.freeze(['frag-1','frag-2','frag-3','frag-4','frag-5','frag-6','frag-7','frag-8','frag-9','frag-10']);
const FRAGMENT_SPOTS=Object.freeze([
 {x:-8.8,z:-5.2},{x:8.5,z:-6.4},{x:-9.2,z:4.8},{x:9.4,z:3.6},{x:-3.8,z:-8.6},
 {x:4.6,z:8.2},{x:-7.6,z:8.4},{x:7.8,z:-1.4},{x:-1.8,z:9.2},{x:2.4,z:-9.1}
]);
function makeInitialGallery(){
 return {unlockedAvg:true,talked:false,collected:[],collectSeq:0,lastCollected:null,
  worldFragments:FRAGMENT_IDS.slice(0,6).map((id,i)=>({id,x:FRAGMENT_SPOTS[i].x,z:FRAGMENT_SPOTS[i].z}))};
}
function makeAverageNpc(){
 return {id:'average-npc',name:'小均',x:2.6,z:3.5,homeX:2.6,homeZ:3.5,targetX:2.6,targetZ:3.5,
  pauseUntil:0,heading:-0.6,phase:0,talked:false,talkIdx:0,lookAtUntil:0,hopAt:-10,
  emote:null,speech:null,hearts:null,pettedAt:-10};
}
export const KEEPSAKE_WORD='信物';
// Round 19: flower colours by hue (matches the diorama's petals) for 「采花（黄花）」; 打气 rests per ball for CHEER_AGAIN s.
export const FLOWER_NAMES=Object.freeze(['粉花','黄花','紫花','橙花']);
export const CHEER_AGAIN=45;
export const PASTS=Object.freeze([
 {id:'naituan',who:'奶团',title:'果树下的铃铛',item:'小铃铛',near:'tree',face:'happy',
  bubble:'奶团在果树下仰着头，像在等一个声音。对着它笑一笑？',
  story:'奶团笑了笑：「以前有个同伴，每次回来都会先摇一下矮枝上的小铃铛。后来它去了很远的地方，再也没回来，可我一直没拆掉铃铛。」',
  itemHint:'果树的矮枝下，地上有一点闪光：去找那枚小铃铛。',
  memory:['以前，同伴每次回来都会先摇一下矮枝上的小铃铛，再和奶团轻轻碰碰额头。','后来那个同伴去了很远的地方，再也没回来。','可奶团一直没拆掉铃铛——每次风吹响，它还是会抬头笑一下，像以前一样。'],sound:'bell'},
 {id:'xiaowu',who:'小雾',title:'矿脊的旧灯笼',item:'旧灯笼',near:'ore',
  bubble:'小雾蹲在矿脊边，比划着一盏灯的样子。去问问它。',
  story:'小雾小声说：「我其实很怕黑，晚上在矿脊总是提心吊胆。可后来每次天黑，总有人先一步来帮我把旧灯笼垫稳点亮。」带一份石料给它吧。',
  need:{kind:'stone',text:'把一份石料给小雾'},
  itemHint:'矿脊旁的地上有一点微光：去找那盏旧灯笼。',
  memory:['夜里的矿脊黑漆漆的，小雾其实很怕黑，缩在一旁不敢靠近。','可每次天黑，总有个同伴先一步来矿脊，搬块石头把歪掉的旧灯笼垫稳、点亮。','从那以后，只要看到那盏稳稳亮着的灯，小雾就不再怕黑了。'],sound:'light'},
 {id:'taotao',who:'桃桃',title:'埋在雪下的种子',item:'一颗种子',near:'garden',face:'happy',
  bubble:'桃桃用脚尖拨着菜圃边的土，像在找埋着的东西。对着它笑一笑？',
  story:'桃桃抬起头：「那年大雪把菜圃埋得什么都不剩，我饿着肚子，还是把手里最后一颗种子埋进了雪下的土里。」',
  itemHint:'菜圃边的土里有一点闪光：去找桃桃埋下的那颗种子。',
  memory:['那年大雪把菜圃埋得什么都不剩，桃桃饿得垂下了眼，手里只剩最后一颗种子。','它还是在雪里挖了个小坑，把种子埋进去、用小手轻轻拍平。','等雪停了，土里冒出一点嫩绿，大家围过来看——冬天终于有了盼头。'],sound:'chime'},
 {id:'doudou',who:'豆豆',title:'木工坊里的雾',item:'小灯',near:'workshop',tech:'lanterns',face:'happy',
  bubble:'豆豆在木工坊门口张望。对着它笑一笑？',
  story:'豆豆说：「小时候我在大雾里迷过路，是木工坊门口的一盏小灯照亮了回家的路。现在，我也想成为替大家点灯的人。」',
  itemHint:'木工坊门口有一点闪光：去找豆豆的那盏小灯。',
  memory:['很小的时候，豆豆在浓雾里迷过路，吓得不敢动，直到木工坊门口远远亮起一盏不知谁点的小灯。','雾退开一块，小球们顺着那点光走回了木工坊。','现在雾又来了，豆豆做出了雾灯：「以前总觉得会有人替我们照亮路；现在，我也想成为那个替大家点灯的人。」'],sound:'light'},
 {id:'dengxin',who:'灯芯',title:'团团屋外的草帽',item:'草帽',near:'home',
  bubble:'灯芯坐在团团屋外，腿上放着一圈草。去问问它。',
  story:'灯芯说：「我整天忙着给大家修屋子，从来没给自己留过东西。那天编草帽时，有人递来一朵小花插在帽檐上。」去花丛摘一朵小花送给灯芯吧。',
  need:{kind:'flower',text:'去采一朵花（按 E「采花」），再按 E「送花（灯芯）」'},
  itemHint:'团团屋外的草里有一点闪光：去找那顶草帽。',
  memory:['灯芯整天忙着帮大家修屋子，从来没给自己留过什么东西。那天它在团团屋外，安静地编起一顶草帽。','编到一半，有人轻轻递来一朵小花，正好插在帽檐上。','灯芯戴上草帽笑了——那是它第一次收到只属于自己的小礼物。'],sound:'chime'},
 {id:'baizhi',who:'白芷',title:'巨碑脚下的石头小人',item:'石头小人',near:'monolith',face:'sad',
  bubble:'白芷在巨碑脚下轻轻叹气，有点失落。对它做个「难过」的表情（按 5）？',
  story:'白芷低声说：「天暖后大家都跑去玩了，可巨碑不只是取暖的工具，更是大家的伙伴。我想堆一个石头小人陪着它。」从矿脊搬一份石料放到巨碑脚下吧。',
  need:{kind:'stone',text:'把一份石料放到巨碑脚下'},
  itemHint:'巨碑脚下有一点闪光：去看看那个石头小人。',
  memory:['天冷时大家总围着巨碑取暖，可一到天暖，大家就各自跑去玩了。','白芷看着空荡荡的碑脚有点失落——在它眼里，巨碑不只是取暖的工具，更是大家的伙伴。','于是它一块一块堆了个石头小人，解下自己的围巾系上：「别人都去玩了也没关系，至少石头小人会一直留在这儿陪着你。」'],sound:'stone'}
]);
// ── Round 16 (E): survival crises. Times are real seconds since the survival winter began (lifeElapsed). ──
export const CRISIS=Object.freeze({snapAt:180,snapLength:40,snapCold:.3,sickAt:300,sickHealth:.25,
 sickColdPerMin:.15,sickWarmPerMin:.10,contagionNear:1.6,contagionSeconds:15,contagionChance:.5,
 coldWarmth:.55,coldHealthPerMin:.10,storeHealthPerMin:.03,sickCure:.6});
// ── Round 17: more pressure in the 8-minute winter, and a little luck in what each action does. ──
// Times are real seconds since the survival winter began. v16 rules stay: 寒流 at minute 3, the first sickness at
// minute 5, contagion has no cap, the only cure is warmth. New: a stronger 暴风雪 at minute 6, two scheduled 大雾,
// a sick ball no longer walks to warmth by itself (the world ball has to 陪它去暖和的地方), staying out in a cold
// wave can make a ball sick, and cold hurts 健康 faster.
// Round 19 (雾): how thick a fog is depends on the mode. 探索: rare and light (you can still see your tasks, no
// blind smashes); 生存 简单: medium; 生存 困难: the old thick fog. 1 = the round-18 fog.
export const FOG19=Object.freeze({explore:.32,easy:.6,hard:1.05,
 // a fog this thin or thinner never hides what is under a drop (no blind smash) and nobody gets lost in it
 blindFrom:.5,
 // 探索: one light fog per trip (window on the explore clock) and fog is rarely the random weather
 exploreFogs:Object.freeze([[300,480,45]]),exploreFogShare:.12,
 // 扫雾 at the 巨碑 during a fog: it looks clear for sweepSeconds, then — 你以为你扫掉了，实则不是 — one of:
 // really gone (clear), rolls back thicker (back), or clears only round the 巨碑 and drifts thicker elsewhere (drift).
 sweepSeconds:12,sweepOdds:Object.freeze({clear:.35,back:.4,drift:.25}),sweepOddsLantern:Object.freeze({clear:.6,back:.25,drift:.15}),
 backThicker:1.55,driftNear:11,driftExtra:.3,maxStrength:1.45});
// Round 19 (强制建造): 生存 needs a second 团团屋 standing before the 暴风雪, or there is not room for everyone.
export const SHELTER19=Object.freeze({homes:2,mood:.1,reward:.08});
// Strength of the fog at a point (0 = none). The camera follows the world ball, so the ball's point is what you see.
export function fogStrengthAt(state,p){
 const w=state?.weather;if(w?.kind!=='fog')return 0;
 let s=w.strength??1;
 const sw=w.sweep;
 if(sw){const age=(state.lifeElapsed??0)-sw.at;
  if(age<(sw.len??FOG19.sweepSeconds)||sw.outcome==='clear')s*=.18;
  else if(sw.outcome==='back')s=Math.min(FOG19.maxStrength,s*FOG19.backThicker);
  else if(sw.outcome==='drift')s=p&&Math.hypot(p.x-sw.x,p.z-sw.z)<FOG19.driftNear?s*.15:Math.min(FOG19.maxStrength,s+FOG19.driftExtra);}
 return s;
}
// Round 20 (O): the 暴风雪 is the end of winter — 冬末暴风雪 — the last minute; get through it and winter is over.
export const CRISIS17=Object.freeze({blizzardAt:420,blizzardLength:60,blizzardCold:.45,
 // 大雾 (round 17, user: 多出现): 3 fog spells per winter, each at a random moment inside its window [from, to, length]
 // (winter seconds), plus a 35% chance of a 4th short one near the end. Explore: 3 windows on the explore clock.
 fogs:Object.freeze([[55,100,70],[190,240,75],[300,345,60]]),fogExtra:Object.freeze([385,395,25]),fogExtraChance:.35,
 exploreFogs:Object.freeze([[90,180,70],[300,420,70],[540,660,65]]),exploreFogShare:.45,
 // In fog a ball outside may get lost (wanders off for lostSeconds); 雾灯 makes it much rarer. At most lostMax per fog.
 lostChance:.05,lostLantern:.015,lostSeconds:40,lostMax:1,followSeconds:90,
 catchSeconds:20,catchChance:.35,catchWarmth:.3,escortSeconds:60,escortRefuse:.25,escortRetry:4,
 waterMin:.08,waterMax:.24,cheerMin:8,cheerMax:16,flowerMin:.03,flowerMax:.08});
// Round 17: 生存 difficulty, one table so it is easy to tune. 困难 = the round-17 pressure (warm only in the house
// or the drawn ring round a lit 巨碑). 简单 = a wider warm ring, slower health loss, weaker contagion, fewer balls
// lost in fog and no surprise 4th fog. Explore always uses the 困难 ring (it has no cold).
export const DIFFICULTY=Object.freeze({
 easy:Object.freeze({id:'easy',label:'简单',winterPace:1.6,warmRing:10.5,healthLoss:.38,contagion:.5,catchChance:.2,lost:.5,fogExtraChance:0}),
 hard:Object.freeze({id:'hard',label:'困难',winterPace:1,warmRing:6.5,healthLoss:1,contagion:1,catchChance:.35,lost:1,fogExtraChance:.6})});
export const DEFAULT_DIFFICULTY='easy';
// Round 20 (F): 简单 = a 5-minute winter, 困难 = 8 minutes (at 「慢」). The rules stay in winter seconds (0…480);
// 简单 just runs that clock 1.6× faster (and its health loss is scaled down to match). winterTime() turns winter
// seconds into the real seconds shown on screen.
export const isJourneyWinter=state=>false;
export const hasWinter=state=>state?.run?.mode==='survival';
export const hasPasts=state=>!!(state?.run&&['explore','journey'].includes(state.run.mode)&&Array.isArray(state.run.pasts));
export function activePast(state){
 if(!hasPasts(state))return null;
 return state.run.pasts.find(p=>!p.done)||null;
}
function isStoryEligible(state,p){
 if(!p||p.done)return false;
 if(state.run?.mode==='journey')return activePast(state)?.id===p.id;
 return true;
}
export function winterPace(state){return difficultyOf(state).winterPace||1;}
export function winterTime(state,sec){return sec/winterPace(state);}
export function winterMinutes(id){return Math.round(SURVIVAL.winter/(DIFFICULTY[id]?.winterPace||1)/60);}
export function difficultyOf(state){return (state?.run?.mode==='survival'||state?.run?.mode==='journey')?(DIFFICULTY[state.run.difficulty]||DIFFICULTY[DEFAULT_DIFFICULTY]):DIFFICULTY.hard;}
export function warmRing(state){return hasWinter(state)?difficultyOf(state).warmRing:8;}
// Round 17 (速度 bug): the winter clock now follows the chosen speed. 慢 = real time (8 real minutes), 中 ×2,
// 快 ×3, 最快 ×5. The countdown, 寒流 / 生病 / 暴风雪 / 大雾 and the end of winter all run on this one clock,
// which is the calendar itself (state.elapsed), so they always stay in step with each other.
export const WINTER_PACE=Object.freeze([[1,1],[6,2],[12,3],[30,5]]);
export function winterSpeed(rate){
 if(!(rate>WINTER_PACE[0][0]))return 1;
 for(let i=1;i<WINTER_PACE.length;i++){const [r1,m1]=WINTER_PACE[i],[r0,m0]=WINTER_PACE[i-1];if(rate<=r1)return m0+(m1-m0)*(rate-r0)/(r1-r0);}
 return WINTER_PACE.at(-1)[1];
}
// Winter seconds since the survival winter began (= real seconds at 慢).
export function survivalReal(state){const run=state.run;if(!hasWinter(state))return run?.mode==='journey'&&run.winterOver?JOURNEY.winter:0;const total=run.mode==='journey'?JOURNEY.winter:SURVIVAL.winter,from=run.mode==='journey'?JOURNEY.winterFrom:SURVIVAL.winterFrom;return Math.max(0,(state.elapsed-(run.start??from))*total/(ROUND_SECONDS-from));}
export function coldSnapOn(state){const t=survivalReal(state);return t>=CRISIS.snapAt&&t<CRISIS.snapAt+CRISIS.snapLength;}
export function blizzardOn(state){const t=survivalReal(state);return t>=CRISIS17.blizzardAt&&t<CRISIS17.blizzardAt+CRISIS17.blizzardLength;}
// The cold wave going on now (寒流 / 暴风雪), with its extra cold and the seconds left, or null.
export function coldWave(state){
 if(!hasWinter(state)||state.practice)return null;
 const t=survivalReal(state);
 if(coldSnapOn(state))return {kind:'snap',name:'寒流',cold:CRISIS.snapCold,left:CRISIS.snapAt+CRISIS.snapLength-t};
 if(blizzardOn(state))return {kind:'blizzard',name:'暴风雪',cold:CRISIS17.blizzardCold,left:CRISIS17.blizzardAt+CRISIS17.blizzardLength-t};
 return null;
}
const mmss=sec=>Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0');
// The fog plan for this winter: [at, length, windowFrom, windowTo], drawn once per run (seeded), then fixed.
export function survivalFogPlan(state){
 const run=state.run;if(!run)return [];
 if(!run.fogPlan){
  const rnd=seededUnit((run.seed??state.seed??1)*7919+(run.startLife??0));
  if(run.mode==='journey'){
   const wins=run.difficulty==='easy'?JOURNEY.fogsEasy:JOURNEY.fogsHard;
   const plan=wins.map(([a,b,len])=>[a+rnd()*(b-a),len,a,b]);
   const [a,b,len]=JOURNEY.fogExtra;if(rnd()<difficultyOf(state).fogExtraChance)plan.push([a+rnd()*(b-a),len,a,b]);
   run.fogPlan=plan;
  }else{
   // Round 19: 简单 has two (medium) fogs, 困难 three thick ones (+ a possible 4th).
   const plan=CRISIS17.fogs.slice(0,run.difficulty==='easy'?2:3).map(([a,b,len])=>[a+rnd()*(b-a),len,a,b]);
   const [a,b,len]=CRISIS17.fogExtra;if(rnd()<difficultyOf(state).fogExtraChance)plan.push([a+rnd()*(b-a),len,a,b]);
   run.fogPlan=plan;
  }
 }
 return run.fogPlan;
}
function seededUnit(seed){let x=(Math.floor(Math.abs(seed))%2147483646)+1;return ()=>(x=x*16807%2147483647)/2147483647;}
// What is coming next in this winter (for the 主线 bubble's 预告), soonest first.
export function survivalForecast(state){
 if(!hasWinter(state)||state.practice)return [];
 const t=survivalReal(state),out=[];
 const add=(at,name,what)=>{if(at>t)out.push({at,in:at-t,name,what});};
 add(CRISIS.snapAt,'寒流','屋外会更冷 '+Math.round(winterTime(state,CRISIS.snapLength))+' 秒');
 add(CRISIS.sickAt,'有小球会生病','病了要靠暖和才会好');
 add(CRISIS17.blizzardAt,'冬末暴风雪','最后 '+Math.round(winterTime(state,CRISIS17.blizzardLength))+' 秒，屋外非常冷 · 撑过去，冬天就结束了');
 // Fog times are random inside their windows, so the 预告 only gives the window, never the exact moment.
 const fired=state.run.crisis?.fogs||[];
 survivalFogPlan(state).forEach(([at,len,from,to],i)=>{if(fired.includes(i)||to<=t)return;
  out.push({at:Math.max(from,t),in:Math.max(0,from-t),name:'大雾',what:(from<=t?'随时可能来':'时间不定，在 '+mmss(winterTime(state,from))+'–'+mmss(winterTime(state,to))+' 之间')+' · 约 '+Math.round(winterTime(state,len))+' 秒',fuzzy:true});});
 return out.sort((a,b)=>a.at-b.at);
}
// Round 14: 健康（全岛）— one number for the whole 小球生态圈. Body health is each resident's 生命; a low mood
// (心理健康) slowly wears the body down, so the overall value also reflects mood. Three plain parts for the fold-out.
export function colonyHealth(state){
 const rs=state.residents;
 const body=rs.length?mean(rs,r=>r.health??1):0;
 const mood=rs.length?mean(rs,r=>r.mood??.5):0;
 const warm=rs.length?mean(rs,r=>1-Math.min(1,(r.chill||0)/.7)):0;
 const health=unit(body*(.7+.3*mood));
 return {health,body,mood,warm};
}
export function exploreProgress(state){
 const run=state.run||{places:[],seen:[],found:[],relics:[]};
 const parts={codex:Math.min(1,(state.discoveries||[]).length/10),places:Math.min(1,run.places.length/8),
  events:Math.min(1,run.seen.length/6),relics:run.relics.length?run.found.length/run.relics.length:0};
 return {...parts,done:(parts.codex+parts.places+parts.events+parts.relics)/4,
  next:run.relics.find(r=>!run.found.includes(r.id))?.hint||null};
}
const priorPoses=new WeakMap();
export function previousPose(actor){return priorPoses.get(actor);}
function recordPose(actor){
 let record=priorPoses.get(actor);
 if(!record){record={};priorPoses.set(actor,record);}
 record.x=actor.x;record.z=actor.z;record.heading=actor.heading;
}
const JOB={
 wander:'散步',eat:'去吃饭',rest:'回家休息',camp:'在树下小憩',
 gather:'采集',deliver:'运回物资',build:'营造',salvage:'拆解旧址',
 repair:'翻修房屋',mend:'修补被天气弄坏的地方',shelter:'回屋躲雨',study:'在作坊研究（知识 +1）',visit:'拜访邻居',startle:'循声张望',warm:'到碑旁暖一暖',service:'到碑底装滤料'
};
export const CHAPTERS=[
 {id:'autumn',season:'暮秋',due:120,title:'日照渐短',description:'天黑得越来越早。屋子、果树和石料堆之间，居民还在走各自熟悉的路。',cold:.12,nextCold:.40},
 {id:'frost',season:'初霜',due:330,title:'第一次结霜',description:'路上开始消耗更多体力。碑旁还有余温时，疲惫的居民会自己选择去取暖，或回离得更近的家。',cold:.40,nextCold:.83},
 {id:'deepWinter',season:'深冬',due:600,title:'长夜',description:'越靠近巨碑，出门的人越容易暖和起来。碑底排出的灰也落在同一片土地上。',cold:.83,nextCold:1},
 {id:'thaw',season:'冬末',due:900,title:'向阳处融雪',description:'日照渐长。落灰的土地恢复得慢，果树和菜圃依各自的位置重新生长。',cold:1,nextCold:.22}
];
const INITIAL = [
 ['home',-6,3,36],['workshop',0,-6,158],
 ['garden',8,-3,50],['tree',-12,-6],['tree',-8,-10],['tree',11,5],
 ['ore',9,-7],['ore',-11,8],['grazer',-2,10],['monolith',5,6]
];
const PEOPLE=[
 ['奶团',0xffe8bf,'wood',1.02],['小雾',0xb9dcd9,'stone',.94],['桃桃',0xf2bcae,'food',1.07],
 ['豆豆',0xbfd291,'study',.96],['灯芯',0xf2ce8c,'build',1.04],['白芷',0xd9cbe5,'visit',.93]
];
const TRAVELERS=[['茴香',0xacdbb3,'food',.97],['阿栗',0xdbaf86,'wood',1.05],['山岚',0xbac6e7,'study',.94]];
const HOUSEHOLDS=[...PEOPLE,...TRAVELERS];
export const SHAPES={
 round:['tree','grazer','garden'],long:['ore','tree','workshop'],block:['home','tree','ore'],monolith:['monolith']
};
const COMMONS={x:0,z:0,radius:.35};
const RESOURCE_NAMES={wood:'木料',food:'食物',stone:'石料'};
const SHOT_AGE=6;
// A plain-language line for the event close-up: who is in the frame, and what they are doing.
export function describeShot(state,subject,event){
  if(state.ended&&state.ending)return state.ending.title;
  // Ignore control-handoff notices: they linger after the shot has already moved on.
  if(event?.text&&!/^世界球(停下脚步|重新随|抱稳物资)/.test(event.text))return String(event.text).split('。')[0].trim();
  if(!subject)return '';
  if(subject===state.ball||('possessed' in subject&&!subject.name)){
    const b=state.ball;
    if(b.cargo)return '世界球正把'+RESOURCE_NAMES[b.cargo.kind]+'往回送';
    if(b.possessed>0)return '有人正在操控世界球';
    return '世界球正在岛上走动';
  }
  if(subject.kind&&KINDS[subject.kind]&&!subject.name){
    const around=state.residents.filter(r=>Math.hypot(r.x-subject.x,r.z-subject.z)<(subject.radius||2)+1.2);
    if(around.length)return around.map(r=>r.name).join('、')+'在'+KINDS[subject.kind].name+'旁';
    return KINDS[subject.kind].name;
  }
  const name=subject.name;if(!name)return '';
  const site=state.entities.find(e=>e.id===subject.job?.siteId);
  const built=KINDS[subject.job?.kind]?.name;
  const siteName=site?KINDS[site.kind].name:built;
  const act=subject.activity;
  if(act==='warm'){
    const peers=state.residents.filter(r=>r!==subject&&r.activity==='warm'&&
      ((subject.job?.siteId&&r.job?.siteId===subject.job.siteId)||Math.hypot(r.x-subject.x,r.z-subject.z)<1.8));
    if(peers.length)return name+'和'+peers.map(r=>r.name).join('、')+'靠在一起取暖';
    return name+'正在碑旁取暖';
  }
  if(act==='salvage'){
    const what=siteName||'建筑',why=subject.job?.reason;
    if(why==='idle')return name+'正在拆掉没人用的'+what;
    if(why==='grumpy')return name+'心情不好，正在拆旧'+what+'出气';
    return name+'正在拆掉旧'+what;
  }
  if(act==='build')return name+'正在搭建'+(siteName||'新建筑');
  if(act==='repair')return name+'正在翻修'+(siteName||'房屋');
  if(act==='mend')return name+'正在修补被'+(site?.damaged?.kind==='burnt'?'雷劈坏':'水淹坏')+'的'+(siteName||'地方');
  if(act==='rest'&&subject.job?.label==='回屋躲雨')return name+'跑回屋里躲雨';
  if(act==='gather'){
    const verb=subject.job?.resource==='wood'?'取木':subject.job?.resource==='stone'?'采石':site?.kind==='grazer'?'照料苔兽':'采收';
    return name+'正在'+(siteName?'从'+siteName:'')+verb;
  }
  if(act==='deliver')return name+'正在把'+(subject.cargo?RESOURCE_NAMES[subject.cargo.kind]:'物资')+'运回公仓';
  if(act==='service')return name+'正在给巨碑换滤料';
  if(act==='study')return name+'正在作坊里研究';
  if(act==='eat')return name+'正在吃饭';
  if(act==='rest')return name+'正在屋里休息';
  if(act==='camp')return name+'正在树下小憩';
  if(act==='visit')return name+'正在拜访邻居';
  if(act==='startle')return name+'被一声响动惊得抬起了头';
  if(subject.task)return name+'正在'+subject.task.replace(/^去/,'');
  return name+'正在活动';
}
export function noteworthyShot(state){
  if(state.ended&&state.ending)return {text:state.ending.title,event:null,subject:null};
  const fresh=state.events.filter(e=>e.round===state.round&&state.elapsed-e.time<=SHOT_AGE&&!/^世界球(停下脚步|重新随|抱稳物资)/.test(e.text||''));
  const score=e=>e.weight-(state.elapsed-e.time)*.55;
  const event=fresh.reduce((best,e)=>!best||score(e)>=score(best)?e:best,null);
  let subject=null;
  if(event)subject=state.residents.find(p=>p.id===event.subject)||state.entities.find(e=>e.id===event.subject)||event;
  else{
    const busy=state.residents.filter(p=>p.cargo||['build','salvage','repair','gather','visit','warm','service','eat','rest'].includes(p.activity));
    subject=busy[0]||state.residents[0]||state.ball;
  }
  return {text:describeShot(state,subject,event),event,subject};
}

const HAND_REACH=1.45, HAND_RADIUS=.09;
const DEATH_CAUSES={hunger:'长期饥饿',cold:'持续受冻',pollution:'长期吸入落灰'};
const PICKUP={gatherWood:'wood',gatherFood:'food',gatherStone:'stone'};
// Doorways, beds and work surfaces measured from the centered, uniformly scaled GLBs.
const BED_ROWS=[1.47,.18,-1.11,-2.39];
export function furniturePassage(site,x,z,r=RESIDENT_RADIUS){
 const lx=x-site.x,lz=z-site.z;
 if(site.kind==='home'){
  if(Math.abs(lx)<1.01-r&&lz>=-2.79+r)return true;
  return Math.abs(lx)<2.42-r&&BED_ROWS.some(row=>Math.abs(lz-row)<.70-r);
 }
 if(site.kind==='workshop')return Math.abs(lx+.16)<1.02-r&&lz>=-.79+r;
 if(site.kind==='garden')return Math.abs(lx+.20)<.94-r&&lz>=-.51+r;
 return false;
}
// Rectangular GLB foundations and round natural sites use their measured shapes.
function footprintsOverlap(a,b,clearance){
 const first=KINDS[a.kind],second=KINDS[b.kind];
 const dx=Math.abs(a.x-b.x)-(first?.width||0)/2-(second?.width||0)/2;
 const dz=Math.abs(a.z-b.z)-(first?.depth||0)/2-(second?.depth||0)/2;
 const margin=clearance+(first?.width?0:a.radius)+(second?.width?0:b.radius);
 return dx<=0&&dz<=0||Math.hypot(Math.max(0,dx),Math.max(0,dz))<margin;
}
function doorstep(site){
 return {x:site.x+(site.kind==='garden'?-.21:0),z:site.z+KINDS[site.kind].depth/2+R.interactionGap,radius:RESIDENT_RADIUS};
}
const TAU=2*Math.PI;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const unit=n=>clamp(n,0,1);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bounded=(n,lo,hi,r)=>clamp(n,lo+r,hi-r);
// A building smashed in the fog stands as a ruin until it is rebuilt; it cannot be used meanwhile.
const active=site=>!site.depleted&&site.damaged?.kind!=='smashed'&&(site.life===0||site.age<site.life);
// How far the world ball can see in fog (the 投放 map hides buildings further away than this).
export function fogSight(state){
 if(state.weather?.kind!=='fog')return Infinity;
 // Round 19: thinner fog, further sight (light 探索 fog ≈ 12 m; thick 困难 fog ≈ 4 m; 雾灯 ×1.6).
 const s=Math.max(.05,fogStrengthAt(state,state.ball)),lamp=state.tech.includes('lanterns')?R.lanternSight/R.fogSight:1;
 return Math.min(40,R.fogSight/s*lamp);
}
export const DAMAGE_WORD={burnt:'雷劈坏',flooded:'水淹坏',smashed:'砸成废墟'};
const SMASHABLE=['home','workshop','garden','tree'];
const knows=(state,id)=>state.tech.includes(id);
const finite=Number.isFinite;
const good=(message='')=>({ok:true,message});
const bad=message=>({ok:false,message});
const INITIAL_STATS={built:0,recycled:0,harvested:0,repairs:0,welcomed:0,withdrew:0,smashed:0,taken:0};
function chapterAt(seconds){
 const stage=CHAPTERS.findIndex(chapter=>seconds<chapter.due);
 return stage<0?CHAPTERS.length-1:stage;
}
export function siteExposure(monolith,point){
 if(!monolith)return 0;
 return unit(1-Math.max(0,distance(monolith,point)-monolith.radius)/BEACON_RADIUS);
}
export function beaconExposure(state,point,sources=state.entities){
 let coverage=0;
 for(const s of sources)if(s.kind==='monolith')coverage=Math.max(coverage,siteExposure(s,point));
 return coverage;
}
export function cropRegrowthFactor(state,site,sources){
 if(!['tree','garden'].includes(site.kind))return 1;
 const fallout=state.energy.pollution*(BACKGROUND_FALLOUT+(1-BACKGROUND_FALLOUT)*beaconExposure(state,site,sources));
 return (1-.32*state.energy.demand)*(1-.97*fallout);
}
function initialEnergy(){
 return {mode:'auto',running:false,warmth:.15,pollution:0,filter:0,demand:CHAPTERS[0].cold,
  coldSeconds:0,visits:0,runSeconds:0,cleaned:0};
}
function phaseRecord(state){
 return {...CHAPTERS[state.stage],initialVisits:state.energy.visits,initialCold:state.energy.coldSeconds};
}
function restoreState(snapshot){
 if(snapshot?.schema!==R.schema)return null;
 const whole=n=>Number.isSafeInteger(n)&&n>=0;
 const named=value=>typeof value==='string'&&value.length>0;
 const point=value=>value&&finite(value.x)&&finite(value.z)&&
  value.x>=BOUNDS.minX&&value.x<=BOUNDS.maxX&&value.z>=BOUNDS.minZ&&value.z<=BOUNDS.maxZ;
 const fraction=n=>finite(n)&&n>=0&&n<=1;
 const arrayOf=(xs,test)=>Array.isArray(xs)&&xs.every(test);
 const fromCatalog=(catalog,id)=>typeof id==='string'&&Object.hasOwn(catalog,id);
 const s=snapshot;
 const deceased=s.deceased===undefined?[]:s.deceased,extinct=s.ending?.id==='extinction';
 if(!whole(s.round)||s.round<1||!finite(s.elapsed)||s.elapsed<0||s.elapsed>ROUND_SECONDS||
   !whole(s.serial)||!whole(s.seed)||!whole(s.stage)||s.stage>=CHAPTERS.length||
   typeof s.ended!=='boolean'||s.ended!==(s.elapsed===ROUND_SECONDS||extinct||!!s.run?.finished)||
   !Object.keys(R.start).every(k=>whole(s.resources?.[k]))||
   !point(s.ball)||!arrayOf(s.tech,id=>TECH.some(t=>t.id===id))||
   !arrayOf(s.residents,p=>point(p)&&named(p.id)&&named(p.name)&&fraction(p.energy)&&fraction(p.mood))||
   !arrayOf(deceased,p=>point(p)&&named(p.id)&&named(p.name)&&finite(p.time)&&p.time>=0&&p.time<=(s.run?.winterOver?ROUND_SECONDS:s.elapsed)+1e-9&&fromCatalog(DEATH_CAUSES,p.cause))||
   extinct!==(s.residents.length===0)||extinct&&!deceased.length||
   !arrayOf(s.entities,e=>point(e)&&named(e.id)&&fromCatalog(KINDS,e.kind)&&finite(e.age)&&e.age>=0)||
   !arrayOf(s.events,e=>point(e)&&whole(e.id)&&named(e.text)&&whole(e.round)&&finite(e.time)&&finite(e.weight)))return null;
 const ids=[...s.residents,...deceased].map(p=>p.id);
 if(new Set(ids).size!==ids.length)return null;
 // Extinction can end the outgoing season on its very last tick, before a new season opens.
 const stage=extinct?s.stage:chapterAt(s.elapsed),e=s.energy;
 if(stage!==s.stage||s.elapsed<(CHAPTERS[stage-1]?.due??0)||s.elapsed>CHAPTERS[stage].due||
   s.goal?.id!==CHAPTERS[stage].id||!e||!['on','off','auto'].includes(e.mode)||
   typeof e.running!=='boolean'||![e.warmth,e.pollution,e.filter,e.demand].every(fraction)||
   ![e.visits,e.cleaned].every(whole)||![e.coldSeconds,e.runSeconds,s.goal.initialCold].every(n=>finite(n)&&n>=0)||
   !whole(s.goal.initialVisits)||!Array.isArray(s.chapters))return null;
 const copy=structuredClone(s);
 copy.deceased??=[];
 copy.lifeElapsed=finite(s.lifeElapsed)&&s.lifeElapsed>=0?s.lifeElapsed:s.elapsed;
 // Earlier saves timestamped reactions and movement using real seconds.
 copy.actionElapsed=finite(s.actionElapsed)&&s.actionElapsed>=0?s.actionElapsed:copy.lifeElapsed;
 copy.season=CHAPTERS[stage].season;
 copy.goal={...phaseRecord(copy),initialCold:s.goal.initialCold,initialVisits:s.goal.initialVisits};
 copy.priority=Object.hasOwn(R.priorities,s.priority)?s.priority:null;
 copy.ending=s.ended?s.ending:null;
 copy.summary=typeof copy.summary==='string'?copy.summary:'';
 copy.discoveries=arrayOf(copy.discoveries,named)?copy.discoveries:[];
 for(const prop of ['stats','roundStart']){
  copy[prop]=Object.fromEntries(Object.keys(INITIAL_STATS).map(k=>[k,whole(copy[prop]?.[k])?copy[prop][k]:0]));
 }
 copy.petAfter=finite(copy.petAfter)?copy.petAfter:0;
 copy.soundAfter=finite(copy.soundAfter)?copy.soundAfter:0;
 const run=s.run;
 copy.run=run&&['survival','explore'].includes(run.mode)&&finite(run.start)&&whole(run.tier)&&Array.isArray(run.places)&&Array.isArray(run.seen)&&Array.isArray(run.relics)?
  {...structuredClone(run),offer:run.offer&&whole(run.offer.tier)?{...run.offer}:null,actions:whole(run.actions)?run.actions:0}:null;
 delete copy.practice;
 for(const e of copy.entities){
  const def=KINDS[e.kind];
  e.radius=def.radius;e.life=def.life?(finite(e.life)&&e.life>0?e.life:def.life):0;
  e.capacity=def.capacity||0;e.stock=whole(e.stock)?Math.min(e.stock,e.capacity):e.capacity;
  e.regrowth=fraction(e.regrowth)?e.regrowth:0;e.heading=def.life?0:finite(e.heading)?e.heading:0;
  e.originX=finite(e.originX)?e.originX:e.x;e.originZ=finite(e.originZ)?e.originZ:e.z;
  e.wear=fraction(e.wear)?e.wear:0;e.usedAt=finite(e.usedAt)?e.usedAt:copy.lifeElapsed;
  e.coolAt=finite(e.coolAt)?e.coolAt:0;e.fx=null;if(typeof e.condemned!=='string')delete e.condemned;
  const pot=e.pot;
  e.pot=e.kind==='home'&&pot&&['cooking','ready'].includes(pot.state)&&whole(pot.amount)&&pot.amount>=1&&pot.amount<=2&&
   (pot.state==='cooking'?finite(pot.readyAt)&&whole(pot.fuel):['great','ok','burnt'].includes(pot.quality))?
   {...pot}:null;
 }
 copy.demolishAfter=finite(s.demolishAfter)?s.demolishAfter:0;
 const w=s.weather;
 copy.weather=w&&['rain','storm','flood','fog'].includes(w.kind)&&finite(w.until)&&w.until>s.elapsed&&whole(w.id)?{...w}:null;
 copy.weatherAfter=finite(s.weatherAfter)?s.weatherAfter:0;copy.weatherSerial=whole(s.weatherSerial)?s.weatherSerial:0;
 for(const e of copy.entities){if(e.damaged&&['burnt','flooded','smashed'].includes(e.damaged.kind))e.damaged={kind:e.damaged.kind,at:finite(e.damaged.at)?e.damaged.at:0};else delete e.damaged;}
 const traceOk=t=>t&&point(t)&&named(t.id)&&Object.hasOwn(R.traceLife,t.kind)&&finite(t.at)&&
   (t.kind!=='drop'||fromCatalog(R.priorities,t.res)&&whole(t.amount)&&t.amount>=1);
 copy.traces=Array.isArray(s.traces)?s.traces.filter(traceOk).slice(-22):[];
 // The trail of the world ball while a person steers it: sampled points [x, z, mood%] and small marks [x, z, type, hue].
 const walk=s.walk,tidy=Array.isArray(walk?.pts)&&Array.isArray(walk?.marks);
 copy.walk={seed:tidy&&whole(walk.seed)?walk.seed:(copy.seed^0x9e3779b9)>>>0,step:tidy&&finite(walk.step)&&walk.step>=R.walkSpacing?Math.min(walk.step,12):R.walkSpacing,gap:0,
  pts:tidy?walk.pts.filter(p=>Array.isArray(p)&&p.length>=3&&p.slice(0,3).every(finite)).slice(-R.walkCap).map(p=>[+p[0],+p[1],Math.max(0,Math.min(100,Math.round(p[2])))]):[],
  marks:tidy?walk.marks.filter(m=>Array.isArray(m)&&m.length>=4&&finite(m[0])&&finite(m[1])&&['flower','act','face','pet'].includes(m[2])&&finite(m[3])).slice(-R.markCap).map(m=>[+m[0],+m[1],m[2],+m[3]]):[]};
 const sources=copy.entities.filter(site=>site.kind==='monolith');
 for(const site of sources)if(!fraction(site.filter))site.filter=copy.energy.filter/sources.length;
 copy.energy.filter=sources.length?sources.reduce((sum,site)=>sum+site.filter,0)/sources.length:0;
 for(const [i,p] of copy.residents.entries()){
  const model=HOUSEHOLDS.find(([name])=>name===p.name)||PEOPLE[i%PEOPLE.length];
  p.preference=model[2];p.pace=model[3];p.color=whole(p.color)?p.color:model[1];p.heading=finite(p.heading)?p.heading:0;
  p.satiety=fraction(p.satiety)?p.satiety:.65;
  p.acted=whole(p.acted)?p.acted:0;p.steps=finite(p.steps)?p.steps:0;
  p.encouragedUntil=finite(p.encouragedUntil)?p.encouragedUntil:0;
  p.attendedAt=finite(p.attendedAt)?p.attendedAt:-R.observerCooldown;
  if(!p.reaction||!point(p.reaction)||!finite(p.reaction.until)||p.reaction.until<=copy.actionElapsed)p.reaction=null;
  if(!p.cargo||!fromCatalog(R.priorities,p.cargo.kind)||!whole(p.cargo.amount)||p.cargo.amount===0)p.cargo=null;
  const job=p.job;
  if(!job||!fromCatalog(JOB,job.activity)||!point(job.dest)||!finite(job.remaining)||
    job.activity==='build'&&(!fromCatalog(KINDS,job.kind)||!KINDS[job.kind].life||!point(job.spot))||
    job.activity==='gather'&&!fromCatalog(R.priorities,job.resource))p.job=null;
  p.activity=p.job?.activity||'wander';p.task=p.job?.label||JOB[p.activity];
  p.warmVisits=whole(p.warmVisits)?p.warmVisits:0;
  p.strain=fraction(p.strain)?p.strain:0;p.health=fraction(p.health)?p.health:1;
  p.harm=Object.fromEntries(Object.keys(DEATH_CAUSES).map(cause=>[cause,
   finite(p.harm?.[cause])&&p.harm[cause]>=0?p.harm[cause]:0]));
  p.threat=fromCatalog(DEATH_CAUSES,p.threat)?p.threat:null;p.recovering=!!p.recovering;
  p.ailing=!!p.ailing&&(p.strain>R.recoveredStrain||p.health<1);
 }
 copy.ball.heading=finite(copy.ball.heading)?copy.ball.heading:0;
 copy.ball.mood=fraction(copy.ball.mood)?copy.ball.mood:R.moodBase;
 copy.ball.energy=fraction(copy.ball.energy)?copy.ball.energy:1;
 const parcel=copy.ball.cargo;
 copy.ball.cargo=parcel&&fromCatalog(RESOURCE_NAMES,parcel.kind)&&whole(parcel.amount)&&
   parcel.amount>=1&&parcel.amount<=2?{kind:parcel.kind,amount:parcel.amount}:null;
 copy.ball.lastAction=null;copy.ball.emote=null;copy.ball.jump=null;
 copy.ball.flowers=whole(copy.ball.flowers)?Math.min(R.flowerCarry,copy.ball.flowers):0;copy.ball.flowerHue=whole(copy.ball.flowerHue)?copy.ball.flowerHue%4:0;
 copy.ball.hearts=null;copy.ball.petTimes=undefined;copy.ball.resting=null;
 for(const r of copy.residents||[]){r.emote=null;r.jump=null;r.hearts=null;r.petTimes=undefined;r.flower=r.flower&&whole(r.flower.hue)&&finite(r.flower.at)?{hue:r.flower.hue%4,at:r.flower.at}:null;if(r.job?.trace)r.job=null;}copy.guide=null;if(copy.ball.trail!==undefined)copy.ball.trail=0;
 const pending=s.actionCarry??s.carry;
 copy.actionCarry=finite(pending)&&pending>=0&&pending<R.tick?pending:0;
 copy.calendarCarry=finite(s.calendarCarry)&&s.calendarCarry>=0&&s.calendarCarry<=s.elapsed?s.calendarCarry:copy.actionCarry;
 delete copy.carry;
 return copy;
}

export function createColony(options={}) {
 const restored=restoreState(options.saved);
 const state=restored || {
  schema:R.schema, seed:(options.seed??Math.floor(Math.random()*0xffffffff))>>>0, serial:0,
  round:1,elapsed:0,lifeElapsed:0,actionElapsed:0,actionCarry:0,calendarCarry:0,ended:false,season:CHAPTERS[0].season,summary:'',stage:0,goal:null,
  chapters:[],ending:null,priority:null,energy:initialEnergy(),
  resources:{...R.start},tech:[],entities:[],residents:[],deceased:[],events:[],discoveries:[],
  stats:{...INITIAL_STATS},roundStart:null,
  ball:{x:0,z:2,heading:0,mood:R.moodBase,energy:.8,possessed:0,cargo:null,lastAction:null},averageNpc:makeAverageNpc(),gallery:makeInitialGallery(),traces:[],demolishAfter:0,
  walk:null,
  signal:{low:0,mid:0,high:0,level:0}, petAfter:0, soundAfter:0, weather:null, weatherAfter:0, weatherSerial:0
 };
 state.averageNpc??=makeAverageNpc();
 state.gallery??=makeInitialGallery();

 state.walk??={seed:(state.seed^0x9e3779b9)>>>0,step:R.walkSpacing,gap:0,pts:[],marks:[]};
 state.run??=null;
 if(options.practice){state.practice=true;state.run=null;}
 let realPerAction=1;
 let boxes=[], revision=0, movement={x:0,z:0}, routes=new Map(), grids=new Map();
 let beacons=state.entities.filter(s=>s.kind==='monolith');
 const temporaryAvoid=new Map();
 const strideSpeeds=new WeakMap();
 state.ball.possessed=0;
 state.signal={low:0,mid:0,high:0,level:0};
 const now=()=>state.actionElapsed;
 function random(){state.seed=(Math.imul(state.seed,1664525)+1013904223)>>>0;return state.seed/0x100000000;}
 function notice(text,at=COMMONS,weight=R.eventFocus,subject=null,kind=null){
  state.events.push({id:++state.serial,round:state.round,time:state.elapsed,text,x:at.x,z:at.z,weight,subject,kind});
  if(state.events.length>R.history)state.events.shift();
 }
 // Knowledge never goes past the cap; returns how much was actually added.
 function learn(n=1){const bag=state.resources,before=bag.knowledge;bag.knowledge=Math.max(before,Math.min(KNOWLEDGE_CAP,before+n));return bag.knowledge-before;}
 function changedTerrain(){revision++;routes.clear();grids.clear();beacons=state.entities.filter(s=>s.kind==='monolith');}
 function makeSite(kind,x,z,{age=0,builder=null}={}){
  const def=KINDS[kind],id='site-'+(++state.serial);
  const site={id,kind,x,z,age,life:(def.life||0)*(builder&&knows(state,'guild')?R.extraLife:1),
   radius:def.radius,capacity:def.capacity||0,stock:def.capacity||0,regrowth:0,
   heading:def.life?0:random()*TAU,originX:x,originZ:z,builder,wear:0,usedAt:state.lifeElapsed,coolAt:0,fx:null,pot:null};
  if(kind==='monolith')site.filter=0;
  state.entities.push(site);changedTerrain();if(kind==='monolith')updateFilterReading();return site;
 }
 function newGoal(){
  state.goal=phaseRecord(state);state.season=state.goal.season;
 }
 function beginRound(){
  state.stage=0;state.ended=false;state.summary='';state.elapsed=0;
  state.roundStart={...state.stats};newGoal();
  notice('日照渐短，居民和巨碑一起迎来第一个冬天。',state.entities.find(s=>s.kind==='monolith'),6);
 }
 function addResident(spec,point){
  const [name,color,preference,pace]=spec;
  const lifetime=[...state.residents,...state.deceased];
  let number=lifetime.length;
  while(lifetime.some(p=>p.id==='resident-'+number))number++;
  const person={id:'resident-'+number,name,color,preference,pace,
   x:point.x,z:point.z,mood:.56+random()*.22,energy:.64+random()*.28,
   satiety:.58+random()*.35,heading:random()*TAU,task:JOB.wander,activity:'wander',job:null,
   cargo:null,acted:0,steps:0,warmVisits:0,strain:0,health:1,harm:{hunger:0,cold:0,pollution:0},
   threat:null,recovering:false,ailing:false,encouragedUntil:0,attendedAt:-R.observerCooldown,reaction:null,
   jump:null,hopBeat:-1};
  state.residents.push(person);return person;
 }
 if(!restored){
  for(const [kind,x,z,age] of INITIAL)makeSite(kind,x,z,{age});
  for(const [i,spec] of PEOPLE.entries()){
   const a=i*TAU/PEOPLE.length;
   addResident(spec,{x:Math.sin(a)*3,z:Math.cos(a)*3});
  }
  beginRound();
 }
 function setSilhouettes(items=[],notify=true){
  const next=[];
  for(const b of Array.isArray(items)?items:[]){
   if(!b||![b.x,b.z,b.width,b.depth].every(finite)||b.width<=0||b.depth<=0)continue;
   const box={x:b.x,z:b.z,width:b.width,depth:b.depth},f=b.footprint;
   if(f&&Number.isInteger(f.cols)&&f.cols>0&&f.cols<=30&&Array.isArray(f.lines)
    &&f.lines.length>0&&f.lines.length<=32&&f.lines.every(row=>Number.isInteger(row)&&row>=0&&row<2**f.cols)){
    box.footprint={cols:f.cols,lines:f.lines.slice()};
   }
   next.push(box);
  }
  const same=(b,old)=>{
   if(!['x','z','width','depth'].every(k=>Math.abs(b[k]-old[k])<.06))return false;
   const f=b.footprint,g=old.footprint;
   if(!f||!g)return f===g;
   return f.cols===g.cols&&f.lines.length===g.lines.length&&f.lines.every((row,i)=>row===g.lines[i]);
  };
  if(next.length===boxes.length&&next.every((b,i)=>same(b,boxes[i])))return;
  if(notify&&!state.ended)for(const b of next){
   if(!boxes.some(old=>distance(old,b)<Math.max(old.width,old.depth,b.width,b.depth)))react('gift',b);
  }
  boxes=next;changedTerrain();
 }
 function inBox(p,b,r){
  if(Math.abs(p.x-b.x)>=b.width/2+r||Math.abs(p.z-b.z)>=b.depth/2+r)return false;
  if(!b.footprint)return true;
  // Test only the measured cells reached by this body's circular footprint.
  // A ring's empty center and the inside elbow of an L remain walkable.
  const {cols,lines}=b.footprint,rows=lines.length,dx=b.width/cols,dz=b.depth/rows;
  const x=p.x-b.x+b.width/2,z=p.z-b.z+b.depth/2;
  const left=Math.max(0,Math.floor((x-r)/dx)),right=Math.min(cols-1,Math.floor((x+r)/dx));
  const top=Math.max(0,Math.floor((z-r)/dz)),bottom=Math.min(rows-1,Math.floor((z+r)/dz));
  for(let row=top;row<=bottom;row++){
   if(!lines[row])continue;
   const distanceZ=Math.max(row*dz-z,z-(row+1)*dz,0);
   for(let col=left;col<=right;col++){
    if(!(lines[row]&(1<<col)))continue;
    const distanceX=Math.max(col*dx-x,x-(col+1)*dx,0);
    if(distanceX*distanceX+distanceZ*distanceZ<=r*r)return true;
   }
  }
  return false;
 }
 function walkable(x,z,r=R.residentRadius){
  if(x<BOUNDS.minX+r||x>BOUNDS.maxX-r||z<BOUNDS.minZ+r||z>BOUNDS.maxZ-r)return false;
  for(const b of boxes)if(inBox({x,z},b,r))return false;
  for(const s of state.entities){
   if(s.kind==='grazer')continue;
   if(Math.abs(x-s.x)<s.radius+r&&footprintsOverlap(s,{x,z,radius:r},0)&&!furniturePassage(s,x,z,r))return false;
  }
  return true;
 }
 function siteFits(kind,x,z){
  const def=KINDS[kind],candidate={kind,x,z,radius:def.radius},r=def.radius+R.buildSpacing;
  const halfX=(def.width?def.width/2:def.radius)+R.buildSpacing,halfZ=(def.depth?def.depth/2:def.radius)+R.buildSpacing;
  if(x<BOUNDS.minX+halfX||x>BOUNDS.maxX-halfX||z<BOUNDS.minZ+halfZ||z>BOUNDS.maxZ-halfZ)return false;
  if(footprintsOverlap(candidate,COMMONS,R.buildSpacing))return false;
  if(boxes.some(b=>inBox({x,z},b,r)))return false;
  const door=def.depth?doorstep(candidate):null;
  if(door&&door.z>BOUNDS.maxZ-door.radius)return false;
  return state.entities.every(e=>!footprintsOverlap(candidate,e,R.buildSpacing)&&
   !(door&&e.kind!=='grazer'&&footprintsOverlap(e,door,0))&&
   !(KINDS[e.kind].depth&&footprintsOverlap(candidate,doorstep(e),0)));
 }
 function lot(kind,center,limit=R.townRadius){
  for(let i=0;i<R.maxSteps;i++){
   const a=random()*TAU,d=Math.sqrt(random())*limit;
   const x=center.x+Math.sin(a)*d,z=center.z+Math.cos(a)*d;
   if(siteFits(kind,x,z))return {x,z};
  }
  return null;
 }
 function nearest(items,person){let best=null,dist=Infinity;for(const e of items){const d=distance(e,person);if(d<dist){best=e;dist=d;}}return best;}
 function access(person,s){
  const radius=person===state.ball?BODY_RADIUS.ball:RESIDENT_RADIUS;
  if(KINDS[s.kind]?.life){
   const approach=doorstep(s);
   if(walkable(approach.x,approach.z,radius))return approach;
  }
  if(!s.radius&&walkable(s.x,s.z,radius))return {x:s.x,z:s.z};
  const start=Math.atan2(person.x-s.x,person.z-s.z);
  for(const offset of [0,.5,-.5,1,-1,1.6,-1.6,2.4,-2.4,Math.PI]){
   const a=start+offset,d=(s.radius||0)+R.interactionGap;
   const x=s.x+Math.sin(a)*d,z=s.z+Math.cos(a)*d;
   if(walkable(x,z,radius))return {x,z};
  }
  return null;
 }
 const columns=BOUNDS.maxX-BOUNDS.minX+1,rows=BOUNDS.maxZ-BOUNDS.minZ+1,cellCount=columns*rows;
 const gridX=i=>i%columns+BOUNDS.minX,gridZ=i=>Math.floor(i/columns)+BOUNDS.minZ;
 function getGrid(radius){
  if(!grids.has(radius)){
   const cells=new Uint8Array(cellCount);
   for(let i=0;i<cellCount;i++)cells[i]=walkable(gridX(i),gridZ(i),radius)?1:0;
   grids.set(radius,cells);
  }
  return grids.get(radius);
 }
 function segmentClear(from,to,radius=R.residentRadius,interval=.32){
  const n=Math.max(1,Math.ceil(distance(from,to)/interval));
  for(let i=1;i<=n;i++)if(!walkable(from.x+(to.x-from.x)*i/n,from.z+(to.z-from.z)*i/n,radius))return false;
  return true;
 }
 function gridCell(point,grid,radius){
  const col=Math.round(point.x-BOUNDS.minX),row=Math.round(point.z-BOUNDS.minZ);
  let best=-1,dist=Infinity;
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
   const x=col+dx,z=row+dz,i=z*columns+x;
   if(x<0||x>=columns||z<0||z>=rows||!grid[i])continue;
   const p={x:gridX(i),z:gridZ(i)},d=distance(point,p);
   if(d<dist&&segmentClear(point,p,radius)){dist=d;best=i;}
  }
  return best;
 }
 function pathfind(from,to,radius){
  if(segmentClear(from,to,radius))return [to];
  const grid=getGrid(radius),start=gridCell(from,grid,radius),goal=gridCell(to,grid,radius);
  if(start<0||goal<0)return [];
  const queue=new Int16Array(cellCount),prev=new Int16Array(cellCount).fill(-1);
  let head=0,end=1;queue[0]=start;prev[start]=start;
  while(head<end&&prev[goal]<0){
   const here=queue[head++];
   for(const next of [here-1,here+1,here-columns,here+columns]){
    if(next<0||next>=cellCount||!grid[next]||prev[next]>=0)continue;
    if(!segmentClear({x:gridX(here),z:gridZ(here)},{x:gridX(next),z:gridZ(next)},radius))continue;
    prev[next]=here;queue[end++]=next;
   }
  }
  if(prev[goal]<0)return [];
  const route=[to];for(let n=goal;;n=prev[n]){route.push({x:gridX(n),z:gridZ(n)});if(n===start)break;}
  route.reverse();
  // String-pull the grid route, then round each corner only inside clear floor.
  const corners=[from];
  for(let i=0;i<route.length;){
   let next=route.length-1;
   while(next>i&&!segmentClear(corners.at(-1),route[next],radius))next--;
   corners.push(route[next]);i=next+1;
  }
  const points=[];
  for(let i=1;i<corners.length-1;i++){
   const a=corners[i-1],b=corners[i],c=corners[i+1];
   const incoming=distance(a,b),outgoing=distance(b,c);
   const cut=Math.min(.58,incoming*.4,outgoing*.4);
   if(cut<.05){points.push(b);continue;}
   const left={x:b.x+(a.x-b.x)*cut/incoming,z:b.z+(a.z-b.z)*cut/incoming};
   const right={x:b.x+(c.x-b.x)*cut/outgoing,z:b.z+(c.z-b.z)*cut/outgoing};
   const mid={x:(left.x+2*b.x+right.x)/4,z:(left.z+2*b.z+right.z)/4};
   if(segmentClear(left,mid,radius)&&segmentClear(mid,right,radius))points.push(left,mid,right);
   else points.push(b);
  }
  points.push(to);
  return points;
 }
 function relocate(actor,radius=R.residentRadius){
  if(walkable(actor.x,actor.z,radius))return;
  for(let d=.5;d<16;d+=.5)for(let i=0;i<16;i++){
   const x=actor.x+d*Math.sin(i*TAU/16),z=actor.z+d*Math.cos(i*TAU/16);
   if(walkable(x,z,radius)){actor.x=x;actor.z=z;return;}
  }
 }
 function advance(actor,dest,pace,dt){
  let cached=routes.get(actor.id);
  if(!cached||cached.revision!==revision||distance(cached.goal,dest)>.9){
   const radius=actor===state.ball?BODY_RADIUS.ball:RESIDENT_RADIUS;
   relocate(actor,radius);
   cached={revision,goal:{...dest},points:pathfind(actor,dest,radius)};
   routes.set(actor.id,cached);
  }
  const points=cached.points;
  while(points.length&&distance(actor,points[0])<.0001)points.shift();
  if(!points.length){strideSpeeds.delete(actor);return distance(actor,dest)<.95?'arrived':'blocked';}
  const angle=Math.atan2(points[0].x-actor.x,points[0].z-actor.z);
  const turn=Math.atan2(Math.sin(angle-actor.heading),Math.cos(angle-actor.heading));
  actor.heading+=clamp(turn,-R.turnRate*dt,R.turnRate*dt);
  const turnPace=pace*(1-.72*Math.abs(turn)/Math.PI);
  const speed=strideSpeeds.get(actor)||0;
  // Allow for this tick's travel before reserving the distance to brake to rest.
  const remaining=distance(actor,points[0])+distance(points[0],cached.goal);
  const halfBrake=R.braking*dt*.5;
  const stoppingPace=Math.max(0,Math.sqrt(Math.max(0,halfBrake**2+2*R.braking*remaining-2*halfBrake*speed))-halfBrake);
  const target=Math.min(turnPace,stoppingPace);
  const nextSpeed=speed+clamp(target-speed,-R.braking*dt,R.acceleration*dt);
  strideSpeeds.set(actor,nextSpeed);
  let travel=(speed+nextSpeed)*.5*dt;
  while(travel>0&&cached.points.length){
   const p=cached.points[0],len=distance(actor,p);
   if(len<.0001){cached.points.shift();continue;}
   const ds=Math.min(len,travel),dx=(p.x-actor.x)/len,dz=(p.z-actor.z)/len;
   actor.x+=dx*ds;actor.z+=dz*ds;
   travel-=ds;if(ds>=len)cached.points.shift();
  }
  if(!points.length)strideSpeeds.delete(actor);
  return cached.points.length?'walking':'arrived';
 }
 function bedPoint(home,index){
  return {x:home.x+(index%2?1.91:-1.91),z:home.z+BED_ROWS[Math.floor(index/2)]};
 }
 function availableBeds(home){
  const door=doorstep(home);
  if(!walkable(door.x,door.z))return [];
  const beds=[];
  for(let i=0;i<R.homeCapacity;i++){
   const bed=bedPoint(home,i),turn={x:home.x,z:bed.z};
   if(segmentClear(door,turn)&&segmentClear(turn,bed))beds.push(i);
  }
  return beds;
 }
 function workPoint(person,activity,site){
  let interior;
  if(site.kind==='home'&&activity==='rest'){
   const beds=availableBeds(site),first=state.residents.indexOf(person)%R.homeCapacity;
   const reserved=state.residents.filter(other=>other!==person&&other.job?.activity==='rest'&&other.job.siteId===site.id);
   const bed=beds.map(i=>(i-first+R.homeCapacity)%R.homeCapacity).sort((a,b)=>a-b)
    .map(offset=>bedPoint(site,(first+offset)%R.homeCapacity)).find(b=>!reserved.some(other=>distance(b,other.job.dest)<.12));
   if(!bed)return {dest:null};
   interior=bed;
  }else if(site.kind==='home'&&['eat','visit'].includes(activity))interior={x:site.x,z:site.z-.41};
  else if(site.kind==='workshop'&&activity==='study')interior={x:site.x-.31,z:site.z-.39};
  else if(site.kind==='garden'&&activity==='gather')interior={x:site.x-.31,z:site.z+.61};
  if(interior&&walkable(interior.x,interior.z)){
   const door=access(person,site);
   const turn={x:site.x,z:interior.z};
   if(door&&segmentClear(door,turn)&&segmentClear(turn,interior))return {dest:interior,door,turn};
  }
  return {dest:access(person,site)};
 }
 function assign(person,activity,site,seconds,extra={}){
  const {dest,door,turn}=workPoint(person,activity,site);
  if(!dest)return false;
  person.job={activity,siteId:site.id||null,dest,remaining:seconds,duration:seconds,...extra};
  if(door&&turn){person.job.via=[door,turn];person.job.exit=[turn,door];}
  person.activity=activity;person.task=extra.label||JOB[activity];routes.delete(person.id);
  return true;
 }
 const siteById=id=>state.entities.find(s=>s.id===id);
 function openSites(resident,filter){
  return state.entities.filter(s=>filter(s)&&(temporaryAvoid.get(resident.id+'/'+s.id)||0)<=now());
 }
 function wanderLost(r){
  for(let i=0;i<6;i++){const a=random()*TAU,d=9+random()*6,pt={x:clamp(r.x+Math.cos(a)*d,BOUNDS.minX+2,BOUNDS.maxX-2),z:clamp(r.z+Math.sin(a)*d,BOUNDS.minZ+2,BOUNDS.maxZ-2)};
   if(assign(r,'wander',pt,CRISIS17.lostSeconds,{label:'在雾里走丢了'}))return true;}
  return false;
 }
 function idle(r){r.job=null;r.activity='wander';r.task=JOB.wander;routes.delete(r.id);}
 const reconsiderable=r=>!r.cargo&&(!r.job||['wander','visit'].includes(r.activity)||
  r.activity==='gather'&&r.job.remaining>=r.job.duration*.9);
 function react(kind,point,{subject=null,radius=R.attentionRadius}={}){
  const observers=state.residents.filter(r=>distance(r,point)<=radius).sort((a,b)=>distance(a,point)-distance(b,point));
  for(const r of observers){
   if(kind===r.reaction?.kind&&now()-r.attendedAt<R.observerCooldown)continue;
   r.reaction={kind,x:point.x,z:point.z,subject,started:now(),until:now()+R.reactionSpan};
   r.attendedAt=now();
  }
  return observers;
 }
 function shiftWork(r){
  if(!reconsiderable(r)||r.nextChoice>now())return;
  idle(r);r.nextChoice=now()+R.reconsiderAfter;chooseJob(r);
 }
 function randomWalk(r){
  const a=random()*TAU,d=2+random()*6;
  const pt={x:bounded(r.x+Math.sin(a)*d,BOUNDS.minX,BOUNDS.maxX,1),z:bounded(r.z+Math.cos(a)*d,BOUNDS.minZ,BOUNDS.maxZ,1)};
  if(!assign(r,'wander',pt,R.strollTime))assign(r,'wander',{x:r.x,z:r.z},R.strollTime);
 }
// A building can only be taken down on purpose if the commons can afford to put a replacement up.
 function replaceable(site,required){
  const d=KINDS[site.kind];
  if(required[site.kind]===undefined||state.entities.filter(o=>o.kind===site.kind&&active(o)).length>required[site.kind])return true;
  const back=Math.max(1,Math.floor(d.wood*.7)),stone=Math.max(1,Math.floor(d.stone*.7));
  return state.resources.wood+back>=d.wood&&state.resources.stone+stone>=d.stone;
 }
 function startSalvage(r,site,reason){
  const d=KINDS[site.kind];
  const label={worn:'拆掉用旧的'+d.name,idle:'拆掉没人用的'+d.name,grumpy:'心情不好，拆旧'+d.name}[reason];
  if(!assign(r,'salvage',site,R.salvageTime,{reason,label}))return false;
  if(!site.condemned){
   site.condemned=reason;state.demolishAfter=state.lifeElapsed+R.demolishGap;
   const text={worn:r.name+'嫌'+d.name+'用得太旧了，打算把它拆掉。',
    idle:d.name+'很久没人用了，'+r.name+'打算把它拆了换木料。',
    grumpy:r.name+'心情不好，抄起工具去拆旧'+d.name+'出气。'}[reason];
   notice(text,site,7,r.id,'demolish');
  }
  return true;
 }
 function chooseJob(r){
  if(state.practice){
   // Round 15: the rain-step小球 walks out of the house and stays outside.
   if(r.practiceRole==='walkout'){
    const o=r.practiceOut;if(o&&distance(r,o)<.45)r.practiceArrived=true;
   if(o&&!r.practiceArrived){assign(r,'wander',{x:o.x,z:o.z},3,{label:'走出屋外'});if(r.job)r.job.via=[];}
    else assign(r,'wander',{x:r.x,z:r.z},3,{label:'在屋外淋雨'});
    return;
   }
   // Tutorial residents stay put for the player, except the hungry one, which walks to food on the ground.
   if(r.practiceRole==='hungry'){
    const snack=nearest(state.traces.filter(t=>t.kind==='drop'&&t.res==='food'),r);
    if(snack&&assign(r,'wander',{x:snack.x,z:snack.z},1.3,{trace:snack.id,label:'去拿地上的吃的'}))return;
   }
   // Round 35: in the Red Alert tutorial step, 小冷 follows the World Orb right into the Cozy House once escorted!
   if(r.practiceRole==='escort'){
    const b=state.ball;
    if(r.sick&&(r.escortUntil||0)>state.lifeElapsed){
     if(distance(r,b)>.9&&assign(r,'wander',{x:b.x,z:b.z},.6,{label:'跟着世界球进团团屋'})){if(r.job)r.job.via=[];return;}
     assign(r,'camp',{x:r.x,z:r.z},.5,{label:'跟着世界球进团团屋'});return;
    }
    if(r.sick){assign(r,'camp',{x:r.x,z:r.z},2,{label:'冷得发抖，等你带回团团屋'});return;}
    assign(r,'camp',{x:r.x,z:r.z},3,{label:'暖和过来了，谢谢你！'});return;
   }
   assign(r,'wander',{x:r.homeX??r.x,z:r.homeZ??r.z},3,{label:r.practiceRole==='hungry'&&r.satiety<.45?'饿了，在等吃的':r.practiceRole==='hungry'?'吃饱了，谢谢你':'在这里等你'});
   return;
  }
  // Round 28: In journey mode, the target ball of an active cold / ash_sick / fog emergency NEVER auto-solves
  // by walking indoors or to warmth on its own — it waits for the player (World Orb) to rescue or warm it.
  if(state.run?.mode==='journey'&&state.run.emergency&&state.run.emergency.targetId===r.id){
   const em=state.run.emergency,b=state.ball;
   if(em.kind==='cold'||em.kind==='ash_sick'){
    if((r.escortUntil||0)>state.lifeElapsed){
     if(distance(r,b)>.9&&assign(r,'wander',{x:b.x,z:b.z},.8,{label:'跟着世界球进团团屋'})){if(r.job)r.job.via=[];return;}
     assign(r,'camp',{x:r.x,z:r.z},.8,{label:'跟着世界球'});return;
    }
    assign(r,'camp',{x:r.x,z:r.z},2,{label:em.kind==='cold'?'冷得发抖，等你带去取暖':'生病了，等你带回团团屋'});return;
   }
   if(em.kind==='fog'&&!((r.followUntil||0)>state.lifeElapsed)){
    if(r.job?.label!=='在雾里走丢了')wanderLost(r);
    if(r.job)return;
   }
  }
  const homes=openSites(r,s=>s.kind==='home'&&active(s));
  const home=nearest(homes,r)||COMMONS;
  // Round 17: in 探索 a ball whose 过往 is still waiting sits just outside its place (never inside the 团团屋,
  // where the roof hid 灯芯 and players thought it had no model), so the player can find it.
  if(hasPasts(state)&&!r.frozen&&!(state.run?.mode==='journey'&&((r.escortUntil||0)>state.lifeElapsed||(r.followUntil||0)>state.lifeElapsed||(r.lostUntil||0)>state.lifeElapsed||r.sick))){
   const p=state.run.pasts.find(x=>isStoryEligible(state,x)&&pastOf(x.id).who===r.name);
   if(p){
    const def=pastOf(p.id),anchor=state.entities.find(e=>e.kind===def.near);
    if(anchor){
     if(!r.pastSeat||r.pastSeat.anchor!==anchor.id){
      for(let i=0;i<16;i++){const a=Math.atan2(COMMONS.z-anchor.z,COMMONS.x-anchor.x)+(i%2?1:-1)*Math.ceil(i/2)*.42,d=(anchor.radius||1)+1.45;
       const pt={x:clamp(anchor.x+Math.cos(a)*d,BOUNDS.minX+1.5,BOUNDS.maxX-1.5),z:clamp(anchor.z+Math.sin(a)*d,BOUNDS.minZ+1.5,BOUNDS.maxZ-1.5),anchor:anchor.id};
       if(walkable(pt.x,pt.z,RESIDENT_RADIUS+0.15)&&!state.entities.some(e=>distance(e,pt)<(e.radius||1)+0.75)){r.pastSeat=pt;break;}}
     }
     const seat=r.pastSeat;
     if(seat){
      if(r.indoors&&!assign(r,'wander',{x:seat.x,z:seat.z},6,{label:'等你来听它的过往'})){r.x=seat.x;r.z=seat.z;r.indoors=false;}
      if(distance(r,seat)>.5&&assign(r,'wander',{x:seat.x,z:seat.z},6,{label:'等你来听它的过往'}))return;
      if(assign(r,'camp',{x:r.x,z:r.z},4,{label:'等你来听它的过往'}))return;
     }
    }
   }
  }
  // Round 17: 大雾 matters — a ball outside can get lost and wander off for a while (雾灯 makes it rare).
  // Round 18: led back — a found ball follows the world ball until it is near home / the commons (or time runs out).
  if((r.followUntil||0)>state.lifeElapsed){
   const b=state.ball,home0=nearest(state.entities.filter(e=>e.kind==='home'),r)||COMMONS;
   const arrived=state.run?.mode==='journey'?!!r.indoors:(distance(r,home0)<(home0.radius||1)+2.5||distance(r,COMMONS)<3);
   if(arrived){r.followUntil=0;idle(r);notice(r.name+'跟着世界球安全回到了团团屋里！',r,6,r.id,'recovery');}
   else{
    if(distance(r,b)>.9&&assign(r,'wander',{x:b.x,z:b.z},.8,{label:'跟着世界球回团团屋'})){if(r.job)r.job.via=[];return;}
    if(assign(r,'camp',{x:r.x,z:r.z},.6,{label:'跟着世界球回团团屋'}))return;
   }
  }
  if((r.lostUntil||0)>state.lifeElapsed){if(r.job?.label!=='在雾里走丢了')wanderLost(r);if(r.job)return;}
  const w=state.weather;
  if(w?.kind==='fog'&&state.run&&!r.indoors&&!r.sick&&(w.lost||0)<CRISIS17.lostMax&&fogStrengthAt(state,r)>FOG19.blindFrom&&
   random()<(state.tech.includes('lanterns')?CRISIS17.lostLantern:CRISIS17.lostChance)*difficultyOf(state).lost*Math.min(1.3,fogStrengthAt(state,r))){
   w.lost=(w.lost||0)+1;r.lostUntil=state.lifeElapsed+CRISIS17.lostSeconds;
   if(wanderLost(r)){notice(r.name+'在雾里走丢了。',r,7,r.id,'lost');return;}
  }
  // Round 17: in survival a sick ball is too cold and weak to find warmth on its own. It huddles where it is,
  // unless the world ball walks it somewhere warm (陪它去暖和的地方). Once it is in a warm spot it stays there.
  if((r.sick||r.frozen||((r.escortUntil||0)>state.lifeElapsed))&&(hasWinter(state)||state.run?.mode==='journey'||state.practice)){
   const b=state.ball;
   if(r.frozen&&!((r.escortUntil||0)>state.lifeElapsed)&&!r.warmSpot){assign(r,'camp',{x:r.x,z:r.z},2,{label:'冻僵昏睡中'});return;}
   const escortActive=(r.escortUntil||0)>state.lifeElapsed&&(((state.run?.mode==='journey'||state.practice)&&r.sick)?!r.indoors:!r.warmSpot);
   if(escortActive){
    if(distance(r,b)>.9&&assign(r,'wander',{x:b.x,z:b.z},.8,{label:'跟着世界球进团团屋'})){if(r.job)r.job.via=[];return;}
    assign(r,'camp',{x:r.x,z:r.z},.8,{label:'跟着世界球'});return;
   }
   if(r.warmSpot){
    if(r.indoors){const house=nearest(homes,r);if(house&&assign(r,'rest',house,R.restTime,{label:'在屋里取暖养病'}))return;}
    assign(r,'camp',{x:r.x,z:r.z},R.restTime,{label:'待在暖和的地方养病'});return;
   }
   assign(r,'camp',{x:r.x,z:r.z},2,{label:'冷得缩成一团'});return;
  }
  if(r.ailing){
   if(r.satiety<R.foodFloor&&state.resources.food>0&&assign(r,'eat',home,2))return;
   if(r.satiety<R.foodFloor){
    // A sick resident can eat at a nearby food source even when no one is well enough to deliver.
    const nearby=nearest(openSites(r,s=>['tree','garden','grazer'].includes(s.kind)&&active(s)&&s.stock>0&&distance(r,s)<=6),r);
    if(nearby&&assign(r,'eat',nearby,2,{forage:true,label:'就近找点吃的'}))return;
   }
   for(const house of homes.sort((a,b)=>distance(r,a)-distance(r,b)))if(assign(r,'rest',house,R.restTime,{label:'在屋里休养'}))return;
   if(state.energy.warmth>.28&&state.energy.demand>.40){
    const source=nearest(openSites(r,s=>s.kind==='monolith'),r);
    if(source&&assign(r,'warm',source,R.warmVisitTime,{label:'靠着碑脚的余温休养'}))return;
   }
   if(assign(r,'camp',COMMONS,R.restTime,{label:'停下脚步休养'}))return;
   return;
  }
  if(r.cargo){
   const target=siteById(r.cargo.filterFor);
   if(target?.kind==='monolith'&&r.cargo.kind==='stone'&&target.filter<.85&&
      !(temporaryAvoid.get(r.id+'/'+target.id)>now())&&assign(r,'service',target,2))return;
   // Houses can temporarily receive a load when a tabletop object cuts off the common depot.
   const depotClear=(temporaryAvoid.get(r.id+'/commons')||0)<=now();
   if(depotClear&&assign(r,'deliver',COMMONS,R.deliveryTime,{toDepot:true}))return;
   if(assign(r,'deliver',home,R.deliveryTime))return;
   randomWalk(r);return;
  }
  if(r.satiety<R.foodFloor&&state.resources.food>0&&assign(r,'eat',home,2))return;
  const beacon=nearest(openSites(r,s=>s.kind==='monolith'),r),heat=state.energy;
  const prefersWarmth=beacon&&heat.warmth>.28&&heat.demand>.35&&r.energy<.49&&
   distance(r,beacon)<distance(r,home)+2.5+heat.warmth*4;
  if(prefersWarmth&&assign(r,'warm',beacon,R.warmVisitTime))return;
  if(r.energy<R.restFloor){
   for(const house of homes.sort((a,b)=>distance(r,a)-distance(r,b)))if(assign(r,'rest',house,R.restTime))return;
   if(assign(r,'camp',COMMONS,R.restTime))return;
  }
  const occupied=new Set(state.residents.filter(p=>p!==r&&p.job).map(p=>p.job.siteId));
  // A short stone route lets residents maintain that particular monolith.
  if(beacons.length&&heat.pollution>=R.filterRequest&&beacons.some(site=>site.filter<.08)&&
    !state.residents.some(p=>p!==r&&(p.cargo?.filterFor||p.job?.filterFor))){
   const quarries=openSites(r,s=>s.kind==='ore'&&s.stock>0&&!occupied.has(s.id));
   for(const ore of quarries.sort((a,b)=>distance(r,a)-distance(r,b))){
    const target=nearest(beacons.filter(site=>site.filter<.08&&!(temporaryAvoid.get(r.id+'/'+site.id)>now())),ore);
    if(target&&distance(ore,target)<=R.stoneHaulRadius&&assign(r,'gather',ore,R.gatherTime,
      {resource:'stone',filterFor:target.id,label:'采石给巨碑换滤料'}))return;
   }
  }
  // After a storm or a flood: damaged places get mended by whoever is free and well (disabled in journey so player handles emergencies).
  if(!r.cargo&&r.energy>.3&&state.run?.mode!=='journey'){
   // Round 18: in 生存 / 探索 a ruin waits for the player (bring 2 wood and press E) — the balls don't rebuild it.
   const broken=nearest(openSites(r,s=>s.damaged&&(s.damaged.kind!=='smashed'||(!state.run&&state.resources.wood>=R.rebuildWood))&&!state.residents.some(p=>p!==r&&p.job?.activity==='mend'&&p.job.siteId===s.id)),r);
   const rebuild=broken?.damaged.kind==='smashed';
   if(broken&&random()<.5&&assign(r,'mend',broken,rebuild?R.mendTime*1.6:R.mendTime,{label:rebuild?'用 '+R.rebuildWood+' 份木料重建被砸坏的'+KINDS[broken.kind].name:'修补被'+DAMAGE_WORD[broken.damaged.kind]+'的'+KINDS[broken.kind].name}))return;
  }
  // Food someone left on the ground: a hungry resident nearby goes and eats it.
  if(!r.cargo&&r.satiety<.62){
   const snack=nearest(state.traces.filter(t=>t.kind==='drop'&&t.res==='food'&&!state.residents.some(p=>p!==r&&p.job?.trace===t.id)),r);
   if(snack&&distance(r,snack)<R.traceNotice*1.4&&assign(r,'wander',{x:snack.x,z:snack.z},1.3,{trace:snack.id,label:'去拿地上的吃的'}))return;
  }
  // While it rains some residents go indoors rather than out to work.
  if(state.weather&&!['flood','fog'].includes(state.weather.kind)&&!indoors(r)&&random()<.45){
   const house=nearest(openSites(r,s=>s.kind==='home'&&active(s)),r);
   if(house&&assign(r,'rest',house,R.restTime,{label:'回屋躲雨'}))return;
  }
  const required={home:Math.ceil(state.residents.length/R.homeCapacity),workshop:1,garden:2};
  const aged=nearest(openSites(r,s=>s.life>0&&wearOf(s)>=R.repairAge&&!occupied.has(s.id)),r);
  if(aged){
   const worn=wearOf(aged);
   const cost=knows(state,'joinery')?1:R.plainRepairCost;
   // A worn building is mended first, as long as the commons has the wood; tearing it down is the last resort.
   if(active(aged)&&state.resources.wood>=cost&&assign(r,'repair',aged,R.salvageTime,{cost}))return;
   // Rule 1 (decayed): only past its service life, or badly worn with no wood to mend it, is a building taken down.
   if((!active(aged)||worn>=1&&state.resources.wood<cost&&replaceable(aged,required))&&startSalvage(r,aged,'worn'))return;
  }
  if(state.lifeElapsed>=(state.demolishAfter||0)){
   const fresh=openSites(r,s=>s.life>0&&active(s)&&!occupied.has(s.id)&&!s.condemned);
   // Rule 2 (unused): a spare building nobody has used for a good while is taken down for its wood.
   const spare=nearest(fresh.filter(s=>required[s.kind]!==undefined&&
     state.entities.filter(o=>o.kind===s.kind&&active(o)).length>required[s.kind]&&
     state.lifeElapsed-(s.usedAt??state.lifeElapsed)>=R.idleDemolish),r);
   if(spare&&startSalvage(r,spare,'idle'))return;
   // Rule 3 (mood): a resident in a low mood takes it out on an older building, now and then.
   if(r.mood<R.grumpyMood&&!r.ailing&&random()<.04){
    const target=nearest(fresh.filter(s=>wearOf(s)>=.6&&state.entities.filter(o=>o.kind===s.kind&&active(o)).length>(required[s.kind]??0)),r);
    if(target&&startSalvage(r,target,'grumpy'))return;
   }
  }
  if(!r.cargo&&state.traces.length&&r.satiety>R.urgentSatiety+.1&&r.energy>R.urgentEnergy+.1&&state.lifeElapsed>=(r.traceAfter||0)){
   const free=state.traces.filter(t=>(t.kind!=='drop'||t.res==='food'&&r.satiety<.75)&&!state.residents.some(p=>p.job?.trace===t.id));
   const trace=nearest(free,r);
   if(trace&&distance(r,trace)<R.traceNotice&&random()<.55){
    r.traceAfter=state.lifeElapsed+16;
    const label={print:'去看看地上的脚印',flower:'去看看那朵小花',drop:'去拿地上的吃的'}[trace.kind];
    if(assign(r,'wander',{x:trace.x,z:trace.z},1.3,{trace:trace.id,label}))return;
   }
  }
  const existing=state.entities.filter(active),buildJobs=state.residents.filter(p=>p.job?.activity==='build');
  const wanted=Object.keys(required).find(kind=>existing.filter(s=>s.kind===kind).length+buildJobs.filter(p=>p.job.kind===kind).length<required[kind]);
  if(wanted&&buildJobs.length===0){
   const d=KINDS[wanted],have=state.resources;
   if(have.wood>=d.wood&&have.stone>=d.stone&&state.entities.length<R.maxSites){
    const spot=lot(wanted,COMMONS);
    if(spot&&assign(r,'build',spot,R.buildTime,{kind:wanted,spot,label:'搭建'+d.name}))return;
   }
  }
  const deficits={...R.priorities};
  // Cold weather changes household consumption, which is visible in the common stores.
  deficits.food+=Math.round(heat.demand*state.residents.length);
  if(state.priority)deficits[state.priority]*=2;
  const avoidDepleting=Object.keys(deficits).every(k=>state.resources[k]>=deficits[k]);
  const workshop=nearest(openSites(r,s=>s.kind==='workshop'&&active(s)&&!occupied.has(s.id)),r);
  if(workshop&&(r.preference==='study'||avoidDepleting)&&assign(r,'study',workshop,R.researchTime))return;
  const options=[];
  for(const s of openSites(r,s=>s.capacity&&s.stock>=1&&active(s)&&!occupied.has(s.id))){
   let available=s.kind==='tree'?['food','wood']:s.kind==='ore'?['stone']:['food'];
   for(const res of available){
    const need=(deficits[res]-state.resources[res])/deficits[res];
    const fit=r.preference===res ? .55 : 0;
    const order=state.priority===res ? .94 : 0;
    const interest=r.reaction?.kind==='gift'&&r.reaction.subject===s.id ? .56 : 0;
    const score=need*3+fit+order+interest-distance(r,s)*.061+random()*.15;
    options.push({s,res,score});
   }
  }
  options.sort((a,b)=>b.score-a.score);
  const best=options[0];
  if(best&&best.score>-.18&&assign(r,'gather',best.s,R.gatherTime,{resource:best.res,label:best.res==='wood'?'取木':best.res==='stone'?'采石':best.s.kind==='grazer'?'照料苔兽':'采收果实'}))return;
  if(random()<.5&&homes.length&&assign(r,'visit',nearest(homes,r),R.strollTime))return;
  randomWalk(r);
 }
 function removeSite(s){
  state.entities.splice(state.entities.indexOf(s),1);
  changedTerrain();
 }
 function completeJob(r,j,s){
  const bag=state.resources;
  if(s&&s.life>0&&USE_WEAR[j.activity]){s.wear=Math.min(1,(s.wear||0)+R.wearPerUse*USE_WEAR[j.activity]*Math.min(1,realPerAction));s.usedAt=state.lifeElapsed;}
  if(j.trace)resolveTrace(r,j.trace);
  switch(j.activity){
   case 'eat':{
    if(j.forage){if(!s||s.stock<1)break;s.stock--;}
    else{if(bag.food<1)break;bag.food--;}
    r.satiety=unit(r.satiety+R.mealGain);r.mood=unit(r.mood+.035);break;
   }
   case 'rest': case 'camp':r.energy=unit(r.energy+(j.activity==='camp'?R.wildRestGain:R.restGain));break;
   case 'warm':{
    const warmth=state.energy.warmth*siteExposure(s,r);
    if(warmth>.1){r.energy=unit(r.energy+.6*warmth);r.warmVisits++;state.energy.visits++;
     }
    break;
   }
   case 'gather':{
    if(!s||!active(s)||s.stock<1)break;
    const bonus=j.resource==='food'&&s.kind!=='grazer'&&knows(state,'grafting');
    const amount=Math.min(s.stock,(j.resource==='wood'?2:3)+(bonus?1:0));
    s.stock-=amount;r.cargo={kind:j.resource,amount};if(j.filterFor)r.cargo.filterFor=j.filterFor;
    r.energy=unit(r.energy-.03);
    if(amount>=2&&random()<R.slipChance*(r.energy<.35?1.8:1))slipCargo(r,s);
    break;
   }
   case 'service':if(r.cargo?.kind==='stone'&&s?.kind==='monolith'&&s.filter<.85){
    installFilter(s,r.cargo.amount);r.cargo=null;notice(r.name+'把石料送到碑脚，换好了滤床。',s,5,r.id);
   }break;
   case 'deliver':if(r.cargo){bag[r.cargo.kind]+=r.cargo.amount;state.stats.harvested+=r.cargo.amount;r.cargo=null;}break;
   case 'study':if(s&&active(s)&&random()<(knows(state,'guild')?R.guildStudyChance:R.studyChance))learn(1);break;
   case 'salvage':{
    if(!s)break;
    const d=KINDS[s.kind],factor=knows(state,'salvage')?2:1;
    bag.wood+=Math.max(1,Math.floor(d.wood*.7))*factor;bag.stone+=Math.max(1,Math.floor(d.stone*.7))*factor;
    state.stats.recycled++;removeSite(s);
    notice(r.name+'拆下'+d.name+'的旧料，送回了公仓。',s,7,r.id);
    if(knows(state,'quarry')&&siteFits('garden',s.x,s.z))makeSite('garden',s.x,s.z,{builder:r.name});
    break;
   }
   case 'mend':if(s?.damaged){if(s.damaged.kind==='smashed'){if(bag.wood<R.rebuildWood)break;bag.wood-=R.rebuildWood;}repairDamage(s,r.name);}break;
   case 'repair':if(s&&active(s)&&bag.wood>=(j.cost||R.repairCost)){bag.wood-=(j.cost||R.repairCost);s.age=knows(state,'joinery')?0:Math.min(s.age,s.life*.2);s.wear=0;state.stats.repairs++;notice(r.name+'翻修了'+KINDS[s.kind].name+'，旧址重新亮了起来。',s,7,r.id);}break;
   case 'build':{
    const d=KINDS[j.kind];if(bag.wood<d.wood||bag.stone<d.stone||state.entities.length>=R.maxSites||!siteFits(j.kind,j.spot.x,j.spot.z))break;
    bag.wood-=d.wood;bag.stone-=d.stone;
    const site=makeSite(j.kind,j.spot.x,j.spot.z,{builder:r.name});
    state.stats.built++;learn(1);relocate(r);notice(r.name+'用公仓的木石搭起了'+d.name+'。',site,8,r.id);break;
   }
   case 'visit':{
    const peers=state.residents.filter(p=>p!==r&&distance(p,r)<4);
    for(const p of peers)p.mood=unit(p.mood+.025);
    if(peers.length){r.mood=unit(r.mood+.05);if(random()<.22)notice(r.name+'在屋前遇见了'+peers[0].name+'。',r,3,r.id);}
    break;
   }
  }
  if(j.exit)r.exit=j.exit;
  r.acted++;idle(r);
 }
 function strongestCause(hunger,cold,pollution){
  if(hunger>=cold&&hunger>=pollution)return 'hunger';
  return cold>=pollution?'cold':'pollution';
 }
 function tendHealth(r,cold,ash,room,dt){
  // Settled ash stays on the land. A working, unfiltered source also adds fresh smoke
  // where this individual is actually breathing; a roof reduces airborne exposure.
  let smoke=0;
  if(state.energy.running)for(const site of beacons){
   smoke=Math.max(smoke,siteExposure(site,r)*(site.filter>0?.14:1));
  }
  const air=(.76*ash+.24*smoke)*(room?.86:1);
  const hunger=.014*unit((.26-r.satiety)/.26);
  const freezing=.015*unit((cold-.42)/.55);
  const inhalation=.019*unit((air-.54)/.43)*(.53+.75*(1-r.satiety));
  const injury=hunger+freezing+inhalation;
  const care=.008*unit((r.satiety-.20)/.30)*unit((.64-cold)/.34)*unit((.87-air)/.24)*(room?1:.72);
  const before=r.health;
  r.health=unit(before+(care-(r.ailing?injury:0))*dt);
  if(r.health<before){
   const loss=(before-r.health)/injury;
   r.harm.hunger+=loss*hunger;r.harm.cold+=loss*freezing;r.harm.pollution+=loss*inhalation;
   r.threat=strongestCause(hunger,freezing,inhalation);
   if(before>.30&&r.health<=.30)notice(r.name+'的健康垂危，'+DEATH_CAUSES[r.threat]+'还在伤害它。',r,8,r.id,'critical');
  }else{
   if(r.health>before){
    const remaining=(1-r.health)/(1-before);
    r.harm.hunger*=remaining;r.harm.cold*=remaining;r.harm.pollution*=remaining;
   }
   r.threat=null;
  }
  r.recovering=r.health>before;
 }
 function actResident(r,dt,calendarDt){
  const room=state.entities.some(s=>s.kind==='home'&&active(s)&&Math.abs(r.x-s.x)<KINDS.home.width/2&&
   Math.abs(r.z-s.z)<KINDS.home.depth/2-.55);
  const energy=state.energy,exposure=beaconExposure(state,r,beacons);
  let cold=Math.max(0,energy.demand-1.55*energy.warmth*exposure-(room?(knows(state,'hearth')?.95:.72):0));
  // Round 16 (E): 寒流 (survival, minute 3, 40 s) makes the outdoors colder. Indoors stays as warm as before.
  const survival=hasWinter(state)&&!state.practice;
  const journey=state.run?.mode==='journey';
  if(survival&&!room){const wave=coldWave(state);if(wave)cold+=wave.cold;}
  if(state.run?.mode==='journey'&&!room&&state.run.emergency?.kind==='cold')cold+=.42;
  r.chill=Math.round(cold*100)/100;
  r.satiety=unit(r.satiety-R.foodNeed*(1+cold*.48)*calendarDt);
  r.energy=unit(r.energy-R.energyUse*(1+cold*1.85)*calendarDt);
  const ash=energy.pollution*(.65+.35*exposure);
  const ashStrain=.0075*Math.max(0,ash-.48)*(.53+.75*(1-r.satiety));
  const harm=ashStrain+.011*Math.max(0,cold-.47)+.011*Math.max(0,.24-r.satiety);
  const recovery=(ash<.56&&cold<.50&&r.satiety>.28?.001:0)+(room&&r.satiety>.35?.0015:0);
  const oldStrain=r.strain;
  r.strain=unit(r.strain+(harm-recovery)*calendarDt);
  if(!r.ailing&&r.strain>=R.illStrain){
   r.ailing=true;idle(r);notice(r.name+'撑不住了，放下手里的工作去休养。',r,6,r.id);
  }
  if(!journey&&(r.ailing||r.health<1))tendHealth(r,cold,ash,room,calendarDt);
  if(!journey&&r.health<=0)return;
  // 心理健康影响生理健康: a low mood slowly wears the body down (calm, content residents are not affected).
  if(!journey&&r.mood<R.lowMoodLine&&!state.practice)r.health=unit(r.health-R.lowMoodHealth*(R.lowMoodLine-r.mood)/R.lowMoodLine*calendarDt);
  if(state.practice&&r.practiceRole==='escort'){
   r.indoors=!!room;r.warmSpot=!!room;
   if(r.sick&&room){r.sick=false;r.ailing=false;r.health=1;r.escortUntil=0;face(r,'happy');notice(r.name+'回到团团屋休息，很快暖和过来了！',r,6,r.id,'recovery');}
  }
  if(journey){
   // Round 25: let active story balls look naturally instead of staring continuously at the player.
   const warmSpot=room||(energy.running&&beacons.some(m=>distance(m,r)<m.radius+10.5));
   r.warmSpot=!!warmSpot;r.indoors=!!room;
   if(r.sick&&room){r.sick=false;r.ailing=false;r.health=1;r.escortUntil=0;notice(r.name+'回到团团屋休息，很快缓过来了！',r,6,r.id,'recovery');}
   if((r.escortUntil||0)>state.lifeElapsed&&((r.sick&&room)||(!r.sick&&warmSpot))){r.escortUntil=0;idle(r);notice(r.name+'到了暖和的地方，安心多了。',r,5,r.id,'recovery');}
  }
  if(survival){
   // Round 17: the warm spot is the house or the ring of light the diorama draws round a lit monolith (radius + 8),
   // not the whole wide area the monolith's heat reaches.
   const warmSpot=room||(energy.running&&beacons.some(m=>distance(m,r)<m.radius+warmRing(state)));
   r.warmSpot=!!warmSpot;r.indoors=!!room;
   // Round 22: in journey, pause winter health drain during cutscenes & the first calm intro minute.
   const calm=journey&&survivalReal(state)<JOURNEY.calmUntil;
   const winterDt=(journey&&state.cutscene)?0:dt*realPerAction*(state.winterSpeed||1);
   if(!calm&&winterDt>0){
    survivalHealth(r,cold,warmSpot,winterDt);
    catchCold(r,cold,warmSpot,winterDt);
   }else if(journey&&warmSpot&&r.health<1){
    r.health=unit(r.health+CRISIS.sickWarmPerMin*(winterDt/60));
   }
  }
  if(r.ailing&&r.health===1&&r.strain<oldStrain)r.recovering=true;
  if(r.ailing&&r.strain<=R.recoveredStrain&&r.health>=.7){
   r.ailing=false;r.recovering=false;r.threat=null;
   notice(r.name+'缓过了劲，又能出门做事了。',r,6,r.id,'recovery');
  }else if(!r.ailing&&r.health===1)r.recovering=false;
  // Resident-seconds with substantial unmet heat, not machine operating time.
  if(cold>.56)energy.coldSeconds+=calendarDt;
  const comfort=r.satiety<.2||r.energy<.15 ? .22 : R.moodBase;
  r.mood=unit(r.mood+(comfort-r.mood)*dt*.012);
  if(r.reaction&&r.reaction.until<=now())r.reaction=null;
  let pace=(r.cargo?R.carrySpeed:R.walkSpeed)*r.pace;
  // Round 38: live continuous following during emergencies (fog lead, cold escort, ash_sick escort) and survival/tutorial
  // so rescued balls always keep up with the World Orb, enter doorways cleanly, and never get hijacked by randomWalk.
  const isFollowing=(r.followUntil||0)>state.lifeElapsed;
  const isEscorting=(r.escortUntil||0)>state.lifeElapsed&&(((state.run?.mode==='journey'||state.practice)&&r.sick)?!r.indoors:!r.warmSpot);
  if(isFollowing||isEscorting){
   r.exit=[];
   if(isFollowing){
    const home0=nearest(state.entities.filter(e=>e.kind==='home'&&active(e)),r)||COMMONS;
    const arrived=state.run?.mode==='journey'?!!r.indoors:(distance(r,home0)<(home0.radius||1)+2.5||distance(r,COMMONS)<3);
    if(arrived){r.followUntil=0;idle(r);notice(r.name+'跟着世界球安全回到了团团屋里！',r,6,r.id,'recovery');return;}
   }
   const followPace=Math.max(pace,R.ballSpeed*1.12);
   const b=state.ball;
   r.activity='wander';
   r.task=isFollowing?'跟着世界球回团团屋':(r.sick?'跟着世界球进团团屋':'跟着世界球去取暖');
   r.job=null;
   // If the World Orb is inside or right at a Cozy House doorway, pull the escorted/followed ball
   // smoothly through the front door and all the way indoors (never stopping outside the threshold!).
   const nearHome=nearest(state.entities.filter(e=>e.kind==='home'&&active(e)),b);
   const ballAtHome=nearHome&&(indoors(b)||(Math.abs(b.x-nearHome.x)<KINDS.home.width/2+1.2&&Math.abs(b.z-nearHome.z)<KINDS.home.depth/2+1.4));
   const dest=ballAtHome?(Math.abs(r.x-nearHome.x)>0.75&&r.z>nearHome.z+KINDS.home.depth/2-0.4?{x:nearHome.x,z:nearHome.z+KINDS.home.depth/2+0.15}:{x:nearHome.x,z:nearHome.z}):b;
   const stopDist=ballAtHome?0.35:0.85;
   if(distance(r,dest)>stopDist){
    const res=advance(r,dest,followPace,dt);
    if(res==='walking'){r.steps+=dt;return;}
    if(res==='blocked'||ballAtHome){
     const dx=dest.x-r.x,dz=dest.z-r.z,len=Math.hypot(dx,dz)||1;
     const step=Math.min(Math.max(0,len-0.2),followPace*dt);
     if(step>0){
      r.heading=Math.atan2(dx,dz);
      r.x=clamp(r.x+(dx/len)*step,BOUNDS.minX+.6,BOUNDS.maxX-.6);
      r.z=clamp(r.z+(dz/len)*step,BOUNDS.minZ+.6,BOUNDS.maxZ-.6);
      r.steps+=dt;
     }
     routes.delete(r.id);
     return;
    }
   }
   return;
  }
  if(r.exit?.length){
   const leaving=advance(r,r.exit[0],pace,dt);
   if(leaving==='walking'){r.steps+=dt;return;}
   if(leaving==='arrived')r.exit.shift();else r.exit=[];
   routes.delete(r.id);return;
  }
  if(r.job&&!r.cargo&&!state.practice&&!['deliver','eat','rest','camp','warm'].includes(r.activity)&&
   (r.satiety<R.urgentSatiety&&state.resources.food>0||r.energy<R.urgentEnergy))idle(r);
  if(!r.job)chooseJob(r);
  const j=r.job;if(!j)return;
  const s=j.siteId?siteById(j.siteId):null;
  if(j.siteId&&(!s||!active(s)&&j.activity!=='salvage'&&j.activity!=='mend')){idle(r);return;}
  if(s&&s.kind==='grazer'&&distance(j.dest,s)>s.radius+2){
   const dest=access(r,s);if(dest)j.dest=dest;
  }
  const next=j.via?.length?j.via[0]:j.dest;
  if(!r.cargo&&['wander','visit'].includes(j.activity))pace*=.82;
  const movementResult=advance(r,next,pace,dt);
  if(movementResult==='blocked'){
   if(j.toDepot)temporaryAvoid.set(r.id+'/commons',now()+8);
   if(s)temporaryAvoid.set(r.id+'/'+s.id,now()+8);
   idle(r);randomWalk(r);return;
  }
  if(movementResult==='walking'){r.steps+=dt;return;}
  if(j.via?.length){j.via.shift();routes.delete(r.id);return;}
  const encouraged=now()<r.encouragedUntil&&!['eat','rest','camp','warm'].includes(j.activity);
  j.remaining-=dt*(encouraged?1.5:1);
  if(j.remaining<=0)completeJob(r,j,s);
 }
 function updateEntities(dt,calendarDt){
  for(const e of state.entities){
   const wasActive=active(e);e.age+=calendarDt;
   if(wasActive&&!active(e))notice(KINDS[e.kind].name+'到了使用年限，居民可以回收旧料。',e,6,e.id);
   if(!active(e))continue;
   if(e.capacity&&e.stock<e.capacity&&!e.damaged&&!e.depleted){
    let rate=cropRegrowthFactor(state,e,beacons)/KINDS[e.kind].recover;
    if(state.weather?.kind==='rain'&&(e.kind==='garden'||e.kind==='tree'))rate*=1.3;
    // Trees and food gardens on neighbouring plots share pollinators.
    if((e.kind==='tree'||e.kind==='garden')&&state.entities.some(other=>other!==e&&
      (other.kind==='tree'||other.kind==='garden')&&active(other)&&distance(e,other)<R.pollinationRadius)){
     const ash=state.energy.pollution*(BACKGROUND_FALLOUT+(1-BACKGROUND_FALLOUT)*beaconExposure(state,e,beacons));
     rate*=1+(R.pollinationBonus-1)*(1-ash);
    }
    if((e.kind==='garden'||e.kind==='tree')&&knows(state,'grafting'))rate*=1.55;
    if(e.kind==='garden'&&(e.wateredUntil||0)>state.lifeElapsed)rate*=1.2;
    if(e.kind==='grazer'&&knows(state,'husbandry')&&state.residents.some(r=>distance(r,e)<R.noticeRadius))rate*=2.6;
    e.regrowth+=calendarDt*rate;
    while(e.regrowth>=1&&e.stock<e.capacity){e.stock++;e.regrowth--;}
   }
   if(e.kind==='grazer'){
    const angle=e.age*.10+e.originX;
    // A sustained low voice draws foraging animals toward the world-ball.
    // Their feeding stock travels with them, so lure location changes walking distances.
    const tone=state.signal;
    const follows=tone.level>R.hummingVolume&&tone.level<R.scareVolume&&tone.low>tone.high;
    const center=follows?state.ball:{x:e.originX,z:e.originZ};
    const tx=center.x+Math.cos(angle)*1.7,tz=center.z+Math.sin(angle)*1.3;
    const dx=tx-e.x,dz=tz-e.z,len=Math.hypot(dx,dz);
    if(len>.03){const scale=Math.min(1,dt*.66/len),x=e.x+dx*scale,z=e.z+dz*scale;if(walkable(x,z,e.radius)){e.x=x;e.z=z;e.heading=Math.atan2(dx,dz);}}
   }
  }
 }
 function updateBall(dt){
  const b=state.ball,people=state.residents;
  const demo=state.practice&&state.practiceAuto&&!(b.possessed>0);
  if(!people.length){if(state.practice){b.mood=.72;b.energy=.9;}else{b.mood=0;b.energy=0;}if(!state.practice||!(b.possessed>0||demo))return;}
  if(people.length){b.mood=people.reduce((s,r)=>s+r.mood,0)/people.length;
  b.energy=people.reduce((s,r)=>s+r.energy,0)/people.length;}
  if(b.resting){
   if(state.lifeElapsed>=b.resting.until||movement.x||movement.z){b.resting=null;notice('世界球伸了个懒腰，从床上爬起来。',b,2,'world-ball');}
   else{b.x=b.resting.x;b.z=b.resting.z;strideSpeeds.delete(b);return;}
  }
  if(b.possessed>0){
   relocate(b,R.visitorRadius);
   const input=Math.hypot(movement.x,movement.z);
   const speed=input?Math.min(R.ballSpeed,(strideSpeeds.get(b)||0)+R.ballAcceleration*dt):0;
   strideSpeeds.set(b,speed);
   const x=b.x+movement.x*speed*dt,z=b.z+movement.z*speed*dt;
   const px=b.x,pz=b.z;
   if(walkable(x,b.z,R.visitorRadius))b.x=x;
   if(walkable(b.x,z,R.visitorRadius))b.z=z;
   const moved=Math.hypot(b.x-px,b.z-pz);
   // Only the visitor's own steps leave things behind; the ball walking by itself leaves nothing.
   if(moved>0){dropTrace(moved);walkRecord(moved);}
  }else if(demo){
   // The tutorial's "the world takes over" demo: the ball walks a slow loop by itself.
   const a=state.practiceAuto,pts=a.points;
   let p=pts[a.at%pts.length];
   if(distance(b,p)<.45){a.at++;p=pts[a.at%pts.length];}
   b.id='world-ball';advance(b,p,1,dt);
  }else if(state.practice){
   // On the practice island a ball nobody steers simply waits where the tutorial left it.
   strideSpeeds.delete(b);
  }else if(b.cargo){
   if(reachable(COMMONS)){unloadBall();return;}
   b.id='world-ball';
   const dest=walkable(COMMONS.x,COMMONS.z,R.visitorRadius)?COMMONS:access(b,COMMONS);
   if(dest)advance(b,dest,.95,dt);
  }else{
   const target=people[Math.floor(now()/22)%people.length];
   if(distance(b,target)>2.2){
    b.id='world-ball';const pt=access(b,{...target,radius:.5});
    if(pt)advance(b,pt,1.05,dt);
   }else strideSpeeds.delete(b);
  }
 }
 function welcomeTravelers(){
  // Round 18: in 生存 / 探索 the cast is fixed at the six named balls — no travelers move in (the user saw 6 become 9).
  if(state.run)return;
  if(!state.residents.length||state.resources.food<(state.residents.length+TRAVELERS.length)*2)return;
  // An empty bed after a death does not mean that a settlement can host another family.
  if(state.energy.pollution>.68||state.residents.filter(p=>!p.ailing).length<state.residents.length/2)return;
  const isTraveler=p=>TRAVELERS.some(([name])=>name===p.name);
  if(state.residents.some(isTraveler)||state.deceased.some(isTraveler))return;
  const homes=state.entities.filter(s=>s.kind==='home'&&active(s));
  if(homes.length*R.homeCapacity-state.residents.length<TRAVELERS.length)return;
  const entries=[{x:BOUNDS.maxX-1,z:0},{x:BOUNDS.minX+1,z:0}];
  for(const entry of entries){
   if(!walkable(entry.x,entry.z))continue;
   let rooms=0,host=null;
   for(const home of homes){
    const beds=availableBeds(home);
    if(!beds.length||!pathfind(entry,doorstep(home),RESIDENT_RADIUS).length)continue;
    rooms+=beds.length;if(beds.length>=TRAVELERS.length)host=home;
   }
   if(!host||rooms-state.residents.length<TRAVELERS.length)continue;
   const newFamily=TRAVELERS.map((spec,i)=>{
    const pos={x:entry.x,z:entry.z+(i-1)*.68};
    const r=addResident(spec,walkable(pos.x,pos.z)?pos:entry);
    assign(r,'visit',host,R.strollTime,{label:'去新家认门'});return r;
   });
   saw('travelers');notice(newFamily.map(r=>r.name).join('、')+'见公仓有余粮、新屋有空床，从聚落边沿一起走了进来。',entry,8,newFamily[0].id);
   return;
  }
 }
 function updateHeat(dt){
  const e=state.energy,phase=CHAPTERS[state.stage],start=state.stage?CHAPTERS[state.stage-1].due:0;
  const seasonalCold=phase.cold+(phase.nextCold-phase.cold)*unit((state.elapsed-start)/(phase.due-start));
  const night=(1+Math.cos(TAU*state.elapsed/CALENDAR_DAY))/2;
  e.demand=unit(seasonalCold+night*.25*(.3+.7*seasonalCold));
  if(!beacons.length)e.running=false;
  else if(e.mode==='auto'){
   if(e.warmth>.93||e.demand<.24)e.running=false;
   else if(e.warmth<.62&&e.demand>=.24&&state.residents.some(p=>p.energy<.78&&beaconExposure(state,p,beacons)>.22))e.running=true;
  }else e.running=e.mode==='on';
  // Round 16 (B): wood the world ball fed to the monolith keeps it lit for LIT_SECONDS.
  if(beacons.length&&(state.litUntil||0)>state.lifeElapsed)e.running=true;
  if(e.running)e.runSeconds+=dt;
  e.warmth=unit(e.warmth+(e.running?(1-e.warmth)*.047:-(.008+e.demand*.009))*dt);
  const load=.0012+.00125*e.demand;
  const exhaust=e.running?dt*load*(1+.42*(beacons.length-1)):0;
  let captured=0;
  if(exhaust>0){
   const perFilter=exhaust*.86/beacons.length;
   for(const site of beacons){const held=Math.min(site.filter,perFilter);site.filter-=held;captured+=held;}
   updateFilterReading();
  }
  e.pollution=unit(e.pollution+exhaust-captured-.00024*dt);
 }
 function updateFilterReading(){
  state.energy.filter=beacons.length?beacons.reduce((sum,site)=>sum+site.filter,0)/beacons.length:0;
 }
 function installFilter(site,amount){
  state.energy.cleaned+=amount;site.filter=unit(site.filter+(knows(state,'filters')?.25:.15)*amount);updateFilterReading();
 }
 function recordSeason(due=state.goal.due){
  const e=state.energy,g=state.goal;
  state.chapters.push({id:g.id,title:g.title,due,visits:e.visits-g.initialVisits,
   coldSeconds:Math.round(e.coldSeconds-g.initialCold),pollution:e.pollution});
 }
 function finishGame(tier=null){
  if(state.ended)return;
  state.ended=true;state.ball.possessed=0;movement={x:0,z:0};
  const everyone=[...state.residents,...state.deceased],e=state.energy;
  const visitor=everyone.reduce((best,p)=>(p.warmVisits||0)>(best?.warmVisits||0)?p:best,null);
  const visit=visitor?visitor.name+'到碑旁取暖 '+visitor.warmVisits+' 次。':'这一个冬天，没有居民在碑脚完成取暖。';
  const soil=state.entities.filter(s=>['tree','garden'].includes(s.kind)&&active(s)).sort((a,b)=>beaconExposure(state,b,beacons)-beaconExposure(state,a,beacons))[0];
  const crop=soil?(beacons.length?'碑边的':'地里的')+KINDS[soil.kind].name+'目前以通常 '+Math.round(cropRegrowthFactor(state,soil,beacons)*100)+'% 的速度再生。':'地上已没有能继续收成的果树或菜圃。';
  const averageCold=e.coldSeconds/everyone.length;
  const lastDeath=state.deceased.at(-1);
  if(!state.residents.length){
   if(state.chapters.at(-1)?.id!==state.goal.id)recordSeason(state.elapsed);
   state.ball.mood=0;state.ball.energy=0;
   state.ending={id:'extinction',title:'最后的居民离世',description:lastDeath.name+'因'+DEATH_CAUSES[lastDeath.cause]+'离世。聚落中已经没有居民。'};
  }else if(e.pollution>.68)state.ending={id:'dependence',title:'碑脚的灰',description:'这十天，巨碑累计运转约 '+gameHours(e.runSeconds)+' 个游戏小时。'+crop};
  else if(averageCold>235)state.ending={id:'longNight',title:'回家取暖的路',description:'在房间和碑的余温之外，每位居民平均经历了约 '+gameHours(averageCold)+' 个游戏小时的严寒。'+visit};
  else state.ending={id:'grove',title:'冬末的生活',description:visit+crop};
  if(state.run&&!state.residents.length&&state.run.mode==='survival')state.ending={...ENDINGS16.out};
  if(state.run&&state.run.mode==='journey'){
   state.ending=journeyEnding(state);
  }else if(state.run&&state.residents.length){
   // 生存模式: the ending is one of the four tiers, whether chosen early or reached at the end of the winter.
   // Round 16 (C): three survival endings, decided at 冬末. Explore: 回忆 (all three 过往 seen) or 过路人 (left early).
   if(state.run.mode==='explore'){
    // Round 20 (13): four 探索 endings by how many of the three 过往 you saw (and, for the best one, how everyone is).
    state.ending=exploreEnding(state);
   }else{
    const h=colonyHealth(state);
    const id=!state.residents.length?'out':(state.deceased.length===0&&h.body>=.6)?'life':'lamp';
    state.ending={...ENDINGS16[id]};
   }
  }
  state.summary='居民到碑旁取暖 '+e.visits+' 次，自行营造 '+state.stats.built+' 处、拆解 '+state.stats.recycled+' 处，公仓共收到 '+state.stats.harvested+' 份物资。';
  if(state.stats.welcomed||state.stats.withdrew)state.summary+=' 抚摸时，居民有 '+state.stats.welcomed+' 次靠近、'+state.stats.withdrew+' 次缩开。';
  const resting=state.residents.filter(r=>r.ailing).map(r=>r.name);
  if(resting.length)state.summary+=' '+resting.join('、')+'仍在休养。';
  if(state.residents.length)state.summary+=' '+state.residents.length+' 位居民活到冬末。';
  if(state.deceased.length)state.summary+=' '+state.deceased.map(p=>p.name).join('、')+'在这个冬天离世。';
  const focus=state.residents.length?beacons[0]||COMMONS:lastDeath;
  notice(state.ending.title+'。'+state.ending.description,focus,10);
 }

 function inspectDrop(action){
  const {x,z,shape}=action;
  if(!finite(x)||!finite(z)||!Object.hasOwn(SHAPES,shape))return bad('请在石界以内选择投放位置。');
  if(state.entities.length>=R.maxSites)return bad('聚落已满，等待居民拆解旧址。');
  const hex=/^#[0-9a-f]{6}$/i.test(action.color)?parseInt(action.color.slice(1),16):null;
  const channel=hex===null?0:((hex>>16)>(hex&255)+40?1:((hex&255)>((hex>>8)&255)+30?2:0));
  const soil=Math.floor((x-BOUNDS.minX)/7)+Math.floor((z-BOUNDS.minZ)/6);
  const choices=SHAPES[shape],kind=choices[(Math.abs(soil)+channel)%choices.length];
  const fog=fogStrengthAt(state,{x,z})>FOG19.blindFrom;
  if(!siteFits(kind,x,z)){
   // In the fog nobody can see what is down there: the drop is allowed, and a building underneath is smashed.
   if(fog&&inBounds(kind,x,z)){
    const def=KINDS[kind],candidate={kind,x,z,radius:def.radius};
    const under=state.entities.filter(e=>footprintsOverlap(candidate,e,R.buildSpacing*.5));
    const smash=under.filter(e=>SMASHABLE.includes(e.kind)&&!e.damaged).map(e=>e.id);
    return {ok:true,kind,blind:true,smash,lost:!smash.length};
   }
   return bad('这里空间不足。请在石界以内留出能容下设施和入口的空地。');
  }
  return fog?{ok:true,kind,blind:true}:{ok:true,kind};
 }
 function inBounds(kind,x,z){
  const def=KINDS[kind],halfX=(def.width?def.width/2:def.radius),halfZ=(def.depth?def.depth/2:def.radius);
  if(x<BOUNDS.minX+halfX||x>BOUNDS.maxX-halfX||z<BOUNDS.minZ+halfZ||z>BOUNDS.maxZ-halfZ)return false;
  return !footprintsOverlap({kind,x,z,radius:def.radius},COMMONS,0)&&!boxes.some(b=>inBox({x,z},b,def.radius));
 }
 function drop(action){
  const check=inspectDrop(action);
  if(!check.ok)return check;
  const {kind}=check,{x,z,shape}=action;
  if(check.smash?.length||check.lost){
   const hit=check.smash.map(id=>siteById(id)).filter(Boolean);
   for(const site of hit){
    site.damaged={kind:'smashed',at:state.lifeElapsed};if(site.capacity)site.stock=0;effect(site,'smash');
    for(const r of state.residents)if(r.job?.siteId===site.id&&r.job.activity!=='mend')idle(r);
   }
   state.stats.smashed=(state.stats.smashed||0)+hit.length;changedTerrain();
   const near=state.residents.filter(r=>hit.some(s=>distance(r,s)<5));
   for(const r of near){r.mood=unit(r.mood-.05);face(r,'surprised');hop(r);}
   const text=hit.length?'雾里看不清：物件砸在了'+hit.map(s=>KINDS[s.kind].name).join('、')+'上，'+(hit.length>1?'它们':'它')+'成了废墟。要用 '+R.rebuildWood+' 份木料重建。':
    '雾里看不清：物件撞上了石头和矿脊，碎掉了。';
   notice(text,hit[0]||{x,z},8,hit[0]?.id||null,'disaster');
   return {...good(text),smashed:hit.map(s=>s.id)};
  }
  const spawned=makeSite(kind,x,z);
  const discovery=shape+'/'+kind;
  state.discoveries??=[];
  if(!state.discoveries.includes(discovery)){state.discoveries.push(discovery);learn(1);}
  if(state.run){state.run.drops=(state.run.drops||0)+1;}
  let sideNote='';
  const em=state.run?.mode==='journey'?state.run.emergency:null;
  if(em&&((em.kind==='cold'&&['home','monolith'].includes(kind))||(em.kind==='fog'&&kind==='monolith')||(em.kind==='drought'&&['garden','tree'].includes(kind)))){
   resolveJourneyEmergency('drop');
   sideNote='意外替大家挡住了眼前的危机，但也悄悄改变了小岛的节奏。';
  }else if(state.run?.mode==='journey'){
   const roll=random();
   if(roll<.45){
    for(const r of state.residents){r.mood=unit(r.mood+.07);face(r,'surprised');}
    sideNote='大家围过来看你留下的'+KINDS[kind].name+'，比你以为的还要开心。';
   }else{
    for(const r of state.residents){r.mood=unit(r.mood-.03);if(r.job&&distance(r,spawned)<4)idle(r);}
    if(state.run.nextEmergencyAt)state.run.nextEmergencyAt=Math.max(state.lifeElapsed+18,state.run.nextEmergencyAt-12);
    sideNote='新落下的'+KINDS[kind].name+'永久挤占了空地，小球们不得不绕道而行。';
   }
  }
  notice('桌面的物件化成了'+KINDS[kind].name+'。'+(sideNote?' '+sideNote:''),spawned,9,spawned.id,'gift');
  react('gift',spawned,{subject:spawned.id});
  let droppedFrag=null;
  if(state.gallery&&!state.practice){
   const onGround=new Set((state.gallery.worldFragments||[]).map(f=>f.id));
   const doneSet=new Set(state.gallery.collected||[]);
   let nextId=FRAGMENT_IDS.find(id=>!doneSet.has(id)&&!onGround.has(id));
   if(!nextId)nextId=FRAGMENT_IDS.find(id=>!doneSet.has(id));
   if(nextId){
    collectFragmentById(nextId,'drop',{x,z});
    droppedFrag=nextId;
   }
  }
  return {...good('生成了'+KINDS[kind].name+(sideNote?' · '+sideNote:'')),id:spawned.id,kind,sideNote,droppedFrag};
 }
 function collectFragmentById(fragId,source='pickup',at=null){
  if(!state.gallery)return null;
  state.gallery.worldFragments=(state.gallery.worldFragments||[]).filter(f=>f.id!==fragId);
  if(!state.gallery.collected.includes(fragId))state.gallery.collected.push(fragId);
  state.gallery.collectSeq=(state.gallery.collectSeq||0)+1;
  const count=state.gallery.collected.length;
  state.gallery.lastCollected={id:fragId,seq:state.gallery.collectSeq,source,at:state.lifeElapsed,count};
  const msg=source==='drop'
   ?'投放时降落了画作碎片（'+count+'/10），已自动收进图鉴！'
   :'收集到画作碎片（'+count+'/10），已收进图鉴！';
  notice(msg,at||state.ball,6,'world-ball','fragment');
  return {id:fragId,count,seq:state.gallery.collectSeq,msg};
 }
 function reachable(point){
  const b=state.ball;
  return distance(b,point)<=HAND_REACH&&walkable(b.x,b.z,HAND_RADIUS)&&segmentClear(b,point,HAND_RADIUS,HAND_RADIUS);
 }
 function unloadBall(){
  const b=state.ball,parcel=b.cargo;
  state.resources[parcel.kind]+=parcel.amount;state.stats.harvested+=parcel.amount;b.cargo=null;
  const message='世界球把 '+parcel.amount+' 份'+RESOURCE_NAMES[parcel.kind]+'送进了公仓。';
  b.lastAction={kind:'unload',targetId:'commons',x:COMMONS.x,z:COMMONS.z,time:now(),resource:parcel.kind};
  routes.delete('world-ball');strideSpeeds.delete(b);notice(message,COMMONS,5);
  return good(message);
 }
 function ballInteractions(){
  const ball=state.ball,choices=[];
  if(state.ended||ball.possessed<=0)return choices;
  function offer(kind,targetId,label,point,extra){
   choices.push({kind,targetId,label,x:point.x,z:point.z,...(extra||{})});
  }
  // Round 20 (A): in the tutorial's fog step the player does the 扫雾 (no 巨碑 on the practice island, so it is offered
  // right where the ball stands).
  if(state.practice&&state.practiceSweepOffer&&state.weather?.kind==='fog'&&!state.weather.sweep)offer('practiceSweep','ground','扫雾（真的能扫干净吗？）',ball,{tone:'ready'});
  // Round 20 (H): the 巨碑 can be used from any side — the point on its rim facing the world ball (like the tree).
  const ringPort=site=>{const dx=ball.x-site.x,dz=ball.z-site.z,d=Math.hypot(dx,dz)||1,r=site.radius+.22;return {x:site.x+dx/d*r,z:site.z+dz/d*r};};
  // Round 20 (H): while a building rests, its bubble stays — greyed, with the seconds left — instead of vanishing.
  const waitOffer=(kind,site,label,point)=>{const left=Math.max(1,Math.ceil((site.coolAt||0)-state.lifeElapsed));
   offer(kind,site.id,label+' · 还要 '+left+' 秒',point,{tone:'wait',wait:left,aside:false});};
  // Round 19: what a story step is waiting for right now (orange bubbles), and short 动作（目标） labels.
  const storyNeed=storyWants();
  const commonsOpen=!state.practice||!!state.practiceCommons;
  if(commonsOpen&&ball.cargo&&reachable(COMMONS))offer('unload','commons','存起来（'+RESOURCE_NAMES[ball.cargo.kind]+' +'+ball.cargo.amount+'）',COMMONS);
  // Taking things back out of the commons: food to feed or cook, wood to rebuild or stoke, stone for the filter.
  if(commonsOpen&&!ball.cargo&&!ball.resting&&reachable(COMMONS))for(const res of ['food','wood','stone']){
   if(state.resources[res]>=1)offer('withdraw','commons:'+res,'拿'+RESOURCE_NAMES[res],COMMONS,res==='stone'&&storyNeed.stone?{tone:'story'}:undefined);
  }
  // Putting something down has its own key (X), so E never drops what the ball is carrying by accident.
  if(ball.cargo&&state.traces.filter(t=>t.kind==='drop').length<R.traceCap.drop+3)choices.push({kind:'putDown',targetId:'ground',label:'放下'+RESOURCE_NAMES[ball.cargo.kind],x:ball.x,z:ball.z,aside:true});
  if(!ball.resting&&state.lifeElapsed>=(ball.restAfter||0))for(const site of state.entities){
   if(site.kind!=='home'||!active(site))continue;
   for(let i=0;i<R.homeCapacity;i++){const bed=bedPoint(site,i);
    if(distance(ball,bed)<.95&&!state.residents.some(p=>p.job?.activity==='rest'&&distance(p.job.dest,bed)<.15)){offer('restBed',site.id+'#'+i,'小憩（精力↑）',bed);break;}}
  }
  const cheerable=[];
  for(const resident of state.residents){
   if(!reachable(resident))continue;
   if(ball.cargo?.kind==='food'&&(resident.ailing&&resident.satiety<R.foodFloor||resident.satiety<.8)){
    offer('feedResident',resident.id,'喂食（'+resident.name+'）',resident);
   }
   // Round 17: a sick ball in survival can be walked to warmth.
   const needWarm=resident.sick||resident.frozen||(state.run?.mode==='journey'&&(resident.chill||0)>.55&&!resident.warmSpot);
   if(needWarm&&(hasWinter(state)||state.run?.mode==='journey'||state.practice)&&!(resident.escortUntil>state.lifeElapsed)&&!(resident.sick&&resident.indoors))
    offer('escort',resident.id,(resident.sick&&(state.run?.mode==='journey'||state.practice))?'带回团团屋休息（'+resident.name+'）':'带去取暖（'+resident.name+'）',resident,{tone:'ready'});
   // Round 18: a ball lost in the fog is led back by walking it home (no more 打气 to find it).
   if((resident.lostUntil||0)>state.lifeElapsed)offer('lead',resident.id,'带回家（'+resident.name+'）',resident);
   // Round 34: in the tutorial's Story step, show the orange 「说说话」 story bubble!
   if(state.practice&&state.practiceStep==='story'&&resident.practiceRole==='story'&&!(resident.encouragedUntil>now()))
    offer('encourage',resident.id,'说说话（'+resident.name+'）',resident,{tone:'story'});
   // Round 17: the tutorial never shows 打气 (it is not taught there, and it clashed with 送花 / 吃东西).
   if(!state.practice&&!(resident.encouragedUntil>now())&&!((resident.lostUntil||0)>state.lifeElapsed)){
    // Round 18: a ball whose 过往 waits to be heard gets 「说说话」 (orange, story) instead of 打气.
    const talk=hasPasts(state)&&!(state.run?.mode==='journey'&&state.run.emergency)&&!resident.frozen&&state.run.pasts?.find(x=>isStoryEligible(state,x)&&x.beat===0&&pastOf(x.id).who===resident.name&&!pastOf(x.id).face&&(!pastOf(x.id).tech||knows(state,pastOf(x.id).tech)));
    if(talk)offer('encourage',resident.id,'说说话（'+resident.name+'）',resident,{tone:'story'});
    // Round 19 (打气 spam): after a cheer the same ball gets no 打气 bubble for a while (cheerAgain).
    else if(!((resident.cheerAgain||0)>state.lifeElapsed))cheerable.push(resident);
   }
  }
  // Only the nearest ball gets a 打气 bubble, named, so it is clear who it is for.
  {const r=cheerable.sort((a,c)=>distance(ball,a)-distance(ball,c))[0];if(r)offer('encourage',r.id,'打气（'+r.name+'）',r);}
  // Things on the ground within reach: a dropped piece of wood, fruit or stone, or a small flower.
  const flowersNear=[];
  for(const t of state.traces){
   if(t.kind==='print'||distance(ball,t)>R.pickReach)continue;
   if(t.kind==='drop'&&(!ball.cargo||ball.cargo.kind===t.res))offer('pickUp',t.id,'捡起'+RESOURCE_NAMES[t.res],t,t.res==='stone'&&storyNeed.stone?{tone:'story'}:undefined);
   if(t.kind==='flower'&&(ball.flowers||0)<R.flowerCarry)flowersNear.push(t);
  }
  // Round 19: only the nearest flower gets a 采花 bubble, with its colour, so it is clear which one (the diorama
  // rings that flower). Orange when a story step is waiting for a flower.
  {const t=flowersNear.sort((a,c)=>distance(ball,a)-distance(ball,c))[0];
   if(t)offer('pickFlower',t.id,'采花（'+FLOWER_NAMES[(t.hue||0)%FLOWER_NAMES.length]+'）',t,storyNeed.flower&&!(ball.flowers>0)?{tone:'story'}:undefined);}
  if(ball.flowers>0)for(const resident of state.residents){
   if(reachable(resident))offer('giveFlower',resident.id,'送花（'+resident.name+'）',resident,pastWantsFlower(resident)?{tone:'story'}:undefined);
  }
  for(const site of (state.practice&&state.practiceStep==='story'?[]:state.entities)){
   if(site.damaged&&distance(ball,site)<site.radius+HAND_REACH+1.1){
    if(site.damaged.kind==='smashed'){if(ball.cargo?.kind==='wood')offer('mend',site.id,'重建（又能用了）',site);}
    else offer('mend',site.id,'修补（心情不再掉）',site);
   }
   if(site.depleted){
    if(distance(ball,site)<site.radius+HAND_REACH+1.5){
     const dLbl=site.kind==='ore'?'🧹 拆除空矿（按 E）':site.kind==='tree'?'🧹 拆除空树（按 E）':'🧹 拆除空圃（按 E）';
     offer('demolishDepleted',site.id,dLbl,site,{tone:'ready'});
    }
    continue;
   }
   if(!active(site))continue;
   const ready=state.lifeElapsed>=(site.coolAt||0);
   if(site.kind==='home'){
    // The kitchen: a pot by the food bowl. Food in, wood for the fire, then serve what comes out.
    const pot={x:site.x,z:site.z-.41};
    if(reachable(pot)){
     if(site.pot?.state==='ready')offer('cookServe',site.id,'端饭（大家吃饱）',pot);
     else if(!site.pot&&ball.cargo?.kind==='food')offer('cookStart',site.id,'做饭（更顶饱）',pot);
     else if(site.pot?.state==='cooking'&&ball.cargo?.kind==='wood')offer('cookFuel',site.id,'添柴（熟得快）',pot);
    }
   }else if(site.kind==='garden'&&site.stock<site.capacity){
    const bed={x:site.x-.22,z:clamp(ball.z,site.z+.3,site.z+KINDS.garden.depth/2-.25)};
    if(reachable(bed)){if(ready)offer('waterGarden',site.id,state.run?.mode==='journey'?'浇水':'浇水（长快一点）',bed);else waitOffer('waterGarden',site,'浇水',bed);}
   }else if(site.kind==='monolith'&&!state.energy.running){
    // Round 16 (B): 点亮巨碑 costs wood in hand. The bubble is green when the ball carries it, pale otherwise.
    const port=ringPort(site);
    if(reachable(port)&&!ready)waitOffer('lightMonolith',site,'点亮巨碑',port);
    else if(reachable(port)){
     const lbl=state.run?.mode==='journey'?'点亮巨碑':(ball.cargo?.kind==='wood'?'点亮巨碑（暖圈）':'点亮巨碑（要木料）');
     offer('lightMonolith',site.id,lbl,port);
     choices.at(-1).tone=ball.cargo?.kind==='wood'&&ball.cargo.amount>=LIGHT_WOOD?'ready':'pale';}
   }
   // Round 19 (扫雾): during a real fog the 巨碑 can push it away — or so it seems (see FOG19 / tickSweep).
   if(site.kind==='monolith'&&state.weather?.kind==='fog'&&!state.weather.sweep&&(state.weather.strength??1)>FOG19.blindFrom){
    const port=ringPort(site);
    if(reachable(port))offer('sweepFog',site.id,state.run?.mode==='journey'?'扫雾':'扫雾（真的能扫干净吗？）',port,{tone:'ready'});
   }
   // Round 20 (M): 换滤料（减灰）. With stone in hand, or — empty-handed — straight from the 公仓's stone (the 公仓
   // is everyone's store, and the 巨碑 stands right by it, so the ball can ask for a piece without fetching it).
   // Round 22: in journey mode, skip 换滤料 & 知识 grind; instead offer one-time 制作雾灯 skill at workshop.
   const isJourney=state.run?.mode==='journey';
   if(!isJourney&&site.kind==='monolith'&&site.filter<.85&&!ball.resting){
    const port=ringPort(site),fromCommons=!ball.cargo&&commonsOpen&&(state.resources.stone||0)>=1;
    if(reachable(port)&&(ball.cargo?.kind==='stone'||fromCommons))offer('serviceFilter',site.id,fromCommons?'换滤料（减灰 · 用公仓石料）':'换滤料（减灰）',port,fromCommons?{fromCommons:true}:undefined);
   }
   if(isJourney&&site.kind==='workshop'&&!knows(state,'lanterns')&&!ball.resting){
    const bench={x:site.x-.31,z:site.z-.39};
    if(reachable(bench)){
     const wHave=(state.resources.wood||0)+(ball.cargo?.kind==='wood'?ball.cargo.amount:0);
     const sHave=(state.resources.stone||0)+(ball.cargo?.kind==='stone'?ball.cargo.amount:0);
     const can=wHave>=LANTERN_COST.wood&&sHave>=LANTERN_COST.stone;
     const needStory=state.run.pasts?.some(x=>!x.done&&x.id==='doudou');
     const label=can?'制作雾灯':'制作雾灯 · 缺料';
     offer('craftLantern',site.id,label,bench,{tone:can?(needStory?'story':'ready'):'pale'});
    }
   }
   if(ball.cargo){
    if(!isJourney&&site.kind==='workshop'&&ball.cargo.kind!=='food'){
     const bench={x:site.x-.31,z:site.z-.39};
     if(reachable(bench)){const what='敲敲打打（'+(state.resources.knowledge>=KNOWLEDGE_CAP?'知识已满':'知识↑')+'）';if(ready)offer('craft',site.id,what,bench);else waitOffer('craft',site,'敲敲打打',bench);}
    }else if(['tree','ore','garden','grazer'].includes(site.kind)&&distance(ball,site)<site.radius+HAND_REACH+0.45){
     offer('cargoFull',site.id,'手里拿着东西 · 先回公仓放下',site,{tone:'wait',wait:1,waitMsg:'手里已经拿着东西了，先回公仓放下吧。',aside:false});
    }
    continue;
   }
   // Round 19: 敲敲打打 with empty hands is back (it was only offered with wood / stone in hand since round 16).
   // It is the everyday way to earn 知识 (💡); the workbench then rests for a few seconds.
   if(!isJourney&&site.kind==='workshop'&&!ball.resting){
    const bench={x:site.x-.31,z:site.z-.39};
    if(reachable(bench)){if(ready)offer('tinker',site.id,'敲敲打打（'+(state.resources.knowledge>=KNOWLEDGE_CAP?'知识已满':'知识↑')+'）',bench);else waitOffer('tinker',site,'敲敲打打',bench);}
   }
   const span=distance(ball,site),def=KINDS[site.kind];
   if(span>site.radius+HAND_REACH+HAND_RADIUS*2+0.25)continue;
   if(site.stock<1){
    if(['tree','ore','grazer'].includes(site.kind)){
     const wLbl=site.kind==='tree'?'果树长果中':site.kind==='ore'?'石料再生中':'苔兽歇息中';
     const sec=growthSeconds(site);
     const left=finite(sec)?Math.max(1,Math.ceil(sec)):999;
     const timeText=fmtTime(sec);
     offer('regrowing',site.id,wLbl+' · 还要 '+timeText,site,{tone:'wait',wait:left,waitText:timeText,aside:false});
    }
    continue;
   }
   let point;
   if(site.kind==='garden'){
    // The planted beds are reached from the central aisle or its front entrance.
    point={x:site.x-.22,z:clamp(ball.z,site.z+.3,site.z+def.depth/2-.25)};
    if(!reachable(point))continue;
   }else if(['tree','ore','grazer'].includes(site.kind)){
    const rim=Math.min(site.radius+R.residentRadius+0.12,span)/Math.max(.00001,span);
    point={x:site.x+(ball.x-site.x)*rim,z:site.z+(ball.z-site.z)*rim};
    if(distance(ball,site)>site.radius+HAND_REACH+0.45)continue;
   }else continue;
   // Round 20/25: in journey, keep resource bubbles ultra-clean without parentheses.
   const jn=state.run?.mode==='journey';
   const tag=jn?'':'（+'+Math.max(1,Math.min(2,site.stock|0))+'）',food=jn?'':'（食物 +'+Math.max(1,Math.min(2,site.stock|0))+'）';
   if(site.kind==='ore'){
    if(state.run?.mode==='journey'||oreReady(site))offer('gatherStone',site.id,'采石料'+tag,point,storyNeed.stone?{tone:'story'}:undefined);
    else waitOffer('gatherStone',site,'采石料',point);
   }
   else if(site.kind==='tree'){
    offer('gatherWood',site.id,'拾木料'+tag,point);
    offer('gatherFood',site.id,'摘果子'+tag,point);
   }else offer('gatherFood',site.id,(site.kind==='grazer'?'照料':'采收')+food,point);
  }
  // Round 16 (D): 过往 beats that need something brought (石料 / 小花), and picking up a 信物.
  if(hasPasts(state)&&!(state.run?.mode==='journey'&&state.run.emergency)){
   for(const p of state.run.pasts){
    if(!isStoryEligible(state,p))continue;
    const def=pastOf(p.id);
    if(p.beat===1&&def.need){
     const r=pastResident(def);
     if(def.need.kind==='stone'&&ball.cargo?.kind==='stone'){
      if(def.id==='baizhi'){const m=pastAnchor(def);if(distance(ball,m)<m.radius+HAND_REACH+1)offer('pastGive',p.id,'放石料（给'+def.who+'）',m,{tone:'story'});}
      else if(r&&reachable(r))offer('pastGive',p.id,'给石料（'+def.who+'）',r,{tone:'story'});
     }
     // Round 18: the flower step uses the normal 「把小花送给灯芯」 (see giveFlower), no separate window.
    }
    if(p.item?.shown&&!p.done&&distance(ball,p.item)<1.6)offer('pastPick',p.id,'捡起'+def.item,p.item,{tone:'story'});
   }
  }
  if(!state.practice&&state.averageNpc&&distance(ball,state.averageNpc)<2.25){
   offer('talkAverage','average-npc','找小均聊一聊',state.averageNpc,{tone:'avg'});
   offer('petAverage','average-npc','🤚 摸摸小均',state.averageNpc,{tone:'avg'});
   offer('playShark','average-npc','🦈 戳戳小鲨鱼',state.averageNpc,{tone:'avg'});
   offer('danceAverage','average-npc','🎶 一起转圈圈',state.averageNpc,{tone:'avg'});
   if((ball.flowers||0)>0)offer('giveFlowerAverage','average-npc','🌸 送小花给小均',state.averageNpc,{tone:'avg'});
   if(ball.cargo?.kind==='food')offer('feedAverage','average-npc','🍎 分享果子给小均',state.averageNpc,{tone:'avg'});
  }
  if(!state.practice&&state.gallery?.worldFragments?.length){
   for(const f of state.gallery.worldFragments){
    if(distance(ball,f)<1.85)offer('collectFragment',f.id,'拾取画作碎片',f,{tone:'story'});
   }
  }
  const rank=c=>c.wait?8:c.kind==='escort'?-1:c.kind==='collectFragment'?-0.5:c.kind==='talkAverage'?0.5:c.kind==='feedResident'?0:c.kind==='unload'?1:c.kind==='pickUp'?1.5:c.kind==='mend'?1.7:c.kind==='encourage'?3:c.kind==='withdraw'?3.2:c.kind==='putDown'?9:2;
  const wanted=state.priority;
  return choices.sort((a,b)=>rank(a)-rank(b)||distance(ball,a)-distance(ball,b)||
   Number(PICKUP[b.kind]===wanted)-Number(PICKUP[a.kind]===wanted));
 }
// ── Things to do at the buildings ─────────────────────────────────────────────
 const BUILDING_KINDS=['cookStart','cookFuel','cookServe','tinker','waterGarden','pulseMonolith'];
 function face(r,kind){state.emoteSerial=(state.emoteSerial||0)+1;r.emote={kind,id:state.emoteSerial,at:state.lifeElapsed};}
 function effect(site,kind){site.fx={kind,id:(state.fxSerial=(state.fxSerial||0)+1),at:state.lifeElapsed};}
 function useBuilding(kind,site){
  const b=state.ball,bag=state.resources,name=KINDS[site.kind].name;
  let message,resource=null;
  site.usedAt=state.lifeElapsed;
  if(kind==='cookStart'){
   resource='food';
   site.pot={state:'cooking',amount:b.cargo.amount,readyAt:state.lifeElapsed+R.cookTime,fuel:0};
   b.cargo=null;effect(site,'cook');
   message='食物下了锅，灶火点着了。约 '+R.cookTime+' 秒后来端；添点柴火会更快、也可能更香。';
   notice(message,site,4,site.id);
  }else if(kind==='cookFuel'){
   resource='wood';
   site.pot.fuel++;site.pot.readyAt-=2.2*b.cargo.amount;b.cargo=null;effect(site,'cook');
   message=site.pot.fuel>2?'柴添得太多，火大得有点危险！':'火更旺了，锅里咕嘟得更快。';
   notice(message,site,3,site.id);
  }else if(kind==='cookServe'){
   const {quality,amount}=site.pot,serving={great:amount*2+2,ok:amount*2,burnt:1}[quality];
   const eaters=state.residents.filter(r=>distance(r,site)<=R.pulseRadius).sort((a,c)=>distance(a,site)-distance(c,site));
   bag.food+=serving;site.pot=null;effect(site,'serve');
   const gain={great:[.32,.08],ok:[.2,.04],burnt:[.06,-.035]}[quality];
   eaters.forEach((r,i)=>{
    r.satiety=unit(r.satiety+gain[0]);r.mood=unit(r.mood+gain[1]);
    if(i<2){face(r,quality==='burnt'?'sad':'happy');if(i===0&&quality!=='burnt')hop(r);}
   });
   const crowd=eaters.length?'，'+eaters.slice(0,2).map(r=>r.name).join('、')+(quality==='burnt'?'皱起了眉':'围了过来'):'';
   message={great:'饭做得又香又足，入库 '+serving+' 份食物'+crowd+'。',ok:'饭做好了，入库 '+serving+' 份食物'+crowd+'。',
    burnt:'火大了，饭烧糊了一半，只救回 '+serving+' 份食物'+crowd+'。'}[quality];
   resource='food';if(quality==='great')saw('feast');notice(message,site,quality==='ok'?4:6,site.id);
  }else if(kind==='tinker'){
   site.coolAt=state.lifeElapsed+R.toolCooldown;effect(site,'tinker');
   const roll=random();
   const full=bag.knowledge>=KNOWLEDGE_CAP;
   if(full){bag.wood++;resource='wood';message='知识已经攒满了（上限 '+KNOWLEDGE_CAP+'），先去「建造与经营 › 科技」用掉一些。顺手削出一块木料，木料 +1。';}
   else if(roll<.22){learn(2);message='叮叮当当一阵，灵光一闪：知识 💡 +2。';}
   else if(roll<.9){learn(1);message='摸索出一点门道：知识 💡 +1。'+(roll>.62?'还削出一块木料，木料 +1。':'');if(roll>.62){bag.wood++;resource='wood';}}
   else{
    message='敲歪了，木屑飞了一地。';
    const near=nearest(state.residents,site);if(near&&distance(near,site)<R.noticeRadius){face(near,'surprised');message+=near.name+'吓了一跳。';}
   }
   notice('世界球在工坊里'+message,site,3,site.id);
  }else if(kind==='waterGarden'){
   site.coolAt=state.lifeElapsed+R.toolCooldown*.7;effect(site,'water');resource='food';
   // Round 16 (B): watering only helps a little — a small step of growth now and a short, mild speed-up.
   // Round 17: how much it helps is luck — a step of 8–24% of one plant's growth, then 30 s at +20% speed.
   if(site.drought||state.run?.emergency?.kind==='drought'){
    for(const e of state.entities)if(e.kind==='garden'&&e.drought){e.drought=false;e.stock=Math.max(e.stock||0,4);}
    site.drought=false;site.stock=Math.max(site.stock||0,4);site.wateredUntil=state.lifeElapsed+120;
    effect(site,'pulse');return {message:'浇过水，菜圃重新绿起来了！',resource:null};
   }
   const step=CRISIS17.waterMin+random()*(CRISIS17.waterMax-CRISIS17.waterMin),secs=Math.round(waterSeconds(site,step));
   if(site.stock<site.capacity)site.regrowth=Math.min(.999,(site.regrowth||0)+step);
   site.wateredUntil=state.lifeElapsed+30;
   message=site.stock<site.capacity?'菜圃喝了水，下一株提前了约 '+secs+' 秒'+(step>.19?'，这次浇得正好！':step<.11?'，不过这次没怎么吸进去。':'。'):'菜圃已经长满了，水只是让土更湿润。';
   notice('世界球给菜圃浇了水：'+message,site,3,site.id);
  }else{
   site.coolAt=state.lifeElapsed+R.pulseCooldown;effect(site,'pulse');
   const near=state.residents.filter(r=>distance(r,site)<=R.pulseRadius).sort((a,c)=>distance(a,site)-distance(c,site));
   const warmed=[],startled=[];
   for(const r of near.slice(0,4)){
    const roll=random();
    if(roll<.5){r.energy=unit(r.energy+.06);r.mood=unit(r.mood+.03);face(r,'happy');warmed.push(r.name);}
    else if(roll<.8){r.mood=unit(r.mood-.01);face(r,'surprised');startled.push(r.name);}
   }
   // Helping can backfire: every pulse warms the air a little and also shakes loose a little dust.
   state.energy.warmth=unit(state.energy.warmth+.04);state.energy.pollution=unit(state.energy.pollution+.012);
   message='巨碑嗡地亮起一圈光波'+(warmed.length?'，'+warmed.join('、')+'被暖光照得舒服':'')+
    (startled.length?(warmed.length?'，':'，')+startled.join('、')+'吓了一跳':'')+'。碑旁暖了一点，也多落了一点灰。';
   notice(message,site,5,site.id);
  }
  return {message,resource};
 }
 function tickPots(){
  for(const site of state.entities){
   const pot=site.pot;
   if(!pot||pot.state!=='cooking'||state.lifeElapsed<pot.readyAt)continue;
   const roll=random(),burnt=.1+.14*Math.max(0,pot.fuel-1),great=.2+.14*Math.min(2,pot.fuel);
   const quality=roll<burnt?'burnt':roll>1-great?'great':'ok';
   site.pot={state:'ready',amount:pot.amount,quality};effect(site,'ready');
   notice({great:'团团屋里飘出一阵格外香的饭味。',ok:'团团屋里飘出了饭香，锅好了。',burnt:'团团屋里飘出一股焦味。'}[quality],site,4,site.id);
  }
 }
// ── Footprints and little things left while the visitor steers the ball ──
 function dropTrace(moved){
  const b=state.ball;
  b.trail=(b.trail||0)+moved;
  if(b.trail<R.traceStep)return;
  b.trail-=R.traceStep;
  const roll=random();
  // The practice island keeps only what the current step set out: no stray footprint flowers.
  const kind=roll<R.printChance?'print':roll<R.printChance+R.flowerChance&&!state.practice?'flower':null;
  if(!kind)return;
  b.stepSide=-(b.stepSide||1);
  const side=kind==='print'?.13*b.stepSide:(random()<.5?-1:1)*(.45+random()*.3);
  const at={x:b.x+Math.cos(b.heading||0)*side,z:b.z-Math.sin(b.heading||0)*side};
  if(!walkable(at.x,at.z,.1))return;
  const same=state.traces.filter(t=>t.kind===kind);
  if(same.length>=R.traceCap[kind]){const old=same[0];state.traces.splice(state.traces.indexOf(old),1);}
  const trace={id:'trace-'+(++state.serial),kind,x:at.x,z:at.z,at:state.lifeElapsed,heading:b.heading||0};
  if(kind==='flower'){trace.hue=Math.floor(random()*4);walkMark('flower',at.x,at.z,trace.hue);}
  state.traces.push(trace);
 }
 // ── The world ball's trail, kept only while a person steers it (for the keepsake painting) ──
 function walkMark(type,x,z,hue=0){
  const w=state.walk,b=state.ball;
  if(b.possessed<=0)return;
  w.marks.push([+(x??b.x).toFixed(2),+(z??b.z).toFixed(2),type,hue]);
  if(w.marks.length>R.markCap)w.marks.splice(Math.floor(w.marks.length/2),1);
 }
 function walkRecord(moved){
  const w=state.walk,b=state.ball;
  w.gap+=moved;
  if(w.pts.length&&w.gap<w.step)return;
  w.gap=0;
  w.pts.push([+b.x.toFixed(2),+b.z.toFixed(2),Math.round(100*b.mood)]);
  if(w.pts.length>R.walkCap){w.pts=w.pts.filter((p,i)=>i%2===0||i===w.pts.length-1);w.step=Math.min(12,w.step*2);}
 }
 // A resident carrying a full load lets one piece slip; it lies on the ground until the world ball picks it up.
 function slipCargo(r,site){
  const drops=state.traces.filter(t=>t.kind==='drop');
  if(drops.length>=R.traceCap.drop)return;
  const a=random()*Math.PI*2,at={x:r.x+Math.cos(a)*.55,z:r.z+Math.sin(a)*.55};
  if(!walkable(at.x,at.z,.1))return;
  r.cargo.amount--;
  state.traces.push({id:'trace-'+(++state.serial),kind:'drop',res:r.cargo.kind,amount:1,x:at.x,z:at.z,at:state.lifeElapsed,heading:a});
  notice(r.name+'抱得太满，一份'+RESOURCE_NAMES[r.cargo.kind]+'掉在了'+KINDS[site.kind].name+'旁边。世界球可以去捡起来。',at,4,r.id,'trace');
 }
 function expireTraces(){
  if(state.traces.length)state.traces=state.traces.filter(t=>state.lifeElapsed-t.at<R.traceLife[t.kind]);
 }
 function resolveTrace(r,id){
  const i=state.traces.findIndex(t=>t.id===id);
  if(i<0)return;
  const t=state.traces[i],roll=random();
  let text;
  if(t.kind==='print'){
   if(roll<.55){face(r,'surprised');r.mood=unit(r.mood+.01);text=r.name+'凑近闻了闻世界球留下的脚印。';}
   else{face(r,'happy');hop(r);r.mood=unit(r.mood+.03);text=r.name+'踩着世界球的脚印蹦蹦跳跳玩了一会儿。';
    if(roll>.8)state.traces.splice(i,1);}
  }else if(t.kind==='drop'){
   state.traces.splice(i,1);r.satiety=unit(r.satiety+R.mealGain*.6*Math.min(2,t.amount));r.mood=unit(r.mood+.02);face(r,'happy');
   text=r.name+'发现地上有'+t.amount+'份吃的，坐下来吃掉了。';
  }else if(t.kind==='flower'){
   if(roll<.45){face(r,'love');r.mood=unit(r.mood+.04);text=r.name+'凑近闻了闻路边的小花，笑了。';}
   else if(roll<.72){face(r,'surprised');r.mood=unit(r.mood-.015);text=r.name+'一脚踩到了小花，赶紧缩回脚。';state.traces.splice(i,1);}
   else{face(r,'happy');r.mood=unit(r.mood+.03);r.flower={hue:t.hue||0,at:state.lifeElapsed};text=r.name+'摘下小花，戴在了头上。';state.traces.splice(i,1);}
  }
  notice(text,r,3,r.id,'trace');
 }
 function interact(action){
  const b=state.ball;
  if(b.possessed<=0)return bad('先点击「操控世界球」，再靠近想帮忙的地方。');
  b.possessed=Math.max(b.possessed,R.possessIdle);
  const choices=ballInteractions();
  const target=choices.find(c=>(action.kind===undefined?!c.aside:c.kind===action.kind)&&
   (action.targetId===undefined||c.targetId===action.targetId));
  if(!target){
   if(action.targetId!==undefined)return bad('已经够不到这个目标，或这件事已经做完了。');
   return bad(b.cargo?'在岛中央的公仓旁可以卸货。':'走近居民、果树、菜圃、矿脊或苔兽，就能出手帮忙。');
  }
  const {kind,targetId,x,z}=target;
  if(target.wait)return bad(target.waitMsg||(target.waitText?('它还在长，还要 '+target.waitText+'才能再用。'):('它还在歇着，还要 '+target.wait+' 秒才能再用。')));
  if(kind==='practiceSweep'){const w=state.weather;state.practiceSweepOffer=false;w.sweep={at:state.lifeElapsed,x:b.x,z:b.z,outcome:'back',len:5,told:true};b.lastAction={kind,targetId,x,z,time:now(),resource:null};return good('你扫了一下，一圈光把雾推开了……');}
  if(kind==='unload')return unloadBall();
  if(kind==='mend'){
   const site=state.entities.find(e=>e.id===targetId),rebuilt=site.damaged.kind==='smashed';
   if(rebuilt)b.cargo=null;
   repairDamage(site,'世界球和大家一起');
   b.lastAction={kind,targetId,x,z,time:now(),resource:rebuilt?'wood':null};return good((rebuilt?'用木料重建好了':'修好了')+KINDS[site.kind].name+'。');
  }
  if(kind==='withdraw'){
   const res=targetId.split(':')[1],amount=Math.min(2,state.resources[res]);
   state.resources[res]-=amount;b.cargo={kind:res,amount};state.stats.taken=(state.stats.taken||0)+amount;
   const use={food:'可以喂给饿了的小球，放进团团屋的锅里，或放在地上让它们自己来拿。',wood:'可以去重建废墟、给灶添柴，或在木工坊制样换知识。',stone:'可以去巨碑换滤料（少落灰），或在木工坊制样换知识。'}[res];
   const text='世界球从公仓取出 '+amount+' 份'+RESOURCE_NAMES[res]+'：'+use;
   notice(text,COMMONS,3,'world-ball');
   b.lastAction={kind,targetId,x:COMMONS.x,z:COMMONS.z,time:now(),resource:res};
   return good(text);
  }
  if(kind==='putDown'){
   const c=b.cargo,a=(b.heading||0),at={x:b.x+Math.sin(a)*.55,z:b.z+Math.cos(a)*.55};
   const spot=walkable(at.x,at.z,.1)?at:{x:b.x,z:b.z};
   state.traces.push({id:'trace-'+(++state.serial),kind:'drop',res:c.kind,amount:c.amount,x:spot.x,z:spot.z,at:state.lifeElapsed,heading:a,placed:true});
   b.cargo=null;
   const text='世界球把'+c.amount+'份'+RESOURCE_NAMES[c.kind]+'放在了地上。'+(c.kind==='food'?'饿了的小球路过会拿去吃。':'谁都可以再捡起来。');
   notice(text,spot,3,'world-ball','trace');
   b.lastAction={kind,targetId,x:spot.x,z:spot.z,time:now(),resource:c.kind};
   return good(text);
  }
  if(kind==='demolishDepleted'){
   const idx=state.entities.findIndex(e=>e.id===targetId);
   if(idx<0)return bad('这里已经清理过了。');
   const site=state.entities.splice(idx,1)[0];
   changedTerrain();
   const shapeHint=site.kind==='ore'?'「▬ 长条」开出新的矿脊':'「● 圆形」种出新的'+KINDS[site.kind].name;
   const msg=KINDS[site.kind].name+'已拆除！想要新的材料，点右上角「📦 投放」→ 选'+shapeHint+'放在空地上，静置 3 秒就会长出来。';
   notice(msg,site,9,'world-ball','discovery');
   return {...good(msg),depletedPop:{title:'🧹 已拆除空'+KINDS[site.kind].name,sub:'点右上角「📦 投放」选'+shapeHint+'放空地，静置 3 秒就会长出新的！'}};
  }
  if(kind==='talkAverage'&&state.averageNpc){
   const av=state.averageNpc;
   av.talked=true;if(state.gallery)state.gallery.talked=true;
   const cnt=(state.gallery?.collected||[]).length;
   const lines=[
    '你好呀！我是小均，大家画笔下的「平均值小球」～',
    '我身上藏着 10 位观众不同的心情与笔触，已找到 '+cnt+'/10 张碎片啦！',
    '我怀里这只小鲨鱼超软的，可以戳戳它或者摸摸我哦～',
    '你对我做表情（1–6）的时候，我也会跟着摆出不同表情回应你！',
    '头顶的小橙花说，今天的风吹在果树和菜圃上软绵绵的呢～',
    '地图角落和「📦 投放」里都藏着构成我的画作碎片，逛逛看吧！',
    '如果果树或矿脊采空了，走近按 E 拆掉，再用「📦 投放」就能长出新的哦！',
    '不管雪下多大，只要大家待在一起，心里就会像有团小火苗一样暖暖的。'
   ];
   const line=lines[(av.talkIdx=(av.talkIdx||0)+1)%lines.length];
   av.hopAt=state.lifeElapsed;
   av.emote={kind:'happy',until:state.lifeElapsed+3.6};
   av.lookAtUntil=state.lifeElapsed+4.2;
   av.pauseUntil=Math.max(av.pauseUntil||0,state.lifeElapsed+3.2);
   av.speech={text:line,until:state.lifeElapsed+6.5};
   notice('小均：'+line,av,7,'average-npc','averageTalk');
   return {...good(line),avgSfx:'avgTalk'};
  }
  if(kind==='petAverage'&&state.averageNpc){
   const av=state.averageNpc;
   av.hopAt=state.lifeElapsed;
   av.emote={kind:'love',until:state.lifeElapsed+4.2};
   av.lookAtUntil=state.lifeElapsed+3.6;
   av.pauseUntil=Math.max(av.pauseUntil||0,state.lifeElapsed+2.6);
   av.hearts={id:(av.hearts?.id||0)+1,at:state.lifeElapsed,count:4};
   const petLines=[
    '嘿嘿，被摸摸了好开心～ ♥',
    '哇！怀里的小鲨鱼也觉得痒痒的～',
    '软绵绵的蹭蹭你～最喜欢和你一起散步啦！',
    '耳朵都要摇起来啦～再多摸两下嘛！',
    '今天的小岛风好温柔呀，谢谢你来看我～',
    '蹦蹦跳跳！感觉浑身充满暖暖的力气～'
   ];
   const line=petLines[Math.floor(random()*petLines.length)];
   av.speech={text:line,until:state.lifeElapsed+5.8};
   notice('小均：'+line,av,5,'average-npc','averageTalk');
   return {...good(line),avgPet:true};
  }
  if(kind==='playShark'&&state.averageNpc){
   const av=state.averageNpc;
   av.hopAt=state.lifeElapsed;
   av.emote={kind:random()<0.5?'surprised':'shy',until:state.lifeElapsed+4.0};
   av.lookAtUntil=state.lifeElapsed+3.6;
   av.pauseUntil=Math.max(av.pauseUntil||0,state.lifeElapsed+2.8);
   av.hearts={id:(av.hearts?.id||0)+1,at:state.lifeElapsed,count:3};
   const sharkLines=[
    '呜哇！小鲨鱼被戳得晃来晃去啦～ 🦈',
    '小鲨鱼说：它其实是一只很温柔的毛绒鲨鱼哦！',
    '嘿嘿，小鲨鱼最喜欢贴贴了，你也摸摸它的背鳍吧～',
    '哎呀！小心不要把小鲨鱼逗笑掉啦～ ♪'
   ];
   const line=sharkLines[Math.floor(random()*sharkLines.length)];
   av.speech={text:line,until:state.lifeElapsed+5.8};
   notice('小均：'+line,av,5,'average-npc','averageTalk');
   return {...good(line),avgSfx:'avgTalk'};
  }
  if(kind==='danceAverage'&&state.averageNpc){
   const av=state.averageNpc;
   av.hopAt=state.lifeElapsed;
   av.danceAt=state.lifeElapsed;
   av.emote={kind:'happy',until:state.lifeElapsed+4.2};
   av.lookAtUntil=state.lifeElapsed+3.6;
   av.pauseUntil=Math.max(av.pauseUntil||0,state.lifeElapsed+2.6);
   av.hearts={id:(av.hearts?.id||0)+1,at:state.lifeElapsed,count:3};
   const danceLines=[
    '转圈圈咯～ ♪ 呼呼！头顶的小橙花也在转呢！',
    '哇哈哈！和小鲨鱼一起跳个圆舞曲～ ✨',
    '左边一圈，右边一圈，烦恼全部甩掉啦！'
   ];
   const line=danceLines[Math.floor(random()*danceLines.length)];
   av.speech={text:line,until:state.lifeElapsed+5.8};
   notice('小均：'+line,av,5,'average-npc','averageTalk');
   return {...good(line),avgPet:true};
  }
  if(kind==='giveFlowerAverage'&&state.averageNpc){
   if(!(b.flowers>0))return bad('手里还没有小花呢。');
   b.flowers=Math.max(0,(b.flowers||0)-1);
   const av=state.averageNpc;
   av.hopAt=state.lifeElapsed;
   av.emote={kind:'love',until:state.lifeElapsed+5.0};
   av.lookAtUntil=state.lifeElapsed+4.2;
   av.pauseUntil=Math.max(av.pauseUntil||0,state.lifeElapsed+3.2);
   av.hearts={id:(av.hearts?.id||0)+1,at:state.lifeElapsed,count:5};
   const line='哇！好香的小花～我要把它别在小鲨鱼旁边！♥';
   av.speech={text:line,until:state.lifeElapsed+6.2};
   notice('小均：'+line,av,6,'average-npc','averageTalk');
   return {...good('把小花送给了小均！'),avgPet:true};
  }
  if(kind==='feedAverage'&&state.averageNpc){
   if(b.cargo?.kind!=='food')return bad('手里没有果子或食物呢。');
   b.cargo.amount--;if(b.cargo.amount<=0)b.cargo=null;
   const av=state.averageNpc;
   av.hopAt=state.lifeElapsed;
   av.emote={kind:'happy',until:state.lifeElapsed+4.8};
   av.lookAtUntil=state.lifeElapsed+4.0;
   av.pauseUntil=Math.max(av.pauseUntil||0,state.lifeElapsed+3.0);
   av.hearts={id:(av.hearts?.id||0)+1,at:state.lifeElapsed,count:4};
   const line='啊呜～好甜的果子！谢谢你分享给我和小鲨鱼～ 🍎';
   av.speech={text:line,until:state.lifeElapsed+6.2};
   notice('小均：'+line,av,6,'average-npc','averageTalk');
   return {...good('把果子分给了小均！'),avgPet:true};
  }
  if(kind==='collectFragment'&&state.gallery){
   const r=collectFragmentById(targetId,'pickup',{x,z});
   if(!r)return bad('没有找到画作碎片。');
   return {...good(r.msg),collectedFrag:r};
  }
  if(kind==='restBed'){
   b.resting={x,z,since:state.lifeElapsed,until:state.lifeElapsed+R.restBedTime,heading:b.heading||0};b.x=x;b.z=z;b.restAfter=state.lifeElapsed+R.restBedTime+20;
   movement={x:0,z:0};
   const roommates=state.residents.filter(r=>distance(r,b)<3.2);
   for(const r of roommates){r.mood=unit(r.mood+.03);r.energy=unit(r.energy+.15);face(r,'happy');}
   const text='世界球钻进被窝「小憩」一会儿'+(roommates.length?'；同屋的'+roommates.map(r=>r.name).slice(0,2).join('、')+'也跟着打了个盹，精力 +15%':'；屋里安安静静')+'。按方向键就会起床。';
   notice(text,b,3,'world-ball');
   b.lastAction={kind,targetId,x,z,time:now(),resource:null};
   return good(text);
  }
  let message,resource=null,hue;
  if(kind==='pickUp'||kind==='pickFlower'){
   const i=state.traces.findIndex(t=>t.id===targetId),t=state.traces[i];
   state.traces.splice(i,1);
   if(kind==='pickUp'){
    resource=t.res;
    if(b.cargo)b.cargo.amount+=t.amount;else b.cargo={kind:t.res,amount:t.amount};
    message='世界球捡起了地上的一份'+RESOURCE_NAMES[t.res]+'。带回岛中央的公仓就能入库。';
   }else{
    hue=t.hue||0;b.flowers=(b.flowers||0)+1;b.flowerHue=hue;
    message='世界球摘下一朵小花，别在头上。走近一位小球，就能把花送给它。';
   }
   notice(message,t,3,'world-ball','trace');
   b.lastAction={kind,targetId,x,z,time:now(),resource,hue};
   return good(message);
  }
  if(kind==='giveFlower'){
   const r=state.residents.find(p=>p.id===targetId);
   b.flowers--;hue=b.flowerHue;
   const lift=CRISIS17.flowerMin+random()*(CRISIS17.flowerMax-CRISIS17.flowerMin);
   r.mood=unit(r.mood+lift);face(r,'love');hop(r);r.flower={hue,at:state.lifeElapsed};
   r.reaction={kind:'pet',x:b.x,z:b.z,subject:'world-ball',started:now(),until:now()+R.reactionSpan};r.attendedAt=now();
   saw('flower');message=r.name+'收到世界球送的小花，把它戴在了头上（心情 +'+Math.round(lift*100)+'%）。';notice(message,r,4,r.id);walkMark('flower',r.x,r.z,hue);
   const story=pastWantsFlower(r);
   if(story){const def=pastOf(story.id);advancePast(story,2);storyMark(story,r);message=def.who+'把花插在帽檐上，笑了。'+def.itemHint;notice(message,r,9,r.id,'story');}
   b.lastAction={kind,targetId,x,z,time:now(),resource:null,hue};
   return good(message);
  }
  if(kind==='feedResident'){
   const r=state.residents.find(p=>p.id===targetId);
   resource='food';r.satiety=unit(r.satiety+R.mealGain);
   if(--b.cargo.amount===0)b.cargo=null;
   message=r.name+'吃下世界球送来的一份食物。';notice(message,r,5,r.id);
  }else if(kind==='escort'){
   const r=state.residents.find(p=>p.id===targetId);
   if(!r?.sick&&!(state.run?.mode==='journey'&&(r?.chill||0)>.55)&&!r?.frozen)return bad('它现在不需要人陪。');
   if((r.escortRetry||0)>state.lifeElapsed)return bad(r.name+'还缩着，过几秒再试。');
   if(random()<CRISIS17.escortRefuse){r.escortRetry=state.lifeElapsed+CRISIS17.escortRetry;face(r,'sad');
    message=r.name+'冷得迈不开步，没有跟上来。过 '+CRISIS17.escortRetry+' 秒再试试。';notice(message,r,4,r.id);}
   else{r.escortUntil=state.lifeElapsed+CRISIS17.escortSeconds;r.escortRetry=0;face(r,'happy');idle(r);
    message=r.name+'慢慢站起来，跟着你走，一直跟到暖和的地方为止（团团屋或亮着的巨碑光圈，'+CRISIS17.escortSeconds+' 秒内）。';notice(message,r,5,r.id);}
  }else if(kind==='lead'){
   const r=state.residents.find(p=>p.id===targetId);
   if(!r||!((r.lostUntil||0)>state.lifeElapsed))return bad('它没有走丢。');
   r.lostUntil=0;r.followUntil=state.lifeElapsed+CRISIS17.followSeconds;idle(r);face(r,'happy');
   message='找到'+r.name+'了！它会一直跟着你，直到回到团团屋或公仓旁。';notice(message,r,6,r.id,'recovery');
  }else if(kind==='encourage'){
   const resident=state.residents.find(r=>r.id===targetId);
   resident.reaction={kind:'pet',x:b.x,z:b.z,subject:'world-ball',started:now(),until:now()+R.reactionSpan};
   resident.attendedAt=now();
   const cheer=Math.round(CRISIS17.cheerMin+random()*(CRISIS17.cheerMax-CRISIS17.cheerMin));
   resident.encouragedUntil=now()+cheer;resident.cheerAgain=state.lifeElapsed+CHEER_AGAIN;
   resident.mood=unit(resident.mood+R.maxPetMood);
   message=resident.name+'收到鼓励，接下来 '+cheer+' 秒做事更有劲。';
   {const story=pastTalk(resident,null);if(story){message=story;notice(story,resident,9,resident.id,'story');}}
   notice(message,resident,4,resident.id);
  }else if(kind==='serviceFilter'){
   resource='stone';
   const amount=target.fromCommons?Math.min(2,Math.floor(state.resources.stone)):b.cargo.amount;
   if(target.fromCommons){state.resources.stone-=amount;resource=null;}else b.cargo=null;
   installFilter(siteById(targetId),amount);
   message='世界球'+(target.fromCommons?'从公仓拿了 ':'用 ')+amount+' 份石料换上新滤料：再点亮时落灰会少一些。';
   notice(message,target,6,targetId);
  }else if(kind==='craft'){
   const site=siteById(targetId);resource=b.cargo.kind;
   if(--b.cargo.amount<=0)b.cargo=null;
   site.coolAt=state.lifeElapsed+R.toolCooldown;effect(site,'tinker');
   const gained=learn(1);
   message=gained?'世界球用手边的'+RESOURCE_NAMES[resource]+'在工作台敲敲打打，摸索出一点门道：知识 +1。'
    :'知识已经攒满了（上限 '+KNOWLEDGE_CAP+'），先去「建造与经营 › 科技」用掉一些。';
   notice(message,site,4,site.id);
  }else if(kind==='pastGive'||kind==='pastPick'){
   const p=state.run?.pasts?.find(x=>x.id===targetId),def=p&&pastOf(p.id);
   if(!p||!def)return bad('这里没有这段过往。');
   if(kind==='pastGive'){
    if(def.need.kind==='stone'){if(--b.cargo.amount<=0)b.cargo=null;resource='stone';}
    else b.flowers=Math.max(0,(b.flowers||0)-1);
    advancePast(p,2);storyMark(p,b);
    message=def.who+'收下了。'+def.itemHint;
   }else{
    p.item.shown=false;p.done=true;p.doneAt=state.run.found.length;state.run.found.push('past-'+p.id);
    // Round 19: the only cutscene of a story, played after its last step, at the place it belongs to.
    storyCut(p,'memory',pastStage(pastOf(p.id)));
    message='捡起了'+def.who+'的'+KEEPSAKE_WORD+'「'+def.item+'」。';
   }
   notice(message,b,6,'world-ball','story');
  }else if(kind==='lightMonolith'){
   const site=siteById(targetId);
   if(!(b.cargo?.kind==='wood'&&b.cargo.amount>=LIGHT_WOOD))return bad('点亮巨碑需要手里有 '+LIGHT_WOOD+' 份木料。木料可以从果树拾取，或到公仓取。');
   if(state.energy.running)return bad('巨碑已经亮着了。');
   b.cargo.amount-=LIGHT_WOOD;if(b.cargo.amount<=0)b.cargo=null;
   state.litUntil=state.lifeElapsed+LIT_SECONDS;state.energy.running=true;resource='wood';
   effect(site,'pulse');
   for(const r of state.residents.filter(r=>distance(r,site)<=R.pulseRadius).slice(0,4)){
    const roll=random();
    if(roll<.5){r.energy=unit(r.energy+.06);r.mood=unit(r.mood+.03);face(r,'happy');}
    else if(roll<.8){r.mood=unit(r.mood-.01);face(r,'surprised');}
   }
   message='巨碑亮起来了，地上那圈光是暖的。约 '+LIT_SECONDS+' 秒后会慢慢暗下去；亮着的时候会落灰。';
   notice(message,site,6,site.id);
  }else if(kind==='craftLantern'){
   const site=siteById(targetId);
   if(knows(state,'lanterns'))return bad('已经学会「雾灯」了。');
   const wHand=b.cargo?.kind==='wood'?b.cargo.amount:0,sHand=b.cargo?.kind==='stone'?b.cargo.amount:0;
   const wTotal=(state.resources.wood||0)+wHand,sTotal=(state.resources.stone||0)+sHand;
   if(wTotal<LANTERN_COST.wood||sTotal<LANTERN_COST.stone)return bad('还需要 '+Math.max(0,LANTERN_COST.wood-wTotal)+' 份木料、'+Math.max(0,LANTERN_COST.stone-sTotal)+' 份石料才能制作雾灯。');
   let needW=LANTERN_COST.wood,needS=LANTERN_COST.stone;
   if(wHand>0){const u=Math.min(wHand,needW);b.cargo.amount-=u;needW-=u;if(b.cargo.amount<=0)b.cargo=null;}
   if(needW>0)state.resources.wood-=needW;
   if(sHand>0){const u=Math.min(sHand,needS);b.cargo.amount-=u;needS-=u;if(b.cargo.amount<=0)b.cargo=null;}
   if(needS>0)state.resources.stone-=needS;
   state.tech.push('lanterns');
   effect(site,'pulse');
   message='做成了「雾灯」！大雾里看得更远、扫雾更准，小球也不容易迷路了。';
   notice(message,site,8,site.id,'story');
  }else if(kind==='sweepFog'){
   const site=siteById(targetId),w=state.weather;
   if(w?.kind!=='fog'||w.sweep)return bad('现在没有能扫的雾。');
   const odds=state.tech.includes('lanterns')?FOG19.sweepOddsLantern:FOG19.sweepOdds,roll=random();
   const outcome=roll<odds.clear?'clear':roll<odds.clear+odds.back?'back':'drift';
   w.sweep={at:state.lifeElapsed,x:site.x,z:site.z,outcome,told:false};
   effect(site,'pulse');
   message='你按住巨碑扫了一下，一圈光把雾往外推开……看起来散了？';
   notice(message,site,6,site.id,'weather');
  }else if(BUILDING_KINDS.includes(kind)){
   const site=siteById(targetId);
   ({message,resource}=useBuilding(kind,site));
  }else{
   const site=siteById(targetId);resource=PICKUP[kind];
   if(kind==='gatherStone'&&!oreReady(site))return bad('矿脊刚被采过，过 '+Math.ceil(site.mineReadyAt-state.lifeElapsed)+' 秒才能再采。');
   if(kind==='gatherStone')site.mineReadyAt=state.lifeElapsed+ORE_COOLDOWN;
   const amount=Math.min(2,site.stock);
   site.stock-=amount;b.cargo={kind:resource,amount};
   if(state.run?.mode==='journey'&&['tree','ore','garden'].includes(site.kind)){
    site.uses=(site.uses||0)+1;
    if(site.uses>=2){
     site.depleted=true;site.stock=0;
     const shapeTip=site.kind==='ore'?'「▬ 长条」':'「● 圆形」';
     message='取到最后 '+amount+' 份'+RESOURCE_NAMES[resource]+'，这座'+KINDS[site.kind].name+'已采空！走近按 E（或点底部按钮）即可拆除；想长出新的，点右上角「📦 投放」选'+shapeTip+'放到空地上。';
     b.lastAction={kind,targetId,x,z,time:now(),resource};
     notice(message,site,6,site.id);
     return {...good(message),depletedPop:{title:'🪵 '+KINDS[site.kind].name+'已采空',sub:'走近按 E 拆除后，点右上角「📦 投放」选'+shapeTip+'放空地，3 秒就会长出新的！'}};
    }else{
     message='从'+KINDS[site.kind].name+'取到 '+amount+' 份'+RESOURCE_NAMES[resource]+'，带回岛中央的公仓即可入库。';
    }
   }else{
    message='从'+KINDS[site.kind].name+'取到 '+amount+' 份'+RESOURCE_NAMES[resource]+'，带回岛中央的公仓即可入库。';
   }
   notice(message,site,6,site.id);
  }
  b.lastAction={kind,targetId,x,z,time:now(),resource};
  return good(message);
 }
 function command(action={}){
  const result=commandInner(action);
  if(state.practice&&state.ball.possessed>0)state.ball.possessed=1e6;
  if(result?.ok&&state.run&&['interact','pet','emote','drop'].includes(action.type))state.run.actions++;
  return result;
 }
 function commandInner(action={}){
  if(action.type==='runChoice')return runChoice(action);
  if(action.type==='triggerEmergency'&&state.run?.mode==='journey'){
   if(action.force){state.ended=false;state.cutscene=null;state.run.emergency=null;state.weather=null;for(const s of state.entities){s.drought=false;if(s.damaged)s.damaged=null;}for(const r of state.residents){r.lostUntil=0;r.followUntil=0;r.escortUntil=0;r.sick=false;r.ailing=false;r.chill=0;}}
   return triggerJourneyEmergency(action.kind)?good('触发紧急事件'):bad('无法触发');
  }
  if(action.type==='previewMemory'){
   const def=pastOf(action.id);if(!def)return bad('没有这段过往');
   state.ended=false;state.cutscene=null;state.cutsceneQueue=[];
   if(state.run?.emergency)state.run.emergency=null;
   const at=pastStage(def);
   state.cutscene={id:def.id,kind:'memory',serial:(state.cutsceneSerial=(state.cutsceneSerial||0)+1),at:at?{x:at.x,z:at.z,...(at.anchor?{anchor:{x:at.anchor.x,z:at.anchor.z}}:{})}:null,started:state.lifeElapsed};
   return good('预览回忆：'+def.who);
  }
  if(action.type==='previewEnding'){
   state.cutscene=null;state.cutsceneQueue=[];
   if(!state.run)startRun('journey',null);
   state.ended=false;
   const tier=action.tier||'memory';
   const failed=Array.isArray(action.failed)?action.failed:[];
   state.run.emergenciesFailed=[...failed];
   state.run.emergenciesSolved=failed.length?1:3;
   const wantDone=tier==='passerby'?0:tier==='partial'?1:3;
   if(state.run.pasts){state.run.pasts.forEach((p,i)=>{p.done=i<wantDone;p.beat=p.done?2:0;});}
   for(const r of state.residents){r.mood=tier==='family'?.92:.55;r.health=1;r.sick=false;r.ailing=false;}
   state.run.finished=true;finishGame();
   return good('预览结局：'+tier);
  }
  if(action.type==='previewReset'){
   state.ended=false;state.cutscene=null;state.cutsceneQueue=[];
   if(state.run){state.run.emergency=null;state.run.finished=false;}
   state.weather=null;
   return good('已回到小岛');
  }
  if(action.type==='continueJourney'){
   if(state.run?.mode!=='journey'||!state.run.winterOver||state.ended)return bad('冬天还没过去。');
   state.run.continued=true;
   notice('冬天过去了，现在可以安静地补完剩下的故事，想走时再点「结束这一趟」。',state.ball,6,'world-ball','run');
   return good('进入自由探索');
  }
  if(action.type==='endTrip'){
   if(state.ended)return bad('这一局已经结束了。');
   if(state.run?.mode==='journey'){
    state.run.finished=true;finishGame();return good('这一趟结束了');
   }
   // Round 16 (C/D): 探索 — end this trip whenever the player likes. All three 过往 seen → 回忆; otherwise 过路人.
   if(state.run?.mode!=='explore')return bad('现在不能结束这一趟。');
   state.run.finished=true;finishGame();return good('这一趟结束了');
  }
  if(action.type==='skipCutscene'){state.cutscene=null;const next=state.cutsceneQueue?.shift();if(next){const p=state.run?.pasts?.find(x=>x.id===next.id);if(p)storyCut(p,next.kind,next.at);}return good();}
  if(state.ended)return bad('这一轮已结束。再放下一件物品就能开始新一轮。');
  if(action.type==='mode')return startRun(action.mode,action.difficulty,action.pasts);
  if(action.type==='nav'){
   if(action.kind===null){state.nav=null;return good('已收起路线');}
   // Round 17: 「指引」 for one 过往 in 探索 — a route to whoever or whatever its next step needs.
   if(action.kind==='past'){
    const p=hasPasts(state)&&state.run.pasts?.find(x=>x.id===action.id&&!x.done);
    if(!p)return bad('这段过往已经看完了。');
    state.nav={kind:'past',id:p.id};return good('指引：去找'+pastOf(p.id).who);
   }
   // Round 20 (K): 指引 to one ball (a sick / lost one named in the 主线 bubble).
   if(action.kind==='resident'){const r=state.residents.find(x=>x.id===action.id);if(!r)return bad('找不到它了。');state.nav={kind:'resident',id:r.id};return good('指引：去找'+r.name);}
   if(action.kind!=='commons'&&!KINDS[action.kind])return bad('没有这样的地方。');
   state.nav={kind:action.kind};return good('前往'+(action.kind==='commons'?'公仓':KINDS[action.kind].name));
  }
  if(action.type==='practice'&&!state.practice)return bad('只有练习岛可以这样摆放。');
  if(action.type==='practiceGoal'&&!state.practice)return bad('只有练习岛有练习目标。');
  if(action.type==='release'&&state.practice)return good('练习时世界球一直由你操控。');
  if(state.practice&&String(action.type||'').startsWith('practice'))return practiceCommand(action);
  if(state.practice&&state.practiceLock&&['possess','move','interact','jump','pet','emote','keepalive'].includes(action.type))return bad('世界正在替你操控，你现在动不了。');
  if(state.cutscene&&['move','interact','jump','pet','emote','drop'].includes(action.type))return bad('故事正在播放，看完就能继续。');
  if(action.type==='sound'){
   for(const k of ['low','mid','high','level'])state.signal[k]=unit(finite(action[k])?action[k]:0);
   if(!state.ended&&state.signal.level>R.scareVolume&&state.lifeElapsed>=state.soundAfter){
    state.soundAfter=state.lifeElapsed+R.soundCooldown;
    const heard=react('sound',state.ball),r=heard[0]||nearest(state.residents,state.ball);
    r.mood=unit(r.mood-.055);if(r)hop(r);
    notice(r.name+'被一声响动惊得抬起了头。',r,5,r.id);
   }
   return good();
  }
  switch(action.type){
   case 'drop':return drop(action);
   case 'interact':{const result=interact(action);
    // Round 18: helping a ball leaves a mark in that ball's colour on the 足迹画.
    if(result.ok){const r=state.residents.find(p=>p.id===action.targetId);if(r&&action.kind!=='giveFlower')walkMark('help',r.x,r.z,r.color??0xf2e6c9);else if(!r)walkMark('act');}
    return result;}
   case 'possess':{
    if(state.ball.possessed>0)return bad('你已经在操控世界球了。');
    state.ball.possessed=R.possessTime;movement={x:0,z:0};strideSpeeds.delete(state.ball);routes.delete('world-ball');
    notice('世界球停下脚步，等待来访者带路。',state.ball,4);
    return good('你正在操控世界球');
   }
   case 'move':{
    if(state.ball.possessed<=0)return bad('请先点击「操控世界球」。');
    const dx=finite(action.dx)?action.dx:0,dz=finite(action.dz)?action.dz:0;
    const length=Math.max(1,Math.hypot(dx,dz));movement={x:dx/length,z:dz/length};
    if(finite(action.heading))state.ball.heading=action.heading;
    // Any steering keeps the visitor in charge; release is counted from the last input.
    if(movement.x||movement.z||finite(action.heading))state.ball.possessed=R.possessIdle;
    return good();
   }
   case 'jump':{
    // A hop is a visible greeting; the next one waits until the ball has landed.
    const b=state.ball;
    if(b.jump&&state.lifeElapsed<b.jump.at+R.jumpTime)return bad('');
    b.jump={id:(b.jump?.id||0)+1,at:state.lifeElapsed};
    if(b.possessed>0)b.possessed=Math.max(b.possessed,R.possessIdle);
    const run=state.run;
    if(run?.mode==='journey'&&run.emergency&&run.ritual&&state.lifeElapsed-run.ritual.at<=8){
     const used=run.ritualCount||0;
     if(used>=2){
      run.ritual=null;
      return good('本局共鸣暖光已用完（0/2），请亲自处理当前危机。');
     }
     run.ritual.jumps=(run.ritual.jumps||0)+1;
     if(run.ritual.jumps===1){
      return good('✨ 共鸣蓄力中（1/2）：再跳 1 下即可释放「共鸣暖光」！');
     }
     if(run.ritual.jumps>=2){
      run.ritual=null;
      run.ritualCount=used+1;
      effect(b,'pulse');
      resolveJourneyEmergency('ritual');
      return good('✨ 共鸣暖光已释放（本局剩余 '+(2-run.ritualCount)+'/2 次）！一圈暖光平息了危机。');
     }
    }
    return good();
   }
   case 'emote':{
    if(!Object.hasOwn(EMOTES,action.kind))return bad('没有这种表情。');
    const b=state.ball,serial=(state.emoteSerial||0)+1;state.emoteSerial=serial;
    b.emote={kind:action.kind,id:serial,at:state.lifeElapsed};walkMark('face');
    if(state.run?.mode==='journey'&&state.run.emergency&&(state.run.ritualCount||0)<2){
     state.run.ritual={at:state.lifeElapsed,jumps:0};
     const left=2-(state.run.ritualCount||0);
     notice('✨ 共鸣蓄力：8 秒内连跳 2 下可释放「共鸣暖光」暂缓危机（剩余 '+left+'/2 次）。',b,4,'world-ball','run');
    }
    if(b.possessed>0)b.possessed=Math.max(b.possessed,R.possessIdle);
    const moodful=state.lifeElapsed>=(state.emoteMoodAfter||0);
    const target=emoteTarget();
    let avgReplied=false;
    if(state.averageNpc&&!state.practice&&distance(state.averageNpc,b)<2.6){
     const av=state.averageNpc;
     avgReplied=true;
     av.lookAtUntil=state.lifeElapsed+3.6;
     av.pauseUntil=Math.max(av.pauseUntil||0,state.lifeElapsed+2.6);
     av.hopAt=state.lifeElapsed;
     const rxMap={
      happy:{em:'happy',txt:'嘻嘻！一起开心蹦蹦跳～ ♪'},
      love:{em:'shy',txt:'哇…收到你的爱心啦！小鲨鱼也脸红了 ♥'},
      surprised:{em:'surprised',txt:'咦？！怎么突然吓一跳呀？'},
      cheer:{em:'happy',txt:'好耶！给你加满暖暖的元气！✨'},
      sad:{em:'shy',txt:'别难过呀，给你抱抱我的小鲨鱼～'},
      angry:{em:'surprised',txt:'呜哇…我把小鲨鱼抱紧一点，先别生气嘛～'},
     };
     const rx=rxMap[action.kind]||{em:'happy',txt:'嘿嘿，收到你的表情啦～'};
     av.emote={kind:rx.em,until:state.lifeElapsed+4.2};
     av.speech={text:rx.txt,until:state.lifeElapsed+6.0};
     if(action.kind==='love')av.hearts={id:(av.hearts?.id||0)+1,at:state.lifeElapsed,count:3};
     notice('小均：'+rx.txt,av,5,'average-npc','averageTalk');
    }
    if(!target){
     if(avgReplied)return {...good('小均看到了你的表情，开心地回应了你！'),avgSfx:'avgTalk'};
     const text='世界球'+EMOTE_ALONE[action.kind]+'，附近没有小球看到。';
     return good(text);
    }
    if(moodful)state.emoteMoodAfter=state.lifeElapsed+R.emoteMoodGap;
    // 1. The target answers, and its mood moves by a random amount in the matching direction.
    const dist=distance(target,b),reply=pickEmoteReply(target,action.kind,dist);
    let fled=false,delta=0;
    if(reply){
     state.emoteSerial++;target.emote={kind:reply,id:state.emoteSerial,at:state.lifeElapsed};
     delta=(EMOTE_EFFECT[action.kind]?.[reply]||0)*(.5+random());
     if(moodful&&delta)target.mood=unit(target.mood+delta);
     if(['surprised','happy','love'].includes(reply)&&random()<.6)hop(target);
     if(action.kind==='angry'&&['surprised','sad'].includes(reply)&&['wander','visit'].includes(target.activity)&&
        random()<.3+.4*(1-dist/EMOTE_REACH)){shyAway(target,b);hop(target);fled=true;}
    }
    // 2. Bystanders: only a mild, low-probability glance, and at most one of them shows a face.
    let glanced=null;
    if(random()<.2){
     glanced=nearest(state.residents.filter(r=>r!==target&&distance(r,b)<R.noticeRadius),b)||null;
     if(glanced){
      state.emoteSerial++;
      const echo=action.kind==='angry'?'surprised':action.kind==='sad'?'sad':'happy';
      glanced.emote={kind:echo,id:state.emoteSerial,at:state.lifeElapsed};
      if(moodful)glanced.mood=unit(glanced.mood+(EMOTE_EFFECT[action.kind]?.[echo]||0)*.3);
     }
    }
    const tag=fled?'flee':(reply||'none');
    const text='世界球'+EMOTE_TO[action.kind].replace('{n}',target.name)+'，'+target.name+EMOTE_ANSWER[tag]+
      (glanced?'；旁边的'+glanced.name+'也看了一眼':'')+'。';
    if(fled||delta<=-.04||delta>=.055)notice(text,target,4,target.id);
    const story=pastTalk(target,action.kind);
    if(story){notice(story,target,9,target.id,'story');return good(story);}
    return good(text);
   }
   case 'keepalive':{
    if(state.ball.possessed<=0)return bad('请先点击「操控世界球」。');
    state.ball.possessed=Math.max(state.ball.possessed,R.possessIdle);return good();
   }
   case 'release':state.ball.possessed=0;movement={x:0,z:0};strideSpeeds.delete(state.ball);
    return good(state.ball.cargo?'世界球接过物资，自己走回公仓。':'世界球已恢复自主活动');
   case 'pet':{
    const nearAvg=state.averageNpc&&!state.practice&&distance(state.averageNpc,state.ball)<2.8;
    if(state.lifeElapsed<state.petAfter)return bad('等世界球的呼吸平静再抚摸。');
    state.petAfter=state.lifeElapsed+(nearAvg?0.25:R.petInterval);
    if(state.ball.possessed>0)state.ball.possessed=Math.max(state.ball.possessed,R.possessIdle);
    state.ball.touchedAt=now();
    // Repeated pets on the world ball in a short span raise soft hearts above it (residents only smile).
    const stroke=who=>{
     const t=state.lifeElapsed,window=R.petStreakWindow;
     const times=(who.petTimes||[]).filter(at=>t-at<window);
     times.push(t);who.petTimes=times;
     if(times.length>=R.petHeartsAt)who.hearts={id:(who.hearts?.id||0)+1,at:t,count:times.length};
    };
    stroke(state.ball);
    const nearby=state.residents.filter(r=>distance(r,state.ball)<R.noticeRadius);
    const welcomed=[],withdrawn=[];
    for(const r of nearby){
     const needsQuiet=['rest','camp'].includes(r.activity)||r.energy<.22||r.satiety<.2||r.mood<.28;
     r.reaction={kind:needsQuiet?'withdraw':'pet',subject:'world-ball',x:state.ball.x,z:state.ball.z,
      started:now(),until:now()+R.reactionSpan};r.attendedAt=now();
     // A touch is a small thing: it lifts a mood only a little, and only once in a while for the same resident.
     const fresh=!(state.lifeElapsed<(r.pettedAt??-Infinity)+R.petMoodGap);
     if(needsQuiet){if(fresh)r.mood=unit(r.mood-.02);withdrawn.push(r.name);}
     else{welcomed.push(r.name);if(fresh){r.mood=unit(r.mood+R.maxPetMood);r.pettedAt=state.lifeElapsed;}
      r.encouragedUntil=now()+R.encouragementTime;face(r,'happy');}
    }
    let avgPet=false;
    if(state.averageNpc&&!state.practice&&distance(state.averageNpc,state.ball)<2.6){
     const av=state.averageNpc;
     avgPet=true;
     av.hopAt=state.lifeElapsed;
     av.emote={kind:'love',until:state.lifeElapsed+4.0};
     av.lookAtUntil=state.lifeElapsed+3.5;
     av.pauseUntil=Math.max(av.pauseUntil||0,state.lifeElapsed+2.8);
     av.hearts={id:(av.hearts?.id||0)+1,at:state.lifeElapsed,count:3};
     const petLines=['嘿嘿，被摸摸了好开心～ ♥','哇！怀里的小鲨鱼也觉得痒痒的～','软绵绵的蹭蹭你～最喜欢和你一起散步啦！','耳朵都要摇起来啦～再多摸两下嘛！','今天的小岛风好温柔呀，谢谢你来看我～','蹦蹦跳跳！感觉浑身充满暖暖的力气～'];
     av.speech={text:petLines[Math.floor(random()*petLines.length)],until:state.lifeElapsed+6.0};
     welcomed.push('小均');
    }
    state.stats.welcomed+=welcomed.length;state.stats.withdrew+=withdrawn.length;
    const reply=[welcomed.length?welcomed.join('、')+'向世界球靠了靠':'',
     withdrawn.length?withdrawn.join('、')+'缩了缩身子，想安静一会儿':''].filter(Boolean).join('。')||'世界球轻轻晃了晃，身边没有居民';
    notice(reply+'。',state.ball,6);return {...good(reply+'。'),avgPet};
   }
   case 'power':{
    if(!['auto','on','off'].includes(action.mode))return bad('没有这种供能方式。');
    const e=state.energy;if(e.mode===action.mode)return good('供能方式保持原状。');
    e.mode=action.mode;updateHeat(0);
    const message={auto:'居民重新接手巨碑，会按附近同伴的需要启停。',on:'巨碑保持供能，碑边开始蓄热和落灰。',off:'巨碑停止供能，碑脚会慢慢散热。'}[e.mode];
    const source=beacons[0]||COMMONS;notice(message,source,6,source.id);return good(message);
   }
   case 'research':{
    const tech=TECH.find(t=>t.id===action.id);
    if(!tech||tech.practiceOnly&&!state.practice)return bad('没有这项技术。');
    if(knows(state,tech.id))return bad('已掌握这项技术。');
    if(!tech.requires.every(id=>knows(state,id)))return bad('请先研习前置技术。');
    if(state.resources.knowledge<tech.cost)return bad('知识还不够：在木工坊敲打、制样，发现新图鉴或盖新房子来攒。');
    state.resources.knowledge-=tech.cost;state.tech.push(tech.id);
    notice('居民掌握了'+tech.name+'。',state.entities.find(e=>e.kind==='workshop')||COMMONS,7);
    return good('已掌握'+tech.name);
   }
   case 'priority':{
    const resource=action.resource;
    if(resource!==null&&!Object.hasOwn(R.priorities,resource))return bad('没有这种生产物资。');
    if(state.priority===resource)return good('分工已经生效。');
    state.priority=resource;
    for(const r of state.residents)shiftWork(r);
    const text=resource?'居民会优先采集'+RESOURCE_NAMES[resource]+'。':'居民恢复自主分工。';
    notice(text,COMMONS,3);return good(text);
   }
   default:return bad('未识别的操作。');
  }
 }
 function hop(r){r.jump={id:(r.jump?.id||0)+1,at:state.lifeElapsed};}
 function maybeHop(r){
  if(r.ailing&&(r.health??1)<.55)return;
  if(r.jump&&state.lifeElapsed<r.jump.at+R.jumpTime)return;
  if(['rest','camp','warm','study','eat','build','salvage','repair','service'].includes(r.activity))return;
  // Hops are cosmetic and rare: a per-resident period and a hash gate keep the group from jumping together,
  // and nothing here consumes the seeded world random.
  const happy=(r.mood||0)>.66,period=happy?8.5:21;
  let h=2166136261;for(const c of r.id||'r')h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
  const beat=Math.floor((state.lifeElapsed+(h%1000)/1000*period)/period);
  if(r.hopBeat===beat)return;
  r.hopBeat=beat;
  const gate=(Math.imul(h^(beat*2654435761),2246822519)>>>0)/4294967296;
  if(gate>(happy?.5:.3))return;
  if(beat>0&&(happy||['wander','visit'].includes(r.activity)))hop(r);
 }
 function shyAway(r,from){
  const dx=r.x-from.x,dz=r.z-from.z,span=Math.max(.25,Math.hypot(dx,dz));
  const pt={x:bounded(r.x+dx/span*4.2,BOUNDS.minX,BOUNDS.maxX,1),z:bounded(r.z+dz/span*4.2,BOUNDS.minZ,BOUNDS.maxZ,1)};
  assign(r,'wander',pt,Math.min(R.strollTime,3.2),{label:'被吓得走开了'});
 }
 // ── Weather and small disasters ───────────────────────────────────────────────
 function indoors(p){
  return state.entities.some(s=>s.kind==='home'&&active(s)&&Math.abs(p.x-s.x)<KINDS.home.width/2&&Math.abs(p.z-s.z)<KINDS.home.depth/2-.55);
 }
 const SITE_NAME=s=>KINDS[s.kind].name;
 function fogStrengthFor(){
  const run=state.run;
  if(run?.mode==='explore'||(run?.mode==='journey'&&run.winterOver))return FOG19.explore;
  if(run?.mode==='survival'||run?.mode==='journey')return run.difficulty==='easy'?FOG19.easy:FOG19.hard;
  return 1;
 }
 function startWeather(kind,length){
  const len=length||(kind==='rain'?R.rainLength:kind==='fog'?R.fogLength:R.stormLength),id=++state.weatherSerial;
  state.weather={kind,id,start:state.elapsed,until:state.elapsed+len,
   strikeAt:kind==='storm'?state.elapsed+len*(.25+random()*.3):null,heavy:kind==='storm'&&random()<.6,struck:false,flooded:false};
  if(kind==='fog')state.weather.strength=fogStrengthFor();
  saw(kind);
  if(kind==='fog'){
   const light=state.weather.strength<=FOG19.blindFrom;
   notice(light?'起了一层薄雾。远处有点朦胧，身边的事照样看得清。':'起大雾了。只看得清世界球身边一小圈；投放地图上也只看得见身边的建筑。这时什么地方都能投放，但砸到看不见的房子，它就会变成废墟。'+(state.entities.some(e=>e.kind==='monolith')?'可以去巨碑旁试试「扫雾」。':''),COMMONS,7,null,'weather');return;}
  if(kind==='rain')notice('下雨了。在外面淋雨的小球心情会慢慢变差，有的跑回屋里躲雨。',COMMONS,7,null,'weather');
  else notice('雷雨要来了！天一下子暗了，远处传来闷闷的雷声。',COMMONS,8,null,'weather');
  for(const r of state.residents){
   if(r.ailing||r.cargo||!reconsiderable(r)||indoors(r)||random()>=.55)continue;
   const house=nearest(state.entities.filter(s=>s.kind==='home'&&active(s)),r);
   if(house)assign(r,'rest',house,R.restTime,{label:'回屋躲雨'});
  }
 }
 function strikeLightning(){
  const w=state.weather;w.struck=true;saw('lightning');
  const pool=state.entities.filter(e=>active(e)&&!e.damaged&&['tree','garden','ore','workshop','home'].includes(e.kind));
  if(!pool.length)return;
  const weight=e=>e.kind==='tree'?4:e.kind==='garden'?2:1;
  let roll=random()*pool.reduce((t,e)=>t+weight(e),0),site=pool[0];
  for(const e of pool){roll-=weight(e);if(roll<=0){site=e;break;}}
  const lost=site.capacity?site.stock:0;
  site.damaged={kind:'burnt',at:state.lifeElapsed};if(site.capacity)site.stock=0;
  if(site.life>0)site.wear=Math.min(.95,(site.wear||0)+.3);
  effect(site,'strike');w.strikeId=site.id;w.strikeX=site.x;w.strikeZ=site.z;
  const near=state.residents.filter(r=>distance(r,site)<6);
  for(const r of near){r.mood=unit(r.mood-.08);face(r,'surprised');hop(r);}
  for(const r of state.residents)if(!near.includes(r))r.mood=unit(r.mood-.02);
  notice('轰！一道闪电劈中了'+SITE_NAME(site)+(lost?'，'+lost+'份能收的东西全毁了':'')+(near.length?'。'+near.slice(0,2).map(r=>r.name).join('、')+'吓得跳了起来':'')+'。修好它之前，那里什么也长不出来。',site,9,site.id,'disaster');
 }
 function floodLowland(){
  const w=state.weather;w.flooded=true;saw('flood');
  const gardens=state.entities.filter(e=>e.kind==='garden'&&active(e)&&!e.damaged);
  for(const g of gardens){g.damaged={kind:'flooded',at:state.lifeElapsed};g.stock=0;}
  const bag=state.resources,food=Math.min(bag.food,2+Math.floor(random()*3)),wood=Math.min(bag.wood,Math.floor(random()*2)+1);
  bag.food-=food;bag.wood-=wood;w.lost={food,wood};
  for(const r of state.residents){r.mood=unit(r.mood-.05);if(random()<.4)face(r,'sad');}
  notice('雨下得太大，低处积了水：'+(gardens.length?gardens.length+'片菜圃被淹':'地里泡了水')+(food||wood?'，公仓里泡坏了'+[food?food+'份食物':'',wood?wood+'份木料':''].filter(Boolean).join('、'):'')+'。大家得一起把菜圃修好。',gardens[0]||COMMONS,9,gardens[0]?.id||null,'disaster');
 }
 function repairDamage(site,who){
  const was=site.damaged.kind;site.damaged=null;saw('mend');
  if(site.capacity)site.stock=Math.min(site.capacity,Math.max(site.stock,1));
  const helpers=state.residents.filter(r=>distance(r,site)<4.5);
  for(const r of helpers){r.mood=unit(r.mood+.05);face(r,'happy');}
  state.stats.repairs++;
  notice(who+(was==='smashed'?'重建好了被砸坏的':'修好了被'+DAMAGE_WORD[was]+'的')+SITE_NAME(site)+'。大家松了一口气，心情好了一点。',site,7,null,'recovery');changedTerrain();
 }
 function tickWeather(calendarDt){
  const w=state.weather;
  if(w){
   if(w.kind==='storm'&&!w.struck&&state.elapsed>=w.strikeAt)strikeLightning();
   if(w.heavy&&!w.flooded&&state.elapsed>=w.start+(w.until-w.start)*.7)floodLowland();
   const drip=w.kind==='fog'?0:R.rainMood*calendarDt*(w.kind==='storm'?1.6:1);
   for(const r of state.residents)if(!indoors(r))r.mood=unit(r.mood-drip);
   if(state.elapsed>=w.until){
    state.weather=null;state.weatherAfter=state.elapsed+R.weatherCheck*2;
    const broken=state.entities.some(e=>e.damaged);
    notice(w.kind==='fog'?'雾散了，远处又看得清了。'+(state.entities.some(e=>e.damaged?.kind==='smashed')?'被砸坏的地方要用木料重建。':''):w.kind==='rain'?'雨停了，草地湿漉漉的。':'雷雨过去了。'+(broken?'被弄坏的地方要有人去修。':''),COMMONS,5,null,'weather');
   }
   return;
  }
  // Wild flowers come up now and then, for residents (and the world ball) to find.
  if(Math.floor(state.elapsed/12)>Math.floor((state.elapsed-calendarDt)/12)&&random()<R.wildFlowerChance&&state.traces.filter(t=>t.kind==='flower').length<R.traceCap.flower){
   const at={x:BOUNDS.minX+3+random()*(BOUNDS.maxX-BOUNDS.minX-6),z:BOUNDS.minZ+3+random()*(BOUNDS.maxZ-BOUNDS.minZ-6)};
   if(walkable(at.x,at.z,.2))state.traces.push({id:'trace-'+(++state.serial),kind:'flower',hue:Math.floor(random()*4),x:at.x,z:at.z,at:state.lifeElapsed,heading:0,wild:true});
  }
  if(state.elapsed<60||state.elapsed<(state.weatherAfter||0))return;
  state.weatherAfter=state.elapsed+R.weatherCheck;
  // Round 17: 大雾 is fun, so in 探索 it is the most common weather (45%).
  if(state.run?.mode==='journey'){
   // Round 23: weather in journey is driven cleanly by single-shot emergency events (no random stacking).
   return;
  }
  if(random()<R.weatherChance){const roll=random();
   if(state.run?.mode==='explore')startWeather(roll<FOG19.exploreFogShare?'fog':roll<.7?'rain':'storm');
   else startWeather(roll<.42?'rain':roll<.7?'storm':'fog');}
 }
 // Round 19: after the sweep's clear spell, say what really happened.
 function tickSweep(){
  const sw=state.weather?.kind==='fog'?state.weather.sweep:null;
  if(!sw||sw.told||state.lifeElapsed-sw.at<(sw.len??FOG19.sweepSeconds))return;
  sw.told=true;
  const text={clear:'扫雾成功！大雾真的散开了！',back:'糟糕！大雾卷回来了，比刚才还要浓！',drift:'巨碑旁边清了，但雾飘到了岛外围，别处更浓了！'}[sw.outcome];
  if(sw.outcome==='clear')state.weather.until=Math.min(state.weather.until,state.elapsed+4);
  if(sw.outcome==='back')state.weather.until+=20;
  notice(text,{x:sw.x,z:sw.z},8,null,'weather');
 }
 function wiltFlowers(){
  for(const r of state.residents)if(r.flower&&state.lifeElapsed-r.flower.at>R.flowerWear){r.flower=null;}
 }
 // ── Round 12: one purpose per run (survival / explore), the tutorial's practice island, crowding ──
 function saw(tag){const run=state.run;if(run&&!run.seen.includes(tag))run.seen.push(tag);}
 function placeRelics(){
  // A few small things hidden on the island for 探索模式, each near a landmark, found by walking close.
  const spots=[];
  for(const [i,[name,hint,near]] of RELICS.entries()){
   const anchor=state.entities.find(e=>e.kind===near)||COMMONS;
   for(let k=0;k<24;k++){
    const a=random()*TAU,d=(anchor.radius||1)+1.6+random()*2.4,x=anchor.x+Math.sin(a)*d,z=anchor.z+Math.cos(a)*d;
    if(walkable(x,z,.4)){spots.push({id:'relic-'+i,name,hint,x:+x.toFixed(2),z:+z.toFixed(2)});break;}
   }
  }
  return spots;
 }
 function startRun(mode,difficulty,picked){
  if(!['survival','explore','journey'].includes(mode))return bad('没有这种玩法。');
  if(state.run)return bad('这一局已经选好了玩法。');
  const hasDiff=mode==='survival'||mode==='journey';
  state.run={mode,difficulty:hasDiff?(DIFFICULTY[difficulty]?difficulty:DEFAULT_DIFFICULTY):undefined,start:state.elapsed,startLife:state.lifeElapsed,tier:0,offer:null,kept:0,actions:0,places:[],seen:[],
   relics:[],found:[],finished:false,winterOver:false,continued:false};
  // Round 16/22: 探索 & 旅程 draw 3 of the 6 过往. 生存 never has stories or 信物.
  if(mode==='explore'||mode==='journey'){
   const pool=PASTS.map(p=>p.id);
   for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
   // Round 18: the player picks 3 of the 6 at the start (这一次你要看谁的故事？). Anything missing is filled from the shuffle.
   const chosen=[...new Set((Array.isArray(picked)?picked:[]).filter(id=>pool.includes(id)))].slice(0,3);
   for(const id of pool)if(chosen.length<3&&!chosen.includes(id))chosen.push(id);
   state.run.pasts=chosen.map(id=>({id,beat:0,item:null,done:false}));
   // Round 19: each story ball gets its own waiting spot up front, spread apart (see pastSpot).
   for(const p of state.run.pasts)p.home=pastSpot(pastOf(p.id),0);
  }
  if(mode==='survival'){
   // 纯冬天: begins in 深冬 and runs to the end of 冬末.
   state.elapsed=SURVIVAL.winterFrom;state.stage=2;state.calendarCarry=0;newGoal();state.run.start=state.elapsed;
  }
  if(mode==='journey'){
   state.run.emergency=null;state.run.emergenciesSolved=0;state.run.emergenciesFailed=[];
   state.run.nextEmergencyAt=state.lifeElapsed+JOURNEY.firstEmergency;
   state.run.emergencyDeck=[...JOURNEY.emergencies];
   for(let i=state.run.emergencyDeck.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[state.run.emergencyDeck[i],state.run.emergencyDeck[j]]=[state.run.emergencyDeck[j],state.run.emergencyDeck[i]];}
  }
  const text=mode==='journey'?'探索开始：没有时间限制。去听你选的三个小球的故事；突发紧急事件来时，先解决它再继续主线。':
   mode==='survival'?'生存模式开始：熬过这个冬天（约 '+winterMinutes(difficultyOf(state).id)+' 分钟），最后会有一场冬末暴风雪。让大家暖和、吃饱、心情不垮。':
   '探索模式开始：没有时间限制。去看看你选的三个小球的过往。';
  state.averageNpc=makeAverageNpc();state.gallery=makeInitialGallery();
  notice(text,state.ball,6,'world-ball','run');
  return good(text);
 }
 function runChoice({stay}){
  const run=state.run;
  if(!run?.offer)return bad('现在没有要选的结局。');
  const tier=run.offer.tier;run.offer=null;
  if(stay){run.kept=Math.max(run.kept,tier);notice('你选择留下来，继续陪大家过这个冬天。',state.ball,4,'world-ball','run');return good('继续');}
  run.finished=true;finishGame(tier);return good('本局结束');
 }
 function finishJourneyWinter(){
  const run=state.run;if(!run||run.mode!=='journey'||run.winterOver)return;
  run.winterOver=true;state.weather=null;state.weatherAfter=9999;
  state.stage=CHAPTERS.length-1;state.elapsed=CHAPTERS[CHAPTERS.length-2].due;state.calendarCarry=0;newGoal();
  for(const r of state.residents){
   if(r.frozen){r.frozen=false;r.health=Math.max(r.health,.55);}
   r.sick=false;r.ailing=false;r.escortUntil=0;r.lostUntil=0;r.nearSick=0;r.coldOut=0;
  }
  notice('冬天结束了！风雪停了，点击左上角「继续探索」，可以安静补完剩下的故事。',state.ball,9,'world-ball','run');
 }
 function triggerJourneyEmergency(kind){
  const run=state.run;if(!run||run.mode!=='journey'||run.emergency)return false;
  const pickRes=pred=>{
   let pool=state.residents.filter(pred);
   if(!pool.length)pool=[...state.residents];
   const fresh=pool.filter(x=>x.id!==run.lastEmergencyTargetId);
   if(fresh.length)pool=fresh;
   const chosen=pool[Math.floor(random()*pool.length)]||state.residents[0];
   if(chosen)run.lastEmergencyTargetId=chosen.id;
   return chosen;
  };
  if(kind==='fog'){
   const r=pickRes(x=>!x.indoors&&!x.sick);
   startWeather('fog',JOURNEY.emergencyLimit+10);if(state.weather)state.weather.strength=1.0;
   if(r){r.lostUntil=state.lifeElapsed+JOURNEY.emergencyLimit+10;wanderLost(r);}
   run.emergency={kind:'fog',title:'大雾突袭',what:(r?r.name+'在大雾里走丢了！':'浓雾笼罩了小岛！'),
    todo:(r?'走到'+r.name+'身边按 E 带回团团屋，或去巨碑按 E「扫雾」':'去巨碑按 E「扫雾」'),
    targetId:r?.id||null,nav:r?{kind:'resident',id:r.id}:{kind:'monolith'},startedAt:state.lifeElapsed,deadline:state.lifeElapsed+JOURNEY.emergencyLimit};
   notice('紧急事件：大雾突袭！'+(r?r.name+'走丢了，快带它回团团屋或去巨碑扫雾。':'快去巨碑扫雾。'),r||state.ball,9,r?.id||'world-ball','weather');
   return true;
  }
  if(kind==='cold'){
   const r=pickRes(x=>!x.indoors&&!x.warmSpot);
   if(state.energy.running){state.energy.fuel=0;state.energy.running=false;state.energy.warmth=Math.min(state.energy.warmth,.18);}
   if(r){
    if(r.indoors){r.x=COMMONS.x+1.6;r.z=COMMONS.z+1.4;r.indoors=false;}
    idle(r);r.chill=.85;r.warmSpot=false;r.escortUntil=0;
   }
   run.emergency={kind:'cold',title:'寒流突袭',what:'一阵寒流吹过，'+(r?r.name:'大家')+'冷得发抖！',
    todo:'拿木料点亮巨碑，或走到'+(r?r.name:'小球')+'身边按 E 带回团团屋',
    targetId:r?.id||null,nav:r?{kind:'resident',id:r.id}:{kind:'monolith'},startedAt:state.lifeElapsed,deadline:state.lifeElapsed+JOURNEY.emergencyLimit};
   notice('紧急事件：寒流突袭！'+(r?r.name:'大家')+'冷得发抖，快点亮巨碑或带它回团团屋。',r||state.ball,9,r?.id||'world-ball','weather');
   return true;
  }
  if(kind==='ash_sick'){
   const r=pickRes(x=>!x.indoors);
   state.energy.pollution=unit(state.energy.pollution+.08);
   if(r){
    if(r.indoors){r.x=COMMONS.x-1.6;r.z=COMMONS.z+1.4;}
    idle(r);r.sick=true;r.ailing=true;r.health=.45;r.warmSpot=false;r.indoors=false;r.escortUntil=0;
   }
   run.emergency={kind:'ash_sick',title:'落灰引发感染',what:'巨碑落灰呛到了'+(r?r.name:'小球')+'，它咳嗽生病了！',
    todo:'走到'+(r?r.name:'它')+'身边按 E，带它回团团屋休息',
    targetId:r?.id||null,nav:r?{kind:'resident',id:r.id}:{kind:'home'},startedAt:state.lifeElapsed,deadline:state.lifeElapsed+JOURNEY.emergencyLimit};
   notice('紧急事件：巨碑落灰引发感染！'+(r?r.name:'有小球')+'生病了，快带它回团团屋休息。',r||state.ball,9,r?.id||'world-ball','sick');
   return true;
  }
  if(kind==='lightning'){
   const site=state.entities.find(e=>['garden','tree','home'].includes(e.kind)&&active(e)&&!e.damaged)||state.entities.find(e=>active(e)&&!e.damaged&&e.kind!=='monolith');
   if(!site)return false;
   site.damaged={kind:'burnt',at:state.elapsed};site.stock=0;
   const name=KINDS[site.kind].name;
   run.emergency={kind:'lightning',title:'雷雨劈坏了'+name,what:'一道闪电劈坏了'+name+'！',
    todo:'走到被劈坏的'+name+'旁，按 E 修好它',
    targetId:site.id,nav:{kind:site.kind},startedAt:state.lifeElapsed,deadline:state.lifeElapsed+JOURNEY.emergencyLimit};
   notice('紧急事件：雷雨劈坏了'+name+'！快过去按 E 修好它。',site,9,site.id,'disaster');
   return true;
  }
  if(kind==='drought'){
   const site=state.entities.find(e=>e.kind==='garden'&&active(e));
   if(!site)return false;
   site.drought=true;site.stock=0;
   run.emergency={kind:'drought',title:'菜圃干旱告急',what:'菜圃干裂了，再不浇水就要枯死！',
    todo:'去菜圃按 E「浇水」救活它',
    targetId:site.id,nav:{kind:'garden'},startedAt:state.lifeElapsed,deadline:state.lifeElapsed+JOURNEY.emergencyLimit};
   notice('紧急事件：菜圃干旱告急！快去菜圃按 E 浇水。',site,9,site.id,'disaster');
   return true;
  }
  return false;
 }
 function resolveJourneyEmergency(how='manual'){
  const run=state.run,em=run?.emergency;if(!em)return;
  run.emergency=null;run.ritual=null;run.emergenciesSolved=(run.emergenciesSolved||0)+1;
  const gapScale=how==='ritual'?.78:1;
  run.nextEmergencyAt=state.lifeElapsed+(JOURNEY.gapMin+random()*(JOURNEY.gapMax-JOURNEY.gapMin))*gapScale;
  if(em.kind==='fog'&&state.weather?.kind==='fog')state.weather=null;
  for(const r of state.residents){r.lostUntil=0;r.followUntil=0;if(r.sick){r.sick=false;r.ailing=false;r.health=Math.max(r.health,.75);}r.mood=unit(r.mood+(how==='ritual'?.01:.05));}
  const s=em.targetId?siteById(em.targetId):null;
  if(s){s.drought=false;if(s.damaged)s.damaged=null;}
  if(how==='ritual')notice('危机解除：共鸣暖光暂时平息了「'+em.title+'」——但大家似乎更依赖光亮，下一次危机可能来得更快。',state.ball,8,'world-ball','recovery');
  else if(how==='drop')notice('危机解除：你投下的物件意外平息了「'+em.title+'」！',state.ball,8,'world-ball','recovery');
  else notice('危机解除：「'+em.title+'」已解决！可以继续听小球的故事了。',state.ball,7,'world-ball','recovery');
 }
 function tickJourneyEmergency(){
  const run=state.run;if(!run||run.mode!=='journey'||state.practice||state.ended||state.cutscene)return;
  const em=run.emergency;
  if(em){
   if(em.deadline&&state.lifeElapsed>=em.deadline){
    const title=em.title;run.emergenciesFailed??=[];if(!run.emergenciesFailed.includes(em.kind))run.emergenciesFailed.push(em.kind);run.emergency=null;
    run.nextEmergencyAt=state.lifeElapsed+JOURNEY.gapMin+random()*(JOURNEY.gapMax-JOURNEY.gapMin);
    if(em.kind==='fog'&&state.weather?.kind==='fog')state.weather=null;
    for(const r of state.residents){r.mood=unit(r.mood-.08);r.lostUntil=0;r.followUntil=0;if(r.sick){r.sick=false;r.ailing=false;r.health=.7;}}
    const s=em.targetId?siteById(em.targetId):null;if(s){s.drought=false;if(s.damaged)s.damaged=null;}
    notice('时间到了：「'+title+'」没能及时处理，大家有点难过。主线已重新开放。',state.ball,8,'world-ball','disaster');
    return;
   }
   if(em.kind==='fog'){
    const r=state.residents.find(x=>x.id===em.targetId);
    const ballSafe=!r||(!((r.lostUntil||0)>state.lifeElapsed)&&!((r.followUntil||0)>state.lifeElapsed));
    const cleared=state.weather?.kind!=='fog'||(state.weather.sweep?.outcome==='clear'&&state.weather.sweep?.told);
    if(ballSafe||cleared){if(r){r.lostUntil=0;r.followUntil=0;}resolveJourneyEmergency();}
   }else if(em.kind==='cold'){
    const r=state.residents.find(x=>x.id===em.targetId);
    const anyEscortedIn=state.residents.some(x=>(x.escortUntil||0)>state.lifeElapsed&&(x.indoors||x.warmSpot));
    if(state.energy.running||!r||r.warmSpot||r.indoors||anyEscortedIn)resolveJourneyEmergency();
   }else if(em.kind==='ash_sick'){
    const r=state.residents.find(x=>x.id===em.targetId);
    if(!r||!r.sick||r.indoors)resolveJourneyEmergency();
   }else if(em.kind==='lightning'){
    const site=siteById(em.targetId);
    if(!site||!site.damaged)resolveJourneyEmergency();
   }else if(em.kind==='drought'){
    const site=siteById(em.targetId);
    if(!site||!site.drought)resolveJourneyEmergency();
   }
   return;
  }
  if(run.pasts?.every(p=>p.done))return; // All stories done -> stay peaceful!
  if(state.lifeElapsed>=(run.nextEmergencyAt||Infinity)){
   if(!run.emergencyDeck?.length){
    run.emergencyDeck=[...JOURNEY.emergencies];
    for(let i=run.emergencyDeck.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[run.emergencyDeck[i],run.emergencyDeck[j]]=[run.emergencyDeck[j],run.emergencyDeck[i]];}
   }
   const nextKind=run.emergencyDeck.shift();
   if(!triggerJourneyEmergency(nextKind))run.nextEmergencyAt=state.lifeElapsed+20;
  }
 }
 function tickRun(){
  const run=state.run;
  if(run.mode==='journey'){
   if(state.ball.possessed>0)tickPasts();
   tickJourneyEmergency();
   return;
  }
  if(run.mode==='explore'){
   // Round 17: two 大雾 at set times in every 探索 trip (2:00 and 7:00), on top of the random weather.
   const t=run.clock||0;run.fogs??=[];
   run.fogPlan??=FOG19.exploreFogs.map(([a,b,len])=>[a+random()*(b-a),len]);
  run.fogPlan.forEach(([at,len],i)=>{if(!run.fogs.includes(i)&&t>=at&&!state.practice){run.fogs.push(i);if(state.weather?.kind!=='fog')startWeather('fog',len);}});
   const b=state.ball;
   if(b.possessed>0){
    for(const e of state.entities)if(!run.places.includes(e.kind)&&distance(b,e)<(e.radius||1)+2.2){run.places.push(e.kind);notice('探索：第一次走到'+KINDS[e.kind].name+'旁边。',e,3,'world-ball','discover');}
    if(!run.places.includes('commons')&&distance(b,COMMONS)<2.2){run.places.push('commons');notice('探索：走到了岛中央的公仓。',COMMONS,3,'world-ball','discover');}
    tickPasts();
   }
   const p=exploreProgress(state);
   return;
  }
  // Round 16 (C): no mid-winter ending offers; the ending comes only at 冬末.
 }
 function newWinter(){
  // 探索模式 (and the tutorial) has no clock: when the winter ends another one begins on the same island.
  recordSeason();state.round++;state.stage=0;state.elapsed=0;state.calendarCarry=0;newGoal();
  for(const p of state.deceased)p.time=0;
  if(state.weather)state.weather=null;state.weatherAfter=0;
  if(!state.practice)notice('又一个冬天来了。第 '+state.round+' 个冬天，岛上的一切都还留着。',beacons[0]||COMMONS,6);
 }
 function crowding(){
  // Too many residents in one place damages it: a trampled garden or tree, or dust stirred up at the monolith.
  state.crowdAfter??={};
  for(const site of state.entities){
   if(!active(site)||(state.crowdAfter[site.id]||0)>state.elapsed)continue;
   const near=state.residents.filter(r=>distance(r,site)<(site.radius||1)+.8).length;
   if((site.kind==='garden'||site.kind==='tree')&&near>=3&&site.stock>=1){
    site.stock--;if(site.life>0)site.wear=Math.min(1,(site.wear||0)+.04);state.crowdAfter[site.id]=state.elapsed+R.crowdGap;
    notice(near+' 个小球挤在'+KINDS[site.kind].name+'边上，踩坏了一份能收的东西。帮忙也要分散开。',site,4,site.id,'crowd');
   }else if(site.kind==='monolith'&&near>=4){
    state.energy.pollution=unit(state.energy.pollution+.01);state.crowdAfter[site.id]=state.elapsed+R.crowdGap;
    notice('碑脚挤满了小球，踩起一片灰：落灰多了一点。',site,4,site.id,'crowd');
   }
  }
 }
 // The tutorial runs on its own small island (a separate colony): each step clears it and sets out only what
 // that step needs (no 公仓 until its step, no practice ball until the petting step, no stray flowers).
 const PRACTICE_SPOTS={tree:[3.6,6.4],home:[-6,3],workshop:[0,-6],garden:[8,-3]};
 const PLACE_FOR={garden:'waterGarden',workshop:'craft',home:'restBed'};
 function setupPractice(step){
  if(!state.practice)return bad('只有练习岛可以这样摆放。');
  // Round 15: 'hungry2' continues the 投放 step's scene, so the placed object stays.
  if(step==='hungry2'){
   const b=state.ball;b.cargo={kind:'food',amount:1};
   if(!state.residents.some(r=>r.practiceRole==='hungry')){
    const h=b.heading||0,x=clamp(b.x+Math.sin(h)*3.2+Math.cos(h)*2.2,BOUNDS.minX+2,BOUNDS.maxX-2),z=clamp(b.z+Math.cos(h)*3.2-Math.sin(h)*2.2,BOUNDS.minZ+2,BOUNDS.maxZ-2);
    const r=addResident(['小饿',0xbfd291,'visit',1],{x,z});
    Object.assign(r,{practiceRole:'hungry',homeX:x,homeZ:z,mood:.4,energy:.8,satiety:.22,heading:Math.atan2(b.x-x,b.z-z)});
   }
   state.practiceStep=step;
   return good('练习：'+step);
  }
  state.entities.length=0;state.residents.length=0;state.traces=[];state.weather=null;state.guide=null;state.practiceGoal=null;
  state.practiceCommons=step==='commons';state.practiceAuto=null;state.practiceLock=false;state.practiceStep=step;
  state.resources={wood:4,stone:2,food:4,knowledge:6};state.tech=[];
  routes.clear();strideSpeeds.clear?.();changedTerrain();
  const b=state.ball,keep=b.possessed>0;
  Object.assign(b,{cargo:null,flowers:0,resting:null,lastAction:null,hearts:null});
  if(step==='start'){Object.assign(b,{x:0,z:3,heading:Math.PI});}
  const person=(name,color,x,z,role='still',extra={})=>{
   const r=addResident([name,color,'visit',1],{x,z});
   Object.assign(r,{practiceRole:role,homeX:x,homeZ:z,mood:.62,energy:.8,satiety:.85,heading:Math.atan2(b.x-x,b.z-z)},extra);return r;
  };
  // Points are set out ahead of the world ball (d forward, s to the side), so they are in view from the back camera.
  const near=(s,d)=>{const h=b.heading||0;return {x:clamp(b.x+Math.sin(h)*d-Math.cos(h)*s,BOUNDS.minX+2,BOUNDS.maxX-2),z:clamp(b.z+Math.cos(h)*d+Math.sin(h)*s,BOUNDS.minZ+2,BOUNDS.maxZ-2)};};
  const goal=(x,z,label,hint)=>{state.practiceGoal={x,z,label,hint};};
  if(step==='walk'){const p=near(1.6,4.2);goal(p.x,p.z,'走到发光的圈','跟着地上的光点走过去');}
  if(step==='self'){Object.assign(b,{x:0,z:3,heading:Math.PI});}
  if(step==='pet'||step==='emote'){const p=near(.6,1.9);person('小练',0xf2bcae,p.x,p.z);}
  if(step==='hud'){for(const [n,c,s,d] of [['小练',0xf2bcae,-1,2.6],['小花',0xd9cbe5,1.2,3]]){const p=near(s,d);person(n,c,p.x,p.z,'still',{mood:.7});}}
  if(step==='pick'){const [x,z]=PRACTICE_SPOTS.tree;const t=makeSite('tree',x,z);t.stock=t.capacity;goal(x,z,'去果树','走近果树，摘果子或拾木料');}
  if(step==='carry'){const p=near(.8,2.4);state.traces.push({id:'trace-'+(++state.serial),kind:'drop',res:'food',amount:1,x:p.x,z:p.z,at:state.lifeElapsed,heading:0,placed:true});goal(p.x,p.z,'去拿地上的果子','走过去按 E 拿起');}
  if(step==='hungry'){
   b.cargo={kind:'food',amount:1};
   const p=near(-1.4,4.6);person('小饿',0xbfd291,p.x,p.z,'hungry',{satiety:.22,mood:.4});
  }
  if(step==='gift'){
   const p=near(1.6,3.4),f=near(-.8,1.6);person('小花',0xd9cbe5,p.x,p.z,'still',{satiety:.55});
   // The practice flower lasts the whole step (it is not replaced by footprint flowers or wilting).
   state.traces.push({id:'trace-'+(++state.serial),kind:'flower',hue:2,x:f.x,z:f.z,at:state.lifeElapsed+1e5,heading:0,practice:true});
   goal(f.x,f.z,'去采地上的小花','走近小花，按 E「采花」');
  }
  if(step==='drop'){
   // 放下一份食物: an open patch of grass to place something, and one hungry小球 off to the side.
   // Round 15: only the投放 itself here; the hungry小球 comes in the next step (setup 'hungry2'), which keeps this scene.
   Object.assign(b,{x:0,z:4,heading:Math.PI,cargo:null});
  }
  if(step==='feed'){
   b.cargo={kind:'food',amount:1};
   const p=near(-1.6,4.2);person('小饿',0xbfd291,p.x,p.z,'hungry',{satiety:.22,mood:.4});
  }
  if(step==='build1'){
   const [x,z]=PRACTICE_SPOTS.home;const home=makeSite('home',x,z,{age:5}); // Round 19 (T5): already standing, no grow-in
   const p=near(0,0);Object.assign(b,{x:p.x,z:p.z+3.2});
   // Round 20 (E): light dots and a ring lead to the bed (people did not know where to go).
   const bed=bedPoint(home,0);goal(bed.x,bed.z,'去团团屋里的床边','走进团团屋，到床边按 E「小憩」');
  }
  if(step==='story'){
   // Round 34: teach orange story clues — a fruit tree + Mochi waiting nearby with an orange 「说说话」 bubble
   makeSite('tree',3.2,-3.4,{age:5});
   Object.assign(b,{x:-1.8,z:2.4,heading:Math.PI*.75});
   const r=person('奶团',0xf3d39a,1.2,-1.1,'story',{mood:.85});
   goal(r.x,r.z,'去找奶团听故事','沿着光点走近奶团，按 E「说说话」');
  }
  if(step==='emergency'){
   // Round 34: teach red-alert rescue — a shivering sick ball outside the Cozy House that needs the player to escort it indoors!
   const [hx,hz]=PRACTICE_SPOTS.home;const home=makeSite('home',hx,hz,{age:5});
   Object.assign(b,{x:hx+4.2,z:hz+5.2,heading:-Math.PI*.75});
   const r=person('小冷',0x9fd1c8,hx+1.2,hz+5.4,'escort',{sick:true,ailing:true,mood:.35,health:.72});
   goal(r.x,r.z,'去帮受冷发抖的小冷','走近小冷，按 E「带回团团屋休息」');
  }
  if(step==='build'){
   for(const kind of ['home','workshop','garden']){const [x,z]=PRACTICE_SPOTS[kind];const s=makeSite(kind,x,z,{age:5});if(kind==='garden')s.stock=2;}
   Object.assign(b,{x:2.5,z:2});
  }
  if(step==='commons'){b.cargo={kind:'wood',amount:2};Object.assign(b,{x:2.2,z:3.2});goal(0,0,'去岛中央的公仓','到公仓按 E 送进去');}
  if(step==='pace'){Object.assign(b,{x:0,z:2,heading:Math.PI});const [x,z]=PRACTICE_SPOTS.tree;makeSite('tree',x,z);}
  if(step==='weather'){
   // 天气: a house ahead, one resident inside it and two out on the grass, the ball watching from the lawn.
   // Round 17: the house is already built (no grow-in animation on this step).
   const home=makeSite('home',0,-4.5,{age:5});home.coolAt=1e9;
   // Round 15: the world ball waits off to the side so the close shot of the小球 is not blocked by it.
   Object.assign(b,{x:7.5,z:4.5,heading:Math.PI});
   // Round 15: one小球 indoors; it then walks out into the rain so the mood drop is easy to see up close.
   // Round 15: just inside the doorway, in the middle, so the close shot from the front sees it clearly indoors.
   person('小暖',0xf3d39a,home.x,home.z+KINDS.home.depth/2-2.4,'indoor',{mood:.92});
  }
  if(step==='fogdrop'){
   // Round 17: 雾气中投放 — a finished house off to the side; the script drops something right on top of it.
   const home=makeSite('home',5,-5,{age:5});home.coolAt=1e9;
   Object.assign(b,{x:-4,z:5,heading:Math.PI*.75});
  }
  if(step==='fog'){
   for(const kind of ['home','workshop','garden']){const [x,z]=PRACTICE_SPOTS[kind];makeSite(kind,x,z,{age:5});}
   state.weather={kind:'fog',id:++state.serial,start:state.elapsed-10,until:state.elapsed+60,heavy:false,struck:false,flooded:false};
  }
  // Nothing set out may stand on the ball (no clipping into a new building).
  relocate(b,R.visitorRadius);
  if(keep)b.possessed=1e6;
  movement={x:0,z:0};
  return good('练习：'+step);
 }
 // Tutorial-only commands: the scripted parts (demo walk, weather show, moving the ball to a building).
 function practiceCommand(action){
  const b=state.ball;
  switch(action.type){
   case 'practice':return setupPractice(action.step);
   case 'practiceGoal':
    state.practiceGoal=finite(action.x)&&finite(action.z)?{x:action.x,z:action.z,label:String(action.label||''),hint:String(action.hint||'')}:null;
    return good();
   case 'practiceLock':
    state.practiceLock=!!action.on;
    // Unlocking leaves the ball free; the tutorial hands it back through the normal 接手 (possess) path.
    if(state.practiceLock){b.possessed=0;movement={x:0,z:0};}
    return good();
   case 'practiceAuto':{
    if(!action.on){state.practiceAuto=null;strideSpeeds.delete(b);return good();}
    const cx=finite(action.x)?action.x:b.x,cz=finite(action.z)?action.z:b.z,r=finite(action.r)?action.r:2.6;
    const points=[];for(let i=0;i<8;i++){const a=i/8*TAU;const p={x:clamp(cx+Math.sin(a)*r,BOUNDS.minX+1.5,BOUNDS.maxX-1.5),z:clamp(cz+Math.cos(a)*r,BOUNDS.minZ+1.5,BOUNDS.maxZ-1.5)};if(walkable(p.x,p.z,R.visitorRadius))points.push(p);}
    if(!points.length)return bad('这里走不开。');
    state.practiceAuto={points,at:0};b.possessed=0;movement={x:0,z:0};state.practiceLock=true;
    return good();
   }
   case 'practicePlace':{
    // Put the ball right where the building's own action is offered, facing the building.
    const site=state.entities.find(e=>e.kind===action.kind);const want=PLACE_FOR[action.kind];
    if(!site||!want)return bad('这里没有这座建筑。');
    const was={x:b.x,z:b.z,possessed:b.possessed};b.possessed=1e6;b.cargo=null;b.resting=null;
    // Round 16: 敲敲打打 needs wood in hand, so the practice ball gets a piece for the workshop step.
    if(action.kind==='workshop')b.cargo={kind:'wood',amount:2};
    let best=null;
    // From the outside in: the first spot that offers the action is where a visitor would naturally stand.
    for(let d=site.radius+2.2;d>.1&&!best;d-=.3)for(let i=0;i<24&&!best;i++){
     const a=i/24*TAU;
     b.x=site.x+Math.sin(a)*d;b.z=site.z+Math.cos(a)*d;
     if(!walkable(b.x,b.z,R.visitorRadius))continue;
     if(ballInteractions().some(c=>c.kind===want))best={x:b.x,z:b.z};
    }
    if(!best){Object.assign(b,was);return bad('找不到合适的位置。');}
    Object.assign(b,best);b.possessed=was.possessed>0?1e6:was.possessed;
    b.heading=Math.atan2(site.x-b.x,site.z-b.z);routes.delete('world-ball');strideSpeeds.delete(b);movement={x:0,z:0};
    return {...good(),x:b.x,z:b.z,heading:b.heading};
   }
   case 'practiceGive':
    b.cargo=action.kind?{kind:action.kind,amount:Math.max(1,Math.min(4,Math.round(action.amount)||1))}:null;return good();
   case 'practiceWalkOut':{
    // Round 15: the indoor practice小球 walks out of the house into the rain.
    const r=state.residents[0],home=state.entities.find(e=>e.kind==='home');
    if(!r||!home)return bad('练习岛上没有小球或团团屋。');
    const door=doorstep(home);
    r.practiceRole='walkout';r.practiceOut={x:door.x+.6,z:door.z+1.6};
    if(r.practicePace===undefined)r.practicePace=r.pace;r.pace=r.practicePace*.45; // slow enough to watch it walk out
    r.job={activity:'wander',siteId:null,dest:{...r.practiceOut},via:[],remaining:600,duration:600,label:'走出屋外'};
    r.activity='wander';routes.delete(r.id);
    return good();
   }
   case 'practiceWeather':{
    const kind=action.kind;
    if(kind==='clear'){state.weather=null;return good();}
    if(!['rain','storm','fog'].includes(kind))return bad('没有这种天气。');
    // Centred on now, so the weather is already at full strength on screen (practice weather never ends by itself).
    state.weather={kind,id:++state.weatherSerial,start:state.elapsed-300,until:state.elapsed+300,heavy:false,struck:false,flooded:false,strikeAt:null};
    if(kind==='storm'){
     const site=state.entities.find(e=>e.kind==='home')||state.entities[0];
     if(site){
      const w=state.weather;w.struck=true;site.damaged={kind:'burnt',at:state.lifeElapsed};effect(site,'strike');
      w.strikeId=site.id;w.strikeX=site.x;w.strikeZ=site.z;
      for(const r of state.residents){face(r,'surprised');hop(r);r.mood=unit(r.mood-.06);}
     }
    }
    return good();
   }
   case 'practiceSweepOffer':state.practiceSweepOffer=!!action.on;return good();
   case 'practiceSweep':{
    // Round 19 (教程 T7): show 扫雾 on the practice island — clear for a moment, then the given outcome.
    const w=state.weather;if(w?.kind!=='fog')return bad('现在没有雾。');
    const b=state.ball;w.sweep={at:state.lifeElapsed,x:b.x,z:b.z,outcome:action.outcome||'back',len:action.seconds||5,told:true};
    return good();
   }
  }
  return bad('未识别的练习操作。');
 }
 // Practice weather moves fast enough to watch: rain makes the residents outside sad and the one indoors snug;
 // a broken building next to them wears everybody down (the same rule as the real game, sped up).
 function practiceWeather(dt){
  const w=state.weather;
  if(w&&w.kind!=='fog')for(const r of state.residents){
   // Round 20 (D): the walking-out ball turns sad only once it is out in the rain (not on the porch), and faster.
   if(r.practiceRole==='walkout'&&!r.practiceArrived&&distance(r,r.practiceOut||r)>1.2)continue;
   if(indoors(r)||r.practiceRole==='indoor')r.mood=Math.min(.92,r.mood+.02*dt);else r.mood=Math.max(.08,r.mood-(r.practiceRole==='walkout'?.06:.035)*dt);
  }
  damageDrag(dt*12,dt);
 }
 // What an unrepaired building costs: residents near a broken (burnt / flooded / smashed) building cannot use it,
 // sleep badly and fret, so their mood and energy slowly drop until somebody mends it. A nag notice once.
 function damageDrag(calendarDt){
  const broken=state.entities.filter(e=>e.damaged);
  if(!broken.length)return;
  for(const r of state.residents){
   const n=broken.filter(s=>distance(r,s)<R.damageReach+s.radius).length;
   if(!n)continue;
   r.mood=unit(r.mood-R.damageMood*calendarDt*Math.min(2,n));r.energy=unit(r.energy-R.damageEnergy*calendarDt*Math.min(2,n));
  }
  if(state.practice)return;
  for(const s of broken){
   if(s.damaged.nagged||state.lifeElapsed-s.damaged.at<R.damageNag)continue;
   s.damaged.nagged=true;
   notice(SITE_NAME(s)+'还是'+DAMAGE_WORD[s.damaged.kind]+'的样子：附近的小球没地方用、睡不安稳，心情和精力都在慢慢往下掉。走过去按 E 一起修好它吧。',s,8,s.id,'disaster');
  }
 }
 // Round 16 (E): the causal chain on 健康 in survival: a cold body (low 温暖), an empty 存粮, and sickness.
 // Sickness is cured only by warmth: sick + warm recovers, sick + cold gets worse.
 // Round 17: during a cold wave, a ball that stays out in the cold for 20 s may catch a cold (35%).
 function catchCold(r,cold,warmSpot,realDt){
  const warmth=1-Math.min(1,cold/.7);
  const inThickFog=state.run?.mode==='journey'&&state.weather?.kind==='fog'&&(state.weather.strength??0)>FOG19.blindFrom;
  const risk=!!coldWave(state)||inThickFog;
  if(r.sick||r.frozen||warmSpot||!risk||(!inThickFog&&warmth>=CRISIS17.catchWarmth)){r.coldOut=0;return;}
  r.coldOut=(r.coldOut||0)+realDt;
  if(r.coldOut>=CRISIS17.catchSeconds){r.coldOut=0;
   const chance=difficultyOf(state).catchChance*(inThickFog?.75:1);
   if(random()<chance){makeSick(r);notice(r.name+(inThickFog?'在大雾里受凉生病了。':'在外面冻太久，着凉了。'),r,7,r.id,'sick');}
  }
 }
 function survivalHealth(r,cold,warmSpot,realDt){
  const minute=realDt/60,warmth=1-Math.min(1,cold/.7);
  r.warmth=Math.round(warmth*100)/100;
  let delta=0;
  if(warmth<CRISIS.coldWarmth)delta-=CRISIS.coldHealthPerMin*difficultyOf(state).healthLoss*(CRISIS.coldWarmth-warmth)/CRISIS.coldWarmth*minute;
  if(state.run?.mode!=='journey'&&(state.resources.food??0)<1&&r.satiety<.6)delta-=CRISIS.storeHealthPerMin*minute;
  if(r.sick||r.frozen){
   if(warmSpot)delta+=CRISIS.sickWarmPerMin*(r.frozen?1.6:1)*minute;
   else if(!r.frozen)delta-=CRISIS.sickColdPerMin*difficultyOf(state).healthLoss*minute;
  }
  if(delta)r.health=unit(r.health+delta);
  if(r.frozen&&warmSpot&&r.health>=.35){
   r.frozen=false;r.escortUntil=0;
   notice(r.name+'暖过来了，从昏睡中醒了！',r,6,r.id,'recovery');
  }
  if(r.sick&&!r.frozen&&warmSpot&&r.health>=CRISIS.sickCure){
   r.sick=false;r.ailing=false;r.nearSick=0;r.escortUntil=0;
   notice(r.name+'在暖和的地方待着，病慢慢好了。',r,6,r.id,'recovery');
  }
 }
 function oreReady(site){return !(site.mineReadyAt>state.lifeElapsed);}
 const pastOf=id=>PASTS.find(p=>p.id===id);
 function pastAnchor(def){return state.entities.find(e=>e.kind===def.near&&active(e))||state.entities.find(e=>e.kind===def.near)||COMMONS;}
 function pastResident(def){return state.residents.find(r=>r.name===def.who)||null;}
 // Round 19: story spots (where its ball waits, where its 信物 lies) stand on clear ground: 1.4 m away from every
 // building's footprint (the 草帽 lay inside the 木工坊 model), pushed outward from the island centre, and at least
 // 5 m from the other drawn stories' spots, so the three stories are spread out instead of bunched together.
 function pastSpot(def,k=0){
  const anchor=pastAnchor(def),taken=(state.run?.pasts||[]).flatMap(p=>[p.home,p.item]).filter(Boolean);
  const out=Math.atan2(anchor.x-COMMONS.x,anchor.z-COMMONS.z);
  const reach=e=>KINDS[e.kind]?.width?Math.hypot(KINDS[e.kind].width,KINDS[e.kind].depth)/2:(e.radius||1);
  const clear=(x,z,gap)=>state.entities.every(e=>e.kind==='grazer'||distance(e,{x,z})>=reach(e)+gap);
  for(const [tries,gap,spread] of [[40,1.4,5],[40,1,3],[30,.6,0]]){
   for(let i=0;i<tries;i++){
    const a=out+(random()-.5)*Math.PI*1.3,d=(anchor.radius||1)+2.2+k*.9+random()*1.8,x=anchor.x+Math.sin(a)*d,z=anchor.z+Math.cos(a)*d;
    // Round 17: never inside the 团团屋 (灯芯 sat indoors, hidden by the roof, with its bubble poking out above).
    if(!walkable(x,z,.5)||indoors({x,z})||!clear(x,z,gap))continue;
    if(spread&&taken.some(t=>distance(t,{x,z})<spread))continue;
    return {x:+x.toFixed(2),z:+z.toFixed(2)};
   }
  }
  return {x:anchor.x+(anchor.radius||1)+1.8,z:anchor.z};
 }
 function spawnPastItem(p){
  const def=pastOf(p.id);if(p.item)return;
  p.item={...pastSpot(def,1),shown:true};
 }
 // Keeps each drawn resident near its own place, so the player can find it there.
 function keepPastResidents(){
  for(const p of state.run.pasts||[]){
   if(!isStoryEligible(state,p))continue;
   const def=pastOf(p.id),r=pastResident(def);if(!r)continue;
   const a=pastAnchor(def);
   const spot=p.home??=pastSpot(def,0);
   if((distance(r,spot)>3.5||distance(r,a)>(a.radius||1)+5)&&!r.cargo&&['wander','visit'].includes(r.activity)&&!(r.job?.activity==='visit'&&r.job.dest&&distance(r.job.dest,spot)<.5)){
    r.job={activity:'visit',dest:{...spot},targetId:null};r.activity='visit';
   }
  }
 }
 function tickPasts(){
  const run=state.run;if(!hasPasts(state))return;
  keepPastResidents();
  // The 信物 is picked up with the interact bubble (pastPick), not by walking over it.
  // All three seen: the ending becomes an option, the player can keep playing.
  if(!run.memoryReady&&run.pasts.every(p=>p.done))run.memoryReady=true;
 }
 function advancePast(p,to){p.beat=Math.max(p.beat,to);if(p.beat>=2)spawnPastItem(p);}
 // Round 18: every story beat (talk / gift) and every memory opens with a short forced cutscene: the camera moves
 // to the place and an animated scene plays; only then the warm text. Input waits until it ends.
 function storyCut(p,kind,at){
  // Round 19: one cutscene per story, never two at once (a second one waits until the first is closed).
  if(state.cutscene&&state.cutscene.id!==p.id){(state.cutsceneQueue??=[]).push({id:p.id,kind,at});return;}
  state.cutscene={id:p.id,kind,serial:Date.now()*100+((state.cutsceneSerial=(state.cutsceneSerial||0)+1)%100),at:at?{x:at.x,z:at.z,...(at.anchor?{anchor:{x:at.anchor.x,z:at.anchor.z}}:{})}:null,started:state.lifeElapsed};
  storyMark(p,at);
 }
 function storyMark(p,at){if(at&&!state.walk.marks.some(m=>m[2]==='story'&&m[3]===p.id))walkMark('story',at.x,at.z,p.id);}
 // Where a story's 3D scene is staged: by its building, on open ground (not inside it).
 function pastStage(def){
  const a=pastAnchor(def);if(!a||a===COMMONS)return state.ball;
  const r=(a.radius||1)+2.2;let best=null;
  for(let i=0;i<16;i++){const ang=i/16*TAU,x=a.x+Math.sin(ang)*r,z=a.z+Math.cos(ang)*r;
   if(!walkable(x,z,.9)||indoors({x,z}))continue;
   const open=state.entities.reduce((m,e)=>e===a?m:Math.min(m,distance(e,{x,z})-(e.radius||1)),9);
   if(!best||open>best.open)best={x,z,open};}
  return best?{x:best.x,z:best.z,anchor:{x:a.x,z:a.z}}:state.ball;
 }
 // What the current story steps are waiting for (stone / flower), so those bubbles turn orange.
 function storyWants(){
  const out={stone:false,flower:false};
  if(!hasPasts(state))return out;
  for(const p of state.run.pasts){if(!isStoryEligible(state,p)||p.beat!==1)continue;const n=pastOf(p.id).need;if(n?.kind==='stone'&&state.ball.cargo?.kind!=='stone')out.stone=true;if(n?.kind==='flower')out.flower=true;}
  return out;
 }
 function siteTag(site){
  const same=state.entities.filter(e=>e.kind===site.kind);
  return KINDS[site.kind].name+(same.length>1?' '+(same.indexOf(site)+1):'');
 }
 // Called when the world ball makes a face at a resident, or interacts with one.
 // Round 18: 灯芯's story step is the normal flower gift (after you talked to it).
 function pastWantsFlower(resident){
  const p=hasPasts(state)&&!(state.run?.mode==='journey'&&state.run.emergency)&&!resident.frozen&&state.run.pasts?.find(x=>isStoryEligible(state,x)&&x.beat===1&&pastOf(x.id).who===resident.name&&pastOf(x.id).need?.kind==='flower');
  return p||null;
 }
 function pastTalk(resident,face){
  const run=state.run;if(!hasPasts(state)||!resident||resident.frozen)return null;
  if(run.mode==='journey'&&run.emergency){notice('先解决眼前的紧急事件（'+run.emergency.title+'），再继续听故事！',state.ball,4,'world-ball','warn');return null;}
  const p=run.pasts.find(x=>isStoryEligible(state,x)&&pastOf(x.id).who===resident.name);
  if(!p||p.done||p.beat>0)return null;
  const def=pastOf(p.id);
  if(def.tech&&!knows(state,def.tech))return null;
  if(def.face&&face!==def.face)return null;
  advancePast(p,def.need?1:2);
  storyMark(p,resident);
  return def.story;
 }
 function tickCrisis(){
  const run=state.run;if(!hasWinter(state)||state.practice||state.ended)return;
  if(run.mode==='journey'&&state.cutscene)return;
  const t=survivalReal(state),c=run.crisis??={snap:false,sick:false,blizzard:false};
  const realStep=Math.max(0,t-(run.crisisClock??t));run.crisisClock=t;
  if(!c.snap&&t>=CRISIS.snapAt){c.snap=true;notice('❄ 寒流',state.ball,6,'world-ball','weather');}
  if(!c.blizzard&&t>=CRISIS17.blizzardAt){c.blizzard=true;notice('❄ 冬末暴风雪来了！撑过最后这一阵，冬天就结束了。',state.ball,8,'world-ball','weather');shelterCheck();}
  c.fogs??=[];
  survivalFogPlan(state).forEach(([at,len],i)=>{if(!c.fogs.includes(i)&&t>=at){c.fogs.push(i);startWeather('fog',len*(ROUND_SECONDS-SURVIVAL.winterFrom)/SURVIVAL.winter);}});
  // Round 19 (「约四分钟后会离世」准不准？): measure how fast each sick ball's health really falls, per real second,
  // over the last few seconds (cold, hunger, low mood and the game speed all included). The countdown divides by it.
  for(const r of state.residents){
   if(!r.sick){r.hpRate=null;r.hpAt=null;continue;}
   if(r.hpAt==null){r.hpAt=state.lifeElapsed;r.hpWas=r.health;continue;}
   const span=state.lifeElapsed-r.hpAt;
   if(span>=1){const rate=(r.hpWas-r.health)/span;r.hpRate=r.hpRate==null?rate:r.hpRate*.6+rate*.4;r.hpAt=state.lifeElapsed;r.hpWas=r.health;}
  }
  // 陪它去暖和的地方: the walk ends when it reaches a warm spot (or the 30 s run out).
  for(const r of state.residents){
   if(!r.sick||!(r.escortUntil>0))continue;
   if(r.warmSpot){r.escortUntil=0;idle(r);notice(r.name+'跟着世界球到了暖和的地方，会慢慢好起来。',r,6,r.id,'recovery');}
   else if(r.escortUntil<=state.lifeElapsed){r.escortUntil=0;notice(r.name+'走不动了，又缩成一团。再陪它走一段吧。',r,5,r.id,'sick');}
  }
  if(!c.sick&&t>=CRISIS.sickAt&&state.residents.length){
   c.sick=true;const r=state.residents[Math.floor(random()*state.residents.length)];
   makeSick(r);
  }
  // 传染: a healthy ball close to a sick one for 15 s has a 50% chance to catch it. No cap.
  for(const r of state.residents){
   if(r.sick)continue;
   const near=state.residents.some(o=>o!==r&&o.sick&&distance(o,r)<CRISIS.contagionNear);
   r.nearSick=near?(r.nearSick||0)+realStep:0;
   const weatherBoost=(state.run?.mode==='journey'&&(blizzardOn(state)||state.weather?.kind==='fog'))?1.45:1;
   if(r.nearSick>=CRISIS.contagionSeconds){r.nearSick=0;if(random()<CRISIS.contagionChance*difficultyOf(state).contagion*weatherBoost)makeSick(r);}
  }
 }
 // Round 19 (强制建造): when the 暴风雪 comes there must be SHELTER19.homes 团团屋 standing (not ruins), else one
 // ball has nowhere to hide: it falls sick and everyone's mood drops. With enough room everyone cheers up a bit.
 function shelterHomes(){return state.entities.filter(e=>e.kind==='home'&&active(e)&&!e.damaged).length;}
 function shelterCheck(){
  const run=state.run;if(run.shelter)return;
  const homes=shelterHomes();run.shelter={homes,ok:homes>=SHELTER19.homes};
  if(run.shelter.ok){for(const r of state.residents)r.mood=unit(r.mood+SHELTER19.reward);notice('冬末暴风雪来了，'+homes+' 座团团屋都暖着：大家躲雪，病了的也有单独的暖屋，不会传染。',state.ball,8,'world-ball','warm');return;}
  // Round 20 (I): the reason for the 2nd house is contagion — sick balls need a warm house of their own. Without it,
  // everyone crowds into one room: a sick ball passes it on (or, if nobody is sick yet, one freezes outside).
  for(const r of state.residents)r.mood=unit(r.mood-SHELTER19.mood);
  const sickNow=state.residents.some(r=>r.sick);
  const out=state.residents.filter(r=>!r.sick).sort((a,b)=>(b.chill||0)-(a.chill||0))[0];
  if(out)makeSick(out);
  notice('只有 '+homes+' 座团团屋，冬末暴风雪里大家只能挤在一起'+(out?(sickNow?'：病传开了，'+out.name+'也病倒了':'：'+out.name+'挤不进去，冻病了'):'')+'。',out||state.ball,9,out?.id||'world-ball','disaster');
 }
 function makeSick(r){
  r.sick=true;r.ailing=true;r.health=Math.min(r.health??1,CRISIS.sickHealth);r.harm.cold+=0;
  notice(r.name+'生病了。',r,7,r.id,'sick');
 }
 function tick(actionDt,calendarDt){
  recordPose(state.ball);
  for(const p of state.residents)recordPose(p);
  for(const site of state.entities)if(site.kind==='grazer')recordPose(site);
  updateHeat(calendarDt);updateEntities(actionDt,calendarDt);tickPots();expireTraces();
  if(!state.ended&&!state.practice){tickWeather(calendarDt);tickSweep();wiltFlowers();
   if(Math.floor((state.elapsed+1e-8)/R.crowdCheck)>Math.floor((state.elapsed-calendarDt+1e-8)/R.crowdCheck))crowding();}
  if(!state.practice&&Math.floor((state.elapsed+1e-8)/10)>Math.floor((state.elapsed-calendarDt+1e-8)/10))welcomeTravelers();
  if(!state.ended&&!state.practice)damageDrag(calendarDt,calendarDt);
  if(state.practice)practiceWeather(actionDt);
  if(state.run&&!state.ended){if(state.run.mode==='explore')state.run.clock=(state.run.clock||0)+actionDt;tickRun();tickCrisis();}
  for(let i=0;i<state.residents.length;){
   const r=state.residents[i];
   actResident(r,actionDt,state.practice?0:calendarDt);
   if(r.health>0){maybeHop(r);i++;continue;}
   if(state.run?.mode==='journey'){
    r.health=.05;
    if(!r.frozen){
     r.frozen=true;r.everFrozen=true;r.sick=true;r.ailing=true;idle(r);
     notice(r.name+'太冷了，冻僵昏睡过去！快带它回暖和的地方（团团屋或亮着的巨碑光圈）。',r,9,r.id,'critical');
    }
    i++;continue;
   }
   const cause=strongestCause(r.harm.hunger,r.harm.cold,r.harm.pollution);
   state.deceased.push({id:r.id,name:r.name,x:r.x,z:r.z,time:state.elapsed,cause,
    warmVisits:r.warmVisits,cargo:r.cargo?{...r.cargo}:null});
   state.residents.splice(i,1);routes.delete(r.id);strideSpeeds.delete(r);
   notice(r.name+'因'+DEATH_CAUSES[cause]+'离世。',r,9,r.id,'death');
  }
  updateBall(actionDt);
  if(state.run?.mode==='journey'&&!state.run.winterOver&&state.residents.length&&state.residents.every(r=>r.frozen))finishGame();
  if(!state.residents.length&&!state.practice)finishGame();
 }
 const tickTime=value=>Math.round(value*1e9)/1e9;
 // A single argument directly steps the original settlement simulation.
 // The exhibition supplies integrated calendar time and the matching real duration.
 function step(calendarSeconds,realSeconds){
  let actionPerCalendar=realSeconds===undefined?1:STORY_MINUTES_PER_SECOND;
  if(realSeconds===undefined)realSeconds=calendarSeconds;
  if(!finite(calendarSeconds)||!finite(realSeconds)||calendarSeconds<=0||realSeconds<=0||state.ended)return;
  // 生存模式: the winter itself is 8 real minutes long whatever the pace, so the pace only changes how fast the
  //小球 move and work (「慢」 = 1 world-minute per real second, like 探索). Calendar and action time part ways here.
  if(state.run?.mode==='journey'&&state.cutscene){
   // Round 22: freeze winter clock while watching a story cutscene.
   return;
  }
  if(hasWinter(state)){
   const total=state.run.mode==='journey'?JOURNEY.winter:SURVIVAL.winter;
   const from=state.run.mode==='journey'?JOURNEY.winterFrom:SURVIVAL.winterFrom;
   const span=ROUND_SECONDS-from,rate=calendarSeconds/realSeconds*STORY_MINUTES_PER_SECOND;
   const m=state.practice?1:winterSpeed(rate)*winterPace(state);state.winterSpeed=m;
   actionPerCalendar=rate/(m*span/total);
   calendarSeconds=realSeconds*m*span/total;
  }
  const realPerCalendar=realSeconds/calendarSeconds;
  state.realPerCalendar=realPerCalendar;
  // Wear is paced by the visitor's clock, so buildings age about as fast per minute watched at any speed.
  realPerAction=realPerCalendar/actionPerCalendar;
  const end=Math.min(ROUND_SECONDS,state.elapsed+calendarSeconds);
  while(state.elapsed<end&&!state.ended){
   const start=state.elapsed,actionStart=state.actionElapsed,b=state.ball;
   // While the visitor is steering the countdown holds; it runs only once they let go.
   const steering=b.possessed>0&&(movement.x||movement.z);
   // Only 「自动」 ever hands the ball back by itself; a chosen pace keeps it in the player's hands.
   const releaseAt=b.possessed>0&&!steering&&!state.keepBall?start+b.possessed/realPerCalendar:Infinity;
   const boundary=Math.min(end,state.goal.due,releaseAt);
   const realSpan=(boundary-start)*realPerCalendar,actionEnd=actionStart+(boundary-start)*actionPerCalendar;
   let date=start-state.calendarCarry,action=actionStart-state.actionCarry;
   while(action+R.tick<=actionEnd+1e-9){
    action=tickTime(action+R.tick);
    const next=tickTime(Math.min(boundary,start+(action-actionStart)/actionPerCalendar));
    state.elapsed=next;state.actionElapsed=action;
    tick(R.tick,tickTime(next-date));
    if(state.ended){
     state.lifeElapsed+=Math.max(0,next-start)*realPerCalendar;
     state.actionCarry=state.calendarCarry=0;
     return;
    }
    date=next;
   }
   state.elapsed=boundary;state.actionElapsed=actionEnd;state.lifeElapsed+=realSpan;
   if(state.averageNpc&&!state.practice&&!state.ended){
    const av=state.averageNpc;av.phase=(av.phase||0)+realSpan;
    const avRand=()=>{av._rng=((av._rng||0x51a7b3c9)*1664525+1013904223)>>>0;return av._rng/4294967296;};
    const tNow=state.lifeElapsed;
    if(av.speech&&tNow>=av.speech.until)av.speech=null;
    if(av.emote&&tNow>=av.emote.until)av.emote=null;
    if((av.lookAtUntil||0)>tNow){
     const want=Math.atan2(state.ball.x-av.x,state.ball.z-av.z);
     const diff=Math.atan2(Math.sin(want-(av.heading||0)),Math.cos(want-(av.heading||0)));
     av.heading=(av.heading||0)+diff*Math.min(1,realSpan*5);
    }else if(tNow>=(av.pauseUntil||0)){
     const tx=av.targetX??av.x,tz=av.targetZ??av.z;
     const dx=tx-av.x,dz=tz-av.z,d=Math.hypot(dx,dz);
     if(d<0.45){
      av.pauseUntil=tNow+1.8+avRand()*2.2;
      if(avRand()<0.62){
       av.hopAt=tNow;
       const ems=['happy','love','surprised','shy','curious'];
       const pick=ems[Math.floor(avRand()*ems.length)];
       av.emote={kind:pick,until:tNow+3.6};
       if((!av.speech||av.speech.until<tNow)&&avRand()<0.48){
        const idleSay={
         happy:'♪ 蹦蹦跳跳逛小岛～',
         love:'♥ 好喜欢暖暖的大家～',
         surprised:'✨ 咦？那边好像亮晶晶的！',
         shy:'🦈 小鲨鱼说你好呀～',
         curious:'🌸 头上的小花开得真好～',
        };
        av.speech={text:idleSay[pick],until:tNow+4.0};
       }
      }
      for(let tries=0;tries<16;tries++){
       const nx=clamp((avRand()*2-1)*10.2,BOUNDS.minX+1.4,BOUNDS.maxX-1.4);
       const nz=clamp((avRand()*2-1)*8.2,BOUNDS.minZ+1.4,BOUNDS.maxZ-1.4);
       if(walkable(nx,nz,0.55)&&Math.hypot(nx-av.x,nz-av.z)>2.4){av.targetX=+nx.toFixed(2);av.targetZ=+nz.toFixed(2);break;}
      }
     }else{
      const spd=Math.min(d,realSpan*1.05);
      const nx=av.x+dx/d*spd,nz=av.z+dz/d*spd;
      if(walkable(nx,nz,0.42)){
       av.x=nx;av.z=nz;
       const want=Math.atan2(dx,dz);
       const diff=Math.atan2(Math.sin(want-(av.heading||0)),Math.cos(want-(av.heading||0)));
       av.heading=(av.heading||0)+diff*Math.min(1,realSpan*5.5);
      }else{
       av.targetX=av.x;av.targetZ=av.z;av.pauseUntil=tNow+0.6;
      }
     }
    }
   }
   if(!state.practice&&!state.ended&&state.gallery?.worldFragments?.length){
    for(const f of [...state.gallery.worldFragments]){
     if(distance(state.ball,f)<1.55){
      collectFragmentById(f.id,'pickup',{x:f.x,z:f.z});
      break;
     }
    }
   }
   state.actionCarry=Math.max(0,actionEnd-action);state.calendarCarry=Math.max(0,boundary-date);
   // Round 18 (c): with a chosen pace (every 生存 / 探索 run) the ball never goes back to auto when you stop —
   // the countdown used to keep running and hand the ball over after a few idle seconds.
   const release=b.possessed>0&&!steering&&!state.keepBall&&b.possessed-realSpan<1e-9;
   if(boundary===state.goal.due||release){
    if(state.actionCarry>1e-8)tick(state.actionCarry,state.calendarCarry);
    state.actionCarry=state.calendarCarry=0;
    if(state.ended)return;
   }
   if(release){
    b.possessed=0;movement={x:0,z:0};strideSpeeds.delete(b);
    notice(b.cargo?'世界球抱稳物资，开始向公仓走去。':'世界球重新随居民的气息移动。',b,3);
   }else if(b.possessed>0&&!steering&&!state.keepBall)b.possessed-=realSpan;
   if(boundary===state.goal.due){
    recordSeason();
    if(state.stage===CHAPTERS.length-1&&state.run?.mode==='journey'){newWinter();return;}
    if(state.stage===CHAPTERS.length-1&&(state.practice||state.run?.mode==='explore')){newWinter();return;}
    if(state.stage===CHAPTERS.length-1)finishGame();
    else{state.stage++;newGoal();notice(state.goal.title+'。'+state.goal.description,beacons[0]||COMMONS,6);}
   }
  }
 }

 // A suggested next thing for the world ball, with a route that bends around buildings.
 // The nearest resident in front of the ball (heading) within reach; facing counts for more than a little distance.
 function emoteTarget(){
  const b=state.ball;let best=null,bestScore=Infinity;
  for(const r of state.residents){
   const d=distance(r,b);if(d>EMOTE_REACH)continue;
   const turn=Math.abs(Math.atan2(Math.sin(Math.atan2(r.x-b.x,r.z-b.z)-(b.heading||0)),Math.cos(Math.atan2(r.x-b.x,r.z-b.z)-(b.heading||0))));
   const score=d+turn*.55;
   if(score<bestScore){best=r;bestScore=score;}
  }
  return best;
 }
 function pickEmoteReply(r,kind,dist){
  const near=1-Math.min(1,dist/EMOTE_REACH),mood=r.mood||.5;
  const social=r.preference==='visit'?1.25:r.preference==='build'||r.preference==='stone'?0.82:1;
  const waves=(EMOTE_WAVES[kind]||[]).map(c=>{
   let w=c.w;
   if(!c.kind)w*=(1.45-near)*(mood<.35?1.25:1);
   else w*=(0.4+near)*social;
   if(c.kind==='happy'||c.kind==='love'||c.kind==='wink')w*=0.55+mood;
   if(c.kind==='sad')w*=1.25-mood*.7;
   if(r.ailing&&c.kind==='happy')w*=.5;
   if(r.ailing&&c.kind==='sad')w*=1.25;
   return {kind:c.kind,w};
  });
  let roll=random()*waves.reduce((sum,c)=>sum+c.w,0);
  for(const c of waves){roll-=c.w;if(roll<=0)return c.kind;}
  return waves.at(-1)?.kind??null;
 }
 function guideTarget(g){
  if(!g)return null;
  const b=state.ball;
  if(g.kind==='feed'){
   const r=state.residents.find(p=>p.id===g.id);
   return b.cargo?.kind==='food'&&r?.ailing&&r.satiety<R.foodFloor?r:null;
  }
  if(g.kind==='unload')return b.cargo?COMMONS:null;
  if(g.kind==='serve'){
   const e=state.entities.find(s=>s.id===g.id);
   return !b.cargo&&e?.pot?.state==='ready'?e:null;
  }
  if(g.kind==='help'){
   const r=state.residents.find(p=>p.id===g.id);
   return !b.cargo&&r?.ailing?r:null;
  }
  if(g.kind==='encourage'){
   const r=state.residents.find(p=>p.id===g.id);
   return !b.cargo&&r&&!(r.encouragedUntil>now())?r:null;
  }
  if(g.kind==='gather'){
   const e=state.entities.find(s=>s.id===g.id);
   return !b.cargo&&e&&active(e)&&e.stock>=1?e:null;
  }
  return null;
 }
 function describeGuide(kind,point){
  const shop=kind==='unload'&&state.ball.cargo?.kind==='wood'&&state.entities.some(e=>e.kind==='workshop'&&active(e));
  const pot=kind==='unload'&&state.ball.cargo?.kind==='food'&&state.entities.some(e=>e.kind==='home'&&active(e)&&!e.pot);
  if(kind==='serve')return {label:'去团团屋端饭',hint:'锅里的饭好了，走进屋里按 E 端出热饭'};
  const what={tree:'摘果子或拾木料',garden:'采收蔬菜',ore:'取石料',grazer:'照料苔兽，收菌籽'};
  if(kind==='feed')return {label:'去给'+point.name+'送食物',hint:point.name+'饿坏了，走近后按 E 分一份食物'};
  if(kind==='unload')return {label:'去公仓放下'+RESOURCE_NAMES[state.ball.cargo.kind],
   hint:'到地图中央的公仓按 E 入库'+(shop?'；也可以送去木工坊制样换知识':'')+(pot?'；也可以拿到团团屋的锅里做饭':'')};
  if(kind==='help')return {label:'去看看'+point.name,hint:point.name+'身体不太好，走近后按 E 帮帮它'};
  if(kind==='encourage')return {label:'去找'+point.name,hint:'走到'+point.name+'身边按 E 给它打气'};
  return {label:'去'+KINDS[point.kind].name,hint:'走近'+KINDS[point.kind].name+'按 E '+what[point.kind]};
 }
 function pickGuide(){
  const b=state.ball,closest=(list,score=x=>distance(b,x))=>list.reduce((best,x)=>!best||score(x)<score(best)?x:best,null);
  if(b.cargo){
   const patient=b.cargo.kind==='food'&&closest(state.residents.filter(r=>r.ailing&&r.satiety<R.foodFloor));
   if(patient)return {kind:'feed',id:patient.id};
   return {kind:'unload',id:'commons'};
  }
  const patient=closest(state.residents.filter(r=>r.ailing));
  if(patient)return {kind:'help',id:patient.id};
  const meal=closest(state.entities.filter(e=>e.pot?.state==='ready'));
  if(meal)return {kind:'serve',id:meal.id};
  const friend=closest(state.residents.filter(r=>!(r.encouragedUntil>now())));
  const site=closest(state.entities.filter(e=>active(e)&&e.stock>=1&&['tree','garden','ore','grazer'].includes(e.kind)));
  if(friend&&(!site||distance(b,friend)<distance(b,site)*.8))return {kind:'encourage',id:friend.id};
  if(site)return {kind:'gather',id:site.id};
  return null;
 }
 // The current goal of the run, for the HUD goal panel and the ground cursor. Goals are a little bigger
 // than one action (fill the commons, change the filter, rebuild a ruin) and always come from the run's KPIs.
 // Hint text for the current beat of each drawn 过往 (no routes, no arrows).
 function pastHint(p){
  const def=pastOf(p.id),b=state.ball;
  if(p.done)return '已完成';
  if(def.tech&&!knows(state,def.tech)&&p.beat===0)return state.run?.mode==='journey'?'去木工坊制作「雾灯」（2 木料：树旁拾取 + 1 石料：矿脊采集）':'好像跟木工坊和科技「雾灯」有关';
  if(p.beat===0)return def.bubble;
  if(p.beat===1&&def.need){
   if(def.need.kind==='stone'&&b.cargo?.kind!=='stone'){
    const hasOre=state.entities.some(e=>e.kind==='ore'&&active(e));
    return hasOre?('先去矿脊采石料（矿脊在岛边），再'+(def.id==='baizhi'?'放到巨碑脚下':'交给'+def.who)):'岛上矿脊已采空！请点右上角「📦 投放」放「▬ 长条」开出新矿脊来采石料';
   }
   if(def.need.kind==='flower'&&!(b.flowers>0))return '先去草地摘一朵小花（花丛），再送给'+def.who;
   return def.need.text;
  }
  return def.itemHint;
 }
 function pastGoal(){
  const run=state.run,b=state.ball;
  const open=(run.pasts||[]).filter(p=>!p.done);
  if(!open.length)return null;
  const p=open.slice().sort((a,c)=>{
   const ra=pastResident(pastOf(a.id)),rc=pastResident(pastOf(c.id));
   return (ra?distance(b,ra):99)-(rc?distance(b,rc):99);})[0];
  const def=pastOf(p.id),r=pastResident(def);
  let at=p.item?.shown?p.item:(r||pastAnchor(def));
  if(!p.item?.shown&&p.beat===1&&def.need){
   if(def.need.kind==='stone'&&b.cargo?.kind!=='stone')at=nearest(state.entities.filter(e=>e.kind==='ore'&&active(e)),b)||at;
   else if(def.need.kind==='flower'&&!(b.flowers>0))at=nearest(state.traces.filter(t=>t.kind==='flower'),b)||at;
   else if(def.id==='baizhi')at=pastAnchor(def);
  }
  const done=run.pasts.filter(x=>x.done).length;
  const guide=!!(def.tech&&knows(state,def.tech)&&p.beat===0);
  return {kind:'past',id:p.id,label:def.who+'的过往 · '+def.title,hint:pastHint(p)+' · 过往 '+done+' / 3',x:at.x,z:at.z,guide,progress:done/3};
 }
 function runGoal(){
  const run=state.run;if(!run||state.ended)return null;
  const b=state.ball,closest=list=>list.reduce((best,x)=>!best||distance(b,x)<distance(b,best)?x:best,null);
  const G=(kind,at,label,hint,progress=null)=>({kind,id:at.id||kind,label,hint,x:at.x,z:at.z,progress});
  const port=m=>({id:m.id,x:m.x,z:m.z+m.radius+.22});
  if(run.mode==='explore'||(run.mode==='journey'&&run.winterOver)){
   const hint=pastGoal();
   if(hint)return hint;
   return {kind:'events',id:'events',label:'慢慢逛吧',hint:'三段过往都找到了，还可以继续陪大家',x:null,z:null,progress:1};
  }
  const k=survivalKpis(state),m=beacons[0];
  const broken=closest(state.entities.filter(e=>e.damaged));
  if(broken){
   const smashed=broken.damaged.kind==='smashed';
   if(smashed&&b.cargo?.kind!=='wood'&&state.resources.wood>0)return G('withdraw',COMMONS,'重建：先去公仓取木料','废墟要用木料重建（'+KINDS[broken.kind].name+'）');
   if(!smashed||b.cargo?.kind==='wood')return G('mend',broken,(smashed?'重建':'修好')+'被'+DAMAGE_WORD[broken.damaged.kind]+'的'+KINDS[broken.kind].name,'走近按 E');
  }
  const want=state.residents.length*2;
  if(k.food<.6){
   const label='囤粮：公仓食物 '+state.resources.food+'/'+want;
   if(b.cargo?.kind==='food')return G('stock',COMMONS,label,'把食物送进岛中央的公仓',k.food);
   const site=closest(state.entities.filter(e=>active(e)&&e.stock>=1&&['tree','garden','grazer'].includes(e.kind)));
   if(site)return G('stock',site,label,'摘果子、采菜，再送回公仓',k.food);
  }
  if(m&&k.dust>.4&&m.filter<.5){
   if(b.cargo?.kind==='stone')return G('filter',port(m),'减灰：给巨碑换滤料','到碑脚按 E 用石材换滤料',1-k.dust);
   const ore=closest(state.entities.filter(e=>e.kind==='ore'&&e.stock>=1));
   if(ore)return G('filter',ore,'减灰：去矿脊拿石材换滤料','落灰 '+Math.round(k.dust*100)+'%，太高会让大家生病',1-k.dust);
  }
  if(m&&k.warm<.6)return G('warm',port(m),'取暖：大家有点冷','摸摸巨碑让它亮一下（暖一点，也多落一点灰）',k.warm);
  if(k.mood<.5){const low=closest(state.residents.filter(r=>r.mood<.45));if(low)return G('cheer',low,'打气：'+low.name+'心情低落','走近按 E 打气，或送它一朵花',k.mood);}
  const garden=closest(state.entities.filter(e=>e.kind==='garden'&&active(e)&&e.stock<e.capacity&&state.lifeElapsed>=(e.coolAt||0)));
  if(garden)return G('water',garden,'备粮：给菜圃浇水','菜圃喝饱水会多长菜',k.food);
  if(state.resources.wood<10){const tree=closest(state.entities.filter(e=>e.kind==='tree'&&active(e)&&e.stock>=1));
   if(tree)return G('wood',tree,'备料：公仓木料 '+state.resources.wood+'/10','木料用来翻修、重建废墟、给灶添柴',state.resources.wood/10);}
  const friend=closest(state.residents.filter(r=>!(r.encouragedUntil>now())));
  if(friend)return G('cheer',friend,'陪伴：去给'+friend.name+'打打气','做事更有劲，心情也会好一点',k.mood);
  return null;
 }
 // Round 14: the dotted route and ground cursor appear only after the player pressed 「前往」 for a kind of
 // building or object (state.nav). They lead to the nearest instance and go away on arrival or cancel.
 function navPoint(){
  const nav=state.nav;if(!nav)return null;
  if(nav.kind==='commons')return {x:COMMONS.x,z:COMMONS.z,radius:COMMONS.radius};
  if(nav.kind==='resident'){const r=state.residents.find(x=>x.id===nav.id);return r?{x:r.x,z:r.z,radius:.4}:null;}
  if(nav.kind==='past'){
   const p=state.run?.pasts?.find(x=>x.id===nav.id&&!x.done);if(!p)return null;
   const def=pastOf(p.id);
   if(p.item?.shown)return {x:p.item.x,z:p.item.z,radius:.2};
   if(p.beat===0&&def.tech&&!knows(state,def.tech)){
    const wHave=(state.resources.wood||0)+(state.ball.cargo?.kind==='wood'?state.ball.cargo.amount:0);
    const sHave=(state.resources.stone||0)+(state.ball.cargo?.kind==='stone'?state.ball.cargo.amount:0);
    if(sHave<LANTERN_COST.stone&&state.ball.cargo?.kind!=='stone'){const ore=nearest(state.entities.filter(e=>e.kind==='ore'&&active(e)),state.ball);if(ore)return ore;}
    if(wHave<LANTERN_COST.wood&&state.ball.cargo?.kind!=='wood'){const tr=nearest(state.entities.filter(e=>e.kind==='tree'&&active(e)),state.ball);if(tr)return tr;}
    const w=nearest(state.entities.filter(e=>e.kind==='workshop'&&active(e)),state.ball);return w;
   }
   if(p.beat===1&&def.need){
    if(def.need.kind==='stone'&&state.ball.cargo?.kind!=='stone'){
     const dropS=nearest(state.traces.filter(t=>t.kind==='drop'&&t.res==='stone'),state.ball);
     return dropS||nearest(state.entities.filter(e=>e.kind==='ore'&&active(e)),state.ball)||pastAnchor(def);
    }
    if(def.need.kind==='flower'&&!(state.ball.flowers>0)){
     const fl=nearest(state.traces.filter(t=>t.kind==='flower'),state.ball);
     if(fl)return fl;
    }
   }
   if(p.beat===1&&def.id==='baizhi')return pastAnchor(def);
   const r=pastResident(def);return r?{x:r.x,z:r.z,radius:.4}:pastAnchor(def);
  }
  return nearest(state.entities.filter(e=>e.kind===nav.kind&&active(e)),state.ball);
 }
 function navSuggestion(){
  const b=state.ball,point=navPoint();
  if(!point){state.nav=null;return null;}
  const span=distance(b,point);
  if(span<(point.radius||1)+1.6){state.nav=null;return null;}
  const route=pathfind(b,point,BODY_RADIUS.ball);
  const past=state.nav.kind==='past'&&pastOf(state.nav.id);
  const who=state.nav.kind==='resident'&&state.residents.find(x=>x.id===state.nav.id);
  const name=past?past.who:who?who.name:state.nav.kind==='commons'?'公仓':KINDS[state.nav.kind]?.name||'那里';
  return {kind:'nav',targetId:'nav-'+state.nav.kind,nav:true,label:(past||who?'指引：去找':'前往')+name,hint:past?'沿着地上的光点走 · 到了或点「取消」就收起路线':'最近的一座 · 到了或点「取消」就收起路线',x:point.x,z:point.z,distance:span,
   route:[{x:b.x,z:b.z},...(route.length?route:[point])].map(p=>({x:+p.x.toFixed(2),z:+p.z.toFixed(2)}))};
 }
 function ballSuggestion(){
  const b=state.ball;
  if(state.ended){state.guide=null;state.nav=null;return null;}
  if(state.nav){const n=navSuggestion();if(n)return n;}
  if(state.practice){
   let g=state.practiceGoal;
   // Round 15: in the flower step, once the flower is picked up the path and ring move on to the resident to give it to.
   if(state.practiceStep==='gift'){
    const flower=state.traces.find(t=>t.kind==='flower');
    if(b.flowers>0){const r=nearest(state.residents,b);g=r?{x:r.x,z:r.z,label:'去把小花送给'+r.name,hint:'走近按 E 送给它'}:null;}
    else if(flower)g={x:flower.x,z:flower.z,label:'去采地上的小花',hint:'走近小花，按 E「采花」'};
   }
   if(state.practiceStep==='emergency'){
    const r=state.residents.find(p=>p.practiceRole==='escort');
    const home=state.entities.find(e=>e.kind==='home');
    if(r&&r.sick&&(r.escortUntil||0)>state.lifeElapsed&&home)
     g={x:home.x,z:home.z,label:'带小冷走进团团屋',hint:'走进团团屋里，小冷就会暖和过来'};
    else if(r&&r.sick)
     g={x:r.x,z:r.z,label:'去帮受冷发抖的小冷',hint:'走近小冷，按 E「带回团团屋休息」'};
    else g=null;
   }
   if(!g)return null;
   // Round 15: the light ring stays on the target until the step is done, even when the ball is right next to it.
   const span=distance(b,g);
   const route=span<1.1?[]:pathfind(b,g,BODY_RADIUS.ball);
   // Round 15: the tutorial guides again — the dotted ground path and the light ring on the target.
   return {kind:'practice',guide:true,targetId:'practice',label:g.label,hint:g.hint,x:g.x,z:g.z,distance:span,
    route:[{x:b.x,z:b.z},...(route.length?route:[g])].map(p=>({x:+p.x.toFixed(2),z:+p.z.toFixed(2)}))};
  }
  const g=runGoal();
  if(state.run){
   // The run's current goal (shown in the HUD goal panel) leads the ground cursor; no competing suggestion.
   if(!g||!finite(g.x))return null;
   const span=distance(b,g);
   if(span<GUIDE_SHOW)return null;
   const route=pathfind(b,g,BODY_RADIUS.ball);
   return {kind:'goal',textOnly:true,targetId:g.id||'goal',label:g.label,hint:g.hint,x:g.x,z:g.z,distance:span,
    route:[{x:b.x,z:b.z},...(route.length?route:[g])].map(p=>({x:+p.x.toFixed(2),z:+p.z.toFixed(2)}))};
  }
  // If the player just did a different action, drop the old route and pick from the new situation.
  const last=b.lastAction;
  if(state.guide&&last?.targetId&&last.targetId!==state.guide.id&&last.time>=(state.guide.at||0))state.guide=null;
  if(!guideTarget(state.guide))state.guide=null;
  if(!state.guide){
   const next=pickGuide();
   if(!next)return null;
   // Do not lock a nearby gather/encourage: no route is needed for something already underfoot.
   const preview=guideTarget(next);
   if(['encourage','gather'].includes(next.kind)&&preview&&distance(b,preview)<GUIDE_SHOW)return null;
   state.guide={...next,at:now()};
  }
  const point=guideTarget(state.guide);
  if(!point){state.guide=null;return null;}
  const goal={x:point.x,z:point.z},span=distance(b,goal);
  // Hide the dots once the goal is close; keep the lock so the target does not change.
  if(span<GUIDE_SHOW)return null;
  const words=describeGuide(state.guide.kind,point);
  const route=pathfind(b,goal,BODY_RADIUS.ball);
  return {kind:state.guide.kind,textOnly:true,targetId:state.guide.id,label:words.label,hint:words.hint,x:goal.x,z:goal.z,
   distance:span,route:[{x:b.x,z:b.z},...(route.length?route:[goal])].map(p=>({x:+p.x.toFixed(2),z:+p.z.toFixed(2)}))};
 }
 // ── Round 16 (B): 「进入」 — a separate button near each building opens its detail panel (both modes). ──
 const BUILDING_PURPOSE={
  home:'睡觉、保暖的地方。屋里比外面暖和：冷了、病了的小球，进屋会慢慢好。',
  workshop:'用手里的木料或石料敲敲打打，换成知识。知识用来研究科技。',
  tree:'既能摘果子（食物）也能拾木料的地方。采集 2 次后会采空，拆除空树再用「📦 投放」放圆形就能长出新果树。',
  garden:'种菜的地方。长好的菜可以采收，存进公仓。浇水能让它长快一点点。',
  commons:'大家共用的仓库：食物、木料、石料都放在这里，要用的时候从这里拿。',
  ore:'采石料的地方。采过之后要歇一会儿才能再采；石料可以存进公仓。',
  grazer:'苔兽身上会长出菌籽，菌籽也是食物。长好了就能领取。',
  monolith:'用木料点亮，地上那圈光是暖的，站进去会暖和。亮着的时候会落灰。'
 };
 const realOf=calendar=>calendar*(state.realPerCalendar||1);
 function growthSeconds(site){
  if(!site.capacity||site.stock>=site.capacity)return 0;
  let rate=cropRegrowthFactor(state,site,beacons)/KINDS[site.kind].recover;
  if(state.weather?.kind==='rain'&&(site.kind==='garden'||site.kind==='tree'))rate*=1.3;
  if((site.kind==='tree'||site.kind==='garden')&&state.entities.some(other=>other!==site&&
    (other.kind==='tree'||other.kind==='garden')&&active(other)&&distance(site,other)<R.pollinationRadius)){
   const ash=state.energy.pollution*(BACKGROUND_FALLOUT+(1-BACKGROUND_FALLOUT)*beaconExposure(state,site,beacons));
   rate*=1+(R.pollinationBonus-1)*(1-ash);
  }
  if((site.kind==='garden'||site.kind==='tree')&&knows(state,'grafting'))rate*=1.55;
  if(site.kind==='garden'&&(site.wateredUntil||0)>state.lifeElapsed)rate*=1.2;
  if(site.kind==='grazer'&&knows(state,'husbandry')&&state.residents.some(r=>distance(r,site)<R.noticeRadius))rate*=2.6;
  if(rate<=0)return Infinity;
  return realOf((1-(site.regrowth||0))/rate);
 }
 // Round 17: real seconds a watering step (fraction of one plant) saves, for the 浇水 bubble.
 function waterSeconds(site,step){
  const rate=cropRegrowthFactor(state,site,beacons)/KINDS[site.kind].recover;
  return rate>0?realOf(step/rate):0;
 }
 function waterRange(site){return [Math.max(1,Math.round(waterSeconds(site,CRISIS17.waterMin))),Math.max(2,Math.round(waterSeconds(site,CRISIS17.waterMax)))];}
 const fmtTime=sec=>!finite(sec)?'很久':sec>=90?Math.round(sec/60)+' 分钟':Math.max(1,Math.ceil(sec))+' 秒';
 const inRing=site=>beacons.some(m=>distance(m,site)<m.radius+warmRing(state)); // same ring the diorama draws while lit
 function buildingDetails(){
  const b=state.ball,out=[];
  if(state.ended||b.possessed<=0)return out;
  const reach=2.6;
  for(const site of state.entities){
   if(!BUILDING_PURPOSE[site.kind]||site.kind==='ore'&&!active(site))continue;
   if(site.kind!=='ore'&&site.kind!=='grazer'&&!active(site)&&!site.damaged)continue;
   const edge=distance(b,site)-(site.radius||1);
   if(edge>reach)continue;
   out.push({kind:site.kind,id:site.id,name:KINDS[site.kind].name,d:edge,x:site.x,z:site.z,h:{home:3,workshop:2.6,monolith:2.2,tree:3,garden:1.2,ore:1.8,grazer:1.4}[site.kind]??2.2});
  }
  if(distance(b,COMMONS)<3.2)out.push({kind:'commons',id:'commons',name:'公仓',d:distance(b,COMMONS)-1.2,x:COMMONS.x,z:COMMONS.z,h:1.8});
  return out.sort((a,c)=>a.d-c.d);
 }
 function buildingInfo(kind,id){
  const bag=state.resources,b=state.ball;
  const site=state.entities.find(e=>e.id===id);
  const carry=b.cargo?b.cargo.amount+' 份'+RESOURCE_NAMES[b.cargo.kind]:'空手';
  const info={kind,name:kind==='commons'?'公仓':KINDS[kind]?.name,purpose:BUILDING_PURPOSE[kind],rows:[],carry,actions:[]};
  const row=(label,value,tone)=>info.rows.push({label,value,tone});
  if(kind==='home'){
   const inside=state.residents.filter(r=>indoors(r));
   row('屋里的小球',inside.length+' 个');
   row('屋里',  '暖和', 'good');
  }else if(kind==='workshop'){
   row('知识',(bag.knowledge??0)+' / '+KNOWLEDGE_CAP);
   info.note='靠近果树可以拾取木料；木料、石料也能从公仓拿。';
   info.actions.push({id:'tech',label:'打开科技树'});
  }else if(kind==='tree'&&site){
   const growing=Math.max(0,(site.capacity||0)-(site.stock||0));
   row('可拾木料/果子',site.depleted?'已采空（走近按 E 拆除）':(site.stock+' 份'),site.depleted?'bad':'good');
   row('正在生长',site.depleted?'—':(growing+' 份'));
   row('下一份长好',site.depleted?'已采空':(site.stock>=site.capacity?'已经长满':fmtTime(growthSeconds(site))));
   if(state.run?.mode==='journey'&&!site.depleted)row('剩余可采次数',Math.max(0,2-(site.harvests||0))+' 次');
   row('公仓的木料',(bag.wood??0)+' 份');
   info.note='靠近果树按 E 可拾取木料或摘果子，存进公仓、点亮巨碑或制作雾灯。';
  }else if(kind==='garden'&&site){
   const growing=Math.max(0,site.capacity-site.stock);
   row('正在长的菜',growing+' 株');
   row('可以采的菜',site.stock+' 份');
   row('下一株长好',site.stock>=site.capacity?'已经长满':fmtTime(growthSeconds(site)));
   row('公仓的食物',(bag.food??0)+' 份（菜和果子都算）');
   if((site.wateredUntil||0)>state.lifeElapsed)row('浇水','刚浇过 · 还有 '+Math.ceil(site.wateredUntil-state.lifeElapsed)+' 秒长得更快','good');
   const dust=state.energy.running&&inRing(site);
   if(dust)info.debuff='巨碑落灰：长得慢';
  }else if(kind==='commons'){
   row('食物',(bag.food??0)+' 份');row('木料',(bag.wood??0)+' 份');row('石料',(bag.stone??0)+' 份');
  }else if(kind==='ore'&&site){
   row('这里的石料',site.stock+' 份');
   row('公仓的石料',(bag.stone??0)+' 份');
   const wait=Math.max(0,(site.mineReadyAt||0)-state.lifeElapsed);
   if(site.stock<1)row('现在能采吗','不能，等石头再长出来（约 '+fmtTime(growthSeconds(site))+'）','bad');
   else if(wait>0)row('现在能采吗','刚采过，'+Math.ceil(wait)+' 秒后可以再采','bad');
   else row('现在能采吗','可以采','good');
  }else if(kind==='grazer'&&site){
   if(site.stock>=1)row('菌籽','可以领取 '+site.stock+' 份','good');
   else row('下一批菌籽','约 '+fmtTime(growthSeconds(site))+' 后');
   row('公仓的食物',(bag.food??0)+' 份');
   if(site.stock>=1)info.note='用旁边的互动气泡领取。';
  }else if(kind==='monolith'){
   const lit=!!state.energy.running;
   row('巨碑',lit?'亮着':'没亮',lit?'good':'');
   if(!lit)row('点亮需要','手里 '+LIGHT_WOOD+' 份木料',b.cargo?.kind==='wood'?'good':'');
   else if((state.litUntil||0)>state.lifeElapsed)row('还会亮','至少 '+Math.ceil(state.litUntil-state.lifeElapsed)+' 秒');
   else row('谁在供能',state.energy.mode==='auto'?'居民按需要自己启停':'一直开着');
   const dust=state.energy.pollution;
   row('落灰',Math.round(dust*100)+'%',dust>.5?'bad':dust>.25?'':'good');
   info.notes=['清灰：带石料去碑底，更换滤料。','落灰的后果：碑旁边的菜和果树长得慢；灰多了，小球也容易生病。'];
  }
  return info;
 }
 return {state,step,command,ballInteractions,ballSuggestion,readGoal:runGoal,inspectDrop,buildingDetails,buildingInfo,setSilhouettes,restored:Boolean(restored)};
}


// ── Round 27: Complete Everyday Natural English Localization (ZERO Chinese leaks when UCUG_LANG === 'en') ──
const EN_EXACT = {
  // Stories: titles, bubbles, stories, item hints, memory lines
  '果树下的铃铛': 'The Bell on the Low Branch',
  '矿脊的旧灯笼': 'The Ridge Lantern',
  '埋在雪下的种子': 'The Last Seed in the Snow',
  '木工坊里的雾': 'A Light in the Fog',
  '团团屋外的草帽': 'The Straw Hat',
  '巨碑脚下的石头小人': 'The Stone Companion',
  '小铃铛': 'Little Bell', '旧灯笼': 'Old Lantern', '一颗种子': 'A Single Seed',
  '小灯': 'Small Lamp', '草帽': 'Straw Hat', '石头小人': 'Stone Figure',
  '奶团在果树下仰着头，像在等一个声音。对着它笑一笑？': 'Mochi is looking up at the fruit tree, waiting for a sound. Smile at it?',
  '奶团笑了笑：「以前有个同伴，每次回来都会先摇一下矮枝上的小铃铛。后来它去了很远的地方，再也没回来，可我一直没拆掉铃铛。」': 'Mochi smiled softly: "An old friend used to ring the little bell on the low branch whenever they came home. They traveled far away and never returned—however, I never took the bell down."',
  '果树的矮枝下，地上有一点闪光：去找那枚小铃铛。': 'Something glows beneath the fruit tree — find the Little Bell.',
  '以前，同伴每次回来都会先摇一下矮枝上的小铃铛，再和奶团轻轻碰碰额头。': 'Whenever a friend came home, they would ring the little bell on the low branch and gently touch foreheads with Mochi.',
  '后来那个同伴去了很远的地方，再也没回来。': 'One winter, that friend journeyed far away and never came back.',
  '可奶团一直没拆掉铃铛——每次风吹响，它还是会抬头笑一下，像以前一样。': 'However, Mochi never took the bell down—whenever the breeze chimes it, Mochi still looks up and smiles, just like before.',
  '小雾蹲在矿脊边，比划着一盏灯的样子。去问问它。': 'Misty is crouching by the ore ridge, tracing the shape of a lamp. Go talk to it.',
  '小雾小声说：「我其实很怕黑，晚上在矿脊总是提心吊胆。可后来每次天黑，总有人先一步来帮我把旧灯笼垫稳点亮。」带一份石料给它吧。': 'Misty whispered: "I used to be scared of the dark out here. Then someone started coming ahead of me at dusk, propping the old lantern on a stone and lighting it." Bring Misty a piece of stone.',
  '把一份石料给小雾': 'Bring a piece of stone to Misty',
  '矿脊旁的地上有一点微光：去找那盏旧灯笼。': 'A faint glow rests beside the ore ridge — find the Old Lantern.',
  '夜里的矿脊黑漆漆的，小雾其实很怕黑，缩在一旁不敢靠近。': 'At night the ore ridge grew pitch dark, and Misty huddled back, afraid to step closer.',
  '可每次天黑，总有个同伴先一步来矿脊，搬块石头把歪掉的旧灯笼垫稳、点亮。': 'Every dusk, though, a friend slipped out early—steadying the lantern on a stone and lighting it.',
  '从那以后，只要看到那盏稳稳亮着的灯，小雾就不再怕黑了。': 'From then on, seeing that warm glow on the ridge kept the dark from feeling scary.',
  '桃桃用脚尖拨着菜圃边的土，像在找埋着的东西。对着它笑一笑？': 'Peachy is poking at the soil by the garden, looking for something buried. Smile at it?',
  '桃桃抬起头：「那年大雪把菜圃埋得什么都不剩，我饿着肚子，还是把手里最后一颗种子埋进了雪下的土里。」': 'Peachy looked up: "The great snow buried the whole garden. Hungry as I was, I tucked my very last seed into the frozen earth."',
  '菜圃边的土里有一点闪光：去找桃桃埋下的那颗种子。': 'Something glows in the soil by the garden — find Peachy\'s seed.',
  '那年大雪把菜圃埋得什么都不剩，桃桃饿得垂下了眼，手里只剩最后一颗种子。': 'That winter the snow buried everything. Hungry and tired, Peachy held onto a single last seed.',
  '它还是在雪里挖了个小坑，把种子埋进去、用小手轻轻拍平。': 'Instead of eating it, Peachy dug a small hollow in the snow, buried the seed, and patted the soil flat.',
  '等雪停了，土里冒出一点嫩绿，大家围过来看——冬天终于有了盼头。': 'When the snow finally cleared, a tiny green sprout broke through — and everyone gathered round, knowing spring would come.',
  '豆豆在木工坊门口张望。对着它笑一笑？': 'Pip is peering out from the workshop doorway. Smile at it?',
  '豆豆说：「小时候我在大雾里迷过路，是木工坊门口的一盏小灯照亮了回家的路。现在，我也想成为替大家点灯的人。」': 'Pip said: "When I was small, I got lost in thick fog until a lamp by the workshop guided me home. Now I want to be the one who lights the way."',
  '木工坊门口有一点闪光：去找豆豆的那盏小灯。': 'A spark glows by the workshop door — find Pip\'s Small Lamp.',
  '很小的时候，豆豆在浓雾里迷过路，吓得不敢动，直到木工坊门口远远亮起一盏不知谁点的小灯。': 'Long ago, Pip lost its way in heavy fog and froze in fear — until a lone lamp flickered to life by the workshop.',
  '雾退开一块，小球们顺着那点光走回了木工坊。': 'The mist parted just enough for everyone to follow that warm light safely back.',
  '现在雾又来了，豆豆做出了雾灯：「以前总觉得会有人替我们照亮路；现在，我也想成为那个替大家点灯的人。」': 'Now the fog is back, and Pip has built a Fog Lantern: "I used to wait for someone else to light the way. Now it\'s my turn."',
  '灯芯坐在团团屋外，腿上放着一圈草。去问问它。': 'Wick is sitting outside the Cozy House weaving grass. Go talk to it.',
  '灯芯说：「我整天忙着给大家修屋子，从来没给自己留过东西。那天编草帽时，有人递来一朵小花插在帽檐上。」去花丛摘一朵小花送给灯芯吧。': 'Wick said: "I spend all day fixing everyone\'s homes and never keep anything for myself. One day I wove a straw hat, and someone tucked a flower into the brim." Pick a flower and give it to Wick.',
  '去采一朵花（按 E「采花」），再按 E「送花（灯芯）」': 'Pick a flower (press E), then give it to Wick',
  '团团屋外的草里有一点闪光：去找那顶草帽。': 'Something glows in the grass outside the Cozy House — find the Straw Hat.',
  '灯芯整天忙着帮大家修屋子，从来没给自己留过什么东西。那天它在团团屋外，安静地编起一顶草帽。': 'Wick spent every day fixing everyone\'s homes and never kept anything for itself. One quiet day, it began weaving a straw hat.',
  '编到一半，有人轻轻递来一朵小花，正好插在帽檐上。': 'Halfway through, someone gently offered a flower and tucked it right into the brim.',
  '灯芯戴上草帽笑了——那是它第一次收到只属于自己的小礼物。': 'Wick put on the hat and beamed — it was the very first gift made just for Wick.',
  '白芷在巨碑脚下轻轻叹气，有点失落。对它做个「难过」的表情（按 5）？': 'Sage is sighing softly by the Monolith, looking downcast. Show a Sad face (press 5)?',
  '白芷低声说：「天暖后大家都跑去玩了，可巨碑不只是取暖的工具，更是大家的伙伴。我想堆一个石头小人陪着它。」从矿脊搬一份石料放到巨碑脚下吧。': 'Sage murmured: "Once the weather warms, everyone runs off to play. But the Monolith isn\'t just a heater — it\'s our friend. I want to build a stone figure to keep it company." Bring a piece of stone to the Monolith.',
  '把一份石料放到巨碑脚下': 'Place a piece of stone at the foot of the Monolith',
  '巨碑脚下有一点闪光：去看看那个石头小人。': 'Something glows at the foot of the Monolith — find the Stone Figure.',
  '天冷时大家总围着巨碑取暖，可一到天暖，大家就各自跑去玩了。': 'In the cold, everyone huddled around the Monolith; once the sun returned, they all ran off to play.',
  '白芷看着空荡荡的碑脚有点失落——在它眼里，巨碑不只是取暖的工具，更是大家的伙伴。': 'Sage looked at the empty clearing and felt sad — to Sage, the Monolith was never just a machine, but a friend.',
  '于是它一块一块堆了个石头小人，解下自己的围巾系上：「别人都去玩了也没关系，至少石头小人会一直留在这儿陪着你。」': 'So Sage stacked a little stone figure and wrapped its own scarf around it: "Even when everyone leaves, this little friend will stay right here with you."',
  // Clues (STORY_TEASE)
  '线索：矮枝 · 一个声音 · 有人回来': 'Clues: Low branch · A ring · Someone coming home',
  '线索：夜里 · 石头 · 晚归的路': 'Clues: Night · A stone · The way home',
  '线索：大雪 · 最后一颗 · 等雪停': 'Clues: Deep snow · The last seed · Waiting for spring',
  '线索：大雾 · 一点光 · 回来的路': 'Clues: Thick fog · A small light · Finding the way back',
  '线索：一圈一圈 · 帽檐 · 谁递来的': 'Clues: Woven straw · Hat brim · A gentle gift',
  '线索：孤单 · 一块一块 · 围巾': 'Clues: Empty clearing · Stacked stones · A warm scarf',
  // Actions, Status & UI
  '点亮巨碑': 'Light Monolith', '制作雾灯': 'Craft Fog Lantern (Clearer Fog)', '制作雾灯 · 缺料': 'Craft Fog Lantern (Need 2 Wood, 1 Stone)',
  '扫雾': 'Sweep Fog', '拾木料': 'Gather Wood', '采石料': 'Mine Stone', '摘果子': 'Pick Fruit',
  '浇水': 'Water Garden', '采收': 'Harvest', '照料': 'Tend', '小憩': 'Take a Nap',
  '修补': 'Repair', '修补（心情不再掉）': 'Repair', '重建': 'Rebuild', '采花': 'Pick Flower', '放下': 'Drop',
  '放进公仓': 'Store in Commons', '从公仓取木料': 'Take Wood', '从公仓取石料': 'Take Stone', '从公仓取食物': 'Take Food',
  '拿食物': 'Take Food', '拿木料': 'Take Wood', '拿石料': 'Take Stone', '取食物': 'Take Food', '取木料': 'Take Wood', '取石料': 'Take Stone',
  '结束这一趟': 'End Trip', '看结局 · 回忆电影': 'Watch Ending · Memory Film',
  '操控世界球': 'Control World Orb', '交还世界球': 'Release Orb', '第一人称': 'First Person', '第三人称': 'Third Person',
  '看正脸': 'Front View', '看背面': 'Back View', '锁定鼠标': 'Lock Mouse', '解锁鼠标': 'Unlock Mouse',
  '回忆': 'Memory', '跳过': 'Skip', '知道了': 'Got it', '详细': 'Details', '📍 指引': '📍 Guide', '✕ 收起指引': '✕ Hide Guide',
  '📍 指引我去': '📍 Guide Me', '✕ 取消前往': '✕ Cancel Guide', '本局结局': 'Ending', '重新开局': 'Play Again', '看我的足迹画': 'View My Trail Art',
  '我的足迹画': 'My Trail Art', '保存为图片': 'Save Image', '✕ 关闭': '✕ Close', '✕ 收起': '✕ Close',
  '✓ 完成一步！': '✓ Step Complete!', '新的过往': 'New Story', '过往': 'Story', '✨ 找到信物': '✨ Keepsake Found', '收下信物 ›': 'Keep It ›',
  '过路人': 'Passerby', '走了一半的路': 'Halfway There', '看见了他们的过往': 'Keeper of Memories', '一家人': 'One Big Family',
  '大雾突袭': 'Sudden Fog', '寒流突袭': 'Cold Snap', '落灰引发感染': 'Ash Sickness', '菜圃干旱告急': 'Garden Drought',
  '主线 · 探索三个小球的过往': 'Main Quest · Three Stories',
  '⚠ 紧急事件进行中': '⚠ Emergency Active',
  '✓ 全部 3 个主线故事已完成！': '✓ All 3 Stories Complete!',
  '生病了': 'Sick', '饿了': 'Hungry', '好冷': 'Cold', '歇着': 'Resting', '累了': 'Tired', '难过': 'Sad', '开心': 'Happy', '需重建 · 2 木料': 'Rebuild · 2 Wood',
  '？ 迷路了': '? Lost in Fog', '跟着你 · 回到家为止': 'Following you home', '跟着你 · 到暖和的地方为止': 'Following you to warmth',
  '去木工坊制作「雾灯」（2 木料 + 1 石料）': 'Craft Fog Lantern at Workshop (2 Wood + 1 Stone)',
  '去木工坊制作「雾灯」（需要 2 木料 + 1 石料）': 'Craft Fog Lantern at Workshop (2 Wood + 1 Stone)',
  '眨眼': 'Wink', '生气': 'Angry', '惊讶': 'Surprised', '爱心': 'Love',
  '团团屋': 'Cozy House', '供能巨碑': 'Monolith', '木工坊': 'Workshop', '菜圃': 'Garden', '果树': 'Fruit Tree', '矿脊': 'Ore Ridge', '苔兽': 'Moss Critter', '公仓': 'Commons',
  '奶团': 'Mochi', '小雾': 'Misty', '桃桃': 'Peachy', '豆豆': 'Pip', '灯芯': 'Wick', '白芷': 'Sage', '世界球': 'World Orb',
  '暮秋': 'Late Autumn', '初霜': 'First Frost', '深冬': 'Deep Winter', '冬末': 'Winter\'s End',
  '木料': 'Wood', '石料': 'Stone', '食物': 'Food', '圆形': 'Circle', '长条': 'Bar', '方块': 'Block', '巨碑': 'Monolith',
  '已收起指引': 'Guide hidden', '已收起路线': 'Guide cancelled', '点击任意处继续': 'Click anywhere to continue', '点一下继续': 'Click to continue',
  '你操控世界球走过的路会留在这里。自动走路不会计入。': 'Paths you walk while steering the World Orb appear here.',
  '只记录你亲手操控世界球走过的路。线的颜色是那时小球们的心情（红＝低落，绿＝开心），底色随季节变化；花开在路上长花或送花的地方，圆环是做过事的地方；彩色圆点是你帮过的小球（它自己的颜色），信物图标是你看过过往的地方。每一局的画都不一样。': 'Records every path you walked. Line color reflects the balls\' mood (red = low, green = happy). Flowers mark blooms and gifts, rings mark actions, colored dots mark balls you helped, and icons mark memories you uncovered.'
};
const EN_NAMES = [['奶团','Mochi'],['小雾','Misty'],['桃桃','Peachy'],['豆豆','Pip'],['灯芯','Wick'],['白芷','Sage'],['世界球','World Orb'],
  ['团团屋','Cozy House'],['供能巨碑','Monolith'],['巨碑','Monolith'],['木工坊','Workshop'],['菜圃','Garden'],['果树','Fruit Tree'],['矿脊','Ore Ridge'],['苔兽','Moss Critter'],['公仓','Commons'],
  ['雾灯','Fog Lantern'],['小铃铛','Little Bell'],['旧灯笼','Old Lantern'],['一颗种子','A Single Seed'],['小灯','Small Lamp'],['草帽','Straw Hat'],['石头小人','Stone Figure'],
  ['粉花','Pink Flower'],['黄花','Yellow Flower'],['紫花','Purple Flower'],['橙花','Orange Flower'],
  ['木料','Wood'],['石料','Stone'],['食物','Food'],['暮秋','Late Autumn'],['初霜','First Frost'],['深冬','Deep Winter'],['冬末','Winter\'s End']];
export function tr(text){
 if(text==null)return '';
 const s=String(text);
 const lang=(typeof globalThis!=='undefined'&&(globalThis.UCUG_LANG||(typeof localStorage!=='undefined'&&localStorage.getItem('ucug_lang'))))||'zh';
 if(lang!=='en')return s;
 if(Object.hasOwn(EN_EXACT,s))return EN_EXACT[s];
 let out=s;
 // Structured patterns
 out=out.replace(/^第\s*(\d+)\s*天/, 'Day $1');
 out=out.replace(/^第\s*(\d+)\s*轮$/, 'Trip #$1');
 out=out.replace(/^剩余\s*(\d+)\s*秒$/, '$1s left');
 out=out.replace(/^已完成\s*(\d+)\s*\/\s*(\d+)\s*·\s*无时间限制$/, '$1 / $2 Done');
 out=out.replace(/^主线故事\s*·\s*已完成\s*(\d+)\s*\/\s*(\d+)$/, 'Current Story · $1 / $2 Done');
 out=out.replace(/^主线故事暂时锁定（已完成\s*(\d+)\/(\d+)）·\s*解决上方紧急事件后继续$/, 'Story paused ($1/$2 done) · Resolve the emergency above first');
 out=out.replace(/^下一步：(.*)$/, (_,r)=>'Next: '+tr(r));
 out=out.replace(/^✓ 信物「(.+)」已收下$/, (_,r)=>'✓ Collected: '+tr(r));
 out=out.replace(/^⚠ 紧急事件：(.*)$/, (_,r)=>'⚠ Emergency: '+tr(r));
 out=out.replace(/^👉\s*(.*)$/, (_,r)=>'👉 '+tr(r));
 out=out.replace(/^详情\s*·\s*(.*)$/, (_,r)=>'Inspect · '+tr(r));
 out=out.replace(/^(.+)\s*·\s*还要\s*(\d+)\s*秒$/, (_,a,n)=>tr(a)+' · '+n+'s left');
 out=out.replace(/^(.+)\s*·\s*还要\s*(\d+)\s*分钟$/, (_,a,n)=>tr(a)+' · '+n+' min left');
 out=out.replace(/^(.+)\s*·\s*还要\s*很久$/, (_,a)=>tr(a)+' · a long while');
 out=out.replace(/^它还在长，还要\s*(\d+)\s*秒才能再用。$/, (_,n)=>'Still growing — ready in '+n+'s.');
 out=out.replace(/^它还在长，还要\s*(\d+)\s*分钟才能再用。$/, (_,n)=>'Still growing — ready in '+n+' min.');
 out=out.replace(/^它还在长，还要\s*很久才能再用。$/, 'Still growing — it will take a while.');
 out=out.replace(/^(.+)（还要等\s*(\d+)\s*秒）$/, (_,a,n)=>tr(a)+' ('+n+'s)');
 out=out.replace(/^(.+)（还需\s*(\d+)\s*秒）$/, (_,a,n)=>tr(a)+' ('+n+'s)');
 out=out.replace(/^(.+)（(\d+)\s*秒）$/, (_,a,n)=>tr(a)+' ('+n+'s)');
 out=out.replace(/^采花（(.+)）$/, (_,fl)=>'Pick Flower ('+tr(fl).replace(' Flower','')+')');
 out=out.replace(/^打气（(.+)）$/, (_,r)=>'Cheer ('+tr(r)+')');
 out=out.replace(/^说说话（(.+)）$/, (_,r)=>'Talk ('+tr(r)+')');
 out=out.replace(/^送花（(.+)）$/, (_,r)=>'Give Flower ('+tr(r)+')');
 out=out.replace(/^喂食（(.+)）$/, (_,r)=>'Feed ('+tr(r)+')');
 out=out.replace(/^带回家（(.+)）$/, (_,r)=>'Lead Home ('+tr(r)+')');
 out=out.replace(/^带去取暖（(.+)）$/, (_,r)=>'Warm Up ('+tr(r)+')');
 out=out.replace(/^带回团团屋休息（(.+)）$/, (_,r)=>'Rest Indoors ('+tr(r)+')');
 out=out.replace(/^捡起(.+)$/, (_,r)=>'Grab '+tr(r));
 out=out.replace(/^给石料（(.+)）$/, (_,r)=>'Give Stone ('+tr(r)+')');
 out=out.replace(/^放石料（给(.+)）$/, (_,r)=>'Place Stone (for '+tr(r)+')');
 out=out.replace(/^雷雨劈坏了(.+)$/, (_,r)=>'Lightning Struck '+tr(r));
 out=out.replace(/^指引：去找(.+)$/, (_,w)=>'Guide: Find '+tr(w));
 out=out.replace(/^前往(.+)$/, (_,w)=>'Heading to '+tr(w));
 out=out.replace(/^按\s*(\d+)\s*对(.+)笑一笑$/, (_,n,w)=>'Press '+n+' to smile at '+tr(w));
 out=out.replace(/^按\s*(\d+)\s*对(.+)做个难过的表情$/, (_,n,w)=>'Press '+n+' to look sad with '+tr(w));
 out=out.replace(/^按\s*(\d+)\s*对(.+)做个生气的表情$/, (_,n,w)=>'Press '+n+' to frown at '+tr(w));
 out=out.replace(/^走到(.+)身边，对它做「😊 开心」表情（按 1）$/, (_,w)=>'Walk to '+tr(w)+' and smile (press 1)');
 out=out.replace(/^走到(.+)身边，对它做「😢 难过」表情（按 5）$/, (_,w)=>'Walk to '+tr(w)+' and look sad (press 5)');
 out=out.replace(/^走到(.+)身边，按 E 和它说说话$/, (_,w)=>'Walk to '+tr(w)+' and press E to talk');
 out=out.replace(/^找到并捡起信物「(.+)」（地上会闪光）$/, (_,it)=>'Find and pick up '+tr(it)+' (glowing on the ground)');
 out=out.replace(/^你得到了信物「(.+)」。(.*)$/, (_,it,rest)=>'You received '+tr(it)+'. '+tr(rest));
 // Multi-part phrases & journal/status messages
 const PHRASES=[
  ['沿着地上的光点走','Follow the glowing path'],['正在操控','Controlling'],['空手','Empty-handed'],['拿着','Holding '],
  ['去菜圃按 E「浇水」救活它','Water any Garden (press E) to revive it'],
  ['去巨碑按 E「扫雾」','Sweep the fog at the Monolith (press E)'],
  ['按 E「带回家」一直带进团团屋，或去巨碑按 E「扫雾」',' — press E to lead them into a Cozy House, or sweep the fog at the Monolith'],
  ['最近的一座','Nearest '],['去找','Find '],['去','Go to '],['先解决眼前的紧急事件（','Resolve the emergency first ('],
  ['），再继续听故事！','), then continue the story!'],
  ['三个信物都找到了！可以点「看结局 · 回忆电影」。','All 3 keepsakes found! Click "Watch Ending · Memory Film".'],
  ['还剩 ','Remaining: '],[' 个过往。',' stories.'],['已完成','Done'],
  ['菜圃干旱告急','Garden Drought'],['寒流突袭','Cold Snap'],['大雾突袭','Sudden Fog'],['落灰引发感染','Ash Sickness'],['雷雨劈坏了','Lightning Struck '],
  ['紧急事件：','Emergency: '],['危机解除：','Crisis Resolved: '],['时间到了：','Time\'s Up: '],
  ['在大雾里走丢了！',' got lost in the fog!'],['在大雾里走丢了。',' got lost in the fog.'],['浓雾笼罩了小岛！','Thick fog blankets the island!'],
  ['找到','Find '],['按 E「带回家」一直带进团团屋，或去巨碑按 E「扫雾」',' and press E to lead them into a Cozy House, or sweep the fog at the Monolith'],
  ['去巨碑按 E「扫雾」','Sweep the fog at the Monolith (press E)'],
  ['一阵寒流吹过，','A cold snap hits — '],['冷得发抖！',' is shivering!'],
  ['拿木料点亮巨碑，或走到','Light the Monolith with Wood, or walk to '],['身边按 E 带回团团屋',' and press E to bring them inside a Cozy House'],
  ['巨碑落灰呛到了','Monolith ash made '],['，它咳嗽生病了！',' cough and fall sick!'],
  ['走到被劈坏的','Walk to the damaged '],['旁，按 E 修好它',' and press E to repair it'],
  ['走到','Walk to '],['身边按 E，带它回团团屋休息',' and press E to escort them inside a Cozy House'],
  ['一道闪电劈坏了','Lightning struck the '],['菜圃干裂了，再不浇水就要枯死！','The Garden is parched and drying out!'],
  ['去菜圃按 E「浇水」救活它','Water any Garden (press E) to revive it'],
  ['已解决！可以继续听小球的故事了。',' resolved! You can continue the story now.'],
  ['没能及时处理，大家有点难过。主线已重新开放。',' timed out — everyone feels a little down. Main quest unlocked.'],
  ['做成了「雾灯」！大雾里看得更远、扫雾更准，小球也不容易迷路了。','Crafted Fog Lantern! Clearer vision in fog, better fog-sweeping, fewer lost balls.'],
  ['扫雾成功！大雾真的散开了！','Fog cleared completely!'],
  ['糟糕！大雾卷回来了，比刚才还要浓！','Oh no! The fog rolled back even thicker!'],
  ['巨碑旁边清了，但雾飘到了岛外围，别处更浓了！','Clear by the Monolith, but thicker fog drifted outward!'],
  ['「雾中迷途」大雾里有人走散过一阵。','[Lost in the Mist] Someone wandered astray in the fog.'],
  ['「余寒未散」寒流吹得大家缩作一团。','[Lingering Chill] A cold snap left everyone shivering.'],
  ['「灰尘的印记」碑脚的灰呛得大家咳嗽了一阵。','[Mark of Ash] Dust from the Monolith lingered in the air.'],
  ['「破损的屋檐」有座建筑破破烂烂地留着雷劈的痕迹。','[Scarred Roof] A lightning-struck building stayed battered.'],
  ['「干裂的菜地」菜圃干裂了一片，收成变少了。','[Parched Soil] The garden dried out for a while.'],
  ['「岛屿守护者」每一次突发危机（共 ','[Island Guardian] You handled every crisis ('],
  [' 次）都被你稳稳接住了。',' in total).'],
  ['巨碑暖过大家，碑脚也落了一层淡淡的灰。','The Monolith kept everyone warm, leaving soft ash at its feet.'],
  ['一段过往也没听完，你就离开了。世界球的背影，慢慢走远。','You left before hearing a single story. The World Orb drifts quietly into the dusk.'],
  ['听完了其中一部分过往，剩下的故事还留在小岛的风里。','You uncovered part of their past; the rest still lingers in the island breeze.'],
  ['这一趟抽中的三段过往，都看完了。它们叠在一起，成了一部暖暖的回忆电影。','You uncovered all three stories — woven into a warm memory film.'],
  ['三段过往都听完了，六个小球一个都没少，心情都很好。回忆电影的最后，大家挤在一起。','All three stories heard, all six balls safe and cheerful — gathered close at the end of the film.'],
  ['跟着世界球安全回到了团团屋里！',' followed you safely into the Cozy House!'],
  ['回到团团屋休息，很快缓过来了！',' rested inside the Cozy House and recovered!'],
  ['到了暖和的地方，安心多了。',' reached warmth and feels much better.'],
  ['浇过水，菜圃重新绿起来了！','Watered! The Garden is green again.'],
  ['收到了鼓励',' felt cheered up!'],['收到了打气',' felt cheered up!'],['心情变好了',' feels happier!'],
  ['搭起了',' built '],['建好了',' built '],['正在搭建',' is building '],['正在修补',' is repairing '],['修好了',' repaired '],
  ['生病了 · 在暖和处养病','Sick · Resting in warmth'],['生病了 · 护送我去暖和的地方','Sick · Escort indoors'],
  ['冷 · 带我进团团屋或巨碑光圈','Cold · Bring to warmth'],['正在休养','Resting'],
  ['在果树下仰着头','looking up at the Fruit Tree'],['在比划一盏灯','tracing a lantern'],['拨着菜圃边的土','poking the garden soil'],
  ['在木工坊门口张望','peering from the Workshop'],['腿上放着一圈草','weaving straw'],['在巨碑脚下轻轻叹气','sighing by the Monolith'],
  ['按 1 笑一笑','Press 1 (Smile)'],['按 5 难过','Press 5 (Sad)'],['按 E 说说话','Press E to talk'],
  ['被劈坏的','damaged '],['被砸坏的','smashed '],['被淹坏的','flooded '],['心情不再掉','mood restored'],
  ['⏸ 暂停','⏸ Pause'],['▶ 继续','▶ Resume'],['🤚 抚摸','🤚 Pet'],['📦 投放','📦 Drop'],['🎨 我的足迹画','🎨 Trail Art'],['📖 说明','📖 Guide'],['📖 玩法与说明','📖 Guide'],
  ['F 第三人称','F 3rd Person'],['F 第一人称','F 1st Person'],['C 背后','C Behind'],['C 正脸','C Front'],['L 解锁','L Unlock'],['L 锁定','L Lock'],
  ['退出全屏','Exit Fullscreen'],['全屏','Fullscreen'],['✕ 取消前往','✕ Cancel Guide'],['取消前往','Cancel Guide'],
  ['操控世界球','Control World Orb'],['松开世界球','Release World Orb'],['⤴ 跳','⤴ Jump'],['⬇ 放下 X','⬇ Drop X'],
  ['投放物件','Drop Objects'],['在落点放下物品','Place at Marker'],['打开时世界照常运行','The world stays live while open'],
  ['✕ 收起','✕ Close'],['✕ 关闭','✕ Close'],['保存为图片','Save Image'],['看我的足迹画','View My Trail Art'],['重新开局','Play Again'],
  ['↺ 重玩 / 教程','↺ Restart / Tutorial'],['看结局 · 回忆电影','Watch Ending · Memory Film'],['结束这一趟','End This Trip'],
  ['收下信物 ›','Keep It ›'],['很久以前……','A Memory'],['点一下继续 ▸','Click to continue ▸'],['点一下，收下这份回忆 ▸','Click to keep this memory ▸'],
  ['知道了','Got it'],['跳过','Skip'],['✓ 完成一步！','✓ Step Complete!'],['新的过往','New Story'],['过往','Story'],['回忆','Memory'],
  ['主线 · 探索三个小球的过往','Main Quest · 3 Ball Stories'],['⚠ 紧急事件进行中','⚠ Emergency Active'],
  ['👉 照你的节奏来','👉 Go at your own pace'],['这一趟，去看看这三个小球的过往','Explore these three stories on this trip'],
  ['本轮已结束','Trip ended'],['点画面或按 WASD 接手世界球','Click the world or press WASD to move'],
  ['正尝试送回公仓，可接手','Returning to Commons (press WASD to take over)'],
  ['团团屋外的草帽','Straw Hat outside the Cozy House'],['果树下的小铃铛','Little Bell under the Fruit Tree'],
  ['矿脊旁的旧灯笼','Old Lantern by the Ore Ridge'],['菜圃边的一颗种子','A Single Seed by the Garden'],
  ['木工坊外的小灯','Small Lamp outside the Workshop'],['巨碑脚下的石头小人','Stone Figure at the Monolith'],
  ['冷得发抖，等你带去取暖','Shivering — lead me to warmth'],['生病了，等你带回团团屋','Sick — lead me to a Cozy House'],
  ['在雾里走丢了','Lost in the fog'],['跟着世界球进团团屋','Following you to the Cozy House'],
  ['跟着世界球回团团屋','Following you to the Cozy House'],['跟着世界球','Following you'],
  ['等你来听它的过往','Waiting to share a story'],['在屋里取暖养病','Resting warmly indoors'],
  ['待在暖和的地方养病','Resting in warmth'],['冷得缩成一团','Huddled from the cold'],['冻僵昏睡中','Frozen asleep'],
  ['在屋里休养','Resting indoors'],['靠着碑脚的余温休养','Warming by the Monolith'],['停下脚步休养','Pausing to rest'],
  ['就近找点吃的','Looking for food nearby'],['吃饱了，谢谢你','Full now, thank you!'],['饿了，在等吃的','Hungry, waiting for food'],
  ['快过去按 E 修好它','Go press E to repair it'],['快去菜圃按 E 浇水','Go to the Garden and press E to water it'],
  ['快点亮巨碑或带它回团团屋','Light the Monolith or bring them to a Cozy House'],
  ['快去带它回家或去巨碑扫雾','Lead them home or sweep fog at the Monolith'],
  ['快带它回团团屋休息','Lead them into a Cozy House to rest'],
  ['巨碑落灰引发感染！','Monolith ash caused sickness! '],['生病了，',' fell sick — '],['走丢了，',' got lost — '],
  ['找到','Found '],['了！它会一直跟着你，直到回到团团屋或公仓旁。','! They will follow you all the way back to a Cozy House.'],
  ['慢慢站起来，跟着你走，一直跟到暖和的地方为止',' stood up and is following you to warmth'],
  ['被你轻轻扶起来，跟着你回暖和的地方苏醒',' is following you back to warmth'],
  ['（团团屋或亮着的巨碑光圈）',' (a Cozy House or lit Monolith)'],
  ['吃下世界球送来的一份食物',' ate the food you brought'],
  ['收到鼓励，接下来 ',' felt cheered up for the next '],[' 秒做事更有劲','s'],
  ['世界球从公仓拿了 ','Took '],['世界球用 ','Used '],[' 份石料换上新滤料：再点亮时落灰会少一些',' Stone to replace the filter (less ash next time)'],
  ['摸了摸','Petted '],['，它开心得跳了起来',' — they hopped with joy!'],
  ['送了一朵花给','Gave a flower to '],['，它很喜欢',' — they loved it!'],
  ['摘了一朵','Picked a '],['把','Placed '],['放到了地上',' on the ground'],
  ['点亮了巨碑','Lit the Monolith!'],['给巨碑加了木料','Added Wood to the Monolith'],
  ['在团团屋做好了一锅热饭','Cooked a warm meal at the Cozy House'],
  ['在木工坊修补了','Repaired at the Workshop: '],['从果树摘了食物','Picked Food from the Fruit Tree'],
  ['从菜圃收了食物','Harvested Food from the Garden'],['从矿脊采了石料','Mined Stone at the Ore Ridge'],
  ['从树边拿了木料','Gathered Wood from the trees'],['从公仓拿了','Took from Commons: '],
  ['放回了公仓','Stored at Commons'],['搬回公仓','Carrying to Commons'],
  ['去拿吃的','Getting food'],['吃饭','Eating'],['休息','Resting'],['取暖','Warming up'],
  ['散步','Strolling'],['闲逛','Wandering'],['发呆','Relaxing'],['看风景','Looking around'],
  ['采集木料','Gathering Wood'],['采集石料','Mining Stone'],['采摘食物','Gathering Food'],
  ['研究','Studying'],['干活','Working'],['打扫','Tidying up'],['搬运','Carrying'],
  ['物件成形中 · ','Forming · '],['已收起路线','Guide cleared'],['路线已取消','Guide cleared'],
  ['触发紧急事件','Emergency triggered'],['已回到小岛','Back on the island'],
  ['大雾里看不清远处','Fog obscures the distance'],['只看得清世界球附近','Only clear near the World Orb'],
  ['投放地图看不清远处，物件落在建筑上会把它砸成废墟','Drop map is foggy — dropping on a building will smash it'],
  ['⛈ 雷雨','⛈ Thunderstorm'],['🌫 大雾','🌫 Thick Fog'],['🌧 下雨','🌧 Rain'],
  ['天晴了','Clear skies'],['晴朗','Clear'],['阴天','Cloudy'],['小雪','Light Snow'],['暴风雪','Blizzard'],
  ['外的',' outside '],['里的',' inside '],['旁的',' by '],['边的',' beside '],['下的',' under '],['脚下的',' at the foot of '],
  ['约 ','~'],[' 步',' steps'],['秒','s'],['份',' '],['个',' '],['座',' '],['朵',' '],['次',' '],['位',' '],
  ['状态','Status'],['库存','Stock'],['完好','Intact'],['受损','Damaged'],['亮着','Lit'],['暗着','Off'],['运转中','Active']
 ];
 // Handle dynamic patterns like '🤚 3 秒' or '约 12 步' before phrase pass
 out=out.replace(/^🤚\s*(\d+)\s*秒$/, '🤚 $1s');
 out=out.replace(/^(\d+)\s*知识可用$/, '$1 Knowledge');
 out=out.replace(/^约\s*(\d+)\s*步$/, '~$1 steps');
 out=out.replace(/^沿着地上的光点走\s*·\s*约\s*(\d+)\s*步$/, 'Follow the glowing path · ~$1 steps');
 out=out.replace(/^过往\s*(\d+)\s*\/\s*(\d+)$/, 'Stories $1 / $2');
 out=out.replace(/^过往\s*(\d+)\s*\/\s*(\d+)\s*·\s*信物\s*(\d+)\s*\/\s*(\d+)$/, 'Stories $1 / $2 · Keepsakes $3 / $4');
 out=out.replace(/^你手里：(.*)$/, (_,r)=>'Holding: '+tr(r));
 out=out.replace(/^线索：(.*)$/, (_,r)=>'Clue: '+tr(r));
 out=out.replace(/^·\s*(.*)$/, (_,r)=>'· '+tr(r));
 for(const [zh,en] of PHRASES)if(out.includes(zh))out=out.split(zh).join(en);
 for(const [zh,en] of EN_NAMES)if(out.includes(zh))out=out.split(zh).join(en);
 // Clean up Chinese punctuation
 out=out.replace(/！/g,'!').replace(/。/g,'.').replace(/，/g,', ').replace(/：/g,': ').replace(/（/g,'(').replace(/）/g,')').replace(/「/g,'"').replace(/」/g,'"').replace(/、/g,', ');
 // Round 28: ZERO-CJK guarantee in English mode — catch any unforeseen dynamic log/label so half-ZH-half-EN NEVER appears!
 if(/[一-鿿]/.test(out)){
  const FALLBACK_TOKENS=[
   ['团团屋','Cozy House'],['巨碑','Monolith'],['木工坊','Workshop'],['菜圃','Garden'],['果树','Fruit Tree'],['矿脊','Ore Ridge'],['公仓','Commons'],
   ['世界球','World Orb'],['小球们','the balls'],['小球','ball'],['居民','resident'],['大家','everyone'],['故事','story'],['过往','story'],['信物','keepsake'],
   ['紧急事件','Emergency'],['大雾','Fog'],['寒流','Cold Snap'],['雷雨','Storm'],['干旱','Drought'],['落灰','Ash'],
   ['浇水','water'],['修好','repair'],['点亮','light'],['带回家','lead home'],['带去取暖','lead to warmth'],['说说话','talk'],['打气','cheer'],['送花','give flower'],['采花','pick flower'],['喂食','feed'],['抚摸','pet'],
   ['暂停','Pause'],['继续','Resume'],['投放','Drop'],['图鉴','Collection'],['足迹画','Trail Art'],['玩法与说明','Guide'],['第一人称','1st Person'],['第三人称','3rd Person'],['正脸','Front'],['背后','Behind'],['锁定','Lock'],['解锁','Unlock'],
   ['正在',''],['已经',''],['已经',''],['快去','Go '],['回到','returned to '],['来到','arrived at '],['离开','left '],['走了','walked '],['休息','resting'],
   ['很开心','feels happy'],['难过','feels sad'],['生病','sick'],['暖和','warm'],['冷','cold'],['饿','hungry'],['饱','full'],['中文','中文'],['小均','Average'],
 ['手里拿着东西 · 先回公仓放下','Hands full · Drop off at Commons'],['手里已经拿着东西了，先回公仓放下吧。','Your hands are full — drop it off at the Commons first.'],
 ['🪵 果树已采空','🪵 Fruit Tree Depleted'],['🪵 矿脊已采空','🪵 Ore Ridge Depleted'],['🪵 菜圃已采空','🪵 Garden Depleted'],
 ['🧹 已拆除空果树','🧹 Empty Tree Cleared'],['🧹 已拆除空矿脊','🧹 Empty Ore Ridge Cleared'],['🧹 已拆除空菜圃','🧹 Empty Garden Cleared'],
 ['走近按 E 拆除后，点右上角「📦 投放」选「● 圆形」放空地，3 秒就会长出新的！','Walk close and press E to clear, then open 📦 Drop → ● Circle on open ground to grow a new one in 3s!'],
 ['走近按 E 拆除后，点右上角「📦 投放」选「▬ 长条」放空地，3 秒就会长出新的！','Walk close and press E to clear, then open 📦 Drop → ▬ Bar on open ground to grow a new one in 3s!'],
 ['点右上角「📦 投放」选「● 圆形」放空地，静置 3 秒就会长出新的！','Open 📦 Drop → ● Circle on open ground and wait 3s to grow a new one!'],
 ['点右上角「📦 投放」选「▬ 长条」放空地，静置 3 秒就会长出新的！','Open 📦 Drop → ▬ Bar on open ground and wait 3s to grow a new one!'],['果树长果中','Regrowing fruit'],['石料再生中','Regrowing stone'],['苔兽歇息中','Critter resting'],['🧹 拆除空矿（按 E）','🧹 Clear Empty Ore (E)'],['🧹 拆除空树（按 E）','🧹 Clear Empty Tree (E)'],['🧹 拆除空圃（按 E）','🧹 Clear Empty Garden (E)'],['⛏ 已采空 · 走近按 E 拆除','⛏ Empty · Press E to clear'],['🪵 已采空 · 走近按 E 拆除','🪵 Empty · Press E to clear'],['🧺 已采空 · 走近按 E 拆除','🧺 Empty · Press E to clear'],
 ['圆物','Circle'],['圆形','Circle'],['长条','Bar'],['方块','Block'],['巨碑物块','Monolith'],['找小均聊一聊','Chat with Average'],
 ['岛上矿脊已采空！请点右上角「📦 投放」放「▬ 长条」开出新矿脊来采石料','All Ore Ridges depleted! Open 📦 Drop and place a ▬ Bar to spawn a new Ore Ridge.'],['聊聊由来（小均）','Ask Origin (Average)'],['找小均聊一聊','Chat with Average'],['🤚 摸摸小均','🤚 Pet Average'],['🦈 戳戳小鲨鱼','🦈 Boop Plush Shark'],['🎶 一起转圈圈','🎶 Spin & Dance'],['🌸 送小花给小均','🌸 Give Flower to Average'],['🍎 分享果子给小均','🍎 Share Fruit with Average'],['拾取画作碎片','Collect Sketch Fragment'],['既能摘果子（食物）也能拾木料的地方。采集 2 次后会采空，拆除空树再用「📦 投放」放圆形就能长出新果树。','Produces both fruit (food) and wood. Depletes after 2 harvests; clear it and drop a Circle in 📦 Drop to grow a new tree.'],['可拾木料/果子','Wood / Fruit'],['已采空（走近按 E 拆除）','Empty (Press E to clear)'],['正在生长','Regrowing'],['下一份长好','Next Ready'],['剩余可采次数','Harvests Left'],['公仓的木料','Wood in Commons'],['靠近果树按 E 可拾取木料或摘果子，存进公仓、点亮巨碑或制作雾灯。','Press E near a Fruit Tree to gather wood or fruit for Commons, Monolith, or Fog Lanterns.'],
 ['投放落点旁飘落了一张「平均值小球」的画作碎片！走近去拾取吧。','A sketch fragment of Average Ball drifted down beside your drop! Walk over to collect it.'],
 ['共鸣仪式完成！一圈暖光平息了危机。','Resonance ritual complete! A warm ring of light calmed the crisis.'],
 ['先去矿脊采石料（矿脊在岛边），再放到巨碑脚下','Mine Stone at the Ore Ridge first, then place it by the Monolith'],
 ['先去矿脊采石料（矿脊在岛边），再交给小雾','Mine Stone at the Ore Ridge first, then bring it to Misty'],
 ['先去草地摘一朵小花（花丛），再送给灯芯','Pick a Flower in the meadow first, then give it to Wick'],
 ['去木工坊制作「雾灯」（2 木料：树旁拾取 + 1 石料：矿脊采集）','Craft Fog Lantern at Workshop (2 Wood from Fruit Trees + 1 Stone from Ore Ridge)'],
   ['的',' '],['了',''],['在','at '],['和',' & '],['与',' & '],['或',' or '],['按','Press '],['点','Click ']
  ];
  for(const [zh,en] of FALLBACK_TOKENS)if(out.includes(zh))out=out.split(zh).join(en);
  // Final safety net: strip any residual stray CJK characters so English mode is 100% pure English
  if(/[一-鿿]/.test(out)){
   out=out.replace(/[一-鿿]+/g,' ').replace(/\s{2,}/g,' ').trim();
   if(!out||/^[\W_]+$/.test(out))out='Living World';
  }
 }
 out=out.replace(/\s{2,}/g,' ').replace(/\s+([.,!?;:)])/g,'$1').replace(/\(\s+/g,'(').trim();
 return out;
}
if(typeof globalThis!=='undefined')globalThis.UCUG_TR=tr;
