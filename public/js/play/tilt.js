// Tilt steering. Everything is worked out from one idea: which way is up, as seen by the phone.
// We steer by how far the right-hand edge of the picture dips below level, so it works whether the
// phone is held upright like a wheel, flat like a tray, or anywhere between, and it never drifts.
const RAD = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const norm = (a) => ((Math.round(a / 90) * 90) % 360 + 360) % 360;

// World "up" in the phone's own axes (x = right edge, y = top edge, z = out of the glass).
export function upVector(beta, gamma) { const b = beta * RAD, g = gamma * RAD; return [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)]; }

// `rot` is how far the picture is turned relative to the phone body: 0 = normal portrait,
// 90 = phone turned anticlockwise (its top points left), 270 = clockwise.
export function axes(rot) { const a = norm(rot) * RAD, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return { right: [c, -s], up: [s, c] }; }

// Degrees the picture's right edge is below level. Positive = steer right.
export function wheelAngle(up, rot) { const r = axes(rot).right; return -Math.asin(clamp(up[0] * r[0] + up[1] * r[1], -1, 1)) / RAD; }
// 1 when the picture is the right way up, -1 upside down, about 0 when the phone lies flat.
export function uprightness(up, rot) { const u = axes(rot).up; return up[0] * u[0] + up[1] * u[1]; }

// Angle to steering: a small dead spot in the middle, soft around centre, full lock at `range` degrees.
export function steerCurve(deg, { range = 28, dead = 2.2, curve = 1.25 } = {}) { const a = Math.abs(deg); if (a <= dead) return 0; return Math.sign(deg) * Math.min(1, (a - dead) / (range - dead)) ** curve; }

// The picture must always be landscape for the player. Given the browser's own rotation and shape, choose the
// rotation (relative to the phone body) to draw at, staying put unless the phone is clearly upside down.
export function pictureRotation({ screenAngle, wide, current = null, up = null }) {
  const base = norm(screenAngle + (wide ? 0 : 90)), alt = norm(base + 180);
  let rot = current === base || current === alt ? current : base;
  if (up) { const u = uprightness(up, rot), fresh = rot !== current; if (u < (fresh ? -0.2 : -0.5)) rot = rot === base ? alt : base; }
  return rot;
}

export const screenAngle = () => norm(screen.orientation?.angle ?? window.orientation ?? 0);
export const tiltPossible = () => window.isSecureContext && 'DeviceOrientationEvent' in window;

export class Tilt {
  constructor() { this.up = null; this.live = false; this.offset = 0; this.range = 28; this.last = 0; this.onEvent = (e) => { if (e.beta == null || e.gamma == null) return; this.up = upVector(e.beta, e.gamma); this.live = true; this.last = performance.now(); this.onsample?.(); }; }
  // Must be called straight from a tap: iPhones show a permission prompt.
  async start() {
    if (!tiltPossible()) return 'unavailable';
    try { if (typeof DeviceOrientationEvent.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') return 'denied'; } catch { return 'denied'; }
    if (!this.on) { this.on = true; window.addEventListener('deviceorientation', this.onEvent); }
    for (let i = 0; i < 24 && !this.live; i++) await new Promise((r) => setTimeout(r, 50));
    return this.live ? 'ok' : 'silent';
  }
  angle(rot) { return this.up ? wheelAngle(this.up, rot) - this.offset : 0; }
  steer(rot) { return steerCurve(this.angle(rot), { range: this.range }); }
  recentre(rot) { if (this.up) this.offset = clamp(wheelAngle(this.up, rot), -25, 25); }
}
