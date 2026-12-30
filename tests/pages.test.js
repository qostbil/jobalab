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
// Маскот: әр бетте бір капибара басты батырманың үстінде; белгісіз бет 404, бос тізімде ұйықтап жатыр
const home = boot({ role: 'student', id: 's1' }, '#s').html;
assert.strictEqual((home.match(/masc[^"]*on-btn/g) || []).length, 1, '#s: батырма үстіндегі маскот біреу болуы керек');
assert.ok(home.includes('img/mascot/wave.webp'), '#s: басты беттің позасы');
assert.ok(boot({ role: 'teacher', id: 'nurlan' }, '#club-o').html.includes('img/mascot/olympiad.webp'), '#club-o: олимпиада позасы');
const nf = boot({ role: 'student', id: 's1' }, '#xyz');
assert.ok(nf.html.includes('Бұл бет табылмады') && nf.html.includes('data-act="retry"') && nf.html.includes('mascot/thinking.webp') && !nf.html.includes('on-btn'), '404 беті');
assert.ok(boot({ role: 'resp', id: 's2' }, '#s-profile').html.includes('mascot/sleeping.webp'), 'бос тізімде ұйықтап жатқан капибара');
assert.ok(boot(null, '#login').html.includes('mascot/login.webp'), 'кіру бетінде маскот');
// Жобалардың үш қойындысы, GitHub рұқсаттары, баптаулар
assert.ok(boot({ role: 'student', id: 's1' }, '#s-projects-gallery').html.includes('Робот жолының симуляторы'), 'галерея');
assert.ok(!boot({ role: 'student', id: 's1' }, '#s-projects').html.includes('Робот жолының симуляторы'), 'менің жобамда бөтен жоба жоқ');
const prof = boot({ role: 'student', id: 's1' }, '#s-profile').html;
assert.ok(prof.includes('qostbil: оқу және жазу · өз реполарым: тек оқу (lyceum, olymp-solutions)') && prof.includes('data-act="ghaccess"'), 'GitHub рұқсаттары профильде');
assert.ok(prof.includes('English · кейін') && prof.includes('Русский · кейін'), 'тілдер');
assert.ok(!boot({ role: 'teacher', id: 'bagdaulet' }, '#m-profile').html.includes('sethome'), 'ашылатын бет баптауы алынды');
const gal = boot({ role: 'student', id: 's1' }, '#s-projects-gallery').html;
assert.ok(gal.includes('qostbil/robot-sim') && gal.includes('Соңғы өзгеріс: «Робот бұрылысын түзеттім»') && !gal.includes('github.com/qostbil'), 'GitHub деректері JobaLab ішінде қазақша');
// Тапсырмалардың үш көрінісі, жоба беті, командалар, мұғалімнің бақылау тақтасы
const tk = boot({ role: 'student', id: 's1' }, '#s-tasks').html;
assert.ok(tk.includes('Істеу керек') && tk.includes('Тексеруде') && tk.includes('data-act="tview"') && tk.includes('data-act="tfilter"'), 'Kanban және сүзгі');
const pp = boot({ role: 'student', id: 's1' }, '#s-project-p1').html;
assert.ok(pp.includes('Робот жолының симуляторы') && pp.includes('data-act="ptab"') && pp.includes('Команда · 3'), 'жоба беті және команда қойындысы');
assert.ok(boot({ role: 'student', id: 's1' }, '#s-project-zz').html.includes('Жоба табылмады'));
assert.ok(boot({ role: 'student', id: 's1' }, '#s-team').html.includes('Ортақ жобалар'), 'Командам бөлімінде ортақ жобалар');
assert.ok(boot({ role: 'student', id: 's1' }, '#s-profile').html.includes('Командаларым'), 'профильде командалар');
const mon = boot({ role: 'teacher', id: 'bagdaulet' }, '#m-profile').html;
assert.ok(mon.includes('Бақылау тақтасы') && mon.includes('артта қалып жатыр') && mon.includes('data-act="monclub"'), 'мұғалімнің бақылау тақтасы');
// VibeCoders деңгейлері тапсырмаларда
const lv = boot({ role: 'student', id: 's1' }, '#s-tasks-levels').html;
assert.ok(lv.includes('VibeCoders деңгейлері') && lv.includes('2-деңгей: GitHub') && lv.includes('data-act="lvldone" data-v="2"') && lv.includes('Команда тапсырмалары'), 'деңгейлер және ағымдағы тапсырма');
assert.ok(lv.includes('Нұсқаулық') && lv.includes('class="dia"') && lv.includes('data-z="0"') && (lv.match(/data-act="gmod"/g) || []).length === 3 && (lv.match(/data-act="gstg"/g) || []).length >= 4, 'нұсқаулық: сызба, 3 модуль, 4 қадам');
assert.ok(!boot({ role: 'student', id: 's9' }, '#s-tasks-levels').html.includes('VibeCoders деңгейлері'), 'VibeCoders-те жоқ оқушыға деңгейлер жоқ');

// Мұғалімде команда құрамын өзгерту батырмасы
{ const h = boot({ role: 'teacher', id: 'nurlan' }, '#club-o-students').html;
  assert.ok(h.includes('Командалар құрамы') && h.includes('data-act="teamedit"'), 'команда құрамы'); }
