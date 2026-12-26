// Player positions in words.
const POS = { QB: 'quarterback', RB: 'running back', FB: 'fullback', WR: 'wide receiver', TE: 'tight end', K: 'kicker', DE: 'defensive end', DT: 'defensive tackle', NT: 'nose tackle', DL: 'defensive lineman', LB: 'linebacker', ILB: 'inside linebacker', OLB: 'outside linebacker', MLB: 'middle linebacker', CB: 'cornerback', FS: 'free safety', SS: 'strong safety', S: 'safety', SAF: 'safety', DB: 'defensive back' };
export const posName = (p) => POS[p] ?? p;
