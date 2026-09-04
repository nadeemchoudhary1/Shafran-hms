import React, { useRef, useState } from 'react'
import { useTranslation } from '../i18n/I18nContext.jsx'
import { formatFileSize } from '../api/radiologyService.js'
import { Button } from './FormField.jsx'

// Step 14D — real backend upload only (POST /radiology/requests/:id/files,
// multipart, backend-validated MIME/extension/magic-bytes/size — see
// backend/src/utils/fileValidation.js). Never uploads directly to
// Firebase; `onUpload` is a thin wrapper the parent supplies around
// radiologyService.uploadRadiologyFile. A signed URL is fetched fresh on
// each "View" click via `onView` — never cached/persisted here.
export default function FileUpload({ files, onUpload, onView, disabled, uploading }) {
  const { t } = useTranslation()
  const inputRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)

  async function handleFiles(fileList) {
    const file = fileList?.[0]
    if (!file) return
    await onUpload(file)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="flex flex-col gap-3">
      {!disabled && (
        <div
          onClick={() => !uploading && inputRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); if (!uploading) handleFiles(e.dataTransfer.files) }}
          className={
            "border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors " +
            (dragOver ? 'border-brand bg-brand-tint/40' : 'border-borderc hover:border-brand/50')
          }
        >
          <p className="text-sm font-medium text-ink">{uploading ? t('common.loading') : t('radiology.dropFilesHere')}</p>
          <p className="text-xs text-muted mt-1">{t('radiology.acceptedFormats')}</p>
          <input
            ref={inputRef} type="file" className="hidden" accept="application/pdf,image/jpeg,image/png"
            onChange={e => handleFiles(e.target.files)}
          />
        </div>
      )}

      {files.length === 0 ? (
        <p className="text-sm text-muted">{t('radiology.noFilesUploaded')}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {files.map(f => (
            <div key={f._id} className="flex items-center justify-between gap-3 border border-borderc rounded-lg p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink truncate">{f.name}</p>
                <p className="text-xs text-muted mt-0.5">{f.mimeType} · {formatFileSize(f.size)}</p>
              </div>
              <Button type="button" variant="ghost" className="shrink-0 text-xs" onClick={() => onView(f._id)}>{t('radiology.viewFile')}</Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
