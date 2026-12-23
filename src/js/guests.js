// Clubs from outside the league that you can meet in the cups and in Europe. The club names are real.
// Their strength is this game's own estimate and the players made here are invented, so nobody real is misrepresented.
// Nothing here is stored in a save: the same season always makes the same visitors.
// Clubs whose real squads the game knows come from world.js instead, and only the rest are invented.
import { rng, hash } from './rng.js';
import { GONE } from './season.js';
import { makePlayer } from './newseason.js';
import { bestFormation } from './team.js';

/** name, two colours, strength (an estimate on the same scale as the league's team ratings) */
const HOME = [
  ['West Ham United', '#7a263a', '#1bb1e7', 75],
  ['Burnley', '#6c1d45', '#99d6ea', 73],
  ['Wolverhampton Wanderers', '#fdb913', '#231f20', 74],
  ['Southampton', '#d71920', '#ffffff', 72],
  ['Middlesbrough', '#d71920', '#ffffff', 72],
  ['Birmingham City', '#0000c8', '#ffffff', 71],
  ['Wrexham', '#c8102e', '#ffffff', 70],
  ['Norwich City', '#00a650', '#fff200', 71],
  ['West Bromwich Albion', '#122f67', '#ffffff', 71],
  ['Sheffield United', '#ee2737', '#ffffff', 71],
  ['Watford', '#fbee23', '#11210c', 70],
  ['Bristol City', '#e21a23', '#ffffff', 70],
  ['Swansea City', '#ffffff', '#121212', 69],
  ['Stoke City', '#e03a3e', '#ffffff', 69],
  ['Millwall', '#001d5e', '#ffffff', 69],
  ['Queens Park Rangers', '#1d5ba4', '#ffffff', 69],
  ['Blackburn Rovers', '#009ee0', '#ffffff', 69],
  ['Preston North End', '#ffffff', '#1a2c5b', 69],
  ['Derby County', '#ffffff', '#000000', 69],
  ['Portsmouth', '#001489', '#ffffff', 68],
  ['Charlton Athletic', '#d4021d', '#ffffff', 68],
  ['Leicester City', '#003090', '#fdbe11', 70],
  ['Cardiff City', '#0070b5', '#ffffff', 68],
  ['Bolton Wanderers', '#ffffff', '#263c7e', 67],
  ['Lincoln City', '#e2001a', '#ffffff', 67],
  ['Oxford United', '#ffe500', '#0a2240', 67],
  ['Sheffield Wednesday', '#0e00f7', '#ffffff', 66],
  ['Luton Town', '#f78f1e', '#002d62', 66],
  ['Huddersfield Town', '#0e63ad', '#ffffff', 66],
  ['Plymouth Argyle', '#003c25', '#ffffff', 65],
  ['Reading', '#004494', '#ffffff', 65],
  ['Barnsley', '#d71921', '#ffffff', 64],
  ['Wigan Athletic', '#1d59af', '#ffffff', 64],
  ['Blackpool', '#f68712', '#ffffff', 64],
  ['Stockport County', '#005ba8', '#ffffff', 65],
  ['Bradford City', '#8b1538', '#f2a900', 64],
  ['Peterborough United', '#0058a5', '#ffffff', 64],
  ['Rotherham United', '#d9211d', '#ffffff', 63],
  ['Doncaster Rovers', '#e4002b', '#ffffff', 63],
  ['Leyton Orient', '#d9211d', '#ffffff', 63],
  ['Wycombe Wanderers', '#7db9e8', '#0a2240', 64],
  ['Exeter City', '#e2231a', '#000000', 62],
  ['Notts County', '#000000', '#ffffff', 61],
  ['Mansfield Town', '#ffc72c', '#0033a0', 62],
  ['Northampton Town', '#6d1f36', '#ffffff', 61],
  ['Grimsby Town', '#000000', '#ffffff', 60],
  ['Salford City', '#d2122e', '#ffffff', 59],
  ['Tranmere Rovers', '#ffffff', '#0033a0', 58],
  ['Barrow', '#0b3d91', '#ffffff', 58],
  ['Crawley Town', '#e2001a', '#ffffff', 58],
];
const AWAY = [
  ['Real Madrid', '#ffffff', '#febe10', 88],
  ['Paris Saint-Germain', '#004170', '#da291c', 88],
  ['Bayern Munich', '#dc052d', '#ffffff', 88],
  ['Barcelona', '#a50044', '#004d98', 87],
  ['Inter', '#0068a8', '#111111', 85],
  ['Atlético Madrid', '#cb3524', '#ffffff', 84],
  ['Napoli', '#12a0d7', '#ffffff', 84],
  ['Borussia Dortmund', '#fde100', '#111111', 83],
  ['Juventus', '#ffffff', '#111111', 83],
  ['Milan', '#fb090b', '#111111', 82],
  ['Bayer Leverkusen', '#e32221', '#111111', 82],
  ['RB Leipzig', '#ffffff', '#dd0741', 81],
  ['Roma', '#8e1f2f', '#f0bc42', 81],
  ['Sporting', '#008057', '#ffffff', 81],
  ['Benfica', '#e83030', '#ffffff', 80],
  ['Porto', '#00428c', '#ffffff', 80],
  ['Villarreal', '#ffe667', '#005187', 80],
  ['Athletic Club', '#ee2523', '#ffffff', 80],
  ['Real Betis', '#00954c', '#ffffff', 79],
  ['Marseille', '#2faee0', '#ffffff', 80],
  ['Monaco', '#e63031', '#ffffff', 79],
  ['Lille', '#e01e13', '#20325f', 79],
  ['Lyon', '#ffffff', '#1a3e8c', 78],
  ['Atalanta', '#1e71b8', '#111111', 81],
  ['Lazio', '#87d8f7', '#ffffff', 79],
  ['Fiorentina', '#482e92', '#ffffff', 78],
  ['Bologna', '#1a2f48', '#a21c26', 78],
  ['Como', '#003da5', '#ffffff', 79],
  ['PSV', '#ed1c24', '#ffffff', 79],
  ['Feyenoord', '#d2122e', '#ffffff', 78],
  ['Ajax', '#ffffff', '#d2122e', 77],
  ['Galatasaray', '#a90432', '#fdb912', 80],
  ['Fenerbahçe', '#163962', '#ffed00', 79],
  ['Eintracht Frankfurt', '#111111', '#e1000f', 79],
  ['Stuttgart', '#ffffff', '#e32219', 79],
  ['Freiburg', '#e10a17', '#111111', 77],
  ['Real Sociedad', '#0067b1', '#ffffff', 78],
  ['Celta Vigo', '#8ac3ee', '#ffffff', 77],
  ['Lens', '#ec1c24', '#fff200', 78],
  ['Rennes', '#e23b2a', '#111111', 77],
  ['Strasbourg', '#009fe3', '#ffffff', 77],
  ['Nice', '#ce1126', '#111111', 76],
  ['Club Brugge', '#0078bf', '#111111', 77],
  ['Union Saint-Gilloise', '#ffd400', '#004a99', 76],
  ['Anderlecht', '#4c2484', '#ffffff', 74],
  ['Genk', '#0f4fa8', '#ffffff', 74],
  ['Braga', '#dc0000', '#ffffff', 76],
  ['Olympiacos', '#e2001a', '#ffffff', 77],
  ['Panathinaikos', '#00783c', '#ffffff', 74],
  ['AEK Athens', '#ffe600', '#111111', 74],
  ['PAOK', '#111111', '#ffffff', 74],
  ['Celtic', '#018749', '#ffffff', 74],
  ['Rangers', '#1b458f', '#ffffff', 74],
  ['Beşiktaş', '#111111', '#ffffff', 75],
  ['Shakhtar Donetsk', '#f58220', '#111111', 75],
  ['Dynamo Kyiv', '#ffffff', '#0a5ba8', 72],
  ['Slavia Prague', '#d7141a', '#ffffff', 75],
  ['Sparta Prague', '#a2142f', '#ffffff', 74],
  ['Red Star Belgrade', '#e30613', '#ffffff', 74],
  ['Dinamo Zagreb', '#0a4595', '#ffffff', 74],
  ['Red Bull Salzburg', '#ffffff', '#d2003c', 75],
  ['Sturm Graz', '#111111', '#ffffff', 72],
  ['Copenhagen', '#ffffff', '#0b2265', 74],
  ['Midtjylland', '#111111', '#e30613', 74],
  ['Bodø/Glimt', '#ffd700', '#111111', 76],
  ['Viking', '#0a2f6b', '#ffffff', 71],
  ['Malmö', '#8fc1e9', '#ffffff', 71],
  ['Basel', '#d2122e', '#003da5', 73],
  ['Young Boys', '#ffd500', '#111111', 72],
  ['Ferencváros', '#00693c', '#ffffff', 73],
  ['Qarabağ', '#111111', '#ffffff', 73],
  ['Legia Warsaw', '#00693c', '#ffffff', 71],
  ['Lech Poznań', '#0a4c9c', '#ffffff', 71],
  ['Slovan Bratislava', '#6cb4ee', '#ffffff', 70],
  ['Maccabi Tel Aviv', '#fff200', '#0033a0', 71],
  ['Ludogorets', '#00693c', '#ffffff', 70],
  ['Shamrock Rovers', '#00843d', '#ffffff', 66],
  ['Pafos', '#0b63b0', '#ffffff', 71],
];
const slug = (n) =>
  n
    .normalize('NFD')
    .replace(/[^A-Za-z]/g, '')
    .toLowerCase()
    .slice(0, 12);
export const HOMES = HOME.map((c, i) => ({ id: 'g-' + slug(c[0]), name: c[0], c1: c[1], c2: c[2], lv: c[3], n: i }));
export const AWAYS = AWAY.map((c, i) => ({
  id: 'e-' + slug(c[0]),
  name: c[0],
  c1: c[1],
  c2: c[2],
  lv: c[3],
  n: 100 + i,
  eu: 1,
}));
/** Clubs from below League Two, for the first rounds of the FA Cup. */
const LOW =
  'Barrow Harrogate~Town Forest~Green~Rovers Altrincham Boston~United Eastleigh Gateshead FC~Halifax~Town Hartlepool~United Sutton~United Solihull~Moors Southend~United Woking Yeovil~Town Tamworth Aldershot~Town Wealdstone Boreham~Wood Braintree~Town Carlisle~United Scunthorpe~United Truro~City Morecambe Dagenham~&~Redbridge Ebbsfleet~United Maidenhead~United Maidstone~United Dorking~Wanderers Chelmsford~City Torquay~United Kidderminster~Harriers Chester'
    .split(' ')
    .map((n) => n.replace(/~/g, ' '));
const INK = ['#d2122e', '#0a4595', '#00693c', '#111111', '#f58220', '#6c1d45', '#fde100', '#6cace4'];
export const LOWS = LOW.map((n, i) => ({
  id: 'n-' + slug(n),
  name: n,
  c1: INK[hash(n) % 8],
  c2: hash(n) % 8 === 6 ? '#111111' : '#ffffff',
  lv: 53 + (hash('lv', n) % 6),
  n: 200 + i,
}));
const ALL = [...HOMES, ...AWAYS, ...LOWS];
/** Any club that is not in your league. */
export const isGuest = (G, id) => !G.order.includes(id);
/** Real strengths and squads, where the save has them. A cup that began before those arrived keeps its invented visitors. */
export const awaySides = (G) => AWAYS.map((c) => ({ ...c, lv: G.far?.clubs[c.id]?.lv || c.lv }));

const SHAPE = 'GK CB CB RB LB DM CM CM RW LW ST GK CB LB DM AM RW ST'.split(' ');
/** The invented squad of a visiting club: eighteen players around its strength. */
export function guestSquad(G, c) {
  const r = rng(hash(G.seed, 'guest', c.id));
  const box = { nid: 700000 + c.n * 40 };
  return SHAPE.map((pos, i) => {
    const p = makePlayer(box, pos, Math.round(c.lv + (i > 10 ? -4 : 0.4) + r() * 4 - 2), 19 + r.int(15), r);
    p.c = p.c0 = p.cs = c.id;
    p.guest = 1;
    p.un = ['nationality'];
    return p;
  });
}
/** Real players of a club that has dropped out of the league, if the save still has enough of them. */
const oldBoys = (G, c) => {
  const l = c.was ? Object.values(G.players).filter((p) => p.c === GONE && (p.xo || p.c0) === c.was) : [];
  return l.length >= 16 && l.some((p) => p.pos[0] === 'GK') ? l : null;
};
const hang = (o, bag) => {
  const base = {};
  for (const k in bag) {
    Object.defineProperty(base, k, { value: bag[k], enumerable: false, configurable: true, writable: true });
  }
  Object.setPrototypeOf(o, base);
};
/**
 * Make the visitors findable. They hang behind G.clubs and G.players as a fallback: looking one up works everywhere,
 * but they are never listed, transferred or saved.
 */
export function linkGuests(G) {
  const clubs = {};
  const people = {};
  const far = G.far?.clubs || {};
  // cups that started before the wider world existed go on with the visitors they had
  const old = !G.far || (G.cups && !G.cups.w);
  const need = new Set(
    (G.cups?.fx || []).flatMap((f) => [f.h, f.a]).filter((id) => /^[gen]-/.test(id) && isGuest(G, id)),
  );
  if (!old) for (const id of need) if (far[id]) need.delete(id);
  const pool = lower0(G);
  const known = new Map([...ALL, ...pool].map((c) => [c.id, c]));
  const sq = {};
  for (const c of known.values()) {
    if (far[c.id] && !(old && need.has(c.id))) continue;
    clubs[c.id] = {
      lg: far[c.id]?.lg,
      id: c.id,
      name: c.name,
      short: c.name.slice(0, 3).toUpperCase(),
      c1: c.c1,
      c2: c.c2,
      badge: c.badge,
      mgr: 'their manager',
      std: `${c.name}’s ground`,
      adj: 0,
      lv: c.lv,
      guest: 1,
      tac: tacOf(c.id),
      formation: '4-3-3',
    };
  }
  for (const id of need) {
    const c = known.get(id);
    if (!c) continue;
    const l = oldBoys(G, c) || guestSquad(G, c);
    sq[id] = l;
    clubs[id].formation = bestFormation(l);
    for (const p of l) if (p.guest) people[p.id] = p;
  }
  for (const id in far) clubs[id] ||= far[id];
  hang(G.clubs, clubs);
  hang(G.players, G.far ? Object.assign({}, G.far.by, people) : people);
  Object.defineProperty(G, 'gsq', { value: sq, enumerable: false, configurable: true, writable: true });
}
const tacOf = (id) => {
  const r = rng(hash('style', id));
  return { ment: 0, press: r.int(3), tempo: r.int(3), focus: r.int(3) };
};
/** As it was before the world had real squads. English clubs outside the league, strongest first. Clubs that went down keep their real players. */
function lower0(G) {
  const inn = new Set(G.order.map((id) => G.clubs[id]?.name));
  const own = (G.car?.pool || (G.gone && !G.take ? [G.gone] : []))
    .filter((c) => !inn.has(c.name))
    .map((c) => {
      const h = HOMES.find((x) => x.name === c.name);
      return {
        id: h?.id || 'g-' + slug(c.name),
        name: c.name,
        c1: c.c1,
        c2: c.c2,
        badge: c.badge,
        lv: h?.lv || 74,
        n: h?.n ?? 60 + (hash(c.name) % 30),
        was: c.id,
      };
    });
  const names = new Set(own.map((c) => c.name));
  return [...own, ...HOMES.filter((c) => !inn.has(c.name) && !names.has(c.name))];
}
