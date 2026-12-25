// What a civilization is remembered for: an aim for every age, notable people, and tales that open a game with a story.
// None of it can be failed. An aim waits as long as it has to, and nothing is ever taken away.
import { citiesOf, capitalOf, isLand, pace, eraOf, emit, dirty, totalPop, techCount, completeProject, currentProject, projectCost, yearPhase, coastal } from './economy.js';
import { dip, remember, act } from './diplomacy.js';
import { newUnit } from './military.js';
import { isFriend, free } from './villages.js';
import { ERAS, WONDERS } from './data.js';
import { P, amt, giveSci, giveCul, giveGold, lasting, known } from './gifts.js';

/* ---------------- Aims ---------------- */
const mine = g => citiesOf(g, g.s.player), have = (g, ...b) => mine(g).filter(c => b.some(k => c.b[k])).length, friends = g => g.s.civs.filter((o, i) => i && o.alive && (d => d.met && !d.war && (d.friend || d.ally))(dip(g, 0, i))).length;
const pals = g => g.s.villages.filter(v => (free(v) ? isFriend(v, 0) : v.join === 0)).length, seen = g => Object.values(g.s.sights).filter(s => s[0] !== undefined).length, atWar = g => g.s.civs.some((o, i) => i && o.alive && dip(g, 0, i).met && dip(g, 0, i).war);
const room = g => g.anySite() || Object.values(g.s.armies).some(a => a.civ === 0 && a.k === 'settlers'), cities = g => (room(g) ? 99 : mine(g).length);
/** v: how far along you are. up: the goal when it is chosen, given where you stand and the age. ok: whether it makes sense now. most: the best the world still allows, so that a goal can never be out of reach. */
export const AIMS = {
  green: { name: 'A land in good heart', icon: 'food', x: n => `Improve ${n} tiles: fields, pastures, mines and orchards`, v: g => g.s.tiles.filter(t => t.o === 0 && t.imp).length, up: (v, e) => v + [6, 9, 11, 12][e], fx: { food: 6 }, gain: 'food +6% everywhere' },
  learned: { name: 'A school in every town', icon: 'sci', x: n => `Libraries or universities in ${n} cities`, v: g => have(g, 'library', 'university'), up: (v, e, g) => Math.max(v + 1, Math.min(v + 3, mine(g).length)), most: cities, ok: (g, v) => !!P(g).tech.writing && mine(g).length > v, fx: { sci: 6 }, gain: 'science +6% everywhere' },
  feast: { name: 'Somewhere to sing', icon: 'cul', x: n => `Temples, theatres or museums in ${n} cities`, v: g => have(g, 'temple', 'theatre', 'museum'), up: (v, e, g) => Math.max(v + 1, Math.min(v + 3, mine(g).length)), most: cities, ok: (g, v) => !!P(g).tech.mysticism && mine(g).length > v, fx: { cul: 6 }, gain: 'culture +6% everywhere' },
  purse: { name: 'Something put by', icon: 'gold', x: n => `Have ${n} gold in the treasury at one time`, v: g => Math.floor(P(g).gold), up: (v, e, g) => Math.round((v * 0.7 + [160, 340, 700, 1200][e]) * Math.sqrt(pace(g)) / 20) * 20, fx: { gold: 6 }, gain: 'gold +6% everywhere' },
  town: { name: 'A city worth the journey', icon: 'pop', x: n => `Let one city reach ${n} citizens`, v: g => Math.max(0, ...mine(g).map(c => c.pop)), up: v => v + 4, fx: { growth: 10 }, gain: 'cities grow 10% faster' },
  many: { name: 'Smoke on the horizon', icon: 'flag', x: n => `Hold ${n} cities`, v: g => mine(g).length, up: v => v + 2, most: cities, ok: g => g.anySite(), fx: { settle: 15 }, gain: 'new cities cost 15% less' },
  villages: { name: 'Good neighbours', icon: 'heart', x: n => `Be friends with ${n} free villages`, v: pals, up: v => v + 2, most: g => g.s.villages.filter(q => free(q) || q.join === 0).length, ok: (g, v) => g.s.villages.filter(q => free(q) || q.join === 0).length >= v + 2, fx: { rel: 10 }, gain: 'every people thinks better of you (+10)' },
  allies: { name: 'A long table', icon: 'dip', x: n => `Friendships with ${n === 1 ? 'another people' : n + ' peoples'}`, v: friends, up: v => v + 1, most: g => g.s.civs.filter((o, i) => i && o.alive).length, ok: (g, v) => known(g).length > v && !atWar(g), fx: { tradeG: 1 }, gain: 'every trade route +1 gold' },
  wonder: { name: 'Something to be seen from the hills', icon: 'wonder', x: n => (n === 1 ? 'Complete a wonder' : `Complete ${n} wonders`), v: g => P(g).wonders.length, up: v => v + 1, most: g => P(g).wonders.length + WONDERS.length - Object.keys(g.s.wonders).length, ok: (g, v) => mine(g).length * 2 > v, fx: { wonder: 10 }, gain: 'wonders cost 10% less' },
  sights: { name: 'The edges of the map', icon: 'eye', x: n => `Find ${n} natural wonders`, v: seen, up: v => v + 2, most: g => g.s.tiles.filter(t => t.lm).length, ok: (g, v) => g.s.tiles.filter(t => t.lm).length >= v + 2 && Object.values(g.s.armies).some(a => a.civ === 0 && a.k === 'explorer'), fx: { cC: 1 }, gain: 'every city +1 culture' },
  peace: { name: 'Quiet years', icon: 'leaf', x: n => `${n} turns with no war`, v: (g, a) => a.n || 0, up: (v, e, g) => Math.round(16 * Math.sqrt(pace(g))), ok: g => !atWar(g) && known(g).length > 0, step: (g, a) => { if (!atWar(g)) a.n = (a.n || 0) + 1; }, fx: { cul: 3, food: 3 }, gain: 'food and culture +3% everywhere' },
  makers: { name: 'The sound of hammers', icon: 'prod', x: n => `Have ${n} buildings in all your cities together`, v: g => mine(g).reduce((s, c) => s + Object.keys(c.b).length, 0), up: (v, e) => v + [5, 9, 12, 14][e], fx: { build: 6 }, gain: 'buildings cost 6% less' },
  // These belong to the tales
  harbour: { name: 'A light in every harbour', icon: 'ship', x: n => `Harbours in ${n} cities`, v: g => have(g, 'port'), up: v => v + 2, most: g => (room(g) ? 99 : mine(g).filter(c => coastal(g, c.at)).length), ok: () => false, fx: { routes: 1 }, gain: 'one more trade route' },
  folk: { name: 'Keep everyone warm', icon: 'pop', x: n => `${n} citizens in all your cities together`, v: g => totalPop(g, 0), up: v => v + 6, ok: () => false, fx: { growth: 10 }, gain: 'cities grow 10% faster' },
  study: { name: 'Why the sun went away', icon: 'tech', x: n => `Know ${n} technologies`, v: g => techCount(P(g)), up: v => v + 4, ok: () => false, fx: { sci: 6 }, gain: 'science +6% everywhere' },
  carts: { name: 'Carts again', icon: 'gold', x: n => `Keep ${n} trade routes`, v: g => g.s.routes.filter(r => r.civ === 0).length, up: v => v + 2, ok: () => false, fx: { tradeG: 1 }, gain: 'every trade route +1 gold' },
};
/** Where the present aim stands. */
export function aimNow(g) { const a = P(g).aim; if (!a) return null; const A = AIMS[a.id], v = A.v(g, a); return { a, A, name: a.name || A.name, v, goal: a.goal, x: A.x(a.goal), p: Math.min(1, v / a.goal) }; }
const setAim = (g, id, goal, o = {}) => { const c = P(g), A = AIMS[id], v = A.v(g, {}); c.aim = { id, goal: goal || A.up(v, eraOf(c), g), from: g.s.turn, ...o }; g.stamp++; };
/** A gift to the whole people that stays for good. Counted in civFx. */
const gain = (g, fx, x, of) => { const c = P(g); (c.gains ||= []).push({ fx, x, of }); dirty(g, 0); g.stamp++; };
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);

function offer(g) {
  const c = P(g), era = eraOf(c), done = c.aims || [], L = Object.keys(AIMS).filter(id => { const A = AIMS[id], v = A.v(g, {}); return !(c.aim && c.aim.id === id) && done.filter(x => x === id).length < 2 && done[done.length - 1] !== id && (!A.ok || A.ok(g, v)); }), out = [];
  while (L.length && out.length < (c.aim ? 2 : 3)) out.push(L.splice(Math.floor(g.rnd() * L.length), 1)[0]); if (out.length) g.s.lastEvent = g.s.turn, g.s.inbox.push({ id: 'aim', l: out.map(id => [id, AIMS[id].up(AIMS[id].v(g, {}), era, g)]), era });
}
/** Once a turn: is the aim fulfilled, is it time to choose another, has somebody made a name for themselves? */
export function storyTurn(g) {
  const S = g.s, c = P(g); if (!citiesOf(g, 0).length) return; const n = aimNow(g);
  if (n) { if (n.A.step) n.A.step(g, n.a); if (c.steward && n.a.id === 'allies' && S.turn % 4 === 0) for (const i of known(g, i => !dip(g, 0, i).friend)) if (!act(g, 0, i, 'friend').ok && c.gold > 150) act(g, 0, i, 'gift'); if (n.A.most) n.a.goal = Math.min(n.a.goal, Math.max(1, n.A.most(g))); if (n.A.v(g, n.a) >= n.a.goal) fulfil(g, n); }
  if (S.tale && !S.tale.over) { if (!S.tale.said) { S.tale.said = 1; S.inbox.push({ id: 'chapter', n: S.tale.n, goal: chapterGoal(g) }); S.lastEvent = S.turn; } }
  else if (S.mode !== 'sandbox' && !S.inbox.length && S.turn >= (c.aimT ?? 3)) { c.aimT = 1e9; offer(g); }
  fameTurn(g);
}
/** A new age is a good moment to ask again, whether or not the old aim is finished. */
export function newAge(g) { const c = P(g); if (!g.s.tale || g.s.tale.over) c.aimT = Math.min(c.aimT ?? 1e9, g.s.turn + 1); }
function fulfil(g, { a, A, name }) {
  const S = g.s, c = P(g), n = amt(g, 26), T = S.tale && !S.tale.over && taleOf(g); (c.aims ||= []).push(a.id); c.aim = null; c.cul += n; c.culT += n; gain(g, A.fx, upper(A.gain), name); g.note(g, 0, 'aim', `${name}. ${upper(A.gain)}, for good.`, capitalOf(g, 0).at); emit(g, 'aim', { name, gain: A.gain });
  if (T) { S.tale.n++; if (T.ch[S.tale.n - 1].f) T.ch[S.tale.n - 1].f(g); S.tale.said = 0; } else c.aimT = S.turn + Math.round(9 * Math.sqrt(pace(g)));
}

/* ---------------- Notable people ---------------- */
const NAMES = ['Tova Lind', 'Imre Vale', 'Osk Marrow', 'Philippa Reed', 'Anselm Crow', 'Juno Aldertree', 'Bertil Hay', 'Sunniva Marsh', 'Cato Wick', 'Linnet Shaw', 'Orla Fenn', 'Matthis Bell', 'Ysolde Kerr', 'Pim Hollander', 'Rosalind Tarn', 'Edda Quill', 'Joss Underhill', 'Marit Skye', 'Lucan Frost', 'Hesper Dunn', 'Wilf Orchard', 'Nadia Stone', 'Teodor Finch', 'Amity Rook', 'Isolde March', 'Garrick Plum', 'Una Thistle', 'Casper Lowe', 'Beatrix Oar', 'Halvard Moss'];
const finish = g => { const l = mine(g).map(c => [c, currentProject(c)]).filter(([, p]) => p && p.k !== 'fair').map(([c, p]) => [c, p, projectCost(g, c, p) - c.ps]).sort((a, b) => b[2] - a[2])[0]; return l; };
export const FOLK = {
  sci: [
    { what: 'astronomer', y: [0, 0, 0, 4, 1], art: 'stars', x: 'has drawn the whole sky on the inside of a barn, and got it right.', gl: 'Publish the star tables', gd: g => `+${amt(g, 110)} science at once`, gf: g => { giveSci(g, amt(g, 110)); return 'Sailors, farmers and lovers all buy a copy.'; } },
    { what: 'physician', y: [2, 0, 0, 3, 0], art: 'scholar', x: 'washes both hands before every visit, and nobody in three villages has died of a fever since.', gl: 'Teach every midwife', gd: () => 'Every city gains a citizen', gf: g => { for (const c of mine(g)) c.pop++; g.stamp++; return 'The secret, it turns out, was soap.'; } }],
  cul: [
    { what: 'poet', y: [0, 0, 0, 0, 5], art: 'festival', x: 'can make a room full of ferrymen cry, and then laugh, and then buy another round.', gl: 'Ask for one great poem', gd: g => `+${amt(g, 78)} culture at once`, gf: g => { giveCul(g, amt(g, 78)); return 'Children will have to learn it by heart, and will thank nobody for it.'; } },
    { what: 'painter', y: [0, 0, 2, 0, 4], art: 'blossom', x: 'has painted the same hill ninety times. People have begun to travel to see the hill.', gl: 'Send the paintings abroad', gd: g => `+${amt(g, 40)} culture and all relations +8`, gf: g => { giveCul(g, amt(g, 40)); known(g).forEach(i => remember(g, i, 0, 8)); return 'Two courts now quarrel over who has the better hill.'; } }],
  com: [
    { what: 'merchant', y: [0, 0, 6, 0, 0], art: 'merchant', x: 'left home with one good button, and has come back with a fleet.', gl: 'Fund a great venture', gd: g => `+${amt(g, 120)} gold at once`, gf: g => { giveGold(g, amt(g, 120)); return 'Everybody who put in a penny gets back four.'; } },
    { what: 'navigator', y: [0, 0, 4, 2, 0], art: 'ship', x: 'can tell you where a wave has come from by tasting it.', gl: 'Commission a voyage', gd: () => 'A wide stretch of the map is drawn in', gf: g => { const T = g.s.tiles, un = []; for (let i = 0; i < T.length; i++) if (isLand(T[i]) && !(T[i].ex & 1)) un.push(i); if (!un.length) { giveGold(g, amt(g, 90)); return 'There was nothing left to find, so the hold was filled with oranges.'; } for (let k = 0; k < 6; k++) g.reveal(g, 0, un[Math.floor(g.rnd() * un.length)], 3); return 'Fourteen months, one new song, and a very good map.'; } }],
  agri: [
    { what: 'botanist', y: [5, 0, 0, 1, 0], art: 'gifttree', x: 'has crossed two dull apples and produced one extraordinary one.', gl: 'Give the seedlings away', gd: () => 'Every city grows by one citizen', gf: g => { for (const c of mine(g)) c.pop++; g.stamp++; return 'Within three years there is a tree by every door.'; } },
    { what: 'gardener', y: [3, 0, 0, 0, 3], art: 'valley', x: 'was asked to tidy the square, and has made strangers miss their boats.', gl: 'Plant every square in the land', gd: g => `+${amt(g, 60)} culture at once`, gf: g => { giveCul(g, amt(g, 60)); return 'The bees arrive before the visitors do.'; } }],
  ind: [
    { what: 'engineer', y: [0, 5, 0, 1, 0], art: 'builders', x: 'looked at the old crane for an hour, moved one rope, and halved the work.', gl: 'Lead the largest work in hand', gd: g => { const l = finish(g); return l ? `The project in ${l[0].name} is finished at once` : `+${amt(g, 80)} gold`; }, gf: g => { const l = finish(g); if (!l) { giveGold(g, amt(g, 80)); return 'A great many small things are mended instead.'; } const [c, p] = l; c.ps = 0; c.q.shift(); completeProject(g, c, p); return 'It is done by Friday. Nobody had said which Friday, but still.'; } },
    { what: 'master builder', y: [0, 4, 0, 0, 2], art: 'builders', x: 'refuses to draw anything. The model is made of cheese, and it stands up perfectly.', gl: 'Lend a hand in every city', gd: () => 'Every city moves its work well forward', gf: g => { for (const c of mine(g)) { const p = currentProject(c); if (p && p.k !== 'fair') c.ps += projectCost(g, c, p) * 0.4; } g.stamp++; return 'The cheese is eaten at the opening.'; } }],
  mil: [
    { what: 'captain', y: [0, 3, 0, 0, 2], art: 'camp', x: 'ended the last quarrel by inviting both sides to breakfast, and staying until lunch.', gl: 'Raise a company of friends', gd: () => 'An experienced army joins you in the capital', gf: g => { const c = capitalOf(g, 0), a = newUnit(g, 0, 'army', c.at, [{ t: 'inf', hp: 100, xp: 3 }, { t: 'arc', hp: 100, xp: 2 }]); a.fort = 1; return 'They march well, and cook better.'; } }],
};
const fameNeed = (g, n) => (16 + n * 3.5) * Math.sqrt(pace(g)) + (g.s.mode === 'quick' ? 1 : 0);
const leaning = (g, ci) => { const w = {}; for (const c of citiesOf(g, ci)) { const f = c.focus === 'balanced' ? ['sci', 'cul', 'com', 'agri', 'ind'][(c.id + g.s.turn) % 5] : c.focus; w[f] = (w[f] || 0) + c.pop + 2; } let r = g.rnd() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) if ((r -= w[k]) <= 0) return k; return 'cul'; };
/** Fame gathers slowly, faster where there are wonders and traditions, and then someone steps out of the crowd. */
function fameTurn(g) {
  const S = g.s; S.civs.forEach((c, ci) => {
    if (!c.alive || !citiesOf(g, ci).length) return; c.fame = (c.fame || 0) + 0.8 + c.wonders.length * 0.12 + c.trad.length * 0.05; const n = S.folk.filter(f => f.civ === ci).length + (c.lent || 0); if (c.fame < fameNeed(g, n)) return; if (ci === 0 && S.inbox.length) return; c.fame = 0;
    const kind = leaning(g, ci), v = Math.floor(g.rnd() * FOLK[kind].length), name = NAMES.filter(x => !S.names.includes(x)); const who = name.length ? name[Math.floor(g.rnd() * name.length)] : NAMES[Math.floor(g.rnd() * NAMES.length)] + ' the Younger'; S.names.push(who); const best = homeFor(g, ci, kind);
    if (ci === 0) S.lastEvent = S.turn, S.inbox.push({ id: 'person', k: kind, v, who, city: best.id }); else settle(g, ci, best, kind, v, who);
  });
}
function homeFor(g, ci, kind) { const l = citiesOf(g, ci), n = c => livingIn(g, c).length; return l.slice().sort((a, b) => (b.focus === kind) * 4 + b.pop * 0.3 - n(b) * 3 - ((a.focus === kind) * 4 + a.pop * 0.3 - n(a) * 3) || a.id - b.id)[0]; }
/** Notable people who live in this city. */
export const livingIn = (g, c) => g.s.folk.filter(f => f.city === c.id);
function settle(g, ci, city, kind, v, who) { city.ex = (city.ex || [0, 0, 0, 0, 0]).map((q, k) => q + FOLK[kind][v].y[k]); g.s.folk.push({ who, k: kind, v, city: city.id, civ: ci, turn: g.s.turn }); g.mapVer++; g.stamp++; emit(g, 'settled', { city: city.id, who }); }
const WORD = ['food', 'production', 'gold', 'science', 'culture'], words = y => y.map((n, k) => (n ? `+${n} ${WORD[k]}` : '')).filter(Boolean).join(' and ');

/* ---------------- Tales ---------------- */
export const TALES = [
  { id: 'islands', name: 'Seven Islands', art: 'ship', desc: 'Four boats, a quiet beach and an empty sea. Learn it one harbour at a time.', length: 'An hour or so', cfg: { world: 'islands', mode: 'standard', rivals: 3, region: 'coast', adv: 'sailors', diff: 'relaxed' },
    open: 'Your grandparents came here in four boats. From the beach you can count seven islands, and there is no smoke on any of them.',
    ch: [{ aim: 'many', goal: 4, name: 'Smoke on the next island', x: 'Somebody has already begun to mend the boats.' }, { aim: 'harbour', goal: 4, more: 2, x: 'Four towns now, and four kinds of accent. What they need is a way to visit one another on a bad night.' }, { aim: 'sights', goal: 6, name: 'What the whales know', x: 'The lamps burn until morning. Beyond them the whales go by, on their way to somewhere nobody has drawn.' }],
    end: 'The chart is finished. It hangs in the harbour office, and there are nine islands on it. Your grandparents never could count.' },
  { id: 'winter', name: 'The Last Winter', art: 'winter', desc: 'It has been snowing for thirty years. Keep everyone warm, and find out why.', length: 'Half an hour', cfg: { world: 'mixed', mode: 'quick', rivals: 2, region: 'forest', adv: 'scholars', diff: 'relaxed', winter: 1 },
    open: 'The old people say there used to be a green time of year. Nobody under thirty believes them.',
    ch: [{ aim: 'folk', goal: 16, x: 'First things first. More fires, more roofs, more soup.' }, { aim: 'study', goal: 13, more: 3, x: 'Warm people start to ask questions. The one they ask most is the one the old people never could answer.', f: g => { g.s.winter = 0; g.s.shift = (((0.04 - yearPhase(g)) % 4) + 4) % 4; g.mapVer++; emit(g, 'thaw', {}); } }, { aim: 'green', goal: 26, more: 9, name: 'Everything at once', x: 'It was the mountain, breathing smoke across the sun, and now it has stopped. This morning there was a crocus on the council steps. There is a great deal to plant.' }],
    end: 'There is a holiday now, on the day of the crocus. The old people are quite unbearable about it.' },
  { id: 'valley', name: 'The High Valley', art: 'valley', desc: 'Mountains on every side, and neighbours beyond them. Decide when to open the gate.', length: 'Half an hour', cfg: { world: 'mountains', mode: 'quick', rivals: 3, region: 'mountain', adv: 'fertile', diff: 'relaxed' },
    open: 'There are three ways out of the valley, and two of them are only open in August. It has always seemed enough.',
    ch: [{ aim: 'makers', goal: 18, name: 'Everything we need', x: 'The council agrees that whatever is worth having can be made at home.' }, { aim: 'wonder', goal: 1, name: 'Something to be seen from the pass', x: 'It turns out you can make nearly everything at home. What you cannot make is somebody to show it to.' }, { aim: 'allies', goal: 2, name: 'Open the gate', x: 'People have begun to climb the pass just to look. They stand there with their hats in their hands. It would be rude to leave them outside.' }],
    end: 'The gate has been taken off its hinges and made into a long table. It is still not long enough in August.' },
  { id: 'road', name: 'The Old Road', art: 'merchant', desc: 'Eight free villages once shared a road. Its stones are still there, if you ask.', length: 'An hour or so', cfg: { world: 'rivers', mode: 'standard', rivals: 2, region: 'river', adv: 'wayfarers', diff: 'relaxed', villages: 'many' },
    open: 'There was a road here once. You can still find its stones in barns and garden walls, all the way to the sea.',
    ch: [{ aim: 'villages', goal: 3, more: 2, name: 'Ask the neighbours', x: 'Every village has a piece of it, and an opinion about whose fault it was.' }, { aim: 'carts', goal: 4, more: 1, x: 'Three villages have given back their stones. Now there ought to be something to carry along it.' }, { aim: 'villages', goal: 6, more: 2, name: 'The road remembers', x: 'The first carts went through before breakfast. Further along, people have started coming out to stand at their gates.' }],
    end: 'You can walk from one end to the other now and be fed the whole way. Nobody can remember whose fault it was.' },
  { id: 'republic', name: 'The Young Republic', art: 'builders', desc: 'Begin among chimneys and railways, with everything to decide and a debt to pay.', length: 'An hour or so', cfg: { world: 'continents', mode: 'standard', rivals: 4, region: 'river', adv: 'treasury', diff: 'balanced', era: 2 },
    open: 'The crown went over the garden wall on a Tuesday, and nobody has gone to look for it. There is a parliament now. It meets in the old stables.',
    ch: [{ aim: 'learned', goal: 4, more: 2, x: 'The first law, passed by a show of hands: everybody is to be taught to read the second law.' }, { aim: 'purse', goal: 1500, name: 'Pay what is owed', x: 'With reading came arithmetic, and with arithmetic came the discovery of how much the old kings had borrowed.' }, { aim: 'allies', goal: 3, name: 'A seat at the table', x: 'The last note was burned in the stable yard, to general singing. Abroad, they have stopped calling you “the experiment”.' }],
    end: 'The crown was found last spring by a dog. It is in the museum, between the first train and a very good cheese.' },
  { id: 'quiet', name: 'The Quiet Land', art: 'wood', desc: 'No rivals and no armies. Only villages, weather and a good deal of time.', length: 'As long as you like', cfg: { world: 'mixed', mode: 'sandbox', rivals: 0, region: 'river', adv: 'fertile', diff: 'relaxed', villages: 'many', sandbox: {} },
    open: 'Nobody else is coming. You walked up to the last hill to make sure of it, and sat down, and stayed for the evening.',
    ch: [{ aim: 'green', goal: 24, name: 'A place for everything', x: 'There is a stream, a slope that gets the sun, and a tree that wants a bench under it.' }, { aim: 'villages', goal: 4, more: 2, name: 'Somebody at the door', x: 'You were wrong, as it happens. There is a light across the valley. It has been there every night, and they were wondering about yours.' }, { aim: 'wonder', goal: 3, more: 2, name: 'For no reason at all', x: 'With good neighbours, the evenings are long. Somebody suggests building something. Nobody can think what it would be for, and that settles it.' }],
    end: 'It is still quiet here. But now it is the sort of quiet that comes after music.' },
];
/** A part of a tale always asks for something new, however far ahead the player already is. */
const chapterGoal = g => { const c = taleOf(g).ch[g.s.tale.n]; if (!c) return 0; const A = AIMS[c.aim], n = Math.max(c.goal, A.v(g, {}) + (c.more || 1)); return A.most ? Math.min(n, Math.max(1, A.most(g))) : n; };
export const taleOf = g => (g.s.tale ? TALES.find(t => t.id === g.s.tale.id) : null);

/* ---------------- Cards ---------------- */
const now = (g, id) => { const v = AIMS[id].v(g, {}); return v ? ` (${v} now)` : ''; }, person = e => FOLK[e.k][e.v];
export const STORY = {
  aim: { art: 'explorer', title: (g, e) => ['What shall we be known for?', 'A new age, a new question', 'The machines are running. What for?', 'What is left to wish for?'][e.era] || 'What shall we be known for?', text: (g, e) => (e.era ? `The ${ERAS[e.era]} has begun, and people have started asking what comes next. ` : 'People have started to ask where all this is going. ') + 'There is no hurry, and no wrong answer.',
    choices: (g, e) => [...(P(g).aim ? [(n => ({ l: `Stay with “${n.name}”`, d: `${n.x}. Now at ${Math.min(n.v, n.goal)} of ${n.goal}`, f: () => 'Good things take the time they take.' }))(aimNow(g))] : []), ...e.l.slice(0, P(g).aim ? 2 : 3).map(([id, goal]) => ({ l: AIMS[id].name, d: `${AIMS[id].x(goal)}${now(g, id)}. Then ${AIMS[id].gain}, for good`, f: () => { setAim(g, id, goal); return 'Word goes round before supper.'; } }))] },
  person: { art: (g, e) => person(e).art, title: (g, e) => e.who, text: (g, e) => `In ${home(g, e).name}, everybody is talking about ${/^[aeiou]/.test(person(e).what) ? 'an' : 'a'} ${person(e).what} called ${e.who}, who ${person(e).x}`,
    choices: (g, e) => [{ l: `Offer a house in ${home(g, e).name}`, d: `${words(person(e).y)} there every turn, for good`, f: () => { settle(g, 0, home(g, e), e.k, e.v, e.who); g.note(g, 0, 'folk', `${e.who}, ${person(e).what}, has settled in ${home(g, e).name}.`, home(g, e).at); return 'The house has a blue door. People find reasons to walk past it.'; } }, { l: person(e).gl, d: person(e).gd(g), f: () => { const say = person(e).gf(g); P(g).lent = (P(g).lent || 0) + 1; g.note(g, 0, 'folk', `${e.who}, ${person(e).what}: ${say}`, home(g, e).at); return say; } }] },
  chapter: { art: g => taleOf(g).art, over: (g, e) => (!e.n ? 'A tale in three parts' : e.n >= taleOf(g).ch.length ? `${taleOf(g).name}, the end` : `${taleOf(g).name}, part ${['one', 'two', 'three'][e.n]}`), title: (g, e) => { const T = taleOf(g), c = T.ch[e.n]; return c ? (e.n ? c.name || AIMS[c.aim].name : T.name) : 'And after that'; },
    text: (g, e) => { const T = taleOf(g), c = T.ch[e.n]; return c ? (e.n ? c.x : `${T.open} ${c.x}`) : T.end; },
    choices: (g, e) => { const T = taleOf(g), c = T.ch[e.n]; if (c) return [{ l: e.n ? 'Go on' : 'Begin', d: `${AIMS[c.aim].x(e.goal)}${now(g, c.aim)}. Then ${AIMS[c.aim].gain}, for good`, f: () => { setAim(g, c.aim, e.goal, c.name ? { name: c.name } : {}); return ''; } }];
      return [{ l: 'Put up a stone with the whole story on it', d: 'Every city +2 culture every turn, for good', f: () => { gain(g, { cC: 2 }, 'Every city +2 culture', T.name); over(g, T); return 'It is a very long stone.'; } }, { l: 'Tell it to the children, and let them change it', d: 'Every city grows by one citizen, and grows 15% faster for good', f: () => { gain(g, { growth: 15 }, 'Cities grow 15% faster', T.name); for (const q of mine(g)) q.pop++; over(g, T); return 'By the summer there is a dragon in it.'; } }]; } },
};
const home = (g, e) => (g.s.cities[e.city] && g.s.cities[e.city].civ === 0 ? g.s.cities[e.city] : capitalOf(g, 0));
function over(g, T) { g.s.tale.over = g.s.turn; P(g).aimT = g.s.turn + 4; g.note(g, 0, 'victory', `“${T.name}” has been told to the end. ${T.end}`, capitalOf(g, 0).at); emit(g, 'told', { name: T.name }); }
