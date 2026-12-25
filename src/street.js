// Plan of the home street, traced from an aerial photo. Units are metres: x east, z south, origin at the mouth of the home driveway.
const K = 19, m = (x, y) => [(x - 580) / K, (y - 1000) / K], P = (...a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(m(a[i], a[i + 1])); return o; };
export const at = m;

// Places a wheel may go
export const PAVED = {
  court: P(-420, 1050, -200, 1034, 0, 978, 225, 937, 410, 895, 560, 865, 640, 838, 676, 820, 716, 912, 620, 960, 440, 998, 240, 1041, 0, 1081, -200, 1130, -420, 1150),
  threshold: P(676, 820, 710, 788, 742, 790, 800, 880, 752, 900, 716, 912),
  bitumen: P(742, 790, 726, 772, 724, 740, 738, 610, 752, 420, 768, 200, 790, -260, 912, -260, 892, 100, 882, 420, 900, 560, 950, 640, 968, 730, 950, 820, 905, 872, 850, 888, 800, 880),
  eastRoad: [[19.6, -15.6], [22, -15.8], [54, -33.2], [120, -69], [120, -61], [56, -26], [23, -8.4], [17.4, -7.1]],
  homeDrive: P(406, 1006, 548, 976, 540, 992, 545, 1040, 556, 1090, 568, 1192, 456, 1218, 432, 1090),
  northDrive: P(248, 712, 480, 712, 480, 782, 436, 822, 444, 856, 478, 882, 418, 900, 296, 924, 298, 852, 252, 812),
  eastDrive: P(606, 964, 700, 918, 712, 945, 706, 990, 742, 1092, 668, 1130),
  westDrive: P(-60, 1094, 62, 1070, 92, 1238, -30, 1262),
  farWestYard: P(-60, 1000, 60, 975, 72, 900, 60, 830, -60, 812),
};
// Beds the neighbours are proud of (everything else off the paving is lawn)
export const BEDS = [
  { p: P(60, 1104, 244, 1064, 262, 1098, 262, 1136, 76, 1172), k: 'bare' }, { p: P(408, 742, 474, 742, 474, 782, 408, 782), k: 'balga' }, { p: P(500, 748, 604, 748, 604, 780, 500, 780), k: 'paw' }, { p: P(618, 690, 652, 676, 668, 716, 636, 744, 612, 736), k: 'flower' },
  { p: P(730, 936, 790, 906, 880, 892, 880, 985, 800, 1000, 790, 1080, 745, 1085, 716, 992), k: 'shrub' }, { p: P(110, 806, 226, 796, 226, 836, 120, 846), k: 'lily' }, { p: P(272, 1130, 312, 1122, 330, 1176, 288, 1190), k: 'shrub' },
];
// The strip Bertie lives on, and the front lawn: yours to drive over
export const OWN = [P(538, 974, 612, 960, 620, 1000, 690, 1140, 680, 1170, 566, 1192), P(240, 1041, 432, 1000, 456, 1218, 300, 1180, 262, 1098)];
export const VAN = { x: -0.3, z: 2.75, th: -0.3 };
export const SIGN = [0.95, -1.45];
export const HOUSES = [ // centre, heading, roof blocks [x, z, w, d], looks. A house faces its own -z.
  { id: 'home', c: m(455, 1377), th: -0.29, blocks: [[0, -1.0, 11.2, 16.8], [1.7, -5.6, 14.6, 7.6]], roof: 0xb9532f, brick: 0x5e3029, mortar: '#a08b76', trim: 0x24493b, garage: [6.0, -9.4], door: 0.75, wins: [2.0], arch: -1.5, side: -4.35, solar: [[4.1, -7.75, 5.2, 3.3]], gables: [[-1.5, -10.7, 3.9, 5, 2.5, 1], [0.4, -5.6, 4.6, 4, 4.4, 0]], patio: [7.2, 1.4, 3, 9.6] },
  { id: 'west', c: m(165, 1310), th: -0.25, blocks: [[0, 0, 13.6, 13.2]], roof: 0x8a3f34, brick: 0x7d4636, mortar: '#a08b76', trim: 0x24493b, garage: -4.4, door: 1, solar: [[-3, 1, 2.6, 6], [3.4, 0, 2.4, 6]], cooler: [1, 3] },
  { id: 'east', c: m(830, 1255), th: -0.29, blocks: [[0, 0, 13.8, 14]], roof: 0x9a5140, brick: 0x6b372e, mortar: '#a08b76', garage: 4.4, door: -1.5, solar: [[-3.4, 0.5, 2.6, 5]], patio: [8.2, 2, 3, 8] },
  { id: 'north', c: m(470, 570), th: Math.PI, blocks: [[0, 0, 14, 16.4], [-4, -7.2, 6.2, 5]], roof: 0xc85a38, brick: 0xb8744f, mortar: '#c9ad92', garage: 4.4, door: -0.1, wins: [], front: [[-4.3, -9.7]], solar: [[2.6, 1.4, 2, 5.4], [0, 6, 6, 1.6]], patio: [8.2, 3.4, 2.2, 10], carport: [9.3, -4.9, 4.4, 5], cooler: [-2.6, 1.6] },
  { id: 'northwest', c: m(65, 640), th: Math.PI + 0.1, blocks: [[0, 0, 12.6, 14], [5, -6, 6, 6]], roof: 0xa03a2b, brick: 0xb2432e, mortar: '#d0a58c', garage: [5, -9], garageCol: 0x6f6d5c, door: -0.4, wins: [-3.6] },
  { id: 'far', c: m(450, 170), th: Math.PI / 2, blocks: [[0, 0, 17, 13]], roof: 0xb4553a, brick: 0xc7ab88, garage: null, door: 0, solar: [[3, 0, 2, 6]] },
  { id: 'e1', c: [31, -36], th: Math.PI - 0.48, blocks: [[0, 0, 14, 13]], roof: 0x45464b, brick: 0xc2a07d, garage: -4, door: 2 }, { id: 'e2', c: m(1090, 190), th: -Math.PI / 2, blocks: [[0, 0, 14, 13]], roof: 0x4d4e54, brick: 0xd6c3a4, garage: 4, door: -2 }, { id: 'e3', c: [36, -3], th: -0.48, blocks: [[0, 0, 14, 13]], roof: 0x9fa3a6, brick: 0xb68c6b, garage: 4, door: -2 },
  { id: 'w2', c: m(-190, 1320), th: -0.2, blocks: [[0, 0, 13, 13]], roof: 0xa9502f, brick: 0xcfb08b, garage: 4, door: -2 }, { id: 'w3', c: m(-230, 780), th: Math.PI, blocks: [[0, 0, 13, 13]], roof: 0x7a3f35, brick: 0xc09c7a, garage: 4, door: -2 },
];
export const FENCES = [P(626, 1090, 665, 1200, 760, 1500), P(268, 1132, 300, 1200, 395, 1530), P(232, 330, 228, 640, 222, 800), P(395, 1530, 760, 1500), P(724, 250, 700, 420, 655, 560, 640, 660), P(300, 330, 700, 330), [[19, -47], [20.2, -24], [24, -21.4], [58, -40]]];
export const TREES = [['jac', 705, 455, 1], ['gum', 40, 330, 1.2], ['frangi', 800, 1000, 1], ['frangi', 862, 960, 0.9], ['plum', 752, 1000, 1], ['gum', 690, 1420, 0.7], ['olive', 236, 880, 0.75], ['gum', 975, 960, 0.8], ['gum', -230, 1010, 1.2], ['gum', -300, 900, 1.3],
  ['lilly', 90, 1134, 1.1], ['lilly', 145, 1122, 1.25], ['lilly', 205, 1106, 1.05], ['lilly', 240, 1098, 0.8], ['plum', 292, 1158, 0.75], ['palm', 975, 555, 1], ['palm', 1012, 545, 1.15], ['palm', 1105, 498, 1.2], ['palm', 1150, 470, 1.05], ['palm', 1210, 440, 1.1], ['palm', 1290, 395, 1], ['palm', 1370, 350, 1.1], ['palm', 930, 380, 1]];
export const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const list = [...Object.values(PAVED), ...OWN];
/** 0 fine, 1 a neighbour's lawn, 2 garden bed */
export const ground = (x, z) => list.some(p => inside(p, x, z)) ? 0 : BEDS.some(b => inside(b.p, x, z)) ? 2 : 1;
export const onRoad = (x, z) => inside(PAVED.court, x, z) || inside(PAVED.threshold, x, z);
