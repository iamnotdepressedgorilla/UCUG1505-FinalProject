// Opening fly-in + a tutorial on its own practice island + the mode choice + one-time tips.
// The opening is the live 3D world (camera flies in through mist); only short lines of text sit on top.
// It always plays right before the tutorial. The tutorial runs on a separate practice island: every step resets
// the island and sets out only what that step needs. Each step has a short description (what to understand)
// and a to-do checklist (what to do); the to-dos come one at a time, each with its button shown first and then
// a single arrow at it (arrows only ever point at buttons and functional bubbles, and vanish the moment their
// target is clicked). A step moves on by itself as soon as its to-dos are done. Some steps are scripted: the
// world takes over (with a clear notice) to show the speeds, the weather and a blind drop in the fog.
// Nothing done on the practice island carries over into the real game.
const KEYS = {intro: 'ucug1505-intro-seen-v3', tour: 'ucug1505-tour-done-v4', tips: 'ucug1505-tips-v1'};
const LINES = [
  '雾散开的地方，\n有一张小小的桌面世界。',
  '一群小球住在这里——\n采果、砍木、盖房、过冬。',
  '它们有自己的心情，\n也有自己的主意。',
  '中间那颗大一点的，是世界球——\n它是汇总了所有小球状态的综合体，\n也是你在这个世界里的化身。',
  '轻一点，慢一点，\n看看会发生什么。'
];
const CINEMA_SECONDS = 13;
const TAKEOVER = '世界正在替你操控，你现在动不了';
const LINES_EN = [
  'Where the mist parts,\na tiny tabletop world awakens.',
  'Little balls live here —\nforaging, building, weathering the seasons.',
  'Each has its own mood,\nand its own quiet story.',
  'The larger one in the center is the World Orb —\na reflection of every little ball,\nand your hands inside this world.',
  'Take it slow, tread gently,\nand see what unfolds.'
];
const TAKEOVER_EN = 'The world is steering for a moment — please watch';
const is = (kind) => a => a.type === 'interact' && (Array.isArray(kind) ? kind.includes(a.kind) : a.kind === kind);
const near = (s, p, r) => !!p && !!s && Math.hypot(p.x - s.ball.x, p.z - s.ball.z) < r;
const resident = (s, role) => s?.residents?.find(r => !role || r.practiceRole === role) || null;
const site = (s, kind) => s?.entities?.find(e => e.kind === kind) || null;
const SPEED = i => `[data-id="speed-steps"] button:nth-of-type(${i})`;
// Speed demo: [button, rate sent to the practice world, what the player is told].
const DEMO_SPEEDS = [[1, null, '自动／慢：有人在操作时，「自动」就是慢速——看得清每个小球'], [3, 6, '中：一天过得快一点'],
  [4, 12, '快：小球跑起来，时间明显在飞'], [5, 30, '最快：一眨眼就是几个小时']];
// Each step: title, setup (what the practice island gets), text (the description), items (the to-do list, done in
// order). An item has t (its line), arrow (a selector, or 'prompt' = the action bubble), done(action, state, tour)
// or read (seconds once it is current), scroll (bring it into view). run(ctx) scripts a step; it moves on when
// the script ends and every item is ticked.
const STEPS = [
  {title: '接手世界球', setup: 'start', orbit: Math.PI,
    text: '这颗大一点的球是世界球——它是汇总了所有小球状态的综合体，也是你在这个世界里的化身。\n它现在正面朝着你。镜头可以绕着它转，可以看它的正脸和背面，也可以切换第一人称和第三人称。',
    items: [{t: '接手世界球：按 Enter，或点「操控世界球」', arrow: '[data-id="take"]', done: a => a.type === 'possess'},
      {t: '转一转镜头：拖动画面，或点左下角的两个转镜头按钮', arrow: '[data-id="orbit-left"]', show: ['[data-id="orbit-left"]', '[data-id="orbit-right"]'], done: (a, s, t) => t.cam.left || t.cam.right},
      {t: '看正脸和背面：按 C，或点「C 正脸／C 背后」，两种都看一看', arrow: '[data-id="face"]', done: (a, s, t) => t.wasFront && t.back},
      {t: '切换人称：按 F，或点「F 第一人称／F 第三人称」，两种都试一次', arrow: '[data-id="lens"]', done: (a, s, t) => t.cam.lens >= 2}]},
  {title: '走一走，送一朵小花', setup: 'gift',
    text: 'W A S D 或方向键走路。\n地上的光点和发光的圈会带你去小花那里。摘下它，再送给遇见的小球，它会把花戴在头上。',
    items: [{t: '走几步', done: (a, s, t) => t.walked > 1.2},
      {t: '沿着光点走到小花旁，按 E「采花」', arrow: 'prompt', done: is('pickFlower')},
      {t: '走近「小花」那个小球，按 E 送给它', arrow: 'prompt', done: is('giveFlower')}]},
  {title: '跳一下，摸摸世界球', setup: 'self',
    text: '世界球也会跳。\n摸摸世界球（按 R）：它会轻轻晃一晃，摸得多了头上会冒出小爱心。',
    items: [{t: '跳一下：空格，或点「跳」', arrow: '[data-id="jump"]', done: a => a.type === 'jump'},
      {t: '摸摸世界球：按 R，或点「抚摸」', arrow: '[data-id="pet"]', done: a => a.type === 'pet'}]},
  {title: '做个表情', setup: 'emote', emoteOnly: 'happy',
    text: '这一步只需要按第一个表情（其他表情先锁住）。\n附近的小球会各自回应你；正式游玩时，对小球做表情或按 E 互动，就能触发橙色提示的故事线索。',
    items: [{t: '按 1，或点右下角第一个表情', arrow: '[data-id="emotes"] button:first-child', show: ['[data-id="emote-dock"]'], done: a => a.type === 'emote' && a.kind === 'happy'}]},
  {title: '投放', setup: 'drop', hold: 4800,
    text: '「投放」：选一个形状，在地图上点一下落点，再放下。放下以后静置一会儿，它会长成世界里的东西，放在哪里，哪里就会多出一座建筑或一件物件。',
    items: [{t: '打开「投放」', arrow: '[data-id="open-desk"]', done: (a, s, t) => t.page() === 'desk'},
      {t: '在地图上点一下，选一个落点', done: (a, s, t) => t.aimed || t.dropped},
      {t: '点「在落点放下物品」', arrow: '[data-id="drop"]', scroll: '[data-id="drop"]', done: (a, s, t) => t.dropped},
      {t: '等它长成世界里的东西', done: (a, s, t) => t.grown}]},
  // Round 19 (教程 T3/T7): scripted step by step. The 投放 panel opens by itself and says the building over there
  // cannot be seen in the fog; then the tutorial (not the player) sets the drop point right on that hidden house,
  // drops, the house is smashed, and only then the rule is said. Then 扫雾 is shown — and how it can fail.
  {title: '特定情景：雾气中投放', setup: 'fogdrop', hold: 1500,
    text: '起大雾时，投放地图上只看得见世界球身边的建筑。\n这一步先由教程来演示投放（落点由教程来选），然后由你来「扫雾」。',
    items: [{t: '看：雾里看不见那座团团屋，落点正好压在它上面'}, {t: '按 E「扫雾」：能把雾推开……吗？'}],
    run: async ctx => {
      ctx.lock(true);
      ctx.cam.setFirstPerson?.(false);
      const home = () => ctx.state()?.entities?.find(e => e.kind === 'home');
      const frame = () => { const h = home(); if (h) ctx.cam.focusOn?.({x: h.x, y: .8, z: h.z, from: {x: h.x - 5.5, y: 5.4, z: h.z + 9}}); };
      ctx.command({type: 'practiceWeather', kind: 'fog'});
      ctx.caption('起大雾了');
      frame();
      ctx.say('起大雾了。那边其实有一座团团屋——可是雾太浓，你看不见它。');
      await ctx.wait(3800);
      ctx.cam.focusOn?.(null);
      ctx.openDesk();
      ctx.say('这是「投放」。雾里，投放地图上只看得见世界球身边的建筑：那座团团屋在地图上是看不见的。');
      await ctx.wait(4200);
      const h = home();
      ctx.say('这一次由教程来选落点，你只要看：落点放在了那座看不见的团团屋上面。');
      if (h) await ctx.aim(h.x, h.z, 1800);
      await ctx.wait(1200);
      ctx.say('放下……');
      ctx.dropNow();
      await ctx.wait(500);
      ctx.closeDesk(); frame();
      await ctx.until(() => home()?.damaged?.kind === 'smashed', 10000);
      ctx.say('砰！如果你投放的位置正好有建筑，就会把它砸成废墟。砸坏了要带 2 份木料去重建。所以雾里投放前想一想：下面会不会有房子？');
      await ctx.wait(6500); ctx.tick(0);
      ctx.caption('扫雾');
      // Round 20 (A): the player does the 扫雾 (E), not the tutorial. After 20 s without it, the tutorial shows it.
      ctx.cam.focusOn?.(null); ctx.lock(false); ctx.cam.take?.();
      ctx.command({type: 'practiceSweepOffer', on: true});
      ctx.say('雾太浓的时候，可以「扫雾」。在真正的岛上要走到巨碑旁；练习岛上没有巨碑，就在这里试：按 E「扫雾」。');
      const swept = () => !!ctx.state()?.weather?.sweep;
      await ctx.until(swept, 20000);
      if (!swept()) { ctx.say('没关系，教程替你扫一下——看，雾被推开了……'); ctx.command({type: 'practiceSweep', outcome: 'back', seconds: 5}); }
      else ctx.say('你扫了一下——看，雾被推开了……');
      ctx.command({type: 'practiceSweepOffer', on: false});
      ctx.lock(true);
      await ctx.wait(5600);
      ctx.say('……可是雾又卷了回来，比刚才还浓！「扫雾」不一定真的管用：有时雾真的散了，有时只是躲一会儿，有时只是飘去了别处。');
      await ctx.wait(6500); ctx.tick(1);
      ctx.caption(null); ctx.command({type: 'practiceWeather', kind: 'clear'});
      ctx.cam.focusOn?.(null); ctx.lock(false);
    }},
  {title: '小球饿了，自己会过来吃', setup: 'hungry2',
    text: '你手里有一份果子。把它放在地上，饿了的小球会自己走过来吃，不用你再喂一遍。',
    // Round 20 (C): first a look at the world ball's front — it is holding the fruit — then put it down.
    run: async ctx => {
      ctx.lock(true);
      const b = ctx.state()?.ball;
      if (b) { const h = b.heading || 0; ctx.cam.focusOn?.({x: b.x, y: .55, z: b.z, from: {x: b.x + Math.sin(h) * 2.1, y: 2.1, z: b.z + Math.cos(h) * 2.1}}); }
      ctx.caption('手里有一份果子');
      ctx.say('看世界球的正脸：它手里捧着一份果子。');
      await ctx.wait(3600);
      ctx.caption(null); ctx.cam.focusOn?.(null); ctx.lock(false); ctx.cam.take?.();
      ctx.say('现在把果子放在地上（按 X，或点「放下」）。饿了的小球会自己走过来吃，不用你再喂一遍。');
    },
    items: [{t: '把果子放在地上：按 X，或点「放下」', arrow: '[data-id="put-down"]', done: is(['putDown', 'feedResident'])},
      {t: '看饿了的小球自己走过来吃', done: (a, s) => (resident(s, 'hungry')?.satiety ?? 0) > .45}]},
  {title: '下雨了', setup: 'weather', fold: true,
    text: '世界会变天。下雨时，屋里的小球安心，走到屋外淋雨的小球心情会慢慢变差。',
    items: [{t: '看：一个小球从屋里走到屋外，它头上的心情气泡怎样变化', arrow: 'mood'}],
    run: async ctx => {
      ctx.lock(true);
      ctx.cam.setFirstPerson?.(false);
      ctx.follow(true);
      ctx.command({type: 'practiceWeather', kind: 'rain'});
      ctx.caption('下雨了');
      const who = () => ctx.state()?.residents?.[0];
      // Round 15: a fixed close shot in front of the doorway (outside, just past the porch), a little to the side,
      // so the doorway, the inside and the grass outside are all in view and the小球 stays big in frame.
      const frame = () => {
        const home = ctx.state()?.entities?.find(e => e.kind === 'home'); if (!home) return;
        ctx.cam.focusOn?.({x: home.x, y: .55, z: home.z + 4.4, from: {x: home.x + 1.3, y: 1.9, z: home.z + 9.6}});
      };
      frame();
      ctx.say('下雨了。屋里有一个小球，它现在心情不错（心情 ' + Math.round(100 * (who()?.mood ?? .9)) + '%）。');
      await ctx.wait(4500);
      ctx.command({type: 'practiceWalkOut'});
      ctx.say('它从屋里走出来了——到了屋外，淋着雨，心情一点点往下掉。看它头上的心情气泡。');
      await ctx.until(() => { const r = who(); return !!r && !ctx.indoors?.(r); }, 9000);
      frame();
      const moodNow = () => Math.round(100 * (who()?.mood ?? 0));
      const startMood = moodNow();
      for (let i = 0; i < 6; i++) { await ctx.wait(1000); ctx.sub('心情：' + startMood + '% → ' + moodNow() + '%（在屋外淋雨，一直往下掉）'); }
      ctx.tick(0); ctx.sub('');
      ctx.caption(null); ctx.command({type: 'practiceWeather', kind: 'clear'});
      ctx.follow(false);
      ctx.cam.focusOn?.(null); ctx.lock(false);
    }},
  {title: '用一座建筑', setup: 'build1', last: true,
    text: '岛上有一座团团屋。走进去靠近床按 E「小憩」可以帮大家恢复精力。\n正式游玩时，遇到红色紧急事件（如小球受冷、生病、走丢），也是走近按 E 带它进团团屋，解决紧急事件后就能继续听故事。',
    items: [{t: '走到团团屋的床边，按 E「小憩」（同屋小球精力增加）', arrow: 'prompt', done: is('restBed')}]}
];
const TIPS = {
  flower: {title: '一朵小花', text: '地上开了一朵花。\n走近按 E「采花」，再走近一个小球按 E「送花」——\n它会把花戴在头上。'},
  monolith: {title: '供能巨碑', text: '它地上那一圈光，就是取暖范围：\n冬天小球站进光圈，会暖和、回体力。\n代价是会落灰，光圈里的作物长得慢。\n目标：让大家一起撑过「深冬」。'},
  weather: {title: '变天了', text: '淋雨的小球心情会慢慢变差。\n雷雨可能劈坏东西、淹了菜圃。\n坏了的房子不修，附近小球的心情和精力会一直往下掉——走过去按 E 一起修。'},
  commons: {title: '公仓', text: '岛中央的公仓存着大家的东西。\n走近按 E 可以送进去，也可以取出来用。'},
  tech: {title: '科技', text: '知识用来研究科技。有的科技要先完成前置研究；\n每项下面的「后置研究」可以展开，看它会解锁什么。'},
  goto: {title: '前往', text: '每种建筑和物件旁边有一个「前往」。\n点它，地上才会出现光点路线，带你去最近的那一座；到了就收起。'},
  trail: {title: '我的足迹画', text: '只有你亲自操控时走过的路才会留下脚印，\n最后画成一幅画，每一局都不一样。'},
  speed: {title: '速度', text: '慢 / 中 / 快 / 最快：锁定这一档，世界球一直由你操控。\n只有「自动」会在空闲后加速，并在松手后交还世界球。'},
  fog: {title: '起雾了', text: '雾里只看得清世界球身边一小圈，\n投放地图也只显示你身边的建筑。\n这时哪里都能投放——但落在建筑上，\n会把它砸成废墟，要带 2 份木料去重建。\n可以去巨碑旁试试「扫雾」——不一定管用。'}
};
// Round 32: Full English localization for the tutorial steps & contextual tips (matching current gameplay & controls)
const STEPS_EN = [
  {title: 'Control the World Orb & Camera',
    text: 'This larger sphere is the World Orb — it mirrors every little ball and serves as your avatar.\nIt is facing you now. Drag or click the orbit buttons to rotate the camera, switch Front/Back view, or toggle 1st/3rd person.',
    items: ['Take control: press Enter, or click "Control World Orb"',
      'Rotate camera: drag the view, or click the orbit buttons at bottom-left',
      'Check Front & Back views: press C (or click the view button) to try both',
      'Switch perspective: press F (or click 1st / 3rd Person) to try both']},
  {title: 'Walk Around & Gift a Flower',
    text: 'Move with W A S D or Arrow keys.\nGolden light dots on the ground guide you to the flower (in the real island, clicking a quest or alert bubble also lights a path). Pick it and gift it to a little ball.',
    items: ['Walk a few steps',
      'Follow the glowing dots to the flower and press E to Pick Flower',
      'Walk up to the little ball and press E to Gift Flower']},
  {title: 'Jump & Pet the World Orb',
    text: 'The World Orb can hop and loves gentle pets.\nPress R to pet it — keep petting and little hearts will float up.',
    items: ['Jump: press Space, or click "Jump"',
      'Pet the World Orb: press R, or click "Pet"']},
  {title: 'Make an Expression',
    text: 'Try the first expression here (the others are locked for this step).\nNearby balls react in their own ways. In the real island, emotes and pressing E also unlock orange story beats.',
    items: ['Press 1, or click the first expression at bottom-right']},
  {title: 'Drop Objects',
    text: 'Open "Drop", pick a shape, click the map to mark a landing spot, and place it down.\nAfter a moment it grows into a tree, garden, or building right where it landed.',
    items: ['Open "Drop"',
      'Click the map to choose a landing spot',
      'Click "Place at Marker"',
      'Wait for it to grow into the world']},
  {title: 'Special Case: Dropping in Thick Fog',
    text: 'In thick fog, the Drop map only reveals buildings right next to the World Orb.\nWatch the tutorial demonstrate a blind drop first, then try pressing E to "Sweep Fog".',
    items: ['Watch: the hidden Cozy House is invisible in fog and gets smashed',
      'Press E to "Sweep Fog" — does the fog really clear?']},
  {title: 'Put Down Food for Hungry Balls',
    text: 'You are holding a piece of fruit. Place it on the ground (X) and hungry balls will walk over and eat on their own.',
    items: ['Place the fruit on the ground: press X, or click "Put Down"',
      'Watch the hungry little ball walk over to eat']},
  {title: 'Weather & Mood',
    text: 'Weather shifts across the island. Staying indoors keeps balls cozy, while getting caught in the rain lowers their mood.',
    items: ['Watch: as the little ball steps outside into the rain, its mood bubble drops']},
  {title: 'Use a Shelter & Handle Emergencies',
    text: 'Step inside the Cozy House and press E by a bed to rest and restore energy.\nIn the real island, when a red alert strikes (cold, sick, or lost balls), walk up and press E to escort them into a Cozy House before continuing the orange story quests.',
    items: ['Walk to a bed inside the Cozy House and press E to "Rest"']}
];
const TIPS_EN = {
  flower: {title: 'A Wildflower', text: 'A flower bloomed nearby.\nPress E to pick it, then walk up to a little ball and press E to gift it — they will wear it on their head.'},
  monolith: {title: 'Energy Monolith', text: 'The glowing ring around it keeps balls warm and restores energy in winter, though ash settles nearby.'},
  weather: {title: 'Weather Shift', text: 'Rain lowers mood outdoors, and storms can damage buildings. Walk up and press E to repair broken structures.'},
  commons: {title: 'Commons Store', text: 'The central Commons holds shared supplies. Walk near and press E to store or pick up items.'},
  tech: {title: 'Research', text: 'Use knowledge to unlock upgrades and helpful island tools.'},
  goto: {title: 'Wayfinder', text: 'Click a story or alert bubble to light up golden dots on the ground leading you right there.'},
  trail: {title: 'My Trail Art', text: 'Every path you walk while steering the World Orb leaves footprints that turn into a one-of-a-kind drawing.'},
  speed: {title: 'Pace', text: 'Auto slows down whenever you take control so you never miss a detail.'},
  fog: {title: 'Thick Fog', text: 'Visibility shrinks in fog. Watch out when dropping objects, and try sweeping fog near the Monolith.'}
};
// Round 18: 探索 starts with 「这一次你要看谁的故事？」 — pick 3 of the 6. Ids and titles mirror PASTS in colony.mjs
// (a test keeps them in step). Round 19: no more 「看过了」 marks — different people may play on the same browser.
export const STORY_PICK = [
  {id: 'naituan', who: '奶团', title: '果树下的铃铛', icon: '🔔'},
  {id: 'xiaowu', who: '小雾', title: '矿脊的旧灯笼', icon: '🏮'},
  {id: 'taotao', who: '桃桃', title: '埋在雪下的种子', icon: '🌱'},
  {id: 'doudou', who: '豆豆', title: '木工坊里的雾', icon: '💡'},
  {id: 'dengxin', who: '灯芯', title: '团团屋外的草帽', icon: '👒'},
  {id: 'baizhi', who: '白芷', title: '巨碑脚下的石头小人', icon: '🗿'}
];
// Round 19: nothing is remembered between runs; 「随机选 3 个」 draws three.
export function randomPick(rnd = Math.random) {
  const ids = STORY_PICK.map(x => x.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, 3);
}
const MODE_INTRO = {
  survival: {title: '生存模式 · 熬过这个冬天', lines: [
    '怎么走：点「操控世界球」，然后按 WASD，或点画面。',
    '怎么帮忙：走近小球或建筑，按 E 做旁边气泡里的事；靠近建筑时，建筑上方会出现「🔍 详情」，点开能看它的状态。',
    '生病或走丢的小球：走到它身边按 E，它会跟着你走，带它去暖和的地方或回家。',
    '冬天会越来越冷。左上角的「主线」会告诉你现在最急的事和接下来会发生什么。'], go: '开始过冬'},
  explore: {title: '探索模式 · 慢慢逛', lines: [
    '怎么走：点「操控世界球」，然后按 WASD，或点画面。',
    '怎么帮忙：走近小球，按 E 或对它做表情（数字键 1–6）；橙色的气泡和按钮是故事。',
    '这一趟是你选的三个小球的过往。每段故事会先放一小段动画，再讲给你听。'], go: '开始探索'},
  journey: {title: '开始探索 · 故事为主线', lines: [
    '没有时间限制：按自己的节奏听完 3 个小球的故事（<b style="color:#d97706">橙色提示</b>）。',
    '隔一会儿会出现 1 个<b style="color:#dc2626">红色紧急事件</b>（限时）：先解决它，才能继续推故事。',
    '<b>WASD 移动</b>，走近按 <b>E 互动</b>，或带寒冷 / 生病 / 迷路的小球进团团屋休息。'], go: '出发', rich: true},
  journey_en: {title: 'Living World', lines: [
    'Uncover three stories at your own pace — follow the <b style="color:#d97706">orange markers</b>.',
    'When a timed <b style="color:#dc2626">red alert</b> strikes, resolve the crisis to unlock the story again.',
    'Use <b>WASD to move</b> and <b>E to interact</b>, or escort cold, sick, or lost balls into a Cozy House.'], go: 'Start', rich: true}
};
const CSS = `
.w-cine{position:fixed;inset:0;z-index:80;pointer-events:none;overflow:hidden;color:#fffdf2;font-family:"STIX Two Text","Songti SC","Noto Serif CJK SC","SimSun",serif}
.w-cine .w-bars::before,.w-cine .w-bars::after{content:'';position:absolute;left:0;right:0;height:9vh;background:#0f1a16;transition:transform 1.4s ease}
.w-cine .w-bars::before{top:0}.w-cine .w-bars::after{bottom:0}
.w-cine.w-out .w-bars::before{transform:translateY(-100%)}.w-cine.w-out .w-bars::after{transform:translateY(100%)}
.w-mist{position:absolute;inset:-20%;background:radial-gradient(60% 50% at 30% 50%,#eef0e8f2,#eef0e800 70%),radial-gradient(55% 45% at 72% 46%,#e9ece4ee,#e9ece400 70%);animation:w-part 9s cubic-bezier(.45,0,.2,1) forwards}
.w-mist.w-m2{background:radial-gradient(50% 40% at 50% 60%,#f4f3eef0,#f4f3ee00 72%);animation:w-part2 7.5s cubic-bezier(.45,0,.2,1) forwards}
.w-cine::after{content:'';position:absolute;left:0;right:0;bottom:0;height:46vh;background:linear-gradient(#0f1a1600,#0f1a1659);pointer-events:none;z-index:-1}
.w-cinema>:not(#explore),.w-cinema #explore>:not(canvas){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
.w-cinema .c-hud,.w-cinema .c-orb-controls,.w-cinema .c-emote-dock,.w-cinema [data-id="emote-tip"],.w-cinema .c-status,.w-cinema .c-prompt{opacity:0!important;pointer-events:none!important;transition:opacity .8s}
.w-line{position:absolute;left:50%;bottom:17vh;transform:translateX(-50%);width:min(36em,86vw);text-align:center;font-size:clamp(1.15rem,2.3vw,1.7rem);line-height:1.75;letter-spacing:.08em;white-space:pre-line;text-shadow:0 1px 14px #0b1a14cc,0 0 2px #0b1a1499;opacity:0;transition:opacity 1.1s ease}
.w-line.on{opacity:1}
.w-name{position:absolute;left:2.2em;top:calc(9vh + 1.2em);font-size:.95em;letter-spacing:.5em;opacity:.85;text-shadow:0 1px 8px #0b1a14aa}
.w-skip{position:absolute;right:1.6em;bottom:calc(9vh + 1.2em);pointer-events:auto;font:inherit;font-size:.9em;letter-spacing:.1em;border:1px solid #fffdf277;border-radius:999px;padding:.4em 1.1em;background:#0f1a1655;color:#fffdf2;cursor:pointer}
.w-skip:hover{background:#0f1a1688}
@keyframes w-part{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.5) translateX(4%)}}
@keyframes w-part2{0%{opacity:1}100%{opacity:0;transform:translateY(-12%) scale(1.4)}}
.w-bare .c-hud-top>*,.w-bare .c-toolbar>*,.w-bare .c-emote-dock,.w-bare .c-actcluster>*,.w-bare .c-orb-tools>*,.w-bare [data-id="view-help"],.w-bare [data-id="prompt"],.w-bare [data-id="pace-notice"],.w-bare [data-id="discovery-pop"]{opacity:0!important;pointer-events:none!important;transition:opacity .5s}
.w-bare .c-orb-tools{background:transparent!important}
.w-bare .c-actcluster:not(:has(.w-shown)),.w-bare [data-id="emote-tip"]{visibility:hidden}
/* Round 14: a revealed element must win over every hide rule above (same or higher specificity, later in the sheet). */
.w-bare .w-shown,.w-bare .c-hud-top>.w-shown,.w-bare .c-toolbar>.w-shown,.w-bare .c-emote-dock.w-shown,.w-bare .c-actcluster>.w-shown,.w-bare .c-orb-tools>.w-shown,
.w-bare [data-id="view-help"].w-shown,.w-bare [data-id="prompt"].w-shown,.w-bare [data-id="pace-notice"].w-shown,.w-bare [data-id="discovery-pop"].w-shown,
.w-bare .c-camcluster>.w-shown,.w-bare .c-speed>.w-shown,.w-bare .c-speed.w-shown>*{opacity:1!important;pointer-events:auto!important;visibility:visible!important}
.w-new{animation:w-new .9s cubic-bezier(.2,.9,.3,1.3)}
.w-big{transform:scale(1.4);transform-origin:top right;transition:transform .5s cubic-bezier(.2,.9,.3,1.3);box-shadow:0 0 0 3px #e0a73a,0 8px 24px #0f262055!important;position:relative;z-index:9}
.w-card,.w-tip{position:fixed;z-index:70;left:1.2em;top:40%;width:min(330px,80vw);padding:.95em 1.15em .85em;border-radius:14px;background:#fffdf4f4;color:#2f3a32;box-shadow:0 10px 30px #1e3e3530,0 0 0 1px #2f3a3218;animation:w-rise .45s ease both;font-family:inherit}
.w-card small,.w-tip small{display:block;color:#2f5d4a;font-weight:600;letter-spacing:.06em;font-size:.8em}
.w-card h3,.w-tip h3{margin:.15em 0 .35em;font-size:1.12em}
.w-card p,.w-tip p{margin:0 0 .8em;font-size:.98em;line-height:1.65;color:#3f4a40;white-space:pre-line}
.w-row{display:flex;gap:.5em;align-items:center}.w-row span{flex:1}
.w-card button,.w-tip button{font:inherit;font-size:.92em;border:0;border-radius:999px;padding:.45em 1.1em;cursor:pointer;background:#2f3a3214;color:#2f3a32}
.w-card button.w-go,.w-tip button.w-go{background:#2f5d4a;color:#fffdf2}
.w-done{color:#2f7a4a;font-weight:650;font-size:.92em}
.w-prog{height:3px;border-radius:2px;background:#2f3a3214;margin:-.2em 0 .75em;overflow:hidden}.w-prog i{display:block;height:100%;background:#2f5d4a;transition:width .4s}
.w-card.w-ok{animation:w-ok .5s ease}
.w-tip{top:auto;bottom:9.5em;width:min(310px,78vw);background:#fffaf0f4;border-left:4px solid #d9b25c}
.w-arrow{position:fixed;z-index:72;width:34px;height:40px;margin-left:-17px;pointer-events:none;filter:drop-shadow(0 2px 4px #0f262066);animation:w-bounce 1s ease-in-out infinite;transition:left .25s,top .25s}
.w-arrow svg{width:100%;height:100%}
.w-arrow.w-up{transform:rotate(180deg)}
.w-goal{position:fixed;z-index:60;left:50%;top:4.1em;transform:translateX(-50%);display:flex;gap:.6em;align-items:center;padding:.45em 1em;border-radius:999px;background:#fffdf4ee;color:#2f3a32;box-shadow:0 6px 18px #1e3e3530;font-size:.95em;max-width:80vw;animation:w-rise .5s ease both}
.w-goal b{color:#2f5d4a}.w-goal.w-goal-ok{background:#e6f2e2f2}.w-goal button{font:inherit;border:0;background:none;color:#7a8578;cursor:pointer;padding:0 .2em}
.w-help{position:relative}
.w-menu{position:fixed;top:3.4em;right:1em;width:max-content;z-index:75;display:grid;gap:.3em;padding:.5em;border-radius:10px;background:#fffdf4;box-shadow:0 8px 22px #1e3e3530;white-space:nowrap}
.w-menu button{font:inherit;border:0;background:#2f3a320d;border-radius:8px;padding:.45em .9em;cursor:pointer;text-align:left}
@keyframes w-rise{from{opacity:0;transform:translateY(10px)}}
@keyframes w-new{0%{opacity:0;transform:scale(.6)}60%{transform:scale(1.15)}100%{transform:none}}
@keyframes w-bounce{50%{translate:0 -9px}}
@keyframes w-ok{40%{box-shadow:0 0 0 3px #4f9a62,0 10px 30px #1e3e3530}}
/* round 12: checklist, greyed 下一步, mode select, hand-off mist */
.w-checks{list-style:none;margin:-.2em 0 .75em;padding:0;display:grid;gap:.28em}
.w-checks li{display:grid;grid-template-columns:1.35em 1fr;gap:.4em;align-items:start;font-size:.94em;line-height:1.45;color:#4a554c}
.w-checks li i{display:inline-grid;place-items:center;width:1.2em;height:1.2em;margin-top:.12em;border-radius:4px;border:2px solid #9aa79c;font-style:normal;font-size:.8em;color:#fff;transition:background .25s,border-color .25s}
.w-checks li.w-tick{color:#2f5d4a}.w-checks li.w-tick i{background:#3f8a5a;border-color:#3f8a5a}
.w-card button.w-go:disabled{background:#2f3a3226;color:#2f3a3277;cursor:not-allowed}
.w-card button.w-skip-tour{background:none;color:#6b766c;padding-left:.2em;text-decoration:underline;text-underline-offset:3px}
.w-modes{position:fixed;inset:0;z-index:85;display:grid;place-items:center;background:#0f1a1666;animation:w-rise .45s ease both}
.w-modes>div{width:min(720px,92vw);padding:1.3em 1.4em 1.2em;border-radius:16px;background:#fffdf4;color:#2f3a32;box-shadow:0 18px 50px #0f262055}
.w-modes h2{margin:0 0 .2em;font-size:1.4em}.w-modes>div>p{margin:0 0 1em;color:#5a665c}
.w-mode-row{display:grid;grid-template-columns:1fr 1fr;gap:.9em}
.w-mode{display:grid;gap:.45em;align-content:start;text-align:left;font:inherit;border:2px solid #2f3a3218;border-radius:14px;padding:1em 1.05em;background:#fbf7ea;color:inherit;cursor:pointer;transition:border-color .2s,transform .2s}
.w-mode:hover,.w-mode:focus-visible{border-color:#2f5d4a;transform:translateY(-2px)}
.w-mode b{font-size:1.18em;color:#2f5d4a}.w-mode small{color:#7b6a3a;font-weight:600}.w-mode span{line-height:1.6;color:#4a554c;font-size:.95em}
.w-mode em{font-style:normal;justify-self:start;margin-top:.3em;padding:.35em 1em;border-radius:999px;background:#2f5d4a;color:#fffdf2}
.w-story-row{display:grid;grid-template-columns:repeat(3,1fr);gap:.55em;margin:.65em 0}.w-story-pick .w-story{position:relative;display:grid;justify-items:center;gap:.16em;padding:.68em .45em;border-radius:14px;border:2px solid #1e4235;background:#265040!important;color:#fffdf4!important;font:inherit;cursor:pointer;transition:background .15s,border-color .15s,transform .15s}.w-story-pick .w-story b{color:#fffdf4!important;font-size:1.05em}.w-story-pick .w-story span{font-size:1.6em}.w-story-pick .w-story small{font-size:.8em;color:#e7dfbf!important}.w-story-pick .w-story.on{border-color:#d9822b!important;background:#fff4df!important;color:#1b382d!important;box-shadow:0 0 0 2px #f2b46a66;transform:translateY(-1px)}.w-story-pick .w-story.on b{color:#1b382d!important}.w-story-pick .w-story.on small{color:#6f4f1d!important}.w-story-pick .w-row{gap:.5em}.w-story-pick .w-ghost{margin-left:auto;background:#fffdf4!important;color:#3a463d!important;border:1px solid #2f3a3233!important}
.w-diff{display:flex;gap:.4em;flex-wrap:wrap}.w-diff i{font-style:normal;display:grid;padding:.3em .8em;border-radius:10px;border:2px solid #2f3a3222;background:#fffdf4;color:#4a554c;font-weight:700}.w-diff i small{font-weight:400;font-size:.78em;color:#7b6a3a}.w-diff i.on{border-color:#2f5d4a;background:#e5efe5;color:#2f5d4a}
.w-handoff{position:fixed;inset:0;z-index:84;pointer-events:none;background:radial-gradient(70% 60% at 50% 50%,#f2f3ecf6,#e8ebe2fa);opacity:0;transition:opacity .8s ease}
.w-handoff.on{opacity:1}
@media (max-width:640px){.w-mode-row{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.w-mist,.w-card,.w-tip,.w-arrow,.w-new,.w-modes{animation:none!important}}
/* round 13: description vs to-do, one arrow, auto-advance, takeover notice, weather caption, mood panel */
.w-bare .c-camcluster{background:transparent!important}
.w-bare .c-camcluster>*,.w-bare .c-speed>*{opacity:0!important;pointer-events:none!important;transition:opacity .5s}
.w-bare .c-camcluster>.w-shown{opacity:1!important;pointer-events:auto!important}
.w-bare .c-speed.w-shown>*{opacity:1!important;pointer-events:auto!important}
/* Round 15: the clusters draw their light background on the container, which the tutorial made transparent, so the
   revealed camera / action buttons looked see-through. Give the container its background back once a button shows. */
.w-bare .c-camcluster:has(>.w-shown),.w-bare .c-actcluster:has(>.w-shown){background:#fffcf3!important;box-shadow:0 2px 8px #0f262033!important}
.w-bare .c-orb-tools:has(>.w-shown:not([hidden])){background:#253f35!important}
/* Round 15: hidden status text still took up room, leaving a long empty dark pill behind 「操控世界球」. */
.w-bare .c-orb-tools>*:not(.w-shown){display:none!important}
.w-bare .c-camcluster>*:not(.w-shown),.w-bare .c-actcluster>*:not(.w-shown){display:none!important}
.w-card{width:min(350px,82vw);left:auto;right:1.2em;top:4.6em;max-height:calc(100vh - 13em);overflow:auto}
body:has(.c-drawer-open) .w-card{right:auto;left:1.2em;top:30%}
/* Round 15: the tutorial card has its own collapse / expand button (top right of the card). */
.w-card-fold{position:absolute;right:.55em;top:.5em;z-index:2;width:1.9em;height:1.9em;border-radius:50%;border:1px solid #c9b98f;background:#fffdf2;color:#3d4a40;font-size:.85em;line-height:1;cursor:pointer;box-shadow:0 1px 4px #0f262022}
.w-card>small{padding-right:2.4em}
.w-card.w-card-folded{max-height:none;overflow:visible;padding-bottom:.6em}
.w-card.w-card-folded>:not(.w-card-fold):not(small):not(h3){display:none}
.w-card.w-card-folded>small{display:block;margin:0}
.w-card .w-desc{position:relative;margin:.2em 0 .8em;padding:.55em .75em .55em .75em;border-radius:10px;background:#eef1ea;color:#56625a;
  font-family:"STIX Two Text","Songti SC","Noto Serif CJK SC","SimSun",serif;font-size:.88em;line-height:1.7;white-space:pre-line;letter-spacing:.02em}

.w-card .w-desc b.w-k{display:block;font-family:inherit;font-size:.82em;color:#7b877e;letter-spacing:.12em;margin-bottom:.1em}
.w-card .w-desc>summary{cursor:pointer;list-style:none;display:flex;align-items:baseline;gap:.5em}
.w-card .w-desc>summary::-webkit-details-marker{display:none}
.w-card .w-desc>summary::after{content:'展开';margin-left:auto;font-size:.78em;color:#7b877e;white-space:nowrap}
.w-card .w-desc[open]>summary::after{content:'收起'}
.w-card .w-desc .w-desc-peek{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.8}
.w-card .w-desc[open] .w-desc-peek{display:none}
.w-card .w-desc .w-desc-body{white-space:pre-line;margin-top:.2em}
.w-todo-h{display:flex;align-items:center;gap:.4em;margin:0 0 .35em;font-family:"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif;font-size:.8em;font-weight:800;letter-spacing:.14em;color:#a3651a}

.w-checks{list-style:none;margin:0 0 .75em;padding:0;display:grid;gap:.3em;font-family:"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif}
.w-checks li{display:grid;grid-template-columns:1.45em 1fr;gap:.45em;align-items:start;font-size:1em;font-weight:650;line-height:1.45;color:#9aa49b;padding:.28em .45em;border-radius:8px;transition:background .3s,color .3s}
.w-checks li i{display:inline-grid;place-items:center;width:1.25em;height:1.25em;margin-top:.1em;border-radius:5px;border:2px solid #c9cfc6;font-style:normal;font-size:.8em;color:#fff;transition:background .25s,border-color .25s}
.w-checks li.w-now{background:#fff1d6;color:#2b2416;box-shadow:inset 3px 0 0 #e0a73a}.w-checks li.w-now i{border-color:#e0a73a}
.w-checks li.w-tick{color:#3f7a55;font-weight:600}.w-checks li.w-tick i{background:#3f8a5a;border-color:#3f8a5a}
.w-checks li.w-tick span{text-decoration:line-through;text-decoration-color:#3f8a5a66}
.w-card .w-sub{margin:-.3em 0 .7em;padding:.45em .7em;border-radius:8px;background:#2f5d4a;color:#fffdf2;font-size:.92em;font-weight:650;animation:w-rise .3s ease both}
.w-card .w-doneflag{color:#2f7a4a;font-weight:800;letter-spacing:.06em}
.w-card button.w-skip-tour{background:none;color:#6b766c;padding-left:.2em;text-decoration:underline;text-underline-offset:3px}
.w-gone{display:none!important}
.w-card button.w-skip-step{margin-left:.6em}
.w-arrow{opacity:0;transition:left .45s cubic-bezier(.22,1,.36,1),top .45s cubic-bezier(.22,1,.36,1),opacity .35s ease}
.w-arrow.on{opacity:1}
.w-big{transform:scale(1.35);transform-origin:top right;transition:transform .9s cubic-bezier(.22,1,.36,1),box-shadow .9s ease;box-shadow:0 0 0 3px #e0a73a,0 8px 24px #0f262055!important;position:relative;z-index:9}
.w-unbig{transition:transform .9s cubic-bezier(.22,1,.36,1),box-shadow .9s ease}
.w-takeover{position:fixed;z-index:74;left:50%;top:4.2em;transform:translateX(-50%);display:flex;align-items:center;gap:.6em;padding:.6em 1.3em;border-radius:999px;
  background:#1f2e27e8;color:#fffdf2;font-size:1.02em;font-weight:700;letter-spacing:.06em;box-shadow:0 8px 24px #0f262055;animation:w-rise .4s ease both;pointer-events:none}
.w-takeover::before{content:'';width:.65em;height:.65em;border-radius:50%;background:#f1b740;box-shadow:0 0 0 0 #f1b74088;animation:w-pulse 1.4s ease-out infinite}
.w-takeover.w-soft{background:#3d4f45dd;font-weight:600}.w-takeover.w-soft::before{background:#9fc6ad}
.w-takeover.w-shake{animation:w-shake .35s ease}
.w-caption{position:fixed;z-index:73;left:50%;top:20vh;transform:translateX(-50%);padding:.25em .9em;color:#fffdf2;pointer-events:none;
  font-family:"STIX Two Text","Songti SC","Noto Serif CJK SC","SimSun",serif;font-size:clamp(1.4rem,3vw,2.4rem);letter-spacing:.16em;line-height:1.45;text-align:center;width:max-content;max-width:min(50vw,680px);
  text-shadow:0 2px 18px #0b1a14d0,0 0 3px #0b1a14aa;opacity:0;transition:opacity .6s ease,transform .6s ease}
.w-caption.on{opacity:1;transform:translate(-50%,-4px)}
.w-moods{position:fixed;z-index:72;left:1.2em;top:42%;width:min(250px,60vw);padding:.7em .9em;border-radius:12px;background:#fffdf4ee;color:#2f3a32;box-shadow:0 8px 24px #1e3e3530;font-size:.9em;animation:w-rise .4s ease both}
.w-moods b{display:block;font-size:.82em;letter-spacing:.1em;color:#5a665c;margin-bottom:.35em}
.w-moods div{display:grid;grid-template-columns:1fr auto;gap:.2em .6em;align-items:center;padding:.2em 0}
.w-moods i{grid-column:1/3;height:5px;border-radius:3px;background:#2f3a3214;overflow:hidden}.w-moods i u{display:block;height:100%;transition:width .4s,background .4s}
.w-moods em{font-style:normal;font-weight:800;font-variant-numeric:tabular-nums}.w-moods .dn{color:#b0553a}.w-moods .up{color:#3f8a5a}
.w-fade{position:fixed;inset:0;z-index:84;pointer-events:none;background:radial-gradient(70% 60% at 50% 50%,#f4f3ee,#e6e9df);opacity:0;transition:opacity .45s ease}
.w-fade.on{opacity:1}
.w-fade span{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);font-size:1.3em;letter-spacing:.2em;color:#2f5d4a}
.w-intro-mode ul{margin:.2em 0 1em;padding-left:1.2em;line-height:1.75;color:#3f4a40}
.w-intro-mode button{font:inherit;border:0;border-radius:999px;padding:.55em 1.4em;cursor:pointer;background:#2f5d4a;color:#fffdf2;font-weight:700}
@keyframes w-pulse{70%{box-shadow:0 0 0 .6em #f1b74000}100%{box-shadow:0 0 0 0 #f1b74000}}
@keyframes w-shake{25%{translate:-6px 0}75%{translate:6px 0}}
@media (prefers-reduced-motion:reduce){.w-takeover,.w-caption,.w-moods,.w-big{animation:none!important;transition:none!important}}
`;
const ARROW = '<svg viewBox="0 0 34 40" aria-hidden="true"><path d="M17 38 L3 20 H11 V3 H23 V20 H31 Z" fill="#f1b740" stroke="#fffdf2" stroke-width="2.4" stroke-linejoin="round"/></svg>';
const html = t => String(t).replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'}[c]));
const BLOCKED = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'KeyE', 'KeyQ', 'KeyT',
  'KeyX', 'KeyR', 'KeyG', 'KeyF', 'KeyC', 'KeyL', 'KeyP', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6']);
class Stopped extends Error {}

export function createWelcome({root = document.body, state, command, playSound = () => {}, explorer = null, setPace = () => {},
  practice = null, modes = null, camera = null, tutorialOnly = false}) {
  const store = {
    get: k => { if (tutorialOnly) return null; try { return localStorage.getItem(KEYS[k]); } catch { return null; } },
    set: (k, v = '1') => { if (tutorialOnly) return; try { localStorage.setItem(KEYS[k], v); } catch {} }
  };
  const tipsSeen = (() => { try { return new Set(JSON.parse(store.get('tips') || '[]')); } catch { return new Set(); } })();
  const params = new URLSearchParams(location.search);
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const consoleRoot = root.querySelector('.colony-console') || root;
  let followRain = false;
  let intro = null, card = null, step = -1, timer = 0, picker = null, handing = false, modeCard = null;
  let tour = null, ticks = [], arrow = null, token = 0, current = -1, since = 0, finishing = false; let descOpen = false;
  let banner = null, caption = null, moodPanel = null, sub = null, desc = '';
  const shown = new Set();
  const freshTour = () => ({walked: 0, from: null, back: false, wasFront: false, cam: {lens: 0, left: false, right: false, lock: false},
    paused: false, dropped: false, grown: false, opened: new Set(), locked: false, gone: 0, page: () => camera?.page?.() ?? null});

  // ── Opening: the camera flies in over the live world; short lines fade in over the scene (bilingual ZH/EN). ──
  function playIntro(then) {
    closeIntro(true);
    setPace(true);
    const en = getLang() === 'en';
    const lines = en ? LINES_EN : LINES;
    consoleRoot.classList.add('w-cinema');
    intro = document.createElement('div'); intro.className = 'w-cine'; intro.setAttribute('role', 'dialog'); intro.setAttribute('aria-label', en ? 'Opening' : '开场');
    intro.innerHTML = `<div class="w-mist"></div><div class="w-mist w-m2"></div><div class="w-bars"></div><span class="w-name">${en ? 'L I V I N G &nbsp; W O R L D' : '小 球 世 界'}</span>
      <p class="w-line"></p><button type="button" class="w-skip">${en ? 'Skip ›' : '跳过 ›'}</button>`;
    root.append(intro);
    const line = intro.querySelector('.w-line'), timers = [];
    const per = (CINEMA_SECONDS * 1000 - 600) / lines.length;
    lines.forEach((text, i) => {
      timers.push(setTimeout(() => { line.classList.remove('on'); timers.push(setTimeout(() => { line.textContent = text; line.classList.add('on'); }, i ? 650 : 0)); }, 300 + i * per));
    });
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      timers.forEach(clearTimeout); store.set('intro');
      explorer?.stopCinema?.(); closeIntro(); then?.();
    };
    intro._stop = () => timers.forEach(clearTimeout);
    intro.querySelector('.w-skip').addEventListener('click', finish);
    intro._keys = e => {
      if (!['Escape', 'Enter', 'Space'].includes(e.code)) { if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) e.stopImmediatePropagation(); return; }
      e.stopImmediatePropagation(); e.preventDefault(); if (e.type === 'keydown') finish();
    };
    document.addEventListener('keydown', intro._keys, true); document.addEventListener('keyup', intro._keys, true);
    if (explorer?.playCinema) explorer.playCinema(CINEMA_SECONDS, () => setTimeout(finish, 900));
    else timers.push(setTimeout(finish, CINEMA_SECONDS * 1000));
  }
  function closeIntro(now) {
    if (!intro) return; const el = intro; intro = null; el._stop(); consoleRoot.classList.remove('w-cinema');
    document.removeEventListener('keydown', el._keys, true); document.removeEventListener('keyup', el._keys, true);
    if (now) el.remove(); else { el.classList.add('w-out'); el.querySelectorAll('.w-line,.w-skip,.w-name').forEach(n => { n.style.transition = 'opacity .6s'; n.style.opacity = 0; }); setTimeout(() => el.remove(), 1400); }
  }

  function toggleCardFold() { if (!tour || !card) return;
    tour.cardFolded = !tour.cardFolded; card.classList.toggle('w-card-folded', tour.cardFolded); paintCard();
  }
  // ── Tutorial on the practice island ──
  function reveal(selectors, fresh) {
    for (const sel of selectors || []) for (const el of document.querySelectorAll(sel)) {
      if (fresh && !el.classList.contains('w-shown')) { el.classList.remove('w-new'); void el.offsetWidth; el.classList.add('w-new'); }
      el.classList.add('w-shown'); shown.add(el);
    }
  }
  const revealOf = item => [...(item.show || []), ...(item.arrow ? [item.arrow === 'prompt' ? '[data-id="prompt"]' : item.arrow] : [])];
  function startTour() {
    stopTour(); closeTip(); closePicker(); closeModeCard();
    practice?.begin?.();
    // ?tour=N opens the tutorial at step N (for checking a step), with the controls of earlier steps shown.
    const jump = Math.min(STEPS.length - 1, Math.max(0, parseInt(params.get('tour') || '0', 10) || 0));
    step = jump; tour = freshTour();
    setPace(true);
    consoleRoot.classList.add('w-bare'); reveal(['[data-id="orb-controls"]']);
    for (let i = 0; i < jump; i++) for (const item of STEPS[i].items) reveal(revealOf(item));
    card = document.createElement('div'); card.className = 'w-card'; card.setAttribute('role', 'status'); root.append(card);
    card.addEventListener('toggle', e => { if (e.target.classList?.contains('w-desc')) descOpen = e.target.open; }, true);
    card.addEventListener('click', e => {
      const lb = e.target.closest('[data-lang]');
      if (lb) { setLang(lb.dataset.lang); paintCard(); return; }
      const w = e.target.closest('[data-w]')?.dataset.w; if (w === 'end') endTour(false); if (w === 'enter') endTour(true);
      if (w === 'fold') toggleCardFold();
      if (w === 'skip-step') skipStep();
    });
    arrow = document.createElement('div'); arrow.className = 'w-arrow'; arrow.innerHTML = ARROW; root.append(arrow);
    document.addEventListener('keydown', onKey, true); document.addEventListener('click', onClick, true);
    document.addEventListener('pointerdown', onPointer, true);
    render(); timer = setInterval(tick, 150);
  }
  const onKey = e => {
    if (!tour) return;
    if (tour.locked && BLOCKED.has(e.code) && !e.target.closest?.('input, textarea')) {
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.type === 'keydown' && !e.repeat) shakeBanner();
      return;
    }
    if (e.type !== 'keydown' || e.repeat) return;
    if (e.code === 'KeyC') { const o = camera?.orbit?.() ?? 0; if (Math.cos(o) < -.5) tour.cam.sawFront = true; else if (Math.cos(o) > .5) tour.cam.sawBack = true; }
    if (e.code === 'KeyF') tour.cam.lens++;
    if (e.code === 'KeyL') tour.cam.lock = true;
    // Round 15: in the 表情 step only the first expression (1) works; 2–6 are refused.
    if (tour.emoteOnly && /^(Digit|Numpad)[2-6]$/.test(e.code)) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (e.code === 'KeyP') tour.paused = true;
  };
  // An arrow disappears the moment its target is pressed.
  const onPointer = e => {
    if (!tour) return;
    if (e.target.closest?.('[data-id="map"]')) tour.aimed = true;
    if (tour.locked && e.target.closest?.('#explore') && !e.target.closest('button')) { e.stopImmediatePropagation(); e.preventDefault(); shakeBanner(); return; }
    const el = arrow?._target;
    if (el && el.contains(e.target)) { tour.gone = Date.now(); arrow.classList.remove('on'); }
  };
  const onClick = e => {
    if (!tour) return;
    const t = e.target.closest?.('button');
    if (!t) return;
    const id = t.dataset.id;
    // Round 15: during the tutorial the top-right fold button folds the tutorial card, not the button panel.
    if (id === 'hud-fold') { e.stopImmediatePropagation(); e.preventDefault(); toggleCardFold(); return; }
    if (tour.emoteOnly && t.dataset.emote && t.dataset.emote !== tour.emoteOnly) { e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (id === 'face') { tour.cam.facePress = (tour.cam.facePress || 0) + 1; const o = camera?.orbit?.() ?? 0; if (Math.cos(o) < -.5) tour.cam.sawFront = true; else if (Math.cos(o) > .5) tour.cam.sawBack = true; }
    if (id === 'lens') tour.cam.lens++;
    if (id === 'orbit-left') tour.cam.left = true;
    if (id === 'orbit-right') tour.cam.right = true;
    if (id === 'lock') tour.cam.lock = true;
    if (id === 'pause') tour.paused = true;
    if (['open-manage', 'open-desk', 'open-trail'].includes(id)) tour.opened.add(id);
  };
  function render() {
    const s = STEPS[step], my = ++token;
    finishing = false;
    camera?.closePanels?.(); camera?.demoShot?.(s.shot || null); camera?.focusOn?.(null); camera?.setFirstPerson?.(false);
    camera?.notify?.(null); // round 14: a message from the previous step should not linger into this one
    setLock(false); showBanner(null); setCaption(null); showMoods(false); sub = null;
    if (practice?.active?.()) {
      if (s.setup) { practice.step(s.setup); camera?.align?.(); }
      if (s.orbit !== undefined) camera?.setOrbit?.(s.orbit);
    }
    ticks = s.items.map(() => false); current = -1; desc = s.text;
    // Round 15: the 表情 step allows only one expression.
    tour.emoteOnly = s.emoteOnly || null; camera?.emoteOnly?.(tour.emoteOnly);
    // Round 19 (T5): the rain step folds the card so it does not cover the scene; the next step unfolds it again.
    if (s.fold && !tour.autoFolded) { tour.autoFolded = true; tour.foldWas = !!tour.cardFolded; tour.cardFolded = true; }
    else if (!s.fold && tour.autoFolded) { tour.autoFolded = false; tour.cardFolded = tour.foldWas; }
    card.classList.toggle('w-card-folded', !!tour.cardFolded);
    // Round 19 (T4): after the 投放 lessons the 投放 button is gone for the rest of the tutorial.
    const dropAt = STEPS.findIndex(x => x.setup === 'drop');
    document.querySelectorAll('[data-id="open-desk"]').forEach(el => el.classList.toggle('w-gone', step > dropAt));
    tour.walked = 0; tour.from = null; tour.dropped = false; tour.grown = false; tour.paused = false;
    root.querySelectorAll('.w-big').forEach(el => { el.classList.remove('w-big'); el.classList.add('w-unbig'); });
    if (s.big) { const el = document.querySelector(s.big); if (el) { reveal([s.big], true); setTimeout(() => token === my && el.classList.add('w-big'), 300); setTimeout(() => { el.classList.remove('w-big'); el.classList.add('w-unbig'); }, 3400); } }
    arrow.classList.remove('on'); arrow._target = null;
    advanceItem(); paintCard();
    if (s.run) {
      s._ended = false;
      s.run(context(my)).catch(e => { if (!(e instanceof Stopped)) console.error(e); })
        .finally(() => { if (token === my) { s._ended = true; maybeFinish(); } });
    }
  }
  // The checklist moves one to-do at a time; the next one's button appears first, its arrow a moment later.
  function advanceItem() {
    const next = ticks.findIndex(t => !t);
    if (next === current) return;
    current = next; since = Date.now(); tour.gone = 0;
    arrow.classList.remove('on'); arrow._target = null;
    const item = STEPS[step].items[next];
    if (!item) return;
    reveal(revealOf(item), true);
    if (item.scroll) setTimeout(() => document.querySelector(item.scroll)?.scrollIntoView?.({block: 'center', behavior: 'smooth'}), 200);
  }
  const allDone = () => ticks.every(Boolean);
  function paintCard() {
    if (!card) return;
    const en = getLang() === 'en';
    const s = STEPS[step], se = STEPS_EN[step], done = allDone();
    const title = en && se ? se.title : s.title;
    const activeDesc = (en && se && desc === s.text) ? se.text : desc;
    const list = s.items.map((c, i) => {
      const label = (en && se && se.items[i]) ? se.items[i] : c.t;
      return `<li class="${ticks[i] ? 'w-tick' : i === current ? 'w-now' : ''}"><i>${ticks[i] ? '&#10003;' : ''}</i><span>${html(label)}</span></li>`;
    }).join('');
    const foot = done && s.last
      ? `<button type="button" class="w-go" data-w="enter">${en ? 'Enter World ›' : '进入世界 ›'}</button>`
      : done ? `<span class="w-doneflag">${en ? '✓ Done! Next step…' : '✓ 完成！马上进入下一步…'}</span>` : '';
    const folded = !!tour.cardFolded;
    const langBar = `<span style="display:inline-flex;gap:4px;margin-left:6px;vertical-align:middle"><button type="button" data-lang="zh" style="padding:1px 7px;font-size:11px;${!en ? 'background:#2f5d4a;color:#fff' : ''}">中文</button><button type="button" data-lang="en" style="padding:1px 7px;font-size:11px;${en ? 'background:#2f5d4a;color:#fff' : ''}">EN</button></span>`;
    card.innerHTML = `<button type="button" class="w-card-fold" data-w="fold" aria-expanded="${!folded}" title="${folded ? (en ? 'Expand' : '展开教程说明') : (en ? 'Collapse' : '收起教程说明')}">${folded ? '＋' : '－'}</button><small>${en ? 'Tutorial · Practice Island' : '新手教程 · 练习岛'} · ${step + 1} / ${STEPS.length}${langBar}</small><h3>${html(title)}</h3>
      <details class="w-desc"${descOpen ? ' open' : ''}><summary><b class="w-k">${en ? 'Guide' : '说明'}</b><span class="w-desc-peek">${html(String(activeDesc).split('\n')[0])}</span></summary><div class="w-desc-body">${html(activeDesc)}</div></details>
      ${sub ? `<p class="w-sub">${html(sub)}</p>` : ''}
      <p class="w-todo-h">${en ? 'To Do' : '要做'}</p><ul class="w-checks">${list}</ul>
      <div class="w-prog"><i style="width:${((step + (done ? 1 : 0)) / STEPS.length) * 100}%"></i></div>
      <div class="w-row"><span><button type="button" class="w-skip-tour" data-w="end">${en ? 'Skip Tutorial' : '跳过新手教程'}</button>${!s.last && !done ? ` <button type="button" class="w-skip-tour w-skip-step" data-w="skip-step">${en ? 'Skip Step ›' : '跳过这一节 ›'}</button>` : ''}</span>${foot}</div>`;
  }
  // Round 19 (T8): skip just this part of the tutorial; its script stops and the next step starts.
  function skipStep() {
    const s = STEPS[step]; if (!card || s.last || finishing) return;
    followRain = false; practice?.command?.({type: 'practiceWeather', kind: 'clear'});
    // Round 20 (B): everything this step would have unlocked (第一/第三人称, 转镜头, 表情…) appears anyway.
    for (const item of s.items) reveal(revealOf(item));
    if (s.big) reveal([s.big]);
    practice?.command?.({type: 'practiceSweepOffer', on: false});
    camera?.focusOn?.(null); setLock(false); setCaption(null);
    step++; render();
  }
  function tickOff(i) {
    if (ticks[i] || !card) return;
    ticks[i] = true; playSound('discover');
    advanceItem(); paintCard(); maybeFinish();
  }
  // A step moves on by itself once its to-dos are done (and its script, if any, has finished).
  function maybeFinish() {
    const s = STEPS[step];
    if (!allDone() || finishing || (s.run && !s._ended)) return;
    finishing = true;
    card.classList.remove('w-ok'); void card.offsetWidth; card.classList.add('w-ok');
    arrow.classList.remove('on');
    const my = token;
    if (s.last) { setTimeout(() => { if (token === my && card) endTour(true); }, 6000); return; }
    // Round 19 (T2): a step can hold a little longer before the next one (the 投放 step lets you watch it grow).
    setTimeout(() => { if (token !== my || !card) return; step++; render(); }, s.hold || 1300);
  }
  function check(action) {
    if (!card || current < 0) return;
    const s = STEPS[step], item = s.items[current], st = state();
    if (!item) return;
    if (item.read ? Date.now() - since >= item.read * 1000 : item.done?.(action, st, tour)) tickOff(current);
  }
  function screenOf(target) {
    const el = target === 'prompt' ? document.querySelector('[data-id="prompt"]:not([hidden]) [data-id="prompt-action"]:not([hidden])') : document.querySelector(target);
    const r = el && el.offsetParent !== null ? el.getBoundingClientRect() : null;
    if (!r || !r.width || getComputedStyle(el).visibility === 'hidden') return null;
    return {el, at: r.top > 90 ? {x: r.left + r.width / 2, y: r.top - 6} : {x: r.left + r.width / 2, y: r.bottom + 46, up: true}};
  }
  // Round 15: the rain step's arrow points at the小球's mood bubble in the 3D world.
  function moodBubbleScreen() {
    const r = state()?.residents?.[0]; if (!r || !camera?.pointScreen) return null;
    // The bubble's tail sits about 1.1 above the ground; aim the arrow tip just above the bubble.
    const at = camera.pointScreen(r.x, 1.5, r.z);
    if (at) at.mood = true;
    return at ? {el: null, at} : null;
  }
  function placeArrow() {
    const item = STEPS[step]?.items[current];
    // Button first, then the arrow; after a click the arrow stays away (it comes back only if nothing happened).
    const ready = item?.arrow && !finishing && Date.now() - since > 450 && (!tour.gone || Date.now() - tour.gone > 6000);
    const hit = !ready ? null : item.arrow === 'mood' ? moodBubbleScreen() : screenOf(item.arrow);
    if (!hit) { arrow.classList.remove('on'); arrow._target = hit?.el || (item?.arrow ? document.querySelector(item.arrow === 'prompt' ? '[data-id="prompt-action"]' : item.arrow) : null); return; }
    arrow._target = hit.el;
    arrow.style.left = hit.at.x + 'px'; arrow.style.top = (hit.at.y - (hit.at.mood ? 40 : 42)) + 'px'; arrow.classList.toggle('w-up', !!hit.at.up);
    arrow.classList.add('on');
  }
  function tick() {
    if (!card) return;
    const st = state(), b = st?.ball;
    if (b && b.possessed > 0) {
      if (tour.from) tour.walked += Math.hypot(b.x - tour.from.x, b.z - tour.from.z);
      tour.from = {x: b.x, z: b.z};
    } else tour.from = null;
    // 投放: once the placed object has grown, the camera moves to it so nobody has to look for it.
    if (tour.dropped && !tour.grown) {
      const grown = (st?.entities || []).filter(e => !tour.sitesBefore?.has(e.id));
      if (grown.length) { tour.grown = true; const e = grown[grown.length - 1]; camera?.focusOn?.({x: e.x, y: .5, z: e.z}); setTimeout(() => { if (tour) camera?.focusOn?.(null); }, 4500); check({type: 'tick'}); }
    }
    const orbit = camera?.orbit?.() ?? 0;
    if (Math.cos(orbit) < -.5) tour.wasFront = true;
    if (Math.cos(orbit) > .5 && (tour.wasFront || step > 1)) tour.back = true;
    if (practice?.paused?.()) tour.paused = true;
    // Round 15: the rain step's close shot follows the one小球 as it walks out of the house.
    if (followRain) { const home = st?.entities?.find(e => e.kind === 'home');
      if (home) camera?.focusOn?.({x: home.x, y: .55, z: home.z + 4.4, from: {x: home.x + 1.3, y: 1.9, z: home.z + 9.6}}); }
    check({type: 'tick'});
    placeArrow();
    if (moodPanel) paintMoods(st);
  }
  function seen(action, result) {
    if (result?.ok === false) return;
    if (card) { if (action.type === 'drop' && !tour.dropped) { tour.dropped = true; tour.sitesBefore = new Set((state()?.entities || []).map(e => e.id));
        // Round 19 (T2): the 投放 panel folds away by itself after the drop, so you can watch the object grow.
        const my = token; setTimeout(() => { if (token === my) camera?.closePanels?.(); }, 650); }
      check(action); return; }
    if (action.type === 'interact' && action.kind === 'pickFlower') tip('flower');
  }

  // Scripted steps get a small toolkit; everything stops if the player skips or the step changes.
  function context(my) {
    const alive = () => { if (my !== token || !card) throw new Stopped(); };
    const ctx = {
      step: STEPS[step], get ticks() { return ticks; }, state, cam: camera || {}, sound: playSound,
      wait: ms => new Promise((ok, no) => setTimeout(() => { try { alive(); ok(); } catch (e) { no(e); } }, ms)),
      async until(fn, limit = Infinity) { const t0 = Date.now(); while (!fn()) { await ctx.wait(150); if (Date.now() - t0 > limit) break; } },
      tick: i => { alive(); tickOff(i); },
      say: text => { alive(); desc = text; paintCard(); },
      sub: text => { alive(); sub = text; paintCard(); },
      caption: text => { alive(); setCaption(text); },
      banner: (text, soft) => { alive(); showBanner(text, soft); },
      moods: on => { alive(); showMoods(on); },
      follow: on => { alive(); followRain = !!on; },
      command: a => practice?.command?.(a), exhibit: a => practice?.exhibit?.(a),
      // Round 15: is this小球 inside the团团屋 (same box test as the game's indoors rule)?
      indoors: r => { const home = state()?.entities?.find(e => e.kind === 'home'); return !!home && !!r && Math.abs(r.x - home.x) < 3.2 && Math.abs(r.z - home.z) < 3.75 - .55; },
      goal: g => practice?.goal?.(g),
      lock: on => { alive(); setLock(on); },
      takeover(on, {r = 2.6, x, z} = {}) {
        alive();
        if (on) { setLock(true); practice?.command?.({type: 'practiceAuto', on: true, r, x, z}); showBanner(' ' + (getLang() === 'en' ? TAKEOVER_EN : TAKEOVER)); }
        else { practice?.command?.({type: 'practiceAuto', on: false}); setLock(false); showBanner(null); }
      },
      async travel(kind, label) {
        alive();
        const fade = document.createElement('div'); fade.className = 'w-fade'; fade.innerHTML = `<span>${html(label)}</span>`; root.append(fade);
        requestAnimationFrame(() => fade.classList.add('on'));
        await ctx.wait(520);
        practice?.command?.({type: 'practicePlace', kind}); camera?.align?.(); camera?.setOrbit?.(0);
        // Frame the ball and the building from outside (from the aisle, for a bed), so walls never block the view.
        const s = state(), b = s?.ball, at = site(s, kind);
        if (b && at) {
          if (kind === 'home') {
            const side = Math.sign(b.x - at.x) || 1, back = b.z > at.z ? -1 : 1;
            camera?.focusOn?.({x: b.x, y: .3, z: b.z, from: {x: at.x + side * 1, y: 2.6, z: b.z + back * 2.6}});
          } else {
            const dx = b.x - at.x, dz = b.z - at.z, l = Math.hypot(dx, dz) || 1;
            camera?.focusOn?.({x: (b.x + at.x) / 2, y: .4, z: (b.z + at.z) / 2, from: {x: b.x + dx / l * 3.6, y: 3.1, z: b.z + dz / l * 3.6}});
          }
        }
        await ctx.wait(380);
        fade.classList.remove('on'); setTimeout(() => fade.remove(), 600);
      },
      async aim(x, z, ms) {
        const from = camera?.aim || {x, z}, t0 = Date.now();
        while (Date.now() - t0 < ms) { const k = (Date.now() - t0) / ms, e = k * k * (3 - 2 * k); camera?.aimDrop?.(from.x + (x - from.x) * e, from.z + (z - from.z) * e); await ctx.wait(40); }
        camera?.aimDrop?.(x, z);
      },
      dropNow: () => { alive(); document.querySelector('[data-id="drop"]')?.click(); },
      openDesk: () => { alive(); camera?.openPage?.('desk'); },
      closeDesk: () => { alive(); camera?.closePanels?.(); }
    };
    return ctx;
  }
  // While locked the ball is the world's (keys and clicks on the view do nothing); afterwards it is handed back.
  function setLock(on) {
    if (!tour || tour.locked === !!on) return;
    tour.locked = !!on;
    if (on) { tour.held = (state()?.ball?.possessed || 0) > 0; camera?.release?.(); practice?.command?.({type: 'practiceLock', on: true}); }
    else { practice?.command?.({type: 'practiceLock', on: false}); if (tour.held) camera?.take?.(); }
  }
  function showBanner(text, soft) {
    if (!text) { banner?.remove(); banner = null; return; }
    if (!banner) { banner = document.createElement('div'); banner.className = 'w-takeover'; banner.setAttribute('role', 'status'); root.append(banner); }
    banner.classList.toggle('w-soft', !!soft); banner.textContent = text;
  }
  function shakeBanner() {
    if (!banner) showBanner(' ' + (getLang() === 'en' ? TAKEOVER_EN : TAKEOVER));
    banner.classList.remove('w-shake'); void banner.offsetWidth; banner.classList.add('w-shake');
  }
  function setCaption(text) {
    if (!text) { if (caption) { const c = caption; caption = null; c.classList.remove('on'); setTimeout(() => c.remove(), 700); } return; }
    if (!caption) { caption = document.createElement('div'); caption.className = 'w-caption'; root.append(caption); }
    caption.textContent = text; caption.classList.remove('on'); void caption.offsetWidth; caption.classList.add('on');
  }
  // 天气: each resident's mood as a percentage, with the change since the weather began.
  function showMoods(on) {
    if (!on) { moodPanel?.remove(); moodPanel = null; return; }
    if (moodPanel) return;
    moodPanel = document.createElement('div'); moodPanel.className = 'w-moods'; moodPanel._start = {};
    root.append(moodPanel); paintMoods(state());
  }
  function paintMoods(s) {
    if (!moodPanel || !s) return;
    const rows = s.residents.map(r => {
      const start = moodPanel._start[r.id] ??= r.mood, pct = Math.round(r.mood * 100), delta = Math.round((r.mood - start) * 100);
      const where = r.practiceRole === 'indoor' ? ' 屋里' : ' 屋外';
      const tone = r.mood > .66 ? '#5f9e6e' : r.mood > .4 ? '#d2a54a' : '#c4674b';
      return `<div><span>${where} · ${html(r.name)}</span><em>${pct}% <small class="${delta < 0 ? 'dn' : delta > 0 ? 'up' : ''}">${delta < 0 ? '↓' + -delta : delta > 0 ? '↑' + delta : ''}</small></em><i><u style="width:${pct}%;background:${tone}"></u></i></div>`;
    }).join('');
    moodPanel.innerHTML = `<b>心情（实时）</b>${rows}`;
  }
  function endTour(complete) {
    if (!card || handing) return;
    store.set('tour');
    handing = true;
    // Hand-off: back view, a short mist, then the real world (still paused until a mode is chosen).
    camera?.setOrbit?.(0);
    const mist = document.createElement('div'); mist.className = 'w-handoff'; root.append(mist);
    requestAnimationFrame(() => mist.classList.add('on'));
    stopTour(true);
    setTimeout(() => {
      root.querySelector('[data-id="trail"]')?.setAttribute('hidden', '');
      practice?.end?.(); setPace(false); camera?.setOrbit?.(0);
      mist.classList.remove('on'); setTimeout(() => mist.remove(), 900);
      handing = false;
      if (tutorialOnly) showTutorialDone();
      else if (modes?.needed?.()) showPicker();
    }, complete ? 900 : 500);
  }
  function stopTour(keepHanding) {
    token++;
    clearInterval(timer); card?.remove(); card = null; arrow?.remove(); arrow = null; step = -1; current = -1; followRain = false;
    document.querySelectorAll('.w-gone').forEach(el => el.classList.remove('w-gone'));
    if (tour) { setLock(false); practice?.command?.({type: 'practiceAuto', on: false}); }
    showBanner(null); setCaption(null); showMoods(false);
    camera?.demoShot?.(null); camera?.focusOn?.(null); camera?.setFirstPerson?.(false);
    document.removeEventListener('keydown', onKey, true); document.removeEventListener('click', onClick, true);
    document.removeEventListener('pointerdown', onPointer, true);
    consoleRoot.classList.remove('w-bare'); for (const el of shown) el.classList.remove('w-shown', 'w-new'); shown.clear();
    camera?.emoteOnly?.(null);
    root.querySelectorAll('.w-big').forEach(el => el.classList.remove('w-big'));
    tour = null;
    if (!keepHanding && practice?.active?.()) practice.end();
  }
  // The standalone tutorial page ends on its own card instead of the mode choice.
  function showTutorialDone() {
    closeModeCard();
    const en = getLang() === 'en';
    modeCard = document.createElement('div'); modeCard.className = 'w-modes w-intro-mode'; modeCard.setAttribute('role', 'dialog');
    modeCard.innerHTML = `<div><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="margin:0">${en ? 'Tutorial Complete' : '新手教程完成'}</h2>
      <div style="display:flex;gap:6px"><button type="button" data-lang="zh" class="w-ghost" style="padding:3px 10px;font-size:12px;${!en ? 'background:#2f5d4a!important;color:#fff!important' : ''}">中文</button><button type="button" data-lang="en" class="w-ghost" style="padding:3px 10px;font-size:12px;${en ? 'background:#2f5d4a!important;color:#fff!important' : ''}">English</button></div></div>
      <p style="margin-top:8px">${en ? 'This is a standalone practice island — nothing done here carries over into your real game.' : '这是单独的教程页：这里做的一切都不会带进正式游戏。'}</p>
      <div class="w-row"><button type="button" data-w="again">${en ? 'Play Again (with Opening)' : '再来一遍（含开场）'}</button><span></span></div></div>`;
    modeCard.addEventListener('click', e => {
      const lb = e.target.closest('[data-lang]');
      if (lb) { setLang(lb.dataset.lang); showTutorialDone(); return; }
      if (e.target.closest('[data-w="again"]')) { closeModeCard(); playIntro(() => startTour()); }
    });
    root.append(modeCard);
  }
  function closeModeCard() { modeCard?.remove(); modeCard = null; }

  const STORY_EN = {
    naituan: ['Mochi', 'The Bell on the Low Branch'],
    xiaowu: ['Misty', 'The Ridge Lantern'],
    taotao: ['Peachy', 'The Last Seed in the Snow'],
    doudou: ['Pip', 'A Light in the Fog'],
    dengxin: ['Wick', 'The Straw Hat'],
    baizhi: ['Sage', 'The Stone Companion']
  };
  const getLang = () => (typeof window !== 'undefined' && (window.UCUG_LANG || localStorage.getItem('ucug_lang'))) || 'zh';
  const setLang = l => { if (typeof window !== 'undefined') { window.UCUG_LANG = l; try { localStorage.setItem('ucug_lang', l); } catch {} window.dispatchEvent(new CustomEvent('ucug-lang', {detail: l})); } };
  // ── Round 25: single-entry 旅程 with 中文 / English selector at start. ──
  function showPicker() {
    if (picker || card || intro || !modes || modeCard) return;
    const en = getLang() === 'en';
    picker = document.createElement('div'); picker.className = 'w-modes'; picker.setAttribute('role', 'dialog'); picker.setAttribute('aria-label', en ? 'Start' : '开始这一局');
    picker.innerHTML = `<div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px">
        <h2 style="margin:0">${en ? 'Living World' : '小球世界'}</h2>
        <div role="group" aria-label="Language" style="display:flex;gap:6px">
          <button type="button" data-lang="zh" class="w-ghost" style="padding:4px 10px;border-radius:999px;font-size:12px;${!en ? 'background:#2f5d4a!important;color:#fff!important' : ''}">中文</button>
          <button type="button" data-lang="en" class="w-ghost" style="padding:4px 10px;border-radius:999px;font-size:12px;${en ? 'background:#2f5d4a!important;color:#fff!important' : ''}">English</button>
        </div>
      </div>
      <div class="w-mode-row" style="grid-template-columns:1fr;margin-top:10px">
        <button type="button" class="w-mode" data-mode="journey" data-diff="easy"><b>${en ? 'Start Exploring' : '开始探索'}</b>
          <span>${en ? 'Wander the island and uncover three stories. When a sudden crisis strikes, resolve it before moving on.' : '慢慢逛岛，听三个小球的故事。每隔一会儿会出现一个突发事件，先解决它再继续故事。'}</span><em>${en ? 'Pick 3 Stories ›' : '选 3 个故事，出发 ›'}</em></button>
      </div></div>`;
    picker.addEventListener('click', e => {
      const lb = e.target.closest('[data-lang]');
      if (lb) { setLang(lb.dataset.lang); closePicker(); showPicker(); return; }
      const btn = e.target.closest('[data-mode]'); if (!btn) return;
      const difficulty = btn.dataset.diff || 'easy';
      closePicker(); showStoryPicker(difficulty);
    });
    root.append(picker);
    picker.querySelector('[data-mode]')?.focus({preventScroll: true});
  }
  function closePicker() { picker?.remove(); picker = null; }
  // Round 18/25: pick 3 of 6 stories for this 旅程 run.
  function showStoryPicker(difficulty = 'easy') {
    closeModeCard();
    const en = getLang() === 'en';
    let pick = [];
    modeCard = document.createElement('div'); modeCard.className = 'w-modes w-intro-mode w-story-pick'; modeCard.setAttribute('role', 'dialog'); modeCard.setAttribute('aria-label', en ? 'Pick 3 Stories' : '这一次你要看谁的故事？');
    modeCard.innerHTML = `<div><h2>${en ? 'Whose stories will you follow?' : '这一次你要看谁的故事？'}</h2><p>${en ? 'Choose 3 balls (only 1 active quest at a time).' : '选 3 个小球（一次只亮 1 条主线，不乱）。'}</p>
      <div class="w-story-row">${STORY_PICK.map(x => { const [w, t] = en ? STORY_EN[x.id] : [x.who, x.title]; return `<button type="button" class="w-story" data-story="${x.id}"><span>${x.icon}</span><b>${html(w)}</b><small>${html(t)}</small></button>`; }).join('')}</div>
      <div class="w-row"><small data-w="count"></small><button type="button" data-w="random" class="w-ghost">${en ? 'Random 3' : '随机选 3 个'}</button><button type="button" data-w="go">${en ? 'Start ›' : '开始这一局 ›'}</button></div></div>`;
    const paint = () => {
      modeCard.querySelectorAll('[data-story]').forEach(b => { const on = pick.includes(b.dataset.story); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      modeCard.querySelector('[data-w="count"]').textContent = (en ? 'Selected ' : '已选 ') + pick.length + ' / 3';
      modeCard.querySelector('[data-w="go"]').disabled = pick.length !== 3;
    };
    modeCard.addEventListener('click', e => {
      const b = e.target.closest('[data-story]');
      if (b) { const id = b.dataset.story; if (pick.includes(id)) pick = pick.filter(x => x !== id); else if (pick.length < 3) pick = [...pick, id]; paint(); return; }
      if (e.target.closest('[data-w="random"]')) { pick = randomPick(); paint(); return; }
      if (e.target.closest('[data-w="go"]') && pick.length === 3) { const chosen = pick; closeModeCard(); modes.choose('journey', difficulty, chosen); playSound('discover'); showModeIntro('journey', difficulty); }
    });
    root.append(modeCard); paint();
    modeCard.querySelector('[data-w="go"]')?.focus({preventScroll: true});
  }
  // Each mode explains itself before the winter starts running (the world waits on this card).
  function showModeIntro(mode, difficulty) {
    const en = getLang() === 'en';
    const base = (mode === 'journey' && en) ? MODE_INTRO.journey_en : MODE_INTRO[mode]; if (!base) return;
    const m = mode === 'survival' ? {...base, title: base.title + ' · ' + (difficulty === 'hard' ? '困难' : '简单')} : base;
    closeModeCard(); modes?.pause?.(true);
    modeCard = document.createElement('div'); modeCard.className = 'w-modes w-intro-mode'; modeCard.setAttribute('role', 'dialog'); modeCard.setAttribute('aria-label', m.title);
    modeCard.innerHTML = `<div><h2>${html(m.title)}</h2><ul>${m.lines.map(l => `<li>${m.rich ? l : html(l)}</li>`).join('')}</ul>
      <div class="w-row"><span></span><button type="button" data-w="go">${html(m.go)} ›</button></div></div>`;
    modeCard.addEventListener('click', e => { if (e.target.closest('[data-w="go"]')) { closeModeCard(); modes?.pause?.(false); } });
    root.append(modeCard);
    modeCard.querySelector('[data-w="go"]')?.focus({preventScroll: true});
  }

  // ── One-time contextual tips (first flower, first time near the monolith, first bad weather, first fog). ──
  let tipEl = null, tipTimer = 0;
  function tip(id) {
    if (tipsSeen.has(id) || card || intro || tipEl || picker || modeCard) return;
    tipsSeen.add(id); store.set('tips', JSON.stringify([...tipsSeen]));
    const en = getLang() === 'en';
    const t = (en && TIPS_EN[id]) || TIPS[id];
    tipEl = document.createElement('div'); tipEl.className = 'w-tip'; tipEl.setAttribute('role', 'status');
    tipEl.innerHTML = `<small>${en ? 'Tip' : '小提示'}</small><h3>${html(t.title)}</h3><p>${html(t.text)}</p><div class="w-row"><span></span><button type="button" class="w-go" data-w="ok">${en ? 'Got it' : '知道了'}</button></div>`;
    tipEl.addEventListener('click', e => { if (e.target.closest('[data-w="ok"]')) closeTip(); });
    root.append(tipEl); clearTimeout(tipTimer); tipTimer = setTimeout(closeTip, 16000);
  }
  function closeTip() { clearTimeout(tipTimer); tipEl?.remove(); tipEl = null; }
  const watch = setInterval(() => {
    if (card || intro || handing || modeCard) return;
    if (!tutorialOnly && !picker && modes?.needed?.()) { showPicker(); return; }
    const s = state(); if (!s || s.ended || s.practice) return;
    const b = s.ball, close = (p, r) => Math.hypot(p.x - b.x, p.z - b.z) < r;
    if (s.weather?.kind === 'fog' && (s.weather.strength ?? 1) > .5) tip('fog'); // Round 19: light fog (探索) is only a haze — no blind-drop warning
    else if (b.possessed > 0 && (s.traces || []).some(t => t.kind === 'flower' && close(t, 3.6))) tip('flower');
    else if (b.possessed > 0 && s.entities.some(e => e.kind === 'monolith' && close(e, 4.8))) tip('monolith');
    else if (s.weather) tip('weather');
    // Round 14: features left out of the short opening tutorial get one short tip next to them, the first time.
    const page = camera?.page?.();
    if (b.possessed > 0 && Math.hypot(b.x, b.z) < 2.4) tip('commons');
    else if (page === 'research') tip('tech');
    else if (page === 'guide') tip('goto');
    else if (!document.querySelector('[data-id="trail"][hidden]')) tip('trail');
  }, 500);

  // 玩法 menu in the toolbar: replay the opening, redo the tutorial, or start over from the mode choice (bilingual ZH/EN).
  const toolbar = root.querySelector('.c-toolbar');
  const wrap = document.createElement('span'); wrap.className = 'w-help';
  const help = document.createElement('button'); help.type = 'button'; help.className = 'c-tool'; help.dataset.id = 'help';
  const menu = document.createElement('div'); menu.className = 'w-menu'; menu.hidden = true;
  function paintHelpMenu() {
    const en = getLang() === 'en';
    help.textContent = en ? '↺ Restart / Tutorial' : '↺ 重玩 / 教程';
    help.title = en ? 'Replay Opening / Restart Tutorial / Restart Run' : '重看开场 / 重新开始新手教程 / 重新开始这一局';
    menu.innerHTML = `<button type="button" data-w="intro">${en ? 'Replay Opening' : '重看开场'}</button>` +
      `<button type="button" data-w="tour">${en ? 'Restart Tutorial' : '重新开始新手教程'}</button>` +
      (tutorialOnly ? '' : `<button type="button" data-w="restart">${en ? 'Restart Run (with Opening)' : '重新开始这一局（含开场）'}</button>`);
  }
  paintHelpMenu();
  const onLangChange = () => { paintHelpMenu(); if (card) paintCard(); };
  window.addEventListener('ucug-lang', onLangChange);
  const onExternalRestart = () => {
    stopTour(); closeTip(); closeModeCard(); closePicker();
    playIntro(() => { if (modes?.needed?.()) showPicker(); });
  };
  window.addEventListener('ucug-restart', onExternalRestart);
  wrap.append(help, menu); toolbar?.append(wrap);
  help.addEventListener('click', () => { menu.hidden = !menu.hidden; });
  menu.addEventListener('click', e => {
    const w = e.target.closest('[data-w]')?.dataset.w; menu.hidden = true;
    const en = getLang() === 'en';
    if (w === 'intro') playIntro();
    if (w === 'tour') playIntro(() => startTour());
    if (w === 'restart') {
      if (!window.confirm(en ? 'Restart this run? Your current progress will reset and replay the opening.' : '重新开始这一局？当前进度会清空，并重新播放开场动画。')) return;
      stopTour(); closeTip(); closeModeCard(); closePicker(); modes?.restart?.();
      playIntro(() => { if (modes?.needed?.()) showPicker(); });
    }
  });

  // Round 32: Opening animation ALWAYS plays when entering the game (or tutorial) and when restarting a run (unless ?intro=0).
  const skipAll = params.get('intro') === '0';
  if (params.get('tour') && !skipAll) setTimeout(startTour, 300);
  else if (!skipAll) {
    if (tutorialOnly) playIntro(() => startTour());
    else playIntro(() => { if (modes?.needed?.()) showPicker(); });
  }
  return {seen, playIntro, startTour, tip, showPicker, showModeIntro, get step() { return step; }, get ticks() { return [...ticks]; },
    get item() { return current; }, get locked() { return !!tour?.locked; },
    dispose() { closeIntro(true); stopTour(); closeTip(); closePicker(); closeModeCard(); clearInterval(watch); window.removeEventListener('ucug-lang', onLangChange); window.removeEventListener('ucug-restart', onExternalRestart); wrap.remove(); style.remove(); }};
}
