// node tests/pages.test.js — төрт рөлдің беттері демо режимде, DOM-сыз.
const assert = require('assert');
const { boot, views } = require('./helpers.js');

for (const [u, h, needle] of views) {
  const { html } = boot(u, h);
  assert.ok(html.includes(needle), `${h} (${u?.id || 'кіру'}): "${needle}" жоқ`);
  assert.ok(!html.includes('href="#/'), h + ': ескі сілтеме'); assert.ok(!/undefined|NaN|\[object/.test(html), `${h} (${u?.id || 'кіру'}): бетте undefined/NaN бар`);
}
// Рөлге жатпайтын бет ашылмайды: оқушы мұғалім бетіне кіре алмайды
const { ctx } = boot({ role: 'student', id: 's1' }, '#club-o');
assert.strictEqual(ctx.location.hash, '#s');
const t1 = boot({ role: 'teacher', id: 'nurlan' }, '#club-r');
assert.ok(t1.html.includes('Бұл үйірме сізге қатысты емес'));
