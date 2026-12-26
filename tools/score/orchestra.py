"""The players. Every sound is computed here from scratch: no samples, nothing borrowed.
All of it lands on a circular tape, so echoes from the last bar ring over the first and the loop has no seam."""
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt
SR = 44100
hz = lambda m: 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)

def filt(x, kind, f, order=2):
    return sosfilt(butter(order, np.clip(np.asarray(f) / (SR / 2), 1e-4, 0.98), kind, output='sos'), x)

class Tape:
    """Stereo dry bus plus a send to the hall, both wrapping round."""
    def __init__(s, seconds, seed=1):
        s.n = int(round(seconds * SR)); s.dry = np.zeros((2, s.n)); s.wet = np.zeros((2, s.n)); s.rng = np.random.default_rng(seed)
    def put(s, x, at, g=1.0, pan=0.0, hall=0.3):
        i = int(round(at * SR)) % s.n; x = np.asarray(x)
        L, R = g * np.cos((pan + 1) * np.pi / 4), g * np.sin((pan + 1) * np.pi / 4)
        x = x if x.ndim == 2 else np.stack([x, x]); k = 0
        while k < x.shape[1]:
            m = min(s.n - i, x.shape[1] - k)
            for c, a in ((0, L), (1, R)):
                s.dry[c, i:i + m] += x[c, k:k + m] * a * (1 - hall * 0.45); s.wet[c, i:i + m] += x[c, k:k + m] * a * hall
            k += m; i = 0
    def master(s, hall=4.5, bright=5200, loud=-17.0, size=1.0, ref=None):
        r = np.random.default_rng(99); n = int(hall * 1.3 * SR); t = np.arange(n) / SR; out = np.zeros_like(s.dry)
        for c in range(2):
            ir = np.zeros(n)
            for lo, hi, rt in ((60, 300, hall * 1.15), (300, 1500, hall), (1500, bright, hall * 0.6), (bright, 12000, hall * 0.28)):
                ir += filt(r.standard_normal(n), 'band', [lo, hi]) * np.exp(-6.9 * t / rt)
            ir *= np.minimum(1, t / (0.05 * size)); pre = int(0.028 * size * SR); ir = np.concatenate([np.zeros(pre), ir]); ir /= np.sqrt((ir ** 2).sum())
            loop = np.zeros(s.n)
            for k in range(0, len(ir), s.n): seg = ir[k:k + s.n]; loop[:len(seg)] += seg
            out[c] = s.dry[c] + 0.9 * np.fft.irfft(np.fft.rfft(s.wet[c]) * np.fft.rfft(loop), s.n)
        # Circular rumble cut and a touch of air, in the frequency domain so the ends still meet.
        f = np.fft.rfftfreq(s.n, 1 / SR); eq = (f / 30) ** 2 / (1 + (f / 30) ** 2) * (1 - 0.32 * np.exp(-(np.log2(np.maximum(f, 1) / 260) / 0.8) ** 2)) * (1 - 0.5 / (1 + (f / 95) ** 4)) * (1 + 1.5 * f ** 2 / (f ** 2 + 1700 ** 2))
        out = np.stack([np.fft.irfft(np.fft.rfft(x) * eq, s.n) for x in out])
        g = ref if ref is not None else 10 ** (loud / 20) / np.sqrt((out ** 2).mean()); out = out * g
        # Ride the level gently (circular), so quiet passages carry over hooves and loud ones do not flatten them.
        w = int(1.2 * SR); e = (out ** 2).mean(0); k = np.zeros(s.n); k[:w] = 1 / w; e = np.sqrt(np.maximum(1e-9, np.roll(np.fft.irfft(np.fft.rfft(e) * np.fft.rfft(k), s.n), -w // 2)))
        if ref is None: out = out * (10 ** (loud / 20) / np.maximum(e, 10 ** ((loud - 16) / 20))) ** 0.35
        return np.tanh(out * 1.15) / 1.15 * 0.93, g

def harmonics(f0, amp, shape, K, rng, block=64):
    """Sum of partials with a moving pitch; shape(freqs, k, u) says how loud each partial is (u = 0..1 through the note)."""
    n = len(f0); z = np.exp(1j * (2 * np.pi * np.cumsum(f0) / SR + rng.uniform(0, 6.28))); zk = np.ones(n, complex); out = np.zeros(n); ci = np.arange(0, n + block, block); fc = np.interp(ci, np.arange(n), f0); u = np.minimum(1, ci / n); x = np.arange(n)
    for k in range(1, K + 1):
        zk = zk * z; f = fc * k
        if f.min() > 15000: break
        g = shape(f, k, u) * (f < 16000); out += np.interp(x, ci, g) * (zk * np.exp(1j * rng.uniform(0, 6.28) * (k > 1))).imag
    return out * amp

VOWEL = {'ah': [(820, 110, 1), (1220, 130, .62), (2850, 190, .34), (3700, 260, .2)], 'oh': [(480, 90, 1), (880, 110, .5), (2700, 200, .14)], 'oo': [(340, 80, 1), (720, 100, .3), (2500, 220, .06)], 'eh': [(600, 90, 1), (1750, 150, .5), (2650, 190, .34)], 'ee': [(320, 70, 1), (2350, 170, .42), (3100, 220, .3)],
         'mah': [(640, 95, 1), (1050, 110, .6), (2450, 180, .22), (3300, 240, .1)]}
def vowel(a, b=None, tilt=0.9):
    def at(f, v): return sum(g / (1 + ((f - c) / (w * 1.5)) ** 2) for c, w, g in VOWEL[v]) + 0.012
    def shape(f, k, u): m = 0.5 - 0.5 * np.cos(np.pi * np.clip(u * 1.3, 0, 1)); return (at(f, a) if b is None else at(f, a) * (1 - m) + at(f, b) * m) / k ** tilt
    return shape
def reed(f, k, u): return (1.0 if k % 2 else 0.42) / k ** 0.75 * (np.exp(-((f - 520) / 420) ** 2) + 0.5 * np.exp(-((f - 1250) / 420) ** 2) + 0.12 * np.exp(-f / 2500) + .02)

def line(notes, rng, orn=0.5, glide=0.075, vib=0.32, rate=5.2, scale_step=1.0, breath=0.05, shape=None, K=36, grain=0.0):
    """One singer or reed on a whole phrase: notes = [(start, dur, midi)], pitch slides between them, long notes bloom into vibrato."""
    end = max(a + d for a, d, _ in notes) + 0.5; n = int(end * SR); t = np.arange(n) / SR; m = np.full(n, float(notes[0][2])); amp = np.zeros(n); vb = np.zeros(n); last = None
    for a, d, p in notes:
        i, j = int(a * SR), int((a + d) * SR); m[i:] = p; gap = last is None or a - last > 0.05
        if gap: k = int(0.16 * SR); q = max(0, i - 1); m[q:q + k] = p - (2 if rng.random() < .5 else 1) # scoop up into a new breath
        elif orn and d > 0.35 and rng.random() < orn: # a quick turn, the desert way
            k = int(0.07 * SR); m[i:i + k] = p + scale_step; m[i + k:i + 2 * k] = p; m[i + 2 * k:i + 3 * k] = p + scale_step * (1 if rng.random() < .5 else -1)
        u = np.clip((t[i:j] - a) / max(0.01, d), 0, 1); amp[i:j] = 0.72 + 0.28 * np.sin(np.pi * np.clip(u * 1.05, 0, 1)); vb[i:j] = np.clip((t[i:j] - a - 0.28) / 0.7, 0, 1); last = a + d
    s1 = sosfiltfilt(butter(1, 1 / glide / 3 / (SR / 2), output='sos'), m); a1 = np.maximum(0, sosfiltfilt(butter(1, 4.5 / (SR / 2), output='sos'), amp))
    wob = np.interp(t, np.arange(0, end + 1, .12), rng.standard_normal(len(np.arange(0, end + 1, .12)))) * .06
    f = hz(s1 + vib * vb * np.sin(2 * np.pi * rate * t + 1.5 * np.sin(1.7 * t)) + wob); x = harmonics(f, a1, shape or vowel('ah'), K, rng)
    if grain: x *= 1 + grain * np.sin(2 * np.pi * 27 * t + 3 * np.sin(5 * t))
    b = filt(rng.standard_normal(n), 'band', [900, 5200]) * a1 ** 2 * breath; return x * .5 + b

def swell(n, a, r, hold=1.0): t = np.arange(n) / SR; d = n / SR; return np.clip(t / a, 0, 1) ** 1.4 * np.clip((d - t) / r, 0, 1) ** 1.2 * hold

class Players:
    def __init__(s, rng): s.r = rng; s.c = {}
    def memo(s, key, f):
        if key not in s.c: s.c[key] = f()
        return s.c[key]
    def section(s, midi, d, shape, voices=5, cents=14, a=.5, r=.8, K=28, vib=.12):
        n = int((d + r * .6) * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
        for v in range(voices):
            p = -0.85 + 1.7 * v / max(1, voices - 1); ph = s.r.uniform(0, 6.28); f = hz(midi + s.r.normal(0, cents / 100) + vib * np.sin(2 * np.pi * (4.6 + s.r.uniform(0, 1.2)) * t + ph)); x = harmonics(f, 1, shape, K, s.r); out[0] += x * np.cos((p + 1) * np.pi / 4); out[1] += x * np.sin((p + 1) * np.pi / 4)
        return out * swell(n, a, r) / voices ** .6
    def choir(s, midi, d, v='ah', a=.5, to=None): return s.memo(('ch', midi, round(d, 3), v, a, to), lambda: s.section(midi, d, vowel(v, to), 6, 16, a, .9, 30, .2))
    def strings(s, midi, d, a=.6, bright=1.0): return s.memo(('st', midi, round(d, 3), a, bright), lambda: s.section(midi, d, lambda f, k, u: k ** -1.05 * np.exp(-f / (2600 * bright)) * (1 + .5 * np.exp(-((f - 1100) / 500) ** 2)), 5, 11, a, .7, 40, .14) * .55)
    def spicc(s, midi, d=.2): # a whole section biting one short note
        def f():
            n = int(.42 * SR); t = np.arange(n) / SR; o = np.zeros((2, n))
            for v in range(4): x = harmonics(np.full(n, float(hz(midi + s.r.normal(0, .08)))), 1, lambda f, k, u: k ** -.95 * np.exp(-f / (3600 * np.exp(-u * 3) + 500)), 40, s.r); p = v / 3; o[0] += x * (1 - p * .7); o[1] += x * (.3 + p * .7)
            e = np.clip(t / .008, 0, 1) * np.exp(-t / d) * np.clip((.42 - t) / .05, 0, 1); return (o * .3 + filt(s.r.standard_normal(n), 'band', [1500, 6000]) * np.exp(-t / .012) * .1) * e
        return s.memo(('sp', midi, d), f)
    def brass(s, midi, d, grow=.5, bite=1.0): # opens up as it gets louder
        def f(): return np.tanh(s.section(midi, d, lambda f, k, u: k ** -.55 * np.exp(-f / (300 + 2300 * bite * np.clip(u / grow, 0, 1) ** 1.6 * np.clip((1.12 - u) * 3, 0, 1))), 4, 8, .09, .5, 36, .05) * 1.5) * .6
        return s.memo(('br', midi, round(d, 3), grow, bite), f)
    def braam(s, midi, d): # the wall falling over
        def f():
            n = int((d + 1) * SR); t = np.arange(n) / SR; o = np.zeros((2, n)); e = np.clip(t / .03, 0, 1) * np.exp(-t / (d * .55)) * np.clip((d + 1 - t) / .6, 0, 1)
            for v, (off, g) in enumerate([(0, 1), (.09, .9), (-.08, .9), (12.05, .7), (7.02, .4), (-12, .9)]):
                f0 = hz(midi + off + .5 * np.exp(-t / .05) - .25 * np.clip(t / d, 0, 1) ** 2); x = harmonics(f0, 1, lambda f, k, u: k ** -.45 * np.exp(-f / (350 + 2800 * np.exp(-u * 4.5))), 44, s.r) * g; p = v % 2; o[p] += x; o[1 - p] += x * .45
            o = np.tanh(o * e * 1.3) * .8; return o + np.sin(2 * np.pi * np.cumsum(hz(midi - 12) * (1 + .5 * np.exp(-t / .06))) / SR) * e * .5
        return s.memo(('bm', midi, round(d, 3)), f)
    def drone(s, midi, d, dirt=.5): # sub, slow beating strings, wind in a pipe
        n = int(d * SR); t = np.arange(n) / SR; o = np.zeros((2, n)); cyc = lambda k, p=0: .5 + .5 * np.sin(2 * np.pi * k * t / d + p)
        for v, off in enumerate((0, .06, -.07, 7.03, 12.04)):
            q = np.round(hz(midi + off) * d) / d; x = harmonics(np.full(n, q), 1, lambda f, k, u: k ** -.8 * np.exp(-f / (160 + 900 * dirt * (.5 + .5 * np.sin(2 * np.pi * 3 * u + v)))), 24, s.r) * (.5 + .5 * cyc(2 + v, v)) * (.6 if off > 5 else 1); o[v % 2] += x; o[1 - v % 2] += x * .5
        return np.tanh(o * .5) * .7 + np.sin(2 * np.pi * np.round(hz(midi - 12) * d) / d * t) * .35
    def throat(s, midi, d, path=(6, 8, 9, 8, 10, 8)): # one low note, a whistle picked out of it
        n = int(d * SR); t = np.arange(n) / SR; m = np.interp(t / d * (len(path) - 1), np.arange(len(path)), path); m = np.convolve(np.round(m), np.ones(int(.12 * SR)) / int(.12 * SR), 'same') if n > SR else m; ci = np.linspace(0, 1, 2000); mc = np.interp(ci, t / d, m); f0 = hz(midi + .08 * np.sin(2 * np.pi * 5 * t))
        x = harmonics(f0, swell(n, .25, .4), lambda f, k, u: k ** -.7 * np.exp(-f / 900) + .9 * np.exp(-((k - np.interp(u, ci, mc)) / .45) ** 2), 26, s.r); return np.tanh(x * (1 + .35 * np.sin(2 * np.pi * 24 * t)) * .8) * .7
    def pluck(s, midi, d=2.2, bright=.5, twang=0): # string: guitar, oud, prepared piano
        def f():
            n = int(d * SR); p = SR / float(hz(midi)); N = int(p); t = np.arange(n) / SR; ex = s.r.uniform(-1, 1, N); ex = filt(np.tile(ex, 3), 'low', 900 + 7000 * bright)[N:2 * N]; y = np.zeros(n + N + 2); y[:N] = ex; fr = p - N; dec = .5 ** (1 / (hz(midi) * d * .28))
            for i in range(N, n + N, N - 1): j = min(i + N - 1, len(y)); a = np.arange(i, j); y[i:j] = dec * ((.5 - .5 * fr) * y[a - N + 1] * 0 + (1 - .5) * y[a - N] + .5 * y[np.maximum(0, a - N - 1)])
            x = y[:n] * np.clip((d - t) / .3, 0, 1); k = np.arange(1, 6); q = float(hz(midi)); body = harmonics(np.full(n, q), np.exp(-t / (d * .3)), lambda f, k, u: k ** -1.3 * np.exp(-u * k * .8), 14, s.r) * .5
            x = body + filt(x, 'high', 400) * .35; return x * (1 + twang * .35 * np.sin(2 * np.pi * 5.4 * t)) * np.clip(t / .002, 0, 1)
        return s.memo(('pl', midi, d, bright, twang), f)
    def organ(s, midi, d, a=.08): # church pipes
        def f():
            n = int((d + .35) * SR); t = np.arange(n) / SR; o = np.zeros((2, n))
            for off, g in ((0, 1), (12, .75), (19, .32), (24, .45), (31, .16), (36, .2), (-12, .5)): q = hz(midi + off + s.r.normal(0, .015)); w = .5 + s.r.uniform(-.3, .3); x = (np.sin(2 * np.pi * q * t) + .22 * np.sin(4 * np.pi * q * t) + .1 * np.sin(6 * np.pi * q * t)) * g; o[0] += x * w; o[1] += x * (1 - w)
            return o * np.clip(t / a, 0, 1) * np.clip((d + .35 - t) / .3, 0, 1) * .4
        return s.memo(('or', midi, round(d, 3)), f)
    def bell(s, midi, d=3.0): 
        def f(): t = np.arange(int(d * SR)) / SR; q = hz(midi); return sum(g * np.sin(2 * np.pi * q * r * t) * np.exp(-t / (d * k)) for r, g, k in ((1, 1, .3), (2.01, .5, .22), (2.76, .45, .14), (5.4, .25, .06), (8.9, .12, .03))) * .5
        return s.memo(('be', midi, d), f)
    def flute(s, notes): return line(notes, s.r, orn=.35, vib=.22, breath=.2, shape=lambda f, k, u: [1, .34, .12, .05, .02][k - 1] if k < 6 else 0 * f, K=5)
    def drum(s, name):
        def f():
            r = s.r; N = lambda d: r.standard_normal(int(d * SR)); T = lambda d: np.arange(int(d * SR)) / SR; sw = lambda t, lo, hi, q: np.sin(2 * np.pi * np.cumsum(lo + (hi - lo) * np.exp(-t / q)) / SR)
            if name == 'taiko': t = T(1.4); return np.tanh((sw(t, 62, 150, .03) * np.exp(-t / .34) + .45 * sw(t, 99, 180, .02) * np.exp(-t / .16) + filt(N(1.4), 'low', 900) * np.exp(-t / .03) * 1.2 + filt(N(1.4), 'band', [1800, 5000]) * np.exp(-t / .008) * .5) * 1.7)
            if name == 'boom': t = T(3.2); return np.tanh((sw(t, 36, 110, .06) * np.exp(-t / .95) + .4 * sw(t, 54, 130, .04) * np.exp(-t / .4) + filt(N(3.2), 'low', 260) * np.exp(-t / .22) * 1.5) * 1.9)
            if name == 'frame': t = T(.7); return sw(t, 98, 180, .015) * np.exp(-t / .13) + filt(N(.7), 'band', [700, 2600]) * np.exp(-t / .025) * .6
            if name == 'tek': t = T(.3); return sw(t, 420, 700, .006) * np.exp(-t / .03) * .7 + filt(N(.3), 'band', [2200, 7000]) * np.exp(-t / .018) * .8
            if name == 'tom': t = T(.9); return np.tanh((sw(t, 104, 210, .025) * np.exp(-t / .22) + filt(N(.9), 'band', [300, 2500]) * np.exp(-t / .02) * .6) * 1.5)
            if name == 'snare': t = T(.5); return sw(t, 180, 260, .01) * np.exp(-t / .06) * .6 + filt(N(.5), 'band', [900, 7500]) * np.exp(-t / .09) * .7
            if name == 'shake': t = T(.16); return filt(N(.16), 'high', 5200) * np.minimum(1, t / .02) * np.exp(-t / .035)
            if name == 'tick': t = T(.12); return (np.sin(2 * np.pi * 2350 * t) * np.exp(-t / .006) + np.sin(2 * np.pi * 3900 * t) * np.exp(-t / .004) * .6 + np.sin(2 * np.pi * 900 * t) * np.exp(-t / .01) * .5)
            if name == 'anvil': t = T(1.8); return sum(g * np.sin(2 * np.pi * q * t) * np.exp(-t / k) for q, g, k in ((523, .5, .5), (1187, .7, .42), (1893, .5, .3), (2741, .5, .22), (4120, .3, .12), (5730, .2, .07))) + filt(N(1.8), 'high', 3000) * np.exp(-t / .006)
            if name == 'heart': t = T(.8); return sw(t, 42, 85, .03) * np.exp(-t / .13)
            if name == 'chug': t = T(.22); return filt(N(.22), 'band', [500, 3200]) * np.minimum(1, t / .015) * np.exp(-t / .055)
            if name in ('ha', 'whis', 'chant'):
                d = {'ha': .4, 'whis': .34, 'chant': .5}[name]; t = T(d); o = np.zeros((2, len(t)))
                for v in range(9):
                    q = r.integers(0, int(.02 * SR)); e = np.minimum(1, t / .012) * np.exp(-t / (.09 if name != 'chant' else .14)); no = r.standard_normal(len(t)); y = sum(filt(no, 'band', [c * .88, c * 1.12]) * g for c, w, g in VOWEL['ah' if name != 'whis' else 'eh']) * (1.2 if name == 'whis' else .7)
                    if name != 'whis': y = y + harmonics(hz(38 + r.normal(0, .8) + (5 if name == 'ha' else 0)) * (1.12 - .2 * t / d), 1, vowel('ah', 'oh', .7), 34, r) * .9
                    y = np.roll(y * e, q); y[:q] = 0; p = r.uniform(0, 1); o[0] += y * p; o[1] += y * (1 - p)
                return o * .5
            if name == 'crash': t = T(4); return filt(N(4), 'high', 2600) * np.exp(-t / 1.0) * np.minimum(1, t / .004) * .7
            if name == 'rise': t = T(4); u = t / 4; return filt(N(4), 'band', [400, 6000]) * u ** 3 * np.clip((1 - u) * 30, 0, 1)
            raise KeyError(name)
        return s.memo(('dr', name), lambda: (lambda x: x / np.abs(x).max())(f()))
