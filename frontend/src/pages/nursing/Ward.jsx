import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { Button } from '../../components/FormField.jsx'
import * as ipdService from '../../api/ipdService.js'
import * as patientService from '../../api/patientService.js'
import { getErrorMessage } from '../../api/errors.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Step 14F — real backend data only. Bed status (Available/Occupied/
// Reserved/Maintenance/Blocked) is always the backend's own `bed.status`
// — never recomputed here. `bed.currentAdmissionId` is the backend's own
// denormalized pointer to the occupying admission, kept in sync by the
// same atomic claim/release/transfer operations the IPD pages use.
export default function NursingWard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [wards, setWards] = useState([])
  const [beds, setBeds] = useState([])
  const [patientByAdmissionId, setPatientByAdmissionId] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wardResult, bedResult] = await Promise.all([
        ipdService.listWards({ isActive: true, limit: 200 }),
        ipdService.listBeds({ isActive: true, limit: 500 }),
      ])
      setWards(wardResult.items)
      setBeds(bedResult.items)

      const occupiedBeds = bedResult.items.filter(b => b.currentAdmissionId)
      const admissions = await Promise.all(occupiedBeds.map(b => ipdService.getAdmission(b.currentAdmissionId).catch(() => null)))
      const uniquePatientIds = [...new Set(admissions.filter(Boolean).map(a => a.patientId))]
      const patients = await Promise.all(uniquePatientIds.map(pid => patientService.getPatient(pid).catch(() => null)))
      const patientByPatientId = Object.fromEntries(uniquePatientIds.map((pid, i) => [pid, patients[i]]))
      setPatientByAdmissionId(Object.fromEntries(
        occupiedBeds.map((b, i) => [b.currentAdmissionId, admissions[i] ? patientByPatientId[admissions[i].patientId] : null]),
      ))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) return <Layout title={t('nav.ward')}><p className="text-sm text-muted">{t('common.loading')}</p></Layout>
  if (error) {
    return (
      <Layout title={t('nav.ward')}>
        <p className="text-sm text-danger mb-3">{error}</p>
        <Button variant="secondary" onClick={load}>{t('portal.retry')}</Button>
      </Layout>
    )
  }

  const occupied = beds.filter(b => b.status === 'Occupied').length
  const total = beds.length

  return (
    <Layout title={t('nav.ward')}>
      <div className="flex flex-col gap-6">
        <div className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex items-center justify-between">
          <p className="text-sm font-medium text-ink">{t('ipd.occupancy')}</p>
          <p className="text-sm text-muted">{occupied} / {total} {t('status.occupied').toLowerCase()}</p>
        </div>

        {wards.map(ward => (
          <section key={ward._id}>
            <h2 className="font-display text-base font-semibold text-ink mb-3">{ward.name}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {beds.filter(b => b.wardId === ward._id).map(bed => {
                const patient = bed.currentAdmissionId ? patientByAdmissionId[bed.currentAdmissionId] : null
                return (
                  <button
                    key={bed._id}
                    onClick={() => bed.currentAdmissionId && navigate(`/nursing/ipd/${bed.currentAdmissionId}`)}
                    className={
                      "text-left rounded-xl p-4 border shadow-card transition-colors " +
                      (bed.status === 'Occupied' ? 'bg-brand-tint/40 border-brand/30 hover:border-brand' : 'bg-surface border-borderc')
                    }
                  >
                    <p className="text-xs font-mono text-muted mb-1">Bed {bed.bedNumber}</p>
                    {bed.status === 'Occupied' ? (
                      <>
                        <p className="text-sm font-medium text-ink truncate">{patient?.name || '—'}</p>
                        <Badge status="Occupied" />
                      </>
                    ) : (
                      <Badge status={bed.status} />
                    )}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </Layout>
  )
}
