// Turns every .md file in this folder into a PDF (the diagrams in img/ are SVG files). Needs Chrome or Edge; nothing else.
//   node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
if (!CHROME) throw new Error('Chrome or Edge is needed to draw the pages');
const TMP = path.join(DIR, '.build');
fs.mkdirSync(TMP, { recursive: true });
const chrome = (args) => execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--virtual-time-budget=4000', ...args], { stdio: 'ignore' });

// ---------------------------------------------------------------- 2. Markdown -> HTML -> PDF
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s)
  .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2">')
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:]|$)/g, '$1<i>$2</i>')
  .replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1">$1</a>');
function toHtml(md) {
  const L = md.replace(/\r\n/g, '\n').split('\n'), out = [];
  let i = 0;
  const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    if (l.startsWith('```')) { const b = []; i++; while (i < L.length && !L[i].startsWith('```')) b.push(L[i++]); i++; out.push(`<pre>${esc(b.join('\n'))}</pre>`); continue; }
    const h = l.match(/^(#{1,4})\s+(.*)$/);
    if (h) { out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^---+\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (l.startsWith('|') && /^\|[\s:|-]+\|\s*$/.test(L[i + 1] || '')) {
      const head = cells(l); i += 2; const rows = [];
      while (i < L.length && L[i].startsWith('|')) rows.push(cells(L[i++]));
      out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    if (l.startsWith('>')) { const b = []; while (i < L.length && L[i].startsWith('>')) b.push(inline(L[i++].replace(/^>\s?/, ''))); out.push(`<blockquote>${b.join('<br>')}</blockquote>`); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      // items indented by two spaces or more belong to the item above; a numbered list starts at its own first number
      const items = [];
      while (i < L.length && /^\s*([-*]|\d+\.)\s+/.test(L[i])) {
        const m = L[i].match(/^(\s*)([-*]|(\d+)\.)\s+(.*)$/);
        const it = { ordered: m[3] != null, num: Number(m[3] || 1), html: inline(m[4]), kids: [] };
        if (m[1].length >= 2 && items.length) items.at(-1).kids.push(it); else items.push(it);
        i++;
      }
      const list = (arr) => { const o = arr[0].ordered; return `<${o ? `ol start="${arr[0].num}"` : 'ul'}>${arr.map((x) => `<li>${x.html}${x.kids.length ? list(x.kids) : ''}</li>`).join('')}</${o ? 'ol' : 'ul'}>`; };
      out.push(list(items));
      continue;
    }
    const p = [];
    while (i < L.length && L[i].trim() && !/^(#{1,4}\s|```|>|\||---+\s*$|\s*([-*]|\d+\.)\s+)/.test(L[i])) p.push(inline(L[i++]));
    out.push(/^<img[^>]*>$/.test(p.join('')) ? `<figure>${p.join('')}</figure>` : `<p>${p.join('<br>')}</p>`);
  }
  return out.join('\n');
}
const CSS = `
@page { size: A4; margin: 16mm 15mm 17mm; }
* { box-sizing: border-box; }
body { font: 10.5pt/1.5 "Segoe UI", Inter, Arial, sans-serif; color: #14181f; margin: 0; }
h1 { font-size: 25pt; letter-spacing: -.5px; margin: 0 0 6pt; border-bottom: 3px solid #c79a2a; padding-bottom: 8pt; }
h2 { font-size: 15pt; margin: 20pt 0 6pt; padding-left: 8pt; border-left: 4px solid #c79a2a; break-after: avoid; }
h3 { font-size: 12pt; margin: 14pt 0 4pt; break-after: avoid; }
p { margin: 0 0 7pt; } ul, ol { margin: 0 0 8pt; padding-left: 18pt; } li { margin-bottom: 2pt; }
hr { border: 0; border-top: 1px solid #d9d6cc; margin: 14pt 0; }
figure img { width: 100%; }
blockquote { margin: 8pt 0; padding: 8pt 12pt; background: #f6f1e3; border-left: 4px solid #c79a2a; border-radius: 0 6px 6px 0; font-size: 11pt; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0 10pt; font-size: 9.5pt; break-inside: avoid; }
th, td { border: 1px solid #d9d6cc; padding: 4.5pt 7pt; text-align: left; vertical-align: top; }
th { background: #14181f; color: #fff; font-weight: 600; }
tbody tr:nth-child(even) td { background: #f7f6f2; }
pre { background: #0e1525; color: #e6eaf2; padding: 9pt 11pt; border-radius: 6px; font: 9pt/1.45 Consolas, "Cascadia Mono", monospace; white-space: pre-wrap; break-inside: avoid; margin: 6pt 0 10pt; }
code { font: 9.5pt Consolas, monospace; background: #efede6; padding: 0 3pt; border-radius: 3px; }
figure { margin: 8pt 0 10pt; break-inside: avoid; text-align: center; }
img { max-width: 100%; max-height: 225mm; border-radius: 6px; }
a { color: #1a5fb4; text-decoration: none; }
`;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.md'))) {
  const name = f.slice(0, -3), html = path.join(DIR, name + '.html'), pdf = path.join(DIR, name + '.pdf');
  fs.writeFileSync(html, `<!doctype html><html lang="en"><meta charset="utf-8"><title>${name.replace(/_/g, ' ')}</title><style>${CSS}</style><body>${toHtml(fs.readFileSync(path.join(DIR, f), 'utf8'))}</body></html>`);
  chrome(['--no-pdf-header-footer', `--print-to-pdf=${pdf}`, pathToFileURL(html).href]);
  if (!process.env.KEEP_HTML) fs.rmSync(html);
  console.log('PDF written:', path.basename(pdf), Math.round(fs.statSync(pdf).size / 1024) + ' KB');
}
fs.rmSync(TMP, { recursive: true, force: true });
