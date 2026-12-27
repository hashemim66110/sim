const DB_NAME = 'sim-secure-store';
const DB_VERSION = 1;
const STORE_NAME = 'keys';
const KEY_ID = 'credentials-key';
const PAYLOAD_STORAGE_KEY = 'sim-saved-account-v1';

export interface SavedAccountCredentials {
  username: string;
  password: string;
  profileName: string;
  provinceId?: string;
}

export interface SavedAccountMeta {
  username: string;
  profileName: string;
  provinceId?: string;
}

interface EncryptedPayload {
  iv: string;
  ciphertext: string;
  username: string;
  profileName: string;
  provinceId?: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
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

async function getStoredKey(): Promise<CryptoKey | null> {
  const db = await openKeyDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(KEY_ID);
    req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

async function getOrCreateKey(): Promise<CryptoKey> {
  const existing = await getStoredKey();
  if (existing) return existing;

  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false, // non-extractable
    ['encrypt', 'decrypt']
  );

  const db = await openKeyDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(key, KEY_ID);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });

  return key;
}

function readRawPayload(): EncryptedPayload | null {
  try {
    const raw = localStorage.getItem(PAYLOAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<EncryptedPayload>;
    if (!parsed.iv || !parsed.ciphertext || !parsed.username || !parsed.profileName) {
      return null;
    }
    return parsed as EncryptedPayload;
  } catch {
    return null;
  }
}

export function getSavedAccountMeta(): SavedAccountMeta | null {
  const payload = readRawPayload();
  if (!payload) return null;
  return {
    username: payload.username,
    profileName: payload.profileName,
    provinceId: payload.provinceId,
  };
}

export async function saveAccountCredentials(
  credentials: SavedAccountCredentials
): Promise<void> {
  if (!window.crypto?.subtle || !window.indexedDB) return;

  const key = await getOrCreateKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(credentials.password);

  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  const payload: EncryptedPayload = {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertextBuffer)),
    username: credentials.username.trim(),
    profileName: credentials.profileName.trim() || 'دانشجو',
    provinceId: credentials.provinceId,
  };

  localStorage.setItem(PAYLOAD_STORAGE_KEY, JSON.stringify(payload));
}

export async function loadSavedAccountCredentials(): Promise<SavedAccountCredentials | null> {
  if (!window.crypto?.subtle || !window.indexedDB) return null;

  const payload = readRawPayload();
  if (!payload) return null;

  try {
    const key = await getStoredKey();
    if (!key) return null;

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(payload.iv) },
      key,
      base64ToBytes(payload.ciphertext)
    );

    return {
      username: payload.username,
      password: new TextDecoder().decode(decrypted),
      profileName: payload.profileName,
      provinceId: payload.provinceId,
    };
  } catch {
    return null;
  }
}

export async function clearSavedAccount(): Promise<void> {
  localStorage.removeItem(PAYLOAD_STORAGE_KEY);
  if (!window.indexedDB) return;

  try {
    const db = await openKeyDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY_ID);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore IndexedDB deletion errors
  }
}
