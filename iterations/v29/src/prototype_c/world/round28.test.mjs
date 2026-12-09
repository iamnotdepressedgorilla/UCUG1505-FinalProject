import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createColony, PASTS, tr } from './colony.mjs';

test('Round 28: cold emergency target resident NEVER auto-solves by walking indoors', () => {
  const c = createColony({ seed: 2801 });
  c.command({ type: 'mode', mode: 'journey', pasts: ['naituan', 'xiaowu', 'taotao'] });
  const ok = c.command({ type: 'triggerEmergency', kind: 'cold', force: true });
  assert.equal(ok.ok, true);
  const em0 = c.state.run.emergency;
  assert.equal(em0?.kind, 'cold');
  const targetId = em0.targetId;
  // Advance 40 seconds without player intervention
  for (let i = 0; i < 80; i++) c.step(0.5);
  assert.equal(c.state.run.emergency?.kind, 'cold', 'cold emergency should still be active without player help');
  const r = c.state.residents.find(x => x.id === targetId);
  assert.equal(!!r?.indoors, false, 'target resident must NOT walk indoors on its own during cold emergency');
});

test('Round 28: ash_sick emergency target resident NEVER auto-solves by walking indoors', () => {
  const c = createColony({ seed: 2802 });
  c.command({ type: 'mode', mode: 'journey', pasts: ['naituan', 'xiaowu', 'taotao'] });
  const ok = c.command({ type: 'triggerEmergency', kind: 'ash_sick', force: true });
  assert.equal(ok.ok, true);
  const targetId = c.state.run.emergency.targetId;
  for (let i = 0; i < 80; i++) c.step(0.5);
  assert.equal(c.state.run.emergency?.kind, 'ash_sick', 'ash_sick emergency must stay active until player escorts ball');
  const r = c.state.residents.find(x => x.id === targetId);
  assert.equal(!!r?.indoors, false, 'sick resident must NOT walk indoors on its own');
});

test('Round 28: tr() guarantees ZERO CJK characters across all UI, bubbles, logs, and fallback strings', () => {
  const prev = globalThis.UCUG_LANG;
  globalThis.UCUG_LANG = 'en';
  try {
    const samples = [
      '⏸ 暂停', '▶ 继续', '🤚 抚摸', '🤚 3 秒', '📦 投放', '🎨 我的足迹画', '📖 玩法与说明',
      'F 第三人称', 'F 第一人称', 'C 背后', 'C 正脸', 'L 解锁', 'L 锁定', '退出全屏', '全屏',
      '✕ 取消前往', '操控世界球', '⤴ 跳', '⬇ 放下 X', '正在操控', '空手', '沿着地上的光点走 · 约 14 步',
      '团团屋外的草帽', '果树下的小铃铛', '矿脊旁的旧灯笼', '菜圃边的一颗种子', '木工坊外的小灯', '巨碑脚下的石头小人',
      '紧急事件：大雾突袭！豆豆走丢了，快去带它回家或去巨碑扫雾。',
      '紧急事件：寒流突袭！奶团冷得发抖，快点亮巨碑或带它回团团屋。',
      '紧急事件：巨碑落灰引发感染！桃桃生病了，快带它回团团屋休息。',
      '紧急事件：雷雨劈坏了菜圃！快过去按 E 修好它。',
      '紧急事件：菜圃干旱告急！快去菜圃按 E 浇水。',
      '危机解除：「寒流突袭」已解决！可以继续听小球的故事了。',
      '时间到了：「大雾突袭」没能及时处理，大家有点难过。主线已重新开放。',
      '桃桃在树林边打了个大大的哈欠',
    ];
    for (const s of samples) {
      const out = tr(s);
      assert.ok(out.length > 0, `empty translation for: ${s}`);
      assert.equal(/[\u4e00-\u9fff]/.test(out), false, `CJK leaked in EN for "${s}" -> "${out}"`);
    }
    assert.equal(tr('⏸ 暂停'), '⏸ Pause');
    assert.equal(tr('🤚 抚摸'), '🤚 Pet');
    assert.equal(tr('F 第一人称'), 'F 1st Person');
    assert.equal(tr('团团屋外的草帽'), 'The Straw Hat');
  } finally {
    globalThis.UCUG_LANG = prev;
  }
});

test('Round 28: previewMemory and previewEnding commands work for all 6 balls and 4 endings', () => {
  const c = createColony({ seed: 2803 });
  c.command({ type: 'mode', mode: 'journey', pasts: ['naituan', 'xiaowu', 'taotao'] });
  for (const p of PASTS) {
    const res = c.command({ type: 'previewMemory', id: p.id });
    assert.equal(res.ok, true, `previewMemory failed for ${p.id}`);
    assert.equal(c.state.cutscene?.id, p.id);
    assert.equal(c.state.cutscene?.kind, 'memory');
  }
  for (const tier of ['passerby', 'partial', 'memory', 'family']) {
    const res = c.command({ type: 'previewEnding', tier, failed: ['lightning'] });
    assert.equal(res.ok, true, `previewEnding failed for ${tier}`);
    assert.equal(c.state.ended, true);
    assert.equal(c.state.ending?.id, tier);
    assert.ok(c.state.ending?.description.includes('破损的屋檐'));
  }
});

test('Round 28: console.js no longer renders 图鉴 X/Y on open-desk button', () => {
  const src = fs.readFileSync(new URL('./console.js', import.meta.url), 'utf8');
  assert.equal(src.includes('📦 投放 · 图鉴 '), false, '图鉴 X/Y must be removed from open-desk');
});
