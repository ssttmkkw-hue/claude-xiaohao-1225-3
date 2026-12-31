// What a civilization is remembered for: an aim for every age, notable people, and tales that open a game with a story.
// None of it can be failed. An aim waits as long as it has to, and nothing is ever taken away.
import { citiesOf, capitalOf, isLand, pace, eraOf, emit, dirty, totalPop, techCount, completeProject, currentProject, projectCost, yearPhase, coastal } from './economy.js';
import { dip, remember, act } from './diplomacy.js';
import { newUnit } from './military.js';
import { isFriend, free } from './villages.js';
import { ERAS, WONDERS } from './data.js';
import { P, amt, giveSci, giveCul, giveGold, lasting, known } from './gifts.js';

/* ---------------- Aims ---------------- */
const mine = g => citiesOf(g, g.s.player), have = (g, ...b) => mine(g).filter(c => b.some(k => c.b[k])).length, friends = g => g.s.civs.filter((o, i) => i !== g.pl && o.alive && (d => d.met && !d.war && (d.friend || d.ally))(dip(g, g.pl, i))).length;
const pals = g => g.s.villages.filter(v => (free(v) ? isFriend(v, g.pl) : v.join === g.pl)).length, seen = g => Object.values(g.s.sights).filter(s => s[g.pl] !== undefined).length, atWar = g => g.s.civs.some((o, i) => i !== g.pl && o.alive && dip(g, g.pl, i).met && dip(g, g.pl, i).war);
const room = g => g.anySite() || Object.values(g.s.armies).some(a => a.civ === g.pl && a.k === 'settlers'), cities = g => (room(g) ? 99 : mine(g).length);
/** v: how far along you are. up: the goal when it is chosen, given where you stand and the age. ok: whether it makes sense now. most: the best the world still allows, so that a goal can never be out of reach. */
export const AIMS = {
  green: { name: '一片好土地', icon: 'food', x: n => `改良 ${n} 块土地：农田、牧场、矿场和果园`, v: g => g.s.tiles.filter(t => t.o === g.pl && t.imp).length, up: (v, e) => v + [6, 9, 11, 12][e], fx: { food: 6 }, gain: '全国食物 +6%' },
  learned: { name: '镇镇有学堂', icon: 'sci', x: n => `${n} 座城有图书馆或大学`, v: g => have(g, 'library', 'university'), up: (v, e, g) => Math.max(v + 1, Math.min(v + 3, mine(g).length)), most: cities, ok: (g, v) => !!P(g).tech.writing && mine(g).length > v, fx: { sci: 6 }, gain: '全国科技 +6%' },
  feast: { name: '唱歌的地方', icon: 'cul', x: n => `${n} 座城有神庙、剧场或博物馆`, v: g => have(g, 'temple', 'theatre', 'museum'), up: (v, e, g) => Math.max(v + 1, Math.min(v + 3, mine(g).length)), most: cities, ok: (g, v) => !!P(g).tech.mysticism && mine(g).length > v, fx: { cul: 6 }, gain: '全国文化 +6%' },
  purse: { name: '手里有余钱', icon: 'gold', x: n => `国库里同时存有 ${n} 金币`, v: g => Math.floor(P(g).gold), up: (v, e, g) => Math.round((v * 0.7 + [160, 340, 700, 1200][e]) * Math.sqrt(pace(g)) / 20) * 20, fx: { gold: 6 }, gain: '全国金币 +6%' },
  town: { name: '值得远道而来的城', icon: 'pop', x: n => `让一座城达到 ${n} 人口`, v: g => Math.max(0, ...mine(g).map(c => c.pop)), up: v => v + 4, fx: { growth: 10 }, gain: '城市增长快 10%' },
  many: { name: '地平线上的炊烟', icon: 'flag', x: n => `拥有 ${n} 座城`, v: g => mine(g).length, up: v => v + 2, most: cities, ok: g => g.anySite(), fx: { settle: 15 }, gain: '建新城便宜 15%' },
  villages: { name: '好邻居', icon: 'heart', x: n => `与 ${n} 个自由村落交朋友`, v: pals, up: v => v + 2, most: g => g.s.villages.filter(q => free(q) || q.join === g.pl).length, ok: (g, v) => g.s.villages.filter(q => free(q) || q.join === g.pl).length >= v + 2, fx: { rel: 10 }, gain: '所有文明对你的态度 +10' },
  allies: { name: '长桌', icon: 'dip', x: n => `与${n === 1 ? '另一个文明' : n + ' 个文明'}结为朋友`, v: friends, up: v => v + 1, most: g => g.s.civs.filter((o, i) => i !== g.pl && o.alive).length, ok: (g, v) => known(g).length > v && !atWar(g), fx: { tradeG: 1 }, gain: '每条贸易路线金币 +1' },
  wonder: { name: '从山上就能望见', icon: 'wonder', x: n => (n === 1 ? '建成一座奇观' : `建成 ${n} 座奇观`), v: g => P(g).wonders.length, up: v => v + 1, most: g => P(g).wonders.length + WONDERS.length - Object.keys(g.s.wonders).length, ok: (g, v) => mine(g).length * 2 > v, fx: { wonder: 10 }, gain: '奇观便宜 10%' },
  sights: { name: '地图的边缘', icon: 'eye', x: n => `发现 ${n} 处自然奇观`, v: seen, up: v => v + 2, most: g => g.s.tiles.filter(t => t.lm).length, ok: (g, v) => g.s.tiles.filter(t => t.lm).length >= v + 2 && Object.values(g.s.armies).some(a => a.civ === g.pl && a.k === 'explorer'), fx: { cC: 1 }, gain: '每座城文化 +1' },
  peace: { name: '安静的年月', icon: 'leaf', x: n => `${n} 回合没有战争`, v: (g, a) => a.n || 0, up: (v, e, g) => Math.round(16 * Math.sqrt(pace(g))), ok: g => !atWar(g) && known(g).length > 0, step: (g, a) => { if (!atWar(g)) a.n = (a.n || 0) + 1; }, fx: { cul: 3, food: 3 }, gain: '全国食物和文化 +3%' },
  makers: { name: '锤子的声音', icon: 'prod', x: n => `所有城市共有 ${n} 座建筑`, v: g => mine(g).reduce((s, c) => s + Object.keys(c.b).length, 0), up: (v, e) => v + [5, 9, 12, 14][e], fx: { build: 6 }, gain: '建筑便宜 6%' },
  // These belong to the tales
  harbour: { name: '港港有灯火', icon: 'ship', x: n => `${n} 座城有港口`, v: g => have(g, 'port'), up: v => v + 2, most: g => (room(g) ? 99 : mine(g).filter(c => coastal(g, c.at)).length), ok: () => false, fx: { routes: 1 }, gain: '贸易路线 +1' },
  folk: { name: '让每个人都暖和', icon: 'pop', x: n => `所有城市共有 ${n} 人口`, v: g => totalPop(g, g.pl), up: v => v + 6, ok: () => false, fx: { growth: 10 }, gain: '城市增长快 10%' },
  study: { name: '太阳为什么走了', icon: 'tech', x: n => `掌握 ${n} 项科技`, v: g => techCount(P(g)), up: v => v + 4, ok: () => false, fx: { sci: 6 }, gain: '全国科技 +6%' },
  carts: { name: '马车又来了', icon: 'gold', x: n => `保持 ${n} 条贸易路线`, v: g => g.s.routes.filter(r => r.civ === g.pl).length, up: v => v + 2, ok: () => false, fx: { tradeG: 1 }, gain: '每条贸易路线金币 +1' },
};
/** Where the present aim stands. */
export function aimNow(g) { const a = P(g).aim; if (!a) return null; const A = AIMS[a.id], v = A.v(g, a); return { a, A, name: a.name || A.name, v, goal: a.goal, x: A.x(a.goal), p: Math.min(1, v / a.goal) }; }
const setAim = (g, id, goal, o = {}) => { const c = P(g), A = AIMS[id], v = A.v(g, {}); c.aim = { id, goal: goal || A.up(v, eraOf(c), g), from: g.s.turn, ...o }; g.stamp++; };
/** A gift to the whole people that stays for good. Counted in civFx. */
const gain = (g, fx, x, of) => { const c = P(g); (c.gains ||= []).push({ fx, x, of }); dirty(g, g.pl); g.stamp++; };
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);

function offer(g) {
  const c = P(g), era = eraOf(c), done = c.aims || [], L = Object.keys(AIMS).filter(id => { const A = AIMS[id], v = A.v(g, {}); return !(c.aim && c.aim.id === id) && done.filter(x => x === id).length < 2 && done[done.length - 1] !== id && (!A.ok || A.ok(g, v)); }), out = [];
  while (L.length && out.length < (c.aim ? 2 : 3)) out.push(L.splice(Math.floor(g.rnd() * L.length), 1)[0]); if (out.length) g.s.lastEvent = g.s.turn, g.s.inbox.push({ id: 'aim', l: out.map(id => [id, AIMS[id].up(AIMS[id].v(g, {}), era, g)]), era });
}
/** Once a turn: is the aim fulfilled, is it time to choose another, has somebody made a name for themselves? */
export function storyTurn(g) {
  const S = g.s, c = P(g); if (!citiesOf(g, g.pl).length) return; const n = aimNow(g);
  if (n) { if (n.A.step) n.A.step(g, n.a); if (c.steward && n.a.id === 'allies' && S.turn % 4 === 0) for (const i of known(g, i => !dip(g, g.pl, i).friend)) if (!act(g, g.pl, i, 'friend').ok && c.gold > 150) act(g, g.pl, i, 'gift'); if (n.A.most) n.a.goal = Math.min(n.a.goal, Math.max(1, n.A.most(g))); if (n.A.v(g, n.a) >= n.a.goal) fulfil(g, n); }
  if (S.tale && !S.tale.over) { if (!S.tale.said) { S.tale.said = 1; S.inbox.push({ id: 'chapter', n: S.tale.n, goal: chapterGoal(g) }); S.lastEvent = S.turn; } }
  else if (S.mode !== 'sandbox' && !S.inbox.length && S.turn >= (c.aimT ?? 3)) { c.aimT = 1e9; offer(g); }
  fameTurn(g);
}
/** A new age is a good moment to ask again, whether or not the old aim is finished. */
export function newAge(g) { const c = P(g); if (!g.s.tale || g.s.tale.over) c.aimT = Math.min(c.aimT ?? 1e9, g.s.turn + 1); }
function fulfil(g, { a, A, name }) {
  const S = g.s, c = P(g), n = amt(g, 26), T = S.tale && !S.tale.over && taleOf(g); (c.aims ||= []).push(a.id); c.aim = null; c.cul += n; c.culT += n; gain(g, A.fx, upper(A.gain), name); g.note(g, g.pl, 'aim', `${name}。${upper(A.gain)}，永久有效。`, capitalOf(g, g.pl).at); g.tell(g.pl, 'aim', { name, gain: A.gain });
  if (T) { S.tale.n++; if (T.ch[S.tale.n - 1].f) T.ch[S.tale.n - 1].f(g); S.tale.said = 0; } else c.aimT = S.turn + Math.round(9 * Math.sqrt(pace(g)));
}

/* ---------------- Notable people ---------------- */
const NAMES = ['托娃·林德', '伊姆雷·维尔', '奥斯克·马罗', '菲莉帕·里德', '安塞姆·克罗', '朱诺·桤木', '贝蒂尔·海伊', '苏妮瓦·马什', '卡托·威克', '莉内特·肖', '奥拉·芬恩', '马蒂斯·贝尔', '伊索尔德·克尔', '皮姆·霍兰德', '罗莎琳德·塔恩', '埃达·奎尔', '乔斯·安德希尔', '玛丽特·斯凯', '卢坎·弗罗斯特', '赫斯珀·邓恩', '威尔夫·奥查德', '娜迪亚·斯通', '特奥多·芬奇', '阿米蒂·鲁克', '伊索德·马奇', '加里克·普拉姆', '乌娜·西斯尔', '卡斯帕·洛', '碧翠丝·奥尔', '哈尔瓦德·莫斯'];
const finish = g => { const l = mine(g).map(c => [c, currentProject(c)]).filter(([, p]) => p && p.k !== 'fair').map(([c, p]) => [c, p, projectCost(g, c, p) - c.ps]).sort((a, b) => b[2] - a[2])[0]; return l; };
export const FOLK = {
  sci: [
    { what: '天文学家', y: [0, 0, 0, 4, 1], art: 'stars', x: '在谷仓内壁画下了整片星空，而且画得分毫不差。', gl: '出版星表', gd: g => `立刻获得 ${amt(g, 110)} 科技`, gf: g => { giveSci(g, amt(g, 110)); return '水手、农夫和恋人都买了一本。'; } },
    { what: '医生', y: [2, 0, 0, 3, 0], art: 'scholar', x: '每次出诊前都洗手，三个村子里再没有人死于热病。', gl: '教会每一位接生婆', gd: () => '每座城人口 +1', gf: g => { for (const c of mine(g)) c.pop++; g.stamp++; return '原来秘诀是肥皂。'; } }],
  cul: [
    { what: '诗人', y: [0, 0, 0, 0, 5], art: 'festival', x: '能让满屋船夫先哭、再笑、再请一轮酒。', gl: '请诗人写一首杰作', gd: g => `立刻获得 ${amt(g, 78)} 文化`, gf: g => { giveCul(g, amt(g, 78)); return '孩子们都得背下来，而且不会感谢任何人。'; } },
    { what: '画家', y: [0, 0, 2, 0, 4], art: 'blossom', x: '把同一座山画了九十遍，人们开始专程来看那座山。', gl: '把画送到国外', gd: g => `文化 +${amt(g, 40)}，所有关系 +8`, gf: g => { giveCul(g, amt(g, 40)); known(g).forEach(i => remember(g, i, g.pl, 8)); return '两国宫廷正在争论谁家的山更好看。'; } }],
  com: [
    { what: '商人', y: [0, 0, 6, 0, 0], art: 'merchant', x: '出门时只有一颗好纽扣，回来时带着一支船队。', gl: '资助一次大买卖', gd: g => `立刻获得 ${amt(g, 120)} 金币`, gf: g => { giveGold(g, amt(g, 120)); return '投了一文钱的人，都拿回了四文。'; } },
    { what: '领航员', y: [0, 0, 4, 2, 0], art: 'ship', x: '尝一口浪花，就能说出它从哪里来。', gl: '委托一次远航', gd: () => '地图上会揭开一大片', gf: g => { const T = g.s.tiles, un = []; for (let i = 0; i < T.length; i++) if (isLand(T[i]) && !(T[i].ex >> g.pl & 1)) un.push(i); if (!un.length) { giveGold(g, amt(g, 90)); return '已经没有什么可发现的了，于是船舱装满了橘子。'; } for (let k = 0; k < 6; k++) g.reveal(g, g.pl, un[Math.floor(g.rnd() * un.length)], 3); return '十四个月，一首新歌，和一张非常好的地图。'; } }],
  agri: [
    { what: '植物学家', y: [5, 0, 0, 1, 0], art: 'gifttree', x: '把两种平平无奇的苹果，配出了一种了不起的苹果。', gl: '把树苗分给大家', gd: () => '每座城人口 +1', gf: g => { for (const c of mine(g)) c.pop++; g.stamp++; return '不到三年，家家门口都有一棵树。'; } },
    { what: '园艺师', y: [3, 0, 0, 0, 3], art: 'valley', x: '只是被请来收拾广场，结果让外乡人看得误了船。', gl: '给全国的广场都种上花', gd: g => `立刻获得 ${amt(g, 60)} 文化`, gf: g => { giveCul(g, amt(g, 60)); return '蜜蜂比游客来得更早。'; } }],
  ind: [
    { what: '工程师', y: [0, 5, 0, 1, 0], art: 'builders', x: '盯着旧吊车看了一小时，挪了一根绳子，活儿就少了一半。', gl: '主持手头最大的工程', gd: g => { const l = finish(g); return l ? `${l[0].name}的项目立刻完工` : `金币 +${amt(g, 80)}`; }, gf: g => { const l = finish(g); if (!l) { giveGold(g, amt(g, 80)); return '于是修好了许许多多的小东西。'; } const [c, p] = l; c.ps = 0; c.q.shift(); completeProject(g, c, p); return '说好周五完工，果然是周五。没人问过是哪个周五。'; } },
    { what: '建筑大师', y: [0, 4, 0, 0, 2], art: 'builders', x: '从不画图。模型是奶酪做的，稳稳地立着。', gl: '去每座城搭把手', gd: () => '每座城的工程都大步推进', gf: g => { for (const c of mine(g)) { const p = currentProject(c); if (p && p.k !== 'fair') c.ps += projectCost(g, c, p) * 0.4; } g.stamp++; return '奶酪在落成典礼上被吃掉了。'; } }],
  mil: [
    { what: '队长', y: [0, 3, 0, 0, 2], art: 'camp', x: '请双方来吃早饭，一直坐到午饭，上一场争端就这么结束了。', gl: '召集一队朋友', gd: () => '一支有经验的军队在首都加入你', gf: g => { const c = capitalOf(g, g.pl), a = newUnit(g, g.pl, 'army', c.at, [{ t: 'inf', hp: 100, xp: 3 }, { t: 'arc', hp: 100, xp: 2 }]); a.fort = 1; return '他们行军不错，做饭更好。'; } }],
};
const fameNeed = (g, n) => (16 + n * 3.5) * Math.sqrt(pace(g)) + (g.s.mode === 'quick' ? 1 : 0);
const leaning = (g, ci) => { const w = {}; for (const c of citiesOf(g, ci)) { const f = c.focus === 'balanced' ? ['sci', 'cul', 'com', 'agri', 'ind'][(c.id + g.s.turn) % 5] : c.focus; w[f] = (w[f] || 0) + c.pop + 2; } let r = g.rnd() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) if ((r -= w[k]) <= 0) return k; return 'cul'; };
/** Fame gathers slowly, faster where there are wonders and traditions, and then someone steps out of the crowd. */
function fameTurn(g) {
  const S = g.s; S.civs.forEach((c, ci) => {
    if (c.ai ? S.player !== g.humans[0] : ci !== S.player) return; // in a shared game each player's people are counted in their own turn
    if (!c.alive || !citiesOf(g, ci).length) return; c.fame = (c.fame || 0) + 0.8 + c.wonders.length * 0.12 + c.trad.length * 0.05; const n = S.folk.filter(f => f.civ === ci).length + (c.lent || 0); if (c.fame < fameNeed(g, n)) return; if (!c.ai && S.inbox.length) return; c.fame = 0;
    const kind = leaning(g, ci), v = Math.floor(g.rnd() * FOLK[kind].length), name = NAMES.filter(x => !S.names.includes(x)); const who = name.length ? name[Math.floor(g.rnd() * name.length)] : NAMES[Math.floor(g.rnd() * NAMES.length)] + ' 二世'; S.names.push(who); const best = homeFor(g, ci, kind);
    if (!c.ai) S.lastEvent = S.turn, S.inbox.push({ id: 'person', k: kind, v, who, city: best.id }); else settle(g, ci, best, kind, v, who);
  });
}
function homeFor(g, ci, kind) { const l = citiesOf(g, ci), n = c => livingIn(g, c).length; return l.slice().sort((a, b) => (b.focus === kind) * 4 + b.pop * 0.3 - n(b) * 3 - ((a.focus === kind) * 4 + a.pop * 0.3 - n(a) * 3) || a.id - b.id)[0]; }
/** Notable people who live in this city. */
export const livingIn = (g, c) => g.s.folk.filter(f => f.city === c.id);
function settle(g, ci, city, kind, v, who) { city.ex = (city.ex || [0, 0, 0, 0, 0]).map((q, k) => q + FOLK[kind][v].y[k]); g.s.folk.push({ who, k: kind, v, city: city.id, civ: ci, turn: g.s.turn }); g.mapVer++; g.stamp++; emit(g, 'settled', { city: city.id, who }); }
const WORD = ['食物', '产能', '金币', '科技', '文化'], words = y => y.map((n, k) => (n ? `${WORD[k]} +${n}` : '')).filter(Boolean).join('、');

/* ---------------- Tales ---------------- */
export const TALES = [
  { id: 'islands', name: '七座岛', art: 'ship', desc: '四条船，一片安静的海滩，一片空旷的海。一个港口一个港口地认识它。', length: '约一小时', cfg: { world: 'islands', mode: 'standard', rivals: 3, region: 'coast', adv: 'sailors', diff: 'relaxed' },
    open: '祖父母们乘四条船来到这里。从沙滩上能数出七座岛，哪一座都没有炊烟。',
    ch: [{ aim: 'many', goal: 4, name: '隔壁岛上的炊烟', x: '已经有人开始修船了。' }, { aim: 'harbour', goal: 4, more: 2, x: '现在有四座城，四种口音。他们需要在坏天气的夜里也能互相走动。' }, { aim: 'sights', goal: 6, name: '鲸鱼知道的事', x: '灯火亮到天明。灯火之外，鲸鱼游过，去往没人画过的地方。' }],
    end: '海图画完了，挂在港务所里，上面有九座岛。祖父母们果然不会数数。' },
  { id: 'winter', name: '最后的冬天', art: 'winter', desc: '雪已经下了三十年。让每个人都暖和，再找出原因。', length: '约半小时', cfg: { world: 'mixed', mode: 'quick', rivals: 2, region: 'forest', adv: 'scholars', diff: 'relaxed', winter: 1 },
    open: '老人们说，一年里曾有一段绿色的日子。三十岁以下的人没有一个相信。',
    ch: [{ aim: 'folk', goal: 16, x: '先做要紧的：更多炉火，更多屋顶，更多热汤。' }, { aim: 'study', goal: 13, more: 3, x: '人一暖和就开始提问。问得最多的，正是老人们始终答不上来的那个。', f: g => { g.s.winter = 0; g.s.shift = (((0.04 - yearPhase(g)) % 4) + 4) % 4; g.mapVer++; emit(g, 'thaw', {}); } }, { aim: 'green', goal: 26, more: 9, name: '一下子全来了', x: '原来是那座山，吐出的烟遮住了太阳，如今它停了。今天早上，议会台阶上开了一朵番红花。有好多东西要种。' }],
    end: '现在有了一个节日，就在番红花开的那天。老人们得意得让人受不了。' },
  { id: 'valley', name: '高谷', art: 'valley', desc: '四面环山，山外有邻居。什么时候开门，由你决定。', length: '约半小时', cfg: { world: 'mountains', mode: 'quick', rivals: 3, region: 'mountain', adv: 'fertile', diff: 'relaxed' },
    open: '出谷的路有三条，其中两条只在八月能走。大家一直觉得这就够了。',
    ch: [{ aim: 'makers', goal: 18, name: '我们需要的一切', x: '议会一致认为，凡是值得拥有的东西，都能在家里造出来。' }, { aim: 'wonder', goal: 1, name: '从山口就能望见', x: '原来几乎什么都能在家里造。造不出来的，是可以给他看的人。' }, { aim: 'allies', goal: 2, name: '打开大门', x: '人们开始专程爬上山口来看，手里拿着帽子站在那儿。把他们晾在外面就太失礼了。' }],
    end: '大门拆下来，做成了一张长桌。到了八月还是不够长。' },
  { id: 'road', name: '古道', art: 'merchant', desc: '八个自由村落曾共用一条路。只要去问，石头还在。', length: '约一小时', cfg: { world: 'rivers', mode: 'standard', rivals: 2, region: 'river', adv: 'wayfarers', diff: 'relaxed', villages: 'many' },
    open: '这里曾有一条路。从谷仓和园墙里还能找到它的石头，一直到海边。',
    ch: [{ aim: 'villages', goal: 3, more: 2, name: '问问邻居', x: '每个村子都留着一段，也都有一套说法，讲那是谁的错。' }, { aim: 'carts', goal: 4, more: 1, x: '三个村子还回了石头。现在该有些东西在路上走了。' }, { aim: 'villages', goal: 6, more: 2, name: '路还记得', x: '头一批马车在早饭前就过去了。再往前，人们开始走到门口来看。' }],
    end: '如今可以从这头走到那头，一路都有人管饭。没人记得当初是谁的错了。' },
  { id: 'republic', name: '年轻的共和国', art: 'builders', desc: '从烟囱与铁路之间开始，一切都要决定，还有一笔债要还。', length: '约一小时', cfg: { world: 'continents', mode: 'standard', rivals: 4, region: 'river', adv: 'treasury', diff: 'balanced', era: 2 },
    open: '星期二那天，王冠被扔过了花园的墙，没人去找。现在有了议会，在旧马厩里开会。',
    ch: [{ aim: 'learned', goal: 4, more: 2, x: '举手通过的第一条法律：人人都要学会读第二条法律。' }, { aim: 'purse', goal: 1500, name: '把欠的还清', x: '会读书就会算数，会算数就发现了老国王们到底借了多少。' }, { aim: 'allies', goal: 3, name: '桌边的一个座位', x: '最后一张借据在马厩院子里烧掉了，大家齐声歌唱。在国外，人们不再叫你们“那场实验”。' }],
    end: '去年春天，一条狗找到了王冠。它现在在博物馆，摆在第一列火车和一块上好的奶酪之间。' },
  { id: 'quiet', name: '安静的土地', art: 'wood', desc: '没有对手，没有军队。只有村落、天气和大把时间。', length: '想玩多久都行', cfg: { world: 'mixed', mode: 'sandbox', rivals: 0, region: 'river', adv: 'fertile', diff: 'relaxed', villages: 'many', sandbox: {} },
    open: '不会再有别人来了。你爬上最后一座山确认过，坐下来，待了一整个傍晚。',
    ch: [{ aim: 'green', goal: 24, name: '各得其所', x: '有一条小溪，一面向阳的山坡，还有一棵树，树下正缺一张长椅。' }, { aim: 'villages', goal: 4, more: 2, name: '有人敲门', x: '结果是你想错了。山谷对面有一盏灯，每晚都亮着，他们也在好奇你的那盏。' }, { aim: 'wonder', goal: 3, more: 2, name: '不为什么', x: '有了好邻居，夜晚就长了。有人提议造点什么。谁也想不出它有什么用，于是就这么定了。' }],
    end: '这里依然安静。不过，现在是音乐停下之后的那种安静。' },
];
/** A part of a tale always asks for something new, however far ahead the player already is. */
const chapterGoal = g => { const c = taleOf(g).ch[g.s.tale.n]; if (!c) return 0; const A = AIMS[c.aim], n = Math.max(c.goal, A.v(g, {}) + (c.more || 1)); return A.most ? Math.min(n, Math.max(1, A.most(g))) : n; };
export const taleOf = g => (g.s.tale ? TALES.find(t => t.id === g.s.tale.id) : null);

/* ---------------- Cards ---------------- */
const now = (g, id) => { const v = AIMS[id].v(g, {}); return v ? ` （现在 ${v}）` : ''; }, person = e => FOLK[e.k][e.v];
export const STORY = {
  aim: { art: 'explorer', title: (g, e) => ['我们该因什么而闻名？', '新的时代，新的问题', '机器转起来了，为了什么呢？', '还有什么可盼望的？'][e.era] || '我们该因什么而闻名？', text: (g, e) => (e.era ? `${ERAS[e.era]}开始了，人们在问接下来要做什么。 ` : '人们开始问，这一切要往哪里去。 ') + '不着急，也没有错误答案。',
    choices: (g, e) => [...(P(g).aim ? [(n => ({ l: `继续“${n.name}”`, d: `${n.x}。目前 ${Math.min(n.v, n.goal)} / ${n.goal}`, f: () => '好事都需要时间。' }))(aimNow(g))] : []), ...e.l.slice(0, P(g).aim ? 2 : 3).map(([id, goal]) => ({ l: AIMS[id].name, d: `${AIMS[id].x(goal)}${now(g, id)}。完成后${AIMS[id].gain}，永久有效`, f: () => { setAim(g, id, goal); return '晚饭前消息就传开了。'; } }))] },
  person: { art: (g, e) => person(e).art, title: (g, e) => e.who, text: (g, e) => `在${home(g, e).name}，人人都在谈论一位名叫${e.who}的${person(e).what}：${person(e).x}`,
    choices: (g, e) => [{ l: `在${home(g, e).name}安排一座房子`, d: `那里每回合${words(person(e).y)}，永久有效`, f: () => { settle(g, g.pl, home(g, e), e.k, e.v, e.who); g.note(g, g.pl, 'folk', `${person(e).what}${e.who}在${home(g, e).name}定居了。`, home(g, e).at); return '房子有一扇蓝色的门，人们总要找理由从门前走过。'; } }, { l: person(e).gl, d: person(e).gd(g), f: () => { const say = person(e).gf(g); P(g).lent = (P(g).lent || 0) + 1; g.note(g, g.pl, 'folk', `${e.who}, ${person(e).what}: ${say}`, home(g, e).at); return say; } }] },
  chapter: { art: g => taleOf(g).art, over: (g, e) => (!e.n ? '一个分三部分的故事' : e.n >= taleOf(g).ch.length ? `${taleOf(g).name}，终章` : `${taleOf(g).name}，第${['一', '二', '三'][e.n]}部分`), title: (g, e) => { const T = taleOf(g), c = T.ch[e.n]; return c ? (e.n ? c.name || AIMS[c.aim].name : T.name) : '在那之后'; },
    text: (g, e) => { const T = taleOf(g), c = T.ch[e.n]; return c ? (e.n ? c.x : `${T.open} ${c.x}`) : T.end; },
    choices: (g, e) => { const T = taleOf(g), c = T.ch[e.n]; if (c) return [{ l: e.n ? '继续' : '开始', d: `${AIMS[c.aim].x(e.goal)}${now(g, c.aim)}。完成后${AIMS[c.aim].gain}，永久有效`, f: () => { setAim(g, c.aim, e.goal, c.name ? { name: c.name } : {}); return ''; } }];
      return [{ l: '立一块石碑，刻上整个故事', d: '每座城每回合文化 +2，永久有效', f: () => { gain(g, { cC: 2 }, '每座城文化 +2', T.name); over(g, T); return '那是一块很长很长的石碑。'; } }, { l: '讲给孩子们听，随他们改', d: '每座城人口 +1，并且永久增长快 15%', f: () => { gain(g, { growth: 15 }, '城市增长快 15%', T.name); for (const q of mine(g)) q.pop++; over(g, T); return '到了夏天，故事里多了一条龙。'; } }]; } },
};
const home = (g, e) => (g.s.cities[e.city] && g.s.cities[e.city].civ === g.pl ? g.s.cities[e.city] : capitalOf(g, g.pl));
function over(g, T) { g.s.tale.over = g.s.turn; P(g).aimT = g.s.turn + 4; g.note(g, g.pl, 'victory', `“${T.name}”讲完了。${T.end}`, capitalOf(g, g.pl).at); g.tell(g.pl, 'told', { name: T.name }); }
