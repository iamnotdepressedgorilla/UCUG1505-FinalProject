import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createColony, JOURNEY, LANTERN_COST, ROUND_SECONDS,
  survivalReal, survivalFogPlan, journeyEnding
} from './colony.mjs';
import {survivalQuest, exploreQuest} from './quest-rules.mjs';

test('round 22 (1): journey is 5-minute winter with 60s calm intro & no early fog', () => {
  const c = createColony({seed: 42});
  const res = c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'doudou', 'dengxin']});
  assert.equal(res.ok, true);
  assert.equal(c.state.run.mode, 'journey');
  assert.equal(c.state.run.pasts.length, 3);
  const fogs = survivalFogPlan(c.state);
  assert.ok(fogs.length >= 2);
  for (const [at] of fogs) assert.ok(at >= JOURNEY.calmUntil, `fog at ${at} should be after calmUntil ${JOURNEY.calmUntil}`);
  const sq = survivalQuest(c.state);
  assert.equal(sq.calm, true);
  assert.equal(sq.activeCrisis, false);
  const eq = exploreQuest(c.state);
  assert.equal(eq.seen, 0);
  assert.equal(eq.total, 3);
  assert.ok(eq.activeCard, 'should expose 1 active story card');
  assert.ok(eq.cards.find(x => x.id === 'doudou').steps[0].text.includes('木工坊制作「雾灯」'));
});

test('round 22 (2): story cutscene pauses winter clock in journey', () => {
  const c = createColony({seed: 7});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'xiaowu', 'taotao']});
  const before = c.state.elapsed;
  c.state.cutscene = {id: 'naituan', kind: 'memory', serial: 1};
  c.step(10, 10);
  assert.equal(c.state.elapsed, before, 'winter clock must pause during cutscene');
  c.state.cutscene = null;
  c.step(10, 10);
  assert.ok(c.state.elapsed > before, 'winter clock resumes after cutscene');
});

test('round 22 (3): frozen/asleep replaces permanent death in journey; all-frozen triggers 灯灭了', () => {
  const c = createColony({seed: 11});
  c.command({type: 'mode', mode: 'journey', difficulty: 'hard', pasts: ['naituan', 'xiaowu', 'taotao']});
  // Advance past calm intro
  c.state.elapsed = JOURNEY.winterFrom + 140;
  const r = c.state.residents[0];
  r.health = 0.001;
  r.sick = true;
  r.warmSpot = false;
  r.indoors = false;
  r.x = -16; r.z = -12;
  c.step(5, 5);
  assert.equal(c.state.deceased.length, 0, 'no permanent death in journey');
  assert.equal(c.state.residents.length, 6, 'all 6 balls remain in world');
  assert.equal(r.frozen, true, 'ball enters frozen/asleep state');
  assert.equal(r.everFrozen, true);

  // Journey ending reflects everFrozen and prevents 一家人
  for (const p of c.state.run.pasts) p.done = true;
  const endHurt = journeyEnding(c.state);
  assert.notEqual(endHurt.id, 'family');
  assert.ok(endHurt.description.includes('曾冻僵昏睡'));

  // All 6 frozen triggers 灯灭了
  for (const x of c.state.residents) { x.frozen = true; x.everFrozen = true; }
  const endAll = journeyEnding(c.state);
  assert.equal(endAll.id, 'out');
  assert.equal(endAll.title, '灯灭了');
});

test('round 22 (4): one-time craftLantern skill at workshop unlocks lanterns without tech tree', () => {
  const c = createColony({seed: 9});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['doudou', 'naituan', 'xiaowu']});
  const ws = c.state.entities.find(e => e.kind === 'workshop');
  assert.ok(ws);
  c.state.ball.possessed = 60;
  c.state.ball.x = ws.x - 0.31;
  c.state.ball.z = ws.z - 0.39;
  c.state.resources.wood = 4;
  c.state.resources.stone = 2;
  const beforeW = c.state.resources.wood, beforeS = c.state.resources.stone;
  const res = c.command({type: 'interact', kind: 'craftLantern', targetId: ws.id});
  assert.equal(res.ok, true);
  assert.equal(c.state.tech.includes('lanterns'), true);
  assert.equal(c.state.resources.wood, beforeW - LANTERN_COST.wood);
  assert.equal(c.state.resources.stone, beforeS - LANTERN_COST.stone);
  // Cannot craft twice
  const res2 = c.command({type: 'interact', kind: 'craftLantern', targetId: ws.id});
  assert.equal(res2.ok, false);
});

test('round 22 (5): escort in journey never refuses', () => {
  const c = createColony({seed: 13});
  c.command({type: 'mode', mode: 'journey', difficulty: 'hard', pasts: ['naituan', 'xiaowu', 'taotao']});
  const r = c.state.residents[0];
  r.sick = true; r.warmSpot = false;
  c.state.ball.possessed = 60;
  for (let i = 0; i < 12; i++) {
    r.escortUntil = 0; r.escortRetry = 0;
    c.state.ball.x = r.x; c.state.ball.z = r.z;
    const res = c.command({type: 'interact', kind: 'escort', targetId: r.id});
    assert.equal(res.ok, true);
    assert.ok(r.escortUntil > c.state.lifeElapsed, 'escort must succeed every time in journey');
  }
});

test('round 22 (6): winter end requires continueJourney before endTrip & ash metaphor in ending', () => {
  const c = createColony({seed: 19});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'xiaowu', 'taotao']});
  // Cannot end before winter is over
  assert.equal(c.command({type: 'endTrip'}).ok, false);
  // Step to end of winter (5 min = 300 real seconds at slow pace)
  for (let i = 0; i < 35; i++) c.step(10, 10);
  assert.equal(c.state.run.winterOver, true);
  assert.equal(c.state.ended, false);
  // Still cannot end before clicking 继续探索
  assert.equal(c.command({type: 'endTrip'}).ok, false);
  assert.equal(c.command({type: 'continueJourney'}).ok, true);
  assert.equal(c.state.run.continued, true);
  c.state.energy.pollution = 0.3;
  assert.equal(c.command({type: 'endTrip'}).ok, true);
  assert.equal(c.state.ended, true);
  assert.ok(c.state.ending.description.includes('淡淡的灰'));
});

test('round 22 (7): v21 visual fixes + event banner present in diorama.js & console.css', () => {
  const dio = fs.readFileSync(new URL('./diorama.js', import.meta.url), 'utf8');
  assert.ok(dio.includes('0xb49152'), 'world ball waist belt restored to #b49152');
  assert.ok(!dio.includes('alphaHash=true'), 'alphaHash removed');
  assert.ok(!dio.includes('function lostLook'), 'lostLook transparency removed');
  const css = fs.readFileSync(new URL('./console.css', import.meta.url), 'utf8');
  assert.ok(css.includes('transition: opacity 3.2s ease'), '3.2s smooth fog transition');
  assert.ok(css.includes('.c-event-banner'), 'prominent event banner style');
});
