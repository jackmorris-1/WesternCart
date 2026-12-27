"""python3 tools/score/fetch.py <folder>   Downloads the recorded instruments the scores are played on (about 2 GB, never goes in the repo).
Then: SCORE_SAMPLES=<folder> python3 tools/score/render.py <trail>
Everything here is CC0 1.0 (public domain), checked at each source on 26 December 2026:
  VCSL        github.com/sgossner/VCSL           Versilian Community Sample Library
  VSCO-2-CE   github.com/sgossner/VSCO-2-CE      Versilian Studios Chamber Orchestra 2, Community Edition
  FreePats    freepats.zenvoid.org               Spanish classical guitar, FSBS electric guitar (clean; band.py plays it through its own amp), YR picked bass,
                                                 Francis Bacon player piano, Hohner button accordion, jaw harp
Left out on purpose: FreePats steel-string guitar (GPL) and Muldjord drum kit (CC BY)."""
import json, os, subprocess, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
A, C, I, M = 'Aerophones/', 'Chordophones/', 'Idiophones/Struck Idiophones/', 'Membranophones/Struck Membranophones/'
VCSL = [A + 'Free Aerophones/Harmonica-Hohner-Super64/Sustains', A + 'Edge-blown Aerophones/Ocarina, Typical/Sustains', A + 'Edge-blown Aerophones/Pipe Organ/Loud', A + 'Edge-blown Aerophones/Train Whistle',
        A + 'Lip Aerophones/Didgeridoo', A + 'Reed Aerophones/Tenor Saxophone/Vibrato', C + 'Composite Chordophones/Strumstick', C + 'Zithers/Dan Tranh', C + 'Zithers/Psaltery',
        *(I + x for x in ('Anvil', 'Brake Drum', 'Claps', 'Clash Cymbals', 'Claves', 'Cowbells', 'Flexatone', 'Glockenspiel', 'Gong 1', 'Hand Bells', 'Hi-Hat', 'Ratchet', 'Shaker', 'Slapstick', 'Sleigh', 'Suspended Cymbal 1', 'Tambourine 1', 'Tubular Bells 1', 'Vibraslap', 'Woodblock', 'Cajon', 'Bell Tree', 'Slit Drum')),
        *(M + x for x in ('Bass Drum 1', 'Bass Drum 3', 'Bongos', 'Darbuka', 'Frame Drum', 'Legacy Snares/drum3', 'Legacy Toms', 'Snare Drum, Modern 1', 'Snare Drum, Rope', 'Timpani 1', 'Tom 1', 'Tom 2'))]
VSCO = ['Brass/F Horn/sus', 'Brass/F Horn/stac', 'Brass/Tenor Trombone', 'Brass/Trumpet/stac', 'Brass/Trumpet/sus', 'Brass/Trumpet/susvib', 'Brass/Trumpet/harmonM', 'Brass/Tuba', 'Strings/Cello Section', 'Strings/Solo Contrabass/Pizz', 'Strings/Solo Contrabass/SusVib', 'Strings/Solo Contrabass/Spic',
        'Strings/Solo Violin', 'Strings/Viola Section', 'Strings/Violin Section', 'Woodwinds/Flute/expvib', 'Woodwinds/Flute/susvib', 'Woodwinds/Flute/stac', 'VSCO 1 Percussion/varMetal/Gong']
GH, FP = 'https://github.com/freepats/', 'https://freepats.zenvoid.org/'
PATS = {'twang': GH + 'electric-guitar-FSBS-clean/releases/download/2026-08-07/EGuitarFSBS-clean-bridge-small-SFZ+FLAC-20260807.7z', 'nylon': FP + 'Guitar/SpanishClassicalGuitar/SpanishClassicalGuitar-SFZ+FLAC-20190618.7z', 'electric': GH + 'electric-guitar-FSBS-clean/releases/download/2026-08-07/EGuitarFSBS-clean-SFZ+FLAC-20260807.7z',
        'bass': GH + 'electric-bass-YR/releases/download/2019-09-30/PickedBassYR-SFZ+WAV-20190930.7z',
        'honky': GH + 'old-piano-FB/releases/download/2020-04-01/PianoFB-small-SFZ+FLAC-20200401.7z', 'jaw': FP + 'Ethnic/JawHarp/JawHarp-SFZ-20200606.tar.bz2', 'accordion': GH + 'button-accordion-HN/releases/download/2024-03-29/ButtonAccordionHN-SFZ+WAV-20240329.7z'}

def get(url, to):
    if os.path.exists(to): return
    os.makedirs(os.path.dirname(to), exist_ok=True)
    for go in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'score-fetch'}), timeout=60) as r, open(to + '.part', 'wb') as f:
                while (b := r.read(1 << 20)): f.write(b)
            os.replace(to + '.part', to); return
        except Exception as e: err = e
    print('FAILED', url, err)

def repo(name, lib, want, root):
    index = os.path.join(root, lib + '.json'); get(f'https://api.github.com/repos/sgossner/{name}/git/trees/master?recursive=1', index)
    jobs = [f['path'] for f in json.load(open(index))['tree'] if f['path'].lower().endswith('.wav') and f['path'].startswith(tuple(want))]; safe = os.path.realpath(os.path.join(root, lib))
    jobs = [(p, os.path.realpath(os.path.join(safe, p))) for p in jobs]; jobs = [(p, to) for p, to in jobs if to.startswith(safe + os.sep)]; print(name, len(jobs), 'files', flush=True)
    with ThreadPoolExecutor(10) as ex: list(ex.map(lambda j: get(f'https://raw.githubusercontent.com/sgossner/{name}/master/' + urllib.parse.quote(j[0]), j[1]), jobs))

def pats(item): # macOS tar opens .7z and refuses paths that climb out of the folder
    k, url, root = item; d = os.path.join(root, k); os.makedirs(d, exist_ok=True); z = os.path.join(d, 'pack.7z')
    if os.path.exists(os.path.join(d, 'done')): return
    get(url, z); subprocess.run(['/usr/bin/tar', '-xf', z, '-C', d], check=True); os.remove(z); open(os.path.join(d, 'done'), 'w').close(); print(k, 'unpacked', flush=True)

if __name__ == '__main__':
    root = os.path.realpath(sys.argv[1]); os.makedirs(root, exist_ok=True)
    with ThreadPoolExecutor(3) as ex: a = [ex.submit(pats, (k, u, root)) for k, u in PATS.items()]; repo('VCSL', 'vcsl', VCSL, root); repo('VSCO-2-CE', 'vsco', VSCO, root); [x.result() for x in a]
    print('all here', flush=True)
