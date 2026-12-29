import type { Shelf } from './phoneServer';

/** In plain words: the shelf in the phone's own storage (IndexedDB) where the database file is kept. */
export class PhoneShelf implements Shelf {
  private static readonly NAME = 'waypoint';
  private static readonly STORE = 'files';
  private static readonly KEY = 'database';

  async load(): Promise<Uint8Array | null> {
    return (await this.use<Uint8Array | undefined>('readonly', (s) => s.get(PhoneShelf.KEY))) ?? null;
  }

  async save(bytes: Uint8Array): Promise<void> {
    await this.use('readwrite', (s) => s.put(bytes, PhoneShelf.KEY));
  }

  /** Resolves only when the whole transaction is safely written. */
  private async use<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction(PhoneShelf.STORE, mode);
        const request = work(tx.objectStore(PhoneShelf.STORE));
        tx.oncomplete = () => resolve(request.result as T);
        tx.onabort = tx.onerror = () => reject(new Error("The iPhone couldn't save this. Its storage may be full."));
      });
    } finally {
      db.close();
    }
  }

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(PhoneShelf.NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(PhoneShelf.STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error("The iPhone's storage can't be opened. Is this a private window?"));
    });
  }
}
