import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import DataTable from '../../components/DataTable.jsx'
import Badge from '../../components/Badge.jsx'
import AdmitPatientModal from '../../components/AdmitPatientModal.jsx'
import { Button } from '../../components/FormField.jsx'
import { useActions } from '../../demo/store/actions.js'
import { useTranslation } from '../../i18n/I18nContext.jsx'
import { bedLabel } from '../../demo/data/wards.js'
import { formatDate } from '../../utils/dates.js'

export default function NursingIPD() {
  const { state } = useActions()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [admitOpen, setAdmitOpen] = useState(false)

  function patientName(id) { return state.patients.find(p => p.id === id)?.name || '—' }
  function doctorName(id) { return state.doctors.find(d => d.id === id)?.name || '—' }

  const admissions = [...state.ipdAdmissions].sort((a, b) => new Date(b.admissionDate) - new Date(a.admissionDate))

  return (
    <Layout title={t('ipd.title')}>
      <div className="flex flex-col gap-4">
        <div className="flex justify-end">
          <Button onClick={() => setAdmitOpen(true)}>+ {t('ipd.admitPatient')}</Button>
        </div>
        <DataTable
          emptyTitle="No IPD admissions yet"
          columns={[
            { key: 'patient', label: t('common.patient'), render: r => patientName(r.patientId) },
            { key: 'bed', label: t('ipd.bed'), render: r => bedLabel(r.bedId) },
            { key: 'admissionDate', label: t('ipd.admissionDate'), render: r => formatDate(r.admissionDate) },
            { key: 'doctor', label: t('ipd.attendingDoctor'), render: r => doctorName(r.attendingDoctorId) },
            { key: 'diagnosis', label: t('ipd.diagnosis'), render: r => r.diagnosis || '—' },
            { key: 'status', label: t('common.status'), render: r => <Badge status={r.status} /> },
          ]}
          rows={admissions}
          onRowClick={r => navigate(`/nursing/ipd/${r.id}`)}
        />
      </div>
      <AdmitPatientModal open={admitOpen} onClose={() => setAdmitOpen(false)} />
    </Layout>
  )
}
