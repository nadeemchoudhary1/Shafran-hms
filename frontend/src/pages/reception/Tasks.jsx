import React from 'react'
import Layout from '../../components/Layout.jsx'
import MyTasks from '../../components/MyTasks.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'

export default function ReceptionTasks() {
  const { t } = useTranslation()
  return (
    <Layout title={t('pageTitles.myTasks')}>
      <MyTasks />
    </Layout>
  )
}
