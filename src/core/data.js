// All tunable content lives here: resources, technologies, buildings, wonders, policies, peoples and pacing.
// `fx` keys are summed across everything a civilization owns — see civFx() in economy.js.

export const RESOURCES = ['food', 'prod', 'gold', 'sci', 'cul'];
export const RES_NAME = { food: '食物', prod: '产能', gold: '金币', sci: '科技', cul: '文化' };
export const ERAS = ['远古时代', '中世纪', '工业时代', '现代'];
export const BRANCHES = [
  { id: 'agri', name: '农业与民生' }, { id: 'eng', name: '工艺与建造' }, { id: 'mil', name: '军事与防御' },
  { id: 'com', name: '贸易与探索' }, { id: 'sci', name: '思想与文化' },
];

export const MODES = {
  quick: { name: '快速文明', desc: '20～30 分钟。世界小巧，时代更替很快。推荐第一局选它。', W: 24, H: 18, pace: 0.62, turns: 90, rivals: 3, season: 6, villages: 4 },
  standard: { name: '标准文明', desc: '30～60 分钟。有足够空间慢慢外交、竞争和谋划。', W: 28, H: 21, pace: 1, turns: 140, rivals: 4, season: 8, villages: 5 },
  sandbox: { name: '无尽沙盒', desc: '没有目标，没有期限。随心所欲塑造世界。', W: 28, H: 21, pace: 0.8, turns: 0, rivals: 4, season: 8, villages: 5 },
};
export const DIFFICULTY = {
  relaxed: { name: '轻松', desc: '邻居友好，不会主动对你宣战。适合新手。', ai: 0.72, war: 0, player: 1.12, defend: 1.4 },
  balanced: { name: '均衡', desc: '真正的对手，公平竞争，失误也能挽回。', ai: 0.95, war: 0.5, player: 1, defend: 1.15 },
  strategic: { name: '策略', desc: '邻国野心勃勃，会盯上你的弱点。', ai: 1.2, war: 1, player: 1, defend: 1 },
};
export const ADVANTAGES = {
  fertile: { name: '沃土', desc: '开局掌握农业，首都人口更多。' },
  sailors: { name: '天生水手', desc: '开局掌握航海。海面地块金币 +1。' },
  scholars: { name: '文字守护者', desc: '开局掌握文字，首都科技 +2。' },
  treasury: { name: '祖传宝库', desc: '开局多 120 金币。' },
  veterans: { name: '山地老兵', desc: '开局掌握箭术，并多一支军队。' },
  wayfarers: { name: '远行者', desc: '开局多一名探险者，已知地图更大。' },
};

const T = (id, name, era, branch, cost, any, world, gain, fx = {}) => ({ id, name, era, branch, cost, any, world, gain, fx });
/** `any`: at least one of these must be known first. An empty list means it can be studied straight away. */
export const TECHS = [
  T('farming', '农业', 0, 'agri', 20, [], '犁好的田地在城镇四周铺开。', '农田（食物 +1）', {}),
  T('herding', '畜牧', 0, 'agri', 24, [], '草地上出现了羊群和围栏。', '牧场（食物 +1，产能 +1）', {}),
  T('mining', '采矿', 0, 'eng', 22, [], '矿工在山丘里挖出了坑道。', '矿场（丘陵产能 +2）', {}),
  T('masonry', '石工', 0, 'eng', 36, ['mining'], '石头取代了木头，可以筑起城墙。', '城墙、石屋', {}),
  T('archery', '箭术', 0, 'mil', 24, [], '弓箭手加入了你的军队。', '弓箭手', {}),
  T('bronze', '青铜', 0, 'mil', 34, ['mining', 'archery'], '步兵拿起了青铜兵器。', '步兵更强', { inf: 5 }),
  T('sailing', '航海', 0, 'com', 24, [], '小船第一次离开了岸边。', '港口、渔业、舰队；军队可渡浅海', {}),
  T('currency', '货币', 0, 'com', 36, [], '市集摊位挤满了广场。', '市场，贸易路线 +1', { routes: 1 }),
  T('mysticism', '神秘主义', 0, 'sci', 22, [], '神庙在城镇中心立起。', '神庙', {}),
  T('writing', '文字', 0, 'sci', 28, [], '抄写员聚在最早的图书馆里。', '图书馆', {}),

  T('irrigation', '灌溉', 1, 'agri', 62, ['farming'], '水渠引来清水，田野一片深绿。', '农田食物 +1，水渠', { farmF: 1 }),
  T('rotation', '轮作', 1, 'agri', 78, ['farming', 'herding'], '风车在金色麦田上转动。', '风车，农田和牧场产能 +1', { farmP: 1, pastP: 1 }),
  T('engineering', '工程', 1, 'eng', 66, ['masonry'], '石桥跨过河流，道路铺上了石板。', '公共浴场、桥梁、铺装路，改良更快', { works: 1 }),
  T('architecture', '建筑学', 1, 'eng', 92, ['masonry', 'mysticism'], '瓦顶、尖塔和城堡主楼。', '城堡，建筑便宜 10%', { build: 10 }),
  T('horsemanship', '骑术', 1, 'mil', 64, ['herding', 'bronze'], '骑手在边境巡逻。', '骑兵', { cav: 0 }),
  T('siegecraft', '攻城术', 1, 'mil', 84, ['bronze', 'masonry'], '攻城器械从工坊里缓缓推出。', '攻城部队，弓箭手更强', { arc: 5 }),
  T('cartography', '制图学', 1, 'com', 70, ['sailing'], '高桅大船驶过远洋。', '远洋航行，舰队更强，显示海岸', { nav: 6 }),
  T('guilds', '行会', 1, 'com', 88, ['currency'], '行会大厅挂起了各自的旗帜。', '行会大厅、奇观“月桥”，贸易路线 +1', { routes: 1 }),
  T('philosophy', '哲学', 1, 'sci', 72, ['mysticism', 'writing'], '市民在露天剧场里辩论。', '剧场、共和国', {}),
  T('printing', '印刷', 1, 'sci', 96, ['writing', 'philosophy'], '大学敲响了钟声。', '大学', {}),

  T('medicine', '医学', 2, 'agri', 170, ['irrigation', 'printing'], '医院和花园出现，城镇迅速扩大。', '医院、奇观“万物园”，城市增长快 15%', { growth: 15 }),
  T('industry', '工业化', 2, 'eng', 180, ['architecture', 'guilds', 'engineering'], '工坊变成工厂，烟囱冒起了烟。', '工厂，矿场产能 +2', { mineP: 2 }),
  T('railways', '铁路', 2, 'eng', 205, ['industry'], '火车喷着蒸汽往来于城市之间。', '铁路、火车站', { works: 1 }),
  T('gunpowder', '火药', 2, 'mil', 175, ['siegecraft', 'horsemanship'], '长矛让位给火枪与火炮。', '全军换代升级', { inf: 12, arc: 10, cav: 10, sie: 10 }),
  T('steamships', '蒸汽舰队', 2, 'mil', 190, ['cartography', 'industry'], '铁船和烟囱挤满了港口。', '船坞、铁甲舰队', { nav: 14 }),
  T('banking', '银行业', 2, 'com', 180, ['guilds', 'printing'], '大理石银行排列在大道两旁。', '银行，贸易路线 +1', { routes: 1 }),
  T('method', '科学方法', 2, 'sci', 195, ['printing', 'medicine'], '博物馆开放，天文台凝望夜空。', '博物馆，大学科技 +2', { uniS: 2 }),

  T('biotech', '生物技术', 3, 'agri', 360, ['medicine'], '城郊的温室在夜里发着光。', '温室，农田食物 +1', { farmF: 1 }),
  T('ecology', '可再生能源', 3, 'agri', 380, ['electricity', 'biotech'], '白色风机转动，公园重回城市。', '风电场，森林文化 +1', { forC: 1 }),
  T('electricity', '电力', 3, 'eng', 340, ['industry', 'method'], '你的城市点亮了黑夜。', '发电站，每城产能 +2', { cP: 2 }),
  T('steel', '钢结构', 3, 'eng', 390, ['railways', 'electricity'], '高楼从旧屋顶之上升起。', '高楼区，建筑便宜 10%', { build: 10 }),
  T('mechanization', '机械化', 3, 'mil', 400, ['gunpowder', 'steamships'], '引擎取代了战场上的马匹。', '机械化部队，现代舰队', { inf: 12, arc: 10, nav: 12 }),
  T('markets', '全球市场', 3, 'com', 370, ['banking'], '集装箱船和玻璃交易大厅。', '交易所，每条贸易路线金币 +3', { tradeG: 3 }),
  T('aviation', '航空', 3, 'com', 410, ['electricity', 'mechanization', 'markets'], '飞机划过天空。', '机场，空中支援（军队强度 +15%）', { atk: 15, def: 15 }),
  T('computing', '计算机', 3, 'sci', 420, ['electricity', 'method'], '科研园区昼夜嗡嗡作响。', '科研园区', {}),
  T('spaceflight', '航天', 3, 'sci', 520, ['computing', 'aviation'], '一座发射塔拔地而起。', '奇观“星际远航”', {}),
];
export const TECH = Object.fromEntries(TECHS.map(t => [t.id, t]));

const B = (id, name, tech, cost, y, tags, desc, extra = {}) => ({ id, name, tech, cost, y, tags, desc, ...extra });
/** y = flat [food, production, gold, science, culture] per turn. */
export const BUILDINGS = [
  B('granary', '粮仓', 'farming', 26, [2, 0, 0, 0, 0], ['agri'], '存下收成，城镇才能长大。'),
  B('workshop', '工坊', 'mining', 34, [0, 2, 0, 0, 0], ['ind'], '铁匠和木匠让每个项目都更快。'),
  B('temple', '神庙', 'mysticism', 30, [0, 0, 0, 0, 3], ['cul'], '城镇中心的一处安静角落。'),
  B('library', '图书馆', 'writing', 34, [0, 0, 0, 3, 0], ['sci'], '留住的知识会成倍增长。'),
  B('market', '市场', 'currency', 34, [0, 0, 3, 0, 0], ['com'], '摊位、凉棚和划算的买卖。'),
  B('barracks', '兵营', 'bronze', 34, [0, 0, 0, 0, 0], ['mil'], '在这里组建的部队便宜 25%，并自带经验。'),
  B('walls', '城墙', 'masonry', 38, [0, 0, 0, 0, 0], ['mil', 'def'], '石砌城墙。城防 +12。'),
  B('port', '港口', 'sailing', 38, [1, 0, 3, 0, 0], ['com', 'agri'], '码头与渔船，可走海上贸易。', { coast: 1 }),
  B('aqueduct', '水渠', 'irrigation', 62, [3, 0, 0, 0, 0], ['agri'], '为成长中的城市送来清水。'),
  B('windmill', '风车', 'rotation', 62, [2, 2, 0, 0, 0], ['agri', 'ind'], '磨谷、提水，还很好看。'),
  B('bathhouse', '公共浴场', 'engineering', 64, [2, 0, 0, 0, 3], ['agri', 'cul'], '热水、蒸汽和全城的新闻。'),
  B('theatre', '剧场', 'philosophy', 64, [0, 0, 0, 0, 5], ['cul'], '一次把故事讲给一千个人听。'),
  B('guildhall', '行会大厅', 'guilds', 78, [0, 2, 4, 0, 0], ['com', 'ind'], '各行手艺汇聚在同一个高屋顶下。'),
  B('university', '大学', 'printing', 88, [0, 0, 0, 6, 0], ['sci'], '庭院里满是争论声。'),
  B('castle', '城堡', 'architecture', 92, [0, 0, 0, 0, 2], ['mil', 'def', 'cul'], '屋顶之上的主楼。城防 +16。'),
  B('bank', '银行', 'banking', 135, [0, 0, 8, 0, 0], ['com'], '把积蓄变成船只与街道。'),
  B('hospital', '医院', 'medicine', 135, [6, 0, 0, 0, 0], ['agri'], '寿命更长，家庭更大。'),
  B('factory', '工厂', 'industry', 145, [0, 9, 0, 0, 0], ['ind'], '砖砌厂房和高高的烟囱。'),
  B('station', '火车站', 'railways', 140, [0, 4, 4, 0, 0], ['com', 'ind'], '照着时刻表运转的世界。'),
  B('shipyard', '船坞', 'steamships', 140, [0, 5, 5, 0, 0], ['com', 'ind'], '起重机、铆钉和等着下水的船。只能建在沿海城市。', { coast: 1 }),
  B('museum', '博物馆', 'method', 145, [0, 0, 0, 2, 7], ['cul', 'sci'], '你们的过往，都在玻璃柜里。'),
  B('power', '发电站', 'electricity', 215, [0, 11, 0, 2, 0], ['ind'], '每扇窗都亮着灯。'),
  B('glasshouse', '温室', 'biotech', 210, [10, 0, 0, 2, 0], ['agri'], '四季都有收成。'),
  B('windfarm', '风电场', 'ecology', 215, [0, 7, 0, 0, 5], ['ind', 'cul'], '山脊上的清洁电力。'),
  B('tower', '高楼区', 'steel', 235, [0, 0, 7, 0, 7], ['cul', 'com'], '一道属于自己的天际线。'),
  B('exchange', '交易所', 'markets', 225, [0, 0, 14, 0, 0], ['com'], '五大洲的行情都在这里。'),
  B('airport', '机场', 'aviation', 235, [0, 0, 9, 0, 5], ['com', 'mil'], '空中贸易路线。'),
  B('lab', '科研园区', 'computing', 235, [0, 0, 0, 15, 0], ['sci'], '问题越来越难，也越来越好。'),
];
/** The turning year. Every season brings one small gift and never a penalty. `fx` adds to all cities, in percent. */
export const SEASONS = [
  { id: 'spring', name: '春', fx: [8, 0, 0, 0, 0], desc: '幼苗和羊羔。每座城食物 +8%。' },
  { id: 'summer', name: '夏', fx: [0, 8, 0, 0, 0], desc: '白昼漫长，正好建设。每座城产能 +8%。' },
  { id: 'autumn', name: '秋', fx: [0, 0, 8, 0, 0], desc: '丰收集市。每座城金币 +8%。' },
  { id: 'winter', name: '冬', fx: [0, 0, 0, 8, 8], desc: '灯下的长夜。每座城科技和文化 +8%。' },
];
/** Free villages: small independent peoples. Friendship brings a lasting gift; old friends may be invited to join. */
export const VILLAGES = {
  reed: { name: '割苇人', fx: { cF: 1 }, gift: '每座城食物 +1', x: '他们住在高脚屋里，熟悉每一种鱼的脾气。' },
  hill: { name: '石雕匠', fx: { build: 8 }, gift: '建筑便宜 8%', x: '他们的门槛刻着花纹，勺子也是。' },
  loom: { name: '织布人', fx: { cG: 1 }, gift: '每座城金币 +1', x: '听织机的声音就能知道现在几点。' },
  star: { name: '观星者', fx: { cS: 1 }, gift: '每座城科技 +1', x: '他们早上睡觉，为月亮争论不休。' },
  song: { name: '歌者', fx: { cC: 1 }, gift: '每座城文化 +1', x: '这里的事，能唱的绝不用说。' },
  horse: { name: '牧马人', fx: { army: 15 }, gift: '军队便宜 15%', x: '这里的孩子还没走稳就会骑马。' },
  herb: { name: '医者', fx: { growth: 12 }, gift: '城市增长快 12%', x: '每个屋檐下都挂着晾干的草叶。' },
  forge: { name: '铁匠', fx: { cP: 1 }, gift: '每座城产能 +1', x: '只有吃晚饭时，锤声才会停。' },
};
export const VILLAGE_NAMES = ['苇荡村', '蛾谷', '红隼村', '九井村', '琴师憩', '杜松口', '烟水村', '枭丘', '卵石渡', '松尾村', '酸模村', '脂绿村', '荆门村', '三灯村', '鹪歌村', '槲寄村'];
/** Ongoing works: what a city does with spare hands. Any city can switch to one at any time. */
export const WORKS = {
  fair: { name: '城镇集市', desc: '把这里一半的产能换成金币。', to: 2, f: 0.5, m: 'stall' },
  study: { name: '公开讲学', desc: '把这里四成的产能换成科技。', to: 3, f: 0.4, m: 'library' },
  festival: { name: '节庆', desc: '把这里四成的产能换成文化。', to: 4, f: 0.4, m: 'theatre' },
  kitchens: { name: '公共食堂', desc: '把这里一半的产能换成食物，城市长得更快。', to: 0, f: 0.5, m: 'granary' },
};
/** A people can hold this many traditions, so each choice says something about them. */
export const TRAD_MAX = 8;
export const BLD = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

export const WONDERS = [
  { id: 'circle', name: '四季石环', tech: 'mysticism', cost: 75, y: [0, 0, 0, 0, 4], fx: { cul: 8 }, desc: '能捕捉冬至夏至的立石。全国文化 +8%。' },
  { id: 'windharp', name: '风之竖琴', tech: 'herding', cost: 80, y: [1, 0, 0, 0, 3], fx: { growth: 8 }, desc: '光秃山丘上的高弦，由天气调音。城市增长快 8%。' },
  { id: 'skystair', name: '天梯', tech: 'masonry', cost: 95, y: [0, 2, 0, 0, 3], fx: { build: 12 }, desc: '一座阶梯金字塔。建筑便宜 12%。' },
  { id: 'guardian', name: '青铜守护者', tech: 'bronze', cost: 120, y: [0, 0, 2, 0, 3], fx: { def: 20 }, desc: '守望的巨像。防守的军队和城市 +20%。' },
  { id: 'terraces', name: '空中梯园', tech: 'irrigation', cost: 150, y: [5, 0, 0, 0, 5], fx: { growth: 15 }, desc: '半空中的花园。城市增长快 15%。' },
  { id: 'beacon', name: '深海灯塔', tech: 'cartography', cost: 165, y: [0, 0, 6, 0, 3], fx: { tradeG: 2, routes: 1 }, coast: 1, desc: '船只靠它辨认方向。贸易路线 +1，每条金币 +2。' },
  { id: 'moonbridge', name: '月桥', tech: 'guilds', cost: 165, y: [0, 2, 5, 0, 4], fx: { routes: 1, gold: 6 }, desc: '桥与倒影合成一轮满月，桥上店铺通宵不打烊。贸易路线 +1，全国金币 +6%。' },
  { id: 'orrery', name: '大天象仪', tech: 'philosophy', cost: 175, y: [0, 0, 0, 7, 3], fx: { sci: 8 }, desc: '黄铜铸成的星空，由志愿者上发条。全国科技 +8%。' },
  { id: 'cathedral', name: '光之大教堂', tech: 'architecture', cost: 200, y: [0, 0, 0, 0, 10], fx: { cul: 12 }, desc: '彩色玻璃与石头花边。全国文化 +12%。' },
  { id: 'hall', name: '万卷堂', tech: 'printing', cost: 200, y: [0, 0, 0, 10, 2], fx: { sci: 12 }, desc: '每本书都有一份抄本。全国科技 +12%。' },
  { id: 'glass', name: '玻璃博览馆', tech: 'industry', cost: 330, y: [0, 8, 8, 0, 6], fx: { prod: 8 }, desc: '一个屋檐下的钢铁时代。全国产能 +8%。' },
  { id: 'eden', name: '万物园', tech: 'medicine', cost: 330, y: [8, 0, 0, 6, 5], fx: { growth: 10, food: 6 }, desc: '世界各地的种子，在玻璃穹顶下一起过冬。城市增长快 10%，全国食物 +6%。' },
  { id: 'forum', name: '世界论坛', tech: 'banking', cost: 360, y: [0, 0, 6, 0, 10], fx: { rel: 20 }, desc: '一张坐得下所有人的长桌。所有关系 +20。' },
  { id: 'spire', name: '铁塔', tech: 'steel', cost: 520, y: [0, 0, 8, 0, 18], fx: { cul: 15 }, desc: '钢铁织成的花边，几里外都看得见。全国文化 +15%。' },
  { id: 'wheel', name: '大摩天轮', tech: 'electricity', cost: 480, y: [0, 0, 14, 0, 8], fx: { gold: 10 }, desc: '它哪儿也不去，转得很慢，却总有人排队。全国金币 +10%。' },
  { id: 'orchard', name: '果园塔', tech: 'biotech', cost: 560, y: [14, 0, 0, 0, 10], fx: { food: 12 }, desc: '四十层楼的苹果树。全国食物 +12%。' },
  { id: 'voyage', name: '星际远航', tech: 'spaceflight', cost: 760, y: [0, 0, 0, 20, 10], fx: {}, desc: '驶向下一条地平线的船。建成即达成科学胜利。' },
];
export const WON = Object.fromEntries(WONDERS.map(w => [w.id, w]));

export const FOCI = {
  balanced: { name: '均衡发展', short: '均衡', w: [1, 1, 0.9, 0.9, 0.9], boost: [6, 6, 6, 6, 6], tags: {}, desc: '样样都来一点。所有产出 +6%。' },
  agri: { name: '农业中心', short: '农业', w: [2, 0.8, 0.6, 0.6, 0.6], boost: [30, 0, 0, 0, 0], tags: { agri: 2.4 }, desc: '食物 +30%。城市增长很快。' },
  com: { name: '商业城市', short: '商业', w: [0.9, 0.8, 2, 0.7, 0.6], boost: [0, 0, 30, 0, 0], tags: { com: 2.4 }, desc: '金币 +30%。偏爱海岸和贸易。' },
  sci: { name: '科学中心', short: '科技', w: [0.95, 0.8, 0.6, 2, 0.7], boost: [0, 0, 0, 30, 0], tags: { sci: 2.4 }, desc: '科技 +30%。优先建造学府。' },
  mil: { name: '军事要塞', short: '军事', w: [0.95, 1.6, 0.7, 0.5, 0.5], boost: [0, 12, 0, 0, 0], tags: { mil: 2.2, def: 1.5, ind: 1.2 }, desc: '产能 +12%，军队便宜 25%，防御 +50%。' },
  cul: { name: '文化之都', short: '文化', w: [0.95, 0.8, 0.7, 0.7, 2], boost: [0, 0, 0, 0, 30], tags: { cul: 2.4 }, desc: '文化 +30%。边界扩张更快。' },
  ind: { name: '工业中心', short: '工业', w: [0.95, 2, 0.6, 0.6, 0.5], boost: [0, 30, 0, 0, 0], tags: { ind: 2.4 }, desc: '产能 +30%。最适合造奇观。' },
};

export const GOVERNMENTS = [
  { id: 'council', name: '村议会', tech: null, fx: { cF: 1 }, desc: '每座城食物 +1。' },
  { id: 'crown', name: '君主制', tech: 'masonry', fx: { capAll: 15, atk: 8, def: 8 }, desc: '首都全部产出 +15%，军队 +8%。' },
  { id: 'temple', name: '神权', tech: 'mysticism', fx: { cul: 15, border: 25 }, desc: '文化 +15%，边界扩张快 25%。' },
  { id: 'league', name: '商业联盟', tech: 'currency', fx: { gold: 15, routes: 1 }, desc: '金币 +15%，贸易路线 +1。' },
  { id: 'republic', name: '共和国', tech: 'philosophy', fx: { sci: 15, cul: 8 }, desc: '科技 +15%，文化 +8%。' },
  { id: 'free', name: '自由城邦制', tech: 'guilds', fx: { cP: 1, cG: 2, cC: 1 }, desc: '每座城产能 +1、金币 +2、文化 +1。城市多时最好。' },
  { id: 'union', name: '工业联盟', tech: 'industry', fx: { prod: 20, build: 10 }, desc: '产能 +20%，建筑便宜 10%。' },
  { id: 'democracy', name: '民主制', tech: 'method', fx: { food: 8, prod: 8, gold: 8, sci: 8, cul: 8, rel: 10 }, desc: '所有产出 +8%，关系 +10。' },
];
export const GOV = Object.fromEntries(GOVERNMENTS.map(g => [g.id, g]));

export const TRADITIONS = [
  { id: 'soil', name: '大地守护者', kind: 'agri', fx: { farmF: 1 }, desc: '每块农田食物 +1。' },
  { id: 'salt', name: '盐与帆', kind: 'com', fx: { seaG: 1 }, desc: '耕种的海面金币 +1。' },
  { id: 'stone', name: '山之子', kind: 'ind', fx: { mineP: 1, mountS: 1 }, desc: '矿场产能 +1，境内山脉科技 +1。' },
  { id: 'woods', name: '森林之民', kind: 'cul', fx: { forC: 1 }, desc: '耕种的森林文化 +1。' },
  { id: 'schools', name: '开放学堂', kind: 'sci', fx: { cS: 2 }, desc: '每座城科技 +2。' },
  { id: 'songs', name: '歌谣与故事', kind: 'cul', fx: { cC: 2 }, desc: '每座城文化 +2。' },
  { id: 'caravans', name: '长途商队', kind: 'com', fx: { tradeG: 2, routes: 1 }, desc: '贸易路线 +1，每条金币 +2。' },
  { id: 'pioneers', name: '拓荒精神', kind: 'wide', fx: { settle: 40, newPop: 1 }, desc: '开拓者便宜 40%，新城人口更多。' },
  { id: 'shields', name: '盾墙', kind: 'mil', fx: { def: 25 }, desc: '防守的军队和城市 +25%。' },
  { id: 'banners', name: '旌旗之路', kind: 'mil', fx: { atk: 15, army: 20 }, desc: '进攻 +15%，军队便宜 20%。' },
  { id: 'masons', name: '石匠大师', kind: 'ind', fx: { build: 15 }, desc: '建筑便宜 15%。' },
  { id: 'gates', name: '敞开的城门', kind: 'dip', fx: { rel: 15 }, desc: '所有关系 +15。' },
  { id: 'harvest', name: '丰收节', kind: 'agri', fx: { growth: 20 }, desc: '城市增长快 20%。' },
  { id: 'monuments', name: '石中之梦', kind: 'cul', fx: { wonder: 25 }, desc: '奇观便宜 25%。' },
  { id: 'shining', name: '一城独耀', kind: 'tall', fx: { capAll: 25 }, desc: '首都全部产出 +25%。适合小国。' },
  { id: 'lamps', name: '不灭的灯火', kind: 'sci', fx: { sci: 6, cul: 6 }, desc: '全国科技和文化 +6%。' },
  { id: 'kitchen', name: '百家灶台', kind: 'agri', fx: { cF: 2 }, desc: '每座城食物 +2。' },
  { id: 'nightmarket', name: '灯下夜市', kind: 'com', fx: { gold: 12 }, desc: '全国金币 +12%。' },
  { id: 'horizons', name: '远方地平线', kind: 'wide', fx: { cG: 1, cP: 1 }, desc: '每座城金币 +1、产能 +1。' },
];
export const TRAD = Object.fromEntries(TRADITIONS.map(t => [t.id, t]));

/** Companies: up to four combine into one army. `stat` names the fx key that improves them. */
export const COMPANIES = {
  inf: { name: '步兵', tech: null, cost: 26, power: 10, mp: 2, desc: '到哪都稳当，最擅长防守。', tiers: ['部落战士', '青铜矛兵', '火枪手', '步枪兵'] },
  arc: { name: '弓箭手', tech: 'archery', cost: 28, power: 9, mp: 2, desc: '先手射击，进攻时少受三分之一伤害。', tiers: ['弓箭手', '弩手', '散兵', '机枪手'] },
  cav: { name: '骑兵', tech: 'horsemanship', cost: 44, power: 15, mp: 4, desc: '速度快，在开阔地更强。', tiers: ['骑手', '枪骑兵', '龙骑兵', '龙骑兵'] },
  sie: { name: '攻城部队', tech: 'siegecraft', cost: 52, power: 9, mp: 2, desc: '对城市有三倍强度。', tiers: ['投石机', '投石机', '加农炮', '重炮'] },
  nav: { name: '舰队', tech: 'sailing', cost: 40, power: 12, mp: 4, naval: 1, desc: '控制海岸，可炮击岸上目标。', tiers: ['桨帆船', '卡拉维尔帆船', '铁甲舰', '巡洋舰'] },
  mec: { name: '机械化部队', tech: 'mechanization', cost: 170, power: 48, mp: 4, desc: '现代战争的矛头。', tiers: ['坦克', '坦克', '坦克', '坦克'] },
};

export const PEOPLES = [
  { id: 'vellmar', name: '维尔玛', leader: '奥莉安·维尔', color: '#1f9e8f', color2: '#ffe9b8', emblem: 'sail', trait: '商人', desc: '热爱和平的商人，对伙伴很大方。', w: { food: 1, prod: 0.9, gold: 1.6, sci: 0.9, cul: 0.9 }, war: 0.15, expand: 0.9, trade: 1.6, army: 0.6, base: 18, gov: ['league', 'free', 'democracy'], tech: { com: 1.7, agri: 1.1, mil: 0.5 }, focus: ['com', 'agri', 'com', 'cul'], cities: ['维尔玛', '盐沼城', '奥林码头', '潮水镇', '灯笼港', '珍珠街', '西北风城', '哈罗门'] },
  { id: 'korrund', name: '科伦德', leader: '守望者瑟雷斯', color: '#b8392f', color2: '#f3dcc0', emblem: 'tower', trait: '扩张者', desc: '骄傲尚武，尊重强者。', w: { food: 1.1, prod: 1.5, gold: 0.9, sci: 0.8, cul: 0.7 }, war: 1, expand: 1.4, trade: 0.7, army: 1.6, base: -6, gov: ['crown', 'union'], tech: { mil: 1.7, eng: 1.3, sci: 0.7 }, focus: ['ind', 'mil', 'agri', 'ind'], cities: ['科伦德', '铁泽', '哈斯克', '赤望', '暗沼城', '瓦里克', '石盔城', '格雷尔'] },
  { id: 'ilmara', name: '伊尔玛拉', leader: '档案官塞尔', color: '#6a57b8', color2: '#f1ecff', emblem: 'star', trait: '学者', desc: '好奇而冷静，愿用知识换和平。', w: { food: 1, prod: 0.9, gold: 0.9, sci: 1.7, cul: 1.1 }, war: 0.15, expand: 0.8, trade: 1.1, army: 0.7, base: 10, gov: ['republic', 'democracy'], tech: { sci: 1.8, eng: 1.1, mil: 0.6 }, focus: ['sci', 'agri', 'sci', 'cul'], cities: ['伊尔玛拉', '羽笔港', '星辉城', '流明城', '远见城', '烛芯镇', '天象城', '暮星城'] },
  { id: 'highfold', name: '高褶', leader: '玛伦女王', color: '#4d6b86', color2: '#eef4f7', emblem: 'peak', trait: '隐居者', desc: '守着自己的山谷，不喜欢被挤。', w: { food: 1.1, prod: 1.1, gold: 0.8, sci: 1, cul: 1.3 }, war: 0.35, expand: 0.6, trade: 0.5, army: 1.1, base: -4, gov: ['temple', 'crown'], tech: { eng: 1.5, agri: 1.2, com: 0.6 }, focus: ['cul', 'ind', 'agri', 'mil'], cities: ['高褶', '雪门', '石冢', '鹰巢城', '冬厅', '灰水城', '飞燕镇', '霜岛城'] },
  { id: 'sunmere', name: '桑梅尔', leader: '特使塔维', color: '#d08a1d', color2: '#fff3d0', emblem: 'sun', trait: '机会主义者', desc: '魅力十足，总站在赢家一边。', w: { food: 1, prod: 1, gold: 1.2, sci: 1, cul: 1.2 }, war: 0.6, expand: 1.1, trade: 1.2, army: 1, base: 6, gov: ['free', 'republic', 'democracy'], tech: { com: 1.2, sci: 1.2, mil: 1.1 }, focus: ['com', 'cul', 'agri', 'sci'], cities: ['桑梅尔', '金杖城', '翠鸟城', '琥珀镇', '海阳城', '黎明角', '黄晶城', '日安城'] },
  { id: 'wenlow', name: '温洛', leader: '布莱肯嬷嬷', color: '#6f8f2f', color2: '#f6f1d2', emblem: 'leaf', trait: '田园', desc: '农夫与养蜂人。不易动怒，也不易忘记。', w: { food: 1.7, prod: 1, gold: 0.9, sci: 0.8, cul: 1.1 }, war: 0.2, expand: 1.2, trade: 1.1, army: 0.8, base: 14, gov: ['temple', 'republic', 'union'], tech: { agri: 1.8, eng: 1, mil: 0.6 }, focus: ['agri', 'cul', 'agri', 'com'], cities: ['温洛', '蜜田', '丘草镇', '苜蓿尾', '干草镇', '苔门', '蕨丘', '苹果镇'] },
  { id: 'ondara', name: '昂达拉', leader: '伊舍船长', color: '#2b86a8', color2: '#f0f8f6', emblem: 'wave', trait: '航海者', desc: '闲不住的水手，每个地方都有故事。', w: { food: 1, prod: 1, gold: 1.4, sci: 1.1, cul: 1 }, war: 0.45, expand: 1.3, trade: 1.5, army: 0.9, base: 6, gov: ['free', 'league', 'republic'], tech: { com: 1.8, sci: 1, mil: 0.9 }, focus: ['com', 'agri', 'sci', 'com'], cities: ['昂达拉', '鸥岩', '远港', '珊瑚阶', '浪花城', '锚湾', '海藻湾', '长滩'] },
  { id: 'caldrith', name: '卡德里斯', leader: '奥特工头', color: '#8a5230', color2: '#f7e6cf', emblem: 'moon', trait: '发明家', desc: '整夜干活的能工巧匠，为机器自豪。', w: { food: 0.9, prod: 1.6, gold: 1, sci: 1.3, cul: 0.7 }, war: 0.4, expand: 0.9, trade: 1, army: 0.9, base: 2, gov: ['union', 'republic', 'crown'], tech: { eng: 1.8, sci: 1.2, mil: 0.9 }, focus: ['ind', 'sci', 'ind', 'agri'], cities: ['卡德里斯', '齿轮镇', '余烬城', '灯匠镇', '风箱城', '夜炉城', '火绒镇', '冷铁城'] },
  { id: 'tamarik', name: '塔玛里克', leader: '织梦者莎希', color: '#c0603a', color2: '#fdeecb', emblem: 'crown', trait: '好客', desc: '绿洲间的商队与说书人。先请你喝茶，再谈正事。', w: { food: 1, prod: 0.9, gold: 1.3, sci: 1, cul: 1.5 }, war: 0.25, expand: 1, trade: 1.4, army: 0.8, base: 12, gov: ['league', 'republic', 'free'], tech: { com: 1.4, sci: 1.2, mil: 0.7 }, focus: ['cul', 'com', 'agri', 'sci'], cities: ['塔玛里克', '月泉', '驼铃镇', '蓝瓦城', '椰枣园', '星帐', '沙歌', '长毯城'] },
  { id: 'sorvanna', name: '索尔瓦纳', leader: '驯鹿长老阿瓦', color: '#8c3f6b', color2: '#f3ecf4', emblem: 'moon', trait: '追鹿人', desc: '跟着鹿群过冬的人。话不多，门总是留着一条缝。', w: { food: 1.4, prod: 1.1, gold: 0.8, sci: 1, cul: 1.3 }, war: 0.3, expand: 1.2, trade: 0.9, army: 1, base: 8, gov: ['free', 'temple', 'republic'], tech: { agri: 1.5, sci: 1.1, mil: 0.9 }, focus: ['agri', 'cul', 'ind', 'sci'], cities: ['索尔瓦纳', '霜铃镇', '鹿角城', '长夜湖', '白桦渡', '雪灯镇', '暖炉城', '极光丘'] },
];
/** Ways to spend a full treasury on the whole people at once. `turns`: how many turns of ordinary work it is worth; `rate`: gold for each point. */
export const PATRONAGE = [
  { id: 'scholars', name: '资助学者', to: 3, turns: 3, rate: 2.2, word: '科技' },
  { id: 'festival', name: '举办盛典', to: 4, turns: 3, rate: 2.2, word: '文化' },
  { id: 'works', name: '全国动工', to: 1, turns: 2, rate: 2.4, word: '产能' },
];
export const PATRON_WAIT = 5;
export const PLAYER_CITIES = ['桤木城', '明水', '蕨谷', '云雀原', '磨坊溪', '蓟绒镇', '花楸丘', '东湖镇', '柳湾', '毛地黄镇', '国王渡', '橡港', '银溪', '髓谷', '蜜泉', '静水', '石楠镇', '鹅卵石镇', '苹果园', '风涌镇'];
export const PLAYER_COLORS = ['#2f6fb5', '#c2413a', '#2f8f5b', '#d9862b', '#7b52a8', '#c74f86', '#2a9d9a', '#4b4f5c'];
export const EMBLEMS = ['tree', 'sun', 'star', 'wave', 'peak', 'crown', 'leaf', 'sail', 'tower', 'moon'];

export const VICTORIES = [
  { id: 'science', name: '飞向群星', kind: '科学', desc: '研究航天，并建成“星际远航”。' },
  { id: 'economy', name: '黄金时代', kind: '经济', desc: '在漫长岁月里赚下巨大财富。' },
  { id: 'culture', name: '世界之光', kind: '文化', desc: '积累深厚的文化，并建起三座奇观。' },
  { id: 'diplomacy', name: '众人之桌', kind: '外交', desc: '与所有已认识的文明保持友好或同盟十回合。' },
  { id: 'military', name: '一面旗帜', kind: '军事', desc: '占有世界上三分之二的原始首都。' },
  { id: 'growth', name: '繁荣之民', kind: '发展', desc: '在兴旺的城市里养育众多人口。' },
];
export const VICTORY_GOALS = { gold: 15000, culture: 9000, wonders: 3, friendTurns: 10, pop: 100 };

export const YIELD = { grass: [2, 0, 0, 0, 0], plains: [1, 1, 0, 0, 0], desert: [0, 1, 0, 0, 0], tundra: [1, 0, 0, 0, 0], snow: [0, 0, 0, 0, 0], coast: [1, 0, 1, 0, 0], ocean: [1, 0, 0, 0, 0] };
export const RESOURCE_TILE = {
  wheat: { name: '小麦', y: [1, 0, 0, 0, 0] }, cattle: { name: '牛', y: [1, 0, 0, 0, 0] }, horses: { name: '马', y: [0, 1, 0, 0, 0], perk: '骑兵便宜 25%' }, stone: { name: '石头', y: [0, 1, 0, 0, 0] },
  iron: { name: '铁', y: [0, 1, 0, 0, 0], perk: '步兵和攻城部队便宜 15%' }, gems: { name: '宝石', y: [0, 0, 2, 0, 0] }, spice: { name: '香料', y: [0, 0, 2, 0, 0] }, wine: { name: '葡萄园', y: [0, 0, 1, 0, 1] }, oil: { name: '石油', y: [0, 1, 1, 0, 0], perk: '机械化部队便宜 25%' }, fish: { name: '鱼', y: [1, 0, 0, 0, 0] },
};
export const IMPROVEMENTS = {
  farm: { name: '农田', tech: 'farming', y: [1, 0, 0, 0, 0] }, pasture: { name: '牧场', tech: 'herding', y: [1, 1, 0, 0, 0] }, mine: { name: '矿场', tech: 'mining', y: [0, 2, 0, 0, 0] },
  lumber: { name: '伐木场', tech: 'mining', y: [0, 1, 0, 0, 0] }, plantation: { name: '种植园', tech: 'farming', y: [0, 0, 2, 0, 0] }, boats: { name: '渔船', tech: 'sailing', y: [1, 0, 1, 0, 0] }, well: { name: '油井', tech: 'industry', y: [0, 3, 2, 0, 0] },
};
export const TERRAIN_NAME = { grass: '草原', plains: '平原', desert: '沙漠', tundra: '苔原', snow: '雪原', coast: '浅海', ocean: '远洋' };
export const RULES = { cityGap: 4, maxCompanies: 4, borderRadius: 3, wondersPerCity: 3 };
