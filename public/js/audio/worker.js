import { Engine } from './engine.js';
let engine = null, busy = false; const gap = new MessageChannel();
const turn = () => { let r = null; try { r = engine.step(); } catch (e) { console.error('sound worker', e); } if (r) postMessage(r, r.data.map((d) => d.buffer)); if (engine.jobs.length) gap.port2.postMessage(0); else busy = false; }; // back to the queue between jobs, so urgent ones can cut in
gap.port1.onmessage = turn;
onmessage = ({ data: q }) => { if (q.k === 'init') { engine = new Engine(q.sr); postMessage({ k: 'ready', data: [] }); return; } engine.push(q); if (!busy) { busy = true; gap.port2.postMessage(0); } };
