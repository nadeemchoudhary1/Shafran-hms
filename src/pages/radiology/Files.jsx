import React, { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import SearchInput from '../../components/SearchInput.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { getFileUrl, formatFileSize } from '../../services/fileStorage.js'
import { staffName } from '../../utils/visits.js'
import { formatDateTime } from '../../utils/dates.js'

// All uploaded radiology files across every request — see blueprint §3.
export default function RadiologyFiles() {
  const { state, removeFile } = useActions()
  const { t } = useTranslation()
  const [q, setQ] = useState('')

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  const files = state.files.filter(f => f.relatedType === 'radiologyOrder')
    .filter(f => !q.trim() || f.name.toLowerCase().includes(q.toLowerCase()) || patientName(f.patientId).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))

  return (
    <Layout title={t('nav.files')}>
      <div className="flex flex-col gap-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search by file name or patient…" />
        <DataTable
          emptyTitle={t('radiology.noFilesUploaded')}
          columns={[
            { key: 'name', label: t('radiology.fileName') },
            { key: 'type', label: t('radiology.fileType') },
            { key: 'size', label: t('radiology.fileSize'), render: r => formatFileSize(r.size) },
            { key: 'patient', label: t('radiology.relatedPatient'), render: r => patientName(r.patientId) },
            { key: 'relatedId', label: t('radiology.relatedRequest'), render: r => <span className="font-mono text-xs">{r.relatedId}</span> },
            { key: 'uploadedBy', label: t('radiology.uploadedBy'), render: r => staffName(state, r.uploadedBy) },
            { key: 'uploadedAt', label: t('radiology.uploadDate'), render: r => formatDateTime(r.uploadedAt) },
            {
              key: 'actions', label: t('common.actions'), render: r => (
                <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                  <a href={getFileUrl(r)} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-dark hover:underline">{t('radiology.viewFile')}</a>
                  <a href={getFileUrl(r)} download={r.name} className="text-xs font-medium text-brand-dark hover:underline">{t('radiology.downloadFile')}</a>
                  <Button variant="ghost" className="!text-danger !px-1 !py-0.5 text-xs" onClick={() => removeFile(r.id)}>{t('radiology.removeFile')}</Button>
                </div>
              ),
            },
          ]}
          rows={files}
        />
      </div>
    </Layout>
  )
}
