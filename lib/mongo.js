// The same small interface as store.js (collection: size / has / get / all / find / put / delete / flush), kept in
// a MongoDB database. Each collection is read into memory once at start; put() and delete() change the copy in
// memory and flush() writes the changes to MongoDB in one batch.
//
// Used when MONGO_URL is set (docker-compose.yml sets it). Look at the data with MongoDB Compass or mongosh:
//   docker exec -it goldorackoptions-mongo mongosh goldorackoptions
//   db.signals.find({ sym: 'CAPR' })        db.trades.find().sort({ t: -1 })
import { MongoClient } from 'mongodb';

export async function openMongoStore(url, dbName) {
  const client = new MongoClient(url, { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  const database = client.db(dbName), open = new Map();
  return {
    kind: 'MongoDB', client,
    async collection(name) {
      if (open.has(name)) return open.get(name);
      const col = database.collection(name);
      const docs = new Map((await col.find().toArray()).map((d) => [d._id, d]));
      const pending = new Map(); // _id -> the latest change waiting to be written
      const c = {
        get size() { return docs.size; },
        has: (id) => docs.has(id),
        get: (id) => docs.get(id) ?? null,
        all: () => [...docs.values()],
        find(where = {}) { const test = typeof where === 'function' ? where : (d) => Object.entries(where).every(([k, v]) => d[k] === v); return c.all().filter(test); },
        put(doc) {
          if (!doc || typeof doc._id !== 'string' || !doc._id) throw new Error('a document needs a string _id');
          docs.set(doc._id, doc); pending.set(doc._id, { replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } });
          return doc;
        },
        delete(id) { if (!docs.delete(id)) return false; pending.set(id, { deleteOne: { filter: { _id: id } } }); return true; },
        async flush() {
          const ops = [...pending.values()];
          if (!ops.length) return 0;
          pending.clear();
          await col.bulkWrite(ops, { ordered: false });
          return ops.length;
        },
      };
      open.set(name, c);
      return c;
    },
  };
}
