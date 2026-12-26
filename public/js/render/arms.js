// The eight ways to boot a rival. Every one lands on the same frame with the same reach; only the show is different.
// Models stand on their grip at the origin and run up +Y. +Z is the side that does the hitting.
import * as THREE from 'three';
import { merge, box, cyl, ball, tor, cone } from './props.js';
import { ARMS, RIDERS } from '../shared/riders.js';
const PI = Math.PI, STEEL = '#dfe6f2', DARK = '#17131a', WOOD = '#7a4322';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const ghostly = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#7fe9ff', emissiveIntensity: 0.55, flatShading: true });
function plate(pts, d) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }
const EDGE = [0, -PI / 2, 0]; // turns a flat cut-out so its +x becomes +Z, the hitting side
const spikes = (r, y0, y1, n, x = 0, z = 0) => Array.from({ length: n }, (_, i) => { const a = i * 2.4, y = lerp(y0, y1, i / (n - 1)); return [cone(0.028, 0.2, 4), '#fff6d8', [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [Math.sin(a) * PI / 2, 0, -Math.cos(a) * PI / 2]]; });
const BUILD = {
  boot: (c) => merge([[cyl(0.3, 0.25, 0.72, 10), c, [0, 0.36, -0.06]], [cyl(0.32, 0.32, 0.12, 10), '#f6e3c0', [0, 0.02, -0.06]], [box(0.46, 0.34, 0.98), c, [0, 0.82, 0.18]], [ball(0.27, 1), c, [0, 0.84, 0.66], [0, 0, 0], [0.92, 0.68, 1.15]], [box(0.52, 0.1, 1.28), DARK, [0, 1.04, 0.28]], [box(0.42, 0.24, 0.3), DARK, [0, 1.12, -0.2]], [box(0.05, 0.4, 0.05), '#ffd447', [0.27, 0.42, -0.06]], [box(0.05, 0.4, 0.05), '#ffd447', [-0.27, 0.42, -0.06]], [tor(0.2, 0.05, PI * 2, 8), '#ffd447', [0, 0.72, -0.5], [0, PI / 2, 0]], ...[0, 1, 2, 3, 4, 5].map((i) => [cone(0.05, 0.2, 4), '#ffd447', [0, 0.72 + Math.cos(i * PI / 3) * 0.26, -0.5 + Math.sin(i * PI / 3) * 0.26], [i * PI / 3, 0, 0]])]),
  hammer: (c) => merge([[cyl(0.055, 0.07, 1.9, 7), WOOD, [0, 0.8, 0]], [cyl(0.085, 0.085, 0.5, 7), DARK, [0, 0.05, 0]], [cyl(0.36, 0.36, 0.95, 8), '#6f7787', [0, 1.75, 0], [PI / 2, 0, 0]], [cyl(0.43, 0.43, 0.2, 8), STEEL, [0, 1.75, 0.5], [PI / 2, 0, 0]], [cyl(0.43, 0.43, 0.2, 8), STEEL, [0, 1.75, -0.5], [PI / 2, 0, 0]], [cyl(0.385, 0.385, 0.2, 8), c, [0, 1.75, 0], [PI / 2, 0, 0]]]),
  sword: (c) => merge([[cyl(0.05, 0.055, 0.6, 6), DARK, [0, -0.1, 0]], ...[-0.3, -0.16, -0.02, 0.12].map((y) => [cyl(0.062, 0.062, 0.05, 6), c, [0, y, 0]]), [box(0.09, 0.09, 0.52), '#ffd447', [0, 0.24, 0]], [plate([[-0.1, 0.26], [0.12, 0.26], [0.17, 1.3], [0.2, 2.1], [-0.03, 2.62], [-0.08, 1.8], [-0.12, 1]], 0.05), STEEL, [0, 0, 0], EDGE], [plate([[0.07, 0.3], [0.13, 0.3], [0.18, 1.3], [0.21, 2.1], [0.01, 2.58], [0.12, 2.0], [0.1, 1.3]], 0.062), '#ffffff', [0, 0, 0], EDGE], [plate([[-0.1, 0.4], [-0.05, 0.4], [-0.06, 1.6], [-0.1, 1.5]], 0.07), c, [0, 0, 0], EDGE]]),
  gun: (c) => merge([[cyl(0.17, 0.2, 1.05, 8), '#aeb7c7', [0, 0.98, 0.1]], [cyl(0.24, 0.24, 0.14, 8), STEEL, [0, 1.5, 0.1]], [cyl(0.13, 0.13, 0.02, 8), '#0a0709', [0, 1.575, 0.1]], [cyl(0.29, 0.29, 0.5, 6), '#7e879a', [0, 0.3, 0.06]], [cyl(0.3, 0.3, 0.09, 6), c, [0, 0.3, 0.06]], [box(0.24, 0.34, 0.3), '#5f6779', [0, -0.02, 0.05]], [box(0.18, 0.24, 0.62), WOOD, [0, -0.12, -0.26], [-0.35, 0, 0]], [box(0.1, 0.18, 0.2), '#ffd447', [0, -0.16, 0.26], [0.5, 0, 0]], [box(0.05, 0.12, 0.14), '#ffd447', [0, 1.42, 0.38]]]),
  guitar: (c) => merge([[box(0.12, 1.15, 0.14), '#e9c489', [0, 0.25, 0]], [box(0.16, 0.34, 0.24), DARK, [0, -0.42, 0.02]], [plate([[-0.18, 0.8], [-0.62, 0.62], [-0.44, 1.12], [-0.72, 1.95], [-0.1, 1.68], [0.56, 2.05], [0.42, 1.2], [0.74, 0.7], [0.2, 0.86]], 0.2), c, [0, 0, 0], EDGE], [plate([[-0.2, 0.95], [-0.32, 1.2], [-0.4, 1.62], [0.02, 1.5], [0.36, 1.68], [0.24, 1.1], [0.1, 0.95]], 0.23), '#fff3dc', [0, 0, 0], EDGE], ...[1.1, 1.35].map((y) => [box(0.27, 0.1, 0.3), DARK, [0, y, 0]]), ...[-0.06, 0, 0.06].map((z) => [box(0.25, 1.7, 0.012), '#ffffff', [0, 0.65, z]])]),
  scythe: (c) => merge([[cyl(0.045, 0.06, 2.5, 6), '#3a3340', [0, 0.95, 0]], [cyl(0.08, 0.08, 0.14, 6), '#8ff2ff', [0, 0.5, 0]], [cyl(0.1, 0.1, 0.26, 6), '#8ff2ff', [0, 2.14, 0]], [plate([[-0.2, 2.26], [0.35, 2.38], [0.9, 2.2], [1.34, 1.72], [1.52, 1.2], [1.12, 1.62], [0.66, 1.92], [0, 2.02]], 0.05), c, [0, 0, 0], EDGE]], ghostly),
  pan: (c) => merge([[cyl(0.06, 0.075, 0.95, 7), DARK, [0, 0.3, 0]], [tor(0.09, 0.03, PI * 2, 8), c, [0, -0.24, 0], [0, PI / 2, 0]], [cyl(0.62, 0.5, 0.18, 16), '#3d3a45', [0, 1.32, 0], [-PI / 2, 0, 0]], [cyl(0.52, 0.52, 0.02, 16), '#6b6776', [0, 1.32, -0.09], [PI / 2, 0, 0]], [cyl(0.46, 0.46, 0.03, 16), c, [0, 1.32, 0.095], [PI / 2, 0, 0]], [ball(0.27, 1), '#ffffff', [0.05, 1.34, -0.11], [0, 0, 0], [1, 1.1, 0.16]], [ball(0.12, 1), '#ffb81f', [0.05, 1.36, -0.15], [0, 0, 0], [1, 1, 0.55]]]),
  cactus: () => merge([[cyl(0.13, 0.17, 0.5, 8), '#4a7a1c', [0, 0, 0]], [cyl(0.29, 0.2, 1.7, 9), '#6fb52a', [0, 1.05, 0]], [ball(0.29, 1), '#6fb52a', [0, 1.9, 0]], ...[1, -1].flatMap((k) => { const y = k > 0 ? 1.05 : 1.35; return [[cyl(0.13, 0.13, 0.45, 7), '#5fa023', [0, y, k * 0.38], [PI / 2, 0, 0]], [ball(0.14, 0), '#5fa023', [0, y, k * 0.6]], [cyl(0.13, 0.13, 0.5, 7), '#79c22f', [0, y + 0.25, k * 0.6]], [ball(0.13, 0), '#79c22f', [0, y + 0.5, k * 0.6]]]; }), ...spikes(0.36, 0.4, 1.9, 22), [ball(0.15, 0), '#ff4fa0', [0, 2.2, 0]], [ball(0.08, 0), '#ffd447', [0, 2.33, 0]]]),
};
// path: over = over the shoulder and down, slash = high behind to low in front, up = from the stirrup, poke = straight out, aim = a gun. a = cocked, landed, followed through (radians). len = grip to tip.
const MOVE = {
  boot: { path: 'leg', a: [0, 0, 0], len: 1.1, in: 0.3 }, hammer: { path: 'over', a: [-0.9, 1.62, 1.95], len: 1.95, in: 1.2 }, sword: { path: 'slash', a: [-1.75, 0.05, 0.6], len: 2.6, in: 0.5 }, gun: { path: 'aim', a: [0, 0, 0.95], len: 1.6, in: 0 },
  guitar: { path: 'over', a: [-1.5, 1.5, 2.1], len: 1.95, in: 0.7 }, scythe: { path: 'over', a: [-1.9, 1.15, 2.2], len: 2.35, in: 1.0 }, pan: { path: 'up', a: [0.15, 1.75, 2.75], len: 1.8, in: 0.7 }, cactus: { path: 'poke', a: [0, 0, 0], len: 2.2, in: 0.5 },
};
export const SPAN = 0.76, HIT_AT = 0.18 / SPAN; // the weapon connects on the very beat the sim lands the blow (SWING in world.js): wind up where you can see it, then snap
const angle = (m, u) => u < HIT_AT ? lerp(m.a[0], m.a[1], sst(HIT_AT * 0.45, HIT_AT, u)) : lerp(m.a[1], m.a[2], 1 - (1 - clamp((u - HIT_AT) / 0.5, 0, 1)) ** 2.4);
function aim(m, u, x, out, nudge = 0) { // which way the weapon points, in the horse's own space. x = +1 for the left side
  const a = angle(m, u) + nudge; if (m.path === 'over') return out.set(x * Math.sin(a), Math.cos(a), 0.16).normalize(); if (m.path === 'slash') return out.set(x * Math.cos(a), 0.12 - 0.8 * Math.sin(a), Math.sin(a) * 0.8).normalize(); if (m.path === 'up') return out.set(x * Math.sin(a), -Math.cos(a), 0.25).normalize();
  const buck = m.path === 'aim' ? Math.sin(clamp((u - HIT_AT) / 0.55, 0, 1) * PI) * m.a[2] : 0.08; return out.set(x * Math.cos(buck), Math.sin(buck), 0.05).normalize();
}
const thrust = (u) => (u < HIT_AT ? lerp(-1.2, 0.16, sst(HIT_AT * 0.45, HIT_AT, u)) : 0.16 * (1 - sst(0.45, 0.9, u))) + Math.sin(u * 70) * 0.1 * (1 - sst(HIT_AT, HIT_AT + 0.27, u)); // out like a piston, then it shivers
const RIB = 14, d0 = new THREE.Vector3(), d1 = new THREE.Vector3(), ex = new THREE.Vector3(), ez = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
export function createArm(look) {
  const kind = ARMS[look].id, m = MOVE[kind], group = new THREE.Group(); group.visible = false; let model = null;
  // The smear: a ribbon through where the tip has just been. Worked out from the swing itself, so it is smooth at any frame rate.
  const pos = new Float32Array((RIB + 1) * 6), al = new Float32Array((RIB + 1) * 2), g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < RIB; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 1)); g.setIndex(ix);
  const smear = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(kind === 'scythe' ? '#7fe9ff' : RIDERS[look].color) }, k: { value: 0 } }, vertexShader: 'attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying float a; uniform vec3 c; uniform float k; void main(){ float t=clamp(a,0.0,1.0); vec3 q=mix(c*1.15,vec3(1.6,1.55,1.4),smoothstep(0.55,0.8,t)); gl_FragColor=vec4(q,smoothstep(0.02,0.35,t)*k); }' })); smear.frustumCulled = false; smear.visible = false;
  const holder = new THREE.Group(); group.add(holder);
  return {
    kind, group, smear,
    // Bends the rider into it. set/add write bone angles; returns how hard the body is thrown over.
    pose(u, x, set, add) {
      const d = x > 0 ? 'L' : 'R', o = x > 0 ? 'R' : 'L', w = sst(-0.02, 0.06, u) * (1 - sst(0.78, 1, u)), a = angle(m, u), hit = sst(HIT_AT * 0.45, HIT_AT, u) * (1 - sst(0.6, 1, u)); let up = 0;
      if (m.path === 'over') { set('au' + d, -0.35, 0, x * clamp(PI - Math.abs(a) * 0.85, 1.2, 2.9), w); add('spine', 0.25 * hit, 0, x * (0.35 * (1 - hit) * w) - x * 0.6 * hit); up = lerp(0.3 * w, 0.1, hit); }
      else if (m.path === 'slash') { set('au' + d, 0, -x * clamp(a, -1.2, 1.2) * 0.75, x * (1.55 - a * 0.45), w); add('spine', 0.1 * hit, -x * a * 0.42 * w, -x * 0.42 * hit); up = 0.14 * hit; }
      else if (m.path === 'up') { set('au' + d, -0.2, 0, x * clamp(a, 0.3, 2.7), w); add('spine', 0, 0, -x * 0.7 * (1 - hit) * w + x * 0.15 * hit); up = 0.26 * hit; }
      else if (m.path === 'poke') { set('au' + d, 0, 0, x * 1.5, w); add('spine', 0, 0, x * 0.4 * (1 - hit) * w - x * 0.6 * hit); add('seat', 0, 0, -x * 0.2 * hit); up = 0.1; }
      else { const b = Math.sin(clamp((u - HIT_AT) / 0.55, 0, 1) * PI); set('au' + d, 0, 0, x * (1.55 + b * 0.8), w); add('spine', -0.1 * b, 0, x * 0.5 * b); up = 0.05; }
      set('al' + d, 0.65, x * 0.65, 0, w); set('au' + o, -0.6, 0, -x * lerp(0.7, 1.9, hit), w); set('al' + o, -0.35, 0, 0, w); set('rhead', 0, x * 0.75, x * 0.1, w); return up;
    },
    hide() { group.visible = smear.visible = false; },
    // hand = where it is held, in the same space the group lives in.
    place(u, x, hand, s = 1) {
      if (!model) { model = BUILD[kind](kind === 'scythe' ? '#eaffff' : RIDERS[look].color); holder.add(model); }
      group.visible = true; const big = s * sst(-0.05, 0.035, u) * (1 - sst(0.84, 1, u)) * (1 + 0.28 * Math.sin(clamp(u / 0.3, 0, 1) * PI)); group.scale.setScalar(Math.max(0.001, big)); group.position.copy(hand);
      aim(m, u, x, d0); if (m.path === 'aim' || m.path === 'leg' || m.path === 'poke') ez.copy(UP); else ez.subVectors(aim(m, u, x, d1, 0.02), d0); if (m.path === 'poke') group.position.addScaledVector(d0, thrust(u) * s);
      if (m.path === 'leg') ez.set(0, 0.96, 0.28); ez.addScaledVector(d0, -ez.dot(d0)).normalize(); ex.crossVectors(d0, ez); M.makeBasis(ex, d0, ez); group.quaternion.setFromRotationMatrix(M);
      const k = sst(HIT_AT * 0.5, HIT_AT * 0.8, u) * (1 - sst(HIT_AT + 0.08, HIT_AT + 0.3, u)); smear.visible = k > 0.01 && m.path !== 'aim' && m.path !== 'leg' && m.path !== 'poke'; if (!smear.visible) return; smear.material.uniforms.k.value = k * 0.92;
      const from = Math.max(HIT_AT * 0.45, u - 0.13); for (let i = 0; i <= RIB; i++) { const t = i / RIB; aim(m, lerp(from, u, t), x, d1); const L = m.len * big, q = i * 6, th = lerp(0.8, m.in / m.len, t); pos[q] = hand.x + d1.x * L; pos[q + 1] = hand.y + d1.y * L; pos[q + 2] = hand.z + d1.z * L; pos[q + 3] = hand.x + d1.x * L * th; pos[q + 4] = hand.y + d1.y * L * th; pos[q + 5] = hand.z + d1.z * L * th; al[i * 2] = t; al[i * 2 + 1] = t * 0.45; }
      g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true;
    },
    dispose() { model?.geometry.dispose(); g.dispose(); smear.material.dispose(); group.removeFromParent(); smear.removeFromParent(); },
  };
}
