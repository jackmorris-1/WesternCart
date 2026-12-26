// Air tricks. The world picks one (big ones need air under them), the big screen says its name, render/stunts.js acts it out.
export const STUNTS = [
  { id: 'handstand', name: 'Handstand!', big: 1 }, { id: 'superman', name: 'Superman!', big: 1 }, { id: 'backflip', name: 'Backflip!', big: 1 }, { id: 'flag', name: 'Human flag!', big: 1 },
  { id: 'clicker', name: 'Heel clicker!' }, { id: 'surf', name: 'Saddle surf!' }, { id: 'spin', name: 'Helicopter!' }, { id: 'cancan', name: 'Can-can!' },
];
const BIG = STUNTS.map((s, i) => (s.big ? i : -1)).filter((i) => i >= 0), SMALL = STUNTS.map((s, i) => (s.big ? -1 : i)).filter((i) => i >= 0);
// left = seconds until the hooves touch down; no = how many tricks this rider has done, so they never repeat themselves.
export const pickStunt = (left, no, rider = 0) => { const L = left > 0.4 ? BIG : SMALL; return L[(no + rider) % L.length]; };
