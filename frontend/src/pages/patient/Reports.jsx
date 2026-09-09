import React, { useCallback, useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { Button } from '../../components/FormField.jsx'
import RefreshButton from '../../components/RefreshButton.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import * as labService from '../../api/labService.js'
import * as radiologyService from '../../api/radiologyService.js'
import { getErrorMessage } from '../../api/errors.js'
import { formatDate } from '../../utils/dates.js'

// Step 14B — real backend data only. Lab: GET /lab/orders auto-scopes a
// patient caller to status 'Report Ready' and each order already embeds
// its tests' results, so no separate report list/lookup is needed.
// Radiology: GET /radiology/requests auto-scopes to status 'Completed',
// but the request list itself doesn't embed the report — each request's
// report/findings comes from GET /radiology/requests/:id (which also
// strips an unverified report before it ever reaches a patient). File
// access always goes through a short-lived signed URL fetched on click,
// never stored/cached in state.
export default function PatientReports() {
  const { t } = useTranslation()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [labOrders, setLabOrders] = useState([])
  const [radiologyResults, setRadiologyResults] = useState([])
  const [openingFileId, setOpeningFileId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [labResult, radiologyResult] = await Promise.allSettled([
        labService.listMyLabOrders(),
        radiologyService.listMyRadiologyRequests(),
      ])
      if (labResult.status === 'fulfilled') setLabOrders(labResult.value.items || [])
      if (radiologyResult.status === 'fulfilled') {
        const details = await Promise.all(
          (radiologyResult.value.items || []).map(r => radiologyService.getRadiologyRequest(r._id)),
        )
        setRadiologyResults(details.filter(d => d.report))
      }
      const failed = [labResult, radiologyResult].find(r => r.status === 'rejected')
      if (failed) throw failed.reason
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function handleViewFile(fileId) {
    setOpeningFileId(fileId)
    try {
      const { url } = await radiologyService.getRadiologyFileUrl(fileId)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      alert(getErrorMessage(err) || t('portal.fileUnavailable'))
    } finally {
      setOpeningFileId(null)
    }
  }

  if (loading) return <Layout title={t('nav.reports')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('nav.reports')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  const labTests = labOrders.flatMap(o => (o.tests || []).filter(test => test.resultValue).map(test => ({ order: o, test })))

  return (
    <Layout title={t('nav.reports')}>
      <div className="flex justify-end mb-4"><RefreshButton onRefresh={load} /></div>
      {labTests.length === 0 && radiologyResults.length === 0 ? (
        <EmptyState title={t('portal.noReports')} description={t('portal.reportsDescription')} />
      ) : (
        <div className="flex flex-col gap-6">
          {labTests.length > 0 && (
            <section>
              <h3 className="font-display text-base font-semibold text-ink mb-3">Laboratory</h3>
              <div className="flex flex-col gap-4">
                {labTests.map(({ order, test }, i) => (
                  <div key={`${order._id}-${i}`} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-display font-semibold text-ink">{test.name}</p>
                      <Badge status={order.status} />
                    </div>
                    <p className="text-xs text-muted font-mono mb-3">{t('portal.sampleDate')}: {formatDate(order.sample?.collectedAt)}</p>
                    <div className="bg-base/60 rounded-lg p-4 text-sm">
                      <p><span className="font-medium">{t('portal.result')}:</span> {test.resultValue}{test.unit ? ` ${test.unit}` : ''}</p>
                      {test.referenceRange && <p className="text-muted mt-1">{t('portal.referenceRange')}: {test.referenceRange}</p>}
                      {test.remarks && <p className="text-muted mt-1">Remarks: {test.remarks}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {radiologyResults.length > 0 && (
            <section>
              <h3 className="font-display text-base font-semibold text-ink mb-3">{t('nav.radiology')}</h3>
              <div className="flex flex-col gap-4">
                {radiologyResults.map(({ request, report }) => (
                  <div key={request._id} className="bg-surface border border-borderc rounded-xl p-5 shadow-card">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-display font-semibold text-ink">{request.studyName}</p>
                      <Badge status={request.status} />
                    </div>
                    <p className="text-xs text-muted font-mono mb-3">{formatDate(report.reportedAt)}</p>
                    <div className="bg-base/60 rounded-lg p-4 text-sm">
                      {report.findings && <p><span className="font-medium">{t('portal.findings')}:</span> {report.findings}</p>}
                      {report.impression && <p className="text-muted mt-1">{t('portal.impression')}: {report.impression}</p>}
                    </div>
                    {report.fileIds?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {report.fileIds.map(fileId => (
                          <Button key={fileId} variant="secondary" disabled={openingFileId === fileId} onClick={() => handleViewFile(fileId)}>
                            {t('portal.viewFile')}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </Layout>
  )
}
