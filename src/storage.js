const RECIPES_KEY = 'kodafuji_recipes_v1';
const SETTINGS_KEY = 'kodafuji_settings_v1';
const DB_NAME = 'KodaFujiRollDB';
const DB_VERSION = 1;
const STORE_NAME = 'photos';

// ---- LocalStorage: Custom Film Recipes ----
export function loadRecipes() {
  try {
    const raw = localStorage.getItem(RECIPES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveRecipe(recipe) {
  const list = loadRecipes();
  const item = {
    id: 'recipe-' + Date.now(),
    createdAt: Date.now(),
    ...recipe
  };
  list.unshift(item);
  localStorage.setItem(RECIPES_KEY, JSON.stringify(list.slice(0, 30)));
  return item;
}

export function deleteRecipe(id) {
  const list = loadRecipes().filter((r) => r.id !== id);
  localStorage.setItem(RECIPES_KEY, JSON.stringify(list));
  return list;
}

// ---- LocalStorage: App Settings ----
export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveSettings(partial) {
  const current = loadSettings();
  const next = { ...current, ...partial };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

// ---- IndexedDB: Captured Film Roll Gallery ----
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function savePhotoToRoll(photoRecord) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(photoRecord);
      tx.oncomplete = () => resolve(photoRecord);
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB save fallback:', err);
    return photoRecord;
  }
}

export async function loadRollPhotos() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = req.result || [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deletePhotoFromRoll(id) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
