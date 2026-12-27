// How each trail is lit: where the low sun stands, what colour its shadows are, the rim it puts on riders, the shafts, the glow and the film grade.
// No imports: the rider worker reads this too. Colours are screen colours, "#rrggbb". To retune a trail, change its line in LIGHT.
// turn = degrees off the way you ride out of the gate (0 = straight into the sun, + = to the right). alt = how high the sun is drawn (sine). low = how high the shadow light is, lower = longer shadows.
// key = strength of the sun. cool = [colour of the shade, strength]. rim = [colour, strength]. shaft, glow = [strength, how bright a thing must be to glow]. fore = how dark the near edges of the frame go.
// lo, hi = what shadows and highlights are pushed towards, grade = how hard. lift = colour left in the blacks. ev = exposure. late = the light on the last stretch: [sun colour, share of the height left].
const L = (turn, alt, low, o) => ({ turn, alt, low, key: 1.25, cool: ['#9fb4d8', 1], rim: ['#ffd9a0', 1], shaft: 0.5, glow: [0.5, 1.5], fore: 0.4, lo: '#6a7ea8', hi: '#ffe2b4', grade: 0.5, lift: 0.03, ev: 1, late: null, ...o });
export const LIGHT = {
  rodeo: L(34, 0.2, 0.42, { cool: ['#c89a86', 0.95], rim: ['#ffe0a0', 1.1], shaft: 0.75, fore: 0.5, lo: '#8a5a48', hi: '#ffe6a4', grade: 0.62, late: ['#ffb85c', 0.6] }), // a bowl of gold dust
  river: L(-58, 0.34, 0.5, { cool: ['#7fb0e0', 1.1], rim: ['#fff4d8', 0.9], shaft: 0.3, fore: 0.3, lo: '#3f7ab0', hi: '#fff6e0', grade: 0.45 }), // clear high country morning
  sundown: L(22, 0.1, 0.34, { key: 1.4, cool: ['#7f8cd0', 1.05], rim: ['#ffae5c', 1.5], shaft: 0.9, fore: 0.5, lo: '#4f5aa8', hi: '#ffc67c', grade: 0.7, lift: 0.04, late: ['#ff7038', 0.45] }), // straight into the last of the day
  deadman: L(-72, 0.27, 0.44, { cool: ['#a4c4d0', 1], rim: ['#fffbe6', 1], shaft: 0.35, fore: 0.42, lo: '#5f8fa8', hi: '#f2faff', grade: 0.5, glow: [0.6, 1.4] }), // bleached bone, cold shade
  ghost: L(-20, 0.24, 0.46, { key: 1.35, cool: ['#5f8fb0', 1.15], rim: ['#a8fff0', 1.5], shaft: 0.7, glow: [0.9, 0.75], fore: 0.5, lo: '#2f6a86', hi: '#d4fff0', grade: 0.42, lift: 0.03 }), // a big moon and small lamps
  wonders: L(48, 0.3, 0.46, { cool: ['#7fc4c4', 1], rim: ['#ffe8a0', 1], shaft: 0.45, fore: 0.36, lo: '#2f8a94', hi: '#ffd070', grade: 0.55 }), // saffron light, turquoise shade
  dunes: L(12, 0.13, 0.34, { key: 1.4, cool: ['#b0608c', 0.95], rim: ['#ffc060', 1.5], shaft: 0.85, fore: 0.55, lo: '#7a2f5c', hi: '#ffb65a', grade: 0.35, lift: 0.045, late: ['#ff8a4a', 0.6] }), // red sand, plum shadows
  mine: L(0, 0.86, 0.86, { key: 1, cool: null, rim: ['#ff9a4a', 1.2], shaft: 0, glow: [0.95, 0.8], fore: 0.5, lo: '#5a4a9a', hi: '#ffc27a', grade: 0.55, lift: 0.035 }), // no sky: lava and lamps do the lighting
  falls: L(-30, 0.36, 0.52, { cool: ['#7fc09c', 1.05], rim: ['#f4ffb0', 1.1], shaft: 1, fore: 0.45, lo: '#2a7a86', hi: '#f2f7a4', grade: 0.34 }), // beams through wet leaves
  storm: L(-38, 0.16, 0.4, { key: 1.25, cool: ['#7f9cc0', 1], rim: ['#ffe6b0', 1.3], shaft: 0.55, glow: [0.55, 1.6], fore: 0.6, lo: '#3a5a86', hi: '#fff0cc', grade: 0.65, late: ['#ffc46c', 0.8] }), // one slit of light under the cloud
  peak: L(40, 0.18, 0.4, { cool: ['#7f9cf0', 1.1], rim: ['#ffb0a0', 1.3], shaft: 0.5, fore: 0.36, lo: '#4a62c0', hi: '#ffcdb4', grade: 0.46, glow: [0.45, 1.7], late: ['#ff8a8a', 0.6] }), // pink on the snow, blue in the shade
  neon: L(60, 0.4, 0.55, { key: 1.05, cool: ['#7fae8c', 0.95], rim: ['#c8ff70', 1.4], shaft: 0.25, glow: [1.1, 0.62], fore: 0.62, lo: '#2f6a54', hi: '#e4f0a0', grade: 0.42, lift: 0.02 }), // murk with small hot lights in it
  bahia: L(-44, 0.15, 0.38, { key: 1.35, cool: ['#5fb4c0', 1.05], rim: ['#ffb490', 1.3], shaft: 0.65, fore: 0.42, lo: '#1f7f92', hi: '#ffc8a0', grade: 0.55, late: ['#ff8458', 0.55] }), // coral evening, sea-green shade
  herd: L(-14, 0.14, 0.36, { key: 1.35, cool: ['#a08cd0', 1.05], rim: ['#ffd0a0', 1.4], shaft: 0.8, fore: 0.42, lo: '#6a5ab0', hi: '#ffd8a8', grade: 0.6, lift: 0.04, late: ['#ff9c78', 0.6] }), // lilac prairie
  scrap: L(66, 0.22, 0.42, { cool: ['#8fb09c', 0.95], rim: ['#fff07a', 1.2], shaft: 0.5, fore: 0.55, lo: '#4a6a52', hi: '#f4ea7c', grade: 0.62, lift: 0.02 }), // sour yellow smog
  mirror: L(8, 0.12, 0.36, { key: 1.25, cool: ['#a48cd8', 1.05], rim: ['#ffb0c8', 1.4], shaft: 0.7, fore: 0.34, lo: '#6a4ab0', hi: '#ffc4c4', grade: 0.42, lift: 0.04, glow: [0.45, 1.7], late: ['#ff7aa0', 0.6] }), // rose sky lying on the salt
  dragon: L(-26, 0.17, 0.42, { key: 1.3, cool: ['#5f8f98', 1], rim: ['#ff9a3a', 1.6], shaft: 0.6, glow: [1.15, 0.66], fore: 0.6, lo: '#1f5a66', hi: '#ffb45c', grade: 0.7, lift: 0.025 }), // lantern amber in teal dark
};
export function lightFor(track) { // the sun stands off the starting straight, so every trail opens with the light where it was meant to be
  const l = LIGHT[track.def.id]; if (!l) return null; const p = track.at(60, {}), a = Math.atan2(p.tx, p.tz) - (l.turn * Math.PI) / 180, h = Math.sqrt(1 - l.alt * l.alt); return { ...l, dir: [Math.sin(a) * h, l.alt, Math.cos(a) * h] };
}

// Shared by everybody on a horse. The stage fills these in for each view.
export const RIM = { value: [0, 0, 0] }, FILL = { value: [0, 0, 0] };
export const RIM_HEAD = 'uniform vec3 uRim, uFill;\n';
export const RIM_LIGHT = /* glsl */`
#if NUM_DIR_LIGHTS > 0
{ vec3 rv = normalize(vViewPosition), rl = directionalLights[0].direction; float nv = abs(dot(normal, rv)), nl = dot(normal, rl), back = smoothstep(0.4, -0.75, dot(rv, rl)); // light catching the edge that is turned to the sun, most of all when the sun is behind them
  totalEmissiveRadiance += uRim * smoothstep(0.62, 0.12, nv) * smoothstep(0.0, 0.7, nl) * (0.25 + back) * (diffuseColor.rgb + 0.06) + uFill * diffuseColor.rgb * smoothstep(0.35, -0.35, nl); }
#endif`;
