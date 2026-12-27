// The one colour chart every piece is coloured from: 12 columns (11 hues and the plain ones), 5 shades each, light at the top. Same order everywhere, so a colour's place in the list never moves.
const HUES = [['Red', 4], ['Orange', 24], ['Gold', 42], ['Lime', 80], ['Green', 135], ['Teal', 172], ['Sky', 198], ['Blue', 220], ['Violet', 262], ['Magenta', 300], ['Pink', 338]];
const SHADES = [['Pale', 0.78, 0.82], ['Bright', 0.92, 0.62], ['Strong', 0.84, 0.47], ['Deep', 0.72, 0.31], ['Dark', 0.55, 0.16]], PLAIN = [['Bone', '#f2e9d6'], ['Ash', '#b4b0ac'], ['Leather', '#8a5a34'], ['Slate', '#4a4a55'], ['Black', '#17131a']];
const hex = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
export const COLUMNS = 12;
export const PALETTE = SHADES.flatMap(([tone, s, l], j) => [...HUES.map(([hue, h]) => ({ id: `${hue}${j}`.toLowerCase(), name: `${tone} ${hue.toLowerCase()}`, c: hex(h, s, l) })), { id: `plain${j}`, name: PLAIN[j][0], c: PLAIN[j][1] }]);
// The options of a colour part. patch(hex) says what that colour changes.
export const colours = (patch) => [{ id: 'own', name: 'Original' }, ...PALETTE.map((p) => ({ ...p, ...patch(p.c) }))];
