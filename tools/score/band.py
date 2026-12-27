"""The band: recorded instruments (see fetch.py), the rooms they stand in and the mixing desk.
Everything wraps round the end of the loop (tails, echoes, compressors), so a song repeats without a seam."""
import glob, json, os, re, subprocess, tempfile
os.environ.setdefault('NUMBA_CACHE_DIR', os.path.join(tempfile.gettempdir(), 'score-numba'))
import numpy as np
from numba import njit
from scipy.io import wavfile
from scipy.signal import resample_poly, sosfilt, lfilter, butter
SR = 44100
ROOT = os.environ.get('SCORE_SAMPLES', '')
hz = lambda m: 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)
db = lambda g: 10 ** (g / 20)
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}

# ---------- reading recordings ----------
def load(path):
    """Stereo float32 at 44.1 kHz with the silence before the note cut off. Kept as .npy beside the sets."""
    c = os.path.join(ROOT, 'cache', re.sub(r'[^\w#.-]', '_', os.path.relpath(path, ROOT)) + '.npy')
    if os.path.exists(c): return np.load(c)
    os.makedirs(os.path.dirname(c), exist_ok=True); src = path; tmp = None
    if path.endswith('.flac'): tmp = tempfile.mktemp('.wav'); subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI24', path, tmp], check=True); src = tmp
    sr, x = wavfile.read(src); x = x.astype(np.float64) / (1 if x.dtype.kind == 'f' else 128.0 if x.dtype == np.uint8 else float(-np.iinfo(x.dtype).min))
    if tmp: os.remove(tmp)
    x = np.stack([x, x]) if x.ndim == 1 else x.T[:2]; x = np.repeat(x, 2, 0) if len(x) == 1 else x; x = x - x.mean(1, keepdims=True)
    if sr != SR: g = np.gcd(sr, SR); x = resample_poly(x, SR // g, sr // g, axis=1)
    e = np.abs(x).max(0); k = int(.002 * SR); e = np.convolve(e, np.ones(k) / k, 'same'); i = max(0, int(np.argmax(e > e.max() * .03)) - int(.004 * SR)); x = x[:, i:]
    e = np.abs(x).max(0); w = int(.05 * SR); e = np.maximum.reduceat(e, np.arange(0, len(e), w)); j = (len(e) - int(np.argmax(e[::-1] > e.max() * .0006))) * w; x = x[:, :j].copy()
    r = min(int(.003 * SR), x.shape[1]); x[:, :r] *= np.linspace(0, 1, r); q = min(int(.02 * SR), x.shape[1]); x[:, -q:] *= np.linspace(1, 0, q)
    x = x.astype(np.float32); t = c + f'.{os.getpid()}.npy'; np.save(t, x); os.replace(t, c); return x

def pitch(x, lo=24, hi=103):
    """Which note a recording really is, as a fractional MIDI number: the lag at which it best repeats itself."""
    a, b = int(.12 * SR), int(.12 * SR) + 16384; m = x.mean(0) if np.abs(x.mean(0)).max() > .3 * np.abs(x).max() else x[0]; y = m[a:b] if len(m) > b else m[int(len(m) * .1):]
    if len(y) < 2048: return float('nan')
    y = y - y.mean(); n = len(y); F = np.fft.rfft(y, 2 * n); r = np.fft.irfft(np.abs(F) ** 2)[:n]; c = np.cumsum(y ** 2); L = np.arange(n); e = np.maximum(c[-1] - np.where(L > 0, c[np.maximum(L - 1, 0)], 0) + c[n - 1 - L], 1e-12); r = 2 * r / e
    p0, p1 = max(2, int(SR / hz(hi))), min(n // 2, int(SR / hz(lo))); z = r[p0:p1]; top = z.max(); pk = [i for i in range(1, len(z) - 1) if z[i] >= z[i - 1] and z[i] > z[i + 1] and z[i] > top * .93]
    if not pk: return float('nan')
    i = pk[0] + p0
    for k in (8, 4, 2): # a later repeat of the same wave gives a finer answer
        q = int(round(i * k)); w = max(2, k)
        if q + w + 1 < n // 2: s = r[q - w:q + w + 1]; j = int(s.argmax()) + q - w; s = r[j - 1:j + 2]; d = (s[0] - s[2]) / (2 * (s[0] - 2 * s[1] + s[2]) - 1e-12); return float(69 + 12 * np.log2(SR / ((j + d) / k) / 440))
    return float(69 + 12 * np.log2(SR / i / 440))

def fine(x, m):
    """How far a ringing note sits from m, in semitones: where its first five overtones really are, the strong ones counting most. (Plucked strings start sharp, so the first moment is skipped.)"""
    y = x.mean(0) if np.abs(x.mean(0)).max() > .3 * np.abs(x).max() else x[0]; y = y[int(.15 * SR):int(1.6 * SR)]
    if len(y) < 4000: y = x.mean(0)
    M = 1 << 19; F = np.abs(np.fft.rfft(y * np.hanning(len(y)), M)); r = []
    for k in range(1, 6):
        f = hz(m) * k * M / SR; a, b = int(f * 2 ** (-.8 / 12)), int(f * 2 ** (.8 / 12)) + 2
        if b < len(F): j = a + int(F[a:b].argmax()); r.append((69 + 12 * np.log2(j * SR / M / k / 440) - m, F[j]))
    r.sort(); w = np.cumsum([q[1] for q in r]); return float(r[int(np.searchsorted(w, w[-1] / 2))][0]) if r and w[-1] > 0 else 0.0

V, S, F = 'vcsl/', 'vsco/', ''
AE, CH, ID, ME = V + 'Aerophones/', V + 'Chordophones/', V + 'Idiophones/Struck Idiophones/', V + 'Membranophones/Struck Membranophones/'
N = r'(?P<n>[A-Ga-g]#?)(?P<o>-?\d)'
# name: (files, name pattern, octave correction, tail once the note is let go, sustains?)
SETS = {
 'twang':   ('twang/*/samples/*/*/*.flac', N, 0, .12, 0),
 'nylon':   ('nylon/*/samples/*.flac', N, 0, .14, 0),
 'bass':    ('bass/*/samples/pick/*.wav', r'(?P<n>[A-G]#?)(?P<o>\d?)', 0, .07, 0),
 'honky':   ('honky/*/samples/small/*.flac', N, 0, .12, 0),
 'accordion': ('accordion/*/Button*.wav', r'HN ' + N, 0, .09, 1),
 'harp':    (AE + 'Free Aerophones/Harmonica-Hohner-Super64/Sustains/Normal/*.wav', '_' + N, 0, .07, 1),
 'harpvib': (AE + 'Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib/*.wav', '_' + N, 0, .09, 1),
 'harpacc': (AE + 'Free Aerophones/Harmonica-Hohner-Super64/Sustains/Accented/*.wav', '_' + N, 0, .06, 1),
 'ocarina': (AE + 'Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib/*.wav', '_' + N, 0, .1, 1),
 'organ':   (AE + 'Edge-blown Aerophones/Pipe Organ/Loud/*.wav', '_' + N, 0, .3, 1),
 'sax':     (AE + 'Reed Aerophones/Tenor Saxophone/Vibrato/*.wav', '_' + N, 0, .09, 1),
 'banjo':   (CH + 'Composite Chordophones/Strumstick/Finger/*.wav', r'_' + N + r'_vl(?P<v>\d)', 0, .12, 0),
 'tranh':   (CH + 'Zithers/Dan Tranh/Normal/*.wav', r'^' + N + r'_(?P<v>mf|f|ff)_', 0, .5, 0),
 'tranhvib': (CH + 'Zithers/Dan Tranh/Vibrato/*.wav', r'^' + N + r'_vib_(?P<v>mf|ff)_', 0, .5, 0),
 'psalt':   (CH + 'Zithers/Psaltery, Bowed and Plucked/LongBow/*.wav', '_' + N, 0, .5, 1),
 'psaltpl': (CH + 'Zithers/Psaltery, Bowed and Plucked/Pluck/*.wav', '_' + N, 0, .6, 0),
 'tolling': (ID + 'Tubular Bells 1/*.wav', '_' + N + r'_(?P<v>pp|p|f|ff|fff)_', 0, 1.2, 0),
 'glock':   (ID + 'Glockenspiel/*.wav', '_' + N, 0, .8, 0),
 'timp':    (ME + 'Timpani 1/Hit/*.wav', r'Timpani(?P<t>\d)_Hit_v(?P<v>\d)', 0, .7, 0),
 'timproll': (ME + 'Timpani 1/Roll/*.wav', r'Timpani(?P<t>\d)_Roll_v(?P<v>\d)', 0, .4, 1),
 'horn':    (S + 'Brass/F Horn/sus/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .16, 1),
 'hornst':  (S + 'Brass/F Horn/stac/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 0),
 'bone':    (S + 'Brass/Tenor Trombone/sus/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .14, 1),
 'bonest':  (S + 'Brass/Tenor Trombone/stac/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 0),
 'tuba':    (S + 'Brass/Tuba/sus/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .14, 1),
 'tubast':  (S + 'Brass/Tuba/stac/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 0),
 'tpt':     (S + 'Brass/Trumpet/susvib/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .1, 1),
 'tptns':   (S + 'Brass/Trumpet/sus/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .1, 1),
 'tptst':   (S + 'Brass/Trumpet/stac/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .15, 0),
 'tptmute': (S + 'Brass/Trumpet/harmonM-sus/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .12, 1),
 'fiddle':  (S + 'Strings/Solo Violin/Arco Vib/*.wav', '_' + N + r'_(?P<v>p|f)', 0, .1, 1),
 'fidsp':   (S + 'Strings/Solo Violin/spic/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .15, 0),
 'vlns':    (S + 'Strings/Violin Section/susVib/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .25, 1),
 'vlntrem': (S + 'Strings/Violin Section/Trem/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 1),
 'vlnsp':   (S + 'Strings/Violin Section/Spic/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 0),
 'vlas':    (S + 'Strings/Viola Section/susvib/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .25, 1),
 'vlasp':   (S + 'Strings/Viola Section/spic/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 0),
 'celli':   (S + 'Strings/Cello Section/susvib/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .25, 1),
 'cellosp': (S + 'Strings/Cello Section/spic/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 0),
 'cellotr': (S + 'Strings/Cello Section/trem/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 1),
 'dbass':   (S + 'Strings/Solo Contrabass/SusVib/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .2, 1),
 'dbpizz':  (S + 'Strings/Solo Contrabass/Pizz/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .15, 0),
 'flute':   (S + 'Woodwinds/Flute/susvib/*.wav', '_' + N + r'_v(?P<v>\d)', 0, .12, 1),
}
LAYER = {'pp': 1, 'p': 2, 'mp': 3, 'mf': 4, 'f': 5, 'ff': 6, 'fff': 7}

def survey(name):
    """Every recording in a set with its true pitch. Labels only say roughly which note; octave names differ between sets, so the ear (autocorrelation) decides."""
    c = os.path.join(ROOT, 'cache', f'survey-{name}.json')
    if os.path.exists(c): return json.load(open(c))
    pats, rx, up, tail, sus = SETS[name]; files = sorted({f for p in pats.split('|') for f in glob.glob(os.path.join(ROOT, p.replace('[', '[[]')))}); out = []
    for f in files:
        b = os.path.basename(f); m = re.search(rx, b)
        if not m: continue
        g = m.groupdict(); lab = PC[g['n'][0].upper()] + ('#' in g['n']) + 12 * (int(g['o'] or (1 if g['n'][0] in 'EFGAB' else 2)) + 1) if 'n' in g else None; x = load(f); out.append(dict(f=os.path.relpath(f, ROOT), lab=lab, v=LAYER.get(g.get('v'), g.get('v') and int(g['v']) if (g.get('v') or '0').isdigit() else 1) or 1, m=pitch(x), t=g.get('t')))
    if out and out[0]['lab'] is not None:
        off = [z['m'] - z['lab'] for z in out if z['m'] == z['m']]; o = 12 * round(float(np.median(off)) / 12)
        for z in out:
            z['heard'] = z['m']; d = z['m'] - z['lab'] - o; d = d - 12 * round(d / 12) if d == d else 0.0; z['odd'] = bool(abs(d) >= .9); z['off'] = round(fine(load(os.path.join(ROOT, z['f'])), z['lab'] + o), 3); z['m'] = z['lab'] + o + z['off']
    else: # drums have no name on them, so trust the ear
        for z in out: z['off'] = 0.0
    out = [z for z in out if z['m'] < 97]; os.makedirs(os.path.dirname(c), exist_ok=True); json.dump(out, open(c, 'w')); return out

# ---------- playing notes ----------
@njit(cache=True, fastmath=True)
def read(src, pos, out):
    n = src.shape[1]
    for i in range(len(pos)):
        p = pos[i]; k = int(p)
        if k < 1 or k + 2 >= n: continue
        f = p - k
        for c in range(2):
            a, b, d, e = src[c, k - 1], src[c, k], src[c, k + 1], src[c, k + 2]; out[c, i] = b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)))
    return out

class Player:
    def __init__(s, name, rng):
        s.name, s.r = name, rng; pats, rx, up, s.tail, s.sus = SETS[name]; s.z = [z for z in survey(name) if z['m'] == z['m']]; assert s.z, f'no recordings for {name}'
        s.notes = np.array(sorted({round(z['m'], 2) for z in s.z})); s.turn = {}; s.mem = {}
    def sample(s, z):
        if z['f'] in s.mem: return s.mem[z['f']]
        x = load(os.path.join(ROOT, z['f'])); a = x[:, :int((1.2 if s.sus else .35) * SR)]; x = x * (.12 / (np.sqrt((a ** 2).mean()) + 1e-6)); s.mem[z['f']] = x
        if s.sus: # hold it as long as we like: cross-fade the steady middle back into itself
            n = x.shape[1]; a, b, k = int(n * .35), int(n * .82), int(min(.25 * SR, n * .15)); seg = x[:, a:b]; L = [x[:, :b].copy()]; w = np.sqrt(np.linspace(0, 1, k, dtype=np.float32))
            while sum(q.shape[1] for q in L) < 14 * SR: L[-1][:, -k:] = L[-1][:, -k:] * w[::-1] + seg[:, :k] * w; L.append(seg[:, k:].copy())
            s.mem[z['f']] = np.concatenate(L, 1)
        return s.mem[z['f']]
    def pick(s, m, vel):
        near = sorted(s.z, key=lambda z: abs(z['m'] - m)); d0 = abs(near[0]['m'] - m); pool = [z for z in near if abs(z['m'] - m) <= d0 + .6]; vs = sorted({z['v'] for z in pool}); v = vs[min(len(vs) - 1, int(vel * len(vs) * .999))]; pool = [z for z in pool if z['v'] == v]
        if len(pool) == 1 and not s.sus: pool += [z for z in near if z['v'] == v and .6 < abs(z['m'] - pool[0]['m']) <= 2.6 and abs(z['m'] - m) <= 3.2][:2] # borrow the neighbours so a repeated note is never the same recording twice
        k = (round(m), v); s.turn[k] = s.turn.get(k, int(s.r.integers(0, 4))) + 1; return pool[s.turn[k] % len(pool)]
    def note(s, m, d, vel=.8, frm=None, scoop=0, vib=0, rate=5.4, tail=None, start=0, attack=.002, fall=0, detune=0):
        """One note: m can come sliding from another pitch (frm), be scooped up into, shaken with vibrato, or fall off at the end."""
        tail = s.tail if tail is None else tail; z = s.pick(m, vel); x = s.sample(z); n = int((d + tail) * SR); 
        if not s.sus: n = min(n, int(x.shape[1] / 2 ** ((m - z['m']) / 12)))
        n = max(n, 64); t = np.arange(n) / SR; c = np.full(n, m - z['m'] + detune / 100 + s.r.normal(0, .02))
        if frm is not None: c += (frm - m) * np.exp(-(t / .045) ** 2)
        if scoop: c -= scoop * np.exp(-t / .06)
        if vib: c += vib * np.clip((t - .22) / .35, 0, 1) * np.sin(2 * np.pi * rate * t * (1 + .02 * np.sin(1.3 * t)) + s.r.uniform(0, 1))
        if fall: c -= fall * np.clip((t - d * .72) / (d * .28 + tail), 0, 1) ** 2
        pos = np.cumsum(2 ** (c / 12)) + start * SR; y = read(x, pos, np.zeros((2, n), np.float32)); e = np.clip(t / max(attack, 1e-4), 0, 1) * np.exp(-np.maximum(0, t - d) / (tail / 4.5)) * np.clip((d + tail - t) / .012, 0, 1)
        return y * (e * (.12 + .88 * vel ** 1.5)).astype(np.float32)

# Things you hit. Each is a list of (folder glob, how loud, tuning in semitones); numbers 1..n in the names are strength.
HITS = {
 'kick':   [(ME + 'Bass Drum 1/BDrumNew_hit_v[57]*.wav', 1, 3), (ME + 'Bass Drum 3 - Legacy/bdrum_muted_fff*.wav', .7, 5), (ID + 'Cajon/Cajon_hit1_f*.wav', .35, -3)],
 'boom':   [(ME + 'Bass Drum 3 - Legacy/bdrum_fff*.wav', 1, -2), (ME + 'Bass Drum 1/BDrumNew_hit_v7*.wav', .6, -4)],
 'floor':  [(ME + 'Legacy Toms/tenor_lower/tenor_ff*.wav', 1, -7), (ME + 'Bass Drum 3 - Legacy/bdrum_muted_ff*.wav', .5, 4)],
 'toml':   [(ME + 'Legacy Toms/tenor_lower/tenor_ff*.wav', 1, -3)],
 'tomh':   [(ME + 'Legacy Toms/tenor_higher/tenorH_ff*.wav', 1, -2)],
 'taiko':  [(ME + 'Tom 2/Mallet/TomL_HitM_v4*.wav', 1, -5), (ME + 'Legacy Toms/tenor_lower/tenor_fff*.wav', .5, -9), (ME + 'Bass Drum 1/BDrumNew_hit_v5*.wav', .5, 0)],
 'snare':  [(ME + 'Snare Drum, Rope Tension/Low/RopeSnare_low_sn*vl3*.wav', 1, 0), (ME + 'Snare Drum, Rope Tension/Hi/RopeSnare_hi_sn*vl4*.wav', .5, 0)],
 'ghostsn': [(ME + 'Snare Drum, Rope Tension/Low/RopeSnare_low_sn*vl1*.wav', 1, 0), (ME + 'Snare Drum, Rope Tension/Low/RopeSnare_low_sn*vl2*.wav', .4, 0)],
 'field':  [(ME + 'Snare Drum, Rope Tension/Low/RopeSnare_low_tsn*vl[34]*.wav', 1, -2)],
 'crack':  [(ME + 'Snare Drum, Modern 1/Snare2_HitSN_v[79]*.wav', 1, 0), (ME + 'Snare Drum, Rope Tension/Low/RopeSnare_low_sn*vl3*.wav', .5, -1)],
 'side':   [(ME + 'Snare Drum, Rope Tension/RopeSnare_sidestick*.wav', 1, 0)],
 'rim':    [(ME + 'Tom 2/TomL_rimS_v4*.wav', 1, 0)],
 'clap':   [(ID + 'Claps/Clap_rr*.wav', 1, 0)],
 'whip':   [(ID + 'Slapstick/slapstick_rr*.wav', 1, 0)],
 'anvil':  [(ID + 'Anvil/Anvil_Hit[12]_v3*.wav', 1, 0)],
 'anvillo': [(ID + 'Anvil/Anvil_Hit3_v3*.wav', 1, -5)],
 'brake':  [(ID + 'Brake Drum/BrakeDrum1_Hammer_v[23]*.wav', 1, 0)],
 'brakelo': [(ID + 'Brake Drum/BrakeDrum2_Hammer3_v3*.wav', 1, -4), (ID + 'Brake Drum/BrakeDrum2_Hammer1_v2*.wav', .4, -2)],
 'tamb':   [(ID + 'Tambourine 1/Tamb1_Hit*.wav', 1, 0)],
 'tambsh': [(ID + 'Tambourine 1/Tamb1_Shake*.wav', 1, 0)],
 'shake':  [(ID + 'Shaker, Small/Mid_ShakerLowFaster*.wav', 1, 0)],
 'shakel': [(ID + 'Shaker, Large/LShaker_Hit*.wav', 1, 0)],
 'hat':    [(ID + 'Hi-Hat Cymbal/HiHat_HitC_v[23]*.wav', 1, 0)],
 'hatopen': [(ID + 'Hi-Hat Cymbal/HiHat_HitLoose*.wav', 1, 0)],
 'crash':  [(ID + 'Clash Cymbals 1/cymbal_crash1_ff*.wav', 1, 0)],
 'ride':   [(ID + 'Suspended Cymbal 1/susCymb1_hit_stick_f1.wav', 1, 0)],
 'swell':  [(ID + 'Suspended Cymbal 1/susCymb1_cresc_2s.wav', 1, 0)],
 'gong':   [(ID + 'Gong 1/gong_fff.wav', 1, 0)],
 'gongs':  [(ID + 'Gong 1/gong_2_f.wav', 1, 0)],
 'block':  [(ID + 'Woodblock/wood_click_f_rr*.wav', 1, 0)],
 'clave':  [(ID + 'Claves/Claves1_Hit_v3*.wav', 1, 0)],
 'cowbell': [(ID + 'Cowbells/Cowbell1_Muted_v3*.wav', 1, -3)],
 'cajon':  [(ID + 'Cajon/Cajon_hit1_fff*.wav', 1, 0)],
 'cajons': [(ID + 'Cajon/Cajon_hit3_f*.wav', 1, 0)],
 'frame':  [(ME + 'Frame Drum/HDrumL_Hit_v3*.wav', 1, 0)],
 'frames': [(ME + 'Frame Drum/HDrumS_HitMuted_v3*.wav', 1, 0)],
 'dum':    [(ME + 'Darbuka/Darbuka_1_hit_vl2*.wav', 1, 0)],
 'tek':    [(ME + 'Darbuka/Darbuka_3_hit_vl2*.wav', 1, 0)],
 'slit':   [(ID + 'Slit Drum/*Hi*.wav', 1, -3)],
 'slitlo': [(ID + 'Slit Drum/*Lo*.wav|' + ID + 'Slit Drum/*Hi*.wav', 1, -8)],
 'slap':   [(ID + 'Vibraslap/Legacy/*.wav', 1, 0)],
 'ratchet': [(ID + 'Ratchet/Ratchet1_Fast*.wav', 1, 0)],
 'crank':  [(ID + 'Ratchet/Ratchet2_Crank*.wav', 1, 0)],
 'flexa':  [(ID + 'Flexatone/flexatone_slap*.wav', 1, 0)],
 'sleigh': [(ID + 'Sleigh Bells/*Hit*.wav', 1, 0)],
 'chimes': [(ID + 'Bell Tree/Stroke/*.wav', 1, 0)],
 'handbell': [(ID + 'Hand Bells, Nepalese/HB_*.wav', 1, 0)],
 'whistle': [(AE + 'Edge-blown Aerophones/Train Whistle, Toy/Main_TrainLow_Sus*.wav', 1, -5)],
 'didge':  [(AE + 'Lip Aerophones/Didgeridoo/Didgeridoo1_Bark1*.wav|' + AE + 'Lip Aerophones/Didgeridoo/Didgeridoo1_BarkDown*.wav', 1, 0)],
 'gliss':  [(CH + 'Zithers/Dan Tranh/Gliss/Gliss_Up_Med_ff*.wav', 1, 0)],
 'glissd': [(CH + 'Zithers/Dan Tranh/Gliss/Gliss_Dwn_Med_ff*.wav', 1, 0)],
}
class Kit:
    def __init__(s, rng): s.r, s.mem, s.turn = rng, {}, {}
    def hit(s, name, vel=.8, tune=0):
        out = None
        for i, (pat, g, st) in enumerate(HITS[name]):
            k = (name, i)
            if k not in s.mem:
                fs = [f for p in pat.split('|') for f in sorted(glob.glob(os.path.join(ROOT, p)))]; assert fs, f'no recordings for {name}: {pat}'; L = []
                for f in fs: x = load(f); a = np.sqrt(np.convolve((x ** 2).mean(0), np.ones(882) / 882, 'same').max()); L.append(x[:, :int(7 * SR)] * (.25 / a))
                s.mem[k] = L
            L = s.mem[k]; s.turn[k] = s.turn.get(k, 0) + 1 + (len(L) > 3 and s.r.random() < .3); x = L[s.turn[k] % len(L)]; r = 2 ** ((st + tune + s.r.normal(0, .12)) / 12); n = int(x.shape[1] / r) - 4; y = read(x, np.arange(n) * r + 1, np.zeros((2, n), np.float32)) * g
            if out is None: out = y
            else:
                if y.shape[1] > out.shape[1]: out, y = y, out
                out = out.copy(); out[:, :y.shape[1]] += y
        if vel < .75: b, a = butter(1, min(.95, (2500 + 16000 * vel ** 1.5) / (SR / 2))); out = lfilter(b, a, out, axis=1) # softer blows are duller too
        return (out * (.08 + .92 * vel ** 1.6)).astype(np.float32)

# ---------- made from nothing: only the whistler and the far-off voices ----------
def whistler(notes, rng):
    """notes = [(start, length, midi, vel)]. A near-pure tone with a breath in it, sliding between notes, vibrato blooming late."""
    end = max(a + d for a, d, *_ in notes) + .4; n = int(end * SR); t = np.arange(n) / SR; m = np.full(n, float(notes[0][2])); amp = np.zeros(n); vb = np.zeros(n); last = -9
    for a, d, p, v in notes:
        i, j = int(a * SR), min(n, int((a + d) * SR)); m[i:] = p; u = (t[i:j] - a)
        if a - last > .06: q = max(0, i - int(.05 * SR)); m[q:i + int(.035 * SR)] = p - 1.2
        amp[i:j] = v * (.8 + .2 * np.sin(np.pi * np.clip(u / d, 0, 1))); vb[i:j] = np.clip((u - .25) / .4, 0, 1); last = a + d
    k = int(.028 * SR); w = np.hanning(2 * k + 1); w /= w.sum(); m = np.convolve(np.pad(m, k, 'edge'), w, 'valid'); amp = np.convolve(np.pad(amp, k), w, 'valid'); vb = np.convolve(np.pad(vb, k), w, 'valid')
    drift = np.interp(t, np.arange(0, end + 1, .15), rng.standard_normal(len(np.arange(0, end + 1, .15)))) * .05; f = hz(m + .22 * vb * np.sin(2 * np.pi * 5.5 * t + .8 * np.sin(2 * t)) + drift); ph = 2 * np.pi * np.cumsum(f) / SR
    air = sosfilt(butter(1, [900 / (SR / 2), 6500 / (SR / 2)], 'band', output='sos'), rng.standard_normal(n)); x = np.sin(ph) + .05 * np.sin(2 * ph + .4) + .012 * np.sin(3 * ph); x = x * amp * (1 + .05 * np.sin(2 * np.pi * 5.5 * t) * vb) + air * amp ** 1.5 * .045 + air * np.sin(ph) * amp * .05
    return np.stack([x, x]).astype(np.float32) * .3

@njit(cache=True, fastmath=True)
def _voice(n, f0, vibr, vibd, ph, F, G, B, seed):
    np.random.seed(seed); out = np.zeros(n, np.float32); K = int(min(34, 7000 / f0)); amp = np.zeros(K + 1)
    for k in range(1, K + 1):
        f = k * f0; a = 0.0
        for i in range(len(F)): a += G[i] / (1 + ((f - F[i]) / B[i]) ** 2)
        amp[k] = a / k ** .55
    p = ph; jit = 0.0
    for i in range(n):
        if i % 64 == 0: jit = .97 * jit + .0009 * np.random.randn()
        p += 2 * np.pi * f0 * (1 + jit + vibd * np.sin(2 * np.pi * vibr * i / 44100 + ph * 3)) / 44100; v = 0.0
        for k in range(1, K + 1): v += amp[k] * np.sin(k * p + k * k * .7)
        out[i] = v
    return out
def voices(m, d, rng, men=10, dark=1.0):
    """A crowd holding one open 'oh', far away. Used low in the mix, for size."""
    n = int((d + .5) * SR); t = np.arange(n) / SR; o = np.zeros((2, n), np.float32)
    for v in range(men): x = _voice(n, float(hz(m + rng.normal(0, .11))), rng.uniform(4.6, 5.8), rng.uniform(.003, .007), rng.uniform(0, 6), np.array([430., 820., 2500., 3200.]), np.array([1., .5 * dark, .06, .04]), np.array([90., 120., 220., 300.]), int(rng.integers(1, 1 << 30))); p = (v + .5) / men; o[0] += x * np.cos(p * np.pi / 2); o[1] += x * np.sin(p * np.pi / 2)
    return o * (np.clip(t / .35, 0, 1) ** 1.5 * np.clip((d + .5 - t) / .5, 0, 1) ** 1.3 / men ** .5 * .12).astype(np.float32)

# ---------- the desk ----------
def bq(kind, f, g=0, q=.7):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; c, s = np.cos(w), np.sin(w); al = s / (2 * q); r = 2 * np.sqrt(A) * al
    b, a = {'hp': ([(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al]), 'lp': ([(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + al, -2 * c, 1 - al]), 'pk': ([1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]),
            'ls': ([A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r)], [(A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r]),
            'hs': ([A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)], [(A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r])}[kind]
    return np.array([[*(np.array(b) / a[0]), *(np.array(a) / a[0])]])
def ring(f, x, pre=1.5): k = min(int(pre * SR), x.shape[1]); return f(np.concatenate([x[:, -k:], x], 1))[:, k:] # let filters and compressors warm up on the end of the loop
def eq(x, *bands): return ring(lambda y: sosfilt(np.concatenate([bq(*b) for b in bands]), y, axis=1), x).astype(np.float32)
def conv(x, ir): n = x.shape[1]; return np.fft.irfft(np.fft.rfft(x, axis=1) * np.fft.rfft(ir[:, :n], n, axis=1), n, axis=1).astype(np.float32)
@njit(cache=True, fastmath=True)
def _gr(e, thr, ratio, at, rl, knee):
    g = np.empty(len(e), np.float32); s = 0.0
    for i in range(len(e)):
        o = 20 * np.log10(e[i] + 1e-9) - thr; r = 0.0 if o < -knee else (1 - 1 / ratio) * (o + knee) ** 2 / (4 * knee) if o < knee else (1 - 1 / ratio) * o; k = at if r > s else rl; s += (r - s) * k; g[i] = 10 ** (-s / 20)
    return g
def comp(x, thr, ratio=4, at=.01, rl=.12, knee=4, key=None): return ring(lambda y: y[:2] * _gr(np.abs(y[2:] if key is not None else y).max(0), thr, ratio, 1 - np.exp(-1 / at / SR), 1 - np.exp(-1 / rl / SR), knee), x if key is None else np.concatenate([x, key]))
def drive(x, g, bias=.12): # valve amp: soft clipping, a little lopsided, done at four times the rate so it doesn't fizz
    def f(y): u = resample_poly(y, 4, 1, axis=1) * g; u = np.tanh(u + bias) - np.tanh(bias); return resample_poly(u, 1, 4, axis=1)
    p = np.percentile(np.abs(x), 99.8) + 1e-9; return (ring(f, x / p, .1) * p / np.tanh(g)).astype(np.float32)
def trem(x, rate, depth): n = x.shape[1]; c = max(1, round(rate * n / SR)); w = np.sin(2 * np.pi * c * np.arange(n) / n); return (x * (1 - depth * (.5 + .5 * np.tanh(1.6 * w) / np.tanh(1.6)))).astype(np.float32)
def slap(x, t, fb=.25, mix=.4, k=5): d = int(t * SR); w = eq(x, ('lp', 3200), ('hp', 180)); o = x.copy(); [o.__iadd__(np.roll(w[::-1] if i % 2 else w, d * i, 1) * mix * fb ** (i - 1)) for i in range(1, k + 1)]; return o
_ir = {}
def room(kind):
    """hall: a canyon. plate: close and bright. room: a wooden bar. spring: the tank in the back of the amp."""
    if kind in _ir: return _ir[kind]
    r = np.random.default_rng(7)
    if kind == 'spring':
        n = 1 << 17; w = np.linspace(0, np.pi, n // 2 + 1); o = []
        for ds in ((.0331, .0412), (.0363, .0447)):
            H = np.zeros(len(w), complex)
            for d in ds:
                a = .62; z = np.exp(-1j * w * 1); ap = ((a + z) / (1 + a * z)) ** 90; lp = 1 / (1 + (w / (2 * np.pi * 3900 / SR)) ** 6) ** .5
                for k in range(1, 40): H += .80 ** k * np.exp(-1j * w * d * SR * k) * ap ** min(k, 6) * lp * (-1) ** k
            o.append(np.fft.irfft(H, n))
        ir = np.stack(o); ir = np.stack([ir[0] + .35 * ir[1], ir[1] + .35 * ir[0]])[:, :int(2.6 * SR)]
    else:
        T, pre, lo, hi = {'hall': (3.6, .038, 1.15, .34), 'plate': (1.7, .012, .8, .6), 'room': (.55, .004, .9, .6)}[kind]; n = int((T * 1.3 + pre) * SR); t = np.arange(n) / SR; ir = np.zeros((2, n)); edges = [0, 200, 500, 1200, 2800, 6000, 11000]
        for c in range(2):
            X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
            for b in range(6): Y = X * ((f >= edges[b]) & (f < edges[b + 1])); k = T * np.interp(b, [0, 1.5, 5], [lo, 1, hi]); ir[c] += np.fft.irfft(Y, n) * np.exp(-6.9 * t / k) * (1 if b else .5)
            ir[c] *= 1 - np.exp(-t / (.02 if kind == 'hall' else .003)); ir[c] = np.roll(ir[c], int(pre * SR)); ir[c, :int(pre * SR)] = 0
            for _ in range(9): ir[c, int(r.uniform(.006, .07 if kind == 'hall' else .03) * SR)] += r.choice([-1, 1]) * r.uniform(1.5, 4)
    ir = ir / np.sqrt((ir ** 2).sum(1, keepdims=True)); _ir[kind] = ir.astype(np.float32); return _ir[kind]
_K = np.concatenate([bq('hs', 1500, 4, .7), bq('hp', 38, 0, .5)])
def loud(x, gate=-10.0, win=.4, hop=.1):
    """Loudness the way broadcasters measure it (K-weighted, gated), so 'equally loud' means to ears and not to meters."""
    y = sosfilt(_K, x, axis=1); p = np.concatenate([[0], np.cumsum((y.astype(np.float64) ** 2).sum(0))]); w, h = int(win * SR), int(hop * SR); i = np.arange(0, max(1, x.shape[1] - w), h); e = (p[i + w] - p[i]) / w; e = e[e > 1e-7]
    if not len(e): return -99.0
    e = e[e > e.mean() * 10 ** (gate / 10)]; return float(-.691 + 10 * np.log10(e.mean()))
@njit(cache=True, fastmath=True)
def _limit(p, ceil, look, rel):
    n = len(p); g = np.ones(n, np.float32); need = np.ones(n, np.float32)
    for i in range(n):
        if p[i] > ceil: need[i] = ceil / p[i]
    m = np.ones(n, np.float32); s = 1.0
    for i in range(n - 1, -1, -1): # ease down before the peak gets here
        s = min(need[i], s + (1 - s) * look); m[i] = s
    s = 1.0
    for i in range(n): s = min(m[i], s + (1 - s) * rel); g[i] = s
    return g
def limit(x, ceil=.89): return ring(lambda y: y * _limit(np.abs(y).max(0), ceil, 1 - np.exp(-1 / .0015 / SR), 1 - np.exp(-1 / .09 / SR)), x).astype(np.float32)
