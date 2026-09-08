// File storage abstraction — see blueprint §3 "FILE UPLOAD". Every caller
// goes through `uploadFile`/`getFileUrl` here, never touches FileReader or a
// storage SDK directly. Swapping to Firebase Storage later means rewriting
// only this module: `uploadFile` becomes an `uploadBytes` call that returns
// a Storage path instead of a data URL, and `getFileUrl` becomes
// `getDownloadURL`. No calling code (Radiology pages, reducer, etc.) changes.
//
// DEMO LIMITATION: files are kept as base64 data URLs inside the shared
// in-memory/localStorage demo state, so they are capped well below a real
// storage service's limits and never leave the browser.

export const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']
export const ACCEPTED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']
export const MAX_FILE_SIZE = 2 * 1024 * 1024 // 2MB — demo-only ceiling, see note above

export function isAcceptedFile(file) {
  const ext = `.${file.name.split('.').pop().toLowerCase()}`
  return ACCEPTED_TYPES.includes(file.type) || ACCEPTED_EXTENSIONS.includes(ext)
}

export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// Reads a File into a data URL. In production this resolves to
// { path, downloadUrl } from Firebase Storage instead.
export function uploadFile(file) {
  return new Promise((resolve, reject) => {
    if (!isAcceptedFile(file)) {
      reject(new Error('unsupported-type'))
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      reject(new Error('too-large'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve({
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
      dataUrl: reader.result,
    })
    reader.onerror = () => reject(new Error('read-failed'))
    reader.readAsDataURL(file)
  })
}

// Returns whatever the caller should put in an <a href>/<img src> to view or
// download the file. Today that's the stored data URL; with Firebase
// Storage this would instead be an async getDownloadURL(ref) call.
export function getFileUrl(fileRecord) {
  return fileRecord.dataUrl
}
