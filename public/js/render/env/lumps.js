// The two shapes behind every boulder and leaf clump. Each returns (x, y, z) => [how far out that direction reaches, how worn it is there]. Kept apart from sculpt.js because geo.js needs them first.
import { smooth } from '../../shared/track.js';
const TAU = Math.PI * 2;

// Boulders: a ball cut by a dozen flat breaks with worn corners. d is how finely the ball is divided. Carries its own light (n) and wear (k) for Mesher.template.
export function boulderShape(r) {
  const P = Array.from({ length: 13 }, () => { const y = r() * 2 - 1, a = r() * TAU, k = Math.sqrt(1 - y * y); return [Math.cos(a) * k, y, Math.sin(a) * k, 0.7 + r() * 0.42]; }), nz = [r() * 9, r() * 9, r() * 9];
  return (x, y, z) => { let s = 0, a = 0, b = 0; for (const p of P) { const d = (x * p[0] + y * p[1] + z * p[2]) / p[3]; if (d <= 0) continue; s += d ** 16; if (d > a) { b = a; a = d; } else if (d > b) b = d; } const rough = Math.sin(x * 7 + nz[0] + Math.sin(y * 9 + nz[1]) * 1.3) * Math.sin(z * 8 + nz[2] + y * 5), bed = Math.abs(Math.sin(y * 8.5 + x * 1.2 + nz[0])); return [Math.min(1.18, s ** (-1 / 16)) * (1 + rough * 0.022 - (bed > 0.985 ? 0.03 : 0)), smooth((b / a - 0.88) / 0.1)]; };
}
export function crownShape(r) { // a clump of leaves: a ball made of smaller balls
  const P = Array.from({ length: 11 }, () => { const y = r() * 1.8 - 0.7, a = r() * TAU, k = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * k, y, Math.sin(a) * k, 0.88 + r() * 0.24]; });
  return (x, y, z) => { let a = -1, b = -1; for (const p of P) { const d = (x * p[0] + y * p[1] + z * p[2]) * p[3]; if (d > a) { b = a; a = d; } else if (d > b) b = d; } const q = Math.sin(x * 11 + y * 6) * Math.sin(z * 12 - y * 7); return [0.52 + 0.58 * a ** 3 + q * 0.045, -smooth((0.12 - (a - b)) / 0.12) + q * 0.35]; };
}
