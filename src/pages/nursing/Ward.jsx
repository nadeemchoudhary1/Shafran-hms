import React from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import Badge from '../../components/Badge.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { WARDS, BEDS } from '../../demo/data/wards.js'

// Bed occupancy visualization, grouped by ward — see blueprint §1B.
export default function NursingWard() {
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const admissionByBed = {}
  state.ipdAdmissions.filter(a => a.status === 'Admitted').forEach(a => { admissionByBed[a.bedId] = a })

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }

  const occupied = Object.keys(admissionByBed).length
  const total = BEDS.length

  return (
    <Layout title={t('nav.ward')}>
      <div className="flex flex-col gap-6">
        <div className="bg-surface border border-borderc rounded-xl p-4 shadow-card flex items-center justify-between">
          <p className="text-sm font-medium text-ink">{t('ipd.occupancy')}</p>
          <p className="text-sm text-muted">{occupied} / {total} {t('status.inUse').toLowerCase()}</p>
        </div>

        {WARDS.map(ward => (
          <section key={ward.id}>
            <h2 className="font-display text-base font-semibold text-ink mb-3">{ward.name}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {BEDS.filter(b => b.wardId === ward.id).map(bed => {
                const admission = admissionByBed[bed.id]
                return (
                  <button
                    key={bed.id}
                    onClick={() => admission && navigate(`/nursing/ipd/${admission.id}`)}
                    className={
                      "text-left rounded-xl p-4 border shadow-card transition-colors " +
                      (admission ? 'bg-brand-tint/40 border-brand/30 hover:border-brand' : 'bg-surface border-borderc')
                    }
                  >
                    <p className="text-xs font-mono text-muted mb-1">Room {bed.room} · Bed {bed.bed}</p>
                    {admission ? (
                      <>
                        <p className="text-sm font-medium text-ink truncate">{patientName(admission.patientId)}</p>
                        <Badge tone="brand">{t('status.inUse')}</Badge>
                      </>
                    ) : (
                      <Badge tone="success">{t('status.available')}</Badge>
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
