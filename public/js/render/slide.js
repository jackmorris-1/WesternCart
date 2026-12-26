// The drift. A horse going sideways at a gallop, ridden like a speedway bike: dig in, throw the bank, hang off the inside, pop out of it.
// horse.js calls pose() while it is still collecting angles, and plant() once the body is placed. plant() puts each hoof on the real ground under the
// banked body and bends the leg to reach it, so nothing floats or sinks however far over the animal is. Looks only: nothing here touches the race.
//   d = +1 drifting right. `out` = towards the outside of the bend, `in` = towards the inside.
import * as THREE from 'three';
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), bump = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return Math.sin(t * Math.PI); };
const HOOF = new THREE.Vector3(0, -0.17, 0.06), I = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);

// feet: [out, z] for outside fore, inside fore, outside hind, inside hind. hz = steps a second, lift = how high a step goes, drag = how far a planted hoof is dragged.
const BASE = { bank: 0.47, more: 0.055, drop: 0.12, pitch: -0.13, yaw: 0.1, hz: 2.5, lift: 0.06, drag: 0.24, hop: 0, wob: 1, wobHz: 1, neck: [0.36, 0.06, -0.06], up: 1.0, look: 0.34, chest: 0, feet: [[0.2, 0.86], [-0.02, 0.5], [0.36, -0.9], [0.02, -0.42]] };
const like = (o) => ({ ...BASE, ...o });
const HORSES = [
  like({}),
  like({ hz: 4.4, lift: 0.08, drag: 0.13, drop: 0.07, neck: [-0.02, 0.2, 0.26], feet: [[0.16, 0.74], [-0.02, 0.56], [0.34, -0.84], [0.04, -0.5]] }), // paso fino: quick showy little steps, neck up, chin in
  like({ hz: 1.7, drop: 0.24, pitch: -0.25, drag: 0.34, neck: [0.3, 0.14, 0.05], feet: [[0.18, 0.9], [-0.02, 0.62], [0.34, -0.5], [0.1, -0.2]] }), // reiner: sits right down on its hocks like a sliding stop
  like({ bank: 0.5, hz: 2.2, yaw: 0.16, wob: 1.25 }),
];
const SLIDE = {
  horse: HORSES[0],
  bull: like({ bank: 0.42, more: 0.05, hz: 2.0, lift: 0.045, drop: 0.17, pitch: 0.03, chest: 0.12, drag: 0.34, wob: 0.7, neck: [0.12, 0.1, 0.06], up: 0.9, look: 0.26, feet: [[0.3, 0.8], [-0.1, 0.4], [0.46, -1.0], [-0.02, -0.5]] }), // shoulder down, ploughs through
  moose: like({ bank: 0.4, more: 0.055, hz: 1.35, lift: 0.06, drop: 0.12, drag: 0.36, wob: 2.1, wobHz: 0.55, neck: [0.32, 0.08, -0.04], up: 1.0, look: 0.28, feet: [[0.28, 0.92], [-0.1, 0.46], [0.5, -1.0], [-0.04, -0.4]] }), // a barge, antlers tipping
  deer: like({ hz: 3.5, lift: 0.08, drag: 0.16, drop: 0.05, yaw: 0.13, neck: [-0.14, -0.04, 0.16], feet: [[0.08, 0.7], [0.26, 0.86], [0.42, -0.9], [0.1, -0.34]] }), // light, one foreleg crossing over the other
  reindeer: like({ hz: 3.0, lift: 0.07, drag: 0.18, drop: 0.09, neck: [0.06, -0.02, 0.06], feet: [[0.1, 0.7], [0.22, 0.84], [0.42, -0.94], [0.08, -0.36]] }),
  elk: like({ hz: 2.8, lift: 0.08, drag: 0.18, drop: 0.06, neck: [-0.2, -0.06, 0.26], feet: [[0.08, 0.72], [0.24, 0.88], [0.42, -0.94], [0.08, -0.36]] }),
  goat: like({ hz: 4.6, lift: 0.08, drag: 0.1, hop: 0.05, drop: 0.05, wob: 1.3, wobHz: 1.8, neck: [0.06, 0.0, 0.02], feet: [[0.16, 0.66], [0.0, 0.5], [0.34, -0.74], [0.04, -0.48]] }), // skitters
  wolf: like({ bank: 0.43, hz: 3.2, lift: 0.055, drop: 0.3, pitch: -0.03, drag: 0.4, yaw: 0.16, neck: [0.24, -0.1, -0.1], up: 1.0, look: 0.34, feet: [[0.26, 1.0], [0.0, 0.72], [0.52, -1.0], [0.1, -0.5]] }), // flat to the ground, claws out
};
// How each group of riders shows off, by kit: the outside arm all the way through, and the big pose at full charge.
const STYLE = ['hat', 'bronc', 'wings', 'hat', 'bronc', 'drag', 'hat', 'wings'];
const AT = [0, 0.5, 0.25, 0.8]; // where each hoof is in its step: diagonal pairs, never quite together

export function createSlide({ bones, B, rest, P, set, add, LEGS, mount = 'horse', move, look = 0, kit = 0 }) {
  const K = mount === 'horse' ? HORSES[look % 4] : SLIDE[mount] || BASE, style = STYLE[kit] || 'bronc', MV = move || {};
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qp = new THREE.Quaternion(), qf = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3(), pole = new THREE.Vector3(), M = new THREE.Matrix4(), Mt = new THREE.Matrix4(), MF = new THREE.Matrix4(), MH = new THREE.Matrix4(), Mi = new THREE.Matrix4();
  const R = (n) => new THREE.Vector3(...rest[B[n]]);
  const legs = LEGS.map((L) => ({ L, r: new THREE.Vector3(...rest[L[0]]), v1: [rest[L[1]][1], rest[L[1]][2]], v2: [rest[L[2]][1], rest[L[2]][2]], v3: L[3] === undefined ? null : [rest[L[3]][1], rest[L[3]][2]], at: 0, down: true, x: 0, z: 0, y: 0, tip: 0 }));
  const limbs = Object.fromEntries(['L', 'R'].flatMap((s) => [['a' + s, { up: 'au' + s, low: 'al' + s, r: R('au' + s), v1: R('al' + s), v2: R('ah' + s) }], ['l' + s, { up: 'lu' + s, low: 'll' + s, r: R('lu' + s), v1: R('ll' + s), v2: new THREE.Vector3(s === 'L' ? 0.035 : -0.035, -0.47, -0.19) }]]));
  const st = { bank: 0, vel: 0, on: false, t: 0, pop: 0, popK: 0, lv: 0, hot: 0, d: 1, w: 0, rw: 0, sag: 0, hang: 0, strikes: 0, need: 0, mix: 0, side: 0 }, was = new Float32Array(P.length), wasO = { y: 0, pitch: 0, yaw: 0, ry: 0 };

  const euler = (n, out) => { const k = B[n] * 3; return out.setFromEuler(eu.set(P[k], P[k + 1], P[k + 2])); };
  // Two-bone reach for the rider. `to` is measured from the limb's root in its parent's space, `bend` is the way the elbow or knee points.
  const reach = (limb, to, bend, w) => {
    const { v1, v2 } = limb, l1 = v1.length(), l2 = v2.length(), D = clamp(to.length(), Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.995); a.copy(to).normalize(); pole.copy(bend).addScaledVector(a, -bend.dot(a)).normalize();
    const along = (l1 * l1 - l2 * l2 + D * D) / (2 * D), side = Math.sqrt(Math.max(0, l1 * l1 - along * along)); b.copy(a).multiplyScalar(along).addScaledVector(pole, side); c.copy(a).multiplyScalar(D).sub(b).normalize(); // b = elbow, c = way the forearm points
    q0.setFromUnitVectors(v.copy(v1).normalize(), b.normalize()); c.applyQuaternion(q1.copy(q0).invert()); q1.setFromUnitVectors(v.copy(v2).normalize(), c);
    eu.setFromQuaternion(q0); set(limb.up, eu.x, eu.y, eu.z, w); eu.setFromQuaternion(q1); set(limb.low, eu.x, eu.y, eu.z, w);
  };
  const to = new THREE.Vector3(), bend = new THREE.Vector3();

  return {
    st,
    // o = { y, pitch, roll, yaw, z, ry } from the gallop; returns it with the drift laid on top.
    pose(s, dt, m, o) {
      const on = !!s.drift && !(s.air > 0.03) && !(s.spinT > 0), t = m.t, sp = s.speed || 0; st.strikes = 0;
      if (on && !st.on) { const d = Math.sign(s.drift); if (d !== st.d) { if (m.slide > 0.04) st.mix = 1; else st.side = d; } st.t = 0; st.d = d; st.vel -= st.d * 2.6; st.pop = 0; } // dig in: a flick the wrong way first, then over she goes
      if (!on && st.on && !(s.spinT > 0) && !(s.stumbT > 0) && !(s.air > 0.03)) { st.pop = 1; st.popK = 0.55 + st.lv * 0.17; }
      st.on = on; st.t += dt; if (on) st.lv = s.level || 0; st.hot = damp(st.hot, on ? st.lv : 0, 6, dt); st.pop = Math.max(0, st.pop - dt * 1.9);
      const d = st.d, tight = clamp((s.steer || 0) * d, -1, 1), hot = st.hot, W = K.wobHz, w = (st.w = sst(0, 1, m.slide)); st.mix = Math.max(0, st.mix - dt * 5); st.side = damp(st.side, st.d, 16, dt);
      const goal = on ? d * (K.bank + hot * K.more + tight * 0.07) : 0; for (let n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; n--;) { st.vel += ((goal - st.bank) * 170 - st.vel * 16.5) * h; st.bank += st.vel * h; } // a spring, so it overshoots and settles
      { const g = sst(9, 18, sp) * (1 - w) * (1 - m.air); o.roll += m.lean * 0.07 * g; add('neck1', 0, -m.lean * 0.09 * g, -m.lean * 0.1 * g); add('hips', 0, m.lean * 0.07 * g); add('ribs', 0, 0, m.lean * 0.05 * g); } // a bit more bend in an ordinary corner, so one flows into the other
      if (w > 0.004 || Math.abs(st.bank) > 0.004) {
        const dig = on ? bump(0, 0.24, st.t) : 0, wob = K.wob * w * Math.min(1, st.t * 3), slow = Math.sin(t * 5.3 * W), quick = Math.sin(t * 11.7 * W + 1), hop = K.hop * Math.abs(Math.sin(t * K.hz * Math.PI)) * w;
        const bank = st.bank + (slow * 0.032 + quick * 0.014) * wob; o.roll = o.roll * (1 - w) + bank; o.yaw = lerp(o.yaw, -d * (K.yaw + 0.02 * hot + 0.09 * tight - 0.12 * dig) + Math.sin(t * 3.4 * W) * 0.035 * wob, w);
        o.pitch = lerp(o.pitch, K.pitch - hot * 0.018 + quick * 0.012 * wob + dig * 0.1, w); o.y = lerp(o.y, -K.drop - hot * 0.02 - dig * 0.07 + slow * 0.014 * wob + hop, w); o.z = lerp(o.z, -0.04, w);
        const lean = Math.abs(bank);
        // spine bent round the inside, rump tucked under; the neck stands up out of the bank on opposite lock, like a front wheel (and out of the rider's way, seen from the front), and the head looks where it's going
        set('hips', -0.16 - dig * 0.14, d * (0.14 + 0.03 * hot), -d * 0.06, w); set('chest', 0.04 + K.chest * 0.6, -d * 0.04, d * K.chest, w);
        const nod = Math.sin(t * 6.1 * W) * 0.035 * wob, tip = Math.sin(t * 5.3 * W - 0.9) * 0.05 * wob;
        set('neck1', K.neck[0] + (MV.neck || 0) * 0.3 + dig * 0.22 + nod, d * (0.3 + 0.05 * hot), -d * lean * K.up * 0.8 + tip, w); set('neck2', K.neck[1] + (MV.neck2 || 0), d * (0.1 + 0.03 * hot), -d * lean * K.up * 0.36 + tip, w); set('head', K.neck[2] - nod * 1.5 - dig * 0.12, -d * (K.look + 0.05 * hot), -d * lean * K.up * 0.14 + tip * 1.4, w);
        add('jaw', (0.1 + 0.05 * hot) * w); add('mane1', 0, 0, d * 0.4 * w); add('mane2', 0, 0, d * 0.5 * w); // hair and tail thrown to the outside
        for (let k = 1; k <= 5; k++) add('tail' + k, k < 3 ? 0.12 * w : 0, d * [0, 0.62, 0.42, 0.26, 0.2, 0.16][k] * w + Math.sin(t * 9 - k) * 0.07 * w);
        this.rider(s, m, o, d, w, hot, t);
        this.steps(d, w, hot, dt, on, t);
      } else st.rw = 0;
      if (st.pop > 0) { // let go: light in front, both hind feet drive, everybody surges
        const u = 1 - st.pop, k = st.popK * (1 - m.air), up = bump(0, 0.62, u), kick = bump(0.22, 0.95, u); o.pitch += (-0.3 * up + 0.13 * kick) * k; o.y += 0.05 * up * k; o.z += 0.2 * bump(0, 1, u) * k;
        for (const n of ['huL', 'huR']) add(n, 0.55 * kick * k); for (const n of ['hsL', 'hsR']) add(n, -0.3 * kick * k); add('fuL', -0.4 * up * k); add('fuR', -0.34 * up * k); add('fkL', 0.5 * up * k); add('fkR', 0.6 * up * k); add('neck1', -0.12 * up * k); add('hips', 0.18 * kick * k);
        add('spine', 0.3 * up * k); add('ribs', 0.12 * up * k); add('rhead', -0.2 * up * k); o.ry += 0.05 * kick * k; }
      // straight from one drift into the opposite one: the whole pose crosses over instead of jumping
      if (st.mix > 0) { const f = sst(0, 1, st.mix); for (let i = 0; i < P.length; i++) P[i] += (was[i] - P[i]) * f; for (const k in wasO) o[k] = lerp(o[k], wasO[k], f); }
      was.set(P); for (const k in wasO) wasO[k] = o[k]; return o;
    },

    // Off the side of the saddle: seat across, torso low and in, outside boot hooked on its stirrup, inside knee out, one hand on the reins, eyes through the bend.
    rider(s, m, o, d, w, hot, t) {
      const rw = (st.rw = w * (m.jab >= 0 ? 0.12 : 1)), big = sst(2.3, 3, hot), oS = d > 0 ? 'L' : 'R', iS = d > 0 ? 'R' : 'L', out = d, sway = Math.sin(t * 5.3 * K.wobHz - 0.5) * 0.05, low = style === 'drag' ? 1 : style === 'hat' ? 0.6 : 0.25;
      st.hang = lerp(0.33, 0.4, hot / 3) + big * low * 0.04; o.ry = lerp(o.ry, -0.01 - 0.03 * big * low, rw);
      const back = style === 'wings' ? big * -0.34 : 0, roll = 0.17 + hot * lerp(-0.01, 0.02, low) + big * low * 0.05, twist = -d * 0.16;
      set('seat', 0.04, twist * 0.5, d * (0.12 + big * low * 0.08), rw); set('spine', 0.1 + back, twist, d * roll + sway, rw); set('ribs', 0.08 + back * 0.6, twist, d * roll * 0.9 + sway, rw);
      set('rhead', -0.18 - back * 0.5, -d * 0.42, -d * (0.34 + roll * 0.75), rw);
      // legs: the outside boot stays home, so that leg stretches over the saddle; the inside knee points at the dirt
      { const L = limbs['l' + oS]; euler('seat', qp).invert(); to.set(out * 0.4 + d * st.hang, 0.98 - 1.66 - o.ry, 0.12).applyQuaternion(qp).sub(L.r); bend.set(out * 0.7, 0.35, 1); reach(L, to, bend, rw); }
      { const L = limbs['l' + iS]; to.set(-out * (0.3 + 0.05 * hot), -0.5, 0.02 - 0.03 * hot); bend.set(-out * 1.0, 0.25 - 0.12 * hot, 0.75); reach(L, to, bend, rw); }
      // arms, worked out from the shoulders. qp takes the saddle's space into the ribs'
      euler('seat', qp).multiply(euler('spine', q0)).multiply(euler('ribs', q0)); qp.invert(); const oA = limbs['a' + oS], iA = limbs['a' + iS], beat = Math.sin(t * 8.2), beat2 = Math.cos(t * 8.2);
      const rein = (A, x) => { to.set(x + d * st.hang, 0.22 - o.ry, 0.5); to.y -= rest[B.spine][1]; to.z -= rest[B.spine][2]; to.applyQuaternion(euler('seat', q0).invert()); to.applyQuaternion(euler('spine', q0).invert()); to.y -= rest[B.ribs][1]; to.z -= rest[B.ribs][2]; to.applyQuaternion(euler('ribs', q0).invert()); to.sub(A.r); bend.set(Math.sign(A.r.x) * 0.8, -0.7, -0.4); reach(A, to, bend, rw); };
      const throwUp = (A, x, y, z) => { to.set(x, y, z); bend.set(Math.sign(A.r.x) * 0.4, -0.5, -0.8); reach(A, to, bend, rw); };
      if (style === 'hat') { euler('rhead', q0); to.set(out * 0.3, 0.33, 0.12).applyQuaternion(q0); to.y += rest[B.rhead][1]; to.z += rest[B.rhead][2]; to.sub(oA.r); bend.set(out, 0.35, -0.2); reach(oA, to, bend, rw); }
      else if (style === 'drag') throwUp(oA, out * lerp(0.42, 0.5, big), lerp(0.16, 0.34, big) + beat * 0.05, -0.12 + beat2 * 0.05);
      else if (style === 'wings') throwUp(oA, out * 0.5, lerp(0.2, 0.3, big) + beat * 0.06, -0.1 - 0.12 * big);
      else throwUp(oA, out * (lerp(0.36, 0.2, big) + beat2 * lerp(0.04, 0.16, big)), 0.44 + beat * 0.05 + big * 0.06, -0.05 + beat * lerp(0.03, 0.2, big));
      const free = big * (style === 'bronc' ? 0 : 1); if (free < 1) rein(iA, -out * 0.03);
      if (free > 0) { if (style === 'wings') throwUp(iA, -out * 0.5, 0.2 + beat2 * 0.06, 0.1); else { to.set(-out * 0.2, -0.52 + beat * 0.03, 0.12 + beat2 * 0.06); bend.set(-out * 0.3, 0.2, -1); reach(iA, to, bend, rw * free); } } // hands off, or a glove trailing in the dirt
    },

    // Where each hoof wants to be: planted and dragging, then a quick low step back under.
    steps(d, w, hot, dt, on, t) {
      for (let i = 0; i < 4; i++) {
        const G = legs[i], left = i % 2 === 0, outer = left === d > 0, F = K.feet[(i < 2 ? 0 : 2) + (outer ? 0 : 1)], scr = i > 1 && outer ? 1.5 : 1, stance = i > 1 && outer ? 0.62 : 0.74;
        G.at += dt * K.hz * scr * (1 + 0.08 * hot); const p = (G.at + AT[i]) % 1, was = G.down; G.down = p < stance; if (G.down && !was && on) st.strikes |= 1 << i;
        const k = G.down ? p / stance : 1 - sst(0, 1, (p - stance) / (1 - stance)), up = G.down ? 0 : Math.sin(((p - stance) / (1 - stance)) * Math.PI), dr = K.drag * (outer && i > 1 ? 1.25 : 1), chat = G.down ? Math.sin(t * 61 + i * 2.1) * 0.008 : 0;
        G.x = lerp(st.side * (F[0] + (k - 0.5) * dr * 0.35 + hot * 0.015) + chat, G.x, sst(0, 1, st.mix) * 0.8); G.z = F[1] + (0.5 - k) * dr; G.y = up * K.lift / 1.16; G.tip = G.down ? lerp(-0.12, 0.12, k) : up * 0.5; G.w = w;
      }
    },

    // Once the body is where it's going to be: bend the legs so the hooves land on y = 0. weight fades it out for jumps, falls and stumbles.
    plant(m, dt, roll, yaw) {
      const W = st.w * (1 - m.air) * (1 - m.spin) * (1 - m.stumb) * (1 - m.rear), seat = bones[B.seat]; if (st.rw > 0.001) seat.position.x -= st.side * st.hang * st.rw * (1 - m.air);
      const guard = m.land > 0 || st.pop > 0 || Math.abs(st.bank) > 0.03; if (W < 0.004 && !guard) { st.sag = 0; return; } if (m.air > 0.6 || m.spin > 0.6) return;
      const lean = bones[0], piv = bones[1], body = bones[2]; piv.position.y -= st.sag * W; for (const n of [lean, piv, body, bones[B.hips], bones[B.chest]]) n.updateMatrix(); M.multiplyMatrices(lean.matrix, piv.matrix).multiply(body.matrix); MF.multiplyMatrices(M, bones[B.chest].matrix); MH.multiplyMatrices(M, bones[B.hips].matrix);
      let short = 0; const cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (let i = 0; i < 4; i++) {
        const G = legs[i], L = G.L, root = bones[L[0]], foot = bones[L[L.length - 1]], PM = i < 2 ? MF : MH; root.position.lerp(G.r, W);
        Mt.copy(PM); for (const k of L) { bones[k].updateMatrix(); Mt.multiply(bones[k].matrix); } a.copy(HOOF).applyMatrix4(Mt); qf.setFromRotationMatrix(Mt); // where the gallop has it
        if (W < 0.004 && a.y > 0) continue;
        if (W > 0) { b.set(G.x * cy + G.z * sy, G.y, -G.x * sy + G.z * cy); a.lerp(b, W); eu.set(G.tip, yaw * 0.55, roll * 0.3); qf.slerp(q2.setFromEuler(eu), W); } const lift = Math.abs(roll) * 0.3 * 0.055 * W + Math.max(0, G.tip) * 0.05 * W; if (a.y < lift) a.y = lift;
        Mi.copy(PM).invert(); qp.setFromRotationMatrix(PM); const goal = c.copy(a);
        for (let pass = 0; pass < 2; pass++) {
          b.copy(HOOF).applyQuaternion(qf); a.copy(goal).sub(b).applyMatrix4(Mi).sub(root.position); let D = a.length(); const { v1, v2, v3 } = G;
          let hock = 0, y2 = v2[0], z2 = v2[1]; const full = v3 ? 1.2 : 1.005; if (v3) { hock = lerp(-0.95, 0.12, sst(0.5, 1.0, D / full)); y2 += v3[0] * Math.cos(hock) - v3[1] * Math.sin(hock); z2 += v3[0] * Math.sin(hock) + v3[1] * Math.cos(hock); } // hock opens as the leg does
          const l1 = Math.hypot(...v1), l2 = Math.hypot(y2, z2), max = (l1 + l2) * 0.992; if (D > max) { const over = D - max, g = Math.min(over, 0.12); if (!pass) { root.position.addScaledVector(a, g / D); short = Math.max(short, over); a.multiplyScalar(1 - g / D); D = a.length(); } if (D > max) { a.multiplyScalar(max / D); D = max; } } // shoulder slides first, then the body sinks (sag)
          const gam = Math.acos(clamp((D * D - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)); let knee = Math.atan2(v1[1], v1[0]) + gam - Math.atan2(z2, y2); knee = Math.atan2(Math.sin(knee), Math.cos(knee));
          const yy = v1[0] + y2 * Math.cos(knee) - z2 * Math.sin(knee), zz = v1[1] + y2 * Math.sin(knee) + z2 * Math.cos(knee), rz = Math.asin(clamp(-a.x / yy, -0.8, 0.8)), rx = Math.atan2(a.z, a.y) - Math.atan2(zz, yy * Math.cos(rz)), ax = Math.atan2(Math.sin(rx), Math.cos(rx));
          root.rotation.set(ax, 0, rz); bones[L[1]].rotation.set(knee, 0, 0); if (v3) bones[L[2]].rotation.set(hock, 0, 0);
          q0.copy(qp).multiply(root.quaternion).multiply(q1.setFromAxisAngle(X, knee + hock)); q1.copy(q0).invert().multiply(qf); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); const an = 2 * Math.acos(clamp(q1.w, -1, 1)); if (an > 1.0) q1.slerp(I, 1 - 1.0 / an); foot.quaternion.copy(q1); qf.copy(q0).multiply(q1); // pastern only bends so far
        }
      }
      st.need = short; st.sag = damp(st.sag, clamp(st.sag + short - 0.1, 0, 0.3), 14, dt);
    },
  };
}
