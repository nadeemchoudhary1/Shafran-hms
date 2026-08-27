import React from 'react'
import RadiologyRequestsList from './RequestsList.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'

// Active imaging work-in-progress board — see blueprint §3/§7.
export default function RadiologyImaging() {
  const { t } = useTranslation()
  return <RadiologyRequestsList title={t('nav.imaging')} filterStatuses={['Scheduled', 'In Progress']} />
}
