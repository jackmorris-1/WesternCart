import test from 'node:test'; import assert from 'node:assert/strict';
import { upVector, wheelAngle, uprightness, steerCurve, pictureRotation, axes } from '../public/js/play/tilt.js';

// Build the phone's pose from first principles, then turn it into the beta/gamma a browser would report.
const rad = Math.PI / 180, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
// Player faces +Y, Z up. `recline` 0 = screen vertical, 90 = flat on a table. `wheel` = clockwise turn of the steering wheel.
function reported(rot, recline, wheel) {
  const r = recline * rad, w = wheel * rad, nrm = [0, -Math.cos(r), Math.sin(r)], up0 = [0, Math.sin(r), Math.cos(r)], right0 = cross(up0, nrm);
  const right = right0.map((v, i) => v * Math.cos(w) - up0[i] * Math.sin(w)), up = up0.map((v, i) => v * Math.cos(w) + right0[i] * Math.sin(w));
  const ax = axes(rot), X = right.map((v, i) => v * ax.right[0] + up[i] * ax.up[0]), Y = right.map((v, i) => v * ax.right[1] + up[i] * ax.up[1]); // device axes in the world
  const u = [X[2], Y[2], nrm[2]]; // world up in device axes
  let beta = Math.asin(Math.max(-1, Math.min(1, u[1]))) / rad, gamma = Math.atan2(-u[0], u[2]) / rad;
  if (gamma > 90 || gamma < -90) { gamma += gamma > 0 ? -180 : 180; beta = (beta >= 0 ? 180 : -180) - beta; } // browsers keep gamma within +-90
  return [beta, gamma];
}
for (const rot of [0, 90, 180, 270]) for (const recline of [0, 20, 45, 70]) test(`picture turned ${rot}, leaned back ${recline}: right is right`, () => {
  const [b0, g0] = reported(rot, recline, 0); assert.ok(Math.abs(wheelAngle(upVector(b0, g0), rot)) < 1e-6);
  for (const w of [-50, -25, -5, 5, 25, 50]) { const up = upVector(...reported(rot, recline, w)), a = wheelAngle(up, rot); assert.equal(Math.sign(a), Math.sign(w)); assert.ok(Math.abs(a) <= Math.abs(w) + 1e-6); if (recline === 0) assert.ok(Math.abs(a - w) < 1e-6); assert.ok(uprightness(up, rot) > 0); assert.ok(uprightness(up, rot + 180) < 0); }
});
test('steering is continuous through the point where browsers flip gamma', () => { let last = null; for (let w = -60; w <= 60; w += 0.5) { const a = wheelAngle(upVector(...reported(90, 2, w)), 90); if (last !== null) assert.ok(Math.abs(a - last) < 0.6); last = a; } });
test('a flat phone still steers when the right edge dips', () => { const up = upVector(...reported(90, 90, 0)); assert.ok(Math.abs(wheelAngle(up, 90)) < 1e-6); });
test('curve: dead centre, monotonic, full lock at range', () => { assert.equal(steerCurve(1.5), 0); assert.equal(steerCurve(28), 1); assert.equal(steerCurve(-60), -1); let p = 0; for (let d = 0; d < 40; d++) { const v = steerCurve(d); assert.ok(v >= p); p = v; } });
test('picture stays put when the browser auto-rotates mid-race', () => {
  const up = upVector(...reported(90, 20, 70)); let rot = pictureRotation({ screenAngle: 90, wide: true, current: null, up: null }); assert.equal(rot, 90);
  rot = pictureRotation({ screenAngle: 0, wide: false, current: rot, up }); assert.equal(rot, 90); // tipped so far the browser went portrait
  rot = pictureRotation({ screenAngle: 90, wide: true, current: rot, up }); assert.equal(rot, 90);
});
test('rotation lock on, phone held either way up', () => { for (const held of [90, 270]) assert.equal(pictureRotation({ screenAngle: 0, wide: false, current: null, up: upVector(...reported(held, 25, 0)) }), held); });
test('turning the phone right over flips the picture, hard steering does not', () => { assert.equal(pictureRotation({ screenAngle: 0, wide: false, current: 90, up: upVector(...reported(270, 20, 0)) }), 270); assert.equal(pictureRotation({ screenAngle: 0, wide: false, current: 90, up: upVector(...reported(90, 20, 85)) }), 90); });
