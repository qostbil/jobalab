// node tests/github.test.js — GitHub жауабын оқу, желісіз.
const assert = require('assert');
const G = require('../js/github.js');
assert.strictEqual(G.parseRepo('https://github.com/qostbil/robot-sim.git'), 'qostbil/robot-sim');
assert.strictEqual(G.parseRepo('https://github.com/qostbil/robot-sim/issues?q=1'), 'qostbil/robot-sim');
assert.strictEqual(G.parseRepo('qostbil/robot-sim'), 'qostbil/robot-sim');
for (const bad of ['', 'qostbil', 'https://evil.com/a/b', 'a b/c', 'a/"){x}']) assert.strictEqual(G.parseRepo(bad), null, bad);
assert.ok(!G.query(['o'], ['a/"){x}']).includes('r0:'), 'қате репо сұранысқа түспейді');
const id = (l) => ({ aru: 's1' })[l], day = (d) => d.toISOString().slice(0, 10);
const base = { nameWithOwner: 'qostbil/x', primaryLanguage: null, pullRequests: { totalCount: 0 }, issues: { totalCount: 1, nodes: [{ number: 3, title: 'T', assignees: { nodes: [{ login: 'aru' }, { login: 'zz' }] } }] } };
const blank = G.toGh({ ...base, defaultBranchRef: null }, id, day);
assert.ok(blank.last === null && blank.commits === 0 && blank.people.length === 0, 'бос репо құламайды');
assert.deepStrictEqual(blank.tasks, [{ n: 3, title: 'T', who: [{ id: 's1', name: 'aru' }, { id: undefined, name: 'zz' }] }]);
const c = (login, name) => ({ messageHeadline: 'm', committedDate: '2026-12-30T10:00:00Z', author: { name, user: login && { login } } });
const full = G.toGh({ ...base, defaultBranchRef: { target: { history: { totalCount: 9, nodes: [c(null, 'Git Name'), c('aru'), c('aru')] } } } }, id, day);
assert.deepStrictEqual([full.commits, full.people, full.last], [9, ['s1'], { msg: 'm', by: undefined, name: 'Git Name', date: '2026-12-30' }]);
(async () => {
  const repo = { ...base, defaultBranchRef: null };
  global.fetch = async () => ({ status: 200, json: async () => ({ data: { o0: null, o1: { repositories: { nodes: [repo, null] } }, r0: repo, r1: null }, errors: [{}] }) });
  const r = await G.load('t', ['nope', 'Qostbil'], ['qostbil/x', 'a/none'], id, day);
  assert.ok(r.orgs.nope === null && r.orgs.qostbil.length === 1 && Object.keys(r.all).join() === 'qostbil/x', 'табылмаған репо қалғанын бұзбайды');
  global.fetch = async () => ({ status: 401 });
  await assert.rejects(G.load('t', ['o'], [], id, day), (e) => e.status === 401);
})().catch((e) => { console.error(e); process.exit(1); });
