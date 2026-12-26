// Rules every trail must keep. Returns a list of complaints in plain words.
export function complaints(t, { wide = 30 } = {}) {
  const bad = [], say = (m) => { if (bad.length < 40) bad.push(m); }, o = {}, L = t.length, spot = (P, i) => `${P.name}@${(P.u(i)).toFixed(3)}`;
  for (const P of t.paths) {
    let top = 0, at = 0; for (let i = 0; i < P.N; i++) if (Math.abs(P.curv[i]) > top) { top = Math.abs(P.curv[i]); at = i; }
    const min = P.id ? 20.5 : 26; if (1 / top < min) say(`bend of ${(1 / top).toFixed(1)} m radius at ${spot(P, at)}`);
    for (let i = 0; i < P.N; i++) { if (Math.abs(P.slope[i]) > 0.2) { say(`slope ${P.slope[i].toFixed(2)} at ${spot(P, i)}`); break; } }
    for (let i = 0; i < P.N; i++) if (P.wallL[i] < 4.5 || P.wallR[i] < 4.5 || !(P.wallL[i] < 90 && P.wallR[i] < 90)) { say(`walls ${P.wallL[i]} / ${P.wallR[i]} at ${spot(P, i)}`); break; }
    for (let i = 1; i < P.N; i++) for (const [W, O] of [[P.wallL, P.openL], [P.wallR, P.openR]]) if (W[i] < W[i - 1] - 3 && !O[i - 1] && W[i] < P.hw[i]) say(`wall snags at ${spot(P, i)}`);
  }
  // Road edges of separate stretches.
  const gapOf = (P, i, Q, j) => Math.hypot(P.x[i] - Q.x[j], P.z[i] - Q.z[j]) - P.hw[i] - Q.hw[j], main = t.paths[0];
  let worst = null; const note = (g, msg) => { if (!worst || g < worst.g) worst = { g, msg }; }, flush = () => { if (worst) say(worst.msg); worst = null; };
  for (let i = 0; i < main.N; i += 2) for (let j = i + 60; j < main.N; j += 2) { if (i + main.N - j < 60) continue; const g = gapOf(main, i, main, j); if (g < wide) { const dy = Math.abs(main.y[i] - main.y[j]); const hi = main.y[i] > main.y[j] ? i : j; if (dy >= 7 && main.kind[hi] === 3) continue; if (dy >= 7 && g > 4) continue; note(g, `main road is ${g.toFixed(0)} m from itself at ${spot(main, i)} and ${spot(main, j)} (height gap ${dy.toFixed(0)})`); } } flush();
  for (const P of t.paths.slice(1)) {
    const need = P.type === 'route' ? 30 : 8; if (P.merged) say(`${P.name} never leaves the main trail`);
    for (const Q of t.paths.slice(0, P.id)) { for (let i = 0; i < P.N; i++) { const s = i * P.ds; if (!Q.id && (s < P.nose || s > P.tail)) continue; for (let j = 0; j < Q.N; j++) { const g = gapOf(P, i, Q, j); if (g >= need) continue;
      const dy = Math.abs(P.y[i] - Q.y[j]); if (dy >= 7) { const over = P.y[i] > Q.y[j] ? P.kind[i] : Q.kind[j]; if (g > 0 || over === 3) continue; }
      if (!Q.id) { const ms = j * Q.ds, a = Q.delta(P.from, ms), z = Q.delta(ms, P.to), taper = P.type === 'route' ? 110 : 80; if ((s < P.nose + taper && Math.abs(a) < P.nose + taper + 60) || (s > P.tail - taper && Math.abs(z) < P.length - P.tail + taper + 60)) continue; }
      note(g, `${P.name} is ${g.toFixed(0)} m from ${Q.name} at ${spot(P, i)} / ${spot(Q, j)} (height gap ${dy.toFixed(0)})`); } } flush(); }
  }
  // Height matches where roads join.
  for (const P of t.paths.slice(1)) for (let i = 0; i < P.N; i += 1) { const s = i * P.ds; if (s > P.nose && s < P.tail) continue; for (const d of [-P.hw[i] * 0.7, 0, P.hw[i] * 0.7]) { const p = P.place(s, d); main.locate(p.x, p.z, main.idx_ = P.ms[i] / main.ds, o, 20); if (main.inside(o) < 0) continue; const e = Math.abs(o.y + o.bank * o.d - p.y); if (e > 0.5) { note(-e, `${P.name} is ${e.toFixed(2)} m off the main road's height at ${spot(P, i)}`); } } } flush();
  // Water: fords just under, bridges well over, nothing else wet.
  for (const w of t.water) for (const P of t.paths) for (let i = 0; i < P.N; i++) {
    let dep = -1e9; if (w.type === 'river') for (let k = 0; k + 1 < w.pts.length; k++) { const [ax, az, ah] = w.pts[k], [bx, bz, bh] = w.pts[k + 1], q = Math.max(0, Math.min(1, ((P.x[i] - ax) * (bx - ax) + (P.z[i] - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); dep = Math.max(dep, ah + (bh - ah) * q - Math.hypot(P.x[i] - ax - (bx - ax) * q, P.z[i] - az - (bz - az) * q)); } else dep = (1 - Math.hypot((P.x[i] - w.x) / w.rx, (P.z[i] - w.z) / w.rz)) * Math.min(w.rx, w.rz);
    if (dep > 1) { const up = P.y[i] - w.y; if (P.kind[i] === 3 ? up < 0.6 : P.surf[i] === 8 ? Math.abs(up) > 0.4 : P.surf[i] === 2 ? up > -0.1 || up < -0.45 : true) { note(-dep, `${w.type} meets the road badly at ${spot(P, i)}: ${dep.toFixed(0)} m in, road ${up.toFixed(1)} m above water, kind ${P.kind[i]} surf ${P.surf[i]}`); } }
    else if (dep > -P.hw[i] && P.kind[i] !== 3 && P.surf[i] !== 2 && P.surf[i] !== 8 && P.y[i] < w.y + 0.05) note(-dep, `road below the waterline at ${spot(P, i)}`);
  } flush();
  // Every hazard can be seen coming: gentle trail before it, no crest in the way.
  for (const P of t.paths) for (const [what, list, bend, back] of [['log', P.own.hurdles, 0.0125, 65], ['barrel', P.own.barrels, 0.0125, 70], ['herd', t.hazards.filter((h) => h.path === P.id && h.type === 'cows'), 0.016, 60], ['crossing', t.hazards.filter((h) => h.path === P.id && h.type === 'train'), 0.012, 60]]) for (const h of list) {
    for (let q = 0; q <= back; q += 4) if (Math.abs(P.at(h.s - q, o).curv) > bend) { say(`${what} hidden by a bend at ${P.name}@${(h.s / P.length).toFixed(3)}`); break; } if (!P.seen(h.s, back)) say(`${what} hidden by a crest at ${P.name}@${(h.s / P.length).toFixed(3)}`);
  }
  const types = (k) => t.paths.filter((P) => P.type === k); for (const k of ['route', 'shortcut', 'secret']) if (!types(k).length) say(`no ${k}`);
  for (const P of types('route')) { const f = (P.to - P.from) / L; if (f < 0.13 || f > 0.37) say(`${P.name} covers ${(f * 100).toFixed(0)}% of the lap`); }
  for (const s of t.secrets) if (Math.abs(s.d) > t.paths[s.path].at(s.s, o).hw) say('secret out of reach'); if (!t.secrets.length) say('no secret reward');
  if (t.boxes.length > 72) say('too many crates for a snapshot');
  return bad;
}
