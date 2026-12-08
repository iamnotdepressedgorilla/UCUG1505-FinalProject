import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createColony, journeyEnding, tr} from './colony.mjs';

test('round 26 (1): original Prototype C diagonal head/crown band restored on world ball', () => {
  const dio = fs.readFileSync(new URL('./diorama.js', import.meta.url), 'utf8');
  assert.ok(dio.includes("const band=part(body,'belt',0xb49152,0,.02,0,.55);band.rotation.x=1.23;band.rotation.z=.35;"));
});

test('round 26 (2): emergency outcomes shape journeyEnding with epilogue tags', () => {
  const c = createColony({seed: 31});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'xiaowu', 'taotao']});
  c.command({type: 'triggerEmergency', kind: 'lightning'});
  c.state.lifeElapsed = c.state.run.emergency.deadline + 1;
  c.step(1, 1);
  assert.ok(c.state.run.emergenciesFailed.includes('lightning'));
  const endFail = journeyEnding(c.state);
  assert.ok(endFail.description.includes('破损的屋檐'));

  const c2 = createColony({seed: 32});
  c2.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'xiaowu', 'taotao']});
  c2.state.run.emergenciesSolved = 2;
  c2.state.run.emergenciesFailed = [];
  const endGood = journeyEnding(c2.state);
  assert.ok(endGood.description.includes('岛屿守护者'));
});

test('round 26 (3): full authentic English localization via tr() covers names, bubbles, timers, emergencies & stories', () => {
  globalThis.UCUG_LANG = 'en';
  try {
    assert.equal(tr('奶团'), 'Mochi');
    assert.equal(tr('小雾'), 'Misty');
    assert.equal(tr('桃桃'), 'Peachy');
    assert.equal(tr('豆豆'), 'Pip');
    assert.equal(tr('灯芯'), 'Wick');
    assert.equal(tr('白芷'), 'Sage');
    assert.equal(tr('点亮巨碑'), 'Light Monolith');
    assert.equal(tr('剩余 45 秒'), '45s left');
    assert.equal(tr('第 2 天'), 'Day 2');
    assert.equal(tr('⚠ 紧急事件：落灰引发感染'), '⚠ Emergency: Ash Sickness');
    assert.equal(tr('详情 · 团团屋'), 'Inspect · Cozy House');
    assert.equal(tr('打气（奶团）'), 'Cheer (Mochi)');
    assert.ok(tr('以前，同伴每次回来都会先摇一下矮枝上的小铃铛，再和奶团轻轻碰碰额头。').includes('Mochi'));
  } finally {
    globalThis.UCUG_LANG = 'zh';
  }
});

test('round 26 (4): Living World title, emoji drop legend, and bilingual guide modal present', () => {
  const wel = fs.readFileSync(new URL('./welcome.js', import.meta.url), 'utf8');
  assert.ok(wel.includes('Living World'));
  assert.ok(wel.includes('The Bell on the Low Branch'));
  assert.ok(!wel.includes('Little Ball World'));
  const ui = fs.readFileSync(new URL('./console.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('🍎 果树 / 🥬 菜圃 / 🐾 苔兽'));
  assert.ok(ui.includes('Island Guardian'));
});
