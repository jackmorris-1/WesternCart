// Tiny binary packets for the realtime path.
export const P_INPUT = 1, P_PONG = 2, P_SNAP = 3;
// Buttons are sent as state + press counters in every packet, so losing packets never loses a press.
export function encodeInput(i) { const b = new ArrayBuffer(16), v = new DataView(b); v.setUint8(0, P_INPUT); v.setUint8(1, (i.drift ? 1 : 0) | (i.brake ? 2 : 0) | (i.assist ? 4 : 0) | (i.held ? 8 : 0) | (i.go ? 16 : 0) | (i.back ? 32 : 0)); v.setUint32(2, i.seq); v.setInt16(6, Math.round(i.steer * 32767)); v.setUint8(8, i.use & 255); v.setUint32(9, i.at >>> 0); v.setUint16(13, Math.min(65535, i.rtt || 0)); v.setUint8(15, (i.jab || 0) & 255); return new Uint8Array(b); }
export function decodeInput(u) { const v = new DataView(u.buffer, u.byteOffset, u.byteLength), f = v.getUint8(1); return { drift: !!(f & 1), brake: !!(f & 2), assist: !!(f & 4), held: !!(f & 8), go: !!(f & 16), back: !!(f & 32), seq: v.getUint32(2), steer: v.getInt16(6) / 32767, use: v.getUint8(8), at: v.getUint32(9), rtt: v.getUint16(13), jab: u.byteLength > 15 ? v.getUint8(15) : 0 }; }
export function encodePong(at) { const b = new Uint8Array(5); b[0] = P_PONG; new DataView(b.buffer).setUint32(1, at); return b; }
// Most fields are zero most of the time, so a snapshot is a bitmask of what's non-zero followed by just those numbers.
// That keeps a full race inside a single Wi-Fi packet, which matters: a split packet is lost if either half is.
export function encodeSnap(floats, ack, raceId) {
  const n = floats.length, bytes = (n + 7) >> 3; let k = 0; for (let i = 0; i < n; i++) if (floats[i] !== 0) k++;
  const b = new Uint8Array(8 + bytes + k * 4), v = new DataView(b.buffer); b[0] = P_SNAP; b[1] = raceId & 255; v.setUint16(2, n); v.setUint32(4, ack); let o = 8 + bytes;
  for (let i = 0; i < n; i++) if (floats[i] !== 0) { b[8 + (i >> 3)] |= 1 << (i & 7); v.setFloat32(o, floats[i]); o += 4; }
  return b;
}
export function decodeSnap(u) {
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength), n = v.getUint16(2), data = new Float32Array(n); let o = 8 + ((n + 7) >> 3);
  for (let i = 0; i < n; i++) if (u[8 + (i >> 3)] & (1 << (i & 7))) { data[i] = v.getFloat32(o); o += 4; }
  return { race: u[1], ack: v.getUint32(4), data };
}
