// The end of a Grand Prix: podium, highlight reel, awards, final table. About half a minute, and Skip always works.
import { riderOf } from '../shared/builds.js';
import { RIDERS } from '../shared/riders.js';
import { trackById } from '../shared/tracks.js';
import { podium, ready, PODIUM_MS } from './podium.js';
import { large } from '../shared/portraits.js';
import { Reel } from './reel.js';

const REEL_MAX = 22, CARD = 1000; // seconds the reel may take, however slow the machine
const COLS = [['Wins', (r) => r.wins], ['Hits', (r) => r.stats.boots], ['Perfect drifts', (r) => r.stats.perfect], ['Passes', (r) => r.stats.passes], ['Tricks', (r) => r.stats.tricks], ['Falls', (r) => r.stats.falls]];
const short = (n) => n.split(' ')[0];

// Whoever landed the most boots. Level on boots? The one further down the table gets it.
export const mostBoots = (rows) => { let b = null; for (const r of rows) if (r.stats.boots > 0 && r.stats.boots >= (b?.stats.boots || 0)) b = r; return b; };

export const bootSign = (rows, label, esc) => { const b = mostBoots(rows); return b ? `<p class="bootsign" data-in><svg viewBox="0 0 64 64" class="ico" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8 46 48M54 8 18 48" stroke="#1c0f22" stroke-width="13"/><path d="M10 8 46 48M54 8 18 48" stroke="#d9dee2" stroke-width="5"/><path d="M36 53 52 39M28 53 12 39M45 47l9 10M19 47l-9 10" stroke="#1c0f22" stroke-width="11"/><path d="M36 53 52 39M28 53 12 39M45 47l9 10M19 47l-9 10" stroke="#e5382e" stroke-width="4.5"/></g></svg><span><small>${label}</small>${esc(b.name)}, ${b.stats.boots}</span></p>` : ''; };

export class Recap {
  // deps: show(name, html), esc, pic, stage, sound, setTape(fn), hear(ghost, poses, events, racer), calm
  constructor(cup, deps) { this.cup = cup; Object.assign(this, deps); this.live = true; this.times = {}; }
  stop() { this.live = false; this.wake?.(); }
  // Skip the show, not the prizes: podium and reel go to the awards, awards go to the table.
  skip() { if (this.part === 'table') return false; this.jump = this.part === 'awards' ? 'table' : 'awards'; this.wake?.(); return true; }
  rest(ms) { return new Promise((r) => { const t = setTimeout(done, ms), me = this; function done() { clearTimeout(t); if (me.wake === done) me.wake = null; r(); } this.wake = done; if (!this.live) done(); }); }
  gone(part) { return !this.live || (this.jump === 'awards' && part !== 'awards') || this.jump === 'table'; }
  async run() {
    const t0 = performance.now(), mark = (k) => { this.times[k] = +((performance.now() - t0) / 1000).toFixed(1); };
    try { await this.podium(); } catch (e) { console.warn('no podium', e); } mark('podium'); if (!this.live) return; this.onPodium?.();
    try { if (!this.gone('reel')) await this.reel(); } catch (e) { console.warn('reel stopped', e); } mark('reel'); if (!this.live) return; this.setTape(() => {});
    if (this.jump === 'awards') this.jump = null; await this.awards(); mark('awards'); if (this.live) this.table();
  }
  async podium() {
    this.part = 'podium'; const { esc, cup } = this, rows = cup.rows, w = rows[0], people = rows.filter((r) => r.kind !== 'bot'), alone = people.length === 1 && people[0] === w; this.setTape(() => {}); await ready([...rows.slice(0, 3), ...cup.reel].map((r) => r.look)); if (!this.live) return;
    this.show('podium', `<div class="rec poster" style="--c:${riderOf(w.look).color}"><h2 class="banner">${alone ? 'You win the Grand Prix' : `${esc(short(w.name))} wins the Grand Prix`}</h2>${podium(rows)}<div class="names">${[1, 0, 2].map((k) => rows[k]).filter(Boolean).map((r) => `<p><b>${esc(short(r.name))}</b><span>${r.pts} points</span></p>`).join('')}</div>${this.skipper()}</div>`);
    await this.rest(PODIUM_MS);
  }
  skipper() { return '<button class="skip" data-go="skip">Skip</button>'; }
  async reel() {
    const list = this.cup.reel; if (!list.length) return; this.part = 'reel'; const { esc } = this, reel = this.player = new Reel(this.stage), t0 = performance.now(), used = () => (performance.now() - t0) / 1000;
    this.show('reel', `<div class="rec tape"><div class="cardbox"></div><p class="cap"></p><p class="boomtext" aria-hidden="true"></p>${this.skipper()}</div>`); const box = document.querySelector('.cardbox'), cap = document.querySelector('.cap'), boom = document.querySelector('.boomtext');
    for (let k = 0; k < list.length && !this.gone('reel'); k++) {
      const m = list[k]; if (k && used() + 5 > REEL_MAX) break; const from = performance.now(); this.setTape(() => {}); cap.className = 'cap'; boom.className = 'boomtext';
      box.innerHTML = `<div class="comic" style="--c:${riderOf(m.look).color}"><div class="who"><img class="pic" src="${large(m.look)}" alt="" draggable="false"></div><h2>${esc(m.say)}</h2><small>${esc(trackById(m.track).name)}</small></div>`; box.className = 'cardbox on'; await this.rest(140); if (this.gone('reel')) return;
      try { reel.open(m); } catch (e) { console.warn('clip skipped', e); continue; }
      await this.rest(Math.max(250, CARD + (k ? 0 : 200) - (performance.now() - from))); if (this.gone('reel')) return; box.className = 'cardbox off'; cap.textContent = m.say; cap.className = 'cap on'; cap.style.setProperty('--c', riderOf(m.look).color);
      let end; const over = new Promise((r) => { end = r; }); this.setTape((dt) => { const f = reel.frame(dt); this.hear(f.ghost, f.poses, f.events, m.hero); if (f.burst && m.burst) { boom.textContent = m.burst; boom.className = `boomtext on ${k % 2 ? 'right' : ''}`; } if (f.over) end(); });
      await Promise.race([over, this.rest(9000)]);
    }
  }
  async awards() {
    const list = this.cup.awards || []; this.part = 'awards'; if (!list.length) return; const { esc } = this; this.setTape(() => {});
    this.show('awards', `<div class="rec wall" data-n="${list.length}"><header><h2 class="banner">Awards</h2>${bootSign(this.cup.rows, 'Most hits', esc)}</header><ul>${list.map((a, i) => `<li style="--c:${riderOf(a.look).color};--i:${i}" class="${a.bot ? 'bot' : 'you'}"><div class="who">${this.pic(a.look)}</div><div><small>${esc(short(a.name))}</small><b>${esc(a.title)}</b><span>${esc(a.note)}</span></div></li>`).join('')}</ul>${this.skipper()}</div>`);
    await this.rest(3200 + list.length * 700);
  }
  table() {
    this.part = 'table'; const { esc, cup } = this, rows = cup.rows.slice(0, 9), best = COLS.map(([, f]) => Math.max(...rows.map(f)));
    this.show('final', `<div class="rec finaltable"><h2 class="banner">Final table</h2><table style="--n:${rows.length}"><thead><tr><th></th><th></th><th>Rider</th><th>Points</th>${COLS.map(([n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="${r.kind !== 'bot' ? 'you' : ''}" style="${this.tint(r.look)}"><td><b>${r.place}</b></td><td>${this.mug(r.look)}</td><td>${esc(r.name)}</td><td><b>${r.pts}</b></td>${COLS.map(([, f], i) => { const v = f(r); return `<td class="${v && v === best[i] ? 'top' : ''}">${v}</td>`; }).join('')}</tr>`).join('')}</tbody></table><div class="row"><button class="btn red big" data-main data-go="again">Race again</button><button class="btn gold big" data-go="setup">Change setup</button></div></div>`);
  }
}
