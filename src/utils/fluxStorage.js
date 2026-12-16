const DB_NAME = "fluxtab_db";
const DB_VERSION = 1;
const STORE_WIDGETS = "installedWidgets";
const STORE_WALLPAPERS = "wallpapers";

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_WIDGETS)) {
        db.createObjectStore(STORE_WIDGETS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_WALLPAPERS)) {
        db.createObjectStore(STORE_WALLPAPERS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
}

async function withStore(storeName, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const result = fn(store);
    tx.oncomplete = () => {
      db.close();
      resolve(result?.result !== undefined ? result.result : result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("IndexedDB transaction failed"));
    };
  });
}

export async function listInstalledWidgets() {
  try {
    const items = await withStore(STORE_WIDGETS, "readonly", (store) =>
      store.getAll(),
    );
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export async function saveInstalledWidget(bundle) {
  if (!bundle?.id) throw new Error("Widget bundle requires an id.");
  await withStore(STORE_WIDGETS, "readwrite", (store) => store.put(bundle));
  return bundle;
}

export async function removeInstalledWidget(id) {
  if (!id) return;
  await withStore(STORE_WIDGETS, "readwrite", (store) => store.delete(id));
}

export async function saveWallpaperBlob(id, dataUrl) {
  if (!id || !dataUrl) return;
  try {
    await withStore(STORE_WALLPAPERS, "readwrite", (store) =>
      store.put({ id, dataUrl, updatedAt: Date.now() }),
    );
  } catch {
    // Ignore IDB quota/availability errors cleanly
  }
}

export async function getWallpaperBlob(id) {
  if (!id) return "";
  try {
    const record = await withStore(STORE_WALLPAPERS, "readonly", (store) =>
      store.get(id),
    );
    return record?.dataUrl || "";
  } catch {
    return "";
  }
}

export async function deleteWallpaperBlob(id) {
  if (!id) return;
  try {
    await withStore(STORE_WALLPAPERS, "readwrite", (store) =>
      store.delete(id),
    );
  } catch {
    // Ignore errors
  }
}
