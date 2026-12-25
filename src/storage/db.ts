import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  BackupPayload,
  FavoriteInspiration,
  RehearsalRecord,
  ScriptRecord,
  ShootingRecord,
  TeleprompterSettings,
} from '../types';
import { DEMO_CASES } from '../data/cases';

const DB_NAME = 'koubo-creator-studio-db';
const DB_VERSION = 1;
const SEED_FLAG_KEY = 'koubo_seeded_v1';

interface KouboDBSchema extends DBSchema {
  scripts: {
    key: string;
    value: ScriptRecord;
    indexes: { 'by-updated': number };
  };
  favorites: {
    key: string;
    value: FavoriteInspiration;
  };
  rehearsals: {
    key: string;
    value: RehearsalRecord;
    indexes: { 'by-created': number };
  };
  shootingRecords: {
    key: string;
    value: ShootingRecord;
    indexes: { 'by-created': number };
  };
  settings: {
    key: string;
    value: AppSettings;
  };
}

export const DEFAULT_TELEPROMPTER_SETTINGS: TeleprompterSettings = {
  speed: 65,
  fontSize: 44,
  fontWeight: 600,
  lineHeight: 1.65,
  letterSpacing: 1,
  paddingX: 32,
  paddingY: 120,
  maxWidthPercent: 86,
  textAlign: 'left',
  bgColor: '#050811',
  textColor: '#F8FAFC',
  mirrorMode: 'none',
  showReadingLine: true,
  showCurrentHighlight: true,
  showEdgeFade: true,
  showStats: true,
  showSectionNav: true,
  showCues: true,
  countdownSec: 3,
  orientationHint: 'auto',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'app-settings',
  theme: 'dark',
  defaultWordsPerMin: 220,
  teleprompter: DEFAULT_TELEPROMPTER_SETTINGS,
  shootingChecklist: {},
};

let dbPromise: Promise<IDBPDatabase<KouboDBSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<KouboDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<KouboDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('scripts')) {
          const scriptStore = db.createObjectStore('scripts', { keyPath: 'id' });
          scriptStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('favorites')) {
          db.createObjectStore('favorites', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('rehearsals')) {
          const rehStore = db.createObjectStore('rehearsals', { keyPath: 'id' });
          rehStore.createIndex('by-created', 'createdAt');
        }
        if (!db.objectStoreNames.contains('shootingRecords')) {
          const shootStore = db.createObjectStore('shootingRecords', { keyPath: 'id' });
          shootStore.createIndex('by-created', 'createdAt');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function ensureInitialized(): Promise<void> {
  const db = await getDB();
  const existingSettings = await db.get('settings', 'app-settings');
  if (!existingSettings) {
    await db.put('settings', DEFAULT_APP_SETTINGS);
  }

  const alreadySeeded =
    typeof localStorage !== 'undefined' && localStorage.getItem(SEED_FLAG_KEY) === 'true';
  const existingCount = await db.count('scripts');

  if (!alreadySeeded && existingCount === 0) {
    const tx = db.transaction('scripts', 'readwrite');
    for (const demo of DEMO_CASES) {
      await tx.store.put(demo);
    }
    await tx.done;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SEED_FLAG_KEY, 'true');
    }
  }
}

export async function listScripts(): Promise<ScriptRecord[]> {
  const db = await getDB();
  const all = await db.getAll('scripts');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getScriptById(id: string): Promise<ScriptRecord | undefined> {
  const db = await getDB();
  return db.get('scripts', id);
}

export async function saveScript(script: ScriptRecord): Promise<ScriptRecord> {
  const db = await getDB();
  const updated: ScriptRecord = { ...script, updatedAt: Date.now() };
  await db.put('scripts', updated);
  return updated;
}

export async function deleteScript(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('scripts', id);
}

export async function deleteScriptsBatch(ids: string[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('scripts', 'readwrite');
  for (const id of ids) {
    await tx.store.delete(id);
  }
  await tx.done;
}

export async function restoreDemoCases(): Promise<number> {
  const db = await getDB();
  const tx = db.transaction('scripts', 'readwrite');
  for (const demo of DEMO_CASES) {
    await tx.store.put({ ...demo, updatedAt: Date.now() });
  }
  await tx.done;
  return DEMO_CASES.length;
}

// Favorites
export async function listFavorites(): Promise<FavoriteInspiration[]> {
  const db = await getDB();
  return db.getAll('favorites');
}

export async function toggleFavoriteInspiration(
  kind: FavoriteInspiration['kind'],
  itemId: string
): Promise<boolean> {
  const db = await getDB();
  const key = `${kind}:${itemId}`;
  const existing = await db.get('favorites', key);
  if (existing) {
    await db.delete('favorites', key);
    return false;
  }
  await db.put('favorites', {
    id: key,
    kind,
    itemId,
    createdAt: Date.now(),
  });
  return true;
}

// Rehearsal records
export async function listRehearsals(): Promise<RehearsalRecord[]> {
  const db = await getDB();
  const all = await db.getAll('rehearsals');
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function addRehearsalRecord(record: RehearsalRecord): Promise<void> {
  const db = await getDB();
  await db.put('rehearsals', record);
}

export async function deleteRehearsalRecord(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('rehearsals', id);
}

// Shooting records
export async function listShootingRecords(): Promise<ShootingRecord[]> {
  const db = await getDB();
  const all = await db.getAll('shootingRecords');
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function addShootingRecord(record: ShootingRecord): Promise<void> {
  const db = await getDB();
  await db.put('shootingRecords', record);
}

export async function deleteShootingRecord(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('shootingRecords', id);
}

// Settings
export async function getAppSettings(): Promise<AppSettings> {
  const db = await getDB();
  const stored = await db.get('settings', 'app-settings');
  if (!stored) return DEFAULT_APP_SETTINGS;
  return {
    ...DEFAULT_APP_SETTINGS,
    ...stored,
    teleprompter: {
      ...DEFAULT_TELEPROMPTER_SETTINGS,
      ...(stored.teleprompter ?? {}),
    },
    shootingChecklist: stored.shootingChecklist ?? {},
  };
}

export async function saveAppSettings(settings: AppSettings): Promise<AppSettings> {
  const db = await getDB();
  const normalized: AppSettings = {
    ...DEFAULT_APP_SETTINGS,
    ...settings,
    id: 'app-settings',
    teleprompter: {
      ...DEFAULT_TELEPROMPTER_SETTINGS,
      ...settings.teleprompter,
    },
  };
  await db.put('settings', normalized);
  return normalized;
}

export async function resetAppSettings(): Promise<AppSettings> {
  return saveAppSettings(DEFAULT_APP_SETTINGS);
}

// Full backup export / import
export async function exportFullBackup(): Promise<BackupPayload> {
  const [scripts, favorites, rehearsals, shootingRecords, settings] = await Promise.all([
    listScripts(),
    listFavorites(),
    listRehearsals(),
    listShootingRecords(),
    getAppSettings(),
  ]);

  return {
    schemaVersion: 1,
    appName: 'koubo-creator-studio',
    exportedAt: new Date().toISOString(),
    scripts,
    favorites,
    rehearsals,
    shootingRecords,
    settings,
  };
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: '文件格式无效：不是合法的 JSON 对象。' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.appName !== 'koubo-creator-studio') {
    return { valid: false, error: '备份来源不匹配：缺少 koubo-creator-studio 应用标识。' };
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion < 1) {
    return { valid: false, error: '备份版本号缺失或不受支持。' };
  }
  if (!Array.isArray(obj.scripts)) {
    return { valid: false, error: '备份文件中缺少有效的脚本数组（scripts）。' };
  }
  for (const s of obj.scripts) {
    if (!s || typeof s !== 'object' || typeof (s as ScriptRecord).id !== 'string' || typeof (s as ScriptRecord).title !== 'string' || !Array.isArray((s as ScriptRecord).sections)) {
      return { valid: false, error: '脚本条目结构损坏，请检查 JSON 备份文件。' };
    }
  }
  return { valid: true, payload: obj as unknown as BackupPayload };
}

export async function importFullBackup(
  payload: BackupPayload,
  mode: 'merge' | 'replace'
): Promise<{ importedScripts: number; importedFavorites: number; importedRehearsals: number }> {
  const db = await getDB();
  const tx = db.transaction(
    ['scripts', 'favorites', 'rehearsals', 'shootingRecords', 'settings'],
    'readwrite'
  );

  if (mode === 'replace') {
    await tx.objectStore('scripts').clear();
    await tx.objectStore('favorites').clear();
    await tx.objectStore('rehearsals').clear();
    await tx.objectStore('shootingRecords').clear();
  }

  for (const script of payload.scripts) {
    await tx.objectStore('scripts').put(script);
  }
  for (const fav of payload.favorites ?? []) {
    await tx.objectStore('favorites').put(fav);
  }
  for (const reh of payload.rehearsals ?? []) {
    await tx.objectStore('rehearsals').put(reh);
  }
  for (const rec of payload.shootingRecords ?? []) {
    await tx.objectStore('shootingRecords').put(rec);
  }
  if (payload.settings && mode === 'replace') {
    await tx.objectStore('settings').put({
      ...DEFAULT_APP_SETTINGS,
      ...payload.settings,
      id: 'app-settings',
    });
  }

  await tx.done;
  return {
    importedScripts: payload.scripts.length,
    importedFavorites: (payload.favorites ?? []).length,
    importedRehearsals: (payload.rehearsals ?? []).length,
  };
}

export async function clearAllUserData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ['scripts', 'favorites', 'rehearsals', 'shootingRecords'],
    'readwrite'
  );
  await tx.objectStore('scripts').clear();
  await tx.objectStore('favorites').clear();
  await tx.objectStore('rehearsals').clear();
  await tx.objectStore('shootingRecords').clear();
  await tx.done;
}
