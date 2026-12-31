// Relationships between peoples. Every opinion is a visible sum of reasons.
import { clamp } from './util.js';
import { citiesOf, civFx, emit, score } from './economy.js';
import { militaryPower } from './military.js';

export const mood = v => (v < -40 ? '敌视' : v < -8 ? '戒备' : v < 18 ? '中立' : v < 45 ? '友善' : '挚友');
export function initDip(n) { const d = {}; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) d[a + '_' + b] = { met: 0, war: 0, since: 0, trade: 0, borders: 0, ally: 0, friend: 0, truce: 0, ws: 0, ask: 0 }; return d; }
export const dip = (g, a, b) => g.s.dip[a < b ? a + '_' + b : b + '_' + a];

export function borderContact(g, a, b) { let n = 0; const T = g.s.tiles; for (let i = 0; i < T.length; i++) if (T[i].o === a) for (let d = 0; d < 6; d++) { const j = g.grid.nb[i * 6 + d]; if (j >= 0 && T[j].o === b) { n++; break; } } return n; }

/** Reasons why `ai` feels as they do about `other`. */
export function reasons(g, ai, other) {
  const S = g.s, A = S.civs[ai], O = S.civs[other], d = dip(g, ai, other), out = [], add = (t, v) => { v = Math.round(v); if (v) out.push({ t, v }); };
  add(`性格：${A.trait || '天生'}`, (A.base || 0) + (O.ai ? 0 : S.diff === 'relaxed' ? 14 : S.diff === 'strategic' ? -6 : 2));
  if (d.friend) add('已宣布友好', 10); if (d.trade) add('贸易协定', 12 + (A.id === 'vellmar' ? 8 : 0)); if (d.borders) add('开放边界', 5); if (d.ally) add('结为同盟', 22); if (d.war) add('正在交战', -60);
  const m = A.mem[other] || {}; add('礼物与善意', m.good || 0); add('旧日恩怨', -(m.bad || 0));
  if (!d.war) { for (let k = 0; k < S.civs.length; k++) if (k !== ai && k !== other && S.civs[k].alive && dip(g, ai, k).war && dip(g, other, k).war) { add(`共同的敌人：${S.civs[k].name}`, 15); break; } }
  const contact = g.contact[ai + '_' + other] || 0; if (contact && !d.ally) add('边界拥挤', -Math.min(15, contact * 0.9) * (A.id === 'highfold' ? 1.7 : A.id === 'korrund' ? 1.2 : 0.8));
  if (A.gov === O.gov && A.gov !== 'council') add('政体相同', 6); add('你的声望', civFx(g, other).rel || 0);
  if (A.id === 'korrund') add('你的军事实力', militaryPower(g, other) > militaryPower(g, ai) ? 12 : -6); if (A.id === 'sunmere') add('你在世界上的地位', score(g, other) > score(g, ai) ? 8 : -4);
  if (A.id === 'ilmara') add('你对学问的热爱', Object.keys(O.tech).length >= Object.keys(A.tech).length ? 8 : 0); return out;
}
export const opinion = (g, ai, other) => { const c = g.s.civs[ai]; if (c.op[other] === undefined) c.op[other] = clamp(reasons(g, ai, other).reduce((s, r) => s + r.v, 0), -100, 100); return c.op[other]; };
export function remember(g, ai, other, good, bad = 0) { const m = (g.s.civs[ai].mem[other] ||= { good: 0, bad: 0 }); m.good = clamp((m.good || 0) + good, 0, 45); m.bad = clamp((m.bad || 0) + bad, 0, 70); g.s.civs[ai].op[other] = clamp(opinion(g, ai, other) + good - bad, -100, 100); }

export function declareWar(g, a, b, silent) {
  const d = dip(g, a, b), S = g.s; if (d.war) return; const broke = d.ally || d.friend; Object.assign(d, { war: 1, since: S.turn, trade: 0, borders: 0, ally: 0, friend: 0, ws: 0, met: 1 });
  remember(g, b, a, 0, 25 + (broke ? 25 : 0)); S.civs.forEach((c, i) => { if (i !== a && i !== b && c.alive && dip(g, i, b).friend) remember(g, i, a, 0, 12); });
  // units caught inside closed borders are shown home by the movement rules
  emit(g, 'war', { a, b }); g.herald('war', `${S.civs[a].name}向${S.civs[b].name}宣战了。`, (citiesOf(g, b)[0] || {}).at);
  if (silent) return; S.civs.forEach((c, i) => { if (i === a || i === b || !c.alive || !dip(g, i, b).ally || dip(g, i, a).war) return; if (c.ai) { if (g.rnd() < 0.75 && !dip(g, i, a).ally) declareWar(g, i, a, true); else remember(g, b, i, 0, 8); } else g.desk(i).inbox.push({ id: 'allyCall', from: b, foe: a }); });
  g.routeDirty = 1;
}
export function peace(g, a, b, truce = 12) { const d = dip(g, a, b); if (!d.war) return; d.war = 0; d.truce = g.s.turn + truce; d.ws = 0; emit(g, 'peace', { a, b }); g.humans.forEach(p => { if (a === p || b === p || (dip(g, p, a).met && dip(g, p, b).met)) g.note(g, p, 'dip', `${g.s.civs[a].name}和${g.s.civs[b].name}讲和了。`); }); }

/** Actions the player can take. `ok` tells the interface how the other side would answer, so proposals are never a gamble. */
export function actions(g, me, ai) {
  const d = dip(g, me, ai), S = g.s, A = S.civs[ai], op = opinion(g, ai, me), P = S.civs[me], t = S.turn, out = []; if (!d.met || !A.alive) return out; if (!A.ai) return pacts(g, me, ai);
  const add = (id, label, desc, ok, why = '') => out.push({ id, label, desc, ok, why });
  const gift = giftSize(g, me); add('gift', `送礼（${gift} 金币）`, '慷慨的表示，他们会记住的。态度 +12。', P.gold >= gift, `需要 ${gift} 金币。`);
  if (d.war) { const ws = d.ws * (me < ai ? 1 : -1), long = t - d.since, will = long > 3 && (ws > 4 || long > 14 || op > -45); add('peace', '求和', '就在现有边界上停战。', will, long <= 3 ? '双方都在气头上，过几回合再试。' : '他们觉得自己快赢了。坚守住，或者赔款求和。'); const pay = 60 + S.turn * 3; if (!will) add('repay', `赔款求和（${pay} 金币）`, '花钱换来体面的和平。', P.gold >= pay, `需要 ${pay} 金币。`); return out; }
  if (!d.friend) add('friend', '宣布友好', '公开承诺善意。关系 +10。', op >= 8, '他们想先多了解你一些。');
  if (!d.trade) add('trade', '贸易协定', '开通贸易路线，双方都赚钱。', op >= (A.id === 'vellmar' ? -10 : A.id === 'highfold' ? 12 : 0), '他们还不够信任你。');
  if (!d.borders) add('borders', '开放边界', '双方军队可以穿过彼此的领土。', op >= 12, '他们希望关系先更好一些。');
  if (!d.ally) add('ally', '结为同盟', '一方被攻击，另一方来帮忙。', d.friend && op >= 36, d.friend ? '他们需要对你更有好感。' : '先宣布友好。');
  if (d.ally || (d.friend && op >= 30)) { const ready = t - (d.ask || -99) >= 10; add('assist', '请求援助', '请他们送来金币和知识，或者帮忙打仗。', ready, '你不久前刚请求过，过些时候再说。'); }
  const sw = swapTiles(g, me, ai); if (sw.mine.length + sw.theirs.length) add('exchange', '划定边界', `交换边界土地，各归更近的城市：你得到 ${sw.theirs.length} 格，让出 ${sw.mine.length} 格。`, op >= 15, '他们希望关系先更好一些。');
  add('war', '宣战', d.friend || d.ally ? '背弃承诺，别人都会记住。' : d.truce > t ? '撕毁停战协定。' : '你的军队可以进入他们的领土。', d.truce <= t && !S.sandbox.peaceful, S.sandbox.peaceful ? '这是一个和平的世界。' : `停战期还有 ${d.truce - t} 回合。`); return out;
}
/** Between two people at the same table nothing is calculated: offers go out as letters, and the other person decides. */
function pacts(g, me, to) {
  const d = dip(g, me, to), S = g.s, P = S.civs[me], t = S.turn, out = [], sent = w => g.desk(to).inbox.some(e => e.id === 'pact' && e.from === me && e.what === w), add = (id, label, desc, ok = true, why = '') => out.push({ id, label, desc, ok, why });
  const ask = (id, label, desc, ok = true, why = '') => add(id, label, desc, ok && !sent(id), sent(id) ? '信已送出，等对方在自己的回合答复。' : why);
  const n = giftSize(g, me); add('gift', `送礼（${n} 金币）`, '金币马上归对方。', P.gold >= n, `需要 ${n} 金币。`);
  if (d.war) { ask('peace', '提议停战', '对方同意后，就在现有边界上停战。'); return out; }
  if (!d.friend) ask('friend', '提议宣布友好', '对方同意后生效，计入外交胜利。'); if (!d.trade) ask('trade', '提议贸易协定', '对方同意后开通贸易路线，双方都赚钱。'); if (!d.borders) ask('borders', '提议开放边界', '对方同意后，双方军队可以互相通行。');
  if (!d.ally) ask('ally', '提议结盟', '一方被攻击时，另一方会收到求援。', !!d.friend, '先宣布友好。');
  add('war', '宣战', d.friend || d.ally ? '背弃承诺，其他文明都会记住。' : '你的军队可以进入他们的领土。', d.truce <= t && !S.sandbox.peaceful, S.sandbox.peaceful ? '这是一个和平的世界。' : `停战期还有 ${d.truce - t} 回合。`); return out;
}
/** The other person's answer to such a letter. */
export function answerPact(g, me, from, what, yes) {
  const d = dip(g, me, from), S = g.s, name = S.civs[me].name, label = { peace: '停战', friend: '宣布友好', trade: '贸易协定', borders: '开放边界', ally: '结盟' }[what]; if (!pactStands(g, me, from, what)) return false;
  if (yes) { if (what === 'peace') peace(g, me, from); else { d[what] = 1; if (what === 'ally') d.borders = 1; if (what === 'trade') S.civs[me].roadsDirty = S.civs[from].roadsDirty = 1; } g.routeDirty = 1; g.stamp++; emit(g, 'dip', { a: from, b: me, id: what }); }
  g.note(g, from, 'dip', yes ? `${name}同意了你的提议：${label}。` : `${name}婉拒了你的提议：${label}。`); return true;
}
/** Whether an offer still makes sense by the time it is read. */
export const pactStands = (g, me, from, what) => { const d = dip(g, me, from); return what === 'peace' ? !!d.war : !d.war && !d[what] && (what !== 'ally' || !!d.friend); };
export const giftSize = (g, me) => Math.round(30 + g.s.turn * 1.2);
export function swapTiles(g, a, b) {
  const mine = [], theirs = [], T = g.s.tiles, near = (i, ci) => Math.min(99, ...citiesOf(g, ci).map(c => g.grid.dist(c.at, i)));
  for (let i = 0; i < T.length; i++) { const t = T[i]; if (t.o !== a && t.o !== b || t.w || t.u >= 0) continue; const ct = g.s.cities[t.c]; if (!ct || g.grid.dist(ct.at, i) < 2) continue; const na = near(i, a), nb = near(i, b); if (t.o === a && nb < na && nb <= 3) mine.push(i); if (t.o === b && na < nb && na <= 3) theirs.push(i); } return { mine: mine.slice(0, 4), theirs: theirs.slice(0, 4) };
}
export function act(g, me, ai, id) {
  const S = g.s, d = dip(g, me, ai), A = S.civs[ai], P = S.civs[me], o = actions(g, me, ai).find(x => x.id === id); if (!o) return { ok: false, say: '' }; if (!o.ok) return { ok: false, say: o.why };
  g.stamp++; emit(g, 'dip', { a: me, b: ai, id });
  if (!A.ai) {
    if (id === 'gift') { const n = giftSize(g, me); P.gold -= n; A.gold += n; g.note(g, ai, 'dip', `${P.name}送来 ${n} 金币作为礼物。`); return { ok: true, say: '礼物送到了，对方会在自己的回合看到。' }; }
    if (id === 'war') { declareWar(g, me, ai); g.desk(ai).inbox.push({ id: 'warned', from: me }); return { ok: true, say: '战书已经送出。' }; }
    g.desk(ai).inbox.push({ id: 'pact', from: me, what: id }); return { ok: true, say: '信使出发了。对方会在自己的回合答复。' };
  }
  switch (id) {
    case 'gift': { const n = giftSize(g, me); P.gold -= n; A.gold += n; remember(g, ai, me, 12); return { ok: true, say: '你的慷慨会写进我们的歌里。' }; }
    case 'friend': d.friend = 1; remember(g, ai, me, 4); return { ok: true, say: '那就昭告天下：我们是朋友。' };
    case 'trade': d.trade = 1; g.routeDirty = 1; S.civs[me].roadsDirty = 1; return { ok: true, say: '我们的商队明早就出发。' };
    case 'borders': d.borders = 1; return { ok: true, say: '我们的路就是你的路。' };
    case 'ally': d.ally = 1; d.borders = 1; return { ok: true, say: '你的战斗就是我们的战斗。' };
    case 'peace': peace(g, me, ai); return { ok: true, say: '够了，让田野重新长起来吧。' };
    case 'repay': { const n = 60 + S.turn * 3; P.gold -= n; A.gold += n; peace(g, me, ai); return { ok: true, say: '我们接受，请平安离去。' }; }
    case 'exchange': { const s = swapTiles(g, me, ai), give = (i, ci) => { const c = citiesOf(g, ci).sort((x, y) => g.grid.dist(x.at, i) - g.grid.dist(y.at, i))[0], t = S.tiles[i], old = S.cities[t.c]; if (old) old.nt--; t.c = c.id; t.o = ci; c.nt++; }; s.mine.forEach(i => give(i, ai)); s.theirs.forEach(i => give(i, me)); g.mapVer++; remember(g, ai, me, 5); return { ok: true, say: '篱笆扎得好，邻居处得好。' }; }
    case 'assist': {
      d.ask = S.turn; const foe = S.civs.findIndex((c, i) => i !== me && i !== ai && c.alive && dip(g, me, i).war && !dip(g, ai, i).war && !dip(g, ai, i).ally);
      if (foe >= 0 && d.ally) { declareWar(g, ai, foe, true); return { ok: true, say: `我们向${S.civs[foe].name}进军。` }; }
      const n = Math.round(40 + S.turn * 1.5), s = Math.round(20 + S.turn); P.gold += n; P.sci += s; return { ok: true, say: `这是 ${n} 金币，还有我们学者的所知。` };
    }
    case 'war': declareWar(g, me, ai); return { ok: true, say: '那就这样吧，你会后悔的。' };
  } return { ok: false, say: '' };
}

export function dipTurn(g) {
  const S = g.s, n = S.civs.length, T = S.tiles; S.contact = g.contact = {};
  for (let i = 0; i < T.length; i++) if (T[i].o >= 0) { const seen = new Set(); for (let d = 0; d < 6; d++) { const j = g.grid.nb[i * 6 + d]; if (j >= 0 && T[j].o >= 0 && T[j].o !== T[i].o) seen.add(T[j].o); } for (const o of seen) { const k = T[i].o + '_' + o; g.contact[k] = (g.contact[k] || 0) + 1; } }
  for (let a = 0; a < n; a++) { const A = S.civs[a]; if (!A.alive || !A.ai) continue; for (let b = 0; b < n; b++) { if (a === b || !S.civs[b].alive || !dip(g, a, b).met) continue; const m = A.mem[b]; if (m) { m.good *= 0.985; m.bad *= 0.97; } const goal = clamp(reasons(g, a, b).reduce((s, r) => s + r.v, 0), -100, 100), cur = opinion(g, a, b); A.op[b] = cur + clamp(goal - cur, -3, 3); } }
  // Treaties lapse when goodwill is gone
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const d = dip(g, a, b), oa = S.civs[a].ai ? opinion(g, a, b) : 99, ob = S.civs[b].ai ? opinion(g, b, a) : 99, low = Math.min(oa, ob); if (d.met && low < -22 && (d.trade || d.friend || d.ally || d.borders)) { d.trade = d.friend = d.ally = d.borders = 0; g.routeDirty = 1; for (const [p, q] of [[a, b], [b, a]]) g.note(g, p, 'dip', `${S.civs[q].name}终止了与你的各项协定。`); } }
}
export const warPossible = (g, a, b) => { const S = g.s; if (S.sandbox.peaceful) return false; const d = dip(g, a, b); return d.met && !d.war && !d.ally && d.truce <= S.turn && S.turn > (S.mode === 'quick' ? 18 : 28); };
