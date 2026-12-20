// A small document database (NoSQL) with no dependencies and no server to run.
//
// A collection is a set of JSON documents, each with its own `_id`. On disk it is one text file with one document
// per line (data/db/<name>.jsonl). Writing a document appends a line; the newest line for an `_id` wins. Nothing is
// ever rewritten in place, so a crash in the middle of a write can lose at most the line being written.
// When the file holds more than twice as many lines as documents, it is rewritten once with one line per document.
//
//   const db = await openStore('data/db');
//   const signals = await db.collection('signals');
//   signals.put({ _id: 'MGC:1795123500:L', grade: 'A' });   // insert or replace
//   signals.get('MGC:1795123500:L');
//   signals.find({ grade: 'A', month: '2026-11' });         // by field values, or pass a function
//   await signals.flush();                                  // write what changed to disk
import fs from 'node:fs/promises';
import path from 'node:path';

export class Collection {
  constructor(file) {
    this.file = file;
    this.docs = new Map();
    this.pending = [];   // lines waiting for flush()
    this.lines = 0;      // lines in the file
    this.needNewline = false;
  }

  async load() {
    let txt = '';
    try { txt = await fs.readFile(this.file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    for (const line of txt.split('\n')) {
      if (!line.trim()) continue;
      this.lines++;
      let d;
      try { d = JSON.parse(line); } catch { continue; } // a half-written line left by a crash: skip it
      if (d == null || typeof d._id !== 'string') continue;
      if (d._deleted) this.docs.delete(d._id); else this.docs.set(d._id, d);
    }
    this.needNewline = txt.length > 0 && !txt.endsWith('\n'); // do not glue the next line onto a broken one
    return this;
  }

  get size() { return this.docs.size; }
  has(id) { return this.docs.has(id); }
  get(id) { return this.docs.get(id) ?? null; }
  all() { return [...this.docs.values()]; }

  // where: an object of field values that must all match, or a function (doc) => true / false
  find(where = {}) {
    const test = typeof where === 'function' ? where : (d) => Object.entries(where).every(([k, v]) => d[k] === v);
    return this.all().filter(test);
  }

  put(doc) {
    if (!doc || typeof doc._id !== 'string' || !doc._id) throw new Error('a document needs a string _id');
    this.docs.set(doc._id, doc);
    this.pending.push(JSON.stringify(doc));
    return doc;
  }

  delete(id) {
    if (!this.docs.delete(id)) return false;
    this.pending.push(JSON.stringify({ _id: id, _deleted: true }));
    return true;
  }

  // Writes the changes since the last flush. Returns how many lines were written.
  async flush() {
    const n = this.pending.length;
    if (!n) return 0;
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.appendFile(this.file, (this.needNewline ? '\n' : '') + this.pending.join('\n') + '\n');
    this.needNewline = false;
    this.pending = [];
    this.lines += n;
    if (this.lines > this.docs.size * 2 + 500) await this.compact();
    return n;
  }

  // Rewrites the file with one line per document. The new file is written next to the old one and then swapped in,
  // so there is always one complete copy on disk.
  async compact() {
    const tmp = this.file + '.tmp';
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(tmp, this.all().map((d) => JSON.stringify(d)).join('\n') + (this.docs.size ? '\n' : ''));
    await fs.rename(tmp, this.file);
    this.lines = this.docs.size;
    this.needNewline = false;
  }
}

export async function openStore(dir) {
  const open = new Map();
  return {
    dir,
    async collection(name) {
      if (!/^[\w-]+$/.test(name)) throw new Error('bad collection name: ' + name);
      if (!open.has(name)) open.set(name, await new Collection(path.join(dir, name + '.jsonl')).load());
      return open.get(name);
    },
  };
}

// Long-term safety: a dated copy of every collection, at most one per day, in <dir>/backups
// (signals-2026-11-21.jsonl). Kept: the newest `keep` copies of each collection, and the first copy of every
// month for good. Returns the names of the copies made.
export async function backupStore(dir, day, keep = 30) {
  const out = path.join(dir, 'backups');
  let files = [];
  try { files = await fs.readdir(dir); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  const made = [];
  for (const f of files) {
    if (!f.endsWith('.jsonl')) continue;
    const target = path.join(out, `${f.slice(0, -6)}-${day}.jsonl`);
    try { await fs.access(target); continue; } catch { /* no copy of today yet */ }
    await fs.mkdir(out, { recursive: true });
    await fs.copyFile(path.join(dir, f), target);
    made.push(path.basename(target));
  }
  // thin out the old copies
  const groups = {};
  let copies = [];
  try { copies = await fs.readdir(out); } catch { return made; }
  for (const f of copies) {
    const m = f.match(/^(.+)-(\d{4}-\d{2}-\d{2})\.jsonl$/);
    if (m) (groups[m[1]] ||= []).push({ f, day: m[2] });
  }
  for (const list of Object.values(groups)) {
    list.sort((a, b) => (a.day < b.day ? 1 : -1)); // newest first
    const firstOfMonth = new Set(), months = new Set();
    for (const x of [...list].reverse()) { const m = x.day.slice(0, 7); if (!months.has(m)) { months.add(m); firstOfMonth.add(x.f); } } // oldest first
    for (const x of list.slice(keep)) if (!firstOfMonth.has(x.f)) await fs.rm(path.join(out, x.f), { force: true });
  }
  return made;
}
