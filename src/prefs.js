// The player's settings, kept on the phone. Everything starts on how the game normally plays.
const KEY = 'bertie.prefs';
export const prefs = { music: 1, buzz: 1, gore: 1, girls: 1 };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY))); } catch { /* private mode */ }
export const setPref = (k, v) => { prefs[k] = v; try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode */ } };
/** [id, name, what it does for each choice, the choices]. Sound is in here too, but main.js keeps it, because the menu has its own button. */
export const SETTINGS = [
  ['sound', 'Sound', ['Not a peep.', 'Engine, horn, Tanya, the lot.'], ['Off', 'On']],
  ['music', 'Music', ['Just the road and the yelling.', 'The road tune plays.'], ['Off', 'On']],
  ['buzz', 'Vibration', ['The phone keeps still.', 'You feel every bump.'], ['Off', 'On']],
  ['gore', 'Blood and guts', ['No blood. Roos go boing.', 'MA 15+. It gets messy.'], ['Off', 'On']],
  ['girls', 'Emily and Hannah', ['Good as gold. No blow-ups in the back.', 'The odd blow-up in the back seat.', 'They\'ve had red cordial. Good luck.'], ['Angels', 'Normal', 'Feral']],
];
