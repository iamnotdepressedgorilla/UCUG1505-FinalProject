import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createColony, tr } from './colony.mjs';

test('Round 29: idiomatic English prose for Mochi, partial ending, fog/drought todos, and kicker', () => {
  const prev = globalThis.UCUG_LANG;
  globalThis.UCUG_LANG = 'en';
  try {
    assert.equal(tr('很久以前……'), 'A Memory');
    assert.equal(tr('捡起食物'), 'Grab Food');
    assert.ok(tr('以前，同伴每次回来都会先摇一下矮枝上的小铃铛，再和奶团轻轻碰碰额头。').includes('touch foreheads'));
    assert.ok(tr('可奶团一直没拆掉铃铛——每次风吹响，它还是会抬头笑一下，像以前一样。').startsWith('However, Mochi'));
    assert.equal(
      tr('听完了其中一部分过往，剩下的故事还留在小岛的风里。'),
      'You uncovered part of their past; the rest still lingers in the island breeze.'
    );
    assert.equal(tr('去菜圃按 E「浇水」救活它'), 'Water any Garden (press E) to revive it');
  } finally {
    globalThis.UCUG_LANG = prev;
  }
});

test('Round 29: journeyEnding returns structured mainDesc and epilogueCards for visual ending UI', () => {
  const c = createColony({ seed: 2901 });
  c.command({ type: 'mode', mode: 'journey', pasts: ['naituan', 'xiaowu', 'taotao'] });
  c.command({ type: 'previewEnding', tier: 'family', failed: ['lightning', 'drought'] });
  assert.equal(c.state.ending?.id, 'family');
  assert.ok(c.state.ending?.mainDesc?.length > 10);
  assert.equal(c.state.ending?.epilogueCards?.length, 2);
  assert.equal(c.state.ending.epilogueCards[0].icon, '🏚️');
  assert.equal(c.state.ending.epilogueCards[0].enTitle, 'Scarred Roof');
  assert.equal(c.state.ending.epilogueCards[1].icon, '🥀');
  assert.equal(c.state.ending.epilogueCards[1].enTitle, 'Parched Soil');
});

test('Round 29: 3D memory fixes (Pip clean mist, Wick friend w/ cap, Sage real monolith) & EN 2D ending film', () => {
  const dsrc = fs.readFileSync(new URL('./diorama.js', import.meta.url), 'utf8');
  assert.ok(dsrc.includes('function cleanMistTex()'), 'Pip stage should use smooth radial cleanMistTex');
  assert.ok(dsrc.includes('function oldMonolith()'), 'Sage stage should use sturdy architectural oldMonolith');
  assert.equal(dsrc.includes('orb.visible=true;stage.orbOn=true;'), false, 'Wick stage must use fellow island ball, not World Orb');
  const csrc = fs.readFileSync(new URL('./console.js', import.meta.url), 'utf8');
  assert.ok(csrc.includes("tr(def.who) + ' · ' + tr(def.title)"), '2D ending film frame captions must be translated via tr()');
  assert.ok(csrc.includes('ending-tags'), 'Ending summary must include visual epilogue tag container');
});
