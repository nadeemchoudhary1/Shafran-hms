import React from 'react'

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
  // lab
  Pending: 'warning', 'Sample Collected': 'info', Testing: 'saffron',
  'Result Entered': 'brand', Verified: 'success',
  // prescriptions
  'Pending Pharmacy': 'warning', Issued: 'success', 'Partially Issued': 'saffron',
  // tasks
  'In Progress': 'saffron', Overdue: 'danger',
  // inventory
  Normal: 'success', 'Low Stock': 'warning', 'Near Expiry': 'saffron', Expired: 'danger',
  // patients
  Active: 'success', Inactive: 'neutral',
  // treatment progress (demo metric — see blueprint §16)
  Initial: 'info', Improving: 'success', Stable: 'brand',
  'Needs Review': 'warning', 'No Significant Change': 'danger',
}

export default function Badge({ children, tone, status }) {
  const t = tone || STATUS_TONE[status] || STATUS_TONE[children] || 'neutral'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[t]}`}>
      {children ?? status}
    </span>
  )
}
