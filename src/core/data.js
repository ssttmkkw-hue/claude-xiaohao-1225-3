// All tunable content lives here: resources, technologies, buildings, wonders, policies, peoples and pacing.
// `fx` keys are summed across everything a civilization owns — see civFx() in economy.js.

export const RESOURCES = ['food', 'prod', 'gold', 'sci', 'cul'];
export const RES_NAME = { food: 'Food', prod: 'Production', gold: 'Gold', sci: 'Science', cul: 'Culture' };
export const ERAS = ['Ancient Era', 'Medieval Era', 'Industrial Era', 'Modern Era'];
export const BRANCHES = [
  { id: 'agri', name: 'Land & people' }, { id: 'eng', name: 'Craft & building' }, { id: 'mil', name: 'Arms & defence' },
  { id: 'com', name: 'Trade & discovery' }, { id: 'sci', name: 'Thought & culture' },
];

export const MODES = {
  quick: { name: 'Quick civilization', desc: '20–30 minutes. A compact world where ages pass quickly.', W: 24, H: 18, pace: 0.62, turns: 90, rivals: 3, season: 6, villages: 4 },
  standard: { name: 'Standard civilization', desc: '30–60 minutes. Room for diplomacy, rivalry and long plans.', W: 28, H: 21, pace: 1, turns: 140, rivals: 4, season: 8, villages: 5 },
  sandbox: { name: 'Endless sandbox', desc: 'No goals, no clock. Shape the world however you please.', W: 28, H: 21, pace: 0.8, turns: 0, rivals: 4, season: 8, villages: 5 },
};
export const DIFFICULTY = {
  relaxed: { name: 'Relaxed', desc: 'Neighbours are friendly and slow to anger.', ai: 0.72, war: 0, player: 1.12, defend: 1.4 },
  balanced: { name: 'Balanced', desc: 'Real rivals, fair play, room to recover.', ai: 0.95, war: 0.5, player: 1, defend: 1.15 },
  strategic: { name: 'Strategic', desc: 'Ambitious neighbours who notice weakness.', ai: 1.2, war: 1, player: 1, defend: 1 },
};
export const ADVANTAGES = {
  fertile: { name: 'Fertile fields', desc: 'Start with Agriculture and a larger settlement.' },
  sailors: { name: 'Born sailors', desc: 'Start with Sailing. Sea tiles give +1 gold.' },
  scholars: { name: 'Keepers of letters', desc: 'Start with Writing and +2 science in the capital.' },
  treasury: { name: 'Old treasury', desc: 'Start with 120 extra gold.' },
  veterans: { name: 'Hill veterans', desc: 'Start with Archery and a second army.' },
  wayfarers: { name: 'Wayfarers', desc: 'Start with a second explorer and a wider map.' },
};

const T = (id, name, era, branch, cost, any, world, gain, fx = {}) => ({ id, name, era, branch, cost, any, world, gain, fx });
/** `any`: at least one of these must be known first. An empty list means it can be studied straight away. */
export const TECHS = [
  T('farming', 'Agriculture', 0, 'agri', 20, [], 'Ploughed fields spread around your towns.', 'Farms (+1 food)', {}),
  T('herding', 'Animal husbandry', 0, 'agri', 24, [], 'Flocks and paddocks appear in the meadows.', 'Pastures (+1 food, +1 production)', {}),
  T('mining', 'Mining', 0, 'eng', 22, [], 'Miners tunnel into the hills.', 'Mines (+2 production on hills)', {}),
  T('masonry', 'Masonry', 0, 'eng', 36, ['mining'], 'Stone replaces wood; walls can be raised.', 'Walls, stone houses', {}),
  T('archery', 'Archery', 0, 'mil', 24, [], 'Archers join your armies.', 'Archers', {}),
  T('bronze', 'Bronze working', 0, 'mil', 34, ['mining', 'archery'], 'Your infantry carries bronze.', 'Stronger infantry', { inf: 5 }),
  T('sailing', 'Sailing', 0, 'com', 24, [], 'Boats leave the shore for the first time.', 'Ports, fishing, fleets; armies cross shallows', {}),
  T('currency', 'Currency', 0, 'com', 36, [], 'Market stalls crowd the square.', 'Markets, +1 trade route', { routes: 1 }),
  T('mysticism', 'Mysticism', 0, 'sci', 22, [], 'Temples rise at the heart of town.', 'Temples', {}),
  T('writing', 'Writing', 0, 'sci', 28, [], 'Scribes gather in the first libraries.', 'Libraries', {}),

  T('irrigation', 'Irrigation', 1, 'agri', 62, ['farming'], 'Channels carry water; fields turn deep green.', 'Farms +1 food, aqueducts', { farmF: 1 }),
  T('rotation', 'Crop rotation', 1, 'agri', 78, ['farming', 'herding'], 'Windmills turn above golden wheat.', 'Windmills, farms & pastures +1 production', { farmP: 1, pastP: 1 }),
  T('engineering', 'Engineering', 1, 'eng', 66, ['masonry'], 'Stone bridges span the rivers; roads are paved.', 'Bridges, paved roads, faster works', { works: 1 }),
  T('architecture', 'Architecture', 1, 'eng', 92, ['masonry', 'mysticism'], 'Tiled roofs, spires and castle keeps.', 'Castles, building −10% cost', { build: 10 }),
  T('horsemanship', 'Horsemanship', 1, 'mil', 64, ['herding', 'bronze'], 'Riders patrol the frontier.', 'Cavalry', { cav: 0 }),
  T('siegecraft', 'Siegecraft', 1, 'mil', 84, ['bronze', 'masonry'], 'Engines of war roll out of the workshops.', 'Siege armies, stronger archers', { arc: 5 }),
  T('cartography', 'Cartography', 1, 'com', 70, ['sailing'], 'Tall ships cross the open ocean.', 'Ocean travel, stronger fleets, reveals coasts', { nav: 6 }),
  T('guilds', 'Guilds', 1, 'com', 88, ['currency'], 'Guild halls fly their banners.', 'Guild halls, +1 trade route', { routes: 1 }),
  T('philosophy', 'Philosophy', 1, 'sci', 72, ['mysticism', 'writing'], 'Citizens debate in open-air theatres.', 'Amphitheatres, Republic', {}),
  T('printing', 'Printing', 1, 'sci', 96, ['writing', 'philosophy'], 'Universities ring their bells.', 'Universities', {}),

  T('medicine', 'Medicine', 2, 'agri', 170, ['irrigation', 'printing'], 'Hospitals and gardens; towns swell.', 'Hospitals, cities grow 15% faster', { growth: 15 }),
  T('industry', 'Industrialization', 2, 'eng', 180, ['architecture', 'guilds', 'engineering'], 'Workshops become factories; chimneys smoke.', 'Factories, mines +2 production', { mineP: 2 }),
  T('railways', 'Railways', 2, 'eng', 205, ['industry'], 'Trains steam between your cities.', 'Rail roads, stations', { works: 1 }),
  T('gunpowder', 'Gunpowder', 2, 'mil', 175, ['siegecraft', 'horsemanship'], 'Pikes give way to muskets and cannon.', 'Modernises every army', { inf: 12, arc: 10, cav: 10, sie: 10 }),
  T('steamships', 'Steam navy', 2, 'mil', 190, ['cartography', 'industry'], 'Iron hulls and funnels crowd the harbours.', 'Ironclad fleets', { nav: 14 }),
  T('banking', 'Banking', 2, 'com', 180, ['guilds', 'printing'], 'Marble banks line the avenues.', 'Banks, +1 trade route', { routes: 1 }),
  T('method', 'Scientific method', 2, 'sci', 195, ['printing', 'medicine'], 'Museums open; observatories watch the sky.', 'Museums, universities +2 science', { uniS: 2 }),

  T('biotech', 'Biotechnology', 3, 'agri', 360, ['medicine'], 'Glasshouses glow at the edge of town.', 'Glasshouses, farms +1 food', { farmF: 1 }),
  T('ecology', 'Renewable energy', 3, 'agri', 380, ['electricity', 'biotech'], 'White turbines turn; parks return to the city.', 'Wind farms, forests +1 culture', { forC: 1 }),
  T('electricity', 'Electricity', 3, 'eng', 340, ['industry', 'method'], 'Your cities light up the night.', 'Power stations, all cities +2 production', { cP: 2 }),
  T('steel', 'Steel construction', 3, 'eng', 390, ['railways', 'electricity'], 'Towers climb above the old rooftops.', 'High-rises, building −10% cost', { build: 10 }),
  T('mechanization', 'Mechanization', 3, 'mil', 400, ['gunpowder', 'steamships'], 'Engines replace horses on the battlefield.', 'Mechanized armies, modern fleets', { inf: 12, arc: 10, nav: 12 }),
  T('markets', 'Global markets', 3, 'com', 370, ['banking'], 'Container ships and glass exchanges.', 'Exchanges, trade routes +3 gold', { tradeG: 3 }),
  T('aviation', 'Aviation', 3, 'com', 410, ['electricity', 'mechanization', 'markets'], 'Aircraft cross the sky.', 'Airports, air support (+15% army strength)', { atk: 15, def: 15 }),
  T('computing', 'Computing', 3, 'sci', 420, ['electricity', 'method'], 'Research campuses hum day and night.', 'Research labs', {}),
  T('spaceflight', 'Spaceflight', 3, 'sci', 520, ['computing', 'aviation'], 'A launch tower rises.', 'The Voyage to the Stars', {}),
];
export const TECH = Object.fromEntries(TECHS.map(t => [t.id, t]));

const B = (id, name, tech, cost, y, tags, desc, extra = {}) => ({ id, name, tech, cost, y, tags, desc, ...extra });
/** y = flat [food, production, gold, science, culture] per turn. */
export const BUILDINGS = [
  B('granary', 'Granary', 'farming', 26, [2, 0, 0, 0, 0], ['agri'], 'Stores the harvest so the town can grow.'),
  B('workshop', 'Workshop', 'mining', 34, [0, 2, 0, 0, 0], ['ind'], 'Smiths and carpenters speed every project.'),
  B('temple', 'Temple', 'mysticism', 30, [0, 0, 0, 0, 3], ['cul'], 'A quiet place at the heart of town.'),
  B('library', 'Library', 'writing', 34, [0, 0, 0, 3, 0], ['sci'], 'Knowledge kept is knowledge doubled.'),
  B('market', 'Market', 'currency', 34, [0, 0, 3, 0, 0], ['com'], 'Stalls, awnings and good bargains.'),
  B('barracks', 'Barracks', 'bronze', 34, [0, 0, 0, 0, 0], ['mil'], 'Armies raised here cost 25% less and start experienced.'),
  B('walls', 'City walls', 'masonry', 38, [0, 0, 0, 0, 0], ['mil', 'def'], 'Stone ramparts. City defence +12.'),
  B('port', 'Port', 'sailing', 38, [1, 0, 3, 0, 0], ['com', 'agri'], 'Docks and fishing boats. Trades by sea.', { coast: 1 }),
  B('aqueduct', 'Aqueduct', 'irrigation', 62, [3, 0, 0, 0, 0], ['agri'], 'Clean water for a growing city.'),
  B('windmill', 'Windmill', 'rotation', 62, [2, 2, 0, 0, 0], ['agri', 'ind'], 'Grinds grain, lifts water, looks lovely.'),
  B('theatre', 'Amphitheatre', 'philosophy', 64, [0, 0, 0, 0, 5], ['cul'], 'Stories told to a thousand people at once.'),
  B('guildhall', 'Guild hall', 'guilds', 78, [0, 2, 4, 0, 0], ['com', 'ind'], 'Crafts organised under one tall roof.'),
  B('university', 'University', 'printing', 88, [0, 0, 0, 6, 0], ['sci'], 'Courtyards full of argument.'),
  B('castle', 'Castle', 'architecture', 92, [0, 0, 0, 0, 2], ['mil', 'def', 'cul'], 'A keep above the rooftops. City defence +16.'),
  B('bank', 'Bank', 'banking', 135, [0, 0, 8, 0, 0], ['com'], 'Turns savings into ships and streets.'),
  B('hospital', 'Hospital', 'medicine', 135, [6, 0, 0, 0, 0], ['agri'], 'Longer lives, larger families.'),
  B('factory', 'Factory', 'industry', 145, [0, 9, 0, 0, 0], ['ind'], 'Brick halls and tall chimneys.'),
  B('station', 'Railway station', 'railways', 140, [0, 4, 4, 0, 0], ['com', 'ind'], 'The world, by timetable.'),
  B('museum', 'Museum', 'method', 145, [0, 0, 0, 2, 7], ['cul', 'sci'], 'Everything you once were, under glass.'),
  B('power', 'Power station', 'electricity', 215, [0, 11, 0, 2, 0], ['ind'], 'Every window lit.'),
  B('glasshouse', 'Glasshouses', 'biotech', 210, [10, 0, 0, 2, 0], ['agri'], 'Harvests in every season.'),
  B('windfarm', 'Wind farm', 'ecology', 215, [0, 7, 0, 0, 5], ['ind', 'cul'], 'Clean power on the ridge.'),
  B('tower', 'High-rise quarter', 'steel', 235, [0, 0, 7, 0, 7], ['cul', 'com'], 'A skyline of its own.'),
  B('exchange', 'Exchange', 'markets', 225, [0, 0, 14, 0, 0], ['com'], 'Prices from five continents.'),
  B('airport', 'Airport', 'aviation', 235, [0, 0, 9, 0, 5], ['com', 'mil'], 'Trade routes by air.'),
  B('lab', 'Research campus', 'computing', 235, [0, 0, 0, 15, 0], ['sci'], 'The questions get harder, and better.'),
];
/** The turning year. Every season brings one small gift and never a penalty. `fx` adds to all cities, in percent. */
export const SEASONS = [
  { id: 'spring', name: 'Spring', fx: [8, 0, 0, 0, 0], desc: 'Seedlings and lambs. Food +8% in every city.' },
  { id: 'summer', name: 'Summer', fx: [0, 8, 0, 0, 0], desc: 'Long days for building. Production +8% in every city.' },
  { id: 'autumn', name: 'Autumn', fx: [0, 0, 8, 0, 0], desc: 'Harvest markets. Gold +8% in every city.' },
  { id: 'winter', name: 'Winter', fx: [0, 0, 0, 8, 8], desc: 'Long evenings by the lamp. Science and culture +8% in every city.' },
];
/** Free villages: small independent peoples. Friendship brings a lasting gift; old friends may be invited to join. */
export const VILLAGES = {
  reed: { name: 'reed cutters', fx: { cF: 1 }, gift: 'Every city +1 food', x: 'They build on stilts and know every fish by its habits.' },
  hill: { name: 'stone carvers', fx: { build: 8 }, gift: 'Buildings cost 8% less', x: 'Their doorsteps are carved, and so are their spoons.' },
  loom: { name: 'weavers', fx: { cG: 1 }, gift: 'Every city +1 gold', x: 'You can tell the time of day by the sound of the looms.' },
  star: { name: 'star watchers', fx: { cS: 1 }, gift: 'Every city +1 science', x: 'They sleep through the morning and argue about the moon.' },
  song: { name: 'singers', fx: { cC: 1 }, gift: 'Every city +1 culture', x: 'Nothing here is announced if it can be sung.' },
  horse: { name: 'horse people', fx: { army: 15 }, gift: 'Armies cost 15% less', x: 'Children here ride before they can walk well.' },
  herb: { name: 'healers', fx: { growth: 12 }, gift: 'Cities grow 12% faster', x: 'Every roof is hung with drying leaves.' },
  forge: { name: 'smiths', fx: { cP: 1 }, gift: 'Every city +1 production', x: 'The hammers stop only for supper.' },
};
export const VILLAGE_NAMES = ['Reedham', 'Moth Hollow', 'Kestrel', 'Ninewells', 'Fiddler’s Rest', 'Juniper Cross', 'Smokewater', 'Owlbarrow', 'Pebble Ford', 'Larch End', 'Sorrel', 'Tallow Green', 'Bramble Gate', 'Three Lanterns', 'Wrensong', 'Mistle'];
/** Ongoing works: what a city does with spare hands. Any city can switch to one at any time. */
export const WORKS = {
  fair: { name: 'Town fair', desc: 'Half of the work here becomes gold.', to: 2, f: 0.5, m: 'stall' },
  study: { name: 'Open lectures', desc: 'Four tenths of the work here becomes science.', to: 3, f: 0.4, m: 'library' },
  festival: { name: 'Festival', desc: 'Four tenths of the work here becomes culture.', to: 4, f: 0.4, m: 'theatre' },
  kitchens: { name: 'Public kitchens', desc: 'Half of the work here becomes food, so the city grows faster.', to: 0, f: 0.5, m: 'granary' },
};
/** A people can hold this many traditions, so each choice says something about them. */
export const TRAD_MAX = 8;
export const BLD = Object.fromEntries(BUILDINGS.map(b => [b.id, b]));

export const WONDERS = [
  { id: 'circle', name: 'Circle of Seasons', tech: 'mysticism', cost: 75, y: [0, 0, 0, 0, 4], fx: { cul: 8 }, desc: 'Standing stones that catch the solstice. Culture +8% everywhere.' },
  { id: 'windharp', name: 'The Wind Harp', tech: 'herding', cost: 80, y: [1, 0, 0, 0, 3], fx: { growth: 8 }, desc: 'Tall strings on a bare hill, tuned by the weather. Cities grow 8% faster.' },
  { id: 'skystair', name: 'The Sky Stair', tech: 'masonry', cost: 95, y: [0, 2, 0, 0, 3], fx: { build: 12 }, desc: 'A stepped pyramid. Buildings cost 12% less.' },
  { id: 'guardian', name: 'The Bronze Guardian', tech: 'bronze', cost: 120, y: [0, 0, 2, 0, 3], fx: { def: 20 }, desc: 'A colossus on watch. Defending armies and cities +20%.' },
  { id: 'terraces', name: 'Hanging Terraces', tech: 'irrigation', cost: 150, y: [5, 0, 0, 0, 5], fx: { growth: 15 }, desc: 'Gardens in the air. Cities grow 15% faster.' },
  { id: 'beacon', name: 'Beacon of the Deep', tech: 'cartography', cost: 165, y: [0, 0, 6, 0, 3], fx: { tradeG: 2, routes: 1 }, coast: 1, desc: 'Ships steer by it. +1 trade route, routes +2 gold.' },
  { id: 'orrery', name: 'The Great Orrery', tech: 'philosophy', cost: 175, y: [0, 0, 0, 7, 3], fx: { sci: 8 }, desc: 'The heavens in brass, kept wound by volunteers. Science +8% everywhere.' },
  { id: 'cathedral', name: 'Cathedral of Light', tech: 'architecture', cost: 200, y: [0, 0, 0, 0, 10], fx: { cul: 12 }, desc: 'Coloured glass and stone lace. Culture +12% everywhere.' },
  { id: 'hall', name: 'Hall of Ten Thousand Books', tech: 'printing', cost: 200, y: [0, 0, 0, 10, 2], fx: { sci: 12 }, desc: 'A copy of everything. Science +12% everywhere.' },
  { id: 'glass', name: 'The Glass Exposition', tech: 'industry', cost: 330, y: [0, 8, 8, 0, 6], fx: { prod: 8 }, desc: 'The age of iron, under one roof. Production +8% everywhere.' },
  { id: 'forum', name: 'The World Forum', tech: 'banking', cost: 360, y: [0, 0, 6, 0, 10], fx: { rel: 20 }, desc: 'A table long enough for everyone. All relations +20.' },
  { id: 'spire', name: 'The Iron Spire', tech: 'steel', cost: 520, y: [0, 0, 8, 0, 18], fx: { cul: 15 }, desc: 'Lace in iron, visible for miles. Culture +15% everywhere.' },
  { id: 'wheel', name: 'The Great Wheel', tech: 'electricity', cost: 480, y: [0, 0, 14, 0, 8], fx: { gold: 10 }, desc: 'It goes nowhere, very slowly, and there is always a queue. Gold +10% everywhere.' },
  { id: 'orchard', name: 'The Orchard Tower', tech: 'biotech', cost: 560, y: [14, 0, 0, 0, 10], fx: { food: 12 }, desc: 'Forty floors of apple trees. Food +12% everywhere.' },
  { id: 'voyage', name: 'Voyage to the Stars', tech: 'spaceflight', cost: 760, y: [0, 0, 0, 20, 10], fx: {}, desc: 'A ship for the next horizon. Completes the scientific victory.' },
];
export const WON = Object.fromEntries(WONDERS.map(w => [w.id, w]));

export const FOCI = {
  balanced: { name: 'Balanced development', short: 'Balanced', w: [1, 1, 0.9, 0.9, 0.9], boost: [6, 6, 6, 6, 6], tags: {}, desc: 'A little of everything. All yields +6%.' },
  agri: { name: 'Agricultural centre', short: 'Agriculture', w: [2, 0.8, 0.6, 0.6, 0.6], boost: [30, 0, 0, 0, 0], tags: { agri: 2.4 }, desc: 'Food +30%. The city swells quickly.' },
  com: { name: 'Commercial city', short: 'Commerce', w: [0.9, 0.8, 2, 0.7, 0.6], boost: [0, 0, 30, 0, 0], tags: { com: 2.4 }, desc: 'Gold +30%. Prefers coasts and trade.' },
  sci: { name: 'Scientific centre', short: 'Science', w: [0.95, 0.8, 0.6, 2, 0.7], boost: [0, 0, 0, 30, 0], tags: { sci: 2.4 }, desc: 'Science +30%. Builds places of learning.' },
  mil: { name: 'Military stronghold', short: 'Military', w: [0.95, 1.6, 0.7, 0.5, 0.5], boost: [0, 12, 0, 0, 0], tags: { mil: 2.2, def: 1.5, ind: 1.2 }, desc: 'Production +12%, armies −25% cost, defence +50%.' },
  cul: { name: 'Cultural capital', short: 'Culture', w: [0.95, 0.8, 0.7, 0.7, 2], boost: [0, 0, 0, 0, 30], tags: { cul: 2.4 }, desc: 'Culture +30%. Borders grow quickly.' },
  ind: { name: 'Industrial centre', short: 'Industry', w: [0.95, 2, 0.6, 0.6, 0.5], boost: [0, 30, 0, 0, 0], tags: { ind: 2.4 }, desc: 'Production +30%. Best for wonders.' },
};

export const GOVERNMENTS = [
  { id: 'council', name: 'Village council', tech: null, fx: { cF: 1 }, desc: 'Every city +1 food.' },
  { id: 'crown', name: 'Crown', tech: 'masonry', fx: { capAll: 15, atk: 8, def: 8 }, desc: 'Capital yields +15%, armies +8%.' },
  { id: 'temple', name: 'Temple state', tech: 'mysticism', fx: { cul: 15, border: 25 }, desc: 'Culture +15%, borders grow 25% faster.' },
  { id: 'league', name: 'Merchant league', tech: 'currency', fx: { gold: 15, routes: 1 }, desc: 'Gold +15%, one extra trade route.' },
  { id: 'republic', name: 'Republic', tech: 'philosophy', fx: { sci: 15, cul: 8 }, desc: 'Science +15%, culture +8%.' },
  { id: 'free', name: 'Free cities', tech: 'guilds', fx: { cP: 1, cG: 2, cC: 1 }, desc: 'Each city +1 production, +2 gold, +1 culture. Loves wide empires.' },
  { id: 'union', name: 'Industrial union', tech: 'industry', fx: { prod: 20, build: 10 }, desc: 'Production +20%, buildings −10% cost.' },
  { id: 'democracy', name: 'Open democracy', tech: 'method', fx: { food: 8, prod: 8, gold: 8, sci: 8, cul: 8, rel: 10 }, desc: 'Everything +8%, relations +10.' },
];
export const GOV = Object.fromEntries(GOVERNMENTS.map(g => [g.id, g]));

export const TRADITIONS = [
  { id: 'soil', name: 'Keepers of the soil', kind: 'agri', fx: { farmF: 1 }, desc: 'Every farm +1 food.' },
  { id: 'salt', name: 'Salt and sail', kind: 'com', fx: { seaG: 1 }, desc: 'Worked sea tiles +1 gold.' },
  { id: 'stone', name: 'Mountain-born', kind: 'ind', fx: { mineP: 1, mountS: 1 }, desc: 'Mines +1 production, mountains in your borders +1 science.' },
  { id: 'woods', name: 'Forest kin', kind: 'cul', fx: { forC: 1 }, desc: 'Worked forests +1 culture.' },
  { id: 'schools', name: 'Open schools', kind: 'sci', fx: { cS: 2 }, desc: 'Every city +2 science.' },
  { id: 'songs', name: 'Songs and stories', kind: 'cul', fx: { cC: 2 }, desc: 'Every city +2 culture.' },
  { id: 'caravans', name: 'Long caravans', kind: 'com', fx: { tradeG: 2, routes: 1 }, desc: '+1 trade route, routes +2 gold.' },
  { id: 'pioneers', name: 'Pioneer spirit', kind: 'wide', fx: { settle: 40, newPop: 1 }, desc: 'Settlers 40% cheaper; new cities start larger.' },
  { id: 'shields', name: 'Shield wall', kind: 'mil', fx: { def: 25 }, desc: 'Defending armies and cities +25%.' },
  { id: 'banners', name: 'Path of banners', kind: 'mil', fx: { atk: 15, army: 20 }, desc: 'Attack +15%, armies 20% cheaper.' },
  { id: 'masons', name: 'Master masons', kind: 'ind', fx: { build: 15 }, desc: 'Buildings cost 15% less.' },
  { id: 'gates', name: 'Open gates', kind: 'dip', fx: { rel: 15 }, desc: 'All relations +15.' },
  { id: 'harvest', name: 'Harvest festivals', kind: 'agri', fx: { growth: 20 }, desc: 'Cities grow 20% faster.' },
  { id: 'monuments', name: 'Dreams in stone', kind: 'cul', fx: { wonder: 25 }, desc: 'Wonders cost 25% less.' },
  { id: 'shining', name: 'One shining city', kind: 'tall', fx: { capAll: 25 }, desc: 'Capital yields +25%. For small nations.' },
  { id: 'horizons', name: 'Wide horizons', kind: 'wide', fx: { cG: 1, cP: 1 }, desc: 'Every city +1 gold, +1 production.' },
];
export const TRAD = Object.fromEntries(TRADITIONS.map(t => [t.id, t]));

/** Companies: up to four combine into one army. `stat` names the fx key that improves them. */
export const COMPANIES = {
  inf: { name: 'Infantry', tech: null, cost: 26, power: 10, mp: 2, desc: 'Steady everywhere, best on defence.', tiers: ['Warband', 'Bronze spears', 'Musketeers', 'Riflemen'] },
  arc: { name: 'Archers', tech: 'archery', cost: 28, power: 9, mp: 2, desc: 'Strike first; take a third less damage attacking.', tiers: ['Archers', 'Crossbows', 'Skirmishers', 'Machine gunners'] },
  cav: { name: 'Cavalry', tech: 'horsemanship', cost: 44, power: 15, mp: 4, desc: 'Fast. Strong on open ground.', tiers: ['Riders', 'Lancers', 'Dragoons', 'Dragoons'] },
  sie: { name: 'Siege army', tech: 'siegecraft', cost: 52, power: 9, mp: 2, desc: 'Three times as strong against cities.', tiers: ['Catapults', 'Catapults', 'Cannon', 'Artillery'] },
  nav: { name: 'Naval fleet', tech: 'sailing', cost: 40, power: 12, mp: 4, naval: 1, desc: 'Rules the coast, shells shore targets.', tiers: ['Galleys', 'Caravels', 'Ironclads', 'Cruisers'] },
  mec: { name: 'Mechanized army', tech: 'mechanization', cost: 170, power: 48, mp: 4, desc: 'The modern spearhead.', tiers: ['Tanks', 'Tanks', 'Tanks', 'Tanks'] },
};

export const PEOPLES = [
  { id: 'vellmar', name: 'Vellmar', leader: 'Oriane Vell', color: '#1f9e8f', color2: '#ffe9b8', emblem: 'sail', trait: 'Merchant', desc: 'Peaceful traders. Generous to partners.', w: { food: 1, prod: 0.9, gold: 1.6, sci: 0.9, cul: 0.9 }, war: 0.15, expand: 0.9, trade: 1.6, army: 0.6, base: 18, gov: ['league', 'free', 'democracy'], tech: { com: 1.7, agri: 1.1, mil: 0.5 }, focus: ['com', 'agri', 'com', 'cul'], cities: ['Vellmar', 'Saltmere', 'Orrin Quay', 'Tidewater', 'Lanternport', 'Pearl Row', 'Mistral', 'Harrowgate'] },
  { id: 'korrund', name: 'Korrund', leader: 'Warden Thrace', color: '#b8392f', color2: '#f3dcc0', emblem: 'tower', trait: 'Expansionist', desc: 'Proud and martial. Respects strength.', w: { food: 1.1, prod: 1.5, gold: 0.9, sci: 0.8, cul: 0.7 }, war: 1, expand: 1.4, trade: 0.7, army: 1.6, base: -6, gov: ['crown', 'union'], tech: { mil: 1.7, eng: 1.3, sci: 0.7 }, focus: ['ind', 'mil', 'agri', 'ind'], cities: ['Korrund', 'Ironmoor', 'Hask', 'Redwatch', 'Dunmarrow', 'Varrick', 'Stonehelm', 'Grael'] },
  { id: 'ilmara', name: 'Ilmara', leader: 'Archivist Sel', color: '#6a57b8', color2: '#f1ecff', emblem: 'star', trait: 'Scholarly', desc: 'Curious and calm. Trades knowledge for peace.', w: { food: 1, prod: 0.9, gold: 0.9, sci: 1.7, cul: 1.1 }, war: 0.15, expand: 0.8, trade: 1.1, army: 0.7, base: 10, gov: ['republic', 'democracy'], tech: { sci: 1.8, eng: 1.1, mil: 0.6 }, focus: ['sci', 'agri', 'sci', 'cul'], cities: ['Ilmara', 'Quillhaven', 'Astrel', 'Lumen', 'Farsight', 'Candlewick', 'Orrery', 'Vesper'] },
  { id: 'highfold', name: 'Highfold', leader: 'Queen Maren', color: '#4d6b86', color2: '#eef4f7', emblem: 'peak', trait: 'Isolationist', desc: 'Keeps to its own valleys. Dislikes crowding.', w: { food: 1.1, prod: 1.1, gold: 0.8, sci: 1, cul: 1.3 }, war: 0.35, expand: 0.6, trade: 0.5, army: 1.1, base: -4, gov: ['temple', 'crown'], tech: { eng: 1.5, agri: 1.2, com: 0.6 }, focus: ['cul', 'ind', 'agri', 'mil'], cities: ['Highfold', 'Snowgate', 'Cairn', 'Eyrie', 'Winterhall', 'Greywater', 'Larkspur', 'Frostholm'] },
  { id: 'sunmere', name: 'Sunmere', leader: 'Envoy Tavi', color: '#d08a1d', color2: '#fff3d0', emblem: 'sun', trait: 'Opportunist', desc: 'Charming, and always on the winning side.', w: { food: 1, prod: 1, gold: 1.2, sci: 1, cul: 1.2 }, war: 0.6, expand: 1.1, trade: 1.2, army: 1, base: 6, gov: ['free', 'republic', 'democracy'], tech: { com: 1.2, sci: 1.2, mil: 1.1 }, focus: ['com', 'cul', 'agri', 'sci'], cities: ['Sunmere', 'Goldenrod', 'Halcyon', 'Amberley', 'Marisol', 'Dawnpoint', 'Citrine', 'Solane'] },
  { id: 'wenlow', name: 'Wenlow', leader: 'Mother Bracken', color: '#6f8f2f', color2: '#f6f1d2', emblem: 'leaf', trait: 'Pastoral', desc: 'Farmers and beekeepers. Slow to anger, slow to forget.', w: { food: 1.7, prod: 1, gold: 0.9, sci: 0.8, cul: 1.1 }, war: 0.2, expand: 1.2, trade: 1.1, army: 0.8, base: 14, gov: ['temple', 'republic', 'union'], tech: { agri: 1.8, eng: 1, mil: 0.6 }, focus: ['agri', 'cul', 'agri', 'com'], cities: ['Wenlow', 'Honeyfield', 'Barrowmead', 'Clover End', 'Hayward', 'Mossgate', 'Bracken Hill', 'Applewick'] },
  { id: 'ondara', name: 'Ondara', leader: 'Captain Ishe', color: '#2b86a8', color2: '#f0f8f6', emblem: 'wave', trait: 'Seafaring', desc: 'Restless sailors with a story about everywhere.', w: { food: 1, prod: 1, gold: 1.4, sci: 1.1, cul: 1 }, war: 0.45, expand: 1.3, trade: 1.5, army: 0.9, base: 6, gov: ['free', 'league', 'republic'], tech: { com: 1.8, sci: 1, mil: 0.9 }, focus: ['com', 'agri', 'sci', 'com'], cities: ['Ondara', 'Gullrock', 'Farhaven', 'Coral Steps', 'Spindrift', 'Anchor Bay', 'Kelpwater', 'Longshore'] },
  { id: 'caldrith', name: 'Caldrith', leader: 'Foreman Ott', color: '#8a5230', color2: '#f7e6cf', emblem: 'moon', trait: 'Inventive', desc: 'Tinkerers who work all night. Proud of their machines.', w: { food: 0.9, prod: 1.6, gold: 1, sci: 1.3, cul: 0.7 }, war: 0.4, expand: 0.9, trade: 1, army: 0.9, base: 2, gov: ['union', 'republic', 'crown'], tech: { eng: 1.8, sci: 1.2, mil: 0.9 }, focus: ['ind', 'sci', 'ind', 'agri'], cities: ['Caldrith', 'Cogsworth', 'Emberly', 'Lampwright', 'Bellows', 'Nightforge', 'Tinderbox', 'Coldiron'] },
];
export const PLAYER_CITIES = ['Alder', 'Brightwater', 'Fernhollow', 'Larkfield', 'Millbrook', 'Thistledown', 'Rowan Hill', 'Eastmere', 'Willowbend', 'Foxglove', 'Kingsferry', 'Oakhaven', 'Silverbrook', 'Marrowdale', 'Honeywell', 'Stillwater', 'Heatherby', 'Cobblestone', 'Applegarth', 'Windrush'];
export const PLAYER_COLORS = ['#2f6fb5', '#c2413a', '#2f8f5b', '#d9862b', '#7b52a8', '#c74f86', '#2a9d9a', '#4b4f5c'];
export const EMBLEMS = ['tree', 'sun', 'star', 'wave', 'peak', 'crown', 'leaf', 'sail', 'tower', 'moon'];

export const VICTORIES = [
  { id: 'science', name: 'Reach the stars', kind: 'Scientific', desc: 'Research Spaceflight and complete the Voyage to the Stars.' },
  { id: 'economy', name: 'Golden age', kind: 'Economic', desc: 'Earn a great fortune over your history.' },
  { id: 'culture', name: 'Light of the world', kind: 'Cultural', desc: 'Gather lasting culture and raise three wonders.' },
  { id: 'diplomacy', name: 'A table for all', kind: 'Diplomatic', desc: 'Stand as friend or ally to every known people for ten turns.' },
  { id: 'military', name: 'One banner', kind: 'Military', desc: 'Hold two thirds of the world’s original capitals.' },
  { id: 'growth', name: 'A flourishing people', kind: 'Development', desc: 'Raise a great population in thriving cities.' },
];
export const VICTORY_GOALS = { gold: 15000, culture: 9000, wonders: 3, friendTurns: 10, pop: 100 };

export const YIELD = { grass: [2, 0, 0, 0, 0], plains: [1, 1, 0, 0, 0], desert: [0, 1, 0, 0, 0], tundra: [1, 0, 0, 0, 0], snow: [0, 0, 0, 0, 0], coast: [1, 0, 1, 0, 0], ocean: [1, 0, 0, 0, 0] };
export const RESOURCE_TILE = {
  wheat: { name: 'Wheat', y: [1, 0, 0, 0, 0] }, cattle: { name: 'Cattle', y: [1, 0, 0, 0, 0] }, horses: { name: 'Horses', y: [0, 1, 0, 0, 0], perk: 'Cavalry 25% cheaper' }, stone: { name: 'Stone', y: [0, 1, 0, 0, 0] },
  iron: { name: 'Iron', y: [0, 1, 0, 0, 0], perk: 'Infantry & siege 15% cheaper' }, gems: { name: 'Gems', y: [0, 0, 2, 0, 0] }, spice: { name: 'Spices', y: [0, 0, 2, 0, 0] }, wine: { name: 'Vineyards', y: [0, 0, 1, 0, 1] }, oil: { name: 'Oil', y: [0, 1, 1, 0, 0], perk: 'Mechanized armies 25% cheaper' }, fish: { name: 'Fish', y: [1, 0, 0, 0, 0] },
};
export const IMPROVEMENTS = {
  farm: { name: 'Farm', tech: 'farming', y: [1, 0, 0, 0, 0] }, pasture: { name: 'Pasture', tech: 'herding', y: [1, 1, 0, 0, 0] }, mine: { name: 'Mine', tech: 'mining', y: [0, 2, 0, 0, 0] },
  lumber: { name: 'Lumber camp', tech: 'mining', y: [0, 1, 0, 0, 0] }, plantation: { name: 'Plantation', tech: 'farming', y: [0, 0, 2, 0, 0] }, boats: { name: 'Fishing boats', tech: 'sailing', y: [1, 0, 1, 0, 0] }, well: { name: 'Oil well', tech: 'industry', y: [0, 3, 2, 0, 0] },
};
export const TERRAIN_NAME = { grass: 'Grassland', plains: 'Plains', desert: 'Desert', tundra: 'Tundra', snow: 'Snowfield', coast: 'Shallows', ocean: 'Open ocean' };
export const RULES = { cityGap: 4, maxCompanies: 4, borderRadius: 3, wondersPerCity: 3 };
