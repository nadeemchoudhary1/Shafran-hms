import React from 'react'
import { useTranslation } from '../i18n/I18nContext.jsx'

const TONES = {
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
  brand: 'bg-brand-tint text-brand-dark border-brand/20',
  saffron: 'bg-saffron-tint text-saffron-dark border-saffron/30',
  success: 'bg-success-tint text-success border-success/25',
  warning: 'bg-warning-tint text-warning border-warning/25',
  danger: 'bg-danger-tint text-danger border-danger/25',
  info: 'bg-info-tint text-info border-info/25',
}

// Central mapping so the same status always renders the same colour everywhere.
const STATUS_TONE = {
  // appointments
  Requested: 'info', Confirmed: 'brand', Arrived: 'saffron', Waiting: 'warning',
  'In Consultation': 'saffron', Completed: 'success', Cancelled: 'danger', 'No-show': 'danger',
  // lab / radiology
  Pending: 'warning', 'Sample Collected': 'info', Testing: 'saffron',
  'Result Entered': 'brand', Verified: 'success', Scheduled: 'info',
  'Report Pending': 'warning', 'Report Completed': 'success',
  'Report Ready': 'success', 'Imaging Complete': 'saffron',
  'Report Entered': 'brand', 'File Uploaded': 'brand',
  // prescriptions
  'Pending Pharmacy': 'warning', Issued: 'success', 'Partially Issued': 'saffron',
  Finalized: 'brand', 'Partially Dispensed': 'saffron', Dispensed: 'success',
  // tasks (real backend values are SCREAMING_SNAKE_CASE)
  'In Progress': 'saffron', Overdue: 'danger',
  PENDING: 'warning', IN_PROGRESS: 'saffron', COMPLETED: 'success', CANCELLED: 'danger', OVERDUE: 'danger',
  // inventory (pharmacy + hospital assets)
  Normal: 'success', 'Low Stock': 'warning', 'Near Expiry': 'saffron', Expired: 'danger',
  'In Use': 'brand', Damaged: 'danger', 'Under Maintenance': 'warning', Retired: 'neutral',
  Available: 'success', Assigned: 'brand', 'Out of Stock': 'danger',
  // patients
  Active: 'success', Inactive: 'neutral',
  // treatment progress (demo metric — see blueprint §16)
  Initial: 'info', Improving: 'success', Stable: 'brand',
  'Needs Review': 'warning', 'No Significant Change': 'danger',
  // IPD
  Admitted: 'brand', Discharged: 'success', Transferred: 'saffron',
  'Discharge Requested': 'warning', Occupied: 'brand', Reserved: 'saffron',
  Maintenance: 'warning', Blocked: 'danger', Released: 'neutral', Amended: 'saffron',
  // billing
  Draft: 'neutral', Unpaid: 'danger', 'Partially Paid': 'warning', Paid: 'success',
  Refunded: 'neutral', 'Partially Refunded': 'saffron',
}

// Maps the canonical (English) status string used for tone lookups above to
// its translation key, so the same status prop drives both colour AND
// localized label everywhere Badge is used. See blueprint §5/§6.
const STATUS_KEY = {
  Requested: 'status.requested', Confirmed: 'status.confirmed', Arrived: 'status.arrived', Waiting: 'status.waiting',
  'In Consultation': 'status.inConsultation', Completed: 'status.completed', Cancelled: 'status.cancelled', 'No-show': 'status.noShow',
  Pending: 'status.pending', 'Sample Collected': 'status.sampleCollected', Testing: 'status.testing',
  'Result Entered': 'status.resultEntered', Verified: 'status.verified',
  'Pending Pharmacy': 'status.pendingPharmacy', Issued: 'status.issued', 'Partially Issued': 'status.partiallyIssued',
  Finalized: 'status.finalized', 'Partially Dispensed': 'status.partiallyDispensed', Dispensed: 'status.dispensed',
  'In Progress': 'status.inProgress', Overdue: 'status.overdue',
  PENDING: 'status.pending', IN_PROGRESS: 'status.inProgress', COMPLETED: 'status.completed', CANCELLED: 'status.cancelled', OVERDUE: 'status.overdue',
  Normal: 'status.normal', 'Low Stock': 'status.lowStock', 'Near Expiry': 'status.nearExpiry', Expired: 'status.expired',
  Active: 'status.active', Inactive: 'status.inactive',
  Initial: 'status.initial', Improving: 'status.improving', Stable: 'status.stable',
  'Needs Review': 'status.needsReview', 'No Significant Change': 'status.noSignificantChange',
  Scheduled: 'status.scheduled', 'Report Pending': 'status.reportPending', 'Report Completed': 'status.reportCompleted',
  'Report Ready': 'status.reportReady', 'Imaging Complete': 'status.imagingComplete', 'Report Entered': 'status.reportEntered', 'File Uploaded': 'status.fileUploaded',
  'In Use': 'status.inUse', Damaged: 'status.damaged', 'Under Maintenance': 'status.underMaintenance', Retired: 'status.retired',
  Assigned: 'status.assigned', 'Out of Stock': 'status.outOfStock',
  Admitted: 'status.admitted', Discharged: 'status.discharged', Transferred: 'status.transferred', Draft: 'status.draft',
  'Discharge Requested': 'status.dischargeRequested', Occupied: 'status.occupied', Reserved: 'status.reserved',
  Maintenance: 'status.maintenance', Blocked: 'status.blocked', Released: 'status.released', Amended: 'status.amended',
  Unpaid: 'status.unpaid', 'Partially Paid': 'status.partiallyPaid', Available: 'status.available', Paid: 'common.paid',
  Refunded: 'status.refunded', 'Partially Refunded': 'status.partiallyRefunded',
}

export default function Badge({ children, tone, status }) {
  const { t } = useTranslation()
  const resolvedTone = tone || STATUS_TONE[status] || STATUS_TONE[children] || 'neutral'
  const label = children ?? (STATUS_KEY[status] ? t(STATUS_KEY[status]) : status)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[resolvedTone]}`}>
      {label}
    </span>
  )
}
