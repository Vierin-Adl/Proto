/** Sent PDFs are kept in IndexedDB so history entries can be downloaded again. */
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("rtb-protocol-generator", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("pdfs");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction("pdfs", mode);
      const request = action(transaction.objectStore("pdfs"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const savePdf = (id: string, pdf: Blob) => run("readwrite", (store) => store.put(pdf, id));
export const loadPdf = (id: string) => run<Blob | undefined>("readonly", (store) => store.get(id));
export const clearPdfs = () => run("readwrite", (store) => store.clear());
