export const VAULT_MAX_BYTES = 512 * 1024 * 1024; // 512 MB local IndexedDB vault
export const VAULT_DB_NAME = 'noesis_vault_v26';
export const VAULT_STORE_NAME = 'items';
export const VAULT_DB_VERSION = 1;

export type VaultItemKind = 'photo' | 'file' | 'memory';

export interface VaultItem {
  id: string;
  ownerId: string;
  kind: VaultItemKind;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl?: string; // for photos (preview + multimodal chat injection)
  textContent?: string; // for files & memories
  note?: string;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface VaultUsageStats {
  usedBytes: number;
  maxBytes: number;
  percent: number;
  photoCount: number;
  photoBytes: number;
  fileCount: number;
  fileBytes: number;
  memoryCount: number;
  memoryBytes: number;
}

export function formatVaultSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function computeVaultUsage(items: VaultItem[], maxBytes = VAULT_MAX_BYTES): VaultUsageStats {
  let photoCount = 0;
  let photoBytes = 0;
  let fileCount = 0;
  let fileBytes = 0;
  let memoryCount = 0;
  let memoryBytes = 0;

  for (const item of items) {
    const sz = Math.max(0, Number(item.sizeBytes) || 0);
    if (item.kind === 'photo') {
      photoCount++;
      photoBytes += sz;
    } else if (item.kind === 'file') {
      fileCount++;
      fileBytes += sz;
    } else {
      memoryCount++;
      memoryBytes += sz;
    }
  }

  const usedBytes = photoBytes + fileBytes + memoryBytes;
  const percent = maxBytes > 0 ? Math.min(100, (usedBytes / maxBytes) * 100) : 0;

  return {
    usedBytes,
    maxBytes,
    percent,
    photoCount,
    photoBytes,
    fileCount,
    fileBytes,
    memoryCount,
    memoryBytes,
  };
}

export function selectRelevantVaultItems(
  items: VaultItem[],
  prompt: string,
  maxPhotos = 2,
  maxFiles = 3
): { photos: VaultItem[]; files: VaultItem[] } {
  const words = (prompt || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const scoreItem = (item: VaultItem): number => {
    let score = item.pinned ? 10 : 0;
    const hay = `${item.name} ${item.note || ''} ${(item.textContent || '').slice(0, 600)}`.toLowerCase();
    for (const w of words) {
      if (hay.includes(w)) score += 3;
    }
    // Slight recency tie-breaker
    score += Math.min(2, (item.updatedAt || 0) / 1e13);
    return score;
  };

  const wantsVisual = /photo|image|pic|picture|look|see|screenshot|vault|shared|attached|camera/i.test(prompt || '');
  const wantsFiles = /file|doc|document|code|pdf|note|data|csv|json|vault|shared|read|analyze|project/i.test(prompt || '');

  const photos = items
    .filter((i) => i.kind === 'photo' && Boolean(i.dataUrl))
    .map((item) => ({ item, score: scoreItem(item) }))
    .filter(({ item, score }) => wantsVisual || item.pinned || score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxPhotos)
    .map((x) => x.item);

  const files = items
    .filter((i) => i.kind === 'file' && Boolean(i.textContent))
    .map((item) => ({ item, score: scoreItem(item) }))
    .filter(({ item, score }) => wantsFiles || item.pinned || score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxFiles)
    .map((x) => x.item);

  return { photos, files };
}

export function formatVaultFilesForPrompt(files: VaultItem[], maxCharsTotal = 6000): string {
  if (files.length === 0) return '';
  let budget = maxCharsTotal;
  const blocks: string[] = [];
  for (const f of files) {
    if (budget <= 120) break;
    const snippet = (f.textContent || '').slice(0, Math.min(2200, budget));
    blocks.push(`--- VAULT FILE: ${f.name} (${f.mimeType}) ---\n${snippet}`);
    budget -= snippet.length;
  }
  return blocks.join('\n\n');
}

// IndexedDB persistence (supports 512 MB+ safely in modern desktop & mobile browsers)
function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(VAULT_DB_NAME, VAULT_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VAULT_STORE_NAME)) {
        const store = db.createObjectStore(VAULT_STORE_NAME, { keyPath: 'id' });
        store.createIndex('ownerId', 'ownerId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open Vault database.'));
  });
}

export async function loadVaultItems(ownerId: string): Promise<VaultItem[]> {
  try {
    const db = await openVaultDb();
    return await new Promise<VaultItem[]>((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
      const store = tx.objectStore(VAULT_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = Array.isArray(req.result) ? (req.result as VaultItem[]) : [];
        const filtered = all
          .filter((item) => item.ownerId === ownerId)
          .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt);
        resolve(filtered);
      };
      req.onerror = () => reject(req.error || new Error('Could not read Vault.'));
    });
  } catch {
    return [];
  }
}

export async function saveVaultItem(item: VaultItem): Promise<void> {
  const existing = await loadVaultItems(item.ownerId);
  const withoutSame = existing.filter((i) => i.id !== item.id);
  const stats = computeVaultUsage([...withoutSame, item]);
  if (stats.usedBytes > VAULT_MAX_BYTES) {
    throw new Error('Vault 512 MB limit reached. Remove older items to make space.');
  }
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
    const store = tx.objectStore(VAULT_STORE_NAME);
    store.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not save item to Vault.'));
  });
}

export async function deleteVaultItem(id: string): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
    tx.objectStore(VAULT_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not delete item from Vault.'));
  });
}

export async function clearVaultForOwner(ownerId: string): Promise<void> {
  const items = await loadVaultItems(ownerId);
  if (items.length === 0) return;
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
    const store = tx.objectStore(VAULT_STORE_NAME);
    for (const item of items) {
      store.delete(item.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not clear Vault.'));
  });
}

export async function vaultItemFromBrowserFile(file: File, ownerId: string): Promise<VaultItem> {
  const id = `vault_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const mime = file.type || 'application/octet-stream';
  const now = Date.now();
  const isPhoto = mime.startsWith('image/');

  if (isPhoto) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error(`Could not read photo ${file.name}`));
      reader.readAsDataURL(file);
    });
    return {
      id,
      ownerId,
      kind: 'photo',
      name: file.name,
      mimeType: mime,
      sizeBytes: file.size || dataUrl.length,
      dataUrl,
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
  }

  let textContent = '';
  try {
    if (
      mime.startsWith('text/') ||
      /\.(md|txt|json|csv|js|ts|tsx|jsx|py|html|css|sql|xml|yaml|yml|sh|go|rs|java|c|cpp|h|swift|kt|php|rb|env|log)$/i.test(
        file.name
      )
    ) {
      textContent = (await file.text()).slice(0, 120000);
    }
  } catch {
    textContent = '';
  }

  return {
    id,
    ownerId,
    kind: 'file',
    name: file.name,
    mimeType: mime,
    sizeBytes: file.size || textContent.length,
    textContent: textContent || undefined,
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
}
