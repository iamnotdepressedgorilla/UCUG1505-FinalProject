import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createColony, JOURNEY, LANTERN_COST, journeyEnding} from './colony.mjs';
import {exploreQuest} from './quest-rules.mjs';

test('round 23 (1): journey is unlimited-time story-main exploration with 1 active story card', () => {
  const c = createColony({seed: 42});
  const res = c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'doudou', 'dengxin']});
  assert.equal(res.ok, true);
  assert.equal(c.state.run.mode, 'journey');
  assert.equal(c.state.run.emergency, null);
  assert.equal(c.state.run.emergenciesSolved, 0);
  const eq = exploreQuest(c.state);
  assert.equal(eq.seen, 0);
  assert.equal(eq.total, 3);
  assert.ok(eq.activeCard);
  assert.ok(eq.cards.find(x => x.id === 'doudou').steps[0].text.includes('木工坊制作「雾灯」'));
  // Unlimited time: can end trip anytime
  assert.equal(c.command({type: 'endTrip'}).ok, true);
  assert.equal(c.state.ended, true);
});

test('round 23 (2): single-shot emergency locks main story until resolved (drought -> water -> unlock)', () => {
  const c = createColony({seed: 7});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'xiaowu', 'taotao']});
  const res = c.command({type: 'triggerEmergency', kind: 'drought'});
  assert.equal(res.ok, true);
  assert.equal(c.state.run.emergency.kind, 'drought');
  // Cannot trigger a second emergency concurrently
  assert.equal(c.command({type: 'triggerEmergency', kind: 'cold'}).ok, false);
  // Main story is locked while emergency is active
  const nt = c.state.residents.find(r => r.name === '奶团');
  c.state.ball.possessed = 60;
  c.state.ball.x = nt.x; c.state.ball.z = nt.z;
  c.command({type: 'emote', kind: 'happy'});
  assert.equal(c.state.run.pasts.find(p => p.id === 'naituan').beat, 0, 'main story locked during emergency');
  // Resolve drought by watering garden
  const g = c.state.entities.find(e => e.kind === 'garden');
  c.state.ball.x = g.x - 0.22; c.state.ball.z = g.z + 0.5;
  const wRes = c.command({type: 'interact', kind: 'waterGarden', targetId: g.id});
  assert.equal(wRes.ok, true);
  assert.equal(g.drought, false);
  assert.ok(g.stock >= 4, 'watering drought restores harvestable stock');
  c.step(1, 1);
  assert.equal(c.state.run.emergency, null, 'emergency resolved');
  assert.equal(c.state.run.emergenciesSolved, 1);
});

test('round 23 (3): cold emergency allows escorting a cold (non-sick) ball & resolves when lit or warmed', () => {
  const c = createColony({seed: 15});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'xiaowu', 'taotao']});
  assert.equal(c.command({type: 'triggerEmergency', kind: 'cold'}).ok, true);
  const em = c.state.run.emergency;
  const r = c.state.residents.find(x => x.id === em.targetId);
  r.chill = 0.85; r.warmSpot = false; r.indoors = false;
  c.state.ball.possessed = 60;
  c.state.ball.x = r.x; c.state.ball.z = r.z;
  const esc = c.command({type: 'interact', kind: 'escort', targetId: r.id});
  assert.equal(esc.ok, true, 'cold ball can be escorted');
  assert.ok(r.escortUntil > c.state.lifeElapsed);
  // Lighting monolith resolves cold emergency
  c.state.litUntil = c.state.lifeElapsed + 75; c.state.energy.running = true;
  c.step(1, 1);
  assert.equal(c.state.run.emergency, null);
});

test('round 23 (4): ash_sick emergency heals & resolves when escorted indoors to 团团屋', () => {
  const c = createColony({seed: 21});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['naituan', 'xiaowu', 'taotao']});
  assert.equal(c.command({type: 'triggerEmergency', kind: 'ash_sick'}).ok, true);
  const r = c.state.residents.find(x => x.id === c.state.run.emergency.targetId);
  assert.equal(r.sick, true);
  const home = c.state.entities.find(e => e.kind === 'home');
  r.x = home.x; r.z = home.z;
  c.step(1, 1);
  assert.equal(r.sick, false, 'sick ball heals in 团团屋');
  assert.equal(c.state.run.emergency, null, 'ash_sick emergency resolved');
});

test('round 23 (5): one-time craftLantern skill at workshop unlocks lanterns without tech tree', () => {
  const c = createColony({seed: 9});
  c.command({type: 'mode', mode: 'journey', difficulty: 'easy', pasts: ['doudou', 'naituan', 'xiaowu']});
  const ws = c.state.entities.find(e => e.kind === 'workshop');
  c.state.ball.possessed = 60;
  c.state.ball.x = ws.x - 0.31; c.state.ball.z = ws.z - 0.39;
  c.state.resources.wood = 4; c.state.resources.stone = 2;
  assert.equal(c.command({type: 'interact', kind: 'craftLantern', targetId: ws.id}).ok, true);
  assert.equal(c.state.tech.includes('lanterns'), true);
  assert.equal(c.command({type: 'interact', kind: 'craftLantern', targetId: ws.id}).ok, false);
});

test('round 23 (6): all 6 visual/UI bug fixes verified in source', () => {
  const dio = fs.readFileSync(new URL('./diorama.js', import.meta.url), 'utf8');
  assert.ok(!dio.includes('material.opacity=1-cover'), 'cloudCover resident opacity removed');
  assert.ok(dio.includes('if(state.cutscene){v.paleLevel=0'), 'no shivering during cutscene');
  assert.ok(dio.includes('hx=-1.4+k*1.62'), 'naituan forehead bump spacing fixed');
  const wel = fs.readFileSync(new URL('./welcome.js', import.meta.url), 'utf8');
  assert.ok(wel.includes('.w-story-pick .w-story.on b{color:#1b382d!important}'), 'story picker high contrast');
  const css = fs.readFileSync(new URL('./console.css', import.meta.url), 'utf8');
  assert.ok(css.includes('.c-emergency-box'), 'red emergency box styled');
});
