// Title screen: a living world behind, and a short form to begin your own.
import { WORLD_TYPES } from '../core/worldgen.js';
import { MODES, DIFFICULTY, ADVANTAGES, PLAYER_COLORS, EMBLEMS, ERAS } from '../core/data.js';
import { TALES } from '../core/story.js';
import { $, esc, icon, flag, btn, plural } from './util.js';
import { store } from '../app.js';

const NAMES = ['桤木原', '蓟绒谷', '髓湖', '东野', '哈罗门', '日褶', '蕨沼', '灯笼谷', '橡港', '潮水镇', '灰崖', '芬尼莫'], SEEDS = ['琥珀', '柳树', '港湾', '杜松', '铜钟', '草甸', '灯笼', '苍鹭', '藏红花', '余烬', '大理石', '蓟花'], any = a => a[Math.floor(Math.random() * a.length)];
const REGION = { any: '自动挑好地方', river: '靠河', coast: '沿海', mountain: '山脚下', forest: '森林旁' };
const EMBLEM_NAME = { tree: '树', sun: '太阳', star: '星星', wave: '海浪', peak: '山峰', crown: '王冠', leaf: '叶子', sail: '船帆', tower: '塔楼', moon: '月亮' };
const HAMLETS = { none: '没有', some: '几个', many: '很多' };
const SAND = { rich: ['无限资源', '金币、科技和文化永远用不完。'], peaceful: ['和平世界', '谁都不能开战。'], calm: ['温和的邻居', '其他文明不会先动手。'], fast: ['快速发展', '所有事情只要一半时间。'], reveal: ['揭开地图', '开局就能看到整个世界。'], free: ['随处建城', '想在哪里建城就在哪里，立刻建成。'] };
export class Title {
  constructor(app) {
    this.app = app; this.el = $('#title'); this.page = 'home'; const last = JSON.parse(store.get('cfg') || '{}'); this.cfg = { name: any(NAMES), color: any(PLAYER_COLORS.slice(0, 7)), color2: '#fff6df', emblem: any(EMBLEMS), world: 'continent', mode: 'quick', diff: 'relaxed', region: 'any', adv: 'fertile', rivals: 3, villages: 'some', tale: 'islands', seed: '', ...last, sandbox: { rich: false, peaceful: false, calm: true, fast: false, reveal: false, free: false, era: 0, ...(last.sandbox || {}) } };
    this.el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; app.audio.wake(); app.audio.cue('click'); this.action(...b.dataset.a.split(':')); }); this.el.addEventListener('input', e => { const k = e.target.dataset.f; if (!k) return; if (k.startsWith('s.')) this.cfg.sandbox[k.slice(2)] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; else this.cfg[k] = k === 'rivals' ? +e.target.value : e.target.value; const o = $('[data-o="' + k + '"]', this.el); if (o) o.textContent = e.target.value; }); this.el.addEventListener('submit', e => { e.preventDefault(); this.begin(); });
  }
  open(page = 'home') { this.app.menu = true; this.page = page; this.el.hidden = false; document.body.classList.add('menu'); document.body.classList.remove('showmap', 'photo', 'has-sel', 'has-panel'); this.app.hud.closeModal(); this.app.hud.panel = null; this.app.apply(); this.app.view.highlight(null); this.render(); this.app.stage.goal.d = Math.max(12, Math.min(16, this.app.stage.goal.d)); }
  back() { if (this.page !== 'home') { this.page = 'home'; this.render(); } else if (this.app.hadGame) this.resume(); }
  saves() { return ['auto', 'slot1'].map(k => { try { const s = JSON.parse(store.get(k) || 'null'); return s && s.data ? { k, ...s } : null; } catch { return null; } }).filter(Boolean); }
  resume() { this.go(() => this.app.load(this.saves()[0].data)); }
  render() {
    const c = this.cfg, el = this.el, sc = $('.scroll', el), top = sc ? sc.scrollTop : 0, sv = this.saves();
    const pick = (k, map, cls = '') => `<div class="picks ${cls}" role="radiogroup">${Object.entries(map).map(([v, o]) => `<button type="button" role="radio" aria-checked="${c[k] === v}" class="${c[k] === v ? 'on' : ''}" data-a="set:${k}:${v}"><b>${o.name || o}</b>${o.desc ? `<small>${o.desc}</small>` : ''}</button>`).join('')}</div>`;
    const ident = () => `<div class="ident">${flag(c, 'xl')}<div><label for="cn">文明的名字</label><div class="inp"><input id="cn" data-f="name" maxlength="20" value="${esc(c.name)}" autocomplete="off"><button type="button" class="ib" data-a="dice" aria-label="换个名字">${icon('dice')}</button></div><div class="sw" role="radiogroup" aria-label="颜色">${PLAYER_COLORS.map(q => `<button type="button" role="radio" aria-checked="${q === c.color}" aria-label="颜色 ${q}" class="${q === c.color ? 'on' : ''}" style="--c:${q}" data-a="set:color:${q}"></button>`).join('')}</div></div></div>
        <div class="emb" role="radiogroup" aria-label="徽记">${EMBLEMS.map(q => `<button type="button" role="radio" aria-checked="${q === c.emblem}" aria-label="${EMBLEM_NAME[q]}" class="${q === c.emblem ? 'on' : ''}" data-a="set:emblem:${q}">${flag({ ...c, emblem: q })}</button>`).join('')}</div>`;
    if (this.page === 'home') el.innerHTML = `<div class="hero"><h1>迷你文明</h1><p>点起篝火，犁开田地，看看你的人民会成为什么样子。</p><div class="menu-btns">${sv[0] ? `<button class="btn pri big" data-a="continue">${flag(sv[0])}<span><b>继续 ${esc(sv[0].name)}</b><small>${ERAS[sv[0].era]}，第 ${sv[0].turn} 回合</small></span></button>` : ''}<button class="btn big${sv[0] ? '' : ' pri'}" data-a="quick">${icon('sunrise')}<span><b>快速开始</b><small>新手推荐：轻松难度，20～30 分钟一局，不用设置</small></span></button><button class="btn big" data-a="page:new">${icon('flag')}<span><b>新的文明</b><small>自己选名字、旗帜和世界</small></span></button><button class="btn big" data-a="page:tales">${icon('book')}<span><b>故事</b><small>${TALES.length} 个带剧情的开局</small></span></button><button class="btn big" data-a="page:load">${icon('save')}<span><b>存档</b><small>${sv.length ? plural(sv.length, 'save') + ' ，也可以粘贴' : '粘贴另一台设备的存档'}</small></span></button></div></div>`;
    else if (this.page === 'load') el.innerHTML = `<div class="sheet"><header><button class="ib" data-a="page:home" aria-label="返回">${icon('chev', 'flip')}</button><h2>存档</h2></header><div class="scroll">${sv.map(s => `<button class="btn big" data-a="load:${s.k}">${flag(s)}<span><b>${esc(s.name)}</b><small>${ERAS[s.era]}，第 ${s.turn} 回合。${s.k === 'auto' ? '自动保存' : '手动保存'}，${new Date(s.when).toLocaleDateString()}</small></span></button>`).join('') || '<p>这台设备上还没有存档。</p>'}<h3>用存档文字继续</h3><textarea id="imp" rows="5" placeholder="粘贴你从菜单里复制的文字" aria-label="存档文字"></textarea><p class="err" hidden></p><div class="row">${btn('import', '打开这个存档', { cls: 'pri' })}</div></div></div>`;
    else if (this.page === 'tales') el.innerHTML = `<form class="sheet"><header><button type="button" class="ib" data-a="page:home" aria-label="返回">${icon('chev', 'flip')}</button><h2>故事</h2></header><div class="scroll"><p class="dim">每个故事分三部分，节奏由你掌握。讲完之后，世界仍然属于你。</p>
        <div class="tales" role="radiogroup" aria-label="故事">${TALES.map(t => `<button type="button" role="radio" aria-checked="${c.tale === t.id}" class="${c.tale === t.id ? 'on' : ''}" data-a="set:tale:${t.id}"><img alt="" src="${this.app.vig.scene_(t.art, c)}"><b>${t.name}</b><small>${t.desc}</small><small class="len">${t.length}</small></button>`).join('')}</div>
        <h3>这是谁的故事？</h3>${ident()}</div>
        <footer><button class="btn pri big" type="submit">${icon('sunrise')}<span><b>开始</b><small>${(TALES.find(t => t.id === c.tale) || TALES[0]).name}</small></span></button></footer></form>`;
    else el.innerHTML = `<form class="sheet"><header><button type="button" class="ib" data-a="page:home" aria-label="返回">${icon('chev', 'flip')}</button><h2>新的文明</h2></header><div class="scroll">
        ${ident()}
        <h3>玩多长的一局？</h3>${pick('mode', MODES)}
        <h3>什么样的世界？</h3>${pick('world', WORLD_TYPES, 'three')}
        <h3>邻居怎么对待你？</h3>${pick('diff', DIFFICULTY)}
        <h3>你的人民擅长什么？</h3>${pick('adv', ADVANTAGES, 'three')}
        <h3>在哪里安家？</h3>${pick('region', REGION, 'chips')}
        ${c.mode === 'sandbox' ? `<h3>沙盒选项</h3><div class="chks">${Object.entries(SAND).map(([k, [l, d]]) => `<label class="chk"><input type="checkbox" data-f="s.${k}"${c.sandbox[k] ? ' checked' : ''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div><label class="field">起始时代 <select data-f="s.era">${ERAS.map((e, i) => `<option value="${i}"${c.sandbox.era === i ? ' selected' : ''}>${e}</option>`).join('')}</select></label>` : ''}
        <h3>自由村落数量</h3>${pick('villages', HAMLETS, 'chips')}
        <h3>更多细节</h3><label class="field">其他文明数量 <input type="range" min="0" max="5" step="1" value="${c.rivals}" data-f="rivals"><output data-o="rivals">${c.rivals}</output></label><label class="field">地图种子 <input type="text" data-f="seed" maxlength="24" placeholder="留空就随机" value="${esc(c.seed)}" autocomplete="off"></label></div>
        <footer>${`<button class="btn pri big" type="submit">${icon('sunrise')}<span><b>开始</b><small>${MODES[c.mode].desc.split('。')[0]}</small></span></button>`}</footer></form>`;
    const s2 = $('.scroll', el); if (s2) s2.scrollTop = this.keep ? top : 0; this.keep = false; el.dataset.page = this.page;
  }
  action(a, k, v) {
    const c = this.cfg; if (a === 'page') { this.page = k; return this.render(); } if (a === 'continue') return this.resume(); if (a === 'quick') return this.quick(); if (a === 'load') return this.go(() => this.app.load(JSON.parse(store.get(k)).data)); if (a === 'dice') c.name = any(NAMES.filter(n => n !== c.name)); if (a === 'set') { c[k] = v; if (k === 'mode') c.rivals = MODES[v].rivals; }
    if (a === 'import') { const t = $('#imp').value.trim(), er = $('.err', this.el); try { const o = JSON.parse(t), d = o.data || o; return this.go(() => this.app.load(d), er); } catch { er.hidden = false; er.textContent = '存档文字不完整。请从第一个大括号一直复制到最后一个。'; return; } } this.keep = true; this.render();
  }
  /** One click for a first game: the gentlest settings, with the name and flag already on the form. */
  quick() { const { name, color, color2, emblem } = this.cfg; this.go(() => this.app.newGame({ name: name.trim() || any(NAMES), color, color2, emblem, mode: 'quick', diff: 'relaxed', world: 'continent', region: 'any', adv: 'fertile', rivals: 3, villages: 'some', seed: `${any(SEEDS)} ${any(SEEDS)} ${Math.floor(Math.random() * 90 + 10)}` })); }
  begin() { const c = this.cfg; c.name = c.name.trim() || any(NAMES); store.set('cfg', JSON.stringify({ ...c, seed: '' })); const seed = c.seed.trim() || `${any(SEEDS)} ${any(SEEDS)} ${Math.floor(Math.random() * 90 + 10)}`; const T = this.page === 'tales' && (TALES.find(t => t.id === c.tale) || TALES[0]), { name, color, color2, emblem } = c; this.go(() => this.app.newGame(T ? { name, color, color2, emblem, seed: `${any(SEEDS)} ${any(SEEDS)} ${Math.floor(Math.random() * 90 + 10)}`, ...T.cfg, tale: T.id } : { ...c, tale: '', seed })); }
  /** Cover the swap between worlds with a short curtain. */
  go(fn, er) { const v = $('#veil'); v.innerHTML = '<p>正在展开地图</p>'; v.classList.add('on'); setTimeout(() => { try { fn(); this.el.hidden = true; this.app.hadGame = true; } catch (e) { console.error(e); if (er) { er.hidden = false; er.textContent = '这个存档打不开。'; } else { this.open('home'); } } setTimeout(() => v.classList.remove('on'), 120); }, 420); }
}
