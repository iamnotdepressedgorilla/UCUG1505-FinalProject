import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tr, PASTS} from './colony.mjs';

test('round 27 (1): ZERO Chinese character leaks in tr() across all reported EN strings & all 6 stories', () => {
  globalThis.UCUG_LANG = 'en';
  const CJK = /[\u4e00-\u9fff]/;
  const samples = [
    '拿食物', '拿木料', '拿石料', '取食物', '点亮巨碑', '制作雾灯', '制作雾灯 · 缺料',
    '扫雾', '拾木料', '采石料', '摘果子', '浇水', '浇水（还要等 8 秒）', '采花（黄花）',
    '修补（心情不再掉）', '指引：去找奶团', '沿着地上的光点走', '正在操控 · 空手',
    '✕ 取消前往', '最近的一座团团屋', '第一人称', '第三人称', '好冷', '饿了', '生病了',
    '歇着', '累了', '难过', '开心', '✓ 完成一步！', '线索：大雪 · 最后一颗 · 等雪停',
    '走到被劈坏的团团屋旁，按 E 修好它', '奶团收到了鼓励', '剩余 45 秒', '第 3 天',
    '⚠ 紧急事件：落灰引发感染', '危机解除：「菜圃干旱告急」已解决！可以继续听小球的故事了。',
    '时间到了：「寒流突袭」没能及时处理，大家有点难过。主线已重新开放。',
    '详情 · 团团屋', '打气（奶团）', '送花（灯芯）', '带回家（小雾）', '带回团团屋休息（小雾）'
  ];
  try {
    for (const s of samples) {
      const out = tr(s);
      assert.equal(CJK.test(out), false, `Chinese leaked in tr(${JSON.stringify(s)}) => ${JSON.stringify(out)}`);
    }
    for (const p of PASTS) {
      for (const s of [p.who, p.title, p.item, p.bubble, p.story, p.itemHint, ...p.memory]) {
        const out = tr(s);
        assert.equal(CJK.test(out), false, `Chinese leaked in story ${p.id}: ${JSON.stringify(s)} => ${JSON.stringify(out)}`);
      }
    }
  } finally {
    globalThis.UCUG_LANG = 'zh';
  }
});

test('round 27 (2): sound button hidden, Trail Art unified & bilingual, 3D DOM labels translated', () => {
  const ui = fs.readFileSync(new URL('./console.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('if (refs.sound) refs.sound.hidden = true;'), 'sound button hidden');
  assert.ok(ui.includes("ending: s.ended ? (s.ending?.id || 'memory') : 'memory'"), 'in-game Trail Art matches ending style');
  const ta = fs.readFileSync(new URL('./trail-art.js', import.meta.url), 'utf8');
  assert.ok(ta.includes("World Orb Trail"), 'Trail Art canvas translated');
  const ln = fs.readFileSync(new URL('./lenses.js', import.meta.url), 'utf8');
  assert.ok(ln.includes('globalThis.UCUG_TR?globalThis.UCUG_TR(info.text):info.text'), 'lenses.js translates 3D DOM labels');
  const wel = fs.readFileSync(new URL('./welcome.js', import.meta.url), 'utf8');
  assert.ok(wel.includes('orange markers') && !wel.includes('amber prompts'), 'simple everyday English used');
});
