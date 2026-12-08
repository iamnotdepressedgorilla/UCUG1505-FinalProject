// The keepsake painting: the path the world ball walked while a person steered it, drawn once on a 2D canvas.
// Composed like a quiet ink sketch: warm paper with a fine grain, the walk fitted and centred with generous
// whitespace, drawn as one smoothed continuous ink line whose colour follows the residents' mood (brick red =
// low, ochre = so-so, sage = happy) and whose weight breathes like a brush. Soft watercolour washes sit where
// something happened. A small, limited palette; a side column carries the title, date, season and legend.
// Everything random comes from the trail's own seed, so one trail always paints the same picture.
const TAU = Math.PI * 2;
const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif';
const BLOOM = ['#e9799f', '#efc341', '#b27cc9', '#f08a5d'];
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
// Season sets the ground of the picture; mood colours the path itself.
const SEASONS = {
  '暮秋': {wash: '#f5e6cc', ink: ['#c47a3e', '#dfa75c', '#8c5d3c'], ring: '#b4874a'},
  '初霜': {wash: '#e8eef0', ink: ['#7d9cb4', '#a9bfcf', '#5a7389'], ring: '#7b93a6'},
  '深冬': {wash: '#e3e5ef', ink: ['#53639a', '#8796c2', '#343f69'], ring: '#6a74a0'},
  '冬末': {wash: '#ecf1dd', ink: ['#6e9f6a', '#aac987', '#4c7a55'], ring: '#7f9e62'}
};

function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Red = low, amber = so-so, green = happy: the same scale as the control page and the display.
// A painterly scale: brick red, ochre, sage green.
const STOPS = [[6, 60, 50], [38, 66, 52], [112, 36, 44]];
function moodHSL(mood) {
  const t = clamp(mood) * 2, i = Math.min(1, Math.floor(t)), f = t - i, a = STOPS[i], b = STOPS[i + 1];
  return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
}
const hsla = (h, s, l, a = 1) => 'hsla(' + Math.round(h) + ' ' + Math.round(s) + '% ' + Math.round(l) + '% / ' + (+a.toFixed(3)) + ')';
const moodTone = (mood, dl = 0, alpha = 1, ds = 0) => { const [h, s, l] = moodHSL(mood); return hsla(h, s + ds, l + dl, alpha); };

export function trailSummary(walk) {
  const pts = walk?.pts || [], marks = walk?.marks || [];
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const count = type => marks.filter(m => m[2] === type).length;
  return {points: pts.length, length: Math.round(length), flowers: count('flower'), acts: count('act') + count('help'), faces: count('face'),
    helps: count('help'), stories: new Set(marks.filter(m => m[2] === 'story').map(m => m[3])).size};
}

// Catmull–Rom through the sampled points, with the mood carried along.
function smooth(pts, per) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), m: lerp(p1.m, p2.m, t)});
    }
  }
  const last = pts.at(-1);
  out.push({x: last.x, y: last.y, m: last.m});
  return out;
}
// Chaikin corner cutting: turns a jittery walk into a calm, flowing line (end points kept).
function chaikin(pts, rounds) {
  let p = pts;
  for (let r = 0; r < rounds && p.length > 2; r++) {
    const out = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      out.push({x: a.x * .75 + b.x * .25, y: a.y * .75 + b.y * .25, m: a.m * .75 + b.m * .25});
      out.push({x: a.x * .25 + b.x * .75, y: a.y * .25 + b.y * .75, m: a.m * .25 + b.m * .75});
    }
    out.push(p.at(-1)); p = out;
  }
  return p;
}
// Smooth value noise on a seeded lattice, for the brush weight.
function noise2(rand) {
  const N = 64, grid = Array.from({length: N * N}, () => rand());
  const at = (i, j) => grid[((j % N + N) % N) * N + ((i % N + N) % N)];
  const s = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = s(x - i), fy = s(y - j);
    return lerp(lerp(at(i, j), at(i + 1, j), fx), lerp(at(i, j + 1), at(i + 1, j + 1), fx), fy);
  };
}
// The limited palette: paper, ink, and three muted washes for what happened along the way.
const PAPER = '#f6f1e6', INK = 'rgba(52,46,38,', WASH = {flower: [204, 140, 140], act: [206, 172, 112], face: [140, 166, 170]};
const rgba = ([r, g, b], a) => 'rgba(' + r + ',' + g + ',' + b + ',' + (+a.toFixed(3)) + ')';
// A watercolour wash: a few overlapping soft discs with uneven edges, pooling a little darker at the rim.
function wash(c, rand, x, y, r, tone) {
  for (let k = 0; k < 6; k++) {
    const ox = (rand() - .5) * r * .5, oy = (rand() - .5) * r * .5, rr = r * (.6 + rand() * .45);
    const g = c.createRadialGradient(x + ox, y + oy, rr * .1, x + ox, y + oy, rr);
    g.addColorStop(0, rgba(tone, .10)); g.addColorStop(.82, rgba(tone, .07)); g.addColorStop(1, rgba(tone, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x + ox, y + oy, rr, 0, TAU); c.fill();
  }
}
function petals(c, x, y, r, tone, turn, alpha = 1) {
  for (let k = 0; k < 5; k++) {
    const a = turn + k / 5 * TAU;
    c.fillStyle = rgba(tone, .55 * alpha);
    c.beginPath(); c.ellipse(x + Math.cos(a) * r * .6, y + Math.sin(a) * r * .6, r * .5, r * .28, a, 0, TAU); c.fill();
  }
  c.fillStyle = 'rgba(214,176,92,' + (.8 * alpha) + ')'; c.beginPath(); c.arc(x, y, r * .22, 0, TAU); c.fill();
}

export function paintTrail(canvas, walk, options = {}) {
  const W = canvas.width = options.width || canvas.width || 1200, H = canvas.height = options.height || canvas.height || 800;
  const c = canvas.getContext('2d');
  const seed = (walk?.seed || 1) >>> 0, rand = rng(seed), noise = noise2(rng(seed ^ 0x5bd1e995));
  const pts = walk?.pts || [], marks = walk?.marks || [];
  const info = trailSummary(walk);
  const season = SEASONS[options.season] || SEASONS['暮秋'];
  const u = Math.min(W / 1200, H / 800);
  const empty = pts.length < 2;
  const en = typeof globalThis !== 'undefined' && (globalThis.UCUG_LANG || (typeof localStorage !== 'undefined' && localStorage.getItem('ucug_lang'))) === 'en';
  const T = s => (globalThis.UCUG_TR ? globalThis.UCUG_TR(s) : s);

  // ── Paper: warm ground, a faint season tint toward the middle, fine grain and a few fibres ──
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  const area = {x: W * .07, y: H * .1, w: W * .58, h: H * .8};
  const cx = area.x + area.w / 2, cy = area.y + area.h / 2;
  const tint = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(area.w, area.h) * .62);
  tint.addColorStop(0, season.wash); tint.addColorStop(1, 'rgba(246,241,230,0)');
  c.globalAlpha = .55; c.fillStyle = tint; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  const edge = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .75);
  edge.addColorStop(0, 'rgba(120,96,60,0)'); edge.addColorStop(1, 'rgba(120,96,60,.10)');
  c.fillStyle = edge; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { c.fillStyle = 'rgba(96,76,48,' + (.025 + rand() * .035).toFixed(3) + ')'; c.fillRect(rand() * W, rand() * H, (.8 + rand()) * u, (.8 + rand()) * u); }
  c.lineWidth = .6 * u;
  for (let i = 0; i < 28; i++) {
    const x = rand() * W, y = rand() * H, a = rand() * TAU, l = (10 + rand() * 26) * u;
    c.strokeStyle = 'rgba(120,100,70,.06)'; c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a + .6) * l * .5, y + Math.sin(a + .6) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }

  // ── Fit the walk's bounding box into the drawing area, centred, keeping its shape ──
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  const spanX = Math.max(1e-3, x1 - x0), spanZ = Math.max(1e-3, z1 - z0);
  const scale = Math.min(area.w * .74 / spanX, area.h * .74 / spanZ, 60 * u);
  const ox = (x0 + x1) / 2, oz = (z0 + z1) / 2;
  const place = (x, z) => ({x: cx + (x - ox) * scale, y: cy + (z - oz) * scale});
  const every = Math.max(1, Math.ceil(pts.length / 48));
  const control = pts.filter((p, i) => i % every === 0 || i === pts.length - 1).map(p => ({...place(p[0], p[1]), m: p[2] / 100}));
  const line = empty ? [] : smooth(chaikin(control, 3), 2);
  const avgMood = pts.length ? pts.reduce((s, p) => s + p[2], 0) / pts.length / 100 : .5;

  // ── Round 16: bottom layer — an ending-specific ground under the star map and the footprints ──
  const ending = options.ending || null;
  if (ending) {
    c.save();
    if (ending === 'life') {
      for (let k = 1; k <= 6; k++) { c.strokeStyle = 'rgba(232,150,70,' + (.22 - k * .028).toFixed(3) + ')'; c.lineWidth = (10 - k) * u;
        c.beginPath(); c.arc(cx, cy, k * 52 * u, 0, TAU); c.stroke(); }
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, 300 * u); g.addColorStop(0, 'rgba(255,190,110,.45)'); g.addColorStop(1, 'rgba(255,190,110,0)');
      c.fillStyle = g; c.fillRect(area.x, area.y, area.w, area.h);
    } else if (ending === 'lamp') {
      const end = pts.length ? place(pts.at(-1)[0], pts.at(-1)[1]) : {x: cx, y: cy};
      const g = c.createRadialGradient(end.x, end.y, 0, end.x, end.y, 120 * u); g.addColorStop(0, 'rgba(255,200,120,.55)'); g.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = g; c.fillRect(area.x, area.y, area.w, area.h);
    } else if (ending === 'out') {
      c.fillStyle = 'rgba(120,136,160,.22)'; c.fillRect(area.x, area.y, area.w, area.h);
      for (let i = 0; i < 260; i++) { c.fillStyle = 'rgba(90,105,130,' + (.15 + rand() * .3).toFixed(3) + ')'; c.beginPath(); c.arc(area.x + rand() * area.w, area.y + rand() * area.h, (.8 + rand() * 1.8) * u, 0, TAU); c.fill(); }
    } else if (['memory', 'family', 'partial'].includes(ending)) {
      for (const [i, tone] of ['rgba(232,178,122,.38)', 'rgba(185,201,168,.38)', 'rgba(217,167,176,.38)'].entries()) {
        const x = cx + (i - 1) * 120 * u + (rand() - .5) * 40 * u, y = cy + (rand() - .5) * 120 * u;
        const g = c.createRadialGradient(x, y, 0, x, y, 220 * u); g.addColorStop(0, tone); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(area.x, area.y, area.w, area.h);
      }
    } else if (ending === 'passerby') {
      c.strokeStyle = 'rgba(150,150,140,.28)'; c.lineWidth = 2 * u; c.setLineDash([6 * u, 14 * u]);
      c.beginPath(); c.moveTo(cx - 40 * u, area.y + area.h); c.quadraticCurveTo(cx + 30 * u, cy, cx + 10 * u, area.y + 20 * u); c.stroke(); c.setLineDash([]);
    }
    c.restore();
  }
  // ── Round 16: middle layer — a star map: places where something was done, joined in order ──
  {
    const stars = marks.filter(m => m[2] === 'act' || m[2] === 'flower').map(m => place(m[0], m[1]));
    const count = ending === 'life' ? stars.length : ending === 'lamp' || ending === 'out' ? Math.ceil(stars.length / 3) : stars.length;
    const use = stars.slice(0, count);
    c.save(); c.strokeStyle = ending === 'out' ? 'rgba(80,90,110,.25)' : 'rgba(120,100,70,.28)'; c.lineWidth = .9 * u;
    c.beginPath(); use.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    for (const p of use) { c.fillStyle = ending === 'out' ? 'rgba(70,80,100,.5)' : 'rgba(214,160,80,.75)'; c.beginPath(); c.arc(p.x, p.y, (ending === 'life' ? 5 : 3) * u, 0, TAU); c.fill(); }
    c.restore();
  }

  if (!empty) {
    // ── Watercolour washes where something happened (under the ink) ──
    // Only flowers and things done get a wash, and nearby ones share one, so the sheet stays calm.
    const pools = [];
    for (const m of marks) {
      if (m[2] !== 'flower' && m[2] !== 'act') continue;
      const p = place(m[0], m[1]);
      const near = pools.find(q => q.kind === m[2] && Math.hypot(q.x - p.x, q.y - p.y) < 46 * u);
      if (near) { near.n++; continue; }
      pools.push({...p, kind: m[2], n: 1});
    }
    for (const q of pools) wash(c, rand, q.x, q.y, (30 + 6 * Math.min(4, q.n)) * u, WASH[q.kind]);
    // Round 18: the drawing remembers what happened. Each ball you helped leaves a wash in its own colour where
    // you helped it; each story place gets a big wash in that ball's colour with its 信物 icon and name.
    const hex = n => { const v = Number(n) >>> 0; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
    const story = options.story || {};
    for (const m of marks) if (m[2] === 'help') { const p = place(m[0], m[1]); { wash(c, rand, p.x, p.y, 16 * u, hex(m[3])); wash(c, rand, p.x, p.y, 16 * u, hex(m[3])); } }
    const storyDone = new Set();
    for (const m of marks) {
      if (m[2] !== 'story' || storyDone.has(m[3])) continue;
      storyDone.add(m[3]);
      const info = story[m[3]]; if (!info) continue;
      const p = place(m[0], m[1]);
      for (let k = 0; k < 3; k++) wash(c, rand, p.x, p.y, 46 * u, hex(info.color));
    }
    // ── The ink line: one continuous, smoothed stroke. A faint bleed first, then the line itself,
    // tapering at both ends, its weight breathing gently; its colour is the residents' mood then.
    const taper = i => Math.min(1, i / 18 + .15, (line.length - 1 - i) / 18 + .15);
    const weight = i => (.8 + .4 * noise(i * .03, 3.7)) * taper(i);
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [width, dl, alpha, ds] of [[7, 14, .07, -18], [2.4, -10, .78, -22]]) {
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        c.strokeStyle = moodTone(b.m, dl, alpha, ds); c.lineWidth = Math.max(.5, width * u * weight(i));
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
    }
    c.restore();
    // ── Round 16: echo lines beside the footprints, styled by the ending ──
    if (ending) {
      const echoes = {life: 5, lamp: 2, out: 3, memory: 3, passerby: 1}[ending] ?? 2;
      const tones = {life: ['#e8913f', '#7fae62'], lamp: ['#8a6248'], out: ['#6d7a90'], memory: ['#c79a86', '#9fb39a'], passerby: ['#9a968a']}[ending] || ['#8a6248'];
      c.save(); c.lineCap = 'round';
      for (let k = 1; k <= echoes; k++) {
        const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 7 * u, shift = ['memory', 'family', 'partial'].includes(ending) ? k * 5 * u : 0;
        c.strokeStyle = tones[k % tones.length]; c.globalAlpha = ending === 'life' ? .45 : .32; c.lineWidth = 1.2 * u;
        c.beginPath();
        for (let n = 1; n < line.length; n++) {
          const a = line[n - 1], b = line[n], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len * off, ny = dx / len * off;
          const broken = ending === 'out' && ((n + k * 3) % 9) < 3 + Math.floor(6 * n / line.length);
          if (broken) continue;
          c.moveTo(a.x + nx + shift, a.y + ny); c.lineTo(b.x + nx + shift, b.y + ny);
        }
        c.stroke();
      }
      c.restore();
    }
    // ── Small, quiet marks on top ──
    for (const m of marks) {
      const p = place(m[0], m[1]);
      if (m[2] === 'flower') petals(c, p.x, p.y, (7 + rand() * 2) * u, WASH.flower, rand() * TAU);
      else if (m[2] === 'act') { c.strokeStyle = INK + '.45)'; c.lineWidth = 1 * u; c.beginPath(); c.arc(p.x, p.y, 4.5 * u, 0, TAU); c.stroke(); }
      else { c.fillStyle = INK + '.4)'; c.beginPath(); c.arc(p.x, p.y, 2.2 * u, 0, TAU); c.fill(); }
    }
    // Round 18: story places on top — the 信物 icon, with the ball's name under it.
    {
      const story = options.story || {}, shown = new Set();
      for (const m of marks) {
        if (m[2] !== 'story' || shown.has(m[3])) continue;
        shown.add(m[3]); const info = story[m[3]]; if (!info) continue;
        const p = place(m[0], m[1]);
        c.save(); c.textAlign = 'center'; c.font = Math.round(26 * u) + 'px ' + FONT; c.fillText(info.icon || '✨', p.x, p.y + 9 * u);
        c.font = '600 ' + Math.round(13 * u) + 'px ' + FONT; c.fillStyle = INK + '.75)'; c.fillText(T(info.who) + (info.item ? ' · ' + T(info.item) : ''), p.x, p.y + 30 * u); c.restore();
      }
      for (const m of marks) if (m[2] === 'help') { const p = place(m[0], m[1]), v = Number(m[3]) >>> 0;
        c.fillStyle = 'rgb(' + ((v >> 16) & 255) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ')'; c.strokeStyle = INK + '.35)'; c.lineWidth = .8 * u;
        c.beginPath(); c.arc(p.x, p.y, 3.6 * u, 0, TAU); c.fill(); c.stroke(); }
    }
    // Start: an open ring. End: a soft pool of the last mood and a firm dot.
    const first = line[0], last = line.at(-1);
    c.strokeStyle = INK + '.7)'; c.lineWidth = 1.3 * u;
    c.beginPath(); c.arc(first.x, first.y, 6 * u, 0, TAU); c.stroke();
    const halo = c.createRadialGradient(last.x, last.y, 0, last.x, last.y, 20 * u);
    halo.addColorStop(0, moodTone(last.m, 18, .35, -20)); halo.addColorStop(1, moodTone(last.m, 18, 0, -20));
    c.fillStyle = halo; c.beginPath(); c.arc(last.x, last.y, 20 * u, 0, TAU); c.fill();
    c.fillStyle = INK + '.85)'; c.beginPath(); c.arc(last.x, last.y, 4 * u, 0, TAU); c.fill();
    c.font = Math.round(12 * u) + 'px ' + FONT; c.fillStyle = INK + '.55)'; c.textAlign = 'center';
    c.fillText(en ? 'Start' : '起', first.x, first.y - 12 * u); c.fillText(en ? 'End' : '终', last.x, last.y - 12 * u);
    const sx = area.x + area.w - 40 * u, sy = area.y + area.h - 44 * u, sz = 30 * u;
    c.fillStyle = 'rgba(176,72,52,.78)'; c.fillRect(sx, sy, sz, sz);
    c.fillStyle = PAPER; c.font = '600 ' + Math.round((en ? 10 : 12) * u) + 'px ' + FONT;
    c.fillText(en ? 'LW' : '足', sx + sz / 2, sy + sz * (en ? .62 : .44)); if (!en) c.fillText('迹', sx + sz / 2, sy + sz * .88);
  } else {
    c.textAlign = 'center'; c.fillStyle = INK + '.7)'; c.font = Math.round(24 * u) + 'px ' + FONT;
    c.fillText(en ? 'No trail yet' : '还没有足迹', cx, cy - 6 * u);
    c.font = Math.round(15 * u) + 'px ' + FONT; c.fillStyle = INK + '.5)';
    c.fillText(en ? 'Walk around with the World Orb to paint your trail' : '操控世界球走一走，这里就会长出一幅画', cx, cy + 24 * u);
  }

  const px = W * .73, top = H * .2;
  c.strokeStyle = INK + '.18)'; c.lineWidth = 1 * u;
  c.beginPath(); c.moveTo(px - 28 * u, H * .16); c.lineTo(px - 28 * u, H * .84); c.stroke();
  c.textAlign = 'left'; c.fillStyle = INK + '.92)';
  c.font = '600 ' + Math.round((en ? 26 : 32) * u) + 'px "STIX Two Text","Songti SC","Noto Serif CJK SC","SimSun",' + FONT;
  c.fillText(options.title || (en ? 'World Orb Trail' : '世界球的足迹'), px, top);
  c.font = Math.round(15 * u) + 'px ' + FONT; c.fillStyle = INK + '.55)';
  c.fillText([options.date, options.note ? T(options.note) : '', options.season ? T(options.season) : ''].filter(Boolean).join(' · ') || (en ? 'Living World' : '小球世界'), px, top + 30 * u);
  const rows = empty ? [] : en
    ? [['Distance', '~' + info.length + ' steps'], ['Flowers', String(info.flowers)], ['Helped', info.helps + 'x'], ['Stories', info.stories + ' / 3']]
    : [['路程', '约 ' + info.length + ' 步'], ['小花', info.flowers + ' 朵'], ['帮过小球', info.helps + ' 次'], ['过往', info.stories + ' 段']];
  rows.forEach(([k, v], i) => {
    const y = top + (80 + i * 36) * u;
    c.font = Math.round(14 * u) + 'px ' + FONT; c.fillStyle = INK + '.5)'; c.fillText(k, px, y);
    c.font = '600 ' + Math.round(18 * u) + 'px ' + FONT; c.fillStyle = INK + '.85)'; c.fillText(v, px + 92 * u, y);
  });
  const ly = top + 248 * u, lw = 180 * u;
  const bar = c.createLinearGradient(px, 0, px + lw, 0);
  for (let i = 0; i <= 4; i++) bar.addColorStop(i / 4, moodTone(i / 4, -4, .85, -20));
  c.fillStyle = bar; c.fillRect(px, ly, lw, 4 * u);
  c.font = Math.round(12 * u) + 'px ' + FONT; c.fillStyle = INK + '.55)';
  c.fillText(en ? 'Low' : '低落', px, ly + 22 * u); c.textAlign = 'right'; c.fillText(en ? 'Happy' : '开心', px + lw, ly + 22 * u); c.textAlign = 'left';
  c.fillText(en ? 'Line color = mood along the way' : '墨线的颜色＝那时小球们的心情', px, ly + 44 * u);
  const ky = ly + 76 * u;
  wash(c, rand, px + 8 * u, ky, 10 * u, WASH.flower); petals(c, px + 8 * u, ky, 6 * u, WASH.flower, .3);
  c.fillStyle = INK + '.55)'; c.fillText(en ? 'Flower' : '开过花', px + 22 * u, ky + 4 * u);
  wash(c, rand, px + 98 * u, ky, 10 * u, WASH.act);
  c.strokeStyle = INK + '.45)'; c.lineWidth = 1 * u; c.beginPath(); c.arc(px + 98 * u, ky, 4.5 * u, 0, TAU); c.stroke();
  c.fillStyle = INK + '.55)'; c.fillText(en ? 'Action' : '做过事', px + 112 * u, ky + 4 * u);
  wash(c, rand, px + 186 * u, ky, 10 * u, WASH.face);
  c.fillStyle = INK + '.4)'; c.beginPath(); c.arc(px + 186 * u, ky, 2.2 * u, 0, TAU); c.fill();
  c.fillStyle = INK + '.55)'; c.fillText(en ? 'Emote' : '表情', px + 198 * u, ky + 4 * u);
  c.fillText(en ? 'Colored dots = balls you helped' : '彩色圆点＝帮过的小球（它自己的颜色）', px, ky + 28 * u);
  c.fillText(en ? 'Icons = memories uncovered' : '信物图标＝看过过往的地方', px, ky + 48 * u);
  c.fillStyle = INK + '.38)'; c.font = Math.round(12 * u) + 'px ' + FONT;
  c.fillText((en ? 'ID ' : '编号 ') + seed.toString(36).toUpperCase().slice(0, 6) + (empty ? '' : (en ? ' · Avg mood ' : ' · 平均心情 ') + Math.round(avgMood * 100) + '%'), px, H * .84);

  // ── A single fine frame ──
  const f = 22 * u;
  c.strokeStyle = INK + '.28)'; c.lineWidth = 1 * u; c.strokeRect(f, f, W - 2 * f, H - 2 * f);
  return info;
}
