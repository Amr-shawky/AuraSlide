'use strict';

const AuraDrafts = (() => {
  let database;

  function openDatabase() {
    database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('auraslide-drafts', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('projects');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Draft storage is busy.'));
    }).catch(error => { database = undefined; throw error; });
    return database;
  }

  async function operate(mode, action) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('projects', mode);
      const request = action(transaction.objectStore('projects'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request.error);
    });
  }

  return {
    read: key => operate('readonly', store => store.get(key)),
    write: (key, value) => operate('readwrite', store => store.put(value, key)),
  };
})();
