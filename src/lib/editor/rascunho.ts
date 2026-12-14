/**
 * Rascunho do Editor guardado no próprio navegador (IndexedDB): o projeto e os arquivos de vídeo.
 * Recarregar a página não perde a edição. Fica só neste aparelho; nada sobe para o servidor.
 */
import type { Kit, Media, Project } from "./model";

export type Rascunho = {
  p: Project; kitId: string; contentId: string; preset: string; override: Kit; em: number;
  media: Omit<Media, "url">[];
};
const DB = "hub-editor", STORE = "rascunho", KEY = "atual";

function abrir(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((res, rej) => {
      const t = db.transaction(STORE, modo);
      const r = fn(t.objectStore(STORE));
      t.oncomplete = () => res(r.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  } finally { db.close(); }
}

export const salvarRascunho = (r: Rascunho) => tx("readwrite", (s) => s.put(r, KEY)).then(() => undefined);
export const lerRascunho = () => tx<Rascunho | undefined>("readonly", (s) => s.get(KEY));
export const apagarRascunho = () => tx("readwrite", (s) => s.delete(KEY)).then(() => undefined);
