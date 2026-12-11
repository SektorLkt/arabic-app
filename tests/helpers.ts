import { IDBFactory } from 'fake-indexeddb';
import { closeDb } from '../src/lib/db';

/** Fresh empty IndexedDB for each test. */
export async function freshDb() {
  await closeDb();
  (globalThis as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
}
