import { emptyData, validateBackup } from './model.js'

const STORE = 'state'
const KEY = 'profile'

export function openStudyDB(factory = globalThis.indexedDB, name = 'studyflow') {
  return new Promise((resolve, reject) => {
    if (!factory) {
      reject(new Error('IndexedDB is unavailable.'))
      return
    }
    const request = factory.open(name, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Another tab blocked browser storage.'))
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
  })
}

export function readData(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(KEY)
    request.onsuccess = () => {
      try {
        resolve(request.result === undefined ? emptyData() : validateBackup(request.result))
      } catch (error) {
        reject(error)
      }
    }
    request.onerror = () => reject(request.error)
  })
}

export function writeData(db, update, { replace = false } = {}) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite')
    const store = transaction.objectStore(STORE)
    let result
    let failure
    transaction.oncomplete = () => resolve(result)
    transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('The write was interrupted.'))
    const apply = (previous) => {
      try {
        result = update(previous)
        if (result !== previous) store.put(result, KEY)
      } catch (error) {
        failure = error
        transaction.abort()
      }
    }
    if (replace) {
      apply(undefined)
    } else {
      const request = store.get(KEY)
      request.onsuccess = () => apply(request.result ?? emptyData())
    }
  })
}
