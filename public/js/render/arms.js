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
// Every swing is worked out backwards from the rider it is going to hit: `to` is the line from the hand to them, `from` is where the weapon is wound up (off that line, in the horse's own space: +y up, +z forward).
// wind = how far back it is cocked, past = how far it carries on afterwards (radians). at = the bit that touches: up the handle, and out to the hitting side. y, near = where on the victim: height above their ribs, and how far short of their middle.
const MOVE = {
  boot: { path: 'leg', from: [0, 1, 0], wind: 0, past: 0, at: [1.09, 0], y: -0.25, near: 0.5, z: -0.35, big: [1.2, 1.4] },
  hammer: { path: 'swing', from: [0, 1, -0.12], wind: 2.3, past: 0.75, at: [1.75, 0.55], y: 0.5, near: 0.1, big: [1.25, 1.45] },
  sword: { path: 'swing', from: [0, 0.85, -0.45], wind: 2.0, past: 0.95, at: [1.75, 0.15], y: 0.1, near: 0, big: [1.15, 1.45] },
  gun: { path: 'aim', from: [0, 1, 0], wind: 1.15, past: 0.95, at: [1.57, 0], y: 0.15, near: 0.45, z: -0.3, big: [1.15, 1.5] },
  guitar: { path: 'swing', from: [0, 1, -0.3], wind: 2.5, past: 0.8, at: [1.35, 0.5], y: 0.4, near: 0.4, big: [1.15, 1.35] },
  scythe: { path: 'swing', from: [0, 1, 0.1], wind: 2.1, past: 0.9, at: [1.85, 1.15], y: 0.35, near: 0, big: [1.1, 1.4] },
  pan: { path: 'swing', from: [0, 0.62, -0.78], wind: 2.1, past: 0.9, at: [1.32, 0.1], y: 0.3, near: 0.45, big: [1.25, 1.3] },
  cactus: { path: 'poke', from: [0, 1, -0.2], wind: 1.0, past: -0.25, at: [2, 0], y: 0, near: 0.35, big: [1.05, 1.4] },
};
for (const m of Object.values(MOVE)) { m.lead = Math.atan2(m.at[1], m.at[0]); m.len = Math.hypot(m.at[0], m.at[1]); }
export const SPAN = 0.76, HIT_AT = 0.18 / SPAN; // the weapon connects on the very beat the sim lands the blow (SWING in world.js): wind up where you can see it, then snap
const COCKED = HIT_AT * 0.5, STUCK = HIT_AT + 0.09; // back it goes, down it comes, and it stays planted in them for a beat before it swings on through
const theta = (m, u) => {
  if (u < HIT_AT) return m.wind * (1 - Math.pow(clamp((u - COCKED) / (HIT_AT - COCKED), 0, 1), 1.6)) + (m.path === 'swing' ? m.lead : 0);
  if (m.path === 'aim') return m.past * Math.sin(clamp((u - HIT_AT) / 0.55, 0, 1) * PI); // it kicks
  return (m.path === 'swing' ? m.lead : 0) - m.past * (1 - (1 - clamp((u - STUCK) / 0.4, 0, 1)) ** 2.2);
};
const thrust = (u) => (u < HIT_AT ? lerp(-0.9, 0, sst(COCKED, HIT_AT, u)) : Math.sin((u - HIT_AT) * 70) * 0.09 * (1 - sst(HIT_AT, HIT_AT + 0.27, u)) - 0.3 * sst(0.45, 0.9, u)); // out like a piston, then it shivers
const RIB = 14, d0 = new THREE.Vector3(), d1 = new THREE.Vector3(), ex = new THREE.Vector3(), ez = new THREE.Vector3(), mid = new THREE.Vector3(), M = new THREE.Matrix4();
export function createArm(look) {
  const kind = ARMS[look].id, m = MOVE[kind], group = new THREE.Group(); group.visible = false; let model = null;
  const to = new THREE.Vector3(1, 0, 0), back = new THREE.Vector3(0, 1, 0); let size = 1; // aimed afresh until it lands, then left alone while they fly off
  // Never aimed far back: that way lies the camera.
  const point = (hand, x, t) => { mid.set(t?.on ? t.x : x * 2.7, (t?.on ? t.y : 2.15) + m.y, (t?.on ? clamp(t.z - 0.3, -0.8, 3) : 0.2) + (m.z || 0)).sub(hand); const flat = Math.hypot(mid.x, mid.z) || 1, k = Math.max(0.3, flat - m.near) / flat; mid.x *= k; mid.z *= k; const l = mid.length() || 1; to.copy(mid).multiplyScalar(1 / l); back.fromArray(m.from).addScaledVector(to, -back.dot(to)).normalize(); return l; };
  const dir = (a, out) => out.copy(to).multiplyScalar(Math.cos(a)).addScaledVector(back, Math.sin(a));
  // The smear: a dry brush stroke through where the business end has just been. Worked out from the swing itself, so it is smooth at any frame rate. Thin, so you see through to the riders.
  const pos = new Float32Array((RIB + 1) * 6), al = new Float32Array((RIB + 1) * 4), g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < RIB; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  for (let i = 0; i <= RIB; i++) { al[i * 4] = al[i * 4 + 2] = i / RIB; al[i * 4 + 1] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 2)); g.setIndex(ix);
  const smear = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(kind === 'scythe' ? '#7fe9ff' : RIDERS[look].color) }, k: { value: 0 } }, vertexShader: 'attribute vec2 al; varying vec2 a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: `varying vec2 a; uniform vec3 c; uniform float k; float h(float n){ return fract(sin(n*91.7)*4375.5); }
    void main(){ float b=a.y*11.0, i=floor(b), start=h(i)*0.75, hair=step(start,a.x)*step(abs(fract(b)-0.5),0.2+0.3*a.x)*step(h(i+floor(a.x*17.0)*7.0),0.45+0.6*a.x); if(hair<0.5) discard; gl_FragColor=vec4(h(i*3.0)<0.3?vec3(0.03,0.01,0.03):c,k); }` })); smear.frustumCulled = false; smear.visible = false;
  const holder = new THREE.Group(); group.add(holder); const REST = new THREE.Vector3();
  return {
    kind, group, smear,
    // Bends the rider into it. set/add write bone angles; returns how hard the body is thrown over. t = who it is aimed at, see `aimAt` in stage.js
    pose(u, x, set, add, t) {
      const d = x > 0 ? 'L' : 'R', o = x > 0 ? 'R' : 'L', w = sst(-0.02, 0.06, u) * (1 - sst(0.78, 1, u)), hit = sst(COCKED, HIT_AT, u) * (1 - sst(0.6, 1, u)), cock = (1 - sst(COCKED, HIT_AT, u)) * w;
      if (u < HIT_AT) point(REST.set(x * 0.55, 2.1, 0.1), x, t); dir(theta(m, u), d0); const lift = Math.acos(clamp(-d0.y, -1, 1));
      set('au' + d, clamp(-d0.z * 0.9, -1.2, 1), 0, x * clamp(lift, 0.7, 2.75), w); set('al' + d, -0.75 * cock, 0, 0, w);
      add('spine', (m.path === 'swing' ? 0.3 : 0.1) * hit - 0.18 * cock, -x * 0.25 * hit + x * 0.3 * cock, x * 0.34 * cock - x * 0.55 * hit); add('seat', 0, 0, -x * 0.16 * hit); // lean away to load it, then throw the whole body in
      if (m.path === 'aim') add('spine', -0.15 * Math.sin(clamp((u - HIT_AT) / 0.55, 0, 1) * PI), 0, x * 0.75 * Math.sin(clamp((u - HIT_AT) / 0.55, 0, 1) * PI)); // and the cannon throws them back
      set('au' + o, -0.6, 0, -x * lerp(0.7, 1.9, hit), w); set('al' + o, -0.35, 0, 0, w); set('rhead', 0, x * 0.75, x * 0.1, w); return 0.16 * cock + 0.12 * hit;
    },
    hide() { group.visible = smear.visible = false; },
    // hand = where it is held, in the same space the group lives in.
    place(u, x, hand, t) {
      if (!model) { model = BUILD[kind](kind === 'scythe' ? '#eaffff' : RIDERS[look].color); holder.add(model); }
      if (u < HIT_AT + 0.02) { const far = point(hand, x, t); size = clamp(far / m.len, m.big[0], m.big[1]); holder.scale.y = clamp(far / m.len / size, 1, 1.8); holder.position.y = kind === 'boot' ? 0 : clamp(far / size - m.len, kind === 'gun' ? -0.35 : -0.9, 0); } // too near and they choke up on the handle, too far and it stretches
      group.visible = true; const big = size * sst(-0.05, 0.05, u) * (1 - sst(0.84, 1, u)); group.scale.setScalar(Math.max(0.001, big)); group.position.copy(hand);
      const a = theta(m, u); dir(a, d0); if (m.path === 'leg') { ez.set(0, 0.95, 0.3); const load = 1 - sst(COCKED, HIT_AT, u); group.position.addScaledVector(d0, -0.75 * size * load); group.scale.multiplyScalar(1 - 0.35 * load); } else if (m.path === 'swing') ez.copy(dir(a - 0.02, d1)).sub(d0); else ez.set(0, 1, 0); if (m.path === 'poke') group.position.addScaledVector(d0, thrust(u) * size);
      ez.addScaledVector(d0, -ez.dot(d0)).normalize(); ex.crossVectors(d0, ez); M.makeBasis(ex, d0, ez); group.quaternion.setFromRotationMatrix(M);
      const k = sst(COCKED, HIT_AT * 0.75, u) * (1 - sst(HIT_AT + 0.05, HIT_AT + 0.2, u)); smear.visible = k > 0.01 && m.path === 'swing'; if (!smear.visible) return; smear.material.uniforms.k.value = k * 0.85;
      const from = Math.max(COCKED, u - 0.12), L = ((m.at[0] + 0.25) * holder.scale.y + holder.position.y) * big; for (let i = 0; i <= RIB; i++) { dir(theta(m, lerp(from, u, i / RIB)), d1); const q = i * 6, n = L * lerp(0.97, 0.72, i / RIB); pos[q] = hand.x + d1.x * L; pos[q + 1] = hand.y + d1.y * L; pos[q + 2] = hand.z + d1.z * L; pos[q + 3] = hand.x + d1.x * n; pos[q + 4] = hand.y + d1.y * n; pos[q + 5] = hand.z + d1.z * n; }
      g.attributes.position.needsUpdate = true;
    },
    dispose() { model?.geometry.dispose(); g.dispose(); smear.material.dispose(); group.removeFromParent(); smear.removeFromParent(); },
  };
}
