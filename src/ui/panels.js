// Full panels: technology, culture, diplomacy, cities, overview, projects and the menu.
import { Eco, Mil, Dip, Ai, Vil, Story } from '../core/game.js';
import { TECHS, BRANCHES, ERAS, TRADITIONS, GOVERNMENTS, GOV, TRAD, VICTORIES, MODES, DIFFICULTY, TRAD_MAX, VILLAGES, PATRON_WAIT } from '../core/data.js';
import { FOCUS_ICON } from './icons.js';
import { $, esc, icon, res, flag, num, sgn, plural, turns, yields, btn, bar, stage, projInfo, TECH, WON, FOCI } from './util.js';
import { store } from '../app.js';

const clampd = v => Math.max(-100, Math.min(100, v));
const VDONE = { science: '一艘以家乡命名的飞船，从屋顶上空升起。', economy: '世上没有哪座国库比你的更深。', culture: '你的歌，用各种语言传唱。', diplomacy: '桌边的每个文明都称你为朋友。', military: '一面旗帜飘扬在古老的首都上空。', growth: '你的城市从清晨热闹到深夜。' };
/** Shortest chain of technologies leading to `id`. */
function chain(c, id) { const out = [], go = t => { if (c.tech[t] || out.includes(t)) return 0; const T = TECH[t]; if (T.any.length && !T.any.some(a => c.tech[a] || out.includes(a))) { const cost = a => { const seen = new Set(); const w = q => { if (c.tech[q] || seen.has(q)) return 0; seen.add(q); const Q = TECH[q]; return Q.cost + (Q.any.length ? Math.min(...Q.any.map(w)) : 0); }; return w(a); }; go([...T.any].sort((a, b) => cost(a) - cost(b))[0]); } out.push(t); return 0; }; go(id); return out; }
export const projectList = (hud, c) => { const g = hud.g, prod = Eco.cityYield(g, c).y[1], cur = Eco.currentProject(c); return Eco.projectOptions(g, c).map(p => ({ p, I: projInfo(p), cost: Eco.projectCost(g, c, p), n: prod > 0 ? Math.ceil(Math.max(1, Eco.projectCost(g, c, p) - c.ps) / prod) : 99, on: cur && cur.k === p.k && cur.id === p.id })); };

/** Free villages the player has met, for the diplomacy panel. */
function villages(g) { const l = g.s.villages.filter(v => v.met >> g.pl & 1 && (Vil.free(v) || v.join === g.pl)); return l.length ? `<h3>自由村落</h3><ul class="list two">${l.map(v => `<li>${icon(Vil.free(v) ? (Vil.isFriend(v, g.pl) ? 'heart' : 'tent') : 'flag')}<button class="lnk" data-a="govil:${v.at}"><b>${esc(v.name)}</b><small>${Vil.free(v) ? (Vil.isFriend(v, g.pl) ? `朋友。${VILLAGES[v.kind].gift}` : `${VILLAGES[v.kind].name}的村落。交朋友后：${VILLAGES[v.kind].gift}`) : `已属于你的文明。${VILLAGES[v.kind].gift}`}</small></button></li>`).join('')}</ul>` : ''; }

/** Who shares this screen, for the menu. */
const S2 = g => (g.humans.length > 1 ? `<p class="dim">热座 ${g.humans.length} 人：${g.humans.map(i => esc(g.s.civs[i].name)).join('、')}。现在是${esc(g.me.name)}的回合。</p>` : '');

export const PANELS = {
  /* ---------------- Technology ---------------- */
  tech: {
    title: () => '科技', head: h => { const g = h.g, c = g.me, t = c.res; return `<p class="sub">${t ? `正在研究 <b>${TECH[t].name}</b>，还要 ${turns(Math.max(1, (g.cost(t) - c.sci) / Math.max(0.1, Eco.empireYield(g, g.pl).y[3])))}${(c.plan || []).length ? `，接着是${c.plan.slice(0, 3).map(x => TECH[x].name).join('、')}` : ''}` : '选择学者研究什么。可以点很远的科技，路线会自动排好。'}</p>`; },
    body: h => {
      const g = h.g, c = g.me, sci = Math.max(0.1, Eco.empireYield(g, g.pl).y[3]), plan = c.plan || []; const cell = (b, e) => TECHS.filter(t => t.branch === b && t.era === e).map(t => { const know = c.tech[t.id], cur = c.res === t.id, open = Eco.techOpen(c, t.id), pi = plan.indexOf(t.id), cost = g.cost(t.id), n = Math.ceil(Math.max(1, cost - (cur ? c.sci : 0)) / sci); return `<button class="tc${know ? ' know' : cur ? ' cur' : open ? ' open' : ' far'}" data-a="study:${t.id}"${know ? ' disabled' : ''} data-tip="${esc(`<b>${t.name}</b><br>${t.world}<br><br>${t.gain}${t.any.length ? `<br><br>前置：${t.any.map(a => TECH[a].name).join('或')}` : ''}`)}"><b>${t.name}${know ? icon('check') : pi >= 0 ? `<i class="q">${pi + 2}</i>` : ''}</b><small>${t.gain}</small>${know ? '' : `<em>${cur ? `还要 ${turns(n)}` : open ? turns(n) : `需先掌握${t.any.map(a => TECH[a].name).join('或')}`}</em>`}${cur ? bar(c.sci / cost, 'b-sci') : ''}</button>`; }).join('');
      return `<div class="xscroll"><div class="techs"><i></i>${ERAS.map(e => `<h3>${e}</h3>`).join('')}${BRANCHES.map(b => `<h4>${b.name}</h4>${[0, 1, 2, 3].map(e => `<div>${cell(b.id, e)}</div>`).join('')}`).join('')}</div></div>`;
    },
  },
  /* ---------------- Culture ---------------- */
  culture: {
    title: () => '文化', head: h => { const g = h.g, c = g.me, y = Eco.empireYield(g, g.pl).y[4], n = g.tradNeed(); return `<p class="sub">${c.picks ? `<b>可以选 ${plural(c.picks, 'tradition')}了。</b> 传统永久有效，决定你们成为怎样的人民。` : n === Infinity ? `${TRAD_MAX} 项传统已选满。每回合 ${sgn(y)} 文化仍会扩张边界、积累名望。` : `下一项传统还要 ${turns(Math.max(1, (n - c.cul) / Math.max(0.1, y)))}。每回合 ${sgn(y)} 文化。`}</p>`; },
    body: h => {
      const g = h.g, c = g.me, left = 6 - (g.s.turn - c.govT), kinds = { agri: 'food', com: 'gold', ind: 'prod', cul: 'cul', sci: 'sci', mil: 'sword', wide: 'map', tall: 'star', dip: 'dip' };
      return `<h3>政体</h3><p class="dim">${left > 0 ? `刚刚换过政体，${turns(left)}后可以再换。` : '计划变了就可以换。每次更换后要等 6 回合才能再换。'}</p><div class="grid">${GOVERNMENTS.map(v => { const ok = !v.tech || c.tech[v.tech], on = c.gov === v.id; return `<button class="opt${on ? ' on' : ''}" data-a="govern:${v.id}"${on || !ok || left > 0 ? ' disabled' : ''}><b>${v.name}${on ? icon('check') : ok ? '' : icon('lock')}</b><small>${ok ? v.desc : `需要${TECH[v.tech].name}。${v.desc}`}</small></button>`; }).join('')}</div>
        <h3>传统</h3><p class="dim">已选 ${c.trad.length} / ${TRAD_MAX} 项。不能全都要，慢慢挑。</p><div class="grid">${TRADITIONS.map(v => { const on = c.trad.includes(v.id); return `<button class="opt${on ? ' on' : c.picks ? ' ready' : ''}" data-a="adopt:${v.id}"${on || !c.picks ? ' disabled' : ''}>${icon(kinds[v.kind])}<b>${v.name}${on ? icon('check') : ''}</b><small>${v.desc}</small></button>`; }).join('')}</div>`;
    },
  },
  /* ---------------- Diplomacy ---------------- */
  diplomacy: {
    title: () => '外交',
    body: h => {
      const g = h.g, S = g.s, met = S.civs.map((c, i) => i).filter(i => i !== g.pl && S.civs[i].alive && Dip.dip(g, g.pl, i).met), un = S.civs.filter((c, i) => i !== g.pl && c.alive && !Dip.dip(g, g.pl, i).met).length; const vs = villages(g); if (!met.length) return `${vs}<div class="empty">${icon('compass')}<p>你还没遇见任何人。${un ? `还有 ${plural(un, 'people', 'peoples')}住在地图之外的某处。` : ''}派探险者去打招呼最合适。</p></div>`;
      if (h.arg === null || !met.includes(h.arg)) h.arg = met[0]; const ai = h.arg, A = S.civs[ai], d = Dip.dip(g, g.pl, ai), op = Math.round(Dip.opinion(g, ai, g.pl)), rs = Dip.reasons(g, ai, g.pl), acts = g.me.steward ? [] : Dip.actions(g, g.pl, ai), st = [d.war && '交战中', d.ally && '同盟', d.friend && !d.ally && '友好', d.trade && '贸易协定', d.borders && '开放边界', d.truce > S.turn && `停战期，还有 ${turns(d.truce - S.turn)}`].filter(Boolean), pal = !A.ai, pw = Mil.militaryPower(g, ai) / Math.max(1, Mil.militaryPower(g, g.pl)), others = met.filter(i => i !== ai).map(i => { const q = Dip.dip(g, ai, i); return q.war ? `正与${S.civs[i].name}交战` : q.ally ? `与${S.civs[i].name}结盟` : ''; }).filter(Boolean);
      return `<div class="dipl"><nav class="folk">${met.map(i => { const c = S.civs[i], q = Dip.dip(g, g.pl, i); return `<button class="${i === ai ? 'on' : ''}" data-a="dip:${i}">${flag(c)}<span><b>${esc(c.name)}</b><small class="${q.war ? 'bad' : ''}">${q.war ? '交战中' : q.ally ? '盟友' : q.friend ? '朋友' : c.ai ? Dip.mood(Dip.opinion(g, i, g.pl)) : '同桌玩家'}</small></span></button>`; }).join('')}${un ? `<p class="dim">还有 ${plural(un, 'people', 'peoples')}未相遇</p>` : ''}</nav>
        <article><div class="who2">${flag(A)}<div><h3>${esc(pal ? A.name : A.leader)}</h3><p>${pal ? '同桌玩家的文明。你的提议会变成一封信，由对方在自己的回合答复。' : `${esc(A.name)}。${esc(A.desc || '')}`}</p></div></div>${h.say ? `<blockquote>${esc(h.say)}</blockquote>` : ''}
        ${pal ? '' : `<div class="rel"><div class="scale" role="img" aria-label="关系 ${op} / 100"><i style="left:${50 + clampd(op) / 2}%"></i></div><div class="ends"><span>敌视</span><b>${Dip.mood(op)} (${sgn(op)})</b><span>挚友</span></div></div>
        <ul class="why">${rs.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).map(r => `<li><span>${esc(r.t)}</span><b class="${r.v < 0 ? 'bad' : 'good'}">${sgn(r.v)}</b></li>`).join('')}</ul>`}
        <p class="dim">${st.length ? st.join(' · ') + '。' : ''}${pw > 1.3 ? '他们的军队比你强。' : pw < 0.75 ? '你的军队比他们强。' : '双方军力相当。'} 政体：${GOV[A.gov].name}。${others.length ? ` 他们${esc(others.join('、'))}。` : ''}</p>
        <div class="acts">${acts.map(a => `<button class="act${a.id === 'war' ? ' danger' : ''}" data-a="deal:${ai}:${a.id}"${a.ok ? '' : ' disabled'}><b>${esc(a.label)}</b><small>${esc(a.ok ? a.desc : a.why || a.desc)}</small></button>`).join('')}</div></article></div>${vs}`;
    },
  },
  /* ---------------- Cities ---------------- */
  empire: {
    title: () => '城市与军队', head: h => { const g = h.g, e = Eco.empireYield(g, g.pl); return `<div class="ys">${yields([e.surplus, e.y[1], e.y[2], e.y[3], e.y[4]])}</div>`; },
    body: h => {
      const g = h.g, me = !g.me.steward, cs = Eco.citiesOf(g, g.pl), ar = Eco.armiesOf(g, g.pl), S = g.s, sc = Eco.settleCost(g, g.pl), rt = S.routes.filter(r => r.civ === g.pl || r.to === g.pl);
      return `<div class="xscroll"><table class="cities"><thead><tr><th>城市</th><th>方向</th><th>在建</th><th class="n">${icon('food')}<span class="sr">食物</span></th><th class="n">${icon('prod')}<span class="sr">产能</span></th><th class="n">${icon('gold')}<span class="sr">金币</span></th><th class="n">${icon('sci')}<span class="sr">科技</span></th><th class="n">${icon('cul')}<span class="sr">文化</span></th></tr></thead><tbody>${cs.map(c => { const r = Eco.cityYield(g, c), p = Eco.currentProject(c), left = p && p.k !== 'fair' && r.y[1] ? Math.ceil((Eco.projectCost(g, c, p) - c.ps) / r.y[1]) : 0; return `<tr><td><button class="lnk" data-a="gocity:${c.id}"><b>${esc(c.name)}</b><small>${stage(c.pop)}, ${c.pop}</small></button></td><td>${me ? `<label class="selct">${icon(FOCUS_ICON[c.focus])}<select data-c="cfocus:${c.id}" aria-label="${esc(c.name)}的发展方向">${Object.keys(FOCI).map(f => `<option value="${f}"${f === c.focus ? ' selected' : ''}>${FOCI[f].short}</option>`).join('')}</select></label>` : FOCI[c.focus].short}</td><td>${me ? `<button class="lnk" data-a="projects:${c.id}">` : ''}<span>${p ? projInfo(p).name : '议会安排'}</span>${left ? `<small>${turns(left)}</small>` : ''}${me ? '</button>' : ''}</td><td class="n">${sgn(r.surplus)}</td>${[1, 2, 3, 4].map(k => `<td class="n">${num(r.y[k])}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
        ${me ? `<div class="row">${cs.length > 1 ? `<label class="selct wide">统一所有城市的方向 <select data-c="allfocus" aria-label="所有城市的发展方向"><option value="">请选择</option>${Object.keys(FOCI).map(f => `<option value="${f}">${FOCI[f].short}</option>`).join('')}</select></label>` : ''}${btn('startsettle', g.me.charters ? '安置开拓者' : `建新城 · ${sc} 金币`, { icon: 'flag' })}</div>` : ''}
        ${me ? `<label class="chk"><input type="checkbox" data-c="spend"${g.me.spend ? ' checked' : ''}><span><b>议会用闲钱帮忙</b><small>金币多于 ${Ai.reserve(g, g.pl)} 时，自动让快完成的项目完工；城市没有建筑可造时去造奇观；钱特别多时资助学者或盛典。</small></span></label><h3>资助全国</h3><p class="dim">金币太多？花在所有人身上。${(w => (w ? `刚办过一次，${turns(w)}后可以再来。` : `每 ${PATRON_WAIT} 回合可以选一项。`))(Eco.patronage(g, g.pl)[0].wait)}</p><div class="funds">${Eco.patronage(g, g.pl).map(p => `<button class="act" data-a="fund:${p.id}"${p.ok ? '' : ' disabled'}><b>${p.name}（${num(p.cost)} 金币）</b><small>${p.to === 1 ? `各城在建项目共得产能 +${num(p.n)}` : `立刻获得${p.word} +${num(p.n)}`}</small></button>`).join('')}</div>` : ''}
        <h3>军队</h3>${ar.length ? `<ul class="list">${ar.map(a => `<li><button class="lnk" data-a="pickgo:${a.id}"><b>${a.k === 'army' ? esc(a.name) : a.k === 'explorer' ? '探险者' : '开拓者'}</b><small>${a.k === 'army' ? `${plural(a.co.length, 'company', 'companies')}，强度 ${Math.round(Mil.armyPower(g, a))}` : ''}${a.path.length ? `${a.k === 'army' ? ', ' : ''}行进中` : a.auto ? '探索中' : a.k === 'army' ? (a.guard ? '，警戒中' : a.fort ? '，驻守中' : '，待命') : '待命'}</small></button></li>`).join('')}</ul>` : '<p class="dim">没有在外的军队。</p>'}<p class="dim">部队 ${Eco.companyCount(g, g.pl)} / ${Eco.armyCap(g, g.pl)} 支。城市和兵营越多，能养的部队越多。</p>
        <h3>贸易路线</h3>${rt.length ? `<ul class="list two">${rt.map(r => { const a = S.cities[r.a], b = S.cities[r.b]; return a && b ? `<li>${icon(r.kind === 'sea' ? 'ship' : 'cart')}<span>${esc(a.name)} → ${esc(b.name)}</span>${res('gold', r.civ === g.pl ? r.gold : r.share, true)}</li>` : ''; }).join('')}</ul>` : '<p class="dim">有第二座城或贸易协定后，商路会自动出现。</p>'}`;
    },
  },
  /* ---------------- Projects ---------------- */
  projects: {
    title: h => { const c = h.g.s.cities[h.arg]; return c ? `${esc(c.name)}要造什么？` : '项目'; },
    body: h => {
      const g = h.g, c = g.s.cities[h.arg]; if (!c) return ''; const L = projectList(h, c), sec = (t, f, d = '') => { const q = L.filter(f); return q.length ? `<h3>${t}</h3>${d ? `<p class="dim">${d}</p>` : ''}<div class="projs">${q.map(o => `<button class="pc${o.on ? ' on' : ''}" data-a="build:${c.id}:${o.p.k}.${o.p.id}"><img alt="" loading="lazy" src="${h.app.vig.thumb(o.I.m, g.me.color)}"><span><b>${o.I.name}</b><small>${o.I.desc}</small><span class="ys">${yields(o.I.y)}<em>${o.p.k === 'fair' ? '常驻' : turns(o.n)}</em></span></span></button>`).join('')}</div>` : ''; }; const wl = WON ? VICTORIES && L.some(o => o.p.k === 'w') : 0;
      return sec('扩张', o => o.p.k === 's') + sec('建筑', o => o.p.k === 'b') + sec('奇观', o => o.p.k === 'w', wl ? '每座奇观全世界只能有一座，单独占一格土地。' : '') + sec('常驻活动', o => o.p.k === 'fair', '会一直进行，直到你另选别的。') + sec('军队', o => o.p.k === 'u', `现有部队 ${Eco.companyCount(g, g.pl)} / ${Eco.armyCap(g, g.pl)} 支。最多四支合成一支军队作战。`) + `<div class="row">${btn('council:' + c.id, '交给议会决定', { icon: 'crown' })}</div>`;
    },
  },
  /* ---------------- Overview ---------------- */
  overview: {
    vict: id => ({ ...VICTORIES.find(v => v.id === id), done: VDONE[id] }), title: h => esc(h.g.me.name), head: h => `<p class="sub">${esc(h.g.identity(h.g.pl))}</p>`,
    body: h => {
      const g = h.g, S = g.s, c = g.me, sn = Eco.season(g), pr = g.progress(g.pl), rk = g.ranking().filter(r => r.i === g.pl || S.sandbox.reveal || Dip.dip(g, g.pl, r.i).met), mx = Math.max(1, ...rk.map(r => r.score)), un = S.civs.filter((o, i) => i !== g.pl && !Dip.dip(g, g.pl, i).met).length, VI = { science: 'sci', economy: 'gold', culture: 'cul', diplomacy: 'dip', military: 'sword', growth: 'pop' }, cs = Eco.citiesOf(g, g.pl);
      return `<div class="tiles"><div><b>${cs.length}</b><small>${cs.length === 1 ? '座城市' : '座城市'}</small></div><div><b>${Eco.totalPop(g, g.pl)}</b><small>人口</small></div><div><b>${Eco.techCount(c)}</b><small>项科技</small></div><div><b>${c.wonders.length}</b><small>${c.wonders.length === 1 ? '座奇观' : '座奇观'}</small></div></div>
        ${c.trad.length ? `<p class="dim">${GOV[c.gov].name}。${c.trad.map(t => TRAD[t].name).join('、')}。</p>` : `<p class="dim">${GOV[c.gov].name}。</p>`}
        <p class="dim sn">${icon(sn.id)} ${sn.name}：${sn.desc}</p>
        ${(n => (n ? `<h3>${S.tale && !S.tale.over ? esc(Story.taleOf(g).name) : '我们因何闻名'}</h3><ul class="vict"><li>${icon(n.A.icon)}<div><b>${esc(n.name)}</b><small>${esc(n.x)}</small>${bar(n.p)}<small>${num(Math.min(n.v, n.goal))} / ${num(n.goal)}。完成后${n.A.gain}，永久有效。</small></div></li></ul>` : c.gains ? '<h3>我们因何闻名</h3>' : ''))(Story.aimNow(g))}${c.gains ? `<ul class="known">${c.gains.map(q => `<li>${icon('check')}<span><b>${esc(q.of)}</b> <small>${q.x}</small></span></li>`).join('')}</ul>` : ''}
        ${(l => (l.length ? `<h3>名人</h3><ul class="known">${l.map(f => `<li>${icon('star')}<button class="lnk" data-a="gocity:${f.city}"><b>${esc(f.who)}</b> <small>${Story.FOLK[f.k][f.v].what}，住在${esc(S.cities[f.city].name)}</small></button></li>`).join('')}</ul>` : ''))(S.folk.filter(f => S.cities[f.city] && S.cities[f.city].civ === g.pl))}
        <h3>世界各文明</h3><ol class="rank">${rk.map(r => `<li>${flag(r.c)}<span>${esc(r.c.name)}${r.c.alive ? '' : ' （已灭亡）'}</span><span class="bar"><i style="width:${(r.score / mx) * 100}%;background:${r.c.color}"></i></span><b>${r.score}</b></li>`).join('')}</ol>${un ? `<p class="dim">还有 ${plural(un, 'people', 'peoples')}未相遇。</p>` : ''}${c.hist.length > 4 ? '<div class="chart" tabindex="0" aria-label="实力变化"></div>' : ''}
        <h3>${S.mode === 'sandbox' ? '里程碑' : '通往伟大之路'}</h3><p class="dim">${S.mode === 'sandbox' ? '沙盒没有目标，不过可以看看你走了多远。' : '全都不强求，完成任意一条后世界照常运转。'}</p><ul class="vict">${VICTORIES.map(v => { const w = S.vict[v.id]; return `<li${w && w.civ === g.pl ? ' class="won"' : ''}>${icon(VI[v.id])}<div><b>${v.name}</b><small>${w ? (w.civ === g.pl ? `第 ${w.turn} 回合达成` : `${esc(S.civs[w.civ].name)}在第 ${w.turn} 回合抢先达成`) : v.desc}</small>${bar(pr[v.id].v)}<small>${pr[v.id].x}</small></div></li>`; }).join('')}</ul>
        <h3>编年史</h3>${[...new Set(S.story.map(n => n.e))].reverse().map(e => `<h4 class="age">${ERAS[e]}</h4><ul class="log">${S.story.filter(n => n.e === e).reverse().map(n => `<li><small>${n.turn}</small>${n.at >= 0 ? `<button class="lnk" data-a="go:${n.at}">${esc(n.x)}</button>` : `<span>${esc(n.x)}</span>`}</li>`).join('')}</ul>`).join('')}
        <h3>近况</h3><ul class="log">${S.log.slice(-12).reverse().map(n => `<li><small>${n.turn}</small>${n.at >= 0 ? `<button class="lnk" data-a="go:${n.at}">${esc(n.x)}</button>` : `<span>${esc(n.x)}</span>`}</li>`).join('') || '<li>你的故事才刚开始。</li>'}</ul>`;
    },
    after: (h, el) => { const box = $('.chart', el); if (box) chart(h.g, box); },
  },
  /* ---------------- Menu ---------------- */
  menu: {
    title: () => '菜单',
    body: h => {
      const a = h.app, s = a.settings, g = h.g, seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-a="set:${k}:${v}" class="${String(s[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(s[k]) === String(v)}">${l}</button>`).join('')}</div>`, rng = (k, l) => `<label class="rng"><span>${l}</span><input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-i="vol:${k}"></label>`, chk = (k, l) => `<label class="chk"><input type="checkbox" data-c="flag:${k}"${s[k] ? ' checked' : ''}><span>${l}</span></label>`;
      return `<div class="row">${btn('totitle', '新建或切换世界', { icon: 'map' })}${btn('save:1', h.saved ? '已保存' : '保存到这里', { icon: h.saved ? 'check' : 'save' })}${btn('export', '复制存档文字', { icon: 'copy' })}</div>${S2(g)}<p class="dim">每回合也会自动保存。${g.s.tale ? `“${esc(Story.taleOf(g).name)}”. ` : ''}${MODES[g.s.mode].name}，${DIFFICULTY[g.s.diff].name}难度，地图种子“${esc(g.s.seedText)}”。</p>${h.exp ? `<textarea class="savebox" readonly rows="4" aria-label="存档文字">${esc(h.exp)}</textarea><p class="dim">${h.copied ? '已复制。 ' : ''}请把这段文字存到安全的地方。在另一台设备的首页粘贴，就能接着玩。</p>` : ''}
        <h3>一天时段</h3>${seg('cycle', [['cycle', '流转'], ['day', '白天'], ['golden', '傍晚'], ['night', '夜晚']])}<h3>季节外观</h3>${seg('season', [['turning', '轮换'], ['spring', '春'], ['summer', '夏'], ['autumn', '秋'], ['winter', '冬']])}<p class="dim">只改变外观，季节加成照常轮换。</p><h3>画质</h3>${seg('quality', [['auto', '自动'], ['low', '流畅'], ['medium', '均衡'], ['high', '精美']])}<div class="chks">${chk('lens', '微缩镜头虚化')}${chk('weather', '飘过的雨、雪和花瓣')}${chk('grid', '显示格子线')}${chk('focusBattles', '镜头跟随战斗')}${chk('tips', '显示新手提示')}</div>
        <h3>声音</h3>${rng('music', '音乐')}${rng('ambience', '自然声')}${rng('effects', '音效')}
        <h3>议会</h3><label class="chk"><input type="checkbox" data-c="steward"${g.me.steward ? ' checked' : ''}><span>${g.humans.length > 1 ? '让议会代为治理我的文明（只影响你自己）' : '让议会代为治理，我只看世界成长'}</span></label>
        <h3>操作</h3><dl class="keys"><dt>拖动</dt><dd>移动地图</dd><dt>滚轮或双指</dt><dd>缩放</dd><dt>右键拖动或双指扭转</dt><dd>旋转桌面</dd><dt>空格</dt><dd>下一件事或结束回合</dd><dt>T C F V O</dt><dd>科技、文化、外交、城市、总览</dd><dt>H</dt><dd>隐藏界面</dd><dt>Esc</dt><dd>返回上一步</dd></dl>`;
    },
  },
};

/** Score of every known people over time: one line each in its own colour, named at the end, with a crosshair. */
function chart(g, box) {
  const S = g.s, W = Math.max(260, box.clientWidth), H = 150, R = 92, L = 4, T = 10, B = 20, rows = S.civs.map((c, i) => ({ c, i })).filter(r => r.i === g.pl || Dip.dip(g, g.pl, r.i).met), n = Math.max(...rows.map(r => r.c.hist.length)), mx = Math.max(10, ...rows.flatMap(r => r.c.hist)), X = k => L + (k / Math.max(1, n - 1)) * (W - L - R), Y = v => T + (1 - v / mx) * (H - T - B), tn = k => Math.min(S.turn, k * 2 + 1);
  const ends = rows.map(r => ({ r, y: Y(r.c.hist[r.c.hist.length - 1] || 0) })).sort((a, b) => a.y - b.y); for (let k = 1; k < ends.length; k++) ends[k].y = Math.max(ends[k].y, ends[k - 1].y + 15); const over = ends.length ? Math.max(0, ends[ends.length - 1].y - (H - 6)) : 0; ends.forEach(e => (e.y -= over));
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="ax"/><text x="${L}" y="${H - 5}">第 1 回合</text><text x="${W - R}" y="${H - 5}" text-anchor="end">第 ${S.turn} 回合</text>${rows.slice().reverse().map(r => `<polyline points="${r.c.hist.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${r.c.color}" stroke-width="${r.i !== g.pl ? 2 : 2.6}" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}${ends.map(e => `<circle cx="${W - R + 9}" cy="${e.y}" r="4" fill="${e.r.c.color}"/><text x="${W - R + 17}" y="${e.y + 4}" class="nm">${esc(e.r.c.name.slice(0, 11))}</text>`).join('')}<line class="xh" y1="${T}" y2="${H - B}" visibility="hidden"/></svg><div class="ct" hidden></div>`;
  const xh = $('.xh', box), ct = $('.ct', box), show = px => { const k = Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))); xh.setAttribute('x1', X(k)); xh.setAttribute('x2', X(k)); xh.setAttribute('visibility', 'visible'); ct.hidden = false; ct.innerHTML = `<b>第 ${tn(k)} 回合</b>${rows.map(r => [r, r.c.hist[k]]).filter(q => q[1] !== undefined).sort((a, b) => b[1] - a[1]).map(([r, v]) => `<span><i style="background:${r.c.color}"></i>${esc(r.c.name)} <em>${v}</em></span>`).join('')}`; ct.style.left = Math.min(W - 150, X(k) + 10) + 'px'; }, off = () => { ct.hidden = true; xh.setAttribute('visibility', 'hidden'); };
  let kk = n - 1; box.onpointermove = e => show(e.clientX - box.getBoundingClientRect().left); box.onpointerleave = off; box.onblur = off; box.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { kk = Math.max(0, Math.min(n - 1, kk + (e.key === 'ArrowLeft' ? -1 : 1))); show(X(kk)); e.stopPropagation(); e.preventDefault(); } };
}

export function panelAction(hud, a, x, y) {
  const app = hud.app, g = hud.g, c = g.me;
  switch (a) {
    case 'study': { if (c.tech[x]) return; const L = chain(c, x); app.act(() => { c.plan = L.slice(1); g.research(L[0]); g.stamp++; }); app.audio.cue('pen'); if (L.length === 1 && innerWidth < 760) hud.close(); return; }
    case 'adopt': app.act(() => g.adopt(x)); app.audio.cue('culture'); return; case 'govern': app.act(() => g.govern(x)); app.audio.cue('culture'); return;
    case 'deal': { if (y === 'war' && hud.sure !== x + y) { const A = g.s.civs[+x]; hud.card('ask', `<div class="in"><h2>向${esc(A.name)}宣战？</h2><p>贸易会中断，军队可以越境，他们的朋友也会听说这件事。</p><div class="row">${btn(`deal2:${x}:war`, '宣战', { cls: 'pri danger' })}${btn('ok', '维持和平')}</div></div>`); return; } } // falls through
    case 'deal2': { hud.closeModal(); const r = app.act(() => Dip.act(g, g.pl, +x, y)); hud.say = r.say; hud.arg = +x; hud.refresh(); if (r.ok) app.audio.cue(y === 'war' ? 'war' : y === 'gift' ? 'coin' : 'deal'); return; }
    case 'spend': return app.act(() => { c.spend = +x; });
    case 'fund': { const p = app.act(() => Eco.fund(g, g.pl, x)); if (p) { app.audio.cue('coin'); hud.toast({ k: p.to === 3 ? 'tech' : p.to === 4 ? 'culture' : 'build', x: `${p.name}：${p.word} +${num(p.n)}。` }); } return; }
    case 'govil': { const t = g.s.tiles[+x], q = t.c >= 0 && g.s.cities[t.c] && g.s.cities[t.c].at === +x ? t.c : -1; app.select(q >= 0 ? { k: 'city', id: q } : { k: 'tile', i: +x }); app.focus(+x, 9); if (innerWidth < 1100) hud.close(); return; }
    case 'cfocus': return app.act(() => g.setFocus(g.s.cities[+x], y)); case 'allfocus': return x && app.act(() => Eco.citiesOf(g, g.pl).forEach(q => g.setFocus(q, x))); case 'pickgo': { const u = g.s.armies[+x]; if (u) { app.select({ k: 'army', id: u.id }); app.focus(u.at, 9); } return; }
    case 'build': { const q = g.s.cities[+x], [k, id] = y.split('.'); app.act(() => g.setProject(q, { k, id })); app.audio.cue('pen'); hud.close(); return; } case 'council': { const q = g.s.cities[+x]; app.act(() => { q.q = []; const p = g.aiProject && Eco.suggestBuilding(g, q); if (p) q.q = [{ ...p, auto: 1 }]; g.stamp++; }); hud.close(); return; }
    case 'set': app.settings[x] = y; app.saveSettings(); return hud.renderPanel(); case 'vol': app.settings[x] = +y; return app.saveSettings(); case 'flag': app.settings[x] = !!+y; app.saveSettings(); if (x === 'tips' && !+y) hud.el.advice.hidden = true; return; case 'steward': c.steward = +x; app.sel = null; return app.refresh();
    case 'totitle': return app.toTitle(); case 'save': hud.saved = store.set('slot' + x, app.pack()); if (!hud.saved) hud.toast({ k: 'info', x: '这个浏览器不允许保存存档，请改用“复制存档文字”。' }); hud.renderPanel(); setTimeout(() => { hud.saved = false; if (hud.panel === 'menu') hud.renderPanel(); }, 1800); return;
    case 'export': { hud.exp = app.pack(); hud.copied = false; hud.renderPanel(); const t = $('.savebox', hud.el.panel); t && t.select(); try { navigator.clipboard.writeText(hud.exp).then(() => { hud.copied = true; hud.renderPanel(); }, () => {}); } catch { /* the text stays selected for copying by hand */ } return; }
  }
}
