// Several people at one screen: whose turn it is, who knows what, letters between players, and whole shared games.
import { Game, Eco, Mil, Dip, cardOf } from '../src/core/game.js';
import { TECHS, TRADITIONS, MODES } from '../src/core/data.js';
import { EVENTS } from '../src/core/events.js';
let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n); };
const make = (n, o = {}) => Game.create({ mode: 'quick', diff: 'balanced', seed: 'table', world: 'continent', name: '甲', color: '#2f6fb5', rivals: 2, others: [{ name: '乙', color: '#2f6fb5' }, { name: '丙' }, { name: '丁' }].slice(0, n - 1), ...o });
const answer = (g, pick) => { let k = 40; while (g.s.inbox.length && k--) { const e = g.s.inbox[0], card = cardOf(e), ch = card.choices(g, e), t = (typeof card.title === 'function' ? card.title(g, e) : card.title) + card.text(g, e) + ch.map(c => c.l + (c.d || '')).join(); if (/undefined|NaN|\[object/.test(t)) throw Error('文字有误：' + e.id + ' ' + t); const want = pick ? pick(e, ch) : -1; g.resolve(want >= 0 && ch[want] && ch[want].ok !== false ? want : Math.max(0, ch.findIndex(c => c.ok !== false))); } };

{ // The table
  const g = make(3), c = g.s.civs; ok('3 位玩家加 2 个电脑文明', g.humans.length === 3 && c.length === 5 && c[3].ai && c[4].ai); ok('撞色时自动换色，城市名不重复', new Set(c.map(x => x.color)).size === 5 && new Set(Eco.cityList(g).map(x => x.name)).size === 5);
  ok('每人都有开拓者和自己的视野', [0, 1, 2].every(p => c[p].charters === 1 && g.s.tiles[Eco.capitalOf(g, p).at].ex >> p & 1)); ok('开局看不到别人的首都', !(g.s.tiles[Eco.capitalOf(g, 1).at].ex & 1));
  const order = []; for (let i = 0; i < 6; i++) { order.push(g.pl + '@' + g.s.turn); g.pass(); g.readNews(); } ok('轮流行动，一轮之后才进入下一回合：' + order.join(' '), order.join() === '0@1,1@1,2@1,0@2,1@2,2@2');
}
{ // Everyone has papers of their own
  const g = make(2); g.s.inbox.push({ id: 'comet' }); g.note(g, 0, 'info', '只给甲'); g.pass(); ok('来信和日志互不相见', !g.s.inbox.some(e => e.id === 'comet') && !g.s.log.some(n => n.x === '只给甲')); g.research('farming'); g.research('mining'); ok('研究的是自己的科技', g.s.civs[1].res && !g.s.civs[0].res);
  g.note(g, 0, 'info', '甲不在时的消息'); g.out.length = 0; g.pass(); g.out.length = 0; g.readNews(); ok('轮到自己时补看消息', g.out.some(e => e.t === 'note' && e.n.x === '甲不在时的消息') && g.s.inbox.some(e => e.id === 'comet')); g.out.length = 0; g.readNews(); ok('消息只看一次', !g.out.length);
}
{ // Letters between players
  const g = make(2), d = g.dip(g, 0, 1); d.met = 1; const act = id => Dip.act(g, g.pl, 1 - g.pl, id), can = id => (Dip.actions(g, g.pl, 1 - g.pl).find(a => a.id === id) || {}).ok, next = () => { g.pass(); g.readNews(); g.out.length = 0; };
  ok('提议贸易要等对方答复', act('trade').ok && !d.trade && can('trade') === false); g.pass(); answer(g, (e, ch) => (e.id === 'pact' ? 0 : -1)); ok('对方同意后生效', d.trade === 1); g.pass(); g.out.length = 0; g.readNews(); ok('提议人收到回音', g.out.some(e => e.t === 'note' && e.n.x.includes('同意了你的提议')));
  act('friend'); g.pass(); answer(g, e => (e.id === 'pact' ? 1 : -1)); ok('可以婉拒', !d.friend); g.me.gold = 500; const was = g.s.civs[0].gold; act('gift'); ok('礼物马上到账', g.s.civs[0].gold > was); act('friend'); act('war'); ok('宣战马上生效，对方会收到信', d.war === 1 && g.desk(0).inbox.some(e => e.id === 'warned')); next();
  ok('过时的提议不再算数', (e => e && cardOf(e).choices(g, e).length === 1)(g.s.inbox.find(e => e.id === 'pact'))); answer(g); act('peace'); next(); answer(g, e => (e.id === 'pact' ? 0 : -1)); ok('双方同意后停战', !d.war && d.truce > g.s.turn);
}
{ // Events look at the person who is reading them, not always at the first player
  const g = make(2); g.pass(); g.dip(g, 0, 2).met = 1; g.dip(g, 1, 3).met = 1; g.contact = { '0_2': 3, '1_3': 3 }; ok('边界事件看的是当前玩家的边界', (d => d && d.from === 3)(EVENTS.line.when(g)));
  ok('同桌事件要先相遇', !EVENTS.sharedwell.when(g)); g.dip(g, 0, 1).met = 1; const d = EVENTS.sharedwell.when(g), was = g.s.civs[0].culT; g.s.inbox.unshift({ id: 'sharedwell', ...d }); g.resolve(0); ok('一起修井：双方都得文化，对方收到消息', g.s.civs[0].culT > was && g.me.culT > 0 && g.desk(0).news.some(e => e.n && e.n.x.includes('水井')));
}
{ // A battle between two players
  const g = make(2, { diff: 'relaxed' }); g.dip(g, 0, 1).met = 1; Dip.act(g, 0, 1, 'war'); const cap = Eco.capitalOf(g, 1), side = g.grid.ring(cap.at, 1).slice(1).find(i => Eco.isLand(g.s.tiles[i]) && g.s.tiles[i].e < 2 && !Mil.armyAt(g, i, a => a.k === 'army'));
  const strike = () => { const a = Mil.newUnit(g, 0, 'army', side, Array.from({ length: 4 }, () => ({ t: 'mec', hp: 100, xp: 5 }))); g.s.civs[0].tech.mechanization = 1; cap.hp = 1; Mil.battle(g, a, cap.at); };
  strike(); ok('最后一座城不会被夺走，并自动停战', cap.civ === 1 && !g.dip(g, 0, 1).war); ok('被攻击的玩家会收到战报', g.desk(1).news.some(e => e.t === 'note' && e.n.k === 'war')); Object.values(g.s.armies).filter(a => a.civ === 0 && a.at === side).forEach(a => Mil.removeUnit(g, a));
  const t = g.s.tiles.findIndex((_, i) => !Eco.canSettle(g, i, 1)); Eco.foundCity(g, 1, t); g.dip(g, 0, 1).truce = 0; Dip.act(g, 0, 1, 'war'); strike(); ok('有第二座城时，玩家之间可以占城', cap.civ === 0 && g.s.inbox.some(e => e.id === 'captured')); answer(g); g.pass(); g.readNews(); g.pass(); ok('之后还能继续玩', g.s.turn === 2);
}
{ // One player keeps the exact same world as before when alone
  const a = Game.create({ mode: 'quick', seed: 'solo', name: '甲' }); ok('单人存档没有多余内容', !('seats' in a.s) && !('desks' in a.s)); const b = make(2); ok('故事开局仍是单人', Game.create({ mode: 'quick', seed: 'x', tale: 'winter', others: [{ name: '乙' }] }).humans.length === 1); void b;
}
/** A plain player: answers letters, takes the cheapest study, settles, sends offers and now and then a gift. */
function play(g) {
  const p = g.pl, me = g.me; answer(g, (e, ch) => (e.id === 'pact' ? (g.s.turn + p) % 3 ? 0 : 1 : (g.s.turn + p) % ch.length)); if (!me.res) { const t = TECHS.filter(t => Eco.techOpen(me, t.id)).sort((a, b) => a.cost - b.cost)[0]; if (t) g.research(t.id); } if (me.picks) g.adopt(TRADITIONS.find(t => !me.trad.includes(t.id)).id);
  for (const a of Eco.armiesOf(g, p)) if (a.k === 'explorer') a.auto = 1; else if (a.k === 'army' && !a.path.length) a.fort = 1; if (me.charters && g.anySite()) { let b = -1, bv = -1; g.s.tiles.forEach((t, i) => { if (t.ex >> p & 1 && !Eco.canSettle(g, i, p) && g.settleReach(p).has(i)) { const v = Eco.siteScore(g, i, p); if (v > bv) { bv = v; b = i; } } }); if (b >= 0) g.settle(p, b); }
  if (g.s.turn % 7 === p) for (const o of g.s.civs.keys()) if (o !== p) for (const id of ['trade', 'friend', 'ally']) { const q = Dip.actions(g, p, o).find(a => a.id === id); if (q && q.ok) Dip.act(g, p, o, id); } if (g.s.turn % 11 === 5) for (const f of Eco.patronage(g, p)) if (f.ok) { Eco.fund(g, p, f.id); break; }
}
for (const [n, mode, diff, seed, world] of [[2, 'quick', 'relaxed', 1, 'continent'], [2, 'standard', 'strategic', 2, 'continents'], [3, 'quick', 'balanced', 3, 'islands'], [4, 'quick', 'strategic', 4, 'continent'], [4, 'standard', 'balanced', 5, 'mixed']]) try {
  let g = make(n, { mode, diff, seed, world, rivals: 6 - n }), cards = 0; const heard = Array(n).fill(0), t0 = Date.now();
  while (g.s.turn < MODES[mode].turns + 2) { g.readNews(); for (const e of g.out) { if (e.t === 'note') heard[g.pl]++; if (e.t === 'chronicle') cards++; } g.out.length = 0; play(g); g.out.length = 0; if (g.s.turn % 25 === 0) { const s = g.save(), z = Game.load(s); if (z.save() !== s) throw Error('存档不一致'); play(z); g.pass(); play(g); z.pass(); play(z); g = Game.load(s); play(g); } g.pass();
    for (const c of g.s.civs) if (![c.gold, c.sci, c.cul].every(Number.isFinite) || c.gold < -1) throw Error(c.name + ' 资源异常 ' + c.gold); for (const c of g.humans) if (!Eco.citiesOf(g, c).length) throw Error('玩家失去了所有城市'); if (Object.keys(g.s.desks).length !== n - 1 || g.s.desks[g.pl]) throw Error('座位错乱'); }
  if (cards !== n) throw Error(`应有 ${n} 张结局卡片，实际 ${cards}`); if (heard.some(h => h < 20)) throw Error('有玩家收不到消息 ' + heard);
  console.log(`ok   ${n} 人 ${mode} ${diff} ${world}：得分 ${g.humans.map(i => Eco.score(g, i))}，城市 ${g.humans.map(i => Eco.citiesOf(g, i).length)}，消息 ${heard}，${Date.now() - t0}ms`);
} catch (e) { bad++; console.log('FAIL', n, mode, diff, world, e.stack.split('\n').slice(0, 4).join(' | ')); }
{ // Saving in the middle of a round and playing on gives the same world as never having stopped
  const a = make(2, { seed: 'save' }); for (let i = 0; i < 41; i++) { a.readNews(); play(a); a.pass(); } const b = Game.load(a.save()); for (const g of [a, b]) for (let i = 0; i < 12; i++) { g.readNews(); play(g); g.pass(); } ok('轮到一半时存档、读档，结果完全一样', a.save() === b.save());
}
console.log(bad ? `${bad} FAILED` : 'all hot-seat checks passed'); process.exit(bad ? 1 : 0);
