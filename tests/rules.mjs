// Small promises the interface makes to the player, checked one by one.
import { Game, Eco, Mil } from '../src/core/game.js';
import * as data from '../src/core/data.js';
import { AIMS, TALES } from '../src/core/story.js';
let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n); };
const g = Game.create({ mode: 'quick', diff: 'relaxed', seed: 'rules', world: 'continent', name: '测试' }), me = g.me, cap = Eco.capitalOf(g, 0), army = Eco.armiesOf(g, 0).find(a => a.k === 'army');
army.fort = 0; const p0 = Mil.armyPower(g, army); army.fort = 1; ok('驻守防御 +25%', Math.abs(Mil.armyPower(g, army) / p0 - 1.25) < 1e-9);
army.co[0].hp = 40; army.fort = 0; Mil.heal(g, army); const a = army.co[0].hp - 40; army.co[0].hp = 40; army.fort = 1; Mil.heal(g, army); ok('驻守时每回合多恢复 6', army.co[0].hp - 40 === a + 6);
const asks = () => g.pending().some(p => p.k === 'settle'); if (!g.anySite()) g.s.tiles.forEach(t => { t.ex |= 1; }); g.stamp++; ok('有开拓者时会提示', asks()); me.waitSettle = g.s.turn; ok('选“以后再说”后先不提示', !asks()); g.s.turn += 5; g.stamp++; ok('5 回合后再次提示', asks());
me.waitSettle = g.s.turn; Eco.completeProject(g, cap, { k: 's', id: 's' }); ok('造出新开拓者会马上提示', asks());
// Suggested places for a city can always be reached
for (const world of ['islands', 'mountains', 'continents']) for (let s = 1; s <= 6; s++) { const q = Game.create({ mode: 'quick', diff: 'relaxed', seed: s * 17, world, name: '测试' }); q.me.steward = 1; for (let t = 0; t < 22; t++) q.endTurn(); q.me.steward = 0; const R = q.settleReach(0), l = q.s.tiles.map((_, i) => i).filter(i => q.s.tiles[i].ex & 1 && R.has(i) && !Eco.canSettle(q, i, 0)).slice(0, 4), save = q.save(); if (q.anySite() !== l.length > 0) ok(`${world} ${s} 提示与可建城地点一致`, false); for (const i of l) { const z = Game.load(save); z.me.charters = 1; const r = z.settle(0, i); if (!r.ok) ok(`${world} ${s} 开拓者能走到 ${i}：${r.why}`, false); } } console.log('ok   推荐的建城地点检查完毕');
// Everything a player reads in the data tables is in Chinese, and every id is unique
const lists = { TECHS: data.TECHS, BUILDINGS: data.BUILDINGS, WONDERS: data.WONDERS, PEOPLES: data.PEOPLES, TRADITIONS: data.TRADITIONS, GOVERNMENTS: data.GOVERNMENTS, VICTORIES: data.VICTORIES, AIMS: Object.entries(AIMS).map(([id, x]) => ({ id, name: x.name, desc: x.gain })), TALES };
for (const k in lists) { const l = lists[k]; ok(`${k}：${l.length} 项，编号不重复，文字为中文`, new Set(l.map(x => x.id)).size === l.length && l.every(x => /[一-鿿]/.test(x.name) && !/[A-Za-z]{3}/.test(x.name + (x.desc || '') + (x.gain || '') + (x.world || '')))); }
console.log(bad ? `${bad} FAILED` : 'all rules passed'); process.exit(bad ? 1 : 0);
