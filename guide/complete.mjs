// The complete options guide for a futures and forex trader (Vanquish Trader 50K, with the app and without it) as a PDF.
// Steps, drawings and example trades come from public/steps.js, the numbers from public/evidence.json, the firm's rules from
// lib/firms.js, so the PDF, the Guide page of the app, the videos and the test always say the same. The text is in complete_pages.mjs.
//   node guide/complete.mjs               writes guide/COMPLETE_Options_Guide_Vanquish_50K.pdf
//   KEEP_HTML=1 node guide/complete.mjs   also keeps the page it was printed from
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../public/steps.js';
import { pages } from './complete_pages.mjs';
import { VANQUISH } from '../lib/firms.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const ev = J('../public/evidence.json'), ex = J('../public/examples.json');
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), bern = (m) => hm(m + 360);
const G = globalThis.GUIDE(ex, ev, bern), GD = globalThis.GDRAW;
const R = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + 'R', usd = (v) => (v < 0 ? '−' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
const mark = (ok) => `<svg class="mk" viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="var(${ok ? '--good' : '--badbg'})"/>${ok ? '<path d="M5.6 10.4l3 3 5.8-6.6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' : '<path d="M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4" stroke="var(--badtext)" stroke-width="2" stroke-linecap="round"/>'}</svg>`;

// horizontal bars round a zero line: rows [name, value, right-hand note, highlight]
function bars(rows, { fmt = R, head = '', w = 660, rh = 25, name = 178, note = 62 } = {}) {
  const lo = Math.min(0, ...rows.map((r) => r[1])), hi = Math.max(0, ...rows.map((r) => r[1])), L = name + (lo < 0 ? 52 : 6), Rr = w - note - 56, X = (v) => L + ((v - lo) / (hi - lo)) * (Rr - L), top = head ? 20 : 4;
  return `<svg viewBox="0 0 ${w} ${top + rows.length * rh + 4}" class="fig">${head ? `<text x="${w}" y="12" font-size="11" text-anchor="end" fill="var(--muted)">${head}</text>` : ''}${rows.map(([n, v, t, on], i) => { const y = top + i * rh, c = v >= 0 ? '--bull' : '--bear', x0 = X(Math.min(0, v)), bw = Math.max(2, Math.abs(X(v) - X(0))); return `${on ? `<rect x="0" y="${y}" width="${w}" height="${rh - 2}" rx="6" fill="var(--goldsoft)"/>` : ''}<text x="8" y="${y + 16}" font-size="13" font-weight="${on ? 700 : 500}" fill="var(--ink)">${n}</text><rect x="${x0}" y="${y + 5}" width="${bw}" height="13" rx="3" fill="var(${c})"/><text x="${v >= 0 ? x0 + bw + 6 : x0 - 6}" y="${y + 16}" font-size="12.5" font-weight="700" text-anchor="${v >= 0 ? 'start' : 'end'}" fill="var(--ink)">${fmt(v)}</text><text x="${w - 8}" y="${y + 16}" font-size="12.5" text-anchor="end" fill="var(--ink-2)">${t}</text>`; }).join('')}<line x1="${X(0)}" x2="${X(0)}" y1="${top}" y2="${top + rows.length * rh}" stroke="var(--axis)"/></svg>`;
}
// two bars a row: rows [name, a, b]
function pairs(rows, la, lb, { fmt = R, w = 660, rh = 44 } = {}) {
  const all = rows.flatMap((r) => [r[1], r[2]]), lo = Math.min(0, ...all), hi = Math.max(0, ...all), L = 150 + (lo < 0 ? 56 : 0), Rr = w - 60, X = (v) => L + ((v - lo) / (hi - lo)) * (Rr - L);
  const bar = (v, y, c) => { const x0 = X(Math.min(0, v)), bw = Math.max(2, Math.abs(X(v) - X(0))); return `<rect x="${x0}" y="${y}" width="${bw}" height="13" rx="3" fill="var(${c})"/><text x="${v >= 0 ? x0 + bw + 6 : x0 - 6}" y="${y + 11}" font-size="12.5" font-weight="600" text-anchor="${v >= 0 ? 'start' : 'end'}" fill="var(--ink)">${fmt(v)}</text>`; };
  return `<svg viewBox="0 0 ${w} ${30 + rows.length * rh}" class="fig"><rect x="8" y="3" width="12" height="12" rx="3" fill="var(--s2)"/><text x="26" y="13" font-size="12.5" fill="var(--ink)">${la}</text><rect x="${46 + la.length * 7}" y="3" width="12" height="12" rx="3" fill="var(--s1)"/><text x="${64 + la.length * 7}" y="13" font-size="12.5" fill="var(--ink)">${lb}</text>${rows.map(([n, x, y], i) => { const yy = 30 + i * rh; return `<text x="8" y="${yy + 21}" font-size="13" font-weight="600" fill="var(--ink)">${n}</text>` + bar(x, yy + 2, '--s2') + bar(y, yy + 17, '--s1'); }).join('')}<line x1="${X(0)}" x2="${X(0)}" y1="28" y2="${26 + rows.length * rh}" stroke="var(--axis)"/></svg>`;
}
// the day in Bern time
function day() {
  const a = 14 * 60 + 40, z = 22 * 60 + 10, w = 660, X = (m) => 10 + ((m - a) / (z - a)) * (w - 20), seg = (f, t, c, n, tc = '--ink') => `<rect x="${X(f)}" y="22" width="${X(t) - X(f) - 2}" height="38" rx="7" fill="var(${c})"/><text x="${(X(f) + X(t)) / 2}" y="46" font-size="13" font-weight="700" text-anchor="middle" fill="${tc[0] === '#' ? tc : `var(${tc})`}">${n}</text>`, t = (m, an = 'middle') => `<line x1="${X(m)}" x2="${X(m)}" y1="60" y2="66" stroke="var(--axis)"/><text x="${X(m)}" y="78" font-size="12" text-anchor="${an}" fill="var(--ink-2)">${hm(m)}</text>`;
  return `<svg viewBox="0 0 ${w} 86" class="fig">${seg(900, 930, '--surface-2', 'Check')}${seg(930, 960, '--badbg', 'Wait')}${seg(960, 1020, '--good', 'Best looks', '#fff')}${seg(1020, 1260, '--goldsoft', 'Later looks, every half hour')}${seg(1260, 1310, '--surface-2', 'Manage')}${[900, 930, 960, 1020, 1260].map((m) => t(m)).join('')}${t(1310)}</svg>`;
}
const li = (a, ok) => `<ul class="ticks">${a.map((x) => `<li>${mark(ok)}<span>${x}</span></li>`).join('')}</ul>`, tab = (h, rows, cls = '') => `<table class="${cls}"><thead><tr>${h.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const step = (s, i) => `<div class="step"><div><div class="sh"><span class="no">${i + 1}</span><span class="when">${s.w}</span></div><h3>${s.t}</h3><p>${s.p}</p><ul>${s.l.map((x) => `<li>${x}</li>`).join('')}</ul></div><figure>${s.g}${s.cap ? `<figcaption>${s.cap}</figcaption>` : ''}</figure></div>`;

const HEAD = 'Options for futures and forex traders · Vanquish Trader $50,000', toc = [], page = (title, lead, body) => { toc.push({ title, page: ++n }); return `<section><header><span>${HEAD}</span><span>${n}</span></header><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${body}</section>`; };
const part = (no, title, text, list) => { toc.push({ part: `Part ${no}`, title, page: ++n }); return `<section class="part"><span class="tag">Part ${no}</span><h1>${title}</h1><p>${text}</p><ol>${list.map((x) => `<li>${x}</li>`).join('')}</ol></section>`; };
let n = 2; // the cover and the contents come first
const X = { ev, ex, G, GD, R, usd, mark, bars, pairs, day, li, tab, step, page, part, bern, hm, HEAD, firm: VANQUISH };
const { cover, contents, body } = pages(X), css = `
@page { size: A4; margin: 0; } * { box-sizing: border-box; } :root { --page:#fff; --surface:#fcfcfb; --surface-2:#f3f2ee; --ink:#0b0b0b; --ink-2:#4a4946; --muted:#6b6964; --axis:#c3c2b7; --border:rgba(11,11,11,.13); --bull:#2a78d6; --bear:#e34948; --s1:#2a78d6; --s2:#eb6834; --s4:#c98500; --accent:#8a6508; --good:#006300; --goodbg:#e3f3e3; --badtext:#b42323; --badbg:#fbe9e9; --gold:#b8860b; --goldsoft:#faf1da; }
body { margin: 0; font: 13.6px/1.5 "Segoe UI", system-ui, sans-serif; color: var(--ink); -webkit-print-color-adjust: exact; print-color-adjust: exact; } text { font-family: "Segoe UI", system-ui, sans-serif; }
section { width: 210mm; height: 297mm; padding: 13mm 17mm 12mm; page-break-after: always; overflow: hidden; display: flex; flex-direction: column; } section:last-child { page-break-after: auto; }
header { display: flex; justify-content: space-between; font-size: 11px; color: var(--muted); border-bottom: 1px solid var(--border); padding-bottom: 6px; margin-bottom: 16px; }
h1 { font-size: 47px; line-height: 1.05; letter-spacing: -1px; margin: 12px 0 10px; } h2 { font-size: 25px; letter-spacing: -.4px; line-height: 1.2; margin: 0 0 7px; } h3 { font-size: 16px; margin: 0 0 5px; } p { margin: 0 0 9px; } .lead { font-size: 15px; color: var(--ink-2); margin-bottom: 13px; }
.fig { width: 100%; display: block; } .card { border: 1px solid var(--border); border-radius: 13px; padding: 13px 16px; background: var(--surface); margin-bottom: 12px; } .card > :last-child { margin-bottom: 0; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
.big b { display: block; font-size: 30px; line-height: 1.15; letter-spacing: -.5px; } .big span { color: var(--ink-2); font-size: 12.6px; } .good { color: var(--good); } .bad { color: var(--badtext); }
.key { background: var(--goldsoft); border-color: transparent; border-left: 5px solid var(--gold); border-radius: 8px; } .small { font-size: 12.2px; color: var(--ink-2); }
ul { margin: 0; padding-left: 17px; } li { margin: 3px 0; } .ticks { list-style: none; padding: 0; } .ticks li { display: flex; gap: 9px; margin: 6px 0; } .mk { width: 17px; height: 17px; flex: none; margin-top: 2px; }
.step { display: grid; grid-template-columns: 1fr 1.62fr; gap: 22px; align-items: center; flex: 1; border-top: 1px solid var(--border); padding: 10px 0; } .step:first-of-type { border-top: 0; } .step h3 { font-size: 22px; } .step p, .step li { font-size: 14.6px; } .step li { margin: 6px 0; } figure { margin: 0; } figure svg { width: 100%; display: block; background: var(--surface-2); border-radius: 13px; } figcaption { font-size: 11.5px; color: var(--muted); margin-top: 5px; }
.sh { display: flex; align-items: center; gap: 10px; margin-bottom: 7px; } .no { width: 29px; height: 29px; border-radius: 50%; background: var(--ink); color: #fff; font-weight: 700; font-size: 15px; display: grid; place-items: center; } .when { font-size: 12.4px; color: var(--ink-2); font-weight: 600; }
table { width: 100%; border-collapse: collapse; margin-bottom: 12px; } th { text-align: left; font-size: 11.6px; color: var(--muted); font-weight: 600; border-bottom: 1.5px solid var(--axis); padding: 4px 8px 5px 0; } td { border-bottom: 1px solid var(--border); padding: 5.5px 8px 5.5px 0; vertical-align: top; } .log td { height: 22.5px; padding: 2px 6px 2px 0; } code { font: 12.4px Consolas, monospace; background: var(--surface-2); padding: 1px 5px; border-radius: 4px; }
.cover { background: #0c1220; color: #fff; padding: 20mm 17mm 14mm; } .cover .tag { color: #e0b44c; font-weight: 700; font-size: 13px; letter-spacing: .3px; } .cover p { color: #c9cfdb; font-size: 17px; max-width: 58ch; } .cover figure svg { background: #fff; } .cover figcaption { color: #97a1b5; } .cover .three { margin-top: 18px; } .cover .c { background: #161f33; border-radius: 13px; padding: 13px 16px; } .cover .c b { display: block; font-size: 16px; margin-bottom: 3px; } .cover .c span { color: #b4bccb; font-size: 13px; } .cover .f { margin-top: auto; font-size: 12px; color: #97a1b5; max-width: none; }
.grow { flex: 1; } .foot { margin-top: auto; }

.part { background: #0c1220; color: #fff; justify-content: center; } .part .tag { color: #e0b44c; font-weight: 700; font-size: 14px; } .part h1 { font-size: 40px; margin: 8px 0 12px; } .part p { color: #c9cfdb; font-size: 16.5px; max-width: 56ch; } .part ol { color: #c9cfdb; font-size: 15px; margin-top: 14px; padding-left: 20px; } .part li { margin: 6px 0; }
.toc { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 26px; } .toc h3 { font-size: 13.5px; color: #7a5a05; margin: 4px 0 2px; } .toc div p { display: flex; justify-content: space-between; margin: 0; padding: 2.5px 0; border-bottom: 1px dotted var(--axis); font-size: 12.6px; }
.shot { width: 100%; display: block; border: 1px solid var(--border); border-radius: 12px; } .num { display: grid; gap: 7px; counter-reset: n; padding: 0; margin: 0 0 12px; list-style: none; } .num li { display: grid; grid-template-columns: 27px 1fr; gap: 10px; margin: 0; align-items: start; } .num li::before { counter-increment: n; content: counter(n); width: 25px; height: 25px; border-radius: 50%; background: var(--ink); color: #fff; font-weight: 700; font-size: 13px; display: grid; place-items: center; }
.defs { columns: 2; column-gap: 24px; font-size: 12.6px; } .defs p { break-inside: avoid; margin: 0 0 7px; } td.ok { color: var(--good); font-weight: 700; } section h3 { margin-top: 3px; } .tight td { padding: 4px 8px 4px 0; }
`;
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Options for futures and forex traders: the complete guide</title><style>${css}</style><body>${cover}${contents(toc)}${body}</body></html>`;

const out = path.join(DIR, 'COMPLETE_Options_Guide_Vanquish_50K'), bad = html.replace(/<style>[\s\S]*?<\/style>/, '').match(/undefined|NaN|\[object/g);
if (bad) throw new Error('empty values in the page: ' + bad.join(', '));
// a page that is too full would lose its last lines: measure every page before printing
const probe = out + '.check.html', url = (f) => pathToFileURL(f).href;
fs.writeFileSync(probe, html.replace('</body>', '<script>addEventListener("load",()=>{document.title="FULL:"+[...document.querySelectorAll("section")].map((s,i)=>[i+1,s.scrollHeight-s.clientHeight]).filter((x)=>x[1]>1).map((x)=>x.join("+")).join(" ")+":END"})</script></body>'));
const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--virtual-time-budget=3000', '--dump-dom', url(probe)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }), full = dom.match(/FULL:(.*?):END/)?.[1];
fs.rmSync(probe); console.log(full ? 'TOO FULL (page+pixels): ' + full : 'every page fits');
fs.writeFileSync(out + '.html', html);
execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--no-pdf-header-footer', '--virtual-time-budget=3000', `--print-to-pdf=${out}.pdf`, url(out + '.html')], { stdio: 'ignore' });
if (!process.env.KEEP_HTML) fs.rmSync(out + '.html');
console.log('PDF written:', path.basename(out) + '.pdf', Math.round(fs.statSync(out + '.pdf').size / 1024) + ' KB,', n, 'pages');
