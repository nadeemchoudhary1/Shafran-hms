import React from 'react'
import RadiologyRequestsList from './RequestsList.jsx'
import { useTranslation } from '../../i18n/I18nContext.jsx'

export default function RadiologyRequests() {
  const { t } = useTranslation()
  return <RadiologyRequestsList title={t('nav.requests')} filterStatuses={null} />
}
