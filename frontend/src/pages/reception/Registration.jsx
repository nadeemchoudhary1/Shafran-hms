import React from 'react'
import Layout from '../../components/Layout.jsx'
import PatientSearchOrRegister from '../../components/PatientSearchOrRegister.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Dedicated full-page registration flow — see blueprint §7 (previously only
// reachable via the "+ Register New Patient" modal on Dashboard/Patients).
export default function ReceptionRegistration() {
  const { t } = useTranslation()
  return (
    <Layout title={t('nav.registration')}>
      <div className="max-w-2xl">
        <PatientSearchOrRegister />
      </div>
    </Layout>
  )
}
