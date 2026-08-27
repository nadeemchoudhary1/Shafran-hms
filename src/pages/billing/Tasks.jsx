import React from 'react'
import BillingLayout from '../../components/BillingLayout.jsx'
import MyTasks from '../../components/MyTasks.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'

export default function BillingTasks() {
  const { t } = useTranslation()
  return (
    <BillingLayout title={t('nav.myTasks')}>
      <MyTasks />
    </BillingLayout>
  )
}
