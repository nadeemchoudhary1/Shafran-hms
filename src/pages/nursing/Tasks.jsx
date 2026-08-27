import React from 'react'
import Layout from '../../components/Layout.jsx'
import MyTasks from '../../components/MyTasks.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'

export default function NursingTasks() {
  const { t } = useTranslation()
  return (
    <Layout title={t('nav.nursingTasks')}>
      <MyTasks />
    </Layout>
  )
}
