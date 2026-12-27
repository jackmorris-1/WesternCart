"""Writing a song down: sections, chords, tunes, strums and drum patterns, then playing and mixing it.
Tunes are scale steps, 1 is the home note: '5:1.5 6:.5 8:2 r:1'. 5, is an octave lower, 5' higher, #7 raised, b7 lowered. No length = same as the note before.
  ~ slide in from the note before   ! bend up into it   ? fall off the end   > lean on it   ^ clip it short
Chords are one bar to each |, shared out evenly: 'Dm | Bb C | A7'.   Drums: one mark per step, 1-9 loudness, o x X = 3 6 9, f flam, r ruff.
Strums: D d down, U u up, R rasgueado, m muted.   Picking: digits are strings of the chord from the bottom, b is its bass.   Bass: R root, 5 fifth, 8 octave, 3 third, a step into the next chord, - stop."""
import re
import numpy as np
from band import SR, SETS, Player, Kit, whistler, voices, load, eq, comp, drive, trem, slap, conv, room, loud, limit, db, ring
MODES = dict(minor=[0, 2, 3, 5, 7, 8, 10], major=[0, 2, 4, 5, 7, 9, 11], dorian=[0, 2, 3, 5, 7, 9, 10], mixo=[0, 2, 4, 5, 7, 9, 10], phryg=[0, 1, 3, 5, 7, 8, 10], spanish=[0, 1, 4, 5, 7, 8, 10], lydian=[0, 2, 4, 6, 7, 9, 11], harm=[0, 2, 3, 5, 7, 8, 11], double=[0, 1, 4, 5, 7, 8, 11])
ROOTS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), '5': (0, 7), 'sus4': (0, 5, 7), 'sus2': (0, 2, 7), 'dim': (0, 3, 6), 'm6': (0, 3, 7, 9), '6': (0, 4, 7, 9), 'add9': (0, 2, 4, 7), 'madd9': (0, 2, 3, 7), '7b9': (0, 1, 4, 7, 10), 'aug': (0, 4, 8), 'm9': (0, 2, 3, 7, 10)}
VEL = {**{str(i): i / 9 for i in range(1, 10)}, 'o': .34, 'x': .64, 'X': .97, 'f': .9, 'r': .85}

def chord(w):
    m = re.fullmatch(r'([A-G])([#b]?)([^/]*)(?:/([A-G])([#b]?))?', w); assert m and m[3] in QUAL, f'chord {w}'; f = lambda a, b: (ROOTS[a] + (b == '#') - (b == 'b')) % 12
    r = f(m[1], m[2]); return dict(name=w, root=r, pcs=[(r + q) % 12 for q in QUAL[m[3]]], bass=f(m[4], m[5]) if m[4] else r)

class Song:
    def __init__(s, id, name, bpm, key, scale, form, beats=4, sub=4, swing=0, cell=.5, seed=1, loudness=-13.5, fury=2.6, glue=2.0, tone=()):
        s.id, s.name, s.bpm, s.beats, s.sub, s.swing, s.cell = id, name, bpm, beats, sub, swing, cell; s.beat = 60 / bpm; s.r = np.random.default_rng(seed + sum(map(ord, id))); s.loudness, s.more, s.glue, s.tone = loudness, fury, glue, tone
        s.key = 60 + ROOTS[key[0]] + (key[1:] == '#') - (key[1:] == 'b'); s.scale = MODES[scale] if isinstance(scale, str) else scale; s.form = []; at = 0
        for w in form.split(): n, b = w.split(':'); s.form.append((n, int(b), at)); at += int(b)
        s.bars = at; s.T = at * beats * s.beat; s.n = int(round(s.T * SR)); s.chords = [None] * (at * beats * 12); s.ch = {}; s.warn = []
    # --- time and harmony
    def where(s, secs): # 'a b[4:8]' -> [(first bar, bars)] for every time that section comes round
        out = []
        for w in (secs.split() if secs != '*' else [n for n, _, _ in s.form]):
            m = re.fullmatch(r'([\w.]+)(?:\[(-?\d*):(-?\d*)\])?', w); hit = False
            for n, b, at in s.form:
                if n == m[1]: lo, hi, _ = slice(int(m[2]) if m[2] else None, int(m[3]) if m[3] else None).indices(b); out.append((at + lo, hi - lo)); hit = True
            assert hit, f'{s.id}: no section {w}'
        return sorted(set(out))
    def sec(s, b): # beats -> seconds, with the lilt
        b = np.asarray(b, float)
        if s.swing: c = 2 * s.cell; k = np.floor(b / c + 1e-9); u = np.clip(b / c - k, 0, 1); b = (k + np.where(u < .5, u * 2 * s.swing, s.swing + (u - .5) * 2 * (1 - s.swing))) * c
        return b * s.beat
    def harmony(s, secs, txt):
        bars = [x.split() for x in txt.split('|') if x.strip()]
        for at, n in s.where(secs):
            assert n % len(bars) == 0, f'{s.id} {secs}: {len(bars)} bars of chords in {n}'; g = s.beats * 12
            for i in range(n):
                w = bars[i % len(bars)]
                for k in range(g): s.chords[(at + i) * g + k] = chord(w[k * len(w) // g])
    def at(s, beat): c = s.chords[int(beat * 12 + .01) % len(s.chords)]; assert c, f'{s.id}: no chord at beat {beat}'; return c
    def spans(s, at, n): # each stretch of one chord, broken at bar lines only when the chord changes
        a, z = at * s.beats * 12, (at + n) * s.beats * 12; i = a
        while i < z:
            j = i + 1
            while j < z and s.chords[j] is not None and s.chords[j]['name'] == s.chords[i]['name'] and j - i < s.beats * 24: j += 1
            yield i / 12, (j - i) / 12, s.chords[i]; i = j
    def step(s, w):
        m = re.fullmatch(r"([#b]?)(\d+)([,']*)", w); assert m, f'{s.id}: step {w}'; d = int(m[2]) - 1; return s.key + s.scale[d % 7 if len(s.scale) == 7 else d % len(s.scale)] + 12 * (d // len(s.scale)) + (m[1] == '#') - (m[1] == 'b') + 12 * (m[3].count("'") - m[3].count(','))
    # --- players
    def add(s, ch, inst=None, lvl=-6, pan=0, fx=(), hall=0, plate=0, room=0, lead=False, fury=False, wide=1.0, push=0): s.ch[ch] = dict(inst=inst or ch, lvl=lvl, pan=pan, fx=fx, hall=hall, plate=plate, room=room, lead=lead, fury=fury, wide=wide, push=push, ev=[])
    def put(s, ch, b, d, m, v, **k): s.ch[ch]['ev'].append((float(b), float(d), m, float(np.clip(v, .05, 1)), k))
    def line(s, ch, secs, txt, o=0, v=.82, harm=None, trem=0, gate=.97, vib=0, slide=0, tr=0):
        N, b, d = [], 0.0, 1.0
        for w in txt.replace('|', ' ').split():
            m = re.fullmatch(r"([#b]?\d+[,']*|r)([~!?>^]*)(?::([\d./]+))?", w); assert m, f'{s.id} {ch}: {w}'
            if m[3]: d = float(m[3].split('/')[0]) / (float(m[3].split('/')[1]) if '/' in m[3] else 1)
            if m[1] != 'r': N.append((b, d, s.step(m[1]) + 12 * o + tr, m[2]))
            b += d
        for at, n in s.where(secs):
            L = n * s.beats; assert abs(L / b - round(L / b)) < 1e-3, f'{s.id} {ch} {secs}: tune is {b} beats, section {L}'
            for rep in range(round(L / b)):
                t0 = at * s.beats + rep * b; prev = None; hi = max(x[2] for x in N)
                for i, (a, d, m, f) in enumerate(N):
                    c = s.at(t0 + a); q = m
                    if harm: # the second player: the next note of the chord if the tune is on a chord note, otherwise a third away in the scale
                        up = harm > 0; pcs = c['pcs']; q = m + (3 if up else -3)
                        if m % 12 in pcs:
                            while q % 12 not in pcs: q += 1 if up else -1
                        else:
                            while (q - s.key) % 12 not in s.scale: q += 1 if up else -1
                        if abs(harm) == 6: q += 12 if up else -12
                    vel = v * (.86 + .1 * (a % 1 == 0) + .05 * (a % s.beats == 0) + .06 * (m == hi) + .18 * ('>' in f) - .05 * (d < .4)) * s.r.uniform(.94, 1.05); nxt = N[i + 1][0] if i + 1 < len(N) else b; touch = prev is not None and abs(a - prev[0]) < .02; dur = d * (.45 if '^' in f else gate)
                    if not harm and d >= 1 and m % 12 not in c['pcs'] and (m - 1) % 12 in c['pcs']: s.warn.append(f'{ch} beat {t0 + a:g} note {m} rubs on {c["name"]}')
                    k = dict(frm=prev[1] if touch and ('~' in f or slide and abs(prev[1] - q) <= slide) else None, scoop=1.7 if '!' in f else 0, fall=3 if '?' in f else 0, vib=vib if d * s.beat > .4 else 0, tied=touch)
                    if trem and d * s.beat > .3:
                        step = 1 / trem; cnt = max(1, int(round(d / step)))
                        for j in range(cnt): s.put(ch, t0 + a + j * step, step * 1.15, q, vel * (.78 + .22 * np.sin(np.pi * (j + 1) / (cnt + 1))) * (1 if j % 2 == 0 else .88), frm=k['frm'] if j == 0 else None)
                    else: s.put(ch, t0 + a, dur, q, vel, **k)
                    prev = (a + d, q)
    def voicing(s, c, lo, hi, n, open5=False):
        out = [m for m in range(lo, lo + 12) if m % 12 == c['bass']]; m = out[0]; first = True
        while len(out) < n and m < hi:
            m += 1
            if m % 12 in c['pcs'] and (m - out[-1] >= (5 if first and m < 57 else 3) or m > 60 and m - out[-1] >= 2 and len(c['pcs']) > 3): out.append(m); first = False
        return out
    def lead_voices(s, c, prev, lo, hi, n): # held chords move as little as they can
        import itertools
        notes = [m for m in range(lo, hi + 1) if m % 12 in c['pcs']]; best, cost = None, 1e9
        for q in itertools.combinations(notes, n):
            pcs = {m % 12 for m in q}; k = 8 * (len(set(c['pcs'][:3])) - len(pcs & set(c['pcs'][:3]))) + (sum(abs(a - b) for a, b in zip(q, prev)) if prev else abs(np.mean(q) - (lo + hi) / 2)) + 3 * sum(b - a < 3 for a, b in zip(q, q[1:])) + .5 * max(b - a for a, b in zip(q, q[1:])) if n > 1 else abs(q[0] - (prev[0] if prev else (lo + hi) / 2))
            if k < cost: best, cost = q, k
        return best
    def pad(s, ch, secs, v=.6, lo=50, hi=70, n=3, swell=0, bass=False, hold=1.0):
        for at, b in s.where(secs):
            prev = None
            for t, d, c in s.spans(at, b):
                q = [next(m for m in range(lo, lo + 12) if m % 12 == c['bass'])] if bass else s.lead_voices(c, prev, lo, hi, n); prev = q
                if bass and n > 1: q = q + [q[0] + 12]
                for m in q: s.put(ch, t, d * hold, m, v * s.r.uniform(.95, 1.04), swell=swell)
    def strum(s, ch, secs, pat, v=.75, lo=40, hi=76, n=6, spread=.016, ring_=None):
        for t, c, k, gap in s.steps(secs, pat):
            q = s.voicing(s.at(t), lo, hi, n); up = c in 'Uu'; q = q[-4:][::-1] if up else q; vel = v * (1 if c in 'DUR' else .68) * (.86 if up else 1); d = gap if ring_ is None else min(gap, ring_)
            for r, back in enumerate((.105, .07, .035, 0) if c == 'R' else (0,)):
                for i, m in enumerate(q[::-1] if r % 2 and c == 'R' else q):
                    if c == 'm': s.put(ch, t, .07 / s.beat, m, vel, off=i * .004)
                    else: s.put(ch, t, d if back == 0 else .04 / s.beat, m, vel * (.62 + .1 * r if back else 1) * (1.05 if i in (0, len(q) - 1) else .92), off=i * spread * (.5 if c == 'R' else 1) * s.r.uniform(.8, 1.2) - back)
    def stab(s, ch, secs, pat, v=.8, lo=50, hi=70, n=3, length=None):
        prev = None
        for t, c, k, gap in s.steps(secs, pat, set(VEL)):
            q = s.lead_voices(s.at(t), prev, lo, hi, n); prev = q
            for m in q: s.put(ch, t, min(gap, length or gap), m, v * VEL[c] * s.r.uniform(.95, 1.04))
    def steps(s, secs, pat, marks=None): # every mark in a pattern with its beat and how long until the next one
        P = pat.replace(' ', '').replace('|', ''); 
        for at, n in s.where(secs):
            L = n * s.beats * s.sub; assert L % len(P) == 0, f'{s.id} {secs}: pattern of {len(P)} in {L} steps'; on = [i for i in range(L) if P[i % len(P)] != '.']
            for j, i in enumerate(on):
                c = P[i % len(P)]; nx = on[j + 1] if j + 1 < len(on) else L
                if c != '-' and (marks is None or c in marks): yield at * s.beats + i / s.sub, c, j, (nx - i) / s.sub
    def pick(s, ch, secs, pat, v=.7, lo=40, hi=76, n=6, over=2.0):
        for t, c, j, gap in s.steps(secs, pat): q = s.voicing(s.at(t), lo, hi, n); i = 0 if c == 'b' else int(c) - 1; s.put(ch, t, gap * over, q[min(i, len(q) - 1)] + (12 if i >= len(q) else 0), v * (1.1 if c == 'b' or t % 1 == 0 else .85) * s.r.uniform(.92, 1.06))
    def bass(s, ch, secs, pat, v=.8, lo=28, gate=.93, top=12):
        for t, c, j, gap in s.steps(secs, pat):
            h = s.at(t); r = next(m for m in range(lo, lo + 12) if m % 12 == h['bass']); f = (h['root'] - h['bass']) % 12; nx = s.at(t + gap); nr = min((m for m in range(lo, lo + 24) if m % 12 == nx['bass']), key=lambda m: abs(m - r))
            third = next((x for x in ((h['pcs'][1] - h['root']) % 12,) if x in (3, 4)), 7); m = {'R': r, 'r': r, '8': r + 12, '5': r + (f + 7) % 12, '4': r + (f + 7) % 12 - 12, '3': r + (f + third) % 12, '7': r + 10, 'a': nr - 1 if nr >= r else nr + 1, 'A': nr + 2 if nr < r else nr - 2}[c]
            s.put(ch, t, gap * gate, m, v * (1 if c != 'r' else .72) * (1.05 if t % s.beats == 0 else .92) * s.r.uniform(.95, 1.04))
    def power(s, ch, secs, pat, v=.8, lo=40, gate=.9): # root, fifth, octave on the driven guitar; small letters are palm-muted
        for t, c, j, gap in s.steps(secs, pat, set(VEL)):
            r = next(m for m in range(lo, lo + 12) if m % 12 == s.at(t)['bass']); mute = c in 'o123'
            for i, q in enumerate((0, 7, 12) if not mute else (0, 7)): s.put(ch, t, min(gap * gate, .09 / s.beat) if mute else gap * gate, r + q, v * max(.45, VEL[c]), off=i * .006)
    def hit(s, ch, secs, pat, v=.85, tune=0, fill=None):
        for at, n in s.where(secs):
            P = pat.replace(' ', '').replace('|', ''); L = n * s.beats * s.sub; assert L % len(P) == 0, f'{s.id} {ch} {secs}: pattern of {len(P)} in {L} steps'; full = list(P * (L // len(P)))
            if fill: f = fill.replace(' ', '').replace('|', ''); full[-len(f):] = f
            for i, c in enumerate(full):
                if c == '.': continue
                t = at * s.beats + i / s.sub; e = v * VEL[c] * (1.04 if i % s.sub == 0 else .95) * s.r.uniform(.9, 1.05); s.put(ch, t, 0, tune, e)
                if c == 'f': s.put(ch, t, 0, tune, e * .45, off=-.028)
                if c == 'r': [s.put(ch, t, 0, tune, e * g, off=o) for g, o in ((.35, -.085), (.42, -.056), (.5, -.028))]
    def one(s, ch, secs, beat=0, v=.9, tune=0): # a single blow in each of these sections, beat counted from its start (minus = before it)
        for at, _ in s.where(secs): s.put(ch, at * s.beats + beat, 0, tune, v)

    # --- playing it
    def perform(s, ch, quiet=False):
        C = s.ch[ch]; buf = np.zeros((2, s.n), np.float32); r = np.random.default_rng(len(ch) * 31 + sum(map(ord, ch + s.id))); T = s.n
        def lay(y, t, pan=0.0):
            i = int(t * SR); a = np.cos((np.clip(pan, -1, 1) + 1) * np.pi / 4) * 1.414; b = np.sin((np.clip(pan, -1, 1) + 1) * np.pi / 4) * 1.414; idx = i % T; k = 0
            while k < y.shape[1]: q = min(T - idx, y.shape[1] - k); buf[0, idx:idx + q] += y[0, k:k + q] * a; buf[1, idx:idx + q] += y[1, k:k + q] * b; k += q; idx = 0
        ev = sorted(C['ev'], key=lambda e: e[0])
        if not ev: return buf
        if C['inst'] in ('whistle_', 'voices'):
            if C['inst'] == 'voices':
                memo = {}
                for b, d, m, v, k in ev:
                    q = (round(m), round(d, 2)); 
                    if q not in memo: memo[q] = voices(m, d * s.beat, r)
                    y = memo[q] * v; y = y * np.linspace(.35, 1.2, y.shape[1], dtype=np.float32) ** 1.5 if k.get('swell') else y; lay(y, s.sec(b) + r.uniform(0, .03))
            else:
                L = [(float(s.sec(b)) + r.normal(0, .008), float(s.sec(b + d) - s.sec(b)), m, v) for b, d, m, v, k in ev]; grp = [[L[0]]]
                for x in L[1:]: (grp[-1].append(x) if x[0] - grp[-1][-1][0] - grp[-1][-1][1] < .6 else grp.append([x]))
                for g in grp: t0 = g[0][0] - .06; lay(whistler([(a - t0, d, m, v) for a, d, m, v in g], r), t0)
            return buf
        if C['inst'] in SETS:
            P = Player(C['inst'], r); lay_back = r.normal(0, .002)
            for b, d, m, v, k in ev:
                t = float(s.sec(b)); dur = max(.03, float(s.sec(b + d)) - t); tied = k.get('tied') and P.sus; far = min(abs(z - m) for z in P.notes)
                if far > 4.5: s.warn.append(f'{ch}: {m} is {far:.1f} from any {C["inst"]} recording')
                y = P.note(m, dur, v, frm=k.get('frm'), scoop=k.get('scoop', 0), vib=k.get('vib', 0), fall=k.get('fall', 0), start=.07 if tied else 0, attack=.03 if tied else .002)
                if P.sus and dur > .7:
                    u = np.clip(np.arange(y.shape[1]) / SR / dur, 0, 1); y = y * ((.3 + .8 * u ** 1.6) if k.get('swell') else (.82 + .2 * np.sin(np.pi * u ** .8))).astype(np.float32)
                y *= db(np.interp(m, [36, 60, 84], [1, 0, -1.5])); lay(y, t + k.get('off', 0) + lay_back + r.normal(0, .0045) + C['push'] * .001 - (.03 if tied else 0), (m - 60) / 60 * C['wide'] * .5)
        else:
            K = Kit(r)
            for b, d, m, v, k in ev: y = K.hit(C['inst'], v, m); lay(y, float(s.sec(b)) + k.get('off', 0) + r.normal(0, .003) + C['push'] * .001, r.uniform(-.06, .06))
        return buf
    def treat(s, x, fx):
        for f in fx:
            n, a = f[0], f[1:]
            x = eq(x, *a) if n == 'eq' else drive(x, *a) if n == 'drive' else trem(x, *a) if n == 'trem' else slap(x, *a) if n == 'slap' else x + conv(x, room('spring')) * a[0] if n == 'spring' else x + conv(x, room(n)) * a[0] if n in ('plate', 'room', 'hall') else s.squash(x, *a) if n == 'comp' else (x * db(a[0]))
        return x
    def squash(s, x, over=8, ratio=4, at=.008, rl=.12): p = 20 * np.log10(np.percentile(np.abs(x).max(0)[np.abs(x).max(0) > 1e-4], 97) + 1e-9) if np.abs(x).max() > 1e-4 else 0; return comp(x, p - over, ratio, at, rl)
    def mix(s, stems=False):
        """Each player is set by ear-weighted loudness, the tune is seated above the rest section by section, then rooms, glue and tape."""
        out = {}; REF = -20
        for ch, C in s.ch.items():
            x = s.perform(ch); 
            if np.abs(x).max() < 1e-6: continue
            x = eq(x, ('hp', 28, 0, .7)); x = s.treat(x, C['fx']); x = x * db(REF + C['lvl'] - loud(x)); p = C['pan']; x = x * np.array([[np.cos((p + 1) * np.pi / 4)], [np.sin((p + 1) * np.pi / 4)]], np.float32) * 1.414; out[ch] = x.astype(np.float32)
        for ch in [c for c in out if s.ch[c]['lead']]: s.seat(out, ch)
        res = []
        for fury in (False, True):
            L = [c for c in out if s.ch[c]['fury'] == fury]
            if not L: res.append(np.zeros((2, s.n), np.float32)); continue
            m = sum(out[c] for c in L)
            for kind, cut in (('hall', 240), ('plate', 260), ('room', 160)):
                S = [out[c] * s.ch[c][kind] for c in L if s.ch[c][kind]]
                if S: m = m + eq(conv(sum(S), room(kind)), ('hp', cut, 0, .7), ('hs', 6500, -3))
            m = eq(m, ('hp', 32, 0, .7), ('pk', 280, -1.6, .9), ('hs', 9000, 1.5), *s.tone); m = m * db(-18 - loud(m)); m = comp(m, -16, s.glue, .025, .22, 6); m = drive(m, .55, .05); res.append(m.astype(np.float32))
        base, fury = res
        for _ in range(3): base = limit(base * db(s.loudness - loud(base)), .86)
        if np.abs(fury).max() > 0:
            g = s.loudness - 3
            for _ in range(5): f = limit(fury * db(g - loud(fury)), .8); g += np.clip(s.more - (loud(base + f) - loud(base)), -3, 3) * .9
            fury = f
        s.stems = out if stems else None; return base, fury
    def seat(s, out, ch):
        me = eq(out[ch], ('hp', 300), ('lp', 4000)); rest = sum((out[c] for c in out if c != ch and not s.ch[c]['fury'] and not s.ch[c]['lead']), np.zeros((2, s.n), np.float32)); rest = eq(rest, ('hp', 300), ('lp', 4000)); g = np.ones(s.n, np.float32); want = s.ch[ch]['lead'] if s.ch[ch]['lead'] is not True else 1.5; s.seats = getattr(s, 'seats', {})
        for n, b, at in s.form:
            i, j = int(at * s.beats * s.beat * SR), int((at + b) * s.beats * s.beat * SR); a = (me[:, i:j] ** 2).sum(0); q = (rest[:, i:j] ** 2).sum(0); on = np.convolve(a, np.ones(2205) / 2205, 'same'); on = on > on.max() * .05
            if a.max() < 1e-7 or on.sum() < SR: continue
            now = 10 * np.log10(a[on].mean() / (q[on].mean() + 1e-9)); d = float(np.clip(want - now, -4, 6)); g[i:j] = db(d); s.seats.setdefault(ch, []).append((n, round(now, 1), round(now + d, 1)))
        k = int(.12 * SR); w = np.ones(k, np.float32) / k; e = np.concatenate([g[-k:], g, g[:k]]); c = np.cumsum(e); g = ((c[k:] - c[:-k]) / k)[k // 2:k // 2 + s.n]; out[ch] = out[ch] * g.astype(np.float32)
