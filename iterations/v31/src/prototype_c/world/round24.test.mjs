import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createColony, PASTS, JOURNEY, activePast} from './colony.mjs';

test('round 24 (1): strict single-active-story — inactive story #2 cannot trigger until #1 is done', () => {
  const c = createColony({seed: 42});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'taotao', 'baizhi']});
  assert.equal(activePast(c.state).id, 'naituan');
  const tt = c.state.residents.find(r => r.name === '桃桃');
  c.state.ball.possessed = 60;
  c.state.ball.x = tt.x; c.state.ball.z = tt.z;
  c.command({type: 'emote', kind: 'happy'});
  assert.equal(c.state.run.pasts.find(p => p.id === 'taotao').beat, 0, 'inactive story #2 must not trigger');

  // Active story #1 (naituan) triggers normally
  const nt = c.state.residents.find(r => r.name === '奶团');
  c.state.ball.x = nt.x; c.state.ball.z = nt.z;
  c.command({type: 'emote', kind: 'happy'});
  assert.ok(c.state.run.pasts.find(p => p.id === 'naituan').beat >= 2, 'active story #1 triggers');
});

test('round 24 (2): upgraded 6 stories present and 白芷 triggers on sad emote', () => {
  assert.equal(PASTS.find(p => p.id === 'baizhi').face, 'sad');
  assert.ok(PASTS.find(p => p.id === 'naituan').memory[2].includes('抬头笑一下'));
  assert.ok(PASTS.find(p => p.id === 'xiaowu').memory[0].includes('怕黑'));
  assert.ok(PASTS.find(p => p.id === 'taotao').memory[0].includes('最后一颗种子'));
  assert.ok(PASTS.find(p => p.id === 'doudou').memory[2].includes('替大家点灯'));
  assert.ok(PASTS.find(p => p.id === 'dengxin').memory[2].includes('小礼物'));
  assert.ok(PASTS.find(p => p.id === 'baizhi').memory[1].includes('伙伴'));
});

test('round 24 (3): emergency has 90s deadline & thicker fog; timeout clears cleanly without softlock', () => {
  const c = createColony({seed: 17});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'xiaowu', 'taotao']});
  assert.equal(c.command({type: 'triggerEmergency', kind: 'fog'}).ok, true);
  const em = c.state.run.emergency;
  assert.ok(em.deadline >= c.state.lifeElapsed + JOURNEY.emergencyLimit - 1);
  assert.ok(c.state.weather.strength >= 1.0);
  // Advance past deadline
  c.state.lifeElapsed = em.deadline + 1;
  c.step(1, 1);
  assert.equal(c.state.run.emergency, null, 'timed-out emergency clears cleanly');
});

test('round 24 (4): no hero rolling bug, opaque body meshes, and new guide modal + drop legend in UI', () => {
  const dio = fs.readFileSync(new URL('./diorama.js', import.meta.url), 'utf8');
  assert.ok(!dio.includes('hero.body.rotation.x+=hPitch'), 'hero rolling += bug fixed');
  assert.ok(dio.includes('hero.body.rotation.set(hPitch,0,0)'), 'hero rotation set directly');
  assert.ok(dio.includes('o.material.depthWrite=true'), 'body meshes enforced opaque');
  const ui = fs.readFileSync(new URL('./console.js', import.meta.url), 'utf8');
  assert.ok(ui.includes('data-id="guide-modal"'), 'guide modal added');
  assert.ok(ui.includes('data-id="drop-legend"'), 'drop shape legend added');
  assert.ok(ui.includes('data-id="em-timer"'), 'emergency countdown timer added');
  assert.ok(ui.includes("refs['open-manage'].hidden = hideTech"), '建造与经营 hidden in journey');
  assert.ok(ui.includes("refs['open-a'].hidden = hideTech"), '展示屏 hidden in journey');
});
