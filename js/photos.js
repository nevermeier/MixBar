// Eigene Fotos pro Rezept – lokal in IndexedDB gespeichert (bleiben auf dem Gerät).

const DB_NAME = 'mixbar';
const STORE = 'photos';
let dbPromise;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const result = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
    t.onerror = () => reject(t.error);
  }));
}

export async function loadAllPhotos() {
  const map = new Map();
  try {
    const d = await db();
    await new Promise((resolve, reject) => {
      const req = d.transaction(STORE).objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return resolve();
        map.set(c.key, URL.createObjectURL(c.value));
        c.continue();
      };
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn('Fotos konnten nicht geladen werden', e);
  }
  return map;
}

export const savePhoto = (id, blob) => tx('readwrite', (s) => s.put(blob, id));
export const deletePhoto = (id) => tx('readwrite', (s) => s.delete(id));

/** Verkleinert ein Bild auf max. 1600 px Kantenlänge und gibt ein JPEG zurück. */
export async function resizeImage(file, max = 1600) {
  let source;
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    source = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  const w = source.width;
  const h = source.height;
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  if (source.close) source.close();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
}
