// Gentle advice. Each tip appears once, only when it is useful, and never blocks play.
import { Eco, Dip } from '../core/game.js';
const touch = () => matchMedia('(pointer: coarse)').matches;
const TIPS = [
  { id: 'hello', when: g => g.s.turn <= 2 && !g.me.res, t: '你的第一个聚落', x: () => (touch() ? '拖动看四周，双指捏合缩放，双指扭转旋转桌面。' : '拖动看四周，滚轮缩放，按住右键拖动可旋转桌面。') + ' 一切都会自动运转，想管的时候再管。' },
  { id: 'research', when: g => !g.me.res && g.s.turn <= 3, t: '选一项科技来研究', x: '每项发现都会改变城镇的样子和能力。第一次选哪个都不会错。', go: 'open:tech', l: '选择科技' },
  { id: 'explore', when: (g, a) => a.sel && a.sel.k === 'army' && g.s.armies[a.sel.id] && g.s.armies[a.sel.id].k === 'explorer', t: '探明地图', x: '羊皮纸色的地方没人去过。点任意格子，探险者会自己找路；也可以让他们自动探索。' },
  { id: 'settle', when: g => g.me.charters > 0 && g.s.turn >= 2 && g.anySite(), t: '开拓者准备好了', x: '早点建第二座城，后面都会更轻松。金色格子是议会推荐的好地方。', go: 'startsettle', l: '选个地方' },
  { id: 'endturn', when: g => g.s.turn === 1 && g.pending().length === 0, t: '现在没别的事了', x: '准备好就结束回合。右下角的大按钮总会告诉你下一步做什么。' },
  { id: 'focus', when: (g, a) => a.sel && a.sel.k === 'city' && g.s.turn > 2, t: '给城市定个方向', x: '七个小图标决定城市往哪边发展，建筑和耕地会自动跟着变。' },
  { id: 'village', when: g => g.s.villages.some(v => v.met >> g.pl & 1 && v.join < 0 && v.fr[g.pl] === undefined) && g.s.turn > 5, t: '附近有个自由村落', x: '在地图上点它，可以送礼。朋友会把手艺分享给你所有的城市，老朋友将来还可能加入你。' },
  { id: 'aim', when: g => g.me.aim && g.s.turn - g.me.aim.from > 1, t: '给自己找个目标', x: '旗帜下面的小卡片显示进度。目标没有期限，奖励永久有效。' },
  { id: 'season', when: g => g.s.turn > 3 && !g.s.villages.some(v => v.met >> g.pl & 1 && !v.fr[g.pl] && v.join < 0), t: '四季轮转', x: '每个季节都有一点小加成，资源栏旁的小图标会告诉你是什么。菜单里可以固定你最喜欢的季节外观。' },
  { id: 'trad', when: g => g.me.picks > 0, t: '新传统正在扎根', x: '传统永久有效，不用维护。挑一个像你们的就好。', go: 'open:culture', l: '选一项传统' },
  { id: 'gov', when: g => g.me.gov === 'council' && g.s.turn > 14 && (g.me.tech.masonry || g.me.tech.mysticism || g.me.tech.currency), t: '新的治理方式', x: '你懂得够多了，可以告别村议会。以后还能再换。', go: 'open:culture', l: '查看政体' },
  { id: 'met', when: g => g.s.civs.some((c, i) => i !== g.pl && Dip.dip(g, g.pl, i).met) && g.s.turn > 4, t: '你有邻居了', x: '外交面板会写清他们喜欢或讨厌你的原因，以及他们会答应哪些提议。', go: 'open:diplomacy', l: '去打个招呼' },
  { id: 'gold', when: g => g.me.gold > 160 && g.s.turn > 10, t: '金币是用来花的', x: '可以让项目立刻完工、再建一座城，或者在城市面板里资助全国。', go: 'open:empire', l: '看看怎么花' },
  { id: 'wonder', when: g => Eco.citiesOf(g, g.pl).some(c => c.pop > 5) && !g.me.wonders.length && (g.me.tech.masonry || g.me.tech.mysticism), t: '想得更大些', x: '奇观单独占一格，全世界只能建一座。在城市的建造清单里选一座吧。' },
  { id: 'war', when: g => g.s.civs.some((c, i) => i !== g.pl && c.alive && Dip.dip(g, g.pl, i).war), t: '战争来了', x: '城市会自己防守。造两三种不同的部队，合成一支军队，出手前先看看胜算。' },
  { id: 'auto', when: g => g.s.turn > 24, t: '歇一会儿', x: '“自动”按钮让回合自己往下走，有事时会停下。按 H 隐藏界面，安心看风景。' },
];
export function tipFor(g, app) { for (const t of TIPS) if (!g.s.tips[t.id] && t.when(g, app)) return { ...t, x: typeof t.x === 'function' ? t.x() : t.x }; return null; }
