import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { Button } from '../../components/FormField.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 16 production-acceptance audit — this page previously read the
// mock demo store (state.files, a base64-data-URL "DEMO LIMITATION"
// stand-in per src/services/fileStorage.js) and its "Remove file" button
// did nothing against real data. The real backend (Step 7) has no
// generic "list every uploaded file across every request" endpoint —
// files are only ever fetched per radiology request via a short-lived
// signed URL (GET /radiology/files/:fileId, gated by ownership — see
// radiologyService.getRadiologyFileUrl), which src/pages/radiology/
// RequestDetail.jsx already uses correctly. Rather than fabricate a
// cross-request file list the backend doesn't support, this page now
// honestly points to the real per-request flow instead of rendering
// fake data.
export default function RadiologyFiles() {
  const navigate = useNavigate()
  const { t } = useTranslation()

  return (
    <Layout title={t('nav.files')}>
      <div className="bg-surface border border-borderc rounded-xl p-8 text-center flex flex-col items-center gap-3">
        <p className="text-sm text-muted max-w-md">
          There is no combined file browser across every request. Open a radiology request to view, download, or upload its files.
        </p>
        <Button onClick={() => navigate('/radiology/requests')}>{t('nav.requests')}</Button>
      </div>
    </Layout>
  )
}
