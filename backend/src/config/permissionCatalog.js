// Single source of truth for the permission catalog and each role's default
// permission set, per docs/backend/AUTHORIZATION-MATRIX.md §2-3. Seeded into
// the `permissions` and `roles` collections (see src/seed/) so the DB stays
// the queryable/admin-editable copy, but this file is what defines "valid".

export const ROLE_KEYS = [
  'admin',
  'receptionist',
  'doctor',
  'lab',
  'pharmacist',
  'radiology',
  'nursing',
  'billing',
  'worker',
  'patient',
];

export const ROLE_LABELS = {
  admin: 'Administrator',
  receptionist: 'Receptionist',
  doctor: 'Doctor',
  lab: 'Laboratory',
  pharmacist: 'Pharmacist',
  radiology: 'Radiology',
  nursing: 'Nursing / Ward Staff',
  billing: 'Billing',
  worker: 'General Worker',
  patient: 'Patient',
};

// Roles an admin may assign through /api/users (staff provisioning). Patient
// accounts are created through the self-registration flow (a later module),
// not admin user-management.
export const STAFF_ROLE_KEYS = ROLE_KEYS.filter((key) => key !== 'patient');

// resource.action catalog. Description is shown in the future admin
// permission-picker UI.
export const PERMISSIONS = [
  ['patients.view', 'View patients'],
  ['patients.create', 'Register patients'],
  ['patients.edit', 'Edit patient records'],
  ['appointments.view', 'View appointments'],
  ['appointments.create', 'Create appointments'],
  ['appointments.edit', 'Edit/reschedule appointments'],
  ['appointments.cancel', 'Cancel appointments'],
  ['visits.view', 'View visits'],
  ['consultations.view', 'View consultations'],
  ['consultations.create', 'Create consultations'],
  ['consultations.edit', 'Edit consultations'],
  ['consultations.finalize', 'Finalize and amend consultations'],
  ['diagnoses.view', 'View diagnoses'],
  ['lab.view', 'View lab orders/reports'],
  ['lab.create', 'Create lab orders'],
  ['lab.edit', 'Edit lab orders/reports'],
  ['lab.verify', 'Verify lab reports and issue corrections'],
  ['lab.manage', 'Manage the lab test catalog'],
  ['radiology.view', 'View radiology orders/reports'],
  ['radiology.create', 'Create radiology orders'],
  ['radiology.edit', 'Edit radiology orders/reports'],
  ['radiology.upload', 'Upload radiology files'],
  ['radiology.verify', 'Verify radiology reports and issue corrections'],
  ['radiology.manage', 'Manage the radiology study catalog'],
  ['pharmacy.prescriptions.view', 'View prescriptions'],
  ['pharmacy.prescriptions.create', 'Create prescriptions'],
  ['pharmacy.prescriptions.edit', 'Edit unfinalized prescriptions'],
  ['pharmacy.prescriptions.finalize', 'Finalize prescriptions'],
  ['pharmacy.prescriptions.issue', 'Issue medicines against a prescription'],
  ['pharmacy.inventory.view', 'View pharmacy inventory'],
  ['pharmacy.inventory.add', 'Add medicines and pharmacy stock'],
  ['pharmacy.inventory.edit', 'Edit pharmacy medicines/stock'],
  ['pharmacy.inventory.adjust', 'Make manual stock adjustments/corrections'],
  ['pharmacy.issue.return', 'Record a medicine return'],
  ['hospital_inventory.view', 'View hospital inventory'],
  ['hospital_inventory.create', 'Add hospital inventory items'],
  ['hospital_inventory.edit', 'Edit hospital inventory items'],
  ['hospital_inventory.movement', 'Record hospital inventory movement (stock in/out, assign, transfer, return)'],
  ['hospital_inventory.manage', 'Damage/maintenance/retirement lifecycle actions'],
  ['hospital_inventory.adjust', 'Make manual hospital inventory quantity adjustments/corrections'],
  ['ipd.view', 'View wards/beds/admissions'],
  ['ipd.admit', 'Admit patients'],
  ['ipd.discharge', 'Discharge patients'],
  ['ipd.transfer', 'Transfer patients between beds'],
  ['ipd.vitals.record', 'Record vitals'],
  ['ipd.notes.create', 'Create nursing notes'],
  ['ipd.notes.edit', 'Amend nursing notes'],
  ['ipd.manage', 'Manage the ward/room/bed catalog'],
  ['billing.view', 'View bills'],
  ['billing.create', 'Create and edit draft bills'],
  ['billing.update', 'Edit an issued bill (restricted fields only)'],
  ['billing.issue', 'Issue a draft bill'],
  ['billing.cancel', 'Cancel an issued bill'],
  ['billing.discount', 'Apply a discount beyond the auto-approved threshold'],
  ['billing.payment', 'Record payments'],
  ['billing.refund', 'Issue refunds'],
  ['billing.manage', 'Manage the billing service catalog'],
  ['tasks.view', 'View tasks'],
  ['tasks.create', 'Create tasks'],
  ['tasks.assign', 'Assign tasks'],
  ['tasks.edit', 'Edit tasks'],
  ['tasks.updateStatus', 'Update task status'],
  ['tasks.comment', 'Comment on tasks'],
  ['followups.view', 'View follow-ups'],
  ['followups.create', 'Create follow-ups'],
  ['followups.edit', 'Edit follow-ups'],
  ['files.view', 'View files'],
  ['files.upload', 'Upload files'],
  ['files.remove', 'Remove files'],
  ['notifications.view', 'View own notifications'],
  ['users.view', 'View staff accounts'],
  ['users.create', 'Create staff accounts'],
  ['users.edit', 'Edit staff accounts'],
  ['users.disable', 'Enable/disable staff accounts'],
  ['permissions.view', 'View permission catalog & role defaults'],
  ['permissions.manage', 'Manage role defaults & user permission overrides'],
  ['audit.view', 'View audit logs'],
  ['reports.view', 'View reports'],
  ['settings.manage', 'Manage system settings'],
].map(([key, description]) => {
  const [resource, ...actionParts] = key.split('.');
  return { key, resource, action: actionParts.join('.'), description };
});

export const PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);
export const PERMISSION_KEY_SET = new Set(PERMISSION_KEYS);

// Permission key prefixes that can only ever be true for role === 'admin' —
// never grantable to another role via permissionOverrides.add. Closes the
// self-escalation loophole described in AUTHORIZATION-MATRIX.md §5.
export const PROTECTED_PREFIXES = ['users.', 'permissions.'];

export const isProtectedPermissionKey = (key) =>
  PROTECTED_PREFIXES.some((prefix) => key.startsWith(prefix));

// Default role -> permission matrix, per AUTHORIZATION-MATRIX.md §3.
// "(scoped)" / row-level narrowing is enforced separately at the service
// layer once the relevant modules exist — this table only decides *whether*
// a role can perform the action at all.
export const ROLE_DEFAULT_PERMISSIONS = {
  admin: PERMISSION_KEYS.slice(),
  receptionist: [
    'patients.view',
    'patients.create',
    'patients.edit',
    'appointments.view',
    'appointments.create',
    'appointments.edit',
    'appointments.cancel',
    'visits.view',
    'tasks.view',
    'tasks.updateStatus',
    'tasks.comment',
    'notifications.view',
  ],
  doctor: [
    'patients.view',
    'appointments.view',
    'appointments.edit',
    'visits.view',
    'consultations.view',
    'consultations.create',
    'consultations.edit',
    'consultations.finalize',
    'diagnoses.view',
    'lab.view',
    'lab.create',
    'radiology.view',
    'radiology.create',
    'pharmacy.prescriptions.view',
    'pharmacy.prescriptions.create',
    'pharmacy.prescriptions.edit',
    'pharmacy.prescriptions.finalize',
    'followups.view',
    'followups.create',
    'files.view',
    // Was missing from Step 2's initial default set despite
    // AUTHORIZATION-MATRIX.md always specifying it for doctor — corrected
    // here since Step 9 (IPD/Nursing) is the first module that actually
    // depends on it. See backend/README.md "Deviations".
    'ipd.view',
    'tasks.view',
    'tasks.updateStatus',
    'tasks.comment',
    'notifications.view',
  ],
  lab: [
    'patients.view',
    'visits.view',
    'lab.view',
    'lab.edit',
    'lab.verify',
    'files.view',
    'files.upload',
    'tasks.view',
    'tasks.updateStatus',
    'tasks.comment',
    'notifications.view',
  ],
  pharmacist: [
    'patients.view',
    'visits.view',
    'pharmacy.prescriptions.view',
    'pharmacy.prescriptions.issue',
    'pharmacy.issue.return',
    'pharmacy.inventory.view',
    'pharmacy.inventory.add',
    'pharmacy.inventory.edit',
    'pharmacy.inventory.adjust',
    'tasks.view',
    'tasks.updateStatus',
    'tasks.comment',
    'notifications.view',
  ],
  radiology: [
    'patients.view',
    'visits.view',
    'radiology.view',
    'radiology.edit',
    'radiology.upload',
    'radiology.verify',
    'files.view',
    'files.upload',
    'files.remove',
    'tasks.view',
    'tasks.updateStatus',
    'tasks.comment',
    'notifications.view',
  ],
  nursing: [
    'patients.view',
    'visits.view',
    'files.view',
    'hospital_inventory.view',
    'hospital_inventory.movement',
    'ipd.view',
    'ipd.admit',
    'ipd.discharge',
    'ipd.transfer',
    'ipd.vitals.record',
    'ipd.notes.create',
    'ipd.notes.edit',
    'tasks.view',
    'tasks.updateStatus',
    'tasks.comment',
    'notifications.view',
  ],
  billing: [
    'patients.view',
    'visits.view',
    'billing.view',
    'billing.create',
    'billing.update',
    'billing.issue',
    'billing.cancel',
    'billing.payment',
    // billing.discount, billing.refund, and billing.manage stay
    // admin-only by default (🔒 in AUTHORIZATION-MATRIX.md's convention
    // for billing.refund) — an admin can grant any of them to a trusted
    // billing user via permissionOverrides.add. See backend/README.md
    // "Deviations".
    'tasks.view',
    'tasks.updateStatus',
    'tasks.comment',
    'notifications.view',
  ],
  worker: ['tasks.view', 'tasks.updateStatus', 'tasks.comment', 'notifications.view'],
  patient: [
    'patients.view',
    'patients.edit',
    'appointments.view',
    'appointments.create',
    'appointments.cancel',
    'visits.view',
    'consultations.view',
    'diagnoses.view',
    'lab.view',
    'radiology.view',
    'pharmacy.prescriptions.view',
    'billing.view',
    'followups.view',
    'files.view',
    'notifications.view',
  ],
};

// Permissions that must always remain in the admin role's defaults — cannot
// be removed even via PATCH /api/permissions/roles/admin.
export const ADMIN_PROTECTED_PERMISSIONS = PERMISSION_KEYS.filter(isProtectedPermissionKey);
