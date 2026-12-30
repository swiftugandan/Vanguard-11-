import type { QuestionDTO, SourceMode } from '../types/vanguard.ts';

const DB_NAME = 'vanguard_11plus_offline_v1';
const STORE_SESSION = 'active_session';
const STORE_QUEUE = 'pending_attempts';

export interface InkStrokeSnapshot {
  points: Array<{ x: number; y: number }>;
  isEraser: boolean;
}

export interface QuestionLocalStateSnapshot {
  selectedOption: string | null;
  dualLeft: string | null;
  dualRight: string | null;
  eliminatedOptions: string[];
  flagged: boolean;
  placeholderUsed: boolean;
  cleanErasesCount: number;
  scannerFoulsCount: number;
  submitted: boolean;
  isCorrect: boolean | null;
  xpAwarded: number;
  shardEvent: 'MINTED' | 'PROGRESSED' | 'RETIRED' | null;
  codexNewlyUnlocked: boolean;
  diagnosticBucket?: string;
  firstTryWrongOption?: string | null;
  hintUsed?: boolean;
}

export interface CachedSession {
  key: 'current';
  sessionId: string;
  mode: SourceMode;
  questions: QuestionDTO[];
  currentIdx?: number;
  sectionElapsed?: number;
  clockCalibrated?: boolean;
  states?: Record<string, QuestionLocalStateSnapshot>;
  inkByQuestion?: Record<string, InkStrokeSnapshot[]>;
  questionElapsedMs?: Record<string, number>;
  savedAt: number;
}

export interface PendingAttempt {
  id?: number;
  payload: Record<string, unknown>;
  createdAt: number;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SESSION)) {
        db.createObjectStore(STORE_SESSION, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheActiveSession(session: Omit<CachedSession, 'key' | 'savedAt'>): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_SESSION, 'readwrite');
    tx.objectStore(STORE_SESSION).put({
      key: 'current',
      ...session,
      savedAt: Date.now(),
    });
  } catch {
    // Graceful no-op if IndexedDB is restricted in private mode
  }
}

export async function readCachedSession(): Promise<CachedSession | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_SESSION, 'readonly');
      const req = tx.objectStore(STORE_SESSION).get('current');
      req.onsuccess = () => resolve((req.result as CachedSession) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function clearCachedSession(): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_SESSION, 'readwrite');
    tx.objectStore(STORE_SESSION).delete('current');
  } catch {
    // ignore
  }
}

export async function enqueueOfflineAttempt(payload: Record<string, unknown>): Promise<void> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).add({ payload, createdAt: Date.now() });
  } catch {
    // ignore
  }
}

export async function flushOfflineAttempts(
  submitFn: (payload: Record<string, unknown>) => Promise<boolean>,
): Promise<number> {
  try {
    const db = await openOfflineDb();
    const items: PendingAttempt[] = await new Promise((resolve) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as PendingAttempt[]) ?? []);
      req.onerror = () => resolve([]);
    });

    let synced = 0;
    for (const item of items) {
      const ok = await submitFn(item.payload);
      if (ok && item.id !== undefined) {
        const delTx = db.transaction(STORE_QUEUE, 'readwrite');
        delTx.objectStore(STORE_QUEUE).delete(item.id);
        synced++;
      }
    }
    return synced;
  } catch {
    return 0;
  }
}
