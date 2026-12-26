"""python3 tools/score/render.py [trail ...]   Writes public/assets/music/<trail>.m4a and <trail>-fury.m4a (the final-lap layer).
Needs numpy, scipy and macOS afconvert. The scores themselves are in scores.py."""
import json, os, subprocess, sys, tempfile, time
import numpy as np
from scipy.io import wavfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orchestra import SR, Tape, Players, line, vowel, reed
from scores import SCORES
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets', 'music'); PAD = 0.5
VEL = {'X': 1.0, 'x': .66, 'o': .36}

def play(id):
    S = SCORES[id]; beat = 60 / S['bpm']; bpb, sub = S['beats'], S.get('sub', 4); bar = bpb * beat; secs = S['form']; bars = sum(n for _, n in secs); T = bars * bar; root = S['root']; scale = S['scale']
    deg = lambda d, o=0: root + 12 * o + scale[d % len(scale)] + 12 * (d // len(scale)); base, fury, lead = Tape(T, 5), Tape(T, 6), Tape(T, 7); R = np.random.default_rng(sum(map(ord, id))); P = Players(R)
    def parse(txt, want, what):
        out, t = [], 0.0
        for w in txt.replace('|', ' ').split():
            p, b = w.split(':'); b = float(b)
            if p != 'r': out.append((t * beat, b * beat * .97, int(p)))
            t += b
        assert abs(t - want) < 1e-6, f'{id} {what}: {t} beats, wanted {want}'; return out
    at = 0
    for name, n in secs:
        sec = S['sections'][name]; ch = sec['ch']; t0 = at * bar; per = n / len(ch); v = sec.get('v', 1)
        for L in sec['play']:
            kind, g = L[0], L[1] * v; o = L[2] if len(L) > 2 else {}; tape = fury if o.get('fury') else base; pan, hall = o.get('pan', 0), o.get('hall', .4); oc = o.get('o', 0)
            if kind in ('voice', 'duduk', 'flute', 'horn', 'cello', 'whistle', 'solo'):
                if tape is base: tape = lead
                notes = parse(sec['tune' if 'tune' not in o else o['tune']], n * bpb, name); 
                if not notes: continue
                N = [(a, d, deg(p, oc)) for a, d, p in notes]; st = 1.0 if (scale[1] - scale[0]) == 1 else 2.0
                if kind == 'horn':
                    for a, d, m in N: tape.put(P.brass(m, d, .35, .55), t0 + a + R.normal(0, .006), g, pan, hall)
                    continue
                if kind == 'solo': # plucked: baritone guitar, oud
                    for a, d, m in N: tape.put(P.pluck(m, 2.6, .6, 1), t0 + a + R.normal(0, .004), g, pan, hall)
                    continue
                if kind == 'voice': x = line(N, R, .7, .07, .42, 5.4, st, .05, vowel(o.get('v', 'ah'), None, .8), 34)
                elif kind == 'duduk': x = line(N, R, .5, .1, .3, 4.7, st, .035, reed, 26) * 1.5
                elif kind == 'cello': x = line(N, R, .15, .09, .22, 5.0, st, .015, lambda f, k, u: k ** -.9 * np.exp(-f / 2400) * (1 + .8 * np.exp(-((f - 420) / 200) ** 2)), 36)
                elif kind == 'whistle': x = line(N, R, .2, .06, .25, 5.6, st, .06, lambda f, k, u: [1, .04, .02][k - 1] + 0 * f, 3)
                else: x = P.flute(N)
                tape.put(x, t0, g, pan, hall); continue
            if kind == 'drone': tape.put(P.drone(deg(o.get('d', 0), oc), n * bar + .0, o.get('dirt', .5)) * np.clip(np.minimum(np.arange(int(n * bar * SR)) / SR / .4 + .0, (n * bar - np.arange(int(n * bar * SR)) / SR) / .4), 0, 1), t0, g, 0, .25); continue
            if kind in ('hit',): # one-off: ('hit', g, {'at': bar, 'd': 'boom'})
                for b in o['at']: tape.put(P.drum(o['d']), t0 + b * bar - (4 if o['d'] == 'rise' else 0), g, pan, hall)
                continue
            if kind == 'drum':
                pats = o['p'] if isinstance(o['p'], list) else [o['p']]; x = P.drum(o['d'])
                for b in range(n):
                    p = pats[b % len(pats)].replace(' ', ''); assert len(p) == bpb * sub, f'{id} {name} {o["d"]}: {len(p)} steps, wanted {bpb * sub}'
                    for i, c in enumerate(p):
                        if c in VEL: tape.put(x, t0 + b * bar + i * beat / sub + abs(R.normal(0, .004)), g * VEL[c] * R.uniform(.88, 1.06), pan + R.uniform(-.12, .12), hall)
                continue
            if kind == 'osti': # restless short strings: digits pick notes over the chord
                pats = o['p'] if isinstance(o['p'], list) else [o['p']]
                for b in range(n):
                    c = ch[int(b / per)]; p = pats[b % len(pats)].replace(' ', ''); assert len(p) == bpb * sub, f'{id} {name} osti {len(p)}'
                    for i, q in enumerate(p):
                        if q == '.': continue
                        m = deg(c + int(q, 16), oc); w = {'spicc': lambda: P.spicc(m, o.get('len', .12)), 'pluck': lambda: P.pluck(m, 1.4, .5), 'piano': lambda: P.pluck(m, 1.1, .15), 'bell': lambda: P.bell(m, 1.8), 'organ': lambda: P.organ(m, beat / sub * .9)}[o.get('w', 'spicc')]()
                        tape.put(w, t0 + b * bar + i * beat / sub + abs(R.normal(0, .003)), g * (1 if i % sub == 0 else .72) * R.uniform(.9, 1.05), pan, hall)
                continue
            for i, c in enumerate(ch): # held things, one per chord
                d = per * bar; s0 = t0 + i * d; notes = [c + k for k in o.get('n', (0, 2, 4))]
                if kind == 'braam': tape.put(P.braam(deg(c, oc), min(d, 4.5)), s0, g, 0, hall); continue
                if kind == 'throat': tape.put(P.throat(deg(c, oc), d, o.get('path', (6, 8, 9, 8, 10, 8))), s0, g, pan, hall); continue
                for k in notes:
                    m = deg(k, oc)
                    x = P.choir(m, d, o.get('v', 'ah'), o.get('a', .5), o.get('to')) if kind == 'choir' else P.strings(m, d, o.get('a', .6), o.get('bright', 1)) if kind == 'strings' else P.brass(m, d, o.get('grow', .7), o.get('bite', 1)) if kind == 'brass' else P.organ(m, d)
                    tape.put(x, s0 + R.uniform(0, .015), g / len(notes) ** .5, 0, hall)
        at += n
    lift = seat(lead, base, [(n, b * bar) for n, b in secs], S.get('lead', -1.5)); base.dry += lead.dry * lift; base.wet += lead.wet * lift
    a, g = base.master(S.get('hall', 4.5), loud=-17); f, _ = fury.master(S.get('hall', 4.5) * .7, ref=1); f *= 10 ** (-19.5 / 20) / np.sqrt((f ** 2).mean()); f = np.tanh(f * 1.1) / 1.1
    return a, f, T, [(n, b * bar) for n, b in secs]

def seat(lead, base, secs, want):
    """Sit the tune where ears live: in every section, its 300-4000 Hz loudness is `want` dB from everything else's."""
    from scipy.ndimage import uniform_filter1d
    def mid(t): X = np.fft.rfft((t.dry + .8 * t.wet).mean(0)); f = np.fft.rfftfreq(t.n, 1 / SR); X[(f < 300) | (f > 4000)] = 0; return np.fft.irfft(X, t.n)
    a, b = mid(lead), mid(base); g = np.ones(lead.n); q = 0.0
    for _, d in secs:
        i, j = int(q * SR), int((q + d) * SR); q += d; x, y = a[i:j], b[i:j]; on = np.abs(x) > .05 * np.abs(x).max() if np.abs(x).max() > 0 else np.zeros(len(x), bool)
        if on.any(): g[i:j] = np.clip(np.sqrt((y ** 2).mean() / (x[on] ** 2).mean()) * 10 ** (want / 20), .3, 5)
    print('  tune lift', [round(float(g[int((sum(d for _, d in secs[:k]) + .1) * SR)]), 2) for k in range(len(secs))]); return uniform_filter1d(g, int(.25 * SR), mode='wrap')

def write(path, x): # half a second of overlap each side, so the game can loop inside the file and never meet the codec's edges
    k = int(PAD * SR); y = np.concatenate([x[:, -k:], x, x[:, :k]], 1); y = (np.clip(y, -1, 1) * 32767).astype(np.int16)
    with tempfile.TemporaryDirectory() as d: w = os.path.join(d, 'a.wav'); wavfile.write(w, SR, y.T); subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '144000', '-q', '127', w, path], check=True)

def job(id):
    t = time.time(); a, f, T, secs = play(id); write(os.path.join(OUT, id + '.m4a'), a); write(os.path.join(OUT, id + '-fury.m4a'), f); db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9); q, lev = 0, []
    for n, d in secs: i, j = int(q * SR), int((q + d) * SR); lev.append(f'{n}{db(a[:, i:j]):.0f}'); q += d
    X = np.abs(np.fft.rfft(a.mean(0))) ** 2; fr = np.fft.rfftfreq(a.shape[1], 1 / SR); B = [X[(fr >= lo) & (fr < hi)].sum() for lo, hi in ((20, 80), (80, 250), (250, 1000), (1000, 4000), (4000, 16000))]; B = [round(100 * b / sum(B)) for b in B]; seam = np.abs(a[:, 0] - a[:, -1]).max(); jump = np.percentile(np.abs(np.diff(a, axis=1)), 99.9)
    print(f'{id:9s} {T:5.1f}s peak {np.abs(a).max():.2f} sections {" ".join(lev)} bands% {B} seam {seam:.3f}/{jump:.3f} both peak {np.abs(a * .8 + f * .8).max():.2f} took {time.time() - t:.0f}s', flush=True); return id, round(T, 5)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); ids = sys.argv[1:] or list(SCORES); idx = os.path.join(OUT, 'index.json')
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as ex: done = dict(ex.map(job, ids))
    old = json.load(open(idx)) if os.path.exists(idx) else {}
    old.update({k: {'name': SCORES[k]['name'], 'loop': v, 'pad': PAD, 'bpm': SCORES[k]['bpm']} for k, v in done.items()}); json.dump(old, open(idx, 'w'), indent=1)
