import React, { useRef, useState } from 'react'
import { useTranslation } from '../i18n/I18nContext.jsx'
import { useToast } from './Toast.jsx'
import { uploadFile, getFileUrl, formatFileSize, ACCEPTED_TYPES } from '../services/fileStorage.js'
import { staffName } from '../utils/visits.js'
import { useActions } from '../demo/store/actions.js'
import { formatDateTime } from '../utils/dates.js'
import { Button } from './FormField.jsx'

// Demo file upload UI — see blueprint §3. Goes through the fileStorage
// abstraction so the storage backend can be swapped for Firebase Storage
// later without touching this component.
export default function FileUpload({ files, onUploaded, onRemove, disabled }) {
  const { t } = useTranslation()
  const { push } = useToast()
  const { state } = useActions()
  const inputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleFiles(fileList) {
    const file = fileList?.[0]
    if (!file) return
    setBusy(true)
    try {
      const meta = await uploadFile(file)
      onUploaded(meta)
      push(`${file.name} uploaded.`, 'success')
    } catch (err) {
      if (err.message === 'too-large') push('File too large for this demo (max 2MB).', 'error')
      else if (err.message === 'unsupported-type') push('Unsupported file type. Use PDF, JPG or PNG.', 'error')
      else push('Could not read this file.', 'error')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {!disabled && (
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files) }}
          className={
            "border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors " +
            (dragOver ? 'border-brand bg-brand-tint/40' : 'border-borderc hover:border-brand/50')
          }
        >
          <p className="text-sm font-medium text-ink">{busy ? t('common.loading') : t('radiology.dropFilesHere')}</p>
          <p className="text-xs text-muted mt-1">{t('radiology.acceptedFormats')}</p>
          <input
            ref={inputRef} type="file" className="hidden" accept={ACCEPTED_TYPES.join(',')}
            onChange={e => handleFiles(e.target.files)}
          />
        </div>
      )}

      {files.length === 0 ? (
        <p className="text-sm text-muted">{t('radiology.noFilesUploaded')}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {files.map(f => (
            <div key={f.id} className="flex items-center justify-between gap-3 border border-borderc rounded-lg p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink truncate">{f.name}</p>
                <p className="text-xs text-muted mt-0.5">{f.type} · {formatFileSize(f.size)} · {t('radiology.uploadedBy')}: {staffName(state, f.uploadedBy)} · {formatDateTime(f.uploadedAt)}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a href={getFileUrl(f)} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-dark hover:underline px-2 py-1">{t('radiology.viewFile')}</a>
                <a href={getFileUrl(f)} download={f.name} className="text-xs font-medium text-brand-dark hover:underline px-2 py-1">{t('radiology.downloadFile')}</a>
                {!disabled && onRemove && (
                  <Button type="button" variant="ghost" className="!text-danger !px-2 !py-1 text-xs" onClick={() => onRemove(f.id)}>{t('radiology.removeFile')}</Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
