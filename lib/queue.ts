// Durable FIFO queue for gate scans, stored in IndexedDB.
// Scans are always written here first, then flushed to Supabase in order.
export type QueuedScan = {
  client_id: string;
  seq?: number;
  code: string;
  direction?: "IN" | "OUT"; // only set when the gate chose it; otherwise the database decides
  kind: "employee" | "visitor" | "contractor";
  name: string | null;
  role_or_institution: string | null;
  device: string;
  scanned_at: string;
  deactivate: boolean;
  state: "pending" | "failed";
  error?: string;
};

const DB = "msg-attendance";
const STORE = "scan_queue";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "seq", autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(r.result); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

export const queue = {
  add: (scan: QueuedScan) => tx("readwrite", (s) => s.add(scan)),
  all: () => tx<QueuedScan[]>("readonly", (s) => s.getAll()),
  remove: (seq: number) => tx("readwrite", (s) => s.delete(seq)),
  put: (scan: QueuedScan) => tx("readwrite", (s) => s.put(scan)),
};
