// Static English fallbacks only — the UI displays role names via
// t(`roles.${role}`) (see src/locales/*.json). Kept here for any non-React
// context that needs a role name before the i18n provider is available.
export const ROLE_LABELS = {
  admin: 'Administrator',
  receptionist: 'Receptionist',
  doctor: 'Doctor',
  lab: 'Laboratory Staff',
  pharmacist: 'Pharmacist',
  patient: 'Patient',
  worker: 'Hospital Worker',
  nursing: 'Nursing / Ward Staff',
  billing: 'Billing',
  radiology: 'Radiology Staff',
}

export const ROLE_HOME = {
  admin: '/admin',
  receptionist: '/reception',
  doctor: '/doctor',
  lab: '/lab',
  pharmacist: '/pharmacy',
  patient: '/patient',
  worker: '/worker',
  nursing: '/nursing',
  billing: '/billing',
  radiology: '/radiology',
}
