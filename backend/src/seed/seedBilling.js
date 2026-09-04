import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { Visit } from '../models/Visit.js';
import { Bill } from '../models/Bill.js';
import { seedIpd } from './seedIpd.js';
import * as billingServiceCatalogService from '../services/billingServiceCatalogService.js';
import * as billService from '../services/billService.js';
import * as paymentService from '../services/paymentService.js';
import { logger } from '../utils/logger.js';

const systemActor = (userId, permissions) => ({ id: String(userId), role: 'admin', permissions });

const ADMIN_PERMS = ['billing.view', 'billing.create', 'billing.update', 'billing.issue', 'billing.cancel', 'billing.payment', 'billing.refund', 'billing.discount', 'billing.manage'];

const ensureServiceCatalog = async (adminId) => {
  const actor = systemActor(adminId, ADMIN_PERMS);
  const plans = [
    { serviceCode: 'OPD-CONSULT', name: 'OPD Consultation', category: 'Consultation', defaultPriceMinor: 100000, taxRatePercent: 0 },
    { serviceCode: 'CBC', name: 'Complete Blood Count', category: 'Lab', defaultPriceMinor: 50000, taxRatePercent: 5 },
    { serviceCode: 'XRAY-CHEST', name: 'Chest X-Ray', category: 'Radiology', defaultPriceMinor: 80000, taxRatePercent: 5 },
    { serviceCode: 'ROOM-GEN', name: 'General Ward Room Charge (per day)', category: 'RoomCharge', defaultPriceMinor: 150000, taxRatePercent: 0 },
  ];
  for (const p of plans) {
    const existing = await billingServiceCatalogService.listServices({ q: p.serviceCode, limit: 1 });
    if (existing.total > 0) continue;
    await billingServiceCatalogService.createService(p, actor);
  }
};

export const seedBilling = async () => {
  await seedIpd();

  const patients = await Patient.find().limit(2);
  const admin = await User.findOne({ role: 'admin' });
  const billingUser = await User.findOne({ role: 'billing' });
  if (patients.length < 1 || !admin) {
    logger.warn('No patient/admin available — skipping billing seed');
    return;
  }

  await ensureServiceCatalog(admin._id);

  const actor = billingUser
    ? systemActor(billingUser._id, ['billing.view', 'billing.create', 'billing.update', 'billing.issue', 'billing.cancel', 'billing.payment'])
    : systemActor(admin._id, ADMIN_PERMS);

  const patientA = patients[0];
  const visitA = await Visit.findOne({ patientId: patientA._id });
  if (!visitA) {
    logger.warn('No visit found for demo patient — skipping billing seed');
    return;
  }

  const existingBills = await Bill.countDocuments({ patientId: patientA._id });
  if (existingBills > 0) {
    logger.info('Billing demo data already present — skipping');
    return;
  }

  const baseItems = [
    { sourceType: 'Consultation', description: 'OPD Consultation (demo)', quantity: 1, unitPriceMinor: 100000, taxRatePercent: 0 },
    { sourceType: 'Lab', description: 'CBC (demo)', quantity: 1, unitPriceMinor: 50000, taxRatePercent: 5 },
  ];

  // 1. Draft bill — untouched, still editable.
  await billService.createBill(
    { patientId: String(patientA._id), visitId: String(visitA._id), items: baseItems, notes: 'Demo seed — draft bill' },
    actor,
  );

  // 2. Issued bill, unpaid.
  const issuedUnpaid = await billService.createBill(
    { patientId: String(patientA._id), visitId: String(visitA._id), items: baseItems },
    actor,
  );
  await billService.issueBill(actor, String(issuedUnpaid._id));

  // 3. Issued bill, partially paid.
  const partiallyPaid = await billService.createBill(
    {
      patientId: String(patientA._id),
      visitId: String(visitA._id),
      items: [...baseItems, { sourceType: 'Radiology', description: 'Chest X-Ray (demo)', quantity: 1, unitPriceMinor: 80000, taxRatePercent: 5 }],
      discountType: 'Fixed',
      discountValue: 10000,
      discountReason: 'Demo seed discount',
    },
    actor,
  );
  const issuedPartial = await billService.issueBill(actor, String(partiallyPaid._id));
  await paymentService.recordPayment(actor, String(issuedPartial._id), {
    amountMinor: Math.round(issuedPartial.totalMinor / 2),
    method: 'Cash',
    notes: 'Demo seed partial payment',
  });

  // 4. Issued bill, fully paid.
  const fullyPaid = await billService.createBill(
    { patientId: String(patientA._id), visitId: String(visitA._id), items: baseItems },
    actor,
  );
  const issuedFull = await billService.issueBill(actor, String(fullyPaid._id));
  await paymentService.recordPayment(actor, String(issuedFull._id), {
    amountMinor: issuedFull.totalMinor,
    method: 'UPI',
    referenceNumber: 'DEMO-UPI-REF-001',
  });

  // 5. Cancelled bill (no payments — cancellable).
  const toCancel = await billService.createBill(
    { patientId: String(patientA._id), visitId: String(visitA._id), items: baseItems },
    actor,
  );
  const issuedToCancel = await billService.issueBill(actor, String(toCancel._id));
  await billService.cancelBill(actor, String(issuedToCancel._id), 'Demo seed — created in error');

  logger.info('Seeded demo billing service catalog, bills (draft/issued/partial/paid/cancelled), and payments');
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedBilling)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Billing seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Billing seed failed');
      process.exit(1);
    });
}
