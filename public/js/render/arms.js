// The weapons. Every one lands on the same frame with the same reach; only the show is different.
// They are drawn life size and never stretched to meet a far rival: the rider leans further and the slash in the air covers the rest.
// The models, and everything a player can change on one, are in armory.js. They stand on their grip at the origin and run up +Y; +Z is the side that does the hitting.
import { riderOf, armOf } from '../shared/builds.js';
import * as THREE from 'three';
import { armModel } from './armory.js';
import { swingOf } from '../shared/riders.js';
const PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
// Every swing is worked out backwards from the rider it is going to hit: `to` is the line from the hand to them, `from` is where the weapon is wound up (off that line, in the horse's own space: +y up, +z forward).
// wind = how far back it is cocked, past = how far it carries on afterwards (radians). at = the bit that touches: up the handle, and out to the hitting side. y, near = where on the victim: height above their ribs, and how far short of their middle.
const MOVE = {
  sabre: { path: 'swing', from: [0, 0.8, -0.5], wind: 2.1, past: 1.0, at: [1.05, 0.08], y: 0.1, near: 0 },
  hammer: { path: 'swing', from: [0, 1, -0.12], wind: 2.3, past: 0.75, at: [1.05, 0.28], y: 0.5, near: 0.1 },
  sword: { path: 'swing', from: [0, 0.85, -0.45], wind: 2.0, past: 0.95, at: [1.2, 0.05], y: 0.1, near: 0 },
  gun: { path: 'aim', from: [0, 1, 0], wind: 1.15, past: 0.8, at: [0.98, 0], y: 0.15, near: 0.45, z: -0.3 },
  bat: { path: 'swing', from: [0, 0.7, -0.7], wind: 2.4, past: 0.9, at: [0.92, 0.08], y: 0.35, near: 0.2 },
  scythe: { path: 'swing', from: [0, 1, 0.1], wind: 2.1, past: 0.9, at: [1.1, 0.61], fit: 0.85, y: 0.35, near: 0 },
  axe: { path: 'swing', from: [0, 1, -0.2], wind: 2.4, past: 0.8, at: [0.82, 0.32], y: 0.4, near: 0.1 },
  spear: { path: 'poke', from: [0, 1, -0.2], wind: 0.7, past: -0.15, at: [2, 0], y: 0, near: 0.1 },
  knife: { path: 'swing', from: [0, 0.5, -0.85], wind: 2.2, past: 1.1, at: [0.75, 0.07], fit: 1.25, y: 0.15, near: 0 },
  pick: { path: 'swing', from: [0, 1, -0.1], wind: 2.4, past: 0.6, at: [0.8, 0.42], y: 0.45, near: 0.1 },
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
// The stroke left in the air. a.x runs from its tail (0) to the weapon (1), a.y from the outside in. s = which one: 0 is the dry brush everybody starts with.
const SLASH = ['own', 'clean', 'flame', 'lines', 'sparks', 'ghost'];
export const slashPaint = (look) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(armOf(look).slashC || riderOf(look).color) }, k: { value: 0 }, s: { value: Math.max(0, SLASH.indexOf(armOf(look).slash)) } }, vertexShader: 'attribute vec2 al; varying vec2 a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: `varying vec2 a; uniform vec3 c; uniform float k,s; float h(float n){ return fract(sin(n*91.7)*4375.5); }
    void main(){ vec3 q=c; float o=k;
      if(s<0.5){ float b=a.y*11.0, i=floor(b), start=h(i)*0.75, hair=step(start,a.x)*step(abs(fract(b)-0.5),0.2+0.3*a.x)*step(h(i+floor(a.x*17.0)*7.0),0.45+0.6*a.x); if(hair<0.5) discard; q=h(i*3.0)<0.3?vec3(0.03,0.01,0.03):c; }
      else if(s<1.5){ if(a.y>a.x*1.05) discard; q=a.y<0.13?mix(c,vec3(1.0),0.75):c; o*=a.y<0.13?1.0:0.35+0.5*a.x; }
      else if(s<2.5){ float w=0.5+0.5*sin(a.y*19.0+a.x*4.0), t=0.62*w+0.18*sin(a.y*43.0); if(a.x<t*0.9) discard; q=a.x>t+0.42?mix(c,vec3(1.0,0.95,0.7),0.8):a.x>t+0.14?c:c*0.45; }
      else if(s<3.5){ float b=a.y*4.0, i=floor(b); if(abs(fract(b)-0.5)>0.04+0.13*a.x||a.x<0.2*h(i+3.0)) discard; q=mod(i,2.0)<0.5?mix(c,vec3(1.0),0.55):c; }
      else if(s<4.5){ vec2 g=vec2(a.x*11.0,a.y*4.0), i=floor(g), f=abs(fract(g)-0.5); float n=h(i.x+i.y*13.0); if(n>0.18+0.6*a.x||f.x+f.y>0.12+0.36*n*(0.4+a.x)) discard; q=n<0.2?vec3(1.0):c; }
      else { float b=a.x*4.0; if(fract(b)<0.42) discard; o*=0.25+0.7*a.x; }
      gl_FragColor=vec4(q,o); }` });
// Where a hanging charm points: down, but flung outward and left behind while the weapon is moving.
const hang = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), turn = new THREE.Quaternion();
export function createArm(look) {
  const kind = armOf(look).id, m = MOVE[swingOf(kind)] || MOVE.sabre, group = new THREE.Group(); group.visible = false; let model = null;
  const to = new THREE.Vector3(1, 0, 0), back = new THREE.Vector3(0, 1, 0); let size = 1, span = 1, over = 0; // aimed afresh until it lands, then left alone while they fly off. over = how far past the weapon's own length they are, 0 to 1: the lean and the slash make it up
  // Never aimed far back: that way lies the camera.
  const point = (hand, x, t) => { mid.set(t?.on ? t.x : x * 2.7, (t?.on ? t.y : 2.15) + m.y, (t?.on ? clamp(t.z - 0.3, -0.8, 3) : 0.2) + (m.z || 0)).sub(hand); const flat = Math.hypot(mid.x, mid.z) || 1, k = Math.max(0.3, flat - m.near) / flat; mid.x *= k; mid.z *= k; const l = mid.length() || 1; to.copy(mid).multiplyScalar(1 / l); back.fromArray(m.from).addScaledVector(to, -back.dot(to)).normalize(); return l; };
  const dir = (a, out) => out.copy(to).multiplyScalar(Math.cos(a)).addScaledVector(back, Math.sin(a));
  // The smear: a dry brush stroke through where the business end has just been. Worked out from the swing itself, so it is smooth at any frame rate. Thin, so you see through to the riders.
  const pos = new Float32Array((RIB + 1) * 6), al = new Float32Array((RIB + 1) * 4), g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < RIB; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  for (let i = 0; i <= RIB; i++) { al[i * 4] = al[i * 4 + 2] = i / RIB; al[i * 4 + 1] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(al, 2)); g.setIndex(ix);
  const smear = new THREE.Mesh(g, slashPaint(look)); smear.frustumCulled = false; smear.visible = false;
  const holder = new THREE.Group(); group.add(holder); const REST = new THREE.Vector3();
  return {
    kind, group, smear,
    // Bends the rider into it. set/add write bone angles; returns how hard the body is thrown over. t = who it is aimed at, see `aimAt` in stage.js
    pose(u, x, set, add, t) {
      const d = x > 0 ? 'L' : 'R', o = x > 0 ? 'R' : 'L', w = sst(-0.02, 0.06, u) * (1 - sst(0.78, 1, u)), hit = sst(COCKED, HIT_AT, u) * (1 - sst(0.6, 1, u)), cock = (1 - sst(COCKED, HIT_AT, u)) * w;
      if (u < HIT_AT) point(REST.set(x * 0.55, 2.1, 0.1), x, t); dir(theta(m, u), d0); const lift = Math.acos(clamp(-d0.y, -1, 1));
      const far = hit * over; set('au' + d, clamp(-d0.z * 0.9, -1.2, 1), 0, x * clamp(lift, 0.7, 2.75), w); set('al' + d, -0.75 * cock, 0, 0, w);
      add('spine', (m.path === 'swing' ? 0.3 : 0.1) * hit - 0.18 * cock, -x * 0.25 * hit + x * 0.3 * cock, x * 0.34 * cock - x * (0.55 * hit + 0.22 * far)); add('seat', 0, 0, -x * (0.16 * hit + 0.16 * far)); // lean away to load it, then throw the whole body in
      if (m.path === 'aim') add('spine', -0.15 * Math.sin(clamp((u - HIT_AT) / 0.55, 0, 1) * PI), 0, x * 0.75 * Math.sin(clamp((u - HIT_AT) / 0.55, 0, 1) * PI)); // and the cannon throws them back
      set('au' + o, -0.6, 0, -x * lerp(0.7, 1.9, hit), w); set('al' + o, -0.35, 0, 0, w); set('rhead', 0, x * 0.75, x * 0.1, w); return 0.16 * cock + 0.12 * hit;
    },
    hide() { group.visible = smear.visible = false; },
    // hand = where it is held, in the same space the group lives in.
    place(u, x, hand, t) {
      if (!model) { model = armModel(look); if (m.fit) model.group.scale.setScalar(m.fit); holder.add(model.group); }
      if (u < HIT_AT + 0.02) { const far = point(hand, x, t); size = clamp(far / m.len, 0.95, 1.12); span = far; over = clamp((far / size - m.len) / 1.6, 0, 1); holder.position.y = clamp(far / size - m.len, -0.3, 0); } // too near and they choke up on the handle
      group.visible = true; const big = size * sst(-0.05, 0.05, u) * (1 - sst(0.84, 1, u)); group.scale.setScalar(Math.max(0.001, big)); group.position.copy(hand);
      const a = theta(m, u); dir(a, d0); if (m.path === 'swing') ez.copy(dir(a - 0.02, d1)).sub(d0); else ez.set(0, 1, 0); if (m.path === 'poke') group.position.addScaledVector(d0, thrust(u) * size);
      ez.addScaledVector(d0, -ez.dot(d0)).normalize(); ex.crossVectors(d0, ez); M.makeBasis(ex, d0, ez); group.quaternion.setFromRotationMatrix(M);
      if (model.charm) { const fling = m.path === 'aim' ? 0 : sst(COCKED, HIT_AT * 0.8, u) * (1 - sst(HIT_AT, HIT_AT + 0.25, u)); hang.copy(DOWN).applyQuaternion(turn.copy(group.quaternion).invert()); hang.y += fling * 1.6; hang.z -= fling * 1.1 - Math.sin(u * 34) * 0.35 * sst(HIT_AT, HIT_AT + 0.1, u) * (1 - u); model.charm.quaternion.setFromUnitVectors(DOWN, hang.normalize()); }
      const k = sst(COCKED, HIT_AT * 0.75, u) * (1 - sst(HIT_AT + 0.05, HIT_AT + 0.2, u)); smear.visible = k > 0.01 && m.path === 'swing'; if (!smear.visible) return; smear.material.uniforms.k.value = k * 0.85;
      const from = Math.max(COCKED, u - 0.12), own = (m.len + 0.12 + holder.position.y) * big, L = Math.max(own, Math.min(span, own * 1.7) * big); for (let i = 0; i <= RIB; i++) { dir(theta(m, lerp(from, u, i / RIB)), d1); const q = i * 6, n = L * lerp(0.97, Math.min(0.72, own / L), i / RIB); pos[q] = hand.x + d1.x * L; pos[q + 1] = hand.y + d1.y * L; pos[q + 2] = hand.z + d1.z * L; pos[q + 3] = hand.x + d1.x * n; pos[q + 4] = hand.y + d1.y * n; pos[q + 5] = hand.z + d1.z * n; }
      g.attributes.position.needsUpdate = true;
    },
    dispose() { model?.dispose(); g.dispose(); smear.material.dispose(); group.removeFromParent(); smear.removeFromParent(); },
  };
}
