import { AuditLogEntry, MatchRecord, TournamentRecord, UserSettings } from '../types/domino';

const DB_NAME = 'dominos_pittu_local_v1';
const DB_VERSION = 1;
const STORE_NAME = 'workspace_state';

export interface LocalWorkspaceState {
  matches: MatchRecord[];
  tournaments: TournamentRecord[];
  auditLogs: AuditLogEntry[];
  settings: UserSettings;
  activeMatchId?: string;
  savedAtMs?: number;
}

export const DEFAULT_SETTINGS: UserSettings = {
  userId: 'local_user',
  language: 'en',
  theme: 'light',
  wallpaper: 'green_felt',
  wallpaperOpacity: 55,
  uiZoom: 100,
  mobileCompactScale: false,
  sound: {
    masterEnabled: true,
    volume: 70,
    tileClack: true,
    pointChime: true,
    mitFanfare: true,
    victoryFanfare: true,
  },
  vibration: true,
  defaultTargetPoint: 100,
  grandFinalTargetPoint: 100,
  holdThreshold: 7,
  clockwiseStarterRotation: false,
  adminUpiId: 'dominos.pittu@okaxis',
  spectatorApprovalRequired: false,
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readLocalStorageState(workspaceKey: string): LocalWorkspaceState | null {
  try {
    const raw = localStorage.getItem(`${DB_NAME}:${workspaceKey}`);
    return raw ? (JSON.parse(raw) as LocalWorkspaceState) : null;
  } catch {
    return null;
  }
}

export async function loadWorkspaceFromLocal(workspaceKey: string): Promise<LocalWorkspaceState | null> {
  const lsState = readLocalStorageState(workspaceKey);
  try {
    const db = await openDb();
    const idbState = await new Promise<LocalWorkspaceState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(workspaceKey);
      req.onsuccess = () => resolve((req.result as LocalWorkspaceState) || null);
      req.onerror = () => reject(req.error);
    });
    if (idbState && lsState) {
      return (lsState.savedAtMs || 0) >= (idbState.savedAtMs || 0) ? lsState : idbState;
    }
    return idbState || lsState;
  } catch {
    return lsState;
  }
}

export async function saveWorkspaceToLocal(
  workspaceKey: string,
  state: LocalWorkspaceState
): Promise<void> {
  const stampedState: LocalWorkspaceState = {
    ...state,
    savedAtMs: state.savedAtMs || Date.now(),
  };

  // Write synchronously to localStorage FIRST so instant page refresh / mobile close never loses Point Entry
  try {
    localStorage.setItem(`${DB_NAME}:${workspaceKey}`, JSON.stringify(stampedState));
  } catch {
    // Ignore storage quota errors silently
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(stampedState, workspaceKey);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // localStorage copy is already preserved above
  }
}

export const WORKSPACE_RESET_EPOCH = '2026-12-09-clean-reset-v1';

export function hasAppliedLocalResetEpoch(workspaceKey: string): boolean {
  try {
    return localStorage.getItem(`${DB_NAME}:reset_epoch:${workspaceKey}`) === WORKSPACE_RESET_EPOCH;
  } catch {
    return false;
  }
}

export function markLocalResetEpochApplied(workspaceKey: string): void {
  try {
    localStorage.setItem(`${DB_NAME}:reset_epoch:${workspaceKey}`, WORKSPACE_RESET_EPOCH);
  } catch {
    // Ignore storage errors
  }
}

export function isCloudWipePending(workspaceKey: string): boolean {
  try {
    return localStorage.getItem(`${DB_NAME}:cloud_wipe_pending:${workspaceKey}`) === WORKSPACE_RESET_EPOCH;
  } catch {
    return false;
  }
}

export function markCloudWipePending(workspaceKey: string): void {
  try {
    localStorage.setItem(`${DB_NAME}:cloud_wipe_pending:${workspaceKey}`, WORKSPACE_RESET_EPOCH);
  } catch {
    // Ignore storage errors
  }
}

export function clearCloudWipePending(workspaceKey: string): void {
  try {
    localStorage.removeItem(`${DB_NAME}:cloud_wipe_pending:${workspaceKey}`);
  } catch {
    // Ignore storage errors
  }
}

export async function clearWorkspaceFromLocal(workspaceKey: string): Promise<void> {
  try {
    localStorage.removeItem(`${DB_NAME}:${workspaceKey}`);
  } catch {
    // Ignore storage errors
  }

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(workspaceKey);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore IndexedDB errors
  }
}
