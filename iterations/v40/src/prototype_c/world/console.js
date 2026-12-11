import {BODY_RADIUS, BOUNDS, CHAPTERS, CONTROL, EMOTES, KINDS, ROUND_SECONDS, SHAPES as DISCOVERY_OUTCOMES, beaconExposure, cropRegrowthFactor, noteworthyShot, tr,
  KNOWLEDGE_CAP, DAMAGE_WORD, SURVIVAL_ENDINGS, fogSight, survivalKpis, exploreProgress, SURVIVAL, colonyHealth, RELIC_INFO, PASTS, KEEPSAKE_WORD, fogStrengthAt, CRISIS17, winterTime} from 'colony';
import {paintTrail, trailSummary} from 'trail-art';
import {AVERAGE_BALL_ART, VISITOR_FRAGMENTS} from 'visitor-art';
import {journalFilter, survivalQuest, exploreQuest} from 'quest-rules';
import {drawStoryScene} from 'story-scenes';
import {worldTime, IDLE_SECONDS, PACE, STORY_MINUTES_PER_SECOND} from 'exhibit-clock';

// B 经营台。世界俯视图的平面坐标与放置和移动命令共用 x/z。
const FIELD = {left: BOUNDS.minX, right: BOUNDS.maxX, near: BOUNDS.minZ, far: BOUNDS.maxZ,
  step: 1, inspectionDistance: 3, start: {x: 0, z: 5}};
const LENS = {sensitivity: .004, wheel: .0045, lowest: -.48, highest: .85, initialPitch: .18, orbitStep: Math.PI / 4};
const STOCK = {food: '食物', wood: '木料', stone: '石料', knowledge: '知识'};
const POWER_MODES = {auto: '居民自调', on: '持续供能', off: '保持关闭'};
const OUTPUTS = {built: '营造', recycled: '拆解', repairs: '翻修', harvested: '运回物资'};
const OUTPUT_HELP = {built: '本局新建的建筑', recycled: '旧建筑拆掉回收', repairs: '修好的旧建筑', harvested: '送进公仓的物资份数'};
const SEASON_HELP = {'暮秋': '暮秋：秋天的尾巴，还不算冷，适合多存些食物和木料。', '初霜': '初霜：第一次结霜，开始变冷，居民走路更费体力，需要取暖。',
  '深冬': '深冬：最冷、夜最长的时节，取暖和食物最要紧。', '冬末': '冬末：冬天快过去了，撑到这一季结束就是本局结局。'};
const THREATS = {hunger: '饥饿', cold: '受冻', pollution: '长期落灰'};
const CARE = {hunger: '可以用世界球给它送一份食物', cold: '需要可达的暖处', pollution: '需要减轻落灰'};
const RESPONSE = {gift: '注意到新物件', pet: '回应抚摸', withdraw: '缩起身，想安静一会儿', sound: '循声转身'};
const SHAPES = {round: '圆形', long: '长条', block: '方块', monolith: '巨碑'};
const SHAPES_EN = {round: 'Circle', long: 'Bar', block: 'Block', monolith: 'Monolith'};
// 投放 is opened from its own button. 装置 is not a 建造与经营 tab: only the staff 布展 link (or Ctrl+Shift+O)
// opens it, alone, without links to the other pages.
const SECTIONS = {settle: '经营', research: '科技', lives: '居民', guide: '建筑与物件'};
const SOLO = {desk: ['📦 投放物件', '也可直接把实物放上桌面'], devices: ['🛠 布展 · 装置', '只给布展人员：摄像头、标定和展示窗口']};
const OPERATOR_KEY = 'ucug1505-c-operator';
const EMOTE_HINT_KEY = 'ucug1505-emote-hint';
function operatorMode() {
  try {
    const query = new URLSearchParams(location.search).get('operator');
    if (query !== null) localStorage.setItem(OPERATOR_KEY, query === '0' ? 'off' : 'on');
    return localStorage.getItem(OPERATOR_KEY) === 'on';
  } catch { return false; }
}
const STOCK_ICON = {food: '🍎', wood: '🪵', stone: '🪨', knowledge: '📘'};
const STOCK_HELP = {food: '居民吃饭；放在地上给饿了的小球；放进团团屋的锅里做饭', wood: '盖房、翻修旧屋、重建被砸坏的建筑、给灶添柴、在工坊制样', stone: '盖房；给巨碑换滤料，减少落灰；在工坊制样', knowledge: '在「建造与经营」→科技 里研究新能力（上限 ' + KNOWLEDGE_CAP + '）'};
const KIND_INFO = {
  home: ['🏠', '居民睡觉、躲冷', '放进食物做饭，加柴更旺；在床上「小憩」，同屋的小球精力 +15%'],
  workshop: ['🔨', '居民研究、制样', '敲敲打打；用木料、石料制样换知识'],
  garden: ['🥬', '种菜，产食物', '采收蔬菜；浇水催长'],
  tree: ['🌳', '产果子和木料', '摘果子；拾木料'],
  ore: ['⛰️', '产石料', '取石料'],
  grazer: ['🐾', '产可以吃的菌籽', '照料它，收菌籽'],
  monolith: ['🗿', '地上那圈光＝取暖范围：冬天站进光圈会暖和、回体力；但运转会落灰，光圈里的作物长得慢', '触摸让它亮一下；用石材换滤料。目标：让大家撑过深冬']
};
const kindIcon = kind => KIND_INFO[kind]?.[0] || {commons: '🏪', storage: '🏪', lantern: '🏮'}[kind] || '';
// Round 20 (5): keywords for the task card — a hint of what the memory is about, without telling it.
const STORY_TEASE = {naituan: '矮枝 · 一个声音 · 有人回来', xiaowu: '夜里 · 石头 · 晚归的路', taotao: '大雪 · 最后一颗 · 等雪停',
  doudou: '大雾 · 一点光 · 回来的路', dengxin: '一圈一圈 · 帽檐 · 谁递来的', baizhi: '孤单 · 一块一块 · 围巾'};
const STOCK_INFO = {food: '居民吃饭；世界球可以直接喂给饿的小球，或按 X 放在地上让它自己来拿；也能在团团屋做饭（一份做成更顶饱的一锅）', wood: '盖房和翻修旧屋（平时 3 份，学了「榫卯翻修」只要 1 份）；重建被大雾里砸坏的建筑要 2 份；也能给灶添柴、在工坊制样换知识', stone: '盖房；在巨碑旁换滤料（落灰变少）；也能在工坊制样换知识', knowledge: '研究科技（来源：小球在工坊研究、你在工作台敲打或制样、图鉴新发现、建成新建筑）。最多存 ' + KNOWLEDGE_CAP + ' 点，满了就该去研究了'};
const SEASON_ICON = {'暮秋': '🍂', '初霜': '🧊', '深冬': '❄️', '冬末': '🌱'};
const ACTION_ICON = {unload:'🏪',feedResident:'🍎',encourage:'💪',serviceFilter:'🗿',craft:'🪚',
  gatherWood:'🪵',gatherFood:'🥬',gatherStone:'🪨',
  cookStart:'🍲',cookFuel:'🔥',cookServe:'🍽️',tinker:'🔨',waterGarden:'💧',pulseMonolith:'⚡',
  pickUp:'✋',pickFlower:'🌼',giveFlower:'💐',putDown:'⬇️',restBed:'🛏️',mend:'🧰',lead:'🧭',escort:'🤝',pastGive:'🎁',pastPick:'✨'};
// Nearby actions are shown side by side, each with its own key and clickable.
const ACTION_KEYS = [['KeyE', 'E'], ['KeyQ', 'Q'], ['KeyT', 'T']];
const BUILD_ACTIONS = new Set(['unload','serviceFilter','craft','gatherWood','gatherFood','gatherStone','cookStart','cookFuel','cookServe','tinker','waterGarden','pulseMonolith']);
const SHAPE_ICON = {round: '⚪', long: '📏', block: '🟫', monolith: '🗿'};
const TECH_ICON = {joinery: '🪚', salvage: '♻️', grafting: '🍏', husbandry: '🐾', guild: '🎓', quarry: '🌱', filters: '🧱', lanterns: '🏮', hearth: '🔥'};
const TECH_LINE = {'修': '修缮路线', '食': '食物路线', '暖': '取暖路线', '雾': '大雾路线'};
const POWER_ICON = {auto: '🔄', on: '🔥', off: '⛔'};
// Player speed steps in world minutes per real second; null keeps the automatic exhibition pace.
// Round 19 (21): one style for all five speed labels (no icon on just two of them), the same words as the 新手教程 and the 速度 tip.
const SPEEDS = [[null, '自动'], [PACE.slow, '慢'], [6, '中'], [PACE.present, '快'], [PACE.fast, '最快']];
// Round 14: one speed rule everywhere. 慢 / 中 / 快 / 最快 are the same four paces in every mode; 生存模式 is always
// an 8-minute winter, so the pace only changes how fast the小球 move and work. 「自动」 is shown too, never default.
const PACE_WARNING = 5;
// Red = low (like an alarm), amber = so-so, green = happy: the same scale the exhibition display uses for its dots.
const moodColor = mood => 'hsl(' + Math.round(4 + 128 * clamp(mood || 0, 0, 1)) + ' 70% 44%)';
// Number keys 1–6 make the world ball pull a face.
const EMOTE_KEYS = [['happy', '😊'], ['wink', '😉'], ['angry', '😠'], ['surprised', '😮'], ['sad', '😢'], ['love', '😍']];
const moodWord = mood => mood > .66 ? '开心' : mood > .43 ? '一般' : '低落';
const healthWord = v => v > .75 ? '良好' : v > .5 ? '一般' : v > .3 ? '欠佳' : '危急';
const warmWord = v => v > .7 ? '暖和' : v > .4 ? '微凉' : '寒冷';
const MARK = {
  tree: ['#557442', 'tree'], ore: ['#7a7993', 'ore'], grazer: ['#a7583e', 'animal'],
  home: ['#81553f', 'house'], workshop: ['#8e653e', 'house'], garden: ['#557442', 'farm'],
  monolith: ['#67406f', 'monolith']
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const percent = value => Math.round(100 * (value || 0)) + '%';
const doubleDigit = n => String(n).padStart(2, '0');
function worldStamp(elapsed) {
  const {day, hour, minute} = worldTime(elapsed);
  return '第 ' + day + ' 天 ' + doubleDigit(hour) + ':' + doubleDigit(minute);
}
function healthReading(person) {
  const condition = person.health <= .30 ? '濒危' : '休养中';
  const remaining = person.health > 0 && person.health < .01 ? '不足 1%' : percent(person.health ?? 1);
  return [condition, person.recovering ? '正在好转' : THREATS[person.threat],
    '健康 ' + remaining].filter(Boolean).join(' · ');
}
function worldDuration(seconds) {
  const minutes = Math.max(1, Math.ceil(seconds * STORY_MINUTES_PER_SECOND));
  const days = Math.floor(minutes / 1440), hours = Math.floor(minutes % 1440 / 60);
  if (days) return days + ' 天' + (hours ? ' ' + hours + ' 小时' : '');
  return hours ? hours + ' 小时' : minutes + ' 分钟';
}
function daySpeed(rate) {
  const seconds = Math.round(1440 / rate);
  if (seconds < 180) return seconds + ' 秒／天';
  const rest = seconds % 60;
  return Math.floor(seconds / 60) + ' 分' + (rest ? rest + ' 秒' : '钟') + '／天';
}
function setText(node, value) {
  if (!node) return;
  const text = tr(String(value));
  if (node.textContent !== text) node.textContent = text;
}
function siteAt(entities, position) {
  let selected = null, best = FIELD.inspectionDistance;
  for (const site of entities) {
    const kind = KINDS[site.kind];
    const dx = Math.abs(site.x - position.x), dz = Math.abs(site.z - position.z);
    const distance = kind.width && kind.depth
      ? Math.hypot(Math.max(0, dx - kind.width / 2), Math.max(0, dz - kind.depth / 2))
      : Math.max(0, Math.hypot(dx, dz) - site.radius);
    if (distance < best) { selected = site; best = distance; }
  }
  return selected;
}
function siteReading(site, state) {
  if (!site) return '附近空地';
  const parts = [(KIND_INFO[site.kind]?.[0] || '') + ' ' + KINDS[site.kind].name];
  if (site.damaged) parts.push(DAMAGE_WORD[site.damaged.kind] + (site.damaged.kind === 'smashed' ? '，带 2 份木料去重建' : '，走过去按 E 修补'));
  if (site.life > 0) parts.push(site.age >= site.life ? '寿命已尽，等待居民拆解' : '剩余寿命约 ' + worldDuration(site.life - site.age));
  if (site.capacity > 0) parts.push('可采 ' + site.stock + ' / ' + site.capacity);
  if (site.kind === 'tree' || site.kind === 'garden') parts.push('此处环境下的再生速度 ' + percent(cropRegrowthFactor(state, site)));
  if (site.kind === 'monolith') parts.push(state.energy.running ? '正在供能' : '已停供',
    '碑旁余温 ' + percent(state.energy.warmth), '本碑滤料余量 ' + percent(site.filter));
  return parts.join(' · ');
}
function ballBearing(ball, person, closeDistance = 1) {
  const x = person.x - ball.x, z = person.z - ball.z;
  const distance = Math.hypot(x, z);
  if (distance < closeDistance) return '就在世界球身边';
  if (!ball.possessed) return '距世界球 ' + distance.toFixed(1);
  const right = -Math.cos(ball.heading) * x + Math.sin(ball.heading) * z;
  const forward = Math.sin(ball.heading) * x + Math.cos(ball.heading) * z;
  const bearing = ['前方', '右前', '右侧', '右后', '后方', '左后', '左侧', '左前'];
  const index = (Math.round(Math.atan2(right, forward) / (Math.PI / 4)) + bearing.length) % bearing.length;
  return '世界球' + bearing[index] + ' ' + distance.toFixed(1);
}
function element(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = tr(text);
  return node;
}
function action(text, run) {
  const button = element('button', 'c-button', text);
  button.type = 'button';
  button.addEventListener('click', run);
  return button;
}

// 图鉴: a collection book. One card per shape → outcome; a card stays covered until that
// combination has really been placed, then turns over with a small unlock animation.
function fieldNotebook(holder, count, bar, celebrate) {
  const cards = new Map();
  for (const [shape, label] of Object.entries(SHAPES)) {
    for (const kind of DISCOVERY_OUTCOMES[shape]) {
      const card = element('article', 'c-card c-locked');
      const art = element('div', 'c-card-art');
      art.append(element('span', 'c-card-icon', KIND_INFO[kind]?.[0] || ''), element('span', 'c-card-q', '?'));
      const from = element('small', 'c-card-from', SHAPE_ICON[shape] + ' ' + label + ' →');
      const name = element('b', 'c-card-name', '？？？');
      card.append(from, art, name);
      card.title = '还没发现：放一个' + label + '试试，换个地块或颜色会长出不同的东西';
      holder.append(card); cards.set(shape + '/' + kind, {card, name, shape, kind});
    }
  }
  const total = cards.size;
  let known = null, previous = null;
  return entries => {
    const signature = entries.join('|');
    if (signature === previous) return;
    const found = new Set(entries), additions = [];
    let completed = 0;
    for (const [code, item] of cards) {
      const open = found.has(code);
      if (open) completed++;
      if (open === !item.card.classList.contains('c-locked')) continue;
      item.card.classList.toggle('c-locked', !open);
      setText(item.name, open ? KINDS[item.kind].name : '？？？');
      item.card.title = open ? SHAPES[item.shape] + ' → ' + KINDS[item.kind].name + ' · 已发现' : '还没发现：放一个' + SHAPES[item.shape] + '试试，换个地块或颜色会长出不同的东西';
      if (open && known) {
        additions.push(item);
        item.card.classList.remove('c-unlock'); void item.card.offsetWidth; item.card.classList.add('c-unlock');
      }
    }
    setText(count, completed + ' / ' + total);
    bar.style.width = Math.round(100 * completed / total) + '%';
    if (additions.length) celebrate(additions.map(item => ({shape: SHAPES[item.shape], shapeIcon: SHAPE_ICON[item.shape],
      name: KINDS[item.kind].name, icon: KIND_INFO[item.kind]?.[0] || ''})), completed, total);
    known = found; previous = signature;
  };
}

function fieldMap(canvas, selected, read, pendingDrop, change, place) {
  const ctx = canvas.getContext('2d');
  const width = FIELD.right - FIELD.left, depth = FIELD.far - FIELD.near;
  canvas.style.setProperty('--field-aspect', width / depth);
  // A single pixels-per-unit scale drives the visible field, footprints and inverse pointer map.
  const project = (w, h) => {
    const scale = Math.min(w / width, h / depth);
    return {scale, left: (w - width * scale) / 2, top: (h - depth * scale) / 2};
  };
  const stamp = (x, z) => {
    selected.x = clamp(Math.round(x), FIELD.left + 1, FIELD.right - 1);
    selected.z = clamp(Math.round(z), FIELD.near + 1, FIELD.far - 1);
    change();
    paint();
  };
  const pointAt = event => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const {scale, left, top} = project(rect.width, rect.height);
    stamp(FIELD.left + (event.clientX - rect.left - left) / scale,
      FIELD.near + (event.clientY - rect.top - top) / scale);
  };
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);
    pointAt(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (canvas.hasPointerCapture(event.pointerId)) pointAt(event);
  });
  canvas.addEventListener('dblclick', event => { pointAt(event); place(); });
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); if (!event.repeat) place(); return; }
    const directions = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
    const d = directions[event.key];
    if (d) {
      event.preventDefault();
      stamp(selected.x + d[0] * FIELD.step, selected.z + d[1] * FIELD.step);
    }
  });
  function paint() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const {scale, left, top} = project(w, h);
    const px = x => left + (x - FIELD.left) * scale;
    const pz = z => top + (z - FIELD.near) * scale;
    const snapshot = read();
    ctx.strokeStyle = '#afbd9e';
    ctx.lineWidth = .7;
    ctx.beginPath();
    for (let i = FIELD.left + 4; i < FIELD.right; i += 4) { ctx.moveTo(px(i), 0); ctx.lineTo(px(i), h); }
    for (let i = FIELD.near + 4; i < FIELD.far; i += 4) { ctx.moveTo(0, pz(i)); ctx.lineTo(w, pz(i)); }
    ctx.stroke();
    ctx.strokeStyle = '#81745d';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left + .75, top + .75, width * scale - 1.5, depth * scale - 1.5);
    // Fog: only what is close to the world ball can be seen on the map.
    const sight = fogSight(snapshot), seen = item => !(sight < Infinity) || Math.hypot(item.x - snapshot.ball.x, item.z - snapshot.ball.z) - (item.radius || 0) <= sight;
    for (const item of snapshot.entities) {
      if (!seen(item)) continue;
      const x = px(item.x), y = pz(item.z);
      const [color, glyph] = MARK[item.kind] || MARK.ore;
      const kind = KINDS[item.kind], radius = item.radius * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = color; ctx.globalAlpha = .26;
      ctx.beginPath();
      if (kind.width && kind.depth) {
        ctx.rect(-kind.width * scale / 2, -kind.depth * scale / 2, kind.width * scale, kind.depth * scale);
      } else ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = .76; ctx.strokeStyle = color;
      ctx.lineWidth = .65; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.scale(radius * .13, radius * .13);
      ctx.fillStyle = color;
      ctx.beginPath();
      if (glyph === 'house') { ctx.moveTo(-5, 0); ctx.lineTo(0, -5); ctx.lineTo(5, 0); ctx.lineTo(4, 4); ctx.lineTo(-4, 4); }
      if (glyph === 'ore') { ctx.moveTo(0, -4); ctx.lineTo(4, 0); ctx.lineTo(0, 4); ctx.lineTo(-4, 0); }
      if (glyph === 'animal') ctx.ellipse(0, 0, 4, 2.5, -.45, 0, Math.PI * 2);
      if (glyph === 'tree') { ctx.moveTo(0, -5); ctx.lineTo(4, 3); ctx.lineTo(-4, 3); }
      if (glyph === 'farm') ctx.rect(-4, -3, 8, 6);
      if (glyph === 'monolith') { ctx.moveTo(0, -6); ctx.lineTo(3, -2); ctx.lineTo(2, 5); ctx.lineTo(-2, 5); ctx.lineTo(-3, -2); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#293d38';
    for (const resident of snapshot.residents) {
      if (!seen(resident)) continue;
      ctx.beginPath(); ctx.arc(px(resident.x), pz(resident.z), BODY_RADIUS.resident * scale, 0, Math.PI * 2); ctx.fill();
    }
    if (sight < Infinity) {
      ctx.save(); ctx.fillStyle = '#c7ccc4d9'; ctx.beginPath(); ctx.rect(0, 0, w, h);
      ctx.arc(px(snapshot.ball.x), pz(snapshot.ball.z), sight * scale, 0, Math.PI * 2, true); ctx.fill('evenodd');
      ctx.fillStyle = '#4b5650'; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillText('🌫 大雾：只看得清世界球附近', 8, 16); ctx.restore();
    }
    ctx.strokeStyle = '#00777a';
    const ballRadius = BODY_RADIUS.ball * scale;
    ctx.lineWidth = Math.min(2, ballRadius * .65);
    ctx.beginPath(); ctx.arc(px(snapshot.ball.x), pz(snapshot.ball.z), ballRadius - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
    const pending = pendingDrop();
    if (pending) {
      ctx.fillStyle = '#8f542e7f';
      ctx.fillRect(px(pending.x - pending.width / 2), pz(pending.z - pending.depth / 2), pending.width * scale, pending.depth * scale);
    }
    const x = px(selected.x), y = pz(selected.z);
    ctx.strokeStyle = '#b4472b';
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.moveTo(x - 12, y); ctx.lineTo(x - 5, y);
    ctx.moveTo(x + 5, y); ctx.lineTo(x + 12, y); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 5);
    ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 12); ctx.stroke();
  }
  return paint;
}

function explorerInput({view, owner, read, command, setView, notify, status, toggle, face, lockButton, lookButton, resetViewButton, lockBadge,
  interact, refresh, pet, jump, emote, onPause, onMute, controlIdle, putDown = () => {}}) {
  let driving = false, mouseWalk = false, hadLock = false, firstPerson = false, orbit = 0;
  let lookNatural = typeof localStorage === 'undefined' || localStorage.getItem('ucug_look_natural') !== '0';
  let yaw = 0, pitch = LENS.initialPitch;
  let press = null, holdTimer, lastAlive = -Infinity;
  const keys = new Set();
  const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
  const camera = () => setView({firstPerson, yaw, pitch, orbit});
  const locked = () => document.pointerLockElement === view;
  // Looking around is also input: it keeps the visitor in control without sending a command every frame.
  const alive = () => {
    if (!driving) return;
    const now = performance.now();
    if (now - lastAlive > 400) { lastAlive = now; command({type: 'keepalive'}); }
  };
  const frontFacing = () => Math.cos(orbit) < -.5;
  const labels = () => {
    toggle.setAttribute('aria-pressed', String(firstPerson));
    setText(toggle, firstPerson ? 'F 第三人称' : 'F 第一人称');
    toggle.title = firstPerson ? '切换到第三人称：从身后看世界球（F）' : '切换到第一人称：用世界球的眼睛看（F）';
    face.setAttribute('aria-pressed', String(frontFacing()));
    setText(face, frontFacing() ? 'C 背后' : 'C 正脸');
    face.disabled = firstPerson;
    lockButton.setAttribute('aria-pressed', String(locked()));
    setText(lockButton, locked() ? 'L 解锁' : 'L 锁定');
    if (lookButton) {
      lookButton.setAttribute('aria-pressed', String(lookNatural));
      setText(lookButton, lookNatural ? '👆 滑动：同向' : '👆 滑动：反向');
    }
    if (resetViewButton) setText(resetViewButton, '🎯 重置');
    lockBadge.hidden = !locked();
  };
  // Switching view never ends control; the same visitor keeps steering.
  const flip = () => { firstPerson = !firstPerson; labels(); camera(); alive(); };
  const swing = next => { orbit = next; labels(); camera(); alive(); };
  const toggleFace = () => { if (!firstPerson) swing(frontFacing() ? 0 : Math.PI); };
  const move = () => {
    if (!driving) return;
    const pressed = (...codes) => codes.some(k => keys.has(k)) ? 1 : 0;
    const forward = Math.max(Number(mouseWalk), pressed('KeyW', 'ArrowUp')) - pressed('KeyS', 'ArrowDown');
    const right = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft');
    const dx = Math.sin(yaw) * forward - Math.cos(yaw) * right;
    const dz = Math.cos(yaw) * forward + Math.sin(yaw) * right;
    const length = Math.max(1, Math.hypot(dx, dz));
    command({type: 'move', dx: dx / length, dz: dz / length, heading: yaw});
  };
  function release(message) {
    if (!driving) return;
    driving = false;
    clearTimeout(holdTimer); press = null;
    mouseWalk = false; keys.clear();
    command({type: 'release'});
    if (locked()) document.exitPointerLock();
    owner.classList.remove('c-driving');
    labels();
    if (message) status(message);
  }
  function enter() {
    if (driving) return true;
    const response = command({type: 'possess'});
    if (response?.ok === false) { notify(response.message); return false; }
    driving = true;
    orbit = 0; pitch = LENS.initialPitch;
    yaw = read().ball.heading || 0;
    camera();
    owner.classList.add('c-driving');
    view.focus({preventScroll: true});
    refresh();
    return true;
  }
  // The pointer is only hidden when the visitor asks for it (L or the button). Esc or L brings it back.
  function toggleLock() {
    if (locked()) { document.exitPointerLock(); return; }
    if (!enter() || !view.requestPointerLock) return;
    try { view.requestPointerLock()?.catch?.(() => {}); } catch {}
  }
  view.addEventListener('pointerdown', event => {
    if (event.target.closest?.('button, summary, details, .c-summary')) return;
    if (event.button === 2) {
      event.preventDefault(); pet(); alive(); return;
    }
    if (event.button !== 0 || press || !event.isPrimary) return;
    event.preventDefault();
    const canAct = driving;
    if (!enter()) return;
    press = {id: event.pointerId, x: event.clientX, y: event.clientY, drift: 0, canAct};
    if (event.pointerType !== 'mouse') view.setPointerCapture(event.pointerId);
    holdTimer = setTimeout(() => { if (press && driving && press.drift <= 6) { mouseWalk = true; move(); } }, 180);
  });
  view.addEventListener('contextmenu', event => event.preventDefault());
  const stopMouse = event => {
    if (!press || press.id !== event.pointerId || (event.type === 'pointerup' && event.button !== 0)) return;
    clearTimeout(holdTimer);
    const tap = press.canAct && !mouseWalk && press.drift <= 6 && event.type === 'pointerup';
    press = null;
    if (mouseWalk) { mouseWalk = false; move(); }
    if (tap && driving) interact();
  };
  const turn = event => {
    if (!driving || (!locked() && !press)) return;
    let dx = event.movementX, dy = event.movementY;
    if (event.pointerType !== 'mouse') {
      if (!press || press.id !== event.pointerId) return;
      dx = event.clientX - press.x; dy = event.clientY - press.y;
      press.x = event.clientX; press.y = event.clientY;
    }
    if (press) {
      press.drift += Math.hypot(dx, dy);
      // Dragging before the walk starts is a pure look-around.
      if (press.drift > 6 && !mouseWalk) { press.canAct = false; clearTimeout(holdTimer); }
    }
    const dragSign = lookNatural ? 1 : -1;
    yaw -= dx * LENS.sensitivity * dragSign;
    pitch = clamp(pitch - dy * LENS.sensitivity * dragSign, LENS.lowest, LENS.highest);
    camera(); move(); alive();
  };
  // Trackpad two-finger swipes (and Shift + mouse wheel) turn the camera, so the hand can rest.
  view.addEventListener('wheel', event => {
    if (event.ctrlKey || event.target.closest?.('.c-journal, .c-summary')) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
    let dx = event.deltaX * unit, dy = event.deltaY * unit;
    if (event.shiftKey && !dx) { dx = dy; dy = 0; }
    const wheelSign = lookNatural ? 1 : -1;
    if (driving) yaw += dx * LENS.wheel * wheelSign; else orbit += dx * LENS.wheel * wheelSign;
    pitch = clamp(pitch + dy * LENS.wheel * .6 * wheelSign, LENS.lowest, LENS.highest);
    labels(); camera(); move(); alive();
  }, {passive: false});
  const keyDown = event => {
    const target = event.target;
    if (target.closest?.('input, select, textarea, .c-rail')) return;
    if (event.code === 'Escape') { if (!hadLock) release('已结束操控，世界球恢复自主活动。'); return; }
    if (target.closest?.('button, summary') && ['Enter', 'Space'].includes(event.code)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const once = handler => { event.preventDefault(); if (!event.repeat) handler(); };
    switch (event.code) {
      case 'Enter': case 'ShiftRight': if (!driving) once(enter); else once(() => interact(0)); return;
      case 'KeyF': once(flip); return;
      case 'KeyV': once(resetView); return;
      case 'KeyC': once(toggleFace); return;
      case 'KeyL': once(toggleLock); return;
      case 'KeyP': once(onPause); return;
      case 'KeyM': once(onMute); return;
      // Space jumps (taking the ball if needed). R / right-click pet; G is the pom-pom key for USB HID boards.
      case 'Space': once(() => { if (driving || enter()) { jump(); alive(); } }); return;
      case 'KeyR': case 'KeyG': once(() => { pet(); alive(); }); return;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': case 'Digit6':
      case 'Numpad1': case 'Numpad2': case 'Numpad3': case 'Numpad4': case 'Numpad5': case 'Numpad6':
        once(() => { emote(EMOTE_KEYS[Number(event.code.at(-1)) - 1][0]); alive(); }); return;
      case 'KeyE': case 'KeyQ': case 'KeyT': if (driving) once(() => interact(ACTION_KEYS.findIndex(([code]) => code === event.code))); return;
      case 'KeyX': if (driving) once(() => { putDown(); alive(); }); return;
    }
    if (!movementKeys.has(event.code)) return;
    event.preventDefault();
    if (!driving && !enter()) return;
    if (!keys.has(event.code)) { keys.add(event.code); move(); }
  };
  const keyUp = event => { if (keys.delete(event.code)) move(); };
  const lockChange = () => {
    const now = locked();
    if (now && !driving) { document.exitPointerLock(); return; }
    if (!now && hadLock && driving) status('已取回鼠标，你仍在操控世界球。按住拖动画面或用触控板也能转视角。');
    hadLock = now;
    labels();
  };
  const onVisibility = () => { if (document.hidden) release(); };
  // Leaving the window only lets go of held keys; control then ends after the normal idle grace.
  const onBlur = () => { if (keys.size || mouseWalk) { keys.clear(); mouseWalk = false; move(); } };
  document.addEventListener('keydown', keyDown);
  toggle.addEventListener('click', flip);
  face.addEventListener('click', toggleFace);
  lockButton.addEventListener('click', toggleLock);
  const resetView = () => {
    orbit = 0; pitch = LENS.initialPitch; firstPerson = false;
    yaw = read().ball.heading || 0;
    labels(); camera(); alive();
  };
  resetViewButton?.addEventListener('click', resetView);
  lookButton?.addEventListener('click', () => {
    lookNatural = !lookNatural;
    try { localStorage.setItem('ucug_look_natural', lookNatural ? '1' : '0'); } catch {}
    labels();
  });
  document.addEventListener('pointerlockchange', lockChange);
  document.addEventListener('pointermove', turn);
  document.addEventListener('pointerup', stopMouse);
  document.addEventListener('pointercancel', stopMouse);
  document.addEventListener('keyup', keyUp);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('blur', onBlur);
  labels();
  return {
    enter,
    swing: delta => swing(orbit + delta),
    setOrbit: value => swing(value),
    // Turn the camera to look the way the world ball faces (used when the tutorial sets out a new scene).
    alignYaw: () => { orbit = 0; pitch = LENS.initialPitch; yaw = read().ball.heading || 0; camera(); labels(); },
    release: () => release(),
    setFirstPerson: on => { if (firstPerson !== !!on) flip(); },
    get firstPerson() { return firstPerson; },
    get orbit() { return orbit; },
    get driving() { return driving; },
    get walking() { return mouseWalk || keys.size > 0; },
    update: () => {
      const s = read();
      if (driving && s.ended) release();
      else if (driving && s.ball.possessed <= 0)
        release(controlIdle + ' 秒没有操作，世界球交还自动控制。点击画面或按 WASD 随时接手。');
    },
    dispose: () => {
      release();
      document.removeEventListener('keydown', keyDown);
      document.removeEventListener('pointerlockchange', lockChange);
      document.removeEventListener('pointermove', turn);
      document.removeEventListener('pointerup', stopMouse);
      document.removeEventListener('pointercancel', stopMouse);
      document.removeEventListener('keyup', keyUp);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    }
  };
}

export function createConsole({root, state, tech, command, openDisplay, setView,
  onMicrophone, onCamera, onCalibrate, onBackground, onRegisterMonolith, onClearMonolith, readMonolithStatus,
  isSoundOn, onSoundToggle, resetWorld, playSound = () => {}, setGuide = () => {},
  pendingDrop = () => null, readBallInteractions, readSuggestion = () => null, readGoal = () => null, buildingDetails = () => [], buildingInfo = () => null, readExhibit, onExhibit, inspectDrop,
  focusOn = () => {}, pointScreen = () => null}) {
  const read = typeof state === 'function' ? state : () => state;
  const frame = element('main', 'colony-console');
  frame.innerHTML = `
  <div id="explore" tabindex="0" role="region" aria-label="世界球探索镜头：点击画面或按 WASD 操控世界球">
    <div class="c-hud c-hud-top">
      <div class="c-hud-time"><div><strong data-id="round"></strong> <strong data-id="clock"></strong> <span data-id="season"></span></div>
        <progress data-id="round-progress" class="c-round-progress" aria-label="十个游戏日的进度"></progress></div>
      <details class="c-hud-mood c-stats" data-id="stats-panel" hidden>
        <summary aria-label="展开或收起：居民、温暖、心情、健康、存粮">状态 <span class="c-stats-caret" aria-hidden="true">▾</span></summary>
        <div class="c-stats-body">
          <div class="c-stat" data-stat="residents"><span class="c-stat-name">居民</span><span class="c-bar"><i data-id="stat-residents"></i></span><small data-id="stat-residents-num"></small></div>
          <div class="c-stat" data-stat="warm"><span class="c-stat-name">温暖</span><span class="c-bar"><i data-id="stat-warm"></i></span><small data-id="stat-warm-num"></small></div>
          <p class="c-stat-cause">冷：带它进团团屋或巨碑光圈</p>
          <div class="c-stat" data-stat="mood"><span class="c-stat-name">心情</span><span class="c-bar"><i data-id="stat-mood"></i></span><small data-id="stat-mood-num"></small></div>
          <div class="c-stat" data-stat="stock"><span class="c-stat-name">存粮</span><span class="c-bar"><i data-id="stat-stock"></i></span><small data-id="stat-stock-num"></small></div>
          <div class="c-stat c-stat-health" data-stat="health"><span class="c-stat-name">健康</span><span class="c-bar"><i data-id="stat-health"></i></span><small data-id="stat-health-num"></small></div>
          <p class="c-stat-cause">心情：陪它、送花会变好 · 存粮：公仓里的食物</p>
          <p class="c-stat-cause">健康：太低会生病；生病了护送它去暖和的地方</p>
        </div>
      </details>

      <div class="c-hud-know" data-id="know-chip" title="知识：小球在木工坊学习、你在工坊敲打、图鉴新发现、建成新建筑都会 +1。用来在「建造与经营 › 科技」里解锁新能力。">
        <span class="c-know-icon" aria-hidden="true">💡</span><span>知识 <b data-id="know-count"></b></span>
        <small data-id="know-hint"></small><span data-id="know-pop" class="c-know-pop" aria-hidden="true"></span></div>
      <details class="c-journal" data-id="journal"><summary>📜 世界日志 <span data-id="journal-latest"></span></summary><ol data-id="events"></ol></details>
      <section data-id="goal-panel" class="c-goal-panel" aria-label="本局目标" hidden>
        <div class="c-goal-head"><b data-id="goal-mode"></b><small data-id="goal-time"></small></div>
        <p data-id="goal-win" class="c-goal-win"></p>
        <div data-id="quest" class="c-quest" hidden></div>
        <div data-id="goal-bars" class="c-goal-bars"></div>
        <p data-id="goal-food" class="c-goal-food" hidden></p>
        <div data-id="emergency-box" class="c-emergency-box" hidden>
          <span data-id="em-timer" class="c-em-timer"></span><b data-id="em-title"></b>
          <p data-id="em-what"></p>
          <p data-id="em-todo" class="c-em-todo"></p>
          <p data-id="em-ritual" style="margin-top:6px;font-size:11.5px;color:#7a3b14;opacity:.92"></p>
          <button type="button" data-id="em-nav">📍 指引我去</button>
        </div>
        <p data-id="past-pill" class="c-past-pill" hidden></p>
        <ol data-id="past-list" class="c-past-list" hidden></ol>
        <p data-id="goal-now" class="c-goal-now"></p>
        <button type="button" data-id="continue-journey" class="c-continue-btn" hidden>继续探索</button>
        <button type="button" data-id="end-trip" class="c-end-trip" hidden>结束这一趟</button></section>
    </div>
      <button type="button" class="c-hud-fold" data-id="hud-fold" aria-pressed="false" title="收起 / 展开界面">⤡</button>
    <div class="c-hud c-toolbar" role="toolbar" aria-label="玩家工具">
      <button type="button" data-id="pause" class="c-tool">⏸ 暂停</button>
      <div class="c-speed" role="group" aria-label="世界速度" data-id="speed-steps"><span>速度</span></div>
      <button type="button" data-id="sound" class="c-tool" aria-pressed="true">🔊 音效</button>
      <button type="button" data-id="open-desk" class="c-tool">📦 投放</button>
      <button type="button" data-id="open-gallery" class="c-tool">🖼 小均图鉴</button>
      <button type="button" data-id="open-trail" class="c-tool">🎨 我的足迹画</button>
      <button type="button" data-id="open-guide" class="c-tool">📖 说明</button>
      <button type="button" data-id="open-manage" class="c-tool">🏗 建造与经营</button>
      <button type="button" data-id="open-a" class="c-tool c-display">🖥 展示屏 ↗</button>
    </div>
    <div data-id="pace-notice" class="c-pace-notice" role="status" hidden>
      <strong data-id="pace-title"></strong><span data-id="pace-text"></span>
      <button type="button" data-id="pace-stay">再慢一会儿</button></div>
    <div data-id="pause-veil" class="c-pause-veil" hidden><strong>⏸ 世界已暂停</strong><span>小球们原地等你。按 P 或点下面的按钮继续。</span>
      <button type="button" data-id="resume" class="c-primary">▶ 继续</button></div>
    <p data-id="lock-badge" class="c-lock-badge" hidden>🖱 鼠标已隐藏：直接移动鼠标就能转视角 · 按 Esc 或 L 取回鼠标</p>
    <p data-id="status" class="c-status" role="status" hidden></p>
    <div data-id="prompt" class="c-prompt" hidden aria-live="polite">
      <div data-id="prompt-action" class="c-prompt-action" role="group" aria-label="附近可以做的事" hidden></div>
      <p data-id="orb-reply" class="c-orb-reply" role="status" hidden></p>
      <p data-id="suggest" class="c-suggest" hidden></p>
      <button type="button" data-id="nav-cancel" class="c-nav-cancel" hidden>✕ 取消前往</button>
    </div>
    <button type="button" data-id="enter-bubble" class="c-enter-bubble" hidden title="看看这个建筑的状态"><span aria-hidden="true">🔍</span><span data-id="enter-label">详情</span></button>
    <section data-id="task-pop" class="c-task-pop" role="dialog" aria-label="任务" hidden>
      <button type="button" data-id="task-close" class="c-task-close" aria-label="关闭">✕</button>
      <small data-id="task-kicker"></small><h2 data-id="task-title"></h2>
      <p data-id="task-story" class="c-task-story"></p>
      <div class="c-task-progress"><span class="c-bar"><i data-id="task-bar"></i></span><b data-id="task-count"></b></div>
      <ol data-id="task-steps" class="c-task-steps"></ol>
      <div class="c-task-actions"><button type="button" data-id="task-guide" class="c-primary" hidden>📍 指引我去</button><button type="button" data-id="task-ok" class="c-primary">知道了</button></div>
    </section>
    <section data-id="achieve" class="c-achieve" role="dialog" aria-label="找到信物" hidden>
      <div class="c-achieve-card"><div class="c-achieve-rays" aria-hidden="true"></div>
        <small>✨ 找到信物</small><div data-id="achieve-icon" class="c-achieve-icon"></div>
        <h2 data-id="achieve-title"></h2><p data-id="achieve-text"></p>
        <div data-id="achieve-stars" class="c-achieve-stars"></div>
        <button type="button" data-id="achieve-ok" class="c-primary">收下信物 ›</button></div>
    </section>
    <div data-id="emote-dock" class="c-emote-dock">
      <p class="c-emote-label">表情 · 和附近小球互动 <button type="button" class="c-emote-fold" data-id="emote-fold" aria-expanded="true" title="收起 / 展开表情">▾</button></p>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><button type="button" data-id="pet" class="c-tool" style="padding:4px 10px;border-radius:999px;font-size:12.5px" title="抚摸附近小球（R）">🤚 抚摸</button></div>
      <div data-id="emotes" class="c-emotes" role="group" aria-label="表情 · 和附近小球互动（数字键 1–6）"></div>
      <p data-id="emote-want" class="c-emote-want-tip" hidden></p>
      <p data-id="emote-tip" class="c-emote-tip" hidden>按 1–6 或点这里，世界球会做表情。附近的小球各自反应，不一定都一样。</p>
    </div>
    <div data-id="orb-controls" class="c-orb-controls" hidden>
      <div class="c-orb-tools"><strong data-id="ball-status"></strong><span data-id="orb-guide"></span>
        <button type="button" data-id="take" class="c-primary">操控世界球</button>
      </div>
      <div class="c-camdock">
        <div class="c-camcluster" role="group" aria-label="镜头">
          <button type="button" data-id="lens" aria-pressed="false" title="切换第一／第三人称（F）"></button>
          <button type="button" data-id="face" aria-pressed="false" title="看正脸（C）"></button>
          <button type="button" data-id="orbit-left" aria-label="镜头向左绕" title="向左绕">⟲</button>
          <button type="button" data-id="orbit-right" aria-label="镜头向右绕" title="向右绕">⟳</button>
          <button type="button" data-id="lock" aria-pressed="false" title="锁定鼠标转视角（L）"></button>
          <button type="button" data-id="reset-view" title="重置为居中正背面视角（V）"></button>
          <button type="button" data-id="look-dir" aria-pressed="true" title="切换触控板/触屏滑动视角方向"></button>
        </div>
        <div class="c-actcluster" role="group" aria-label="动作">
          <button type="button" data-id="jump" title="跳（空格）">⤴ 跳</button>
          <button type="button" data-id="put-down" title="把手里的东西放在地上（X）" hidden>⬇ 放下 X</button>
        </div>
      </div>
      <p data-id="view-help" class="c-view-help"></p>
    </div>
    <div data-id="discovery-pop" class="c-discovery-pop" role="status" hidden></div>
    <aside data-id="building-panel" class="c-building-panel" role="dialog" aria-label="建筑详情" hidden>
      <div class="c-building-head"><h2 data-id="building-name"></h2><button type="button" data-id="building-close" class="c-building-close" aria-label="关闭">✕</button></div>
      <dl data-id="building-rows" class="c-building-rows"></dl>
      <p data-id="building-debuff" class="c-building-debuff" hidden></p>
      <p data-id="building-carry" class="c-building-carry"></p>
      <div data-id="building-actions" class="c-building-actions"></div>
      <details data-id="building-more" class="c-building-more"><summary>介绍 <small>（点开看它是做什么的）</small></summary>
        <p data-id="building-purpose" class="c-building-purpose"></p>
        <div data-id="building-notes" class="c-building-notes"></div></details>
    </aside>
    <div data-id="cutscene" class="c-cutscene" hidden>
      <div class="c-letterbox c-letterbox-top" aria-hidden="true"></div><div class="c-letterbox c-letterbox-bottom" aria-hidden="true"></div>
      <div class="c-cutscene-frame"><small data-id="cutscene-kicker">回忆</small><h2 data-id="cutscene-title"></h2>
        <canvas data-id="cutscene-canvas" class="c-cutscene-canvas" width="640" height="400" aria-hidden="true" hidden></canvas>
        <p data-id="cutscene-line" class="c-cutscene-line"></p><small data-id="cutscene-hint" class="c-cutscene-hint"></small></div>
      <button type="button" data-id="cutscene-skip" class="c-cutscene-skip" hidden>跳过</button>
    </div>
    <div data-id="frost" class="c-frost" aria-hidden="true" hidden></div>
    <div data-id="emergency-frame" class="c-emergency-frame" hidden aria-hidden="true"></div>
    <div data-id="gallery-modal" class="c-gallery-modal" role="dialog" aria-label="平均值小球图鉴" hidden>
      <div class="c-gallery-sheet">
        <div class="c-gallery-head"><h2 data-id="gallery-title">🖼 平均值小球图鉴</h2><button type="button" data-id="gallery-close" class="c-tool">✕ 关闭</button></div>
        <div class="c-gallery-hero">
          <img data-id="gallery-avg-img" alt="平均值小球">
          <div class="c-gallery-hero-txt">
            <h3 data-id="gallery-avg-name">小均 · 平均值小球（已解锁）</h3>
            <p data-id="gallery-avg-desc"></p>
          </div>
        </div>
        <div data-id="gallery-grid" class="c-gallery-grid"></div>
      </div>
    </div>
    <div data-id="frag-pop" class="c-frag-pop" role="dialog" hidden>
      <small data-id="frag-pop-kicker"></small>
      <h3 data-id="frag-pop-title"></h3>
      <img data-id="frag-pop-img" alt="">
      <p data-id="frag-pop-desc"></p>
      <div class="c-frag-pop-actions">
        <button type="button" data-id="frag-pop-gallery" class="c-tool">查看图鉴</button>
        <button type="button" data-id="frag-pop-ok" class="c-primary">收下 ›</button>
      </div>
    </div>
    <div data-id="center-pop" class="c-center-pop" role="status" aria-live="polite" hidden><strong data-id="center-pop-title"></strong><span data-id="center-pop-sub"></span></div>
    <div data-id="event-banner" class="c-event-banner" role="alert" aria-live="assertive"><strong data-id="event-banner-title"></strong><span data-id="event-banner-sub"></span></div>
    <div data-id="fogveil" class="c-fogveil" aria-hidden="true"></div>
    <section data-id="trail" class="c-summary c-trail" role="dialog" aria-label="我的足迹画" hidden>
      <div class="c-heading"><h2>我的足迹画</h2><button type="button" data-id="trail-close" class="c-button">✕ 关闭</button></div>
      <canvas data-id="trail-canvas" width="1200" height="800" aria-label="根据世界球走过的路生成的画"></canvas>
      <p data-id="trail-note" class="c-help"></p>
      <div class="c-trail-actions"><button type="button" data-id="trail-save" class="c-primary">保存为图片</button></div>
    </section>
    <div data-id="guide-modal" class="c-guide-modal" role="dialog" aria-label="玩法与说明" hidden>
      <div class="c-guide-card">
        <div class="c-guide-head"><h2 data-id="guide-title">📖 玩法与说明</h2><button type="button" data-id="guide-close" class="c-button">✕ 关闭</button></div>
        <div data-id="guide-body"></div>
      </div>
    </div>
    <section data-id="offer" class="c-summary c-offer" role="dialog" aria-label="可以在这里结束" hidden><small data-id="offer-kicker"></small><h2 data-id="offer-title"></h2><p data-id="offer-desc"></p>
      <p class="c-help" data-id="offer-help"></p>
      <div class="c-offer-actions"><button type="button" data-id="offer-stop" class="c-button">就到这里，看结局</button><button type="button" data-id="offer-stay" class="c-primary">留下来，再往上走</button></div></section>
    <button type="button" data-id="staff-link" class="c-staff-link" title="布展人员：连接本机摄像头或手机画面、标定桌面">布展</button>
    <div data-id="ending-anim" class="c-ending-anim" hidden><canvas data-id="ending-canvas"></canvas>
      <div class="c-ending-caption"><small>本局结局</small><h2 data-id="ending-anim-title"></h2></div></div>
    <section data-id="summary" class="c-summary" hidden><small>本局结局</small><h2 data-id="ending"></h2><p data-id="ending-desc" class="c-ending-main"></p><div data-id="ending-stories" class="c-ending-stories"></div><div data-id="ending-tags" class="c-ending-tags"></div><p data-id="summary-text" class="c-ending-sub"></p>
      <button type="button" data-id="summary-trail" class="c-button">看我的足迹画</button>
      <details data-id="records"><summary>各时节的生活记录</summary><ol data-id="chapter-log"></ol></details>
      <button type="button" data-id="reset" class="c-primary">重新开局</button></section>
  </div>
  <aside class="c-rail" data-id="drawer" aria-label="经营面板" hidden>
    <header class="c-mast"><div><h1 data-id="drawer-title">建造与经营</h1><p data-id="drawer-sub">打开时世界照常运行</p></div>
      <button type="button" data-id="close-drawer" class="c-display">✕ 收起</button></header>
    <nav data-id="tabs" class="c-tabs" aria-label="面板栏目"></nav>
    <div class="c-page-scroll">
      <section data-page="settle" class="c-settle">
        <div class="c-block c-winter-life">
          <small class="c-kicker" data-id="phase-kicker">当前世界</small>
          <div class="c-heading"><h2><span data-id="season-icon" class="c-season-icon" aria-hidden="true"></span><span data-id="phase-title"></span></h2><span data-id="phase-time"></span></div>
          <p data-id="phase-description" class="c-help"></p>
          <p data-id="season-help" class="c-term"></p>
          <p data-id="life-now" class="c-life-now"></p>
        </div>
        <div class="c-settle-grid">
        <div class="c-block"><h2>仓储与生产</h2>
          <p class="c-term"><b>仓储</b>＝岛中央公仓里现在存着的物资。世界球和居民采到的东西要送进公仓才算数。</p>
          <dl data-id="stock" class="c-stock"></dl>
          <h3 class="c-subhead">本局生产</h3><dl data-id="output" class="c-stock"></dl></div>
        <div class="c-block">
          <div class="c-heading"><h2>🗿 巨碑供能</h2><strong data-id="power-state"></strong></div>
          <p class="c-term"><b>供能巨碑</b>给聚落供暖：天冷时居民靠近它就会暖和、恢复体力。代价是运转时会排灰，落在附近的土地上，让果树和菜圃长得慢；用石料换碑底的滤料，可以截住一部分灰。</p>
          <dl class="c-conditions">
            <div><dt>❄️ 寒冷程度</dt><dd data-id="demand"></dd></div><div><dt>♨️ 碑旁余温</dt><dd data-id="warmth"></dd></div>
            <div><dt>🌫 污染累积</dt><dd data-id="pollution"></dd></div>
          </dl>
          <div data-id="power" class="c-choice" role="group" aria-label="巨碑供能方式"></div>
          <p data-id="power-effect" class="c-help"></p>
          <button type="button" class="c-site-link" data-id="inspect-crop"></button>
        </div>
        </div>
      </section>
      <section data-page="desk" hidden>
        <div class="c-block c-collection c-compact" data-id="discover-block"><div class="c-heading"><h2>📖 图鉴</h2><output data-id="discover-count" class="c-count"></output></div>
          <div class="c-collect-bar"><i data-id="discover-bar"></i></div>
          <p class="c-help c-help-tight">？卡＝还没发现。换地方或换颜色放下，会翻开新卡，知识 +1。</p>
          <div data-id="discoveries" class="c-cards"></div>
        </div>
        <div class="c-block c-collection c-compact" data-id="keepsakes-block" hidden><div class="c-heading"><h2>过往与信物</h2><output data-id="keepsakes-count" class="c-count"></output></div>
          <p class="c-help c-help-tight">每一局从六个小球的过往里抽三个。看完一段过往、捡起它的信物，这里就会记下它。</p>
          <ul data-id="keepsakes" class="c-keepsakes"></ul>
        </div>
        <div class="c-block"><div class="c-heading"><h2>📦 投放物件</h2><output data-id="coordinates" hidden></output></div>
          <p class="c-help">选物件 → 点地图放下。静置 3 秒后长成世界里的东西。</p>
          <div class="c-drop-legend" data-id="drop-legend" hidden></div>
          <div data-id="shapes" class="c-choice" role="group" aria-label="投放物件"></div>
          <canvas data-id="map" class="c-map" tabindex="0" aria-label="点选位置，双击放下；方向键选点，回车放下"></canvas>
          <p class="c-map-key"><span>十字为落点</span><span>紫色为巨碑</span><span>青环为世界球</span></p>
          <p data-id="site" class="c-site"></p>
          <button data-id="drop" class="c-button c-primary" type="button">在落点放下物品</button>
        </div>
      </section>
      <section data-page="guide" hidden>
        <div class="c-block"><h2>建筑与物件</h2>
          <p class="c-help">世界里每一种建筑和物件是做什么的，世界球能在那里做什么。</p>
          <div data-id="codex" class="c-codex"></div></div>
        <div class="c-block"><h2>📦 物资</h2><div data-id="codex-stock" class="c-codex"></div></div>
      </section>
      <section data-page="research" hidden><div class="c-block"><div class="c-heading"><h2>🔬 科技树</h2><strong data-id="knowledge"></strong></div>
        <p class="c-help">知识来自研究、建成建筑、制样和图鉴里的新发现。点「研究」永久解锁能力；标有「需先研究」的须按顺序解锁。</p>
        <div class="c-tech-sort" role="group" aria-label="科技排列方式"><span>排列：</span>
          <button type="button" data-id="tech-sort-line" aria-pressed="true">按路线</button>
          <button type="button" data-id="tech-sort-cost" aria-pressed="false">按知识</button></div>
        <div data-id="tech"></div></div></section>
      <section data-page="lives" hidden>
        <div class="c-block"><h2>居民分工：采集优先项</h2>
          <div data-id="priority" class="c-choice c-priority" role="group" aria-label="采集优先项"></div>
          <p class="c-help">居民会优先采这项，也会顾及体力和手头的货。</p>
        </div>
        <div class="c-block"><div class="c-heading"><h2>居民状态</h2><span data-id="population"></span></div>
        <div class="c-resident c-column-head"><span>居民及行动</span><span title="越长、越绿越开心；变红说明低落">心情</span><span>温暖</span><span>健康</span></div>
        <div data-id="residents"></div></div>
        <details data-id="deceased" class="c-block" hidden><summary data-id="deceased-label"></summary>
          <ul data-id="deceased-list"></ul></details></section>
      <section data-page="devices" hidden>
        <div class="c-block c-exhibit"><div class="c-heading"><h2>展场时钟</h2><output data-id="exhibit-state"></output></div>
          <div data-id="exhibit-modes" class="c-choice c-input-modes" role="group" aria-label="展场模拟输入"></div>
          <div data-id="presence-buttons" class="c-choice" role="group" aria-label="观众状态">
            <button type="button" data-id="approach">有人靠近</button><button type="button" data-id="depart">观众离开</button>
          </div>
          <div data-id="proximity-input" class="c-range" hidden>
            <label>接近程度 <input data-id="proximity" type="range" min="0" max="100" step="1"></label>
            <div class="c-range-scale"><span>远离桌面</span><output data-id="proximity-value"></output><span>靠近桌面</span></div>
          </div>
          <div data-id="speed-input" class="c-range" hidden>
            <label>每现实秒经过的世界分钟 <input data-id="set-speed" type="range" min="1" max="30" step=".1"></label>
            <div class="c-range-scale"><span>1 分钟</span><output data-id="manual-value"></output><span>30 分钟</span></div>
          </div>
          <p data-id="pace-detail" class="c-help"></p>
          <button type="button" data-id="exhibit-drop" class="c-exhibit-drop">模拟放下一件实物</button>
        </div>
        <div class="c-block"><h2>桌面摄像头</h2>
        <div class="c-actions"><button type="button" data-id="cam-local">本机摄像头</button><button type="button" data-id="cam-phone">手机画面</button><button type="button" data-id="cam-off">关闭摄像头</button></div>
        <div id="sensor-preview"></div><div class="c-actions"><button type="button" data-id="calibrate">标定桌面四角</button><button type="button" data-id="background">记下空桌面</button></div>
        <p class="c-help">沿桌面左上、右上、右下、左下点选四角，再清空桌面记录背景。</p>
      </div><div class="c-block"><div class="c-heading"><h2>巨碑物块</h2><output data-id="monolith-state"></output></div>
        <p class="c-help">记好空桌面后，点登记，只放入代表巨碑的样块。录取后拿走它。此后再把它放到空地上，静置三秒就会生成巨碑。</p>
        <div class="c-actions"><button type="button" data-id="register-monolith">登记物块</button><button type="button" data-id="clear-monolith">清除登记</button></div>
      </div><div class="c-block"><h2>环境声音</h2><button type="button" data-id="mic">开启／关闭麦克风</button>
      </div><div class="c-block"><div class="c-heading"><h2>🧶 实体毛球（抚摸）</h2><output data-id="pompom-state">未连接</output></div>
        <p class="c-help">三种接法任选其一：① USB 按键板／Makey Makey 等「键盘」设备：摸毛球时发送 G 键（或 R 键）即可（无需设置；Makey Makey 背面有 G 键插孔）。② Arduino 串口：点下面按钮选端口（Chrome／Edge），每次摸到时串口输出一行 <code>pet</code>。③ 局域网服务：向 <code>/pompom</code> 发送 POST 请求。</p>
        <div class="c-actions"><button type="button" data-id="pompom-serial">连接毛球（串口）</button><button type="button" data-id="pompom-test">测试一次抚摸</button></div>
      </div><div class="c-block"><h2>展示窗口</h2><div class="c-actions"><button type="button" data-id="full">全屏</button><button type="button" data-id="restart-now">重新开局</button></div><p class="c-help">此页只给布展人员使用。玩家界面不显示「装置」；用 ?operator=1 打开，或按 Ctrl+Shift+O 切换，?operator=0 关闭。</p></div></section>
    </div>
    </div>
    <p id="sensor-status" role="status" hidden></p>
  </aside>`;
  root.append(frame);
  const refs = Object.fromEntries(Array.from(frame.querySelectorAll('[data-id]'), n => [n.dataset.id, n]));
  const sel = {...FIELD.start};
  let shape = 'block', selectedPage = 'settle', feedbackTimer, orbReplyTimer;
  const showStatus = message => {
    if (!message) { refs.status.hidden = true; refs['orb-reply'].hidden = true; return; }
    setText(refs.status, message); refs.status.hidden = false;
    clearTimeout(feedbackTimer); feedbackTimer = setTimeout(() => { refs.status.hidden = true; }, 6000);
  };
  let discoveryTimer;
  const celebrate = (items, done, total) => {
    const pop = refs['discovery-pop'];
    const card = items[0];
    pop.replaceChildren(element('small', '', '图鉴新发现！'),
      element('strong', '', card.shapeIcon + ' ' + card.shape + ' → ' + card.icon + ' ' + card.name + (items.length > 1 ? ' 等 ' + items.length + ' 种' : '')),
      element('span', '', '已集齐 ' + done + ' / ' + total + ' · 知识 +' + items.length + (done < total ? ' · 换个地方或颜色再试试' : ' · 全部集齐！')));
    if (true) { pop.hidden = true; return; }
    clearTimeout(discoveryTimer); discoveryTimer = setTimeout(() => { pop.hidden = true; }, 4800);
    playSound('discover');
    setText(refs['open-desk'], '📦 投放');
  };
  const updateNotebookCards = fieldNotebook(refs.discoveries, refs['discover-count'], refs['discover-bar'], celebrate);
  const updateNotebook = entries => {
    updateNotebookCards(entries);
    const total = Object.values(DISCOVERY_OUTCOMES).reduce((sum, list) => sum + list.length, 0);
    setText(refs['open-desk'], '📦 投放');
  };
  const send = action => {
    if (read().ended && action.type !== 'drop') return;
    const response = command(action);
    showStatus(response?.message);
    update();
    return response;
  };
  const tabs = {}, pageScroll = frame.querySelector('.c-page-scroll');
  let shotOverride = null;
  let operator = operatorMode();
  // The drawer has two modes: 投放 alone, or the 建造与经营 side game with its own tabs.
  const select = name => {
    selectedPage = name;
    for (const part of frame.querySelectorAll('[data-page]')) part.hidden = part.dataset.page !== name;
    frame.querySelector('#sensor-status').hidden = name !== 'devices';
    for (const [key, tab] of Object.entries(tabs)) tab.setAttribute('aria-pressed', String(key === name));
    const desk = name === 'desk', solo = SOLO[name];
    refs.tabs.hidden = !!solo;
    setText(refs['drawer-title'], solo ? solo[0] : '🏗 建造与经营');
    setText(refs['drawer-sub'], solo ? solo[1] : '打开时世界照常运行');
    refs['open-desk'].setAttribute('aria-pressed', String(!refs.drawer.hidden && desk));
    refs['open-manage'].setAttribute('aria-pressed', String(!refs.drawer.hidden && !solo));
    pageScroll.scrollTop = 0;
    update();
  };
  const openDrawer = name => {
    const group = n => SOLO[n] ? n : 'manage';
    if (!refs.drawer.hidden && group(name) === group(selectedPage)) { closeDrawer(); return; }
    refs.drawer.hidden = false; frame.classList.add('c-drawer-open');
    select(name === 'manage' ? (SOLO[selectedPage] ? 'settle' : selectedPage) : name);
  };
  const closeDrawer = () => {
    refs.drawer.hidden = true; frame.classList.remove('c-drawer-open');
    refs['open-desk'].setAttribute('aria-pressed', 'false'); refs['open-manage'].setAttribute('aria-pressed', 'false');
    view.focus({preventScroll: true});
  };
  const showTabs = () => {
    frame.classList.toggle('c-operator', operator);
    if (!operator && selectedPage === 'devices' && !refs.drawer.hidden) closeDrawer();
  };
  for (const [id, label] of Object.entries(SECTIONS)) {
    tabs[id] = action(label, () => select(id)); tabs[id].dataset.id = 'tab-' + id;
    tabs[id].setAttribute('aria-pressed', String(id === selectedPage));
    refs.tabs.append(tabs[id]);
  }
  showTabs();
  refs['open-desk'].addEventListener('click', () => openDrawer('desk'));
  refs['open-manage'].addEventListener('click', () => openDrawer('manage'));
  refs['close-drawer'].addEventListener('click', closeDrawer);
  const operatorKey = event => {
    if (!(event.ctrlKey && event.shiftKey && event.code === 'KeyO')) return;
    event.preventDefault(); operator = !operator;
    try { localStorage.setItem(OPERATOR_KEY, operator ? 'on' : 'off'); } catch {}
    showTabs(); showStatus(operator ? '已打开布展「装置」页（只给工作人员）。' : '已关闭「装置」页。');
    if (operator && (refs.drawer.hidden || selectedPage !== 'devices')) openDrawer('devices');
  };
  document.addEventListener('keydown', operatorKey);
  // 建筑与物件: what every building and object is for, as a tidy card grid.
  const codexCard = (icon, name, rows) => {
    const card = element('article', 'c-codex-card');
    const head = element('div', 'c-codex-head'); head.append(element('span', 'c-icon', icon), element('b', '', name));
    card.append(head);
    for (const [tag, text] of rows) { const p = element('p'); p.append(element('span', 'c-codex-tag', tag), text); card.append(p); }
    return card;
  };
  // Round 14: a small 「前往」 on each kind. It leads to the nearest one of that kind; only then the dotted route shows.
  const goButton = kind => {
    const btn = element('button', 'c-go', '🧭 前往'); btn.type = 'button'; btn.dataset.id = 'go-' + kind;
    btn.title = '带你去最近的' + (kind === 'commons' ? '公仓' : KINDS[kind].name) + '（地上出现光点路线，到了就收起）';
    btn.addEventListener('click', () => {
      const s = read();
      const exists = kind === 'commons' || s.entities.some(e => e.kind === kind);
      if (!exists) { showStatus('岛上现在没有' + KINDS[kind].name + '。'); return; }
      command({type: 'nav', kind}); closeDrawer?.(); update();
    });
    return btn;
  };
  for (const [kind, [icon, use, ball]] of Object.entries(KIND_INFO)) {
    const card = codexCard(icon, KINDS[kind].name, [['用途', use], ['世界球', ball]]);
    card.querySelector('.c-codex-head').append(goButton(kind));
    refs.codex.append(card);
  }
  {
    const card = codexCard('🧺', '公仓', [['用途', '大家的东西都存在岛中央的公仓；也能从这里取出来用']]);
    card.querySelector('.c-codex-head').append(goButton('commons'));
    refs.codex.append(card);
  }
  for (const [kind, icon] of Object.entries(STOCK_ICON)) {
    refs['codex-stock'].append(codexCard(icon, STOCK[kind], [['用途', STOCK_INFO[kind]]]));
  }
  // 我的足迹画: the keepsake painting of the path walked while a person steered the world ball.
  let trailKey = '', trailShownFor = null;
  function showTrail() {
    const s = read(), walk = s.walk;
    const en = isEn();
    const key = [walk?.seed, walk?.pts?.length, walk?.marks?.length, s.round, s.ended ? s.ending?.id : 'memory', en ? 'en' : 'zh'].join(':');
    if (key !== trailKey) {
      trailKey = key;
      const today = new Date();
      const story = {};
      for (const def of PASTS) { const r = [...(s.residents || []), ...(s.deceased || [])].find(x => x.name === def.who);
        story[def.id] = {who: def.who, item: def.item, icon: {naituan: '🔔', xiaowu: '🏮', taotao: '🌱', doudou: '💡', dengxin: '👒', baizhi: '🗿'}[def.id], color: r?.color ?? 0xf2e6c9}; }
      const dateStr = en
        ? today.toLocaleDateString('en-US', {year: 'numeric', month: 'short', day: 'numeric'})
        : today.getFullYear() + ' 年 ' + (today.getMonth() + 1) + ' 月 ' + today.getDate() + ' 日';
      paintTrail(refs['trail-canvas'], walk, {story, note: '第 ' + (s.round || 1) + ' 轮', season: s.season, ending: s.ended ? (s.ending?.id || 'memory') : 'memory',
        date: dateStr});
    }
    const info = trailSummary(walk);
    setText(refs['trail-note'], info.points < 2
      ? '你操控世界球走过的路会留在这里。自动走路不会计入。'
      : '只记录你亲手操控世界球走过的路。线的颜色是那时小球们的心情（红＝低落，绿＝开心），底色随季节变化；花开在路上长花或送花的地方，圆环是做过事的地方；彩色圆点是你帮过的小球（它自己的颜色），信物图标是你看过过往的地方。每一局的画都不一样。');
    refs.trail.hidden = false;
  }
  const hideTrail = () => { refs.trail.hidden = true; view.focus({preventScroll: true}); };
  refs['open-trail'].addEventListener('click', () => refs.trail.hidden ? showTrail() : hideTrail());
  refs['trail-close'].addEventListener('click', hideTrail);
  // ── Round 38: Average Ball Gallery & Visitor Sketch Fragment Popups ──
  let avgUnlockedForRun = null, lastFragShownSeq = 0;
  function showFragPop({kicker, title, img, desc, showGalleryBtn = true}) {
    const el = refs['frag-pop']; if (!el) return;
    setText(refs['frag-pop-kicker'], kicker);
    setText(refs['frag-pop-title'], title);
    refs['frag-pop-img'].src = img;
    setText(refs['frag-pop-desc'], desc);
    if (refs['frag-pop-gallery']) refs['frag-pop-gallery'].hidden = !showGalleryBtn;
    el.hidden = false;
  }
  function hideFragPop() { if (refs['frag-pop']) refs['frag-pop'].hidden = true; }
  function renderGallery() {
    const s = read(), en = isEn(), col = new Set(s.gallery?.collected || []);
    setText(refs['gallery-title'], en ? `🖼 Average Ball Gallery (${1 + col.size}/11)` : `🖼 平均值小球图鉴（${1 + col.size}/11）`);
    refs['gallery-avg-img'].src = AVERAGE_BALL_ART;
    setText(refs['gallery-avg-name'], en ? 'Average · The Averaged Little Ball (Unlocked)' : '小均 · 平均值小球（已解锁）');
    setText(refs['gallery-avg-desc'], en
      ? `Born by averaging 10 little balls drawn by visitors after experiencing this world — blending everyone's different moods and brushstrokes into one gentle creature. Find its 10 origin fragments hidden around the island or dropped via 📦 Drop (${col.size}/10 found).`
      : `由 10 位观众在展览体验后各自画下的小球融合而成的「平均值小球」——装着大家不同的心情与笔触。在地图角落探索，或使用「📦 投放」功能，就能逐步收集构成它的 10 张画作碎片（已收集 ${col.size}/10）。`);
    refs['gallery-grid'].replaceChildren(...VISITOR_FRAGMENTS.map(f => {
      const got = col.has(f.id);
      const card = document.createElement('div');
      card.className = 'c-frag-card' + (got ? '' : ' c-locked');
      if (got) {
        card.innerHTML = `<img src="${f.img}" alt=""><b>#${f.num} ${en ? f.enTitle : f.title}</b><small>${en ? f.enTrait : f.trait}</small>`;
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => {
          refs['gallery-modal'].hidden = true;
          showFragPop({
            kicker: en ? `Fragment #${f.num} / 10` : `画作碎片 #${f.num} / 10`,
            title: en ? f.enTitle : f.title,
            img: f.img,
            desc: en ? `Contributed trait: ${f.enTrait}` : `为平均值小球贡献了特征：${f.trait}`,
            showGalleryBtn: true
          });
        });
      } else {
        card.innerHTML = `<div class="c-frag-q">？</div><b>${en ? `Fragment #${f.num}` : `未发现碎片 #${f.num}`}</b><small>${en ? 'Hidden on island or via Drop' : '藏在岛上角落或通过投放获得'}</small>`;
      }
      return card;
    }));
  }
  function openGallery() { hideFragPop(); renderGallery(); if (refs['gallery-modal']) refs['gallery-modal'].hidden = false; }
  refs['open-gallery']?.addEventListener('click', openGallery);
  refs['gallery-close']?.addEventListener('click', () => { if (refs['gallery-modal']) refs['gallery-modal'].hidden = true; });
  refs['gallery-modal']?.addEventListener('click', e => { if (e.target === refs['gallery-modal']) refs['gallery-modal'].hidden = true; });
  refs['frag-pop-ok']?.addEventListener('click', hideFragPop);
  refs['frag-pop-gallery']?.addEventListener('click', openGallery);
  refs['summary-trail'].addEventListener('click', showTrail);
  refs['trail-save'].addEventListener('click', () => {
    refs['trail-canvas'].toBlob(blob => {
      if (!blob) { showStatus('这一幅暂时没能保存成图片。'); return; }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob); link.download = '世界球足迹画-' + (((read().walk?.seed || 0) >>> 0).toString(36)) + '.png';
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      showStatus('已保存为 PNG。');
    }, 'image/png');
  });
  document.addEventListener('keydown', trailKeys, true);
  function trailKeys(event) { if (event.code === 'Escape' && !refs.trail.hidden) { event.preventDefault(); event.stopImmediatePropagation(); hideTrail(); } }
  // Speed steps the visitor can choose; 自动 keeps the exhibition's own slow-down / speed-up curve.
  const speedButtons = SPEEDS.map(([rate, label]) => {
    const btn = action(label, () => {
      onExhibit({type: 'playerSpeed', rate});
      showStatus(rate === null ? '速度：自动（有人操作时放慢，空闲后加速；松手后世界球会交还）'
        : '速度：' + label + '（锁定这一档；世界球一直由你操控）');
      update();
    });
    btn.className = 'c-tool'; refs['speed-steps'].append(btn); return {rate, btn};
  });
  refs['pace-stay'].addEventListener('click', () => { onExhibit({type: 'nudge'}); update(); });
  // Round 18: 取消前往 folds the route at once (no stale cached route for a few hundred ms) and resets the 指引 card.
  refs['nav-cancel'].addEventListener('click', () => { command({type: 'nav', kind: null}); suggestion = null; suggestedAt = -Infinity; setGuide(null); pastKey = ''; update(); });
  refs['enter-bubble'].addEventListener('click', () => { openBuildingPanel(); view.focus({preventScroll: true}); });
  refs['building-close'].addEventListener('click', () => { closeBuildingPanel(); view.focus({preventScroll: true}); });
  refs['end-trip'].addEventListener('click', () => { command({type: 'endTrip'}); update(); });
  refs['continue-journey'].addEventListener('click', () => { command({type: 'continueJourney'}); update(); });
  const isEn = () => (typeof window !== 'undefined' && (window.UCUG_LANG || localStorage.getItem('ucug_lang'))) === 'en';
  function applyLang() {
    const en = isEn();
    setText(refs.pause, en ? '⏸ Pause' : '⏸ 暂停');
    if (refs.sound) refs.sound.hidden = true;
    setText(refs['open-desk'], en ? '📦 Drop' : '📦 投放');
    setText(refs['open-trail'], en ? '🎨 Trail Art' : '🎨 我的足迹画');
    if (refs['frag-pop-ok']) setText(refs['frag-pop-ok'], en ? 'Got it ›' : '收下 ›');
    if (refs['frag-pop-gallery']) setText(refs['frag-pop-gallery'], en ? 'Open Gallery' : '查看图鉴');
    if (refs['gallery-close']) setText(refs['gallery-close'], en ? '✕ Close' : '✕ 关闭');
    setText(refs['open-guide'], en ? '📖 Guide' : '📖 说明');
    setText(refs['nav-cancel'], en ? '✕ Cancel Guide' : '✕ 取消前往');
    setText(refs.take, en ? 'Control World Orb' : '操控世界球');
    setText(refs.jump, en ? '⤴ Jump' : '⤴ 跳');
    setText(refs.pet, en ? '🤚 Pet' : '🤚 抚摸');
    setText(refs['put-down'], en ? '⬇ Drop X' : '⬇ 放下 X');
    setText(refs.resume, en ? '▶ Resume' : '▶ 继续');
    setText(refs['achieve-ok'], en ? 'Keep It ›' : '收下信物 ›');
    const emLabel = root.querySelector('.c-emote-label');
    if (emLabel && emLabel.firstChild) emLabel.firstChild.textContent = en ? 'Emotes · Interact nearby ' : '表情 · 和附近小球互动 ';
    const emTip = refs['emote-tip'];
    if (emTip) setText(emTip, en ? 'Press 1–6 or click to emote. Nearby balls react in their own way.' : '按 1–6 或点这里，世界球会做表情。附近的小球各自反应，不一定都一样。');
    const jSum = root.querySelector('[data-id="journal"] > summary');
    if (jSum && jSum.firstChild) jSum.firstChild.textContent = en ? '📜 World Log ' : '📜 世界日志 ';
    const pvStrong = root.querySelector('[data-id="pause-veil"] > strong');
    const pvSpan = root.querySelector('[data-id="pause-veil"] > span');
    if (pvStrong) pvStrong.textContent = en ? '⏸ Paused' : '⏸ 世界已暂停';
    if (pvSpan) pvSpan.textContent = en ? 'The balls are waiting. Press P or Resume to continue.' : '小球们原地等你。按 P 或点下面的按钮继续。';
    const trH2 = root.querySelector('[data-id="trail"] h2');
    if (trH2) trH2.textContent = en ? 'My Trail Art' : '我的足迹画';
    const sumSmall = root.querySelector('[data-id="summary"] > small');
    if (sumSmall) sumSmall.textContent = en ? 'Ending' : '本局结局';
    const eaSmall = root.querySelector('.c-ending-caption > small');
    if (eaSmall) eaSmall.textContent = en ? 'Ending' : '本局结局';
    const recSum = root.querySelector('[data-id="records"] > summary');
    if (recSum) recSum.textContent = en ? 'Season Records' : '各时节的生活记录';
    const achSmall = root.querySelector('[data-id="achieve"] small');
    if (achSmall) achSmall.textContent = en ? '✨ Keepsake Found' : '✨ 找到信物';
    const deskH2 = root.querySelector('[data-page="desk"] .c-block:last-child h2');
    const deskHelp = root.querySelector('[data-page="desk"] .c-block:last-child > .c-help');
    const mapKey = root.querySelector('.c-map-key');
    if (deskH2) deskH2.textContent = en ? '📦 Drop Objects' : '📦 投放物件';
    if (deskHelp) deskHelp.textContent = en ? 'Pick a shape → click the map to place. It grows in 3s.' : '选物件 → 点地图放下。静置 3 秒后长成世界里的东西。';
    if (mapKey) mapKey.innerHTML = en ? '<span>Cross: Target</span><span>Purple: Monolith</span><span>Cyan: You</span>' : '<span>十字为落点</span><span>紫色为巨碑</span><span>青环为世界球</span>';
    refs.shapes?.querySelectorAll('button').forEach(b => {
      const sid = b.dataset.shape;
      if (sid && SHAPES[sid]) b.textContent = SHAPE_ICON[sid] + ' ' + (en ? SHAPES_EN[sid] : SHAPES[sid]);
    });
    refs.emotes?.querySelectorAll('button').forEach(b => {
      const k = b.dataset.emote;
      if (k && EMOTES[k]) {
        const idx = EMOTE_KEYS.findIndex(([ek]) => ek === k) + 1;
        const t = (en ? tr(EMOTES[k]) : EMOTES[k]) + (en ? ' (' + idx + ')' : '（' + idx + '）');
        b.title = t; b.setAttribute('aria-label', t);
      }
    });
    if (refs['reset-view']) setText(refs['reset-view'], en ? '🎯 Reset' : '🎯 重置');
    setText(refs['guide-title'], en ? '📖 Guide' : '📖 说明');
    setText(refs['guide-close'], en ? '✕ Close' : '✕ 关闭');
    setText(refs['close-drawer'], en ? '✕ Close' : '✕ 收起');
    setText(refs['drawer-title'], en ? 'Drop Objects' : '投放物件');
    setText(refs['drawer-sub'], en ? 'The world stays live while open' : '打开时世界照常运行');
    setText(refs.drop, en ? 'Place at Marker' : '在落点放下物品');
    setText(refs['trail-close'], en ? '✕ Close' : '✕ 关闭');
    setText(refs['trail-save'], en ? 'Save Image' : '保存为图片');
    setText(refs['summary-trail'], en ? 'View My Trail Art' : '看我的足迹画');
    setText(refs.reset, en ? 'Play Again' : '重新开局');
    setText(refs['cutscene-kicker'], en ? 'Memory' : '回忆');
    setText(refs['cutscene-skip'], en ? 'Skip' : '跳过');
    setText(refs['task-ok'], en ? 'Got it' : '知道了');
    const helpBtn = root.querySelector('[data-id="help"]');
    if (helpBtn) setText(helpBtn, en ? '↺ Restart / Tutorial' : '↺ 重玩 / 教程');
    if (refs['drop-legend']) {
      refs['drop-legend'].innerHTML = en ? (
        '<b>What Each Shape Grows Into (3s):</b><br>' +
        '● <b>Circle</b> → 🍎 Fruit Tree / 🥬 Garden / 🐾 Moss Critter (Wood &amp; Food)<br>' +
        '▬ <b>Bar</b> → 🔨 Workshop / ⛏ Ore Ridge (Stone &amp; Fog Lantern)<br>' +
        '■ <b>Block</b> → 🏠 Cozy House (Rest, Warmth &amp; Safe Shelter)<br>' +
        '▲ <b>Monolith</b> → 🗿 Energy Monolith (Warm Ring &amp; Fog Sweep)'
      ) : (
        '<b>投放形状说明（静置 3 秒长成）：</b><br>' +
        '● <b>圆形</b> → 🍎 果树 / 🥬 菜圃 / 🐾 苔兽（木料与食物）<br>' +
        '▬ <b>长条</b> → 🔨 木工坊 / ⛏ 矿脊（石料与制作雾灯）<br>' +
        '■ <b>方块</b> → 🏠 团团屋（休息、取暖、治病与回家避难）<br>' +
        '▲ <b>巨碑</b> → 🗿 供能巨碑（点亮暖圈、扫雾，运转会落灰）'
      );
    }
    if (refs['guide-body']) {
      refs['guide-body'].innerHTML = en ? `
        <div class="c-guide-sec"><h3>🏠 Buildings &amp; Landmarks</h3>
          <div class="c-guide-grid">
            <div class="c-guide-item"><b>🏠 Cozy House</b>Shelter for rest, warmth, and recovery. Lead lost or sick balls inside to keep them safe.</div>
            <div class="c-guide-item"><b>🗿 Monolith</b>Spend 1 Wood to light a warm ring, or press E in fog to sweep it away. Leaves soft ash over time.</div>
            <div class="c-guide-item"><b>🔨 Workshop</b>Spend 2 Wood + 1 Stone once to craft the permanent Fog Lantern skill.</div>
            <div class="c-guide-item"><b>🥬 Garden · 🍎 Tree · ⛏ Ridge</b>Provide Food, Wood &amp; Fruit, and Stone. Water the Garden when drought strikes.</div>
            <div class="c-guide-item"><b>📦 Commons (Center)</b>Shared island storage — drop off or pick up Wood, Stone, and Food anytime.</div>
          </div>
        </div>
        <div class="c-guide-sec" style="margin-top:20px;padding-top:16px"><h3>⚠ 5 Emergency Events (1 at a Time · 90s Limit · Shapes Ending)</h3>
          <div class="c-guide-grid">
            <div class="c-guide-item"><b>🌫 Sudden Fog</b>Find the lost ball and lead it inside a Cozy House, or sweep the fog at the Monolith.</div>
            <div class="c-guide-item"><b>❄ Cold Snap</b>Light the Monolith with 1 Wood, or escort the shivering ball into a Cozy House.</div>
            <div class="c-guide-item"><b>💨 Ash Sickness</b>Monolith dust made a ball sick — press E to escort it indoors to rest.</div>
            <div class="c-guide-item"><b>⚡ Lightning Strike</b>Walk to the damaged building and press E to repair it yourself.</div>
            <div class="c-guide-item"><b>☀ Garden Drought</b>Walk to any Garden and press E to water and revive the crops.</div>
            <div class="c-guide-item"><b>✨ Resonance Light (2× / Run)</b>During any crisis, perform any Emote (1–6) then Jump twice (Space) to emit a calming ring of light. Using this shortcut may bring the next crisis sooner.</div>
            <div class="c-guide-item"><b>🧹 Depleted Resources &amp; 📦 Drop</b>Trees, Ore Ridges, and Gardens empty after 2 harvests. Walk near and press E to clear them, then open 📦 Drop (● Circle for trees/gardens, ▬ Bar for ore) to grow fresh ones.</div>
          </div>
        </div>
        <div class="c-guide-sec" style="margin-top:20px;padding-top:16px"><h3>🎬 Endings &amp; Epilogue Tags</h3>
          <div class="c-guide-grid">
            <div class="c-guide-item"><b>Passerby</b>Leave with 0 stories completed.</div>
            <div class="c-guide-item"><b>Halfway There</b>Complete 1–2 stories before ending the trip.</div>
            <div class="c-guide-item"><b>Keeper of Memories</b>Finish all 3 stories and collect their keepsakes.</div>
            <div class="c-guide-item"><b>One Big Family</b>All 3 stories complete, all 6 balls healthy and cheerful (≥ 55% mood).</div>
            <div class="c-guide-item"><b>Crisis Epilogue Tags</b>Solving every crisis earns <i>Island Guardian</i>; missing one leaves marks in the ending (e.g. <i>Scarred Roof</i>, <i>Parched Soil</i>, <i>Lost in the Mist</i>).</div>
          </div>
        </div>` : `
        <div class="c-guide-sec"><h3>🏠 建筑与物件</h3>
          <div class="c-guide-grid">
            <div class="c-guide-item"><b>🏠 团团屋</b>小球睡觉、避寒、生病休息的地方；大雾里迷路的小球也要带进团团屋里才算安全回家。</div>
            <div class="c-guide-item"><b>🗿 供能巨碑</b>拿 1 份木料点亮暖圈；大雾时按 E「扫雾」（结果随机）。运转时会留下淡淡的落灰。</div>
            <div class="c-guide-item"><b>🔨 木工坊</b>收集 2 木料 + 1 石料可一次性制作永久技能「雾灯」，大雾里视野更远、扫雾更准。</div>
            <div class="c-guide-item"><b>🥬 菜圃 · 🍎 果树 · ⛏ 矿脊</b>分别产出食物、木料与果子、石料；菜圃干旱时按 E 浇水救活。</div>
            <div class="c-guide-item"><b>📦 公仓（岛中央）</b>大家的公共仓库，抱着物资走过去按 E 入库，也可以直接取用。</div>
          </div>
        </div>
        <div class="c-guide-sec" style="margin-top:20px;padding-top:16px"><h3>⚠ 5 种突发紧急事件（每次只来 1 个 · 限时 90 秒 · 影响结局）</h3>
          <div class="c-guide-grid">
            <div class="c-guide-item"><b>🌫 大雾突袭</b>找到迷路小球按 E「带回家」一直带进团团屋，或去巨碑按 E 扫雾。</div>
            <div class="c-guide-item"><b>❄ 寒流突袭</b>拿 1 份木料点亮巨碑，或按 E 把冷得发抖的小球带进团团屋。</div>
            <div class="c-guide-item"><b>💨 落灰引发感染</b>巨碑落灰呛到小球生病了，按 E 带它回团团屋休息就会好。</div>
            <div class="c-guide-item"><b>⚡ 雷雨劈坏建筑</b>走到被闪电劈坏的建筑旁按 E 修好它（小球不会替你修）。</div>
            <div class="c-guide-item"><b>☀ 菜圃干旱告急</b>走到任意菜圃旁按 E「浇水」救活它并恢复收成。</div>
            <div class="c-guide-item"><b>✨ 共鸣暖光（每局限 2 次）</b>突发危机时，先做任意表情（按 1–6）再连跳 2 下（空格），可释放暖光暂缓当前危机；但下一次危机可能会来得稍快一些。</div>
            <div class="c-guide-item"><b>🧹 资源采空与「📦 投放」</b>果树、矿脊、菜圃采集 2 次后会采空；走近按 E（或点底部按钮）即可拆除，再点右上角「📦 投放」放 ● 圆形（种新树/菜圃）或 ▬ 长条（开新矿脊），静置 3 秒就会长出新的。</div>
          </div>
        </div>
        <div class="c-guide-sec" style="margin-top:20px;padding-top:16px"><h3>🎬 全部 4 种结局与危机关键词</h3>
          <div class="c-guide-grid">
            <div class="c-guide-item"><b>过路人</b>0 个故事完成就点「结束这一趟」。</div>
            <div class="c-guide-item"><b>走了一半的路</b>完成 1–2 个故事后离开。</div>
            <div class="c-guide-item"><b>看见了他们的过往</b>全部 3 个故事都听完并收下信物。</div>
            <div class="c-guide-item"><b>一家人（最佳结局）</b>3 个故事全部完成，6 个小球平平安安且平均心情 ≥ 55%。</div>
            <div class="c-guide-item"><b>突发事件结局印记</b>全部化解获得「岛屿守护者」；超时未处理会在结局留下印记（如「破损的屋檐」「干裂的菜地」「雾中迷途」）。</div>
          </div>
        </div>`;
    }
    pastKey = ''; questKey = '';
  }
  // Round 28: hide 图鉴 block unconditionally
  if (refs['discover-block']) refs['discover-block'].hidden = true;
  // Round 28: sweep all text nodes inside root when EN is active + live MutationObserver so zero CJK leaks
  const origZhText = new WeakMap();
  function sweepEnDom(target) {
    if (!target || typeof document === 'undefined') return;
    const walk = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    let node;
    if (!isEn()) {
      while ((node = walk.nextNode())) {
        if (origZhText.has(node)) {
          const orig = origZhText.get(node);
          if (node.nodeValue !== orig) node.nodeValue = orig;
        }
      }
      return;
    }
    while ((node = walk.nextNode())) {
      const v = node.nodeValue;
      if (!v || !/[\u4e00-\u9fff]/.test(v)) continue;
      const p = node.parentElement;
      if (!p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || p.closest('[data-no-tr="1"], [data-lang]')) continue;
      const next = tr(v);
      if (next !== v) {
        if (!origZhText.has(node)) origZhText.set(node, v);
        node.nodeValue = next;
      }
    }
  }
  if (typeof MutationObserver !== 'undefined') {
    let sweeping = false;
    const obs = new MutationObserver(muts => {
      if (sweeping || !isEn()) return;
      sweeping = true;
      try {
        for (const m of muts) {
          if (m.type === 'characterData') {
            const n = m.target;
            if (n.nodeValue && /[\u4e00-\u9fff]/.test(n.nodeValue) && !n.parentElement?.closest?.('[data-no-tr="1"], [data-lang]')) {
              const next = tr(n.nodeValue);
              if (next !== n.nodeValue) { if (!origZhText.has(n)) origZhText.set(n, n.nodeValue); n.nodeValue = next; }
            }
          } else if (m.addedNodes?.length) {
            for (const an of m.addedNodes) {
              if (an.nodeType === 3) {
                if (an.nodeValue && /[\u4e00-\u9fff]/.test(an.nodeValue) && !an.parentElement?.closest?.('[data-no-tr="1"]')) {
                  const next = tr(an.nodeValue);
                  if (next !== an.nodeValue) an.nodeValue = next;
                }
              } else if (an.nodeType === 1 && !an.closest?.('[data-no-tr="1"], [data-lang]')) {
                sweepEnDom(an);
              }
            }
          }
        }
      } finally { sweeping = false; }
    });
    obs.observe(root, {subtree: true, childList: true, characterData: true});
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('ucug-lang', () => { applyLang(); sweepEnDom(root); update(); });
    window.__ucugCommand = action => { const r = command(action); update(); return r; };
    window.__ucugRead = read;
  }
  setTimeout(() => { applyLang(); sweepEnDom(root); }, 0);
  refs['open-guide'].addEventListener('click', () => { refs['guide-modal'].hidden = false; });
  refs['guide-close'].addEventListener('click', () => { refs['guide-modal'].hidden = true; view.focus({preventScroll: true}); });
  refs['guide-modal'].addEventListener('click', e => { if (e.target === refs['guide-modal']) { refs['guide-modal'].hidden = true; view.focus({preventScroll: true}); } });
  refs['guide-modal'].addEventListener('wheel', e => e.stopPropagation(), {passive: true});
  refs['guide-modal'].addEventListener('touchmove', e => e.stopPropagation(), {passive: true});
  refs['em-nav'].addEventListener('click', () => {
    const em = read().run?.emergency;
    if (!em?.nav) return;
    const result = command({type: 'nav', ...em.nav});
    showStatus((result?.message || '已开启指引') + ' · 沿着地上的光点走');
    view.focus({preventScroll: true});
  });
  refs['cutscene-skip'].addEventListener('click', () => endCutscene(true));
  refs['ending-anim'].addEventListener('click', () => { if (endingAnimState) nudgeEndingAnim(endingAnimState); });
  refs['emote-fold'].addEventListener('click', () => {
    const folded = refs['emote-dock'].classList.toggle('c-folded');
    refs['emote-fold'].setAttribute('aria-expanded', String(!folded));
    setText(refs['emote-fold'], folded ? '▴' : '▾');
  });
  refs['hud-fold'].addEventListener('click', () => {
    const folded = frame.classList.toggle('c-ui-folded');
    refs['hud-fold'].setAttribute('aria-pressed', String(folded));
    setText(refs['hud-fold'], folded ? '⤢' : '⤡');
  });
  const exhibitModes = {buttons: '按钮模拟', proximity: '接近滑块', speed: '速度滑块'};
  function signalExhibit(signal) {
    onExhibit(signal);
    update();
  }
  const modeButtons = Object.entries(exhibitModes).map(([mode, label]) => {
    const btn = action(label, () => signalExhibit({type: 'inputMode', mode}));
    refs['exhibit-modes'].append(btn);
    return {mode, btn};
  });
  refs.approach.addEventListener('click', () => signalExhibit({type: 'presence', present: true}));
  refs.depart.addEventListener('click', () => signalExhibit({type: 'presence', present: false}));
  refs.proximity.addEventListener('input', e => signalExhibit({type: 'proximity', value: e.target.valueAsNumber / 100}));
  refs['set-speed'].addEventListener('input', e => signalExhibit({type: 'speed', rate: e.target.valueAsNumber}));
  function updateExhibit(exhibit, state) {
    const {inputMode, rate, target, manualRate, present, proximity} = exhibit;
    for (const {mode, btn} of modeButtons) btn.setAttribute('aria-pressed', String(mode === inputMode));
    refs['presence-buttons'].hidden = inputMode !== 'buttons';
    refs['proximity-input'].hidden = inputMode !== 'proximity';
    refs['speed-input'].hidden = inputMode !== 'speed';
    refs.approach.setAttribute('aria-pressed', String(present));
    refs.depart.setAttribute('aria-pressed', String(!present));
    refs.proximity.value = Math.round(proximity * 100);
    refs['set-speed'].value = manualRate;
    setText(refs['proximity-value'], refs.proximity.value + '%');
    setText(refs['manual-value'], daySpeed(manualRate));
    const stateLabel = inputMode === 'speed' ? '手动调速' : present ? '有人在场' : '无人';
    setText(refs['exhibit-state'], stateLabel);
    let detail;
    if (state.ended) detail = worldStamp(state.elapsed) + ' 封卷。下一件实物将开始新一轮。';
    else if (Math.abs(rate - target) > .005)
      detail = (target < rate ? '正在减速至 ' : '正在加速至 ') + daySpeed(target) + '。';
    else if (inputMode === 'speed') detail = '摄像头画面明显变化或你操控世界球时，世界会退出手动调速，在 1 秒内放慢。';
    else if (rate === PACE.slow)
      detail = '可以看清小球。再过 ' + Math.max(0, Math.ceil(20 - exhibit.idleSeconds)) + ' 秒无操作，世界将开始加速。';
    else if (present) detail = '观众仍在场。摄像头画面明显变化或你操控世界球时，世界会迅速放慢。';
    else detail = '有人靠近会在 10 秒内放慢。摄像头画面明显变化时立即减速，1 秒内到最慢。';
    setText(refs['pace-detail'], detail);
  }
  const powerButtons = Object.entries(POWER_MODES).map(([mode, label]) => {
    const btn = action(POWER_ICON[mode] + ' ' + label, () => send({type: 'power', mode}));
    refs.power.append(btn); return {mode, btn};
  });
  const priorityButtons = [null, 'wood', 'food', 'stone'].map(resource => {
    const btn = action(resource ? STOCK_ICON[resource] + ' ' + STOCK[resource] : '🤝 自主', () => send({type: 'priority', resource}));
    refs.priority.append(btn); return {resource, btn};
  });
  function metricCells(holder, labels, icons = {}, notes = {}) {
    const values = {};
    for (const [key, label] of Object.entries(labels)) {
      const entry = element('div', 'c-stock-entry');
      values[key] = element('dd');
      const term = element('dt', '', (icons[key] ? icons[key] + ' ' : '') + label);
      if (notes[key]) term.title = notes[key];
      entry.append(term, values[key]);
      // Round 20 (9): the explanation under each item is folded away; click the item (or its ⓘ) to open it.
      if (notes[key]) {
        term.append(element('span', 'c-stock-i', 'ⓘ'));
        entry.classList.add('c-has-note'); entry.tabIndex = 0; entry.setAttribute('role', 'button'); entry.setAttribute('aria-expanded', 'false');
        const toggle = () => { const open = entry.classList.toggle('c-open'); entry.setAttribute('aria-expanded', String(open)); };
        entry.addEventListener('click', toggle);
        entry.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
        entry.append(element('small', 'c-stock-note', notes[key]));
      }
      holder.append(entry);
    }

    return values;
  }
  const amount = metricCells(refs.stock, STOCK, STOCK_ICON, STOCK_HELP), outputs = metricCells(refs.output, OUTPUTS, {}, OUTPUT_HELP);
  const techCards = tech.map(item => {
    const line = element('article', 'c-tech');
    const heading = element('div', 'c-heading');
    const cost = element('span', '', item.cost + ' 知识');
    heading.append(element('h3', '', (TECH_ICON[item.id] || '🔬') + ' ' + item.name), cost);
    if (item.line) heading.querySelector('h3').append(element('small', 'c-tech-line', ' · ' + (TECH_LINE[item.line] || item.line)));
    const need = element('p', 'c-help');
    const btn = action('研究', () => send({type: 'research', id: item.id}));
    const effect = element('p'); effect.append(element('b', '', '效果：'), item.description);
    line.append(heading, effect);
    // Round 14: a compact, expandable 「后置研究」 line — what this research makes available.
    const unlocks = tech.filter(t => (t.requires || []).includes(item.id) && !t.practiceOnly);
    if (unlocks.length) {
      const more = element('details', 'c-tech-after');
      more.append(element('summary', '', '后置研究（' + unlocks.length + '）'));
      const ul = element('ul');
      for (const u of unlocks) { const li = element('li'); li.append(element('b', '', u.name), '（' + u.cost + ' 知识）：' + u.description); ul.append(li); }
      more.append(ul); line.append(more);
    }
    line.append(need, btn);
    if (item.practiceOnly) { line.classList.add('c-tech-practice'); line.append(element('p', 'c-help c-tech-note', '🎓 这一项只在新手教程里出现：免费，研究了也没有效果，进入真正的游戏后就没有了。')); refs.tech.prepend(line); }
    else refs.tech.append(line);
    btn.dataset.id = 'research-' + item.id;
    return {item, need, btn, line};
  });
  // Arrange the tech tree by 路线 or by 知识 cost.
  let techSort = 'line';
  const LINE_ORDER = ['修', '食', '暖', '雾'];
  const arrangeTech = () => {
    const normal = techCards.filter(c => !c.item.practiceOnly);
    const order = techSort === 'cost'
      ? [...normal].sort((a, b) => a.item.cost - b.item.cost)
      : [...normal].sort((a, b) => LINE_ORDER.indexOf(a.item.line) - LINE_ORDER.indexOf(b.item.line));
    for (const c of order) refs.tech.append(c.line);
    refs['tech-sort-line'].setAttribute('aria-pressed', String(techSort === 'line'));
    refs['tech-sort-cost'].setAttribute('aria-pressed', String(techSort === 'cost'));
    refs.tech.classList.toggle('c-by-line', techSort === 'line');
  };
  refs['tech-sort-line'].addEventListener('click', () => { techSort = 'line'; arrangeTech(); });
  refs['tech-sort-cost'].addEventListener('click', () => { techSort = 'cost'; arrangeTech(); });
  arrangeTech();
  const shapeButtons = Object.entries(SHAPES).map(([id, label]) => {
    const btn = action(SHAPE_ICON[id] + ' ' + label, () => {
      shape = id;
      for (const option of shapeButtons) option.btn.setAttribute('aria-pressed', String(option.id === id));
    });
    btn.dataset.shape = id;
    btn.setAttribute('aria-pressed', String(shape === id)); refs.shapes.append(btn); return {id, btn};
  });
  const coords = () => {
    setText(refs.coordinates, 'X ' + Number(sel.x.toFixed(1)) + '　Z ' + Number(sel.z.toFixed(1)));
    const state = read(), sight = fogSight(state);
    const blind = sight < Infinity && Math.hypot(sel.x - state.ball.x, sel.z - state.ball.z) > sight;
    setText(refs.site, blind ? '🌫 雾里看不清这里有什么，落下去才知道——砸中建筑，它会变成废墟，要用 2 份木料重建。'
      : (sight < Infinity ? '🌫 大雾 · ' : '') + siteReading(siteAt(state.entities, sel), state));
  };
  const place = () => { if (!refs.drop.disabled) send({type: 'drop', x: sel.x, z: sel.z, shape}); };
  const paint = fieldMap(refs.map, sel, read, pendingDrop, coords, place); coords();
  let observedCrop;
  refs['inspect-crop'].addEventListener('click', () => {
    if (!observedCrop) return;
    sel.x = observedCrop.x; sel.z = observedCrop.z;
    select('desk'); refs.map.focus({preventScroll: true});
  });
  refs.drop.addEventListener('click', place);
  refs['exhibit-drop'].addEventListener('click', () => {
    // An operator can test a real placement before a camera is connected.
    // Prefer the point already selected on the map, then the nearest free plot.
    let spot = {type: 'drop', shape, x: sel.x, z: sel.z};
    if (!inspectDrop(spot).ok) {
      let nearest = Infinity;
      for (let z = FIELD.near + 2; z <= FIELD.far - 2; z += 3) {
        for (let x = FIELD.left + 2; x <= FIELD.right - 2; x += 3) {
          const distance = Math.hypot(x - sel.x, z - sel.z);
          if (distance >= nearest) continue;
          const candidate = {type: 'drop', shape, x, z};
          if (inspectDrop(candidate).ok) { spot = candidate; nearest = distance; }
        }
      }
    }
    if (send(spot)?.ok) { sel.x = spot.x; sel.z = spot.z; coords(); }
  });
  // One petting path for the button, Space / right-click, a USB pom-pom and the serial pom-pom.
  const pet = () => {
    if (read().ended) return;
    const response = command({type: 'pet'});
    if (response?.ok !== false) {
      frame.classList.add('c-petted');
      if (response?.avgPet) playSound('avgPet');
    }
    setTimeout(() => frame.classList.remove('c-petted'), 700);
    showOrbReply(response?.message); update();
    return response;
  };
  refs.pet.addEventListener('click', pet);
  window.ucugPompom = pet;
  const togglePause = () => {
    const paused = !readExhibit().paused;
    onExhibit({type: 'pause', value: paused}); playSound(paused ? 'pause' : 'resume'); update();
  };
  const toggleSound = () => {
    const on = onSoundToggle(); showStatus(on ? '音效已打开（摸摸世界球会发出可爱的声音）' : '音效已静音（按 M 恢复）'); update();
  };
  refs.pause.addEventListener('click', togglePause);
  refs.resume.addEventListener('click', togglePause);
  refs['restart-now'].addEventListener('click',()=>refs.reset.click());
  refs.reset.addEventListener('click', () => {
    if (!confirm('重新开局会替换这次存档。继续吗？')) return;
    refs.records.open = false; refs.status.hidden = true;
    resetWorld(); closeDrawer();
    window.dispatchEvent(new CustomEvent('ucug-restart'));
  });
  refs['open-a'].addEventListener('click', () => {
    try {
      if (!openDisplay()) showStatus('浏览器没有打开世界展示屏，请允许此页面打开弹窗。');
    } catch (error) {
      showStatus('展示屏启动失败。' + error.message);
    }
  });
  const deviceAction = (id, run) => refs[id].addEventListener('click', async () => {
    try { await run(); } catch (error) { showStatus(error?.message || '设备操作失败'); }
  });
  deviceAction('full', async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  });
  const onFull = () => setText(refs.full, document.fullscreenElement ? '退出全屏' : '全屏');
  document.addEventListener('fullscreenchange', onFull);
  deviceAction('mic', onMicrophone);
  refs.sound.addEventListener('click', toggleSound);
  // Arduino pom-pom over WebSerial: any line containing "pet" (or a single "1") triggers petting.
  let serialPort = null;
  deviceAction('pompom-test', () => pet());
  deviceAction('pompom-serial', async () => {
    if (!navigator.serial) throw new Error('这个浏览器不支持串口，请用 Chrome 或 Edge，或改用发送空格键的 USB 按键。');
    serialPort = await navigator.serial.requestPort();
    await serialPort.open({baudRate: 9600});
    setText(refs['pompom-state'], '已连接（串口）');
    const decoder = new TextDecoderStream(); serialPort.readable.pipeTo(decoder.writable).catch(() => {});
    const reader = decoder.readable.getReader(); let buffer = '';
    (async () => {
      try {
        for (;;) {
          const {value, done} = await reader.read(); if (done) break;
          buffer += value; const lines = buffer.split(/\r?\n/); buffer = lines.pop();
          for (const line of lines) if (/pet|^\s*1\s*$/i.test(line)) pet();
        }
      } catch {} finally { setText(refs['pompom-state'], '未连接'); }
    })();
  });
  deviceAction('cam-local', () => onCamera('device')); deviceAction('cam-phone', () => onCamera('phone')); deviceAction('cam-off', () => onCamera('off'));
  deviceAction('calibrate', onCalibrate); deviceAction('background', onBackground);
  deviceAction('register-monolith', () => { onRegisterMonolith(); update(); });
  deviceAction('clear-monolith', () => { onClearMonolith(); update(); });
  const view = frame.querySelector('#explore');
  let options = [], chosen = null, promptKey = '', aside = null;
  const optionKey = option => option.kind + '/' + option.targetId;
  const promptButton = (key, option, index) => {
    const cls = 'c-prompt-main' + (BUILD_ACTIONS.has(option.kind) ? ' c-prompt-build' : '') + (option.tone === 'avg' ? ' c-prompt-avg' : '');
    const btn = element('button', cls);
    btn.type = 'button';
    if (key) btn.append(element('kbd', '', key));
    btn.append(element('span', 'c-prompt-icon', ACTION_ICON[option.kind] || '✨'), element('span', 'c-prompt-label', option.label));
    btn.title = key ? (index === 0 ? '按 ' + key + '，或轻点画面' : '按 ' + key) : '点击' + option.label;
    btn.addEventListener('click', () => { view.focus({preventScroll: true}); interact(index); });
    // Round 16 (B): 巨碑 — green when the ball carries the wood to light it, pale otherwise.
    if (option.tone) btn.classList.add('c-tone-' + option.tone);
    return btn;
  };
  function showOrbReply(message) {
    if (!message) return;
    if (!read().ball.possessed) { showStatus(message); return; }
    setText(refs['orb-reply'], message); refs['orb-reply'].hidden = false; refs.prompt.hidden = false;
    clearTimeout(orbReplyTimer);
    orbReplyTimer = setTimeout(() => { refs['orb-reply'].hidden = true; updateOrb(read()); }, Math.max(5000, Math.min(9000, String(message).length * 160)));
  }
  let suggestion = null, suggestedAt = -Infinity;
  // One style for every suggestion: a lightbulb and where to go.
  const lead = suggestion => '💡 ' + suggestion.label;
  // Round 16 (B): the 「进入」 bubble — a square-cornered, outlined tag, unlike the round interact bubbles.
  let enterTarget = null, panelOpen = null, panelKey = '';
  function updateEnterBubble(s) {
    const list = s.practice ? [] : buildingDetails();
    enterTarget = list[0] || null;
    const btn = refs['enter-bubble'];
    btn.hidden = !enterTarget || !!panelOpen;
    if (enterTarget) setText(refs['enter-label'], '详情 · ' + (kindIcon(enterTarget.kind) ? kindIcon(enterTarget.kind) + ' ' : '') + enterTarget.name);
    if (panelOpen) {
      const still = list.some(x => x.id === panelOpen.id);
      if (!still || s.ended) closeBuildingPanel(); else paintBuildingPanel();
    }
  }
  function paintBuildingPanel() {
    const info = buildingInfo(panelOpen.kind, panelOpen.id);
    if (!info) return;
    const key = JSON.stringify(info);
    if (key === panelKey) return;
    panelKey = key;
    // Round 19: an icon next to the building's name in 详情.
    const icon = kindIcon(panelOpen.kind);
    const nameEl = refs['building-name'];
    nameEl.replaceChildren();
    if (icon) { const i = document.createElement('span'); i.className = 'c-building-icon'; i.setAttribute('aria-hidden', 'true'); i.textContent = icon; nameEl.append(i); }
    nameEl.append(document.createTextNode(info.name));
    setText(refs['building-purpose'], info.purpose || '');
    refs['building-rows'].replaceChildren(...(info.rows || []).map(r => {
      const d = element('div', 'c-building-row' + (r.tone ? ' c-tone-' + r.tone : ''));
      d.append(element('dt', '', r.label), element('dd', '', r.value));
      return d;
    }));
    refs['building-debuff'].hidden = !info.debuff;
    setText(refs['building-debuff'], info.debuff || '');
    const notes = [...(info.notes || []), ...(info.note ? [info.note] : [])];
    refs['building-notes'].replaceChildren(...notes.map(n => element('p', '', n)));
    setText(refs['building-carry'], '你手里：' + info.carry);
    refs['building-actions'].replaceChildren(...(info.actions || []).map(a => {
      const b = element('button', 'c-button', a.label); b.type = 'button';
      b.addEventListener('click', () => { if (a.id === 'tech') { closeBuildingPanel(); openDrawer('research'); } });
      return b;
    }));
  }
  function openBuildingPanel() {
    if (!enterTarget) return;
    if (!panelOpen || panelOpen.id !== enterTarget.id) refs['building-more'].open = false;
    panelOpen = {kind: enterTarget.kind, id: enterTarget.id, x: enterTarget.x, z: enterTarget.z, h: enterTarget.h}; panelKey = '';
    refs['building-panel'].hidden = false; refs['enter-bubble'].hidden = true; refs.prompt.hidden = true;
    paintBuildingPanel(); placeAnchors(true);
  }
  // Round 18: 详情 (the 🔍 tag and the card) is pinned next to its building in the 3D world and follows it as the
  // camera moves, in 生存 and 探索 alike. pointScreen projects a world point to the page.
  let anchorRaf = 0;
  function placeAtScreen(el, at, place, avoid) {
    const host = el.offsetParent?.getBoundingClientRect?.();
    if (!at || !host) { if (place === 'tag') el.style.visibility = 'hidden'; return; }
    el.classList.add('c-anchored'); el.style.visibility = '';
    if (place === 'tag') { el.style.left = (at.x - host.left) + 'px'; el.style.top = (at.y - host.top) + 'px'; return; }
    const w = el.offsetWidth || 320, h = el.offsetHeight || 260, gap = 46;
    let left = at.x - host.left + gap;
    if (avoid) {
      const right = {left, right: left + w}, leftSide = {left: at.x - host.left - gap - w, right: at.x - host.left - gap};
      const d = box => Math.max(box.left - avoid.x, 0, avoid.x - box.right);
      if (d(leftSide) > d(right) && leftSide.left >= 8) left = leftSide.left;
    }
    if (left + w > host.width - 8) left = at.x - host.left - gap - w;
    left = Math.max(8, Math.min(host.width - w - 8, left));
    const top = Math.max(8, Math.min(host.height - h - 8, at.y - host.top - h * .45));
    el.style.left = left + 'px'; el.style.top = top + 'px';
  }
  function placeAnchors(once) {
    if (!once) anchorRaf = requestAnimationFrame(() => placeAnchors(false));
    const btn = refs['enter-bubble'], panel = refs['building-panel'], b = read().ball;
    const ballAt = pointScreen(b.x, .55, b.z);
    if (!btn.hidden && enterTarget && Number.isFinite(enterTarget.x)) {
      const dx = enterTarget.x - b.x, dz = enterTarget.z - b.z, L = Math.hypot(dx, dz) || 1;
      const off = Math.min(1.5, Math.max(.55, (enterTarget.radius || 1) * .82)), top = (enterTarget.h ?? 2.4) * .92;
      const side = (h, s) => pointScreen(enterTarget.x - dz / L * off * s, h, enterTarget.z + dx / L * off * s);
      const host = btn.offsetParent?.getBoundingClientRect?.();
      const halfW = (btn.offsetWidth || 120) / 2 + 8, lift = (btn.offsetHeight || 36) * 1.15 + 6;
      const fits = p => p && (!host || (p.x - host.left >= halfW && p.x - host.left <= host.width - halfW
        && p.y - host.top >= lift && p.y - host.top <= host.height - 10));
      let at = null;
      for (const h of [top, 1.7, 1.35, 1.05, .78]) {
        const good = [side(h, 1), side(h, -1), pointScreen(enterTarget.x, h, enterTarget.z)].filter(fits);
        if (!good.length) continue;
        at = good.length > 1 && ballAt
          ? good.reduce((p, q) => (p.x - ballAt.x) ** 2 + (p.y - ballAt.y) ** 2 >= (q.x - ballAt.x) ** 2 + (q.y - ballAt.y) ** 2 ? p : q)
          : good[0];
        break;
      }
      placeAtScreen(btn, at, 'tag');
    }
    if (!panel.hidden && panelOpen && Number.isFinite(panelOpen.x)) {
      const H = panelOpen.h ?? 2.4;
      const cardAt = pointScreen(panelOpen.x, H * .35, panelOpen.z) || pointScreen(panelOpen.x, 1.05, panelOpen.z);
      if (cardAt) placeAtScreen(panel, cardAt, 'card', ballAt);
    }
    const veil = refs.fogveil;
    if (veil) { const at = pointScreen(b.x, .5, b.z), host = veil.offsetParent?.getBoundingClientRect?.();
      if (at && host) { veil.style.setProperty('--fx', (at.x - host.left) + 'px'); veil.style.setProperty('--fy', (at.y - host.top) + 'px'); } }
  }
  if (typeof requestAnimationFrame === 'function') anchorRaf = requestAnimationFrame(() => placeAnchors(false));
  // Round 18: when a nearby ball's 过往 waits for a face, the matching 表情 key glows and says which key to press.
  const FACE_WORD = {happy: '笑一笑', angry: '做个生气的表情', sad: '做个难过的表情'};
  let emoteWantKey = '';
  function updateEmoteWant(s) {
    let want = null;
    const run = s.run;
    const active = run?.mode === 'journey' ? run.pasts?.find(x => !x.done) : null;
    if (run && ['explore', 'journey'].includes(run.mode) && run.pasts && !s.ended && !(run.mode === 'journey' && run.emergency)) for (const p of run.pasts) {
      if (run.mode === 'journey' && (!active || active.id !== p.id)) continue;
      const def = PASTS.find(d => d.id === p.id);
      if (p.done || p.beat > 0 || !def?.face || def.tech && !(s.tech || []).includes(def.tech)) continue;
      const r = s.residents.find(x => x.name === def.who);
      if (r && Math.hypot(r.x - s.ball.x, r.z - s.ball.z) < 3.4) { want = {face: def.face, who: def.who}; break; }
    }
    const key = want ? want.face + want.who : '';
    if (key === emoteWantKey) return;
    emoteWantKey = key;
    refs.emotes.querySelectorAll('[data-emote]').forEach(b => b.classList.toggle('c-emote-want', !!want && b.dataset.emote === want.face));
    const tip = refs['emote-want'];
    tip.hidden = !want;
    if (want) { const n = EMOTE_KEYS.findIndex(([k]) => k === want.face) + 1; setText(tip, '按 ' + n + ' 对' + want.who + FACE_WORD[want.face]); }
  }
  function closeBuildingPanel() {
    panelOpen = null; refs['building-panel'].hidden = true;
  }
  function updateOrb(s) {
    const active = !s.ended, held = active && s.ball.possessed > 0;
    refs['orb-controls'].hidden = !active;
    refs['emote-dock'].hidden = !active;
    const cargo = s.ball.cargo;
    const holding = cargo ? '携带 ' + cargo.amount + ' 份' + STOCK[cargo.kind] : '空手';
    if (!held) {
      chosen = null; options = []; promptKey = ''; suggestion = null; setGuide(null); aside = null; refs['put-down'].hidden = true;
      refs['prompt-action'].replaceChildren();
      // Round 14: a 「前往」 route (and its cancel) still shows while the world ball walks by itself.
      const navS = active && s.nav ? readSuggestion() : null;
      const navIdle = !!navS?.nav;
      if (navIdle) {
        setGuide(navS.route); refs['nav-cancel'].hidden = false;
        refs.suggest.hidden = false;
        const wanted = lead(navS) + '|' + navS.hint;
        if (refs.suggest.dataset.shown !== wanted) { refs.suggest.dataset.shown = wanted; refs.suggest.replaceChildren(element('b', '', lead(navS)), element('span', '', navS.hint), element('small', '', '')); }
        setText(refs.suggest.lastChild, '沿着地上的光点走 · 约 ' + Math.max(1, Math.round(navS.distance)) + ' 步');
        refs.prompt.hidden = false;
      } else { refs['nav-cancel'].hidden = true; refs.suggest.hidden = true; refs.prompt.hidden = true; }
      refs['orb-reply'].hidden = true; refs.take.hidden = !active;
      if (active) setText(refs['orb-guide'], cargo ? holding + ' · 正尝试送回公仓，可接手' : '点画面或按 WASD 接手世界球');
      return;
    }
    refs.take.hidden = true;
    const all = readBallInteractions();
    aside = all.find(option => option.aside) || null;
    refs['put-down'].hidden = !aside;
    const nonAside = all.filter(option => !option.aside);
    const showAllAvg = nonAside.some(option => option.targetId === 'average-npc');
    options = showAllAvg ? nonAside.slice(0, 6) : nonAside.slice(0, ACTION_KEYS.length);
    chosen = options[0] || null;
    // Every available action sits side by side in the middle of the screen, each with its own key and clickable.
    const key = options.map(option => optionKey(option) + ':' + option.label).join('|');
    if (key !== promptKey) {
      const fresh = options[0] && !promptKey.startsWith(optionKey(options[0]));
      promptKey = key;
      if (refs['prompt-action'].contains(document.activeElement)) view.focus({preventScroll: true});
      refs['prompt-action'].replaceChildren(...options.map((option, i) => promptButton(ACTION_KEYS[i]?.[1] || '', option, i)));
      if (fresh) { refs['prompt-action'].classList.remove('c-pop'); void refs['prompt-action'].offsetWidth; refs['prompt-action'].classList.add('c-pop'); }
    }
    refs['prompt-action'].hidden = !chosen;
    // Suggested next step with a dotted route that bends around buildings (refreshed a few times a second).
    const now = performance.now();
    if (now - suggestedAt > 350) { suggestion = readSuggestion(); suggestedAt = now; }
    const nearGoal = suggestion && chosen && chosen.targetId === suggestion.targetId;
    // Round 14: no always-on route. The dots and cursor show only for a 「前往」 the player clicked.
    // Round 15: tutorial steps guide again (a practice suggestion carries guide:true).
    const navOn = !!(suggestion?.nav || suggestion?.guide) && !nearGoal;
    setGuide(navOn ? suggestion.route : null);
    refs['nav-cancel'].hidden = !suggestion?.nav || nearGoal;
    // Round 17: the 💡 strip at the bottom is gone in 生存 / 探索 (the 主线 / 过往 cards say what to do);
    // it stays for the tutorial and while a 「前往」/「指引」 route is on.
    refs.suggest.hidden = !suggestion || !!chosen || (!s.practice && !navOn);
    if (suggestion && !chosen && !refs.suggest.hidden) {
      const steps = Math.max(1, Math.round(suggestion.distance));
      const shown = refs.suggest.dataset.shown, wanted = lead(suggestion) + '|' + suggestion.hint;
      if (shown !== wanted) {
        refs.suggest.dataset.shown = wanted;
        refs.suggest.replaceChildren(element('b', '', lead(suggestion)), element('span', '', suggestion.hint), element('small', '', ''));
      }
      setText(refs.suggest.lastChild, navOn ? '沿着地上的光点走 · 约 ' + steps + ' 步' : '约 ' + steps + ' 步');
    }
    updateEnterBubble(s);
    refs.prompt.hidden = !chosen && refs.suggest.hidden && refs['orb-reply'].hidden;
    // Round 18: while 详情 is open, only the 详情 card shows — no 进入 / 指引 / action buttons next to it.
    if (panelOpen) refs.prompt.hidden = true;
    updateEmoteWant(s);
    setText(refs['orb-guide'], holding + (chosen ? ' · ' + ballBearing(s.ball, chosen, .18)
      : suggestion ? ' · ' + lead(suggestion) + ' · ' + ballBearing(s.ball, suggestion).replace(/^世界球/, '') : ''));
  }
  function interact(index = 0) {
    const option = options[index];
    if (!option) { if (index === 0) showOrbReply('靠近想帮助的居民或要采集的物件。'); return; }
    const result = command({type: 'interact', kind: option.kind, targetId: option.targetId});
    if (result?.avgSfx) playSound(result.avgSfx);
    if (result?.depletedPop) showCenterPop(result.depletedPop.title, result.depletedPop.sub, 'info');
    showOrbReply(result.message);
    promptKey = ''; update();
  }
  function putDown() {
    if (!aside) { showOrbReply(read().ball.cargo ? '这里放不下，换个空地再按 X。' : '手里没有东西可放。'); return; }
    const result = command({type: 'interact', kind: aside.kind, targetId: aside.targetId});
    showOrbReply(result?.message); promptKey = ''; update();
  }
  refs['put-down'].addEventListener('click', () => { putDown(); view.focus({preventScroll: true}); });
  refs.take.addEventListener('click', () => input.enter());
  // Faces: buttons and number keys 1–6.
  const dismissEmoteHint = () => {
    refs['emote-tip'].hidden = true;
    try { localStorage.setItem(EMOTE_HINT_KEY, 'seen'); } catch {}
  };
  // Round 15: the tutorial's 表情 step allows only one expression (the first). Others are greyed out and do nothing.
  let emoteOnly = null;
  const emote = kind => {
    if (read().ended) return;
    if (emoteOnly && kind !== emoteOnly) return;
    dismissEmoteHint();
    const response = command({type: 'emote', kind});
    if (response?.message) showOrbReply(response.message);
  };
  const jump = () => { if (!read().ended) command({type: 'jump'}); };
  for (const [kind, icon] of EMOTE_KEYS) {
    const btn = action(icon, () => { emote(kind); view.focus({preventScroll: true}); });
    btn.title = EMOTES[kind] + '（' + (EMOTE_KEYS.findIndex(([k]) => k === kind) + 1) + '）';
    btn.setAttribute('aria-label', btn.title);
    btn.append(element('small', '', String(EMOTE_KEYS.findIndex(([k]) => k === kind) + 1)));
    btn.dataset.emote = kind;
    refs.emotes.append(btn);
  }
  try { refs['emote-tip'].hidden = localStorage.getItem(EMOTE_HINT_KEY) === 'seen'; }
  catch { refs['emote-tip'].hidden = true; }
  refs['emote-tip'].addEventListener('click', dismissEmoteHint);
  refs.jump.addEventListener('click', () => { jump(); view.focus({preventScroll: true}); });
  const input = explorerInput({view, owner: frame, read, command, setView, notify: showOrbReply, status: showStatus,
    toggle: refs.lens, face: refs.face, lockButton: refs.lock, lookButton: refs['look-dir'], resetViewButton: refs['reset-view'], lockBadge: refs['lock-badge'],
    interact, refresh: update, pet, jump, emote, onPause: togglePause, onMute: toggleSound, controlIdle: CONTROL.idle, putDown});
  refs['orbit-left'].addEventListener('click', () => input.swing(LENS.orbitStep));
  refs['orbit-right'].addEventListener('click', () => input.swing(-LENS.orbitStep));
  // 小东西: a short toast when one is picked up, and a 图鉴 list with where it was found.
  let keepsakesSeen = null, keepsakeKey = '';
  function updateKeepsakes(s) {
    const run = s.run, found = run?.mode === 'explore' ? run.found || [] : [];
    refs['keepsakes-block'].hidden = run?.mode !== 'explore';
    const key = run?.mode + ':' + found.join(',');
    if (key !== keepsakeKey) {
      keepsakeKey = key;
      const drawn = new Set((run?.pasts || []).map(p => p.id));
      refs.keepsakes.replaceChildren(...PASTS.map(def => {
        const entry = (run?.pasts || []).find(p => p.id === def.id), got = !!entry?.done;
        const li = element('li', got ? 'c-got' : 'c-unknown');
        li.append(element('b', '', got ? def.item + ' · ' + def.who : '？？？'));
        li.append(element('span', '', got ? def.who + '的过往：「' + def.title + '」' : drawn.has(def.id) ? '这一局抽中了，还没找到' : '这一局没有抽中'));
        return li;
      }));
      setText(refs['keepsakes-count'], '过往 ' + (run?.pasts || []).filter(p => p.done).length + ' / 3 · 信物 ' + (run?.pasts || []).filter(p => p.done).length + ' / 6');
    }
    if (keepsakesSeen === null || keepsakesSeen.run !== run) keepsakesSeen = {run, n: found.length};
    else if (found.length > keepsakesSeen.n) {
      const info = RELIC_INFO.find(x => x.id === found[found.length - 1]);
      keepsakesSeen.n = found.length;
      const def = PASTS.find(d => 'past-' + d.id === found[found.length - 1]);
      if (def) relicToast({name: def.item, flavor: def.who + '的过往：「' + def.title + '」', where: ''}, found.length);
      else if (info) relicToast(info, found.length);
    } else keepsakesSeen.n = found.length;
  }
  let relicTimer;
  function relicToast(info, n) {
    const pop = refs['discovery-pop'];
    pop.replaceChildren(element('small', '', '捡到了' + KEEPSAKE_WORD), element('strong', '', info.name),
      element('span', '', info.flavor), element('span', '', '发现地点：' + info.where + ' · 已记入图鉴 ' + n + ' / ' + RELIC_INFO.length));
    pop.hidden = false; pop.classList.remove('c-show'); void pop.offsetWidth; pop.classList.add('c-show');
    clearTimeout(discoveryTimer); clearTimeout(relicTimer); relicTimer = setTimeout(() => { pop.hidden = true; }, 6500);
    playSound('discover');
  }
  const residentRows = new Map(), journalRows = new Map();
  let recordedDeaths = -1;
  function updateResidents(s) {
    for (const resident of s.residents) {
      let parts = residentRows.get(resident.id);
      if (!parts) {
        const row = element('div', 'c-resident'), details = element('div');
        const name = element('strong'), job = element('small');
        const meter = cls => { const cell = element('span', 'c-meter ' + cls), bar = element('span', 'c-bar'), fill = element('i'), value = element('small');
          bar.append(fill); cell.append(bar, value); return {cell, fill, value}; };
        const mood = meter('c-mood'), warm = meter('c-warm'), health = meter('c-health');
        details.append(name, job); row.append(details, mood.cell, warm.cell, health.cell); refs.residents.append(row);
        parts = {row, name, job, mood, warm, health}; residentRows.set(resident.id, parts);
      }
      const cargo = resident.cargo ? ' · 携带 ' + resident.cargo.amount + ' ' + STOCK[resident.cargo.kind] : '';
      const reaction = resident.reaction?.until > s.actionElapsed ? RESPONSE[resident.reaction.kind] : '';
      setText(parts.name, resident.name);
      const task = resident.ailing ? healthReading(resident) + ' · ' + resident.task : resident.task;
      setText(parts.job, (reaction ? reaction + ' · ' : '') + task + cargo);
      parts.mood.fill.style.width = Math.round(12 + 88 * clamp(resident.mood || 0, 0, 1)) + '%';
      parts.mood.fill.style.background = moodColor(resident.mood);
      const warmth = 1 - Math.min(1, (resident.chill || 0) / .7), body = resident.health ?? 1;
      parts.warm.fill.style.width = Math.round(100 * clamp(warmth, 0, 1)) + '%';
      parts.warm.fill.style.background = moodColor(warmth);
      parts.health.fill.style.width = Math.round(100 * clamp(body, 0, 1)) + '%';
      parts.health.fill.style.background = moodColor(body);
      setText(parts.mood.value, percent(resident.mood)); setText(parts.warm.value, percent(warmth)); setText(parts.health.value, percent(body));
    }
    for (const [key, parts] of residentRows) if (!s.residents.some(r => r.id === key)) {
      parts.row.remove(); residentRows.delete(key);
    }
    const deceased = s.deceased || [];
    if (recordedDeaths !== deceased.length) {
      recordedDeaths = deceased.length;
      refs.deceased.hidden = !deceased.length;
      setText(refs['deceased-label'], '离世记录 · ' + deceased.length + ' 位');
      refs['deceased-list'].replaceChildren(...deceased.map(p => element('li', '',
        p.name + ' · ' + worldStamp(p.time) + ' · 因' + (THREATS[p.cause] || '身体衰弱') + '离世')));
    }
  }
  function updateEvents(events) {
    // Round 17: only meaningful events, no repeats within 20 s (see quest-rules.mjs journalFilter).
    const recent = journalFilter(events).slice(-30), visible = new Set(recent.map(e => e.id));
    for (const [id, row] of journalRows) if (!visible.has(id)) { row.remove(); journalRows.delete(id); }
    for (const e of recent) {
      if (journalRows.has(e.id)) continue;
      const row = element('li', e.weight >= 3 ? 'c-notice' : '');
      row.append(element('time', '', worldStamp(e.time)), element('span', '', e.text));
      refs.events.prepend(row); journalRows.set(e.id, row);
    }
  }
  let currentSettlement, recordCount = -1, paceWarned = false, latestShown = null, latestShownAt = 0;
  // 知识 in the HUD corner: count, how to earn it, what it is for, and a +1 pop when it grows.
  let knownCount = null, knowPopTimer = 0;
  function updateKnowledgeChip(s) {
    const k = s.resources.knowledge;
    setText(refs['know-count'], k + '/' + KNOWLEDGE_CAP);
    const open = tech.filter(t => (!t.practiceOnly || s.practice) && !s.tech.includes(t.id) && (t.requires || []).every(id => s.tech.includes(id)));
    const ready = open.filter(t => t.cost <= k).sort((a, b) => a.cost - b.cost)[0];
    const next = open.sort((a, b) => a.cost - b.cost)[0];
    setText(refs['know-hint'], k >= KNOWLEDGE_CAP && next ? '知识满了 · 去「建造与经营」→科技 研究' :
      ready ? '够解锁「' + ready.name + '」· 去「建造与经营」→科技 研究' :
      next ? '还差 ' + (next.cost - k) + ' 解锁「' + next.name + '」· 研究/敲打/新图鉴/盖房 +1' : '科技已全部解锁');
    const hideTech = s.run?.mode === 'journey';
    refs['know-chip'].hidden = hideTech;
    if (refs['open-manage']) refs['open-manage'].hidden = hideTech;
    if (refs['open-a']) refs['open-a'].hidden = hideTech;
    if (refs['speed-steps']) refs['speed-steps'].hidden = hideTech;
    if (refs['staff-link']) refs['staff-link'].hidden = hideTech;
    if (refs['discover-block']) refs['discover-block'].hidden = hideTech;
    if (refs['drop-legend']) refs['drop-legend'].hidden = !hideTech;
    refs.tabs?.querySelectorAll('button').forEach(b => { if (b.textContent?.trim() === '科技') b.hidden = hideTech; });
    refs['know-chip'].classList.toggle('c-know-ready', !hideTech && !!ready);
    if (knownCount !== null && k > knownCount && !s.ended) {
      const pop = refs['know-pop']; setText(pop, '+' + (k - knownCount));
      pop.classList.remove('c-on'); void pop.offsetWidth; pop.classList.add('c-on');
      refs['know-chip'].classList.remove('c-bump'); void refs['know-chip'].offsetWidth; refs['know-chip'].classList.add('c-bump');
      clearTimeout(knowPopTimer); knowPopTimer = setTimeout(() => pop.classList.remove('c-on'), 1500);
    }
    knownCount = k;
  }
  function updateWeatherChip(s) {
    if (!refs.weather) return; // round 14: the top-bar weather strip is gone; weather is felt in the scene and the log
    const w = s.weather, broken = s.entities.filter(e => e.damaged).length, ruins = s.entities.filter(e => e.damaged?.kind === 'smashed').length;
    refs.weather.hidden = (!w && !broken) || s.ended;
    if (refs.weather.hidden) return;
    refs.weather.dataset.kind = w?.kind || 'mend';
    setText(refs['weather-title'], w ? (w.kind === 'storm' ? '⛈ 雷雨' : w.kind === 'fog' ? '🌫 大雾' : '🌧 下雨') : ruins ? '🧱 有建筑成了废墟' : '🧰 有地方坏了');
    setText(refs['weather-text'], w?.kind === 'fog' ? '只看得清世界球附近 · 投放地图看不清远处，物件落在建筑上会把它砸成废墟' :
      w ? '在外面的小球心情会变差' + (w.kind === 'storm' ? '，小心雷击和积水' : '，有的回屋躲雨') :
      ruins ? ruins + ' 处废墟 · 从公仓取 2 份木料，走过去按 E 重建' : broken + ' 处被天气弄坏 · 走过去按 E 一起修补');
  }
  // ── Corner goal panel: the mode, how to win in one line, progress bars and the current small goal. ──
  const liveRounds = new WeakSet();
  const goalBars = new Map();
  const goalBar = (key, label, value, warn) => {
    let bar = goalBars.get(key);
    if (!bar) {
      const row = element('div', 'c-goal-bar'), name = element('span', '', label), track = element('span', 'c-bar'), fill = element('i'), num = element('small');
      track.append(fill); row.append(name, track, num); bar = {row, fill, num, used: true}; goalBars.set(key, bar);
    }
    bar.used = true;
    const v = clamp(value || 0, 0, 1);
    bar.fill.style.width = Math.round(100 * v) + '%';
    bar.fill.style.background = warn ? (v > .6 ? '#c0573e' : v > .35 ? '#d49a3a' : '#5d9a62') : moodColor(v);
    setText(bar.num, percent(v));
    return bar.row;
  };
  let goalKey = '';
  // Round 16 (A): no always-on summary number. One collapsible 「状态」 panel, closed by default, with bars that
  // each mean one thing: 居民 (who is still here), 温暖 (受冻 lowers it), 心情, 存粮 (food in 公仓, in 份),
  // and 健康, which 温暖, 心情 and 存粮 all push on. Survival only: 探索 shows no survival numbers.
  function updateStatsPanel(s) {
    const panel = refs['stats-panel'], run = s.run;
    const show = run?.mode === 'survival' && !s.ended && !s.practice;
    panel.hidden = !show;
    if (!show) return;
    const h = colonyHealth(s), all = s.residents.length + (s.deceased?.length || 0);
    const set = (id, v, text) => {
      refs['stat-' + id].style.width = Math.round(100 * clamp(v, 0, 1)) + '%';
      refs['stat-' + id].style.background = moodColor(v);
      setText(refs['stat-' + id + '-num'], text);
    };
    set('residents', all ? s.residents.length / all : 0, s.residents.length + ' / ' + all);
    set('warm', h.warm, percent(h.warm));
    set('mood', h.mood, percent(h.mood));
    const stock = s.resources.food ?? 0, need = Math.max(1, s.residents.length * 2);
    set('stock', Math.min(1, stock / need), stock + ' 份');
    set('health', h.body, percent(h.body));
  }
  let pastKey = '';
  function updatePastList(s) {
    const run = s.run, list = refs['past-list'], end = refs['end-trip'], cont = refs['continue-journey'], pill = refs['past-pill'];
    const isExplore = run?.mode === 'explore' && Array.isArray(run.pasts);
    const isJourney = run?.mode === 'journey' && Array.isArray(run.pasts);
    if (!isExplore && !isJourney) { list.hidden = true; end.hidden = true; cont.hidden = true; pill.hidden = true; return; }
    const q = exploreQuest(s);
    const em = isJourney ? run.emergency : null;
    const all = q.cards.every(c => c.finished);
    if (isJourney) {
      cont.hidden = true;
      end.hidden = false;
      setText(end, all ? '看结局 · 回忆电影' : '结束这一趟');
      end.classList.toggle('c-ready', all);
      refs['emergency-box'].hidden = !em;
      if (em) {
        const leftSec = em.deadline ? Math.max(0, Math.ceil(em.deadline - s.lifeElapsed)) : 0;
        setText(refs['em-timer'], em.deadline ? '剩余 ' + leftSec + ' 秒' : '');
        refs['em-timer'].hidden = !em.deadline;
        setText(refs['em-title'], '⚠ 紧急事件：' + em.title);
        setText(refs['em-what'], em.what);
        setText(refs['em-todo'], '👉 ' + em.todo);
          if (refs['em-ritual']) { const rLeft = Math.max(0, 2 - (s.run.ritualCount || 0)); setText(refs['em-ritual'], isEn() ? (rLeft > 0 ? `✨ Resonance Light (${rLeft}/2 left): Emote (1–6) + Jump twice to calm crisis` : '✨ Resonance Light used up (0/2) — resolve directly') : (rLeft > 0 ? `✨ 共鸣暖光（剩 ${rLeft}/2 次）：做任意表情 + 连跳 2 下可暂缓危机` : '✨ 共鸣暖光已用完（0/2），请亲自处理危机')); }
        setText(refs['em-nav'], '📍 指引我去');
        refs['em-nav'].hidden = !em.nav;
      }
      pill.hidden = !em;
      if (em) setText(pill, '主线故事暂时锁定（已完成 ' + q.seen + '/' + q.total + '）· 解决上方紧急事件后继续');
      list.hidden = !!em;
    } else {
      cont.hidden = true; pill.hidden = true; list.hidden = false; end.hidden = false;
      setText(end, all ? '看结局 · 回忆电影' : '结束这一趟');
      end.classList.toggle('c-ready', all);
    }
    const shownCards = isJourney ? (q.activeCard ? [q.activeCard] : []) : q.cards;
    const navId = s.nav?.kind === 'past' ? s.nav.id : '';
    const key = JSON.stringify([isJourney, q.seen, q.total, shownCards.map(c => [c.id, c.done, c.finished]), navId]);
    if (key === pastKey) return;
    pastKey = key;
    const headNote = isJourney ? [(() => {
      const li = element('li', 'c-past-done');
      li.append(element('b', '', all ? '✓ 全部 3 个主线故事已完成！' : '主线故事 · 已完成 ' + q.seen + ' / ' + q.total));
      return li;
    })()] : [];
    list.replaceChildren(...headNote, ...shownCards.map(c => {
      const li = element('li', c.finished ? 'c-past-done' : '');
      const head = element('div', 'c-past-head');
      head.append(element('b', '', c.icon + ' ' + c.who + ' · ' + c.title), element('small', '', c.done + '/' + c.total));
      const bar = element('span', 'c-bar c-past-bar'), fill = element('i'); fill.style.width = Math.round(100 * c.done / c.total) + '%'; bar.append(fill);
      li.append(head, bar, element('span', '', c.finished ? '✓ 信物「' + c.item + '」已收下' : '下一步：' + c.next));
      if (!c.finished) {
        const row = element('div', 'c-past-btns');
        const guide = element('button', 'c-past-guide' + (navId === c.id ? ' c-on' : ''), navId === c.id ? '✕ 收起指引' : '📍 指引');
        guide.type = 'button'; guide.dataset.nav = c.id;
        const more = element('button', 'c-past-more', '详细'); more.type = 'button'; more.dataset.open = c.id;
        row.append(guide, more); li.append(row);
      }
      return li;
    }));
  }
  function guideTo(id) {
    const s = read();
    const on = s.nav?.kind === 'past' && s.nav.id === id;
    const result = command(on ? {type: 'nav', kind: null} : {type: 'nav', kind: 'past', id});
    // Round 18: 指引 only shows the route and the marker; it never takes the world ball over for you.
    showStatus(on ? '已收起指引' : (result?.message || '') + ' · 沿着地上的光点走');
    pastKey = ''; update();
  }
  refs['past-list'].addEventListener('click', e => {
    const nav = e.target.closest('[data-nav]'); if (nav) { guideTo(nav.dataset.nav); view.focus({preventScroll: true}); return; }
    const open = e.target.closest('[data-open]'); if (open) { openTaskPop(open.dataset.open, 'look'); }
  });
  // ── Round 17: 生存「主线」 bubble — goal, what is urgent (with countdowns), how to help, what is coming. ──
  // Round 18: the box is built once and only its texts change, so 「怎么帮大家过冬」 really folds (it used to be
  // rebuilt every second and pop open again). It starts folded.
  let questKey = '', questEls = null;
  function paintQuest(q) {
    const box = refs.quest;
    box.hidden = !q;
    if (!q) { questKey = ''; return; }
    if (!questEls) {
      const how = element('details', 'c-quest-how'); how.open = false; how.dataset.id = 'quest-how';
      const body = element('div', 'c-quest-how-body');
      how.append(element('summary', '', '怎么帮大家过冬'), body);
      questEls = {title: element('p', 'c-quest-title', ''), label: element('small', 'c-quest-label', ''), urgent: element('ul', 'c-quest-urgent'), next: element('p', 'c-quest-next'), how, body, howKey: ''};
      box.replaceChildren(questEls.title, questEls.label, questEls.urgent, questEls.next, how);
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-qnav]'); if (!b) return;
        const nav = JSON.parse(b.dataset.qnav), result = command({type: 'nav', ...nav});
        showStatus((result?.message || '') + ' · 沿着地上的光点走'); view.focus({preventScroll: true});
      });
    }
    const key = JSON.stringify([q.urgent, q.next, q.difficulty, q.title]);
    const howKey = JSON.stringify(q.how);
    if (howKey !== questEls.howKey) { questEls.howKey = howKey; questEls.body.replaceChildren(...q.how.map(h => element('p', '', '· ' + h))); }
    if (key === questKey) return;
    questKey = key;
    setText(questEls.title, q.title);
    const danger = q.urgent.some(u => u.level === 'danger');
    setText(questEls.label, danger ? '急！先做这个' : '现在');
    // Round 20 (K): only the top 3 show; the rest fold into「还有 N 件」. A row about a ball or place has 📍 指引.
    const row = u => {
      const li = element('li', 'c-q-' + u.level, (u.level === 'danger' ? '⚠ ' : u.level === 'ok' ? '✓ ' : '• ') + u.text);
      if (u.nav) { const b = element('button', 'c-q-nav', '📍'); b.type = 'button'; b.title = '指引我去'; b.dataset.qnav = JSON.stringify(u.nav); li.append(b); }
      return li;
    };
    const cap = q.mode === 'journey' ? 2 : 3;
    const shown = q.urgent.slice(0, cap), rest = q.urgent.slice(cap);
    const items = q.urgent.length ? shown.map(row) : [element('li', 'c-q-calm', '现在没有急事 · 趁现在多存点吃的、点亮巨碑')];
    if (rest.length) {
      const more = element('details', 'c-q-more'); more.open = !!questEls.moreOpen;
      more.addEventListener('toggle', () => { questEls.moreOpen = more.open; });
      more.append(element('summary', '', '还有 ' + rest.length + ' 件'), ...rest.map(row));
      items.push(more);
    }
    questEls.urgent.replaceChildren(...items);
    questEls.next.hidden = !q.next;
    if (q.next) questEls.next.replaceChildren(element('b', '', '⏳ 接下来：'), document.createTextNode(q.next.text + ' · ' + q.next.what));
    box.classList.toggle('c-quest-alarm', danger);
  }
  // ── Round 17: 探索 task popup — big, stays until closed (✕), with steps, a progress bar and 指引. ──
  let taskShown = null, taskSeen = null, achieveQueue = [], achieveOn = null, stepQueue = [];
  function openTaskPop(id, why) {
    const q = exploreQuest(read()); const c = q?.cards.find(x => x.id === id); if (!c) return;
    taskShown = id;
    setText(refs['task-kicker'], why === 'step' ? '✓ 完成一步！' : why === 'start' ? '新的过往' : '过往');
    setText(refs['task-title'], c.icon + ' ' + c.who + ' · ' + c.title);
    const talked = c.steps.some((x, i) => x.done && !x.text.startsWith('在「建造'));
    // Round 20 (5): no story text here any more (it gave the memory away) — only a few teasing keywords.
    // The story itself is told by the memory scene at the end.
    setText(refs['task-story'], talked && STORY_TEASE[c.id] ? '线索：' + STORY_TEASE[c.id] : '');
    refs['task-story'].hidden = !talked || !STORY_TEASE[c.id];
    refs['task-bar'].style.width = Math.round(100 * c.done / c.total) + '%';
    setText(refs['task-count'], c.done + ' / ' + c.total);
    refs['task-steps'].replaceChildren(...c.steps.map(x => {
      const li = element('li', x.done ? 'c-step-done' : x === c.steps.find(y => !y.done) ? 'c-step-now' : '', (x.done ? '✓ ' : '') + x.text); return li; }));
    // Round 20 (6): one button only (知道了); 指引 stays in the task list on the left. Click anywhere else to close.
    refs['task-guide'].hidden = true;
    refs['task-pop'].hidden = false;
    refs['task-pop'].classList.remove('c-pop'); void refs['task-pop'].offsetWidth; refs['task-pop'].classList.add('c-pop');
    if (why === 'step') playSound('discover');
  }
  function closeTaskPop() { refs['task-pop'].hidden = true; taskShown = null; view.focus({preventScroll: true}); }
  refs['task-close'].addEventListener('click', closeTaskPop);
  refs['task-ok'].addEventListener('click', closeTaskPop);
  document.addEventListener('pointerdown', e => { if (!refs['task-pop'].hidden && !refs['task-pop'].contains(e.target)) closeTaskPop(); }, true);
  refs['task-guide'].addEventListener('click', () => { const id = taskShown; closeTaskPop(); if (id) guideTo(id); });
  refs['achieve-ok'].addEventListener('click', () => { refs.achieve.hidden = true; achieveOn = null; view.focus({preventScroll: true}); });
  function updateTaskPop(s) {
    const q = exploreQuest(s);
    if (!q) { taskSeen = null; refs['task-pop'].hidden = true; refs.achieve.hidden = true; return; }
    if (s.ended) { refs['task-pop'].hidden = true; refs.achieve.hidden = true; achieveQueue = []; achieveOn = null; stepQueue = []; return; }
    const now = Object.fromEntries(q.cards.map(c => [c.id, c.done]));
    if (taskSeen === null || taskSeen.run !== s.run) {
      taskSeen = {run: s.run, done: now};
      return;
    }
    for (const c of q.cards) {
      const before = taskSeen.done[c.id] ?? 0;
      if (c.done > before) {
        if (c.finished) { achieveQueue.push(c.id); if (taskShown) closeTaskPop(); stepQueue = stepQueue.filter(x => x !== c.id); }
        else if (!stepQueue.includes(c.id)) stepQueue.push(c.id);
      }
    }
    taskSeen.done = now;
    // Round 18: a story beat first plays its cutscene; the warm text (this card) comes after it.
    const playing = !refs.cutscene.hidden || !!s.cutscene;
    if (stepQueue.length && !playing && !achieveOn) openTaskPop(stepQueue.pop(), 'step'), stepQueue = [];
    // The completion card waits for the memory cutscene to finish, then stays until the player closes it.
    if (achieveQueue.length && !achieveOn && refs.cutscene.hidden && !s.cutscene) {
      const id = achieveQueue.shift(), c = q.cards.find(x => x.id === id);
      achieveOn = id; if (taskShown) closeTaskPop();
      setText(refs['achieve-icon'], c.icon);
      setText(refs['achieve-title'], c.who + ' · ' + c.title);
      setText(refs['achieve-text'], '你得到了信物「' + c.item + '」。' + (q.seen >= q.cards.length ? '三个信物都找到了！可以点「看结局 · 回忆电影」。' : '还剩 ' + (q.cards.length - q.seen) + ' 个过往。'));
      refs['achieve-stars'].replaceChildren(...q.cards.map(x => element('span', x.finished ? 'c-on' : '', x.finished ? x.icon : '？')));
      if (refs['event-banner']) refs['event-banner'].classList.remove('c-show');
      if (refs['center-pop']) { refs['center-pop'].classList.remove('c-show'); refs['center-pop'].hidden = true; }
      refs.achieve.hidden = false; playSound('discover');
    }
  }
  // Round 16 (D): short memory cutscene after picking up a 信物. Controls are locked while it plays; skippable.
  // Round 18: every story beat (talk / gift) and every memory opens with a forced short cutscene: the camera
  // circles the place and a small animated scene plays. No input and no skip during it. Then, for a memory, the
  // memory lines (the warm text the user liked); then the achievement card; then control comes back.
  // Round 19: the story's memory is a 3D scene in the world itself (diorama.js updateStage) — the real story ball,
  // memory balls walking in, the props — while the camera moves round the place. It plays only after the story's
  // last step. The player has no control until it is over: first the scene (no skip), then the warm memory lines,
  // each one stays until the player clicks / taps / presses a key; then the achievement card. All world UI hides.
  let cutsceneSeen = 0, cutsceneTimer = null, cutsceneLine = 0, sceneRaf = 0, lineWaiting = false;
  const SCENE_SECONDS = {memory: 8};
  const residentColor = (s, name) => { const r = [...(s.residents || []), ...(s.deceased || [])].find(x => x.name === name); return '#' + ((r?.color ?? 0xf2e6c9).toString(16).padStart(6, '0')); };
  let lineAdvance = null;
  refs.cutscene.addEventListener('click', () => { if (lineWaiting && lineAdvance) lineAdvance(); });
  window.addEventListener?.('keydown', e => {
    if (refs.cutscene.hidden) return;
    e.stopPropagation(); if (e.key !== 'Tab') e.preventDefault();
    if (lineWaiting && lineAdvance && [' ', 'Enter', 'e', 'E', 'ArrowRight'].includes(e.key)) lineAdvance();
  }, true);
  // Round 20 (4): the memory is played as the PAST, beat by beat. The world fades out to a cream page ("很久以前……"),
  // then comes back in old-photo colours with the present taken away (no buildings, no other balls, no weather of
  // today — diorama.js builds a small old set for the story and its own weather: snow, night, mist). Each line of
  // the memory is one beat: the line shows while that beat plays, slowly (BEAT_SECONDS), and a click moves on only
  // after it has played. After the last beat: the achievement card.
  const BEAT_SECONDS = 6.5, BEAT_MIN = 4.6, AWAY_SECONDS = 2.6;
  const PAST_MOOD = {xiaowu: ['night', 'night snow'], taotao: ['snow', 'thaw'], doudou: ['fog', 'fog', ''], naituan: ['', 'snow', 'snow']};
  function updateCutscene(s) {
    const c = s.cutscene, box = refs.cutscene;
    if (!c) { cutsceneSeen = 0; if (!box.hidden) endCutscene(false); return; }
    if (c.serial === cutsceneSeen) return;
    cutsceneSeen = c.serial;
    const def = PASTS.find(d => d.id === c.id), kind = c.kind || 'memory';
    const at = c.at || s.ball, an = c.at?.anchor || {x: at.x, z: at.z - 1};
    let dx = at.x - an.x, dz = at.z - an.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const lines = def.memory || [], total = AWAY_SECONDS + lines.length * BEAT_SECONDS;
    hideFragPop(); if (refs['gallery-modal']) refs['gallery-modal'].hidden = true;
    box.hidden = false; cutsceneLine = 0; lineWaiting = false; box.classList.add('c-scene-on', 'c-away'); box.classList.remove('c-lines-on'); box.dataset.kind = kind;
    frame.classList.add('c-in-scene', 'c-past'); frame.dataset.pastMood = '';
    refs['cutscene-skip'].hidden = true; setText(refs['cutscene-line'], ''); setText(refs['cutscene-hint'], '');
    setText(refs['cutscene-kicker'], '很久以前……');
    setText(refs['cutscene-title'], def.who + ' · ' + def.title);
    playSound(def.sound === 'bell' ? 'pickup' : def.sound === 'light' ? 'pulse' : 'discover');
    const t0 = performance.now();
    let beatAt = 0;
    c.beat = -1;
    cancelAnimationFrame(sceneRaf);
    const startBeat = i => {
      c.beat = i; beatAt = performance.now(); cutsceneLine = i + 1; lineWaiting = false;
      frame.dataset.pastMood = (PAST_MOOD[def.id] || [])[i] || '';
      setText(refs['cutscene-line'], lines[i]);
      refs['cutscene-line'].classList.remove('c-fade'); void refs['cutscene-line'].offsetWidth; refs['cutscene-line'].classList.add('c-fade');
      setText(refs['cutscene-hint'], '');
    };
    lineAdvance = () => {
      if (!lineWaiting) return;               // the beat is still playing: wait for it
      if (c.beat >= lines.length - 1) { lineAdvance = null; endCutscene(true); return; }
      startBeat(c.beat + 1);
    };
    const tickScene = () => {
      if (box.hidden) return;
      const t = (performance.now() - t0) / 1000, k = Math.min(1, t / total);
      if (c.beat < 0 && t >= AWAY_SECONDS) { box.classList.remove('c-away', 'c-scene-on'); box.classList.add('c-lines-on'); startBeat(0); }
      if (c.beat >= 0 && !lineWaiting && (performance.now() - beatAt) / 1000 >= BEAT_MIN) {
        lineWaiting = true;
        setText(refs['cutscene-hint'], c.beat >= lines.length - 1 ? '点一下，收下这份回忆 ▸' : '点一下继续 ▸');
      }
      // Camera: one slow arc round the old set for the whole memory, coming a little closer.
      const swing = .55 - .9 * k, r = 4.4 - 1.3 * k;
      const fx = dx * Math.cos(swing) + dz * Math.sin(swing), fz = dz * Math.cos(swing) - dx * Math.sin(swing);
      focusOn({x: at.x - dx * .45, z: at.z - dz * .45, y: .6, from: {x: at.x + fx * r, y: 2.1 - .7 * k, z: at.z + fz * r}});
      sceneRaf = requestAnimationFrame(tickScene);
    };
    tickScene();
  }
  // Round 18: weather you can see. 寒流 / 暴风雪 → frost creeping in from the screen edges (no scary text);
  // 大雾 → a thick veil with only a small clear circle around the world ball.
  // Round 22: Prominent top-center banner when major weather / sickness / sweep results hit.
  let lastBannerEventId = 0, bannerTimer = 0, centerPopTimer = 0;
  let trackedEmKey = null, trackedEmTitle = '', trackedEmSolved = 0;
  function showCenterPop(title, sub, tone = '') {
    const el = refs['center-pop']; if (!el) return;
    setText(refs['center-pop-title'], title);
    setText(refs['center-pop-sub'], sub || '');
    el.classList.toggle('c-danger', tone === 'danger');
    el.classList.toggle('c-info', tone === 'info');
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('c-show'));
    clearTimeout(centerPopTimer);
    centerPopTimer = setTimeout(() => { el.classList.remove('c-show'); setTimeout(() => { if (!el.classList.contains('c-show')) el.hidden = true; }, 380); }, 4400);
  }
  function showBanner(title, sub, tone = '') {
    const el = refs['event-banner']; if (!el) return;
    setText(refs['event-banner-title'], title);
    setText(refs['event-banner-sub'], sub || '');
    el.className = 'c-event-banner c-show' + (tone ? ' c-' + tone : '');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.classList.remove('c-show'), 4200);
  }
  function updateEventBanner(s) {
    if (s.practice || s.ended) { trackedEmKey = null; trackedEmSolved = 0; lastFragShownSeq = 0; return; }
    // Round 39: 100% reliable state-driven fragment showcase popup (triggers on EVERY auto-pickup or drop fragment!)
    const lc = s.gallery?.lastCollected;
    if (!lc) {
      if (lastFragShownSeq > 0) lastFragShownSeq = 0;
    } else if (!s.cutscene && (lc.seq || 0) > lastFragShownSeq) {
      lastFragShownSeq = lc.seq;
      const f = VISITOR_FRAGMENTS.find(x => x.id === lc.id);
      if (f) {
        const en = isEn(), cnt = (s.gallery.collected || []).length;
        const fromDrop = lc.source === 'drop';
        showFragPop({
          kicker: fromDrop
            ? (en ? `✨ Sketch Fragment Dropped! (${cnt}/10)` : `✨ 投放时降落了画作碎片（${cnt}/10）`)
            : (en ? `✨ Sketch Fragment Found (${cnt}/10)` : `✨ 发现画作碎片（${cnt}/10）`),
          title: en ? f.enTitle : f.title,
          img: f.img,
          desc: en
            ? `This visitor drawing gave Average Ball its "${f.enTrait}". Keep exploring corners or using 📦 Drop to find all 10!`
            : `这张观众手绘为「平均值小球」贡献了特征：${f.trait}。继续逛逛岛上角落或使用「📦 投放」收集全部 10 张碎片吧！`
        });
        playSound('discover');
      }
    }
    // Round 39: State-driven emergency start & resolution — SINGLE crisp popup only (never duplicate!)
    if (s.run?.mode === 'journey') {
      const solvedNow = s.run.emergenciesSolved || 0;
      if (solvedNow < trackedEmSolved) { trackedEmSolved = solvedNow; trackedEmKey = null; }
      const em = s.run.emergency;
      if (em) {
        const key = (em.kind || '') + ':' + Math.round(em.startedAt || 0);
        if (key !== trackedEmKey) {
          trackedEmKey = key;
          trackedEmTitle = em.title || '突发危机';
          const detail = (em.what || '') + (em.todo ? ' · ' + em.todo : '');
          showCenterPop('⚠ 紧急事件：' + trackedEmTitle, detail || '请先解决眼前的危机！', 'danger');
        }
      } else if (solvedNow > trackedEmSolved) {
        trackedEmSolved = solvedNow;
        const doneTitle = trackedEmTitle;
        trackedEmKey = null;
        showCenterPop('✨ 危机解除！', (doneTitle ? '「' + doneTitle + '」已解决！' : '') + '主线故事已重新解锁，继续探索吧！');
      } else if (trackedEmKey !== null) {
        const doneTitle = trackedEmTitle;
        trackedEmKey = null;
        showCenterPop('⏳ 危机暂告一段落', (doneTitle ? '「' + doneTitle + '」已结束，' : '') + '主线故事已重新解锁。');
      }
    }
    if (!s.events?.length || s.cutscene) return;
    if (lastBannerEventId === 0) { lastBannerEventId = s.events.at(-1).id || 0; return; }
    const fresh = s.events.filter(e => e.id > lastBannerEventId);
    if (!fresh.length) return;
    lastBannerEventId = fresh.at(-1).id;
    const isJourney = s.run?.mode === 'journey';
    for (const e of fresh) {
      const t = e.text || '';
      if (e.kind === 'averageTalk' || e.kind === 'fragment') continue;
      if (t.includes('做成了「雾灯」')) { showBanner('💡 学会永久技能：雾灯！', '大雾里看得更远、扫雾更准，快去找豆豆吧', 'good'); break; }
      if (t.includes('冬天结束了')) { showBanner('☀ 冬天结束了！', '点左上角「继续探索」，安静补完剩下的故事', 'good'); break; }
      // In journey mode, emergency start/resolve/timeout are handled by the single center-pop above (no duplicate banners!)
      if (isJourney) continue;
      if (t.startsWith('时间到了：')) { showBanner('⏰ 紧急事件超时！', t.replace('时间到了：', ''), 'danger'); break; }
      if (t.includes('冬末暴风雪')) { showBanner('❄ 冬末暴风雪来了！', '撑过最后 1 分钟冬天就结束 · 快带大家进团团屋或巨碑光圈', 'danger'); break; }
      if (t.includes('寒流')) { showBanner('❄ 寒流来了！', '屋外骤冷 · 先点亮巨碑或带小球回团团屋', 'danger'); break; }
      if (t.includes('糟糕！大雾卷回来')) { showBanner('🌫 糟糕！大雾卷回来了！', '比刚才更浓了 · 小心投放砸房和迷路', 'danger'); break; }
      if (t.includes('扫雾成功')) { showBanner('✨ 扫雾成功！大雾散开了！', '视野恢复清晰', 'good'); break; }
      if (t.includes('雾飘到了岛外围')) { showBanner('🌫 巨碑附近清了，但外围雾更浓！', '注意岛边的小球别走丢', ''); break; }
      if (e.kind === 'weather' && (t.includes('起雾') || t.includes('大雾'))) { showBanner('🌫 大雾来了！', '先去巨碑按 E 扫雾 · 雾里更容易生病、投放可能砸坏房子', ''); break; }
      if (e.kind === 'critical' && t.includes('冻僵昏睡')) { showBanner('❗ 有小球冻僵昏睡了！', t, 'danger'); break; }
      if (e.kind === 'sick') { showBanner('❗ 有小球生病了！', t + ' 快带它去暖和的地方', 'danger'); break; }
      if (e.kind === 'lost') { showBanner('？ 有小球在雾里走丢了！', t + ' 顺着指引带它回家', ''); break; }
    }
  }
  function updateVeils(s) {
    const live = !s.ended && !s.practice;
    if (refs['emergency-frame']) refs['emergency-frame'].hidden = !(live && !s.cutscene && s.run?.mode === 'journey' && s.run.emergency);
    const q = live && (s.run?.mode === 'survival' || (s.run?.mode === 'journey' && !s.run.winterOver)) ? survivalQuest(s) : null;
    const frost = !!q?.urgent?.some(u => u.text.startsWith('❄'));
    refs.frost.hidden = !frost;
    const fog = live && !s.cutscene && s.weather?.kind === 'fog'; // Round 20: no fog of today inside a memory
    refs.fogveil.hidden = false;
    if (fog) {
      // Round 19/22: smooth 3.2s fade driven solely by --fog-a.
      const k = fogStrengthAt(s, s.ball), lamp = (s.tech || []).includes('lanterns') ? 1.5 : 1;
      refs.fogveil.style.setProperty('--fog-a', String(Math.min(.46, k * .45).toFixed(2)));
      refs.fogveil.style.setProperty('--fog-r', Math.round(Math.min(34, 10 / Math.max(.3, k)) * lamp) + 'vmin');
    } else {
      refs.fogveil.style.setProperty('--fog-a', '0');
    }
    updateEventBanner(s);
  }
  function endCutscene(tell) {
    clearTimeout(cutsceneTimer); cancelAnimationFrame(sceneRaf); refs.cutscene.hidden = true; refs.cutscene.classList.remove('c-scene-on', 'c-lines-on');
    lineWaiting = false; frame.classList.remove('c-in-scene', 'c-past'); refs.cutscene.classList.remove('c-away'); delete frame.dataset.pastMood;
    focusOn(null);
    if (tell) command({type: 'skipCutscene'});
  }
  // Ending animations on a 2D canvas: simple drawn balls, a lamp, a bonfire, snow.
  function drawBall(c, x, y, r, color, face, blush) {
    c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    if (blush) { c.fillStyle = 'rgba(240,120,110,.45)'; for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(x + sx * r * .48, y + r * .18, r * .2, r * .12, 0, 0, TAU); c.fill(); } }
    c.fillStyle = '#26332c';
    if (face === 'happy') { c.lineWidth = r * .09; c.strokeStyle = '#26332c'; for (const sx of [-1, 1]) { c.beginPath(); c.arc(x + sx * r * .34, y - r * .08, r * .16, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } }
    else { for (const sx of [-1, 1]) { c.beginPath(); c.arc(x + sx * r * .34, y - r * .1, r * .08, 0, TAU); c.fill(); } }
    c.strokeStyle = '#5a3f36'; c.lineWidth = r * .08; c.beginPath();
    if (face === 'happy') c.arc(x, y + r * .18, r * .26, .15 * Math.PI, .85 * Math.PI);
    else if (face === 'sad') c.arc(x, y + r * .5, r * .22, 1.2 * Math.PI, 1.8 * Math.PI);
    else { c.moveTo(x - r * .14, y + r * .28); c.lineTo(x + r * .14, y + r * .28); }
    c.stroke();
  }
  function drawLamp(c, x, y, s, glow) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (glow > 0) { const g = c.createRadialGradient(0, -40, 4, 0, -40, 220); g.addColorStop(0, 'rgba(255,206,120,' + (.75 * glow).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,206,120,0)'); c.fillStyle = g; c.fillRect(-240, -280, 480, 480); }
    c.fillStyle = '#4a4038'; c.fillRect(-6, -30, 12, 60); c.fillRect(-26, 28, 52, 8);
    c.fillStyle = 'rgba(255,214,130,' + (.25 + .75 * glow).toFixed(3) + ')'; c.fillRect(-18, -62, 36, 34);
    c.fillStyle = '#4a4038'; c.beginPath(); c.moveTo(-24, -62); c.lineTo(0, -80); c.lineTo(24, -62); c.closePath(); c.fill();
    c.restore();
  }
  const TAU = Math.PI * 2;
  function drawEnding(canvas, s, p) {
    const W = canvas.width = canvas.clientWidth || 1280, H = canvas.height = canvas.clientHeight || 720, c = canvas.getContext('2d');
    const id = s.ending?.id || 'lamp', ease = t => t * t * (3 - 2 * t);
    const residents = [...(s.residents || []), ...(s.deceased || [])];
    const colors = residents.map(r => '#' + (r.color ?? 0xf2e6c9).toString(16).padStart(6, '0'));
    const snow = (n, alpha, speed) => { c.fillStyle = 'rgba(240,246,255,' + alpha + ')'; for (let i = 0; i < n; i++) { const x = ((i * 97.3) % W + Math.sin(p * 6 + i) * 12), y = ((i * 53.7 + p * speed * H) % H); c.beginPath(); c.arc(x, y, 1.5 + (i % 3), 0, TAU); c.fill(); } };
    if (id === 'life') {
      // 冬末的生活: everyone gathers around a bonfire, happy smiling faces.
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2b3350'); sky.addColorStop(1, '#6b5a52'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
      snow(40, .35, .3);
      const cx = W / 2, cy = H * .62, zoom = 1 + .12 * ease(p);
      c.save(); c.translate(cx, cy); c.scale(zoom, zoom); c.translate(-cx, -cy);
      const glow = c.createRadialGradient(cx, cy, 10, cx, cy, 380); glow.addColorStop(0, 'rgba(255,170,80,.75)'); glow.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = glow; c.fillRect(0, 0, W, H);
      const n = Math.max(3, Math.min(6, colors.length || 6));
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (.1 + .8 * i / (n - 1)) + Math.PI, gather = ease(Math.min(1, p / .5));
        const dist = 170 + (1 - gather) * 420, x = cx + Math.cos(a) * dist * 1.3, y = cy + Math.sin(a) * dist * .55 + 40;
        drawBall(c, x, y + Math.sin(p * 12 + i) * 3, 46, colors[i] || '#f2e6c9', 'happy', true);
      }
      c.fillStyle = '#5a3b26'; c.save(); c.translate(cx, cy + 30); c.rotate(.4); c.fillRect(-60, -7, 120, 14); c.rotate(-.8); c.fillRect(-60, -7, 120, 14); c.restore();
      for (let k = 0; k < 3; k++) { const f = (p * 3 + k / 3) % 1; c.fillStyle = ['#ffdf7a', '#ff9a3c', '#f26b2c'][k]; c.beginPath();
        c.moveTo(cx - 34 + k * 8, cy + 26); c.quadraticCurveTo(cx - 20, cy - 40 - 30 * Math.sin(p * 20 + k), cx + Math.sin(p * 15 + k) * 10, cy - 80 + k * 18 + f * 6); c.quadraticCurveTo(cx + 30, cy - 30, cx + 34 - k * 8, cy + 26); c.fill(); }
      c.restore();
    } else if (id === 'lamp') {
      // 灯火还在: the surviving balls look at each other and nuzzle, then the camera moves to the lamp and pulls away.
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1f2a3d'); sky.addColorStop(1, '#4a4f5e'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
      snow(50, .4, .25);
      const alive = Math.max(1, (s.residents || []).length), phase = p < .45 ? p / .45 : 1, after = Math.max(0, (p - .45) / .55);
      const zoom = 1 - .72 * ease(after), pan = ease(Math.min(1, after / .6));
      c.save(); c.translate(W / 2, H * .6); c.scale(zoom, zoom); c.translate(-W / 2 + pan * W * .32, -H * .6);
      const n = Math.min(6, alive);
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), nuzzle = Math.sin(phase * Math.PI * 2) * 6;
        const x = W / 2 - 330 + side * (60 - 18 * ease(phase)) - side * nuzzle * .0 + (side < 0 ? -row * 90 : row * 90) * 0 + (i - (n - 1) / 2) * 95;
        drawBall(c, x + (x < W / 2 - 330 ? 0 : 0), H * .6 + Math.abs(nuzzle) * .3, 48, colors[i] || '#f2e6c9', 'happy', true);
      }
      drawLamp(c, W / 2, H * .6 - 10, 1.1, .9);
      c.restore();
    } else if (id === 'out') {
      // 灯灭了: start on the lamp, it slowly dims; snow falls; pull away until everything is dark and lifeless.
      const dark = ease(Math.min(1, p / .7)), zoom = 1.6 - 1.35 * ease(p);
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1a2233'); sky.addColorStop(1, '#2e3442'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
      c.save(); c.translate(W / 2, H * .58); c.scale(zoom, zoom); c.translate(-W / 2, -H * .58);
      drawLamp(c, W / 2, H * .58, 1.2, Math.max(0, 1 - ease(Math.min(1, p / .55))));
      for (let i = 0; i < Math.min(6, colors.length); i++) { const x = W / 2 + (i - 2.5) * 120, y = H * .58 + 120 + (i % 2) * 30;
        c.save(); c.translate(x, y + 30); c.rotate(Math.PI / 2 * .0); c.globalAlpha = .55; drawBall(c, 0, 18, 40, '#9aa3ad', 'sad', false); c.restore(); }
      c.restore();
      snow(120, .55, .6);
      c.fillStyle = 'rgba(4,6,10,' + (.92 * dark).toFixed(3) + ')'; c.fillRect(0, 0, W, H);
    } else if (id === 'memory' || id === 'partial' || id === 'family') {
      // Round 33 · 2D memory polaroids; for Best Ending (一家人 / Family), the dark backdrop fades transparent first to reveal the LIVE 3D island celebration behind, then the polaroids gently fade away!
      c.clearRect(0, 0, W, H);
      const seen = memoriesSeen(s), n = seen.length, total = endingSeconds(s), t = p * total;
      const per = id === 'family' ? 5.8 : 6.2;
      const montageEnd = per * Math.max(1, n);
      const finale = t > montageEnd;
      const ft = Math.max(0, t - montageEnd);
      // For 'family', backdrop stays warm-opaque during montage & fan-out, then fades smoothly to transparent (ft 1.0..4.0s) revealing the live 3D circle!
      const bgAlpha = (id === 'family' && finale) ? Math.max(0, 1 - ease(Math.min(1, ft / 1.4))) : 1;
      if (bgAlpha > .005) {
        c.save(); c.globalAlpha = bgAlpha;
        const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#231e1b'); bg.addColorStop(1, '#43352a');
        c.fillStyle = bg; c.fillRect(0, 0, W, H);
        c.restore();
      }
      // Subtle warm golden vignette around the edges once the live 3D celebration shines through
      if (id === 'family' && finale && bgAlpha < .95) {
        const vigA = (1 - bgAlpha) * .55;
        const vig = c.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .28, W / 2, H * .5, Math.max(W, H) * .72);
        vig.addColorStop(0, 'rgba(255,220,145,0)');
        vig.addColorStop(1, 'rgba(32,24,18,' + vigA.toFixed(3) + ')');
        c.fillStyle = vig; c.fillRect(0, 0, W, H);
      }
      const fw = Math.min(W * .54, H * .5 * 1.6), fh = fw / 1.6;
      const frameAt = (def, i, local, alpha, x, y, scale, tilt) => {
        if (alpha <= .005) return;
        c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(tilt); c.scale(scale, scale);
        c.fillStyle = '#fbf6ea'; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 30; c.fillRect(-fw / 2 - 16, -fh / 2 - 16, fw + 32, fh + 64); c.shadowBlur = 0;
        c.save(); c.beginPath(); c.rect(-fw / 2, -fh / 2, fw, fh); c.clip(); c.translate(-fw / 2, -fh / 2);
        const zoom = 1 + .06 * Math.min(1, local / per); c.translate(fw / 2, fh / 2); c.scale(zoom, zoom); c.translate(-fw / 2, -fh / 2);
        drawStoryScene(c, fw, fh, def.id, Math.min(local, 5.2), {color: residentColor(s, def.who)}); c.restore();
        c.fillStyle = '#5a4a3a'; c.font = '600 ' + Math.round(fh * .07) + 'px "PingFang SC","Noto Sans CJK SC",serif'; c.textAlign = 'center';
        c.fillText(tr(def.who) + ' · ' + tr(def.title), 0, fh / 2 + 36); c.restore();
      };
      seen.forEach((def, i) => {
        if (finale) {
          // Round 36 (redo): for 'family', NO photo fan-out at all — go straight into the pure 3D happy family celebration!
          if (id === 'family') return;
          const k = ease(Math.min(1, ft / 2.2));
          const x = W / 2 + (i - (n - 1) / 2) * W * .29 * k;
          const y = H * .42 + (i % 2 ? 9 : -9) * k;
          const sc = 1 - .5 * k * (n > 1 ? 1 : .3);
          frameAt(def, i, per, 1, x, y, sc, (i - (n - 1) / 2) * .06 * k);
          return;
        }
        const local = t - i * per; if (local < -.7 || local > per + .8) return;
        const alpha = Math.max(0, Math.min(1, (local + .7) / .85, (per + .8 - local) / .85));
        frameAt(def, i, Math.max(0, local), alpha, W / 2, H * .43, 1, (i % 2 ? .018 : -.018));
      });
      snowGlow(c, W, H, t);
    } else {
      // Round 32 · 过路人: unhurried warm golden-dusk horizon, World Orb glides away with its golden HEADBAND high on its head (matching in-game World Orb).
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#465468'); sky.addColorStop(.48, '#a8968a'); sky.addColorStop(.76, '#e8cda5'); sky.addColorStop(1, '#c9ba9b');
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      const sun = c.createRadialGradient(W * .5, H * .56, 10, W * .5, H * .56, W * .35);
      sun.addColorStop(0, 'rgba(255,232,178,.72)'); sun.addColorStop(1, 'rgba(255,220,160,0)');
      c.fillStyle = sun; c.fillRect(0, 0, W, H);
      c.fillStyle = '#8b8d7e';
      c.beginPath(); c.moveTo(0, H * .6); c.quadraticCurveTo(W * .25, H * .5, W * .52, H * .58);
      c.quadraticCurveTo(W * .78, H * .52, W, H * .59); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
      c.fillStyle = '#a9b288';
      c.beginPath(); c.moveTo(0, H * .64); c.quadraticCurveTo(W * .5, H * .57, W, H * .65);
      c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
      c.fillStyle = 'rgba(218,198,162,.65)';
      c.beginPath();
      c.moveTo(W * .43, H); c.quadraticCurveTo(W * .47, H * .78, W * .495, H * .59);
      c.lineTo(W * .51, H * .59); c.quadraticCurveTo(W * .55, H * .78, W * .60, H);
      c.closePath(); c.fill();
      const walk = ease(p);
      for (let i = 0; i < 8; i++) {
        const fp = i / 9;
        if (fp > walk - .05) continue;
        const fade = Math.max(0, 1 - (walk - fp) * 2.2) * .45;
        const fx = W * (.51 - fp * .01 + Math.sin(fp * 5) * .015 + (i % 2 ? .012 : -.012) * (1 - fp));
        const fy = H * (.90 - fp * .30);
        c.fillStyle = 'rgba(120,104,82,' + fade.toFixed(3) + ')';
        c.beginPath(); c.ellipse(fx, fy, 11 * (1 - fp * .65), 4.5 * (1 - fp * .65), 0, 0, TAU); c.fill();
      }
      const scale = 1 - .68 * walk;
      const ox = W * (.51 - walk * .01 + Math.sin(walk * 5) * .015);
      const oy = H * (.84 - .27 * walk) - Math.abs(Math.sin(p * 14)) * 9 * scale;
      c.fillStyle = 'rgba(72,78,56,' + (.28 * (1 - walk * .6)).toFixed(3) + ')';
      c.beginPath(); c.ellipse(ox, H * (.84 - .27 * walk) + 56 * scale, 52 * scale, 15 * scale, 0, 0, TAU); c.fill();
      c.save(); c.globalAlpha = Math.max(.22, 1 - Math.max(0, (p - .78) / .22) * .78);
      drawWorldOrb(c, ox, oy, 66 * scale, Math.sin(p * 10) * .08, false);
      c.restore();
      snowGlow(c, W, H, p * 7);
    }
  }
  // Round 32: Shared World Orb drawer — golden headband sits high across the upper crown/head (matching the in-game World Orb, NEVER around the waist!)
  function drawWorldOrb(c, x, y, r, sway = 0, happy = false) {
    c.save(); c.translate(x, y);
    const og = c.createRadialGradient(-r * .27, -r * .33, r * .14, 0, 0, r * 1.03);
    og.addColorStop(0, '#f4fae8'); og.addColorStop(.7, '#d6ecc6'); og.addColorStop(1, '#b6cfa4');
    c.fillStyle = og; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    // Golden headband / crown ribbon high on the forehead/crown (y = -0.44*r, well above eyes & waist)
    c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
    c.strokeStyle = '#b49152'; c.lineWidth = Math.max(3, r * .105); c.lineCap = 'round';
    c.beginPath(); c.ellipse(0, -r * .44, r * .92, r * .22, -.16, 0, Math.PI); c.stroke();
    c.restore();
    // Twin leaf sprouts on top of the head
    c.fillStyle = '#77a879'; c.beginPath(); c.ellipse(r * .15, -r * 1.08, r * .135, r * .29, .42 + sway, 0, TAU); c.fill();
    c.fillStyle = '#e8ae53'; c.beginPath(); c.ellipse(-r * .15, -r * 1.05, r * .12, r * .24, -.48 + sway, 0, TAU); c.fill();
    if (happy) {
      c.fillStyle = 'rgba(240,120,110,.38)';
      for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(sx * r * .44, r * .14, r * .17, r * .1, 0, 0, TAU); c.fill(); }
      c.strokeStyle = '#263932'; c.lineWidth = Math.max(2, r * .07); c.lineCap = 'round';
      c.beginPath(); c.arc(-r * .3, -r * .02, r * .13, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
      c.beginPath(); c.arc(r * .3, -r * .02, r * .13, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
      c.beginPath(); c.arc(0, r * .18, r * .16, Math.PI * .15, Math.PI * .85); c.stroke();
    }
    c.restore();
  }
  function memoriesSeen(s) {
    const all = (s.run?.pasts || []).map(x => ({x, def: PASTS.find(d => d.id === x.id)})).filter(o => o.def);
    const done = all.filter(o => o.x.done).sort((a, b) => (a.x.doneAt ?? 0) - (b.x.doneAt ?? 0)).map(o => o.def);
    return done.length ? done : all.map(o => o.def);
  }
  function endingSeconds(s) {
    const id = s?.ending?.id;
    if (id === 'family') return Math.max(ENDING_SECONDS, memoriesSeen(s).length * 5.8 + 22.0);
    if (id === 'memory' || id === 'partial') return Math.max(ENDING_SECONDS, memoriesSeen(s).length * 6.2 + 4.8);
    return ENDING_SECONDS;
  }
  function snowGlow(c, W, H, t) { c.fillStyle = 'rgba(255,236,200,.5)'; for (let i = 0; i < 40; i++) { const x = (i * 131.7) % W, y = (i * 71.3 + t * 22) % H; c.globalAlpha = .25 + .25 * Math.sin(t * 2 + i); c.beginPath(); c.arc(x, y, 2 + i % 3, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  // Round 32: unhurried ending film — no Skip button; click anywhere to gently advance to the next beat or speed up.
  let endingAnimFor = null, endingAnimState = null, endingAnimElapsed = 0, endingAnimLast = 0, endingAnimRate = 1, endingAnimDone = new Set(), endingRaf = 0;
  if (typeof window !== 'undefined') window.__ucugReplayEnding = () => { endingAnimFor = null; endingAnimDone.clear(); };
  const ENDING_SECONDS = 12.0;
  const endingKey = s => (s?.seed ?? 0) + '|' + (s?.ending?.id || '') + '|' + (s?.ending?.tags?.join(',') || '');
  function nudgeEndingAnim(s) {
    if (!s || refs['ending-anim'].hidden) return;
    const id = s.ending?.id, total = endingSeconds(s);
    if (['memory', 'partial', 'family'].includes(id)) {
      const per = id === 'family' ? 5.8 : 6.2, n = Math.max(1, memoriesSeen(s).length), montageEnd = per * n;
      if (endingAnimElapsed < montageEnd - .35) {
        const nextBeat = (Math.floor(endingAnimElapsed / per) + 1) * per + .05;
        endingAnimElapsed = Math.min(montageEnd + .05, nextBeat);
      } else if (id === 'family' && endingAnimElapsed < montageEnd + 1.5) {
        endingAnimElapsed = montageEnd + 1.6;
      } else {
        finishEndingAnim(s);
      }
      return;
    }
    if (endingAnimRate < 2.5) endingAnimRate = 3.0;
    else finishEndingAnim(s);
  }
  function updateEndingAnim(s, ending) {
    const box = refs['ending-anim'];
    if (!ending) { box.hidden = true; endingAnimFor = null; return; }
    const key = endingKey(s);
    if (endingAnimFor !== key) {
      endingAnimFor = key; endingAnimState = s;
      if (endingAnimDone.has(key)) return;
      endingAnimElapsed = 0; endingAnimLast = performance.now(); endingAnimRate = 1; box.hidden = false;
      setText(refs['ending-anim-title'], s.ending?.title || '');
      playSound(s.ending?.id === 'out' ? 'season' : 'discover');
      cancelAnimationFrame(endingRaf);
      const loop = () => {
        const now = performance.now();
        endingAnimElapsed += Math.min(.1, (now - endingAnimLast) / 1000) * endingAnimRate;
        endingAnimLast = now;
        const total = endingSeconds(s);
        drawEnding(refs['ending-canvas'], s, Math.min(1, endingAnimElapsed / total));
        if (endingAnimElapsed < total && !box.hidden) endingRaf = requestAnimationFrame(loop); else finishEndingAnim(s);
      };
      loop();
    }
  }
  function finishEndingAnim(s) {
    endingAnimDone.add(typeof s === 'string' ? s : endingKey(s)); refs['ending-anim'].hidden = true; cancelAnimationFrame(endingRaf);
    refs.summary.hidden = false;
    if ((s.walk?.pts?.length || 0) >= 2) showTrail();
  }
  function updateGoalPanel(s, exhibit) {
    const run = s.run, show = !!run && !s.ended && !s.practice;
    refs['goal-panel'].hidden = !show;
    if (!show) return;
    for (const bar of goalBars.values()) bar.used = false;
    let rows;
    if (run.mode === 'survival') {
      const q = survivalQuest(s);
      setText(refs['goal-mode'], '生存模式 · ' + (q?.difficulty || '简单'));
      setText(refs['goal-time'], q ? '剩 ' + q.leftText + ' · 在世 ' + q.alive + '/' + q.total : '');
      setText(refs['goal-win'], '');
      paintQuest(q);
      rows = [];
    } else if (run.mode === 'journey') {
      const pasts = run.pasts || [], done = pasts.filter(p => p.done).length;
      const em = run.emergency;
      setText(refs['goal-mode'], em ? '⚠ 紧急事件进行中' : '主线 · 探索三个小球的过往');
      setText(refs['goal-time'], '已完成 ' + done + ' / 3 · 无时间限制');
      setText(refs['goal-win'], '');
      paintQuest(null);
      rows = [];
    } else {
      const pasts = run.pasts || [], done = pasts.filter(p => p.done).length;
      setText(refs['goal-mode'], '探索模式 · 没有时间限制');
      setText(refs['goal-time'], '过往 ' + done + ' / 3');
      setText(refs['goal-win'], '这一趟，去看看这三个小球的过往');
      paintQuest(null);
      rows = [];
    }
    refs['goal-panel'].classList.toggle('c-goal-survival', run.mode === 'survival' || (run.mode === 'journey' && !run.winterOver));
    const key = run.mode + rows.length;
    if (key !== goalKey) { goalKey = key; refs['goal-bars'].replaceChildren(...rows); }
    refs['goal-food'].hidden = run.mode !== 'survival';
    if (run.mode !== 'survival') setText(refs['goal-food'], '');
    const g = readGoal();
    updatePastList(s);
    refs['goal-now'].hidden = run.mode === 'survival' || run.mode === 'explore' || run.mode === 'journey';
    setText(refs['goal-now'], g ? g.label + (g.hint ? ' · ' + g.hint : '') : '👉 照你的节奏来');
    updateTaskPop(s);
    updateOffer(s);
  }
  // When a lower ending is reached, the player chooses: stop here, or stay and aim higher.
  let offerShown = '';
  function updateOffer(s) {
    const offer = s.run?.offer;
    const key = offer ? s.run.mode + offer.tier + ':' + offer.at : '';
    refs.offer.hidden = !offer;
    if (!offer || key === offerShown) return;
    offerShown = key;
    const ending = s.run.mode === 'survival' ? SURVIVAL_ENDINGS[offer.tier] : {title: '这片小岛，你走遍了', description: '翻开的图鉴、走过的地方、遇见的天气和找到的小东西，都在这一趟里。'};
    setText(refs['offer-kicker'], s.run.mode === 'survival' ? '达成结局 ' + offer.tier + ' / 4' : '探索完成');
    setText(refs['offer-title'], ending.title);
    setText(refs['offer-desc'], ending.description);
    setText(refs['offer-help'], s.run.mode === 'survival'
      ? (offer.tier < 2 ? '留下来：让大家吃饱、多去碑旁取暖，第 5–9 分钟有机会达成「家里有余温」。' : '留下来：撑到冬末全员都在，就是「冬末的生活」；做得更好还有「被记住的冬天」。') + ' 小心——帮忙也会有代价（比如人挤在一处会把果子摘光、巨碑亮多了会落灰）。'
      : '留下来：世界会继续，下一个冬天也照样到来。');
    if (!readExhibit().paused) onExhibit({type: 'pause', value: true});
    playSound('discover');
  }
  const chooseOffer = stay => {
    if (readExhibit().paused) onExhibit({type: 'pause', value: false});
    const result = command({type: 'runChoice', stay});
    showStatus(result?.message); refs.offer.hidden = true; update();
  };
  refs['offer-stop'].addEventListener('click', () => chooseOffer(false));
  refs['offer-stay'].addEventListener('click', () => chooseOffer(true));
  refs['staff-link'].addEventListener('click', () => {
    operator = true;
    try { localStorage.setItem(OPERATOR_KEY, 'on'); } catch {}
    showTabs(); openDrawer('devices');
    showStatus(refs.drawer.hidden ? '已收起布展「装置」页。' : '布展：在「装置」页连接本机摄像头或手机画面。');
  });
  function update() {
    const s = read(); input.update();
    const playing = !s.ended, exhibit = readExhibit(), lifeElapsed = s.lifeElapsed ?? s.elapsed;
    if (currentSettlement !== s) {
      for (const row of journalRows.values()) row.remove();
      journalRows.clear(); recordCount = -1; recordedDeaths = -1; currentSettlement = s;
    }
    updateNotebook(s.discoveries || []);
    updateKeepsakes(s);
    const {day, hour, minute} = worldTime(s.elapsed);
    // Round 14: in survival the 「时间」 item is the winter countdown (8:00 → 0:00); elsewhere it is the day and clock.
    if (s.run?.mode === 'survival' && !s.practice) {
      // Round 20 (O): the clock counts down to the 冬末暴风雪, then through it (no more bare「冬天剩余」).
      const t = SURVIVAL.winter - SURVIVAL.winter * (ROUND_SECONDS - s.elapsed) / (ROUND_SECONDS - SURVIVAL.winterFrom);
      const storm = t >= CRISIS17.blizzardAt;
      const left = Math.ceil(Math.max(0, winterTime(s, storm ? SURVIVAL.winter - t : CRISIS17.blizzardAt - t)));
      setText(refs.round, storm ? '❄ 暴风雪 · 撑住' : '❄ 冬末暴风雪'); setText(refs.clock, (storm ? '' : '') + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'));
      setText(refs.season, s.season);
    } else {
      setText(refs.round, '第 ' + day + ' 天'); setText(refs.clock, doubleDigit(hour) + ':' + doubleDigit(minute));
      setText(refs.season, s.season);
    }
    setText(refs.pause, exhibit.paused ? '▶ 继续' : '⏸ 暂停');
    refs.pause.setAttribute('aria-pressed', String(!!exhibit.paused));
    refs['pause-veil'].hidden = !exhibit.paused || s.ended || !!s.run?.offer;
    const manual = exhibit.inputMode === 'speed';
    let pressedSpeed = null;
    if (manual) pressedSpeed = SPEEDS.slice(1).reduce((best, [rate]) =>
      Math.abs(rate - exhibit.manualRate) < Math.abs(best - exhibit.manualRate) ? rate : best, PACE.slow);
    const survivalPace = s.run?.mode === 'survival' && !s.ended;
    for (const {rate, btn} of speedButtons) {
      btn.setAttribute('aria-pressed', String(manual ? rate === pressedSpeed : rate === null)); btn.disabled = !!exhibit.paused || s.ended;
    }
    refs['speed-steps'].title = '慢 / 中 / 快 / 最快：锁定这一档，世界球一直由你操控。自动：有人操作时放慢，空闲后加速，松手后交还世界球。'
      + (survivalPace ? ' 生存模式的冬天：简单约 5 分钟，困难约 8 分钟。' : '');
    // Warn a few seconds before the automatic speed-up, and say so while it happens.
    const goal = exhibit.present ? PACE.present : PACE.fast, idleLeft = IDLE_SECONDS - (exhibit.idleSeconds ?? IDLE_SECONDS);
    const automatic = !manual && !exhibit.paused && playing && !(s.ball.possessed > 0 && input.walking);
    const warning = automatic && exhibit.target < goal - .01 && idleLeft > 0 && idleLeft <= PACE_WARNING;
    const speeding = automatic && !warning && exhibit.target > exhibit.rate + .05;
    refs['pace-notice'].hidden = !warning && !speeding;
    refs['pace-stay'].hidden = !warning;
    if (warning) {
      setText(refs['pace-title'], '⏩ 世界即将加速 · ' + Math.ceil(idleLeft) + ' 秒');
      setText(refs['pace-text'], '一会儿没人操作，小球们的一天会过得更快。想慢慢看就点「再慢一会儿」，或在右上角固定一个速度。');
      if (!paceWarned) { paceWarned = true; playSound('paceUp'); }
    } else if (speeding) {
      setText(refs['pace-title'], '⏩ 世界正在加速');
      setText(refs['pace-text'], '点画面或动一动世界球就会慢下来。');
    }
    if (!warning) paceWarned = false;
    updateStatsPanel(s);
// round 14: 特写 is gone from the top bar (it repeated the 世界日志).
    // Round 17: the folded log shows the latest *meaningful* line and keeps it for at least 8 s.
    const worthy = journalFilter(s.events).at(-1), nowMs = performance.now();
    if (worthy && worthy.id !== latestShown?.id && (!latestShown || nowMs - latestShownAt > 8000 || worthy.weight >= 8)) { latestShown = worthy; latestShownAt = nowMs; }
    const latest = latestShown && s.events.includes(latestShown) ? latestShown : null;
    setText(refs['journal-latest'], latest ? '· ' + latest.text : '');
    if (latest && refs.journal.dataset.eid !== String(latest.id)) {
      refs.journal.dataset.eid = String(latest.id);
      refs.journal.classList.remove('c-fresh'); void refs.journal.offsetWidth; refs.journal.classList.add('c-fresh');
    }
    refs['round-progress'].max = ROUND_SECONDS; refs['round-progress'].value = s.elapsed;
    // The end screen only appears when this round really ends while it is open, never for an old save.
    if (!s.ended) liveRounds.add(s);
    const ending = s.ended && liveRounds.has(s);
    updateEndingAnim(s, ending);
    refs.summary.hidden = !ending || !refs['ending-anim'].hidden;
    refs['summary-trail'].hidden = !ending || (s.walk?.pts?.length || 0) < 2;
    updateGoalPanel(s, exhibit);
    updateCutscene(s);
    if (refs['open-gallery']) {
      const cnt = (s.gallery?.collected || []).length;
      setText(refs['open-gallery'], isEn() ? `🖼 Gallery (${1 + cnt}/11)` : `🖼 小均图鉴 (${1 + cnt}/11)`);
    }
    if (!s.practice && !s.ended && !s.cutscene && s.run?.mode === 'journey' && avgUnlockedForRun !== s.run.startLife) {
      avgUnlockedForRun = s.run.startLife;
      const en = isEn();
      setTimeout(() => {
        if (!read().ended && !read().cutscene) {
          showFragPop({
            kicker: en ? '✨ Gallery Entry Unlocked (1/11)' : '✨ 解锁图鉴之一（1/11）',
            title: en ? 'Average Ball · Little Collective' : '平均值小球 · 小均',
            img: AVERAGE_BALL_ART,
            desc: en
              ? 'You received the Average Ball gallery entry! Walk around the island to meet it in person, and discover the 10 visitor drawings that formed it — hidden in island corners or summoned via 📦 Drop.'
              : '你收到了「平均值小球」的图鉴封面！去岛上找它聊聊天，并在体验过程中从地图角落或「📦 投放」里，慢慢收集构成它的 10 张观众画作碎片吧。'
          });
        }
      }, 900);
    }
    updateVeils(s);
    if (ending) {
      if (refs['ending-anim'].hidden && trailShownFor !== s.seed && (s.walk?.pts?.length || 0) >= 2) { trailShownFor = s.seed; showTrail(); }
      setText(refs.ending, s.ending?.title || '聚落志封卷');
      const en = isEn();
      setText(refs['ending-desc'], s.ending?.mainDesc || s.ending?.description || '');
      // Stories heard visual pills
      const stBox = refs['ending-stories'];
      if (stBox) {
        const donePasts = (s.run?.pasts || []).filter(p => p.done).map(p => PASTS.find(d => d.id === p.id)).filter(Boolean);
        const icons = {naituan:'🔔', xiaowu:'🏮', taotao:'🌱', doudou:'💡', dengxin:'👒', baizhi:'🪨'};
        if (donePasts.length) {
          stBox.hidden = false;
          stBox.replaceChildren(...donePasts.map(def => {
            const pill = document.createElement('span');
            pill.className = 'c-end-story-pill';
            pill.textContent = (icons[def.id] || '✨') + ' ' + tr(def.who) + ' · ' + tr(def.title);
            return pill;
          }));
        } else { stBox.hidden = true; stBox.replaceChildren(); }
      }
      // Visualized crisis epilogue tag cards
      const tagBox = refs['ending-tags'];
      if (tagBox) {
        const cards = s.ending?.epilogueCards || [];
        if (cards.length) {
          tagBox.hidden = false;
          tagBox.replaceChildren(...cards.map(card => {
            const el = document.createElement('div');
            el.className = 'c-end-tag ' + (card.positive ? 'c-end-tag-ok' : 'c-end-tag-warn');
            const ic = document.createElement('span'); ic.className = 'c-end-tag-ic'; ic.textContent = card.icon || '🏷️';
            const body = document.createElement('div');
            const b = document.createElement('strong'); b.textContent = en ? card.enTitle : card.title;
            const sp = document.createElement('span'); sp.textContent = en ? card.enText : card.text;
            body.append(b, sp); el.append(ic, body);
            return el;
          }));
        } else { tagBox.hidden = true; tagBox.replaceChildren(); }
      }
      // Hide verbose raw stats summary in journey mode so the ending card stays clean and readable
      if (s.run?.mode === 'journey') { refs['summary-text'].hidden = true; setText(refs['summary-text'], ''); }
      else { refs['summary-text'].hidden = false; setText(refs['summary-text'], s.summary); }
      const chapters = s.chapters || [];
      refs.records.hidden = !chapters.length;
      if (recordCount !== chapters.length) {
        recordCount = chapters.length;
        refs['chapter-log'].replaceChildren(...chapters.map(e => element('li', '',
          worldStamp(e.due) + '　' + e.title + ' · 取暖 ' + e.visits + ' 次，污染 ' + percent(e.pollution))));
      }
    }
    for (const key of Object.keys(STOCK)) setText(amount[key], Math.floor(s.resources[key]));
    for (const key of Object.keys(OUTPUTS)) setText(outputs[key], s.stats[key] - s.roundStart[key]);
    setText(refs['phase-kicker'], '当前世界 · ' + s.season);
    setText(refs['season-icon'], SEASON_ICON[s.season] || '');
    setText(refs['season-help'], SEASON_HELP[s.season] || '');
    setText(refs['phase-title'], s.goal.title);
    setText(refs['phase-description'], s.goal.description);
    const next = CHAPTERS[s.stage + 1];
    refs['phase-time'].hidden = !next || s.ended;
    if (next) setText(refs['phase-time'], '下一个时节「' + next.season + '」从' + worldStamp(s.goal.due) + '开始');
    const patient = s.residents.reduce((worst, p) => p.ailing && (!worst || p.health < worst.health) ? p : worst, null);
    const resident = patient || s.residents.find(p => p.reaction?.until > s.actionElapsed) ||
      (s.residents.length ? s.residents[Math.floor(s.elapsed / 18) % s.residents.length] : null);
    if (resident) {
      const detail = resident.cargo ? '背着 ' + resident.cargo.amount + ' 份' + STOCK[resident.cargo.kind] : '精力 ' + percent(resident.energy);
      const reaction = resident.reaction?.until > s.actionElapsed && RESPONSE[resident.reaction.kind];
      const observation = resident.ailing
        ? [healthReading(resident), !resident.recovering && playing && CARE[resident.threat]].filter(Boolean).join(' · ')
        : (reaction || resident.task) + ' · ' + detail;
      setText(refs['life-now'], resident.name + ' · ' + observation);
    } else setText(refs['life-now'], '聚落里的最后一位居民已经离世。');
    const energy = s.energy;
    const beacons = s.entities.filter(site => site.kind === 'monolith');
    setText(refs['power-state'], beacons.length + ' 座 · ' + (energy.running ? '供能中' : '已停供'));
    setText(refs.demand, percent(energy.demand));
    setText(refs.warmth, percent(energy.warmth));
    setText(refs.pollution, percent(energy.pollution));
    const setting = energy.mode === 'auto' ? '居民自调开关。' :
      energy.mode === 'on' ? '持续供热，会落灰。' : '余温会慢慢散去。';
    const filter = energy.filter > .005 ? '滤料 ' + percent(energy.filter) + '。' : '';
    const care = energy.pollution > .15 ? '可在碑旁添矿脊，或用世界球驮石换滤料。' : '';
    setText(refs['power-effect'], setting + filter + care);
    let greatestExposure = 0;
    observedCrop = null;
    for (const site of s.entities) {
      if ((site.kind !== 'tree' && site.kind !== 'garden') || (site.life > 0 && site.age >= site.life)) continue;
      const exposure = beaconExposure(s, site);
      if (exposure > greatestExposure) { observedCrop = site; greatestExposure = exposure; }
    }
    refs['inspect-crop'].hidden = !observedCrop;
    if (observedCrop) setText(refs['inspect-crop'], '在地图查看近碑' + KINDS[observedCrop.kind].name +
      ' · 再生速度 ' + percent(cropRegrowthFactor(s, observedCrop)));
    for (const {mode, btn} of powerButtons) {
      btn.disabled = !playing; btn.setAttribute('aria-pressed', String(energy.mode === mode));
    }
    for (const {resource, btn} of priorityButtons) {
      btn.disabled = !playing; btn.setAttribute('aria-pressed', String((s.priority || null) === resource));
    }
    const forming = pendingDrop();
    refs.drop.disabled = refs['exhibit-drop'].disabled = !!forming;
    setText(refs.drop, forming ? '物件成形中 · ' + Math.ceil(forming.remaining) + ' 秒' : '在落点放下物品');
    const simulatedDrop = shape === 'monolith' ? '模拟放下巨碑物块' : '模拟放下一件实物';
    setText(refs['exhibit-drop'], forming ? '物件成形中 · ' + Math.ceil(forming.remaining) + ' 秒' : simulatedDrop);
    const markerStatus = readMonolithStatus();
    setText(refs['monolith-state'], {none:'未登记', sampling:'等待样块', removing:'请移走样块', ready:'已登记'}[markerStatus]);
    refs['register-monolith'].disabled = markerStatus === 'sampling' || markerStatus === 'removing';
    refs['clear-monolith'].disabled = markerStatus === 'none';
    const petWait = Math.max(0, Math.ceil((s.petAfter || 0) - lifeElapsed));
    refs.pet.disabled = !playing || petWait > 0;
    setText(refs.pet, petWait > 0 && playing ? '🤚 ' + petWait + ' 秒' : '🤚 抚摸');
    refs.sound.setAttribute('aria-pressed', String(isSoundOn()));
    setText(refs.sound, isSoundOn() ? '🔊 音效' : '🔇 静音');
    setText(refs.knowledge, s.resources.knowledge + ' 知识可用');
    updateKnowledgeChip(s);
    updateWeatherChip(s);
    for (const {item, need, btn, line} of techCards) {
      if (item.practiceOnly) { line.hidden = !s.practice; if (!s.practice) continue; }
      const unlocked = s.tech.includes(item.id), missing = (item.requires || []).filter(id => !s.tech.includes(id));
      const names = missing.map(id => tech.find(t => t.id === id)?.name || id);
      const short = Math.max(0, item.cost - s.resources.knowledge);
      const reason = unlocked ? '' : names.length ? '前置研究 · ' + names.join('、') : short ? '尚需 ' + short + ' 知识' : '';
      setText(need, reason); need.hidden = !reason;
      setText(btn, unlocked ? '已掌握' : '研究'); btn.disabled = unlocked || names.length > 0 || short > 0 || !playing;
    }
    setText(refs.population, s.deceased?.length ? s.residents.length + ' 位在世 · ' + s.deceased.length + ' 位离世' : s.residents.length + ' 位居民');
    if (selectedPage === 'lives') updateResidents(s);
    if (selectedPage === 'desk') { coords(); paint(); }
    if (selectedPage === 'devices') updateExhibit(exhibit, s);
    updateOrb(s);
    const held = s.ball.possessed > 0, idle = held && !input.walking && s.ball.possessed < CONTROL.idle - .25;
    setText(refs['ball-status'], s.ended ? '本轮已结束' : held
      ? (idle && !s.keepBall ? '你在操控 · ' + Math.ceil(s.ball.possessed) + ' 秒无操作后交还自动' : '你在操控')
      : '世界球自主活动');
    setText(refs['view-help'], isEn()
      ? (held ? 'WASD Move · Space Jump · E Interact · R Pet · 1–6 Emote · Drag Rotate · F Camera · C Front · L Lock Mouse · P Pause · Esc Release'
              : playing ? 'Click screen or press WASD to control the World Orb · Drag to rotate · R Pet · 1–6 Emote · P Pause' : '')
      : (held
        ? 'WASD 走 · 空格 跳 · E 互动 · E／Q／T 做提示里的动作 · R／右键 抚摸 · 1–6 表情 · 拖动画面／触控板双指 转视角 · F 第一／第三人称 · C 看正脸 · L 锁鼠标 · P 暂停 · Esc 结束操控' + (s.keepBall ? '' : '（「自动」时松手 ' + CONTROL.idle + ' 秒交还）')
        : playing ? '点击画面、按 WASD 或空格 接手世界球 · 触控板双指滑动／⟲⟳ 绕着看 · C 看正脸 · R 抚摸 · 1–6 表情 · P 暂停' : ''));
    updateEvents(s.events);
  }
  update();
  return {update, notify: showStatus, orbReply: showOrbReply, setOrbit: value => input.setOrbit(value), get orbit() { return input.orbit; }, alignCamera: () => input.alignYaw(),
    // Tutorial hooks: a sample 特写 line, letting go of the ball, the first-person lens, and aiming the drop.
    demoShot(text) { shotOverride = text || null; update(); }, emoteOnly(kind) { emoteOnly = kind || null; for (const b of refs.emotes.querySelectorAll('button')) { const off = !!emoteOnly && b.dataset.emote !== emoteOnly; b.disabled = off; b.classList.toggle('c-emote-off', off); } }, release: () => input.release(), take: () => input.enter(), setFirstPerson: on => input.setFirstPerson(on),
    get firstPerson() { return input.firstPerson; }, openPage: name => openDrawer(name), get page() { return refs.drawer.hidden ? null : selectedPage; },
    aimDrop(x, z) { sel.x = x; sel.z = z; coords(); paint(); }, get aim() { return {...sel}; },
    closePanels() { closeDrawer(); refs.trail.hidden = true; }, dispose() {
    input.dispose(); document.removeEventListener('keydown', operatorKey); document.removeEventListener('keydown', trailKeys, true); if (window.ucugPompom === pet) delete window.ucugPompom;
    serialPort?.close?.().catch?.(() => {}); clearTimeout(feedbackTimer); clearTimeout(orbReplyTimer); document.removeEventListener('fullscreenchange', onFull); frame.remove();
  }};
}
