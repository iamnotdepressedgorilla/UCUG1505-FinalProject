// Round 17: the 主线 / 支线 bubble and the quieter 世界日志. Pure functions of the game state, so they can be tested.
import {PASTS, CRISIS, CRISIS17, SURVIVAL, JOURNEY, ROUND_SECONDS, SHELTER19, survivalReal, coldWave, survivalForecast, difficultyOf, winterTime, isJourneyWinter, hasWinter, hasPasts} from './colony.mjs';

// Round 20 (K/J): where something is from the world ball, in words (「在你左后方 14 米」).
export function whereFrom(ball, p) {
  if (!ball || !p) return '';
  const x = p.x - ball.x, z = p.z - ball.z, d = Math.hypot(x, z);
  if (d < 1.6) return '就在你身边';
  const h = ball.heading || 0, right = -Math.cos(h) * x + Math.sin(h) * z, fwd = Math.sin(h) * x + Math.cos(h) * z;
  const names = ['前方', '右前方', '右边', '右后方', '身后', '左后方', '左边', '左前方'];
  return '在你' + names[(Math.round(Math.atan2(right, fwd) / (Math.PI / 4)) + 8) % 8] + ' ' + Math.round(d) + ' 米';
}
// Round 20 (L): a death countdown only when it is close (under DANGER_SECONDS); otherwise a word for the trend.
export const DANGER_SECONDS = 60;
const URGENT_SHOWN = 3;
export {URGENT_SHOWN};

export const clock = sec => { const s = Math.max(0, Math.ceil(sec)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const pct = v => Math.round((v ?? 0) * 100) + '%';

// Real seconds a sick ball can still last where it is now: health ÷ how fast it falls.
// Round 19: the old estimate used the rule numbers in winter seconds; at 中 / 快 the winter runs faster than the
// clock on the wall, and hunger / low mood were left out, so「约四分钟」could be far off. Now the game measures the
// real fall per real second (r.hpRate, see tickCrisis) and only falls back to the rule estimate for the first second.
export function sickTimeLeft(r, state) {
  if (!r?.sick || r.warmSpot) return Infinity;
  if (Number.isFinite(r.hpRate)) return r.hpRate > 1e-6 ? (r.health ?? 0) / r.hpRate : Infinity;
  const k = difficultyOf(state).healthLoss;
  const coldLoss = CRISIS.coldHealthPerMin * Math.max(0, (CRISIS.coldWarmth - (r.warmth ?? 0)) / CRISIS.coldWarmth);
  const perMin = (CRISIS.sickColdPerMin + coldLoss) * k;
  return (r.health ?? 0) / perMin * 60 / Math.max(.25, state.winterSpeed || 1);
}

// 生存模式: the goal, what to do, what is urgent right now, and what is coming next (with countdowns).
export function survivalQuest(state) {
  const run = state.run;
  if (!hasWinter(state) || state.practice) return null;
  const journey = isJourneyWinter(state);
  const totalWin = journey ? JOURNEY.winter : SURVIVAL.winter;
  const t = survivalReal(state), left = Math.max(0, winterTime(state, totalWin - t)), ball = state.ball;
  const calm = journey && t < JOURNEY.calmUntil;
  const at = r => '（' + whereFrom(ball, r) + '）';
  const alive = state.residents.length, total = alive + state.deceased.length;
  const food = Math.floor(state.resources.food ?? 0);
  const urgent = [];
  // Frozen/sick balls first, the one with the least time first.
  const sick = state.residents.filter(r => r.sick || r.frozen).sort((a, b) => (a.frozen ? -1 : 0) - (b.frozen ? -1 : 0) || sickTimeLeft(a, state) - sickTimeLeft(b, state));
  for (const r of sick) {
    const tl = sickTimeLeft(r, state);
    if (r.frozen) {
      if (r.warmSpot) urgent.push({level: 'ok', who: r.name, text: r.name + '正在暖和处慢慢苏醒（健康 ' + pct(r.health) + '）'});
      else if (r.escortUntil > state.lifeElapsed) urgent.push({level: 'danger', crisis: true, who: r.name, text: '快带冻僵的' + r.name + '进团团屋或亮着的巨碑光圈', nav: {kind: 'home'}});
      else urgent.push({level: 'danger', crisis: true, who: r.name, text: '❗ ' + r.name + '冻僵昏睡了！走过去按 E 带回暖处' + at(r), nav: {kind: 'resident', id: r.id}});
      continue;
    }
    if (r.warmSpot) urgent.push({level: 'ok', who: r.name, text: r.name + '生病了，正在暖和的地方养病（健康 ' + pct(r.health) + '）'});
    else if (r.escortUntil > state.lifeElapsed) urgent.push({level: 'warn', crisis: true, who: r.name, text: r.name + '跟着你走（到暖和的地方为止）· 快带它进团团屋或亮着的巨碑光圈', nav: {kind: 'home'}});
    else {
      const close = Number.isFinite(tl) && tl < DANGER_SECONDS;
      const trend = close ? (journey ? '快冻僵昏睡了' : '约 ' + aboutMinutes(tl) + '后会离世') : Number.isFinite(tl) ? '在变差' : '稳定';
      urgent.push({level: close ? 'danger' : 'warn', crisis: true, who: r.name, text: r.name + '生病了 · ' + trend + ' · 带它去暖和的地方' + at(r), seconds: tl, nav: {kind: 'resident', id: r.id}});
    }
  }
  const wave = coldWave(state);
  if (wave) urgent.push({level: 'danger', crisis: true, text: '❄ ' + wave.name + ' · 还有 ' + clock(winterTime(state, wave.left))});
  // Round 18: residents carry `chill` (0 warm … 1 frozen); the old `warmth` check never fired.
  const freezing = state.residents.filter(r => !r.sick && !r.frozen && !r.warmSpot && !r.indoors && (r.chill || 0) > .7);
  if (freezing.length && !calm) urgent.push({level: 'warn', crisis: true, text: freezing.slice(0, 3).map(r => r.name).join('、') + (freezing.length > 3 ? ' 等' : '') + '冷 · 点亮巨碑或带回团团屋'});
  if (!journey && alive && food < alive) urgent.push({level: food < 1 ? 'danger' : 'warn', text: '存粮只剩 ' + food + ' 份，不够每个小球一份'});
  for (const r of state.residents) if ((r.lostUntil || 0) > state.lifeElapsed) urgent.push({level: 'warn', crisis: true, who: r.name, text: r.name + '在雾里走丢了' + at(r) + ' · 找到它（头上有 ？），按 E「带回家」', nav: {kind: 'resident', id: r.id}});
  const stone = state.entities.find(e => e.kind === 'monolith');
  if (state.weather?.kind === 'fog' && (state.weather.strength ?? 1) > .5) urgent.push({level: 'warn', crisis: true, text: stone && !state.weather.sweep
    ? '大雾中 · 去巨碑' + at(stone) + '按 E「扫雾」· 小心投放砸坏建筑'
    : '大雾中：小心投放砸坏建筑，大雾里更容易着凉传染', nav: stone && !state.weather.sweep ? {kind: 'monolith'} : null});
  if (journey) {
    const smashed = state.entities.find(e => e.damaged?.kind === 'smashed');
    if (smashed) urgent.push({level: 'warn', crisis: true, text: '有建筑被砸坏了 · 拿 2 份木料去重建', nav: {kind: smashed.kind}});
  }
  // Round 19 (强制建造): a second 团团屋 before the 暴风雪.
  const homes = state.entities.filter(e => e.kind === 'home' && !(e.life > 0 && e.age >= e.life) && !e.damaged).length;
  const shelter = run.shelter ? {done: true, ok: run.shelter.ok, homes: run.shelter.homes} : {done: false, ok: homes >= SHELTER19.homes, homes};
  // Round 20 (I): the 2nd 团团屋 has a reason (sick balls need their own warm house, or it spreads) and a consequence.
  const toStorm = Math.max(0, winterTime(state, CRISIS17.blizzardAt - t));
  if (!shelter.done && (!journey || !calm)) urgent.push({level: shelter.ok ? 'ok' : toStorm < 90 ? 'danger' : 'warn', crisis: !shelter.ok && toStorm < 90, text: shelter.ok
    ? '🏠 已有 ' + homes + ' 座团团屋：冬末暴风雪时大家躲雪，病球也有单独的暖屋'
    : '🏠 冬末暴风雪前要有 ' + SHELTER19.homes + ' 座团团屋（现在 ' + homes + ' 座，还有 ' + clock(toStorm) + '）：病球要单独一座暖屋，不然会传染 · 投放「方块」盖一座，最好在大雾结束前盖好', seconds: toStorm});
  // Danger first, then 要做的, then done (✓); the bubble shows the first URGENT_SHOWN, the rest fold.
  const rank = {danger: 0, warn: 1, ok: 2};
  urgent.sort((a, b) => rank[a.level] - rank[b.level]);
  const next = survivalForecast(state)[0] || null;
  const activeCrisis = urgent.some(u => u.crisis);
  return {
    mode: run.mode,
    title: journey ? '冬天 · 还有 ' + clock(left) : '主线 · 让大家撑过冬末暴风雪', difficulty: difficultyOf(state).label,
    left, leftText: clock(left), alive, total, calm, activeCrisis,
    how: journey ? [
      '冷/生病/冻僵：点亮巨碑（1 木料）或把小球带回团团屋',
      '大雾：去巨碑按 E 扫雾；在木工坊可制作一次性「雾灯」（2 木料 + 1 石料）',
      '暴风雪前：投放「方块」建好第 2 座团团屋，防传染'
    ] : [
      '冷：带它进团团屋或巨碑光圈',
      '存粮够吃：去果树、菜圃、苔兽拿吃的，送进公仓（现在 ' + food + ' 份）',
      '生病：护送它去暖和的地方（走到它身边按 E，它会跟着你）'
    ],
    urgent,
    next: next ? {text: next.fuzzy ? next.name : next.name + ' · 约 ' + clock(winterTime(state, next.in)) + ' 后', what: next.what, seconds: winterTime(state, next.in)} : null,
    speed: state.winterSpeed || 1
  };
}

// 探索模式: one 支线 card per drawn 过往, with steps, a progress bar and the next thing to do.
export const KEEPSAKE_ICON = {naituan: '🔔', xiaowu: '🏮', taotao: '🌱', doudou: '💡', dengxin: '👒', baizhi: '🗿'};
const FACE_STEP = {happy: '做「😊 开心」表情（按 1）', angry: '做「😠 生气」表情（按 3）', sad: '做「😢 难过」表情（按 5）'};
// Round 19: plain and close: "1 分 40 秒" (to 10 s over a minute, to 5 s under), never a rounded-up "4 分钟".
export function aboutMinutes(sec) {
  const s = Math.max(0, sec);
  if (s >= 60) { const t = Math.round(s / 10) * 10, m = Math.floor(t / 60), r = t % 60; return m + ' 分' + (r ? ' ' + r + ' 秒' : '钟'); }
  return Math.max(5, Math.round(s / 5) * 5) + ' 秒';
}
export function pastSteps(def, p, tech = [], journey = false) {
  const steps = [];
  if (def.tech) steps.push({text: journey ? '去木工坊制作「雾灯」（需要 2 木料 + 1 石料）' : '在「建造与经营 › 科技」研究「雾灯」', done: tech.includes(def.tech)});
  steps.push({text: def.face ? '走到' + def.who + '身边，对它' + FACE_STEP[def.face] : '走到' + def.who + '身边，按 E 和它说说话',
    done: (p?.beat || 0) >= 1 || !!p?.done});
  if (def.need) steps.push({text: def.need.text, done: (p?.beat || 0) >= 2 || !!p?.done});
  steps.push({text: '找到并捡起' + '信物「' + def.item + '」（地上会闪光）', done: !!p?.done});
  return steps;
}
export function exploreQuest(state) {
  const run = state.run;
  if (!hasPasts(state) || state.practice) return null;
  const journey = run.mode === 'journey';
  // Round 19: 信物 in the order they were found — the first one found comes first; stories not finished keep their order after.
  const order = p => p.done ? (p.doneAt ?? 0) : 100 + run.pasts.indexOf(p);
  const cards = [...run.pasts].sort((a, b) => order(a) - order(b)).map(p => {
    const def = PASTS.find(d => d.id === p.id), steps = pastSteps(def, p, state.tech || [], journey);
    const done = steps.filter(x => x.done).length, nextStep = steps.find(x => !x.done);
    return {id: p.id, who: def.who, title: def.title, item: def.item, icon: KEEPSAKE_ICON[p.id] || '✨', story: def.story,
      steps, done, total: steps.length, finished: !!p.done, next: nextStep ? nextStep.text : '已完成'};
  });
  const seen = cards.filter(c => c.finished).length;
  const activeCard = cards.find(c => !c.finished) || null;
  return {mode: run.mode, title: '这一趟：看三个小球的过往', seen, total: cards.length, activeCard, cards};
}

// 世界日志 (round 17): only events worth reading. Routine chatter (who met whom, picking things up) is dropped.
// Big events may repeat (every cold wave, every sick ball, every fog is logged); only the exact same line fired again
// within `gap` world-seconds (one occurrence spamming) is skipped.
const WORTHY = new Set(['weather', 'sick', 'death', 'critical', 'recovery', 'disaster', 'story', 'run', 'warm', 'demolish', 'lost']);
export function journalWorthy(e) {
  if (!e) return false;
  if (WORTHY.has(e.kind)) return true;
  if (e.kind === 'trace' || e.kind === 'crowd' || e.kind === 'discover') return false;
  return (e.weight ?? 0) >= 8;
}
export function journalFilter(events, gap = 3) {
  const out = [], last = new Map();
  for (const e of events) {
    if (!journalWorthy(e)) continue;
    const key = (e.kind || '') + '|' + e.subject + '|' + e.text;
    const before = last.get(key);
    if (before !== undefined && Math.abs(e.time - before) < gap) continue;
    last.set(key, e.time); out.push(e);
  }
  return out;
}
export {CRISIS17, ROUND_SECONDS};
