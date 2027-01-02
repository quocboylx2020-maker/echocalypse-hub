import type { AllHubData, CatalogData, DataFileName } from '../types/schemas';
import { DATA_FILES, validateSingleFileSchema } from './schemaValidator';

const STORAGE_PREFIX = 'echohub_v1_override_';
const SAFETY_BACKUP_KEY = 'echohub_v1_safety_backup';

export function resolvePublicDataUrl(fileName: string): string {
  const rawBase = import.meta.env.BASE_URL || './';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${normalizedBase}data/${fileName}.json`;
}

export async function fetchCatalogData(): Promise<CatalogData | null> {
  try {
    const url = resolvePublicDataUrl('catalog');
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return null;
    return (await res.json()) as CatalogData;
  } catch {
    return null;
  }
}

export async function fetchSingleRemoteFile<K extends DataFileName>(
  file: K
): Promise<AllHubData[K]> {
  const url = resolvePublicDataUrl(file);
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Không tải được ${url} (HTTP ${res.status})`);
  }
  return (await res.json()) as AllHubData[K];
}

export async function fetchRemoteBaseline(): Promise<AllHubData> {
  const entries = await Promise.all(
    DATA_FILES.map(async (file) => {
      const json = await fetchSingleRemoteFile(file);
      return [file, json] as const;
    })
  );

  return Object.fromEntries(entries) as unknown as AllHubData;
}

export function loadLocalOverrides(): Partial<AllHubData> {
  const overrides: Partial<Record<DataFileName, unknown>> = {};
  for (const file of DATA_FILES) {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${file}`);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const errs = validateSingleFileSchema(file, parsed);
      if (errs.length === 0) {
        overrides[file] = parsed;
      } else {
        // Auto-evict corrupted/outdated local override so the app never crashes
        localStorage.removeItem(`${STORAGE_PREFIX}${file}`);
      }
    } catch {
      try {
        localStorage.removeItem(`${STORAGE_PREFIX}${file}`);
      } catch {
        // Ignore storage restrictions
      }
    }
  }
  return overrides as Partial<AllHubData>;
}

export function saveLocalOverride<K extends DataFileName>(
  file: K,
  payload: AllHubData[K]
): boolean {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${file}`, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearAllLocalOverrides(): void {
  for (const file of DATA_FILES) {
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}${file}`);
    } catch {
      // Ignore storage restrictions
    }
  }
}

export function clearSingleLocalOverride(file: DataFileName): void {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${file}`);
  } catch {
    // Ignore storage restrictions
  }
}

export interface SafetySnapshot {
  saved_at: string;
  reason: string;
  data: AllHubData;
}

export function saveSafetyBackup(data: AllHubData, reason: string): boolean {
  try {
    const snap: SafetySnapshot = {
      saved_at: new Date().toISOString(),
      reason,
      data,
    };
    localStorage.setItem(SAFETY_BACKUP_KEY, JSON.stringify(snap));
    return true;
  } catch {
    return false;
  }
}

export function loadSafetyBackup(): SafetySnapshot | null {
  try {
    const raw = localStorage.getItem(SAFETY_BACKUP_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as SafetySnapshot;
    if (!snap || typeof snap.saved_at !== 'string' || !snap.data) return null;
    for (const key of DATA_FILES) {
      if (validateSingleFileSchema(key, snap.data[key]).length > 0) {
        return null;
      }
    }
    return snap;
  } catch {
    return null;
  }
}

export function triggerJsonDownload(filename: string, contentObj: unknown): void {
  const jsonText = JSON.stringify(contentObj, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
