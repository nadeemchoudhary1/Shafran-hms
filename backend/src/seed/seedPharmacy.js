import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { Appointment } from '../models/Appointment.js';
import { Medicine } from '../models/Medicine.js';
import { Prescription } from '../models/Prescription.js';
import { seedRadiology } from './seedRadiology.js';
import { createOrGetVisitForAppointment } from '../services/visitService.js';
import * as medicineService from '../services/medicineService.js';
import * as pharmacyInventoryService from '../services/pharmacyInventoryService.js';
import * as prescriptionService from '../services/prescriptionService.js';
import * as medicineIssueService from '../services/medicineIssueService.js';
import { logger } from '../utils/logger.js';

const DEMO_MEDICINES = [
  { name: 'Paracetamol', genericName: 'Paracetamol', dosageForm: 'Tablet', strength: '500mg', unit: 'tablet', category: 'Analgesic', minStock: 50 },
  { name: 'Amoxicillin', genericName: 'Amoxicillin', dosageForm: 'Capsule', strength: '250mg', unit: 'capsule', category: 'Antibiotic', minStock: 30 },
  { name: 'Omeprazole', genericName: 'Omeprazole', dosageForm: 'Capsule', strength: '20mg', unit: 'capsule', category: 'Antacid', minStock: 20 },
  { name: 'Azithromycin', genericName: 'Azithromycin', dosageForm: 'Tablet', strength: '500mg', unit: 'tablet', category: 'Antibiotic', minStock: 20 },
  { name: 'ORS', genericName: 'Oral Rehydration Salts', dosageForm: 'Sachet', strength: '', unit: 'sachet', category: 'Rehydration', minStock: 50 },
];

const systemActor = (userId) => ({ id: String(userId), role: 'admin' });

const ensureMedicines = async (adminId) => {
  const byName = {};
  for (const m of DEMO_MEDICINES) {
    let medicine = await Medicine.findOne({ name: m.name });
    if (!medicine) {
      medicine = await medicineService.createMedicine(m, systemActor(adminId));
    }
    byName[m.name] = medicine;
  }
  return byName;
};

const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

const ensureBatches = async (medicines, adminId) => {
  const actor = systemActor(adminId);
  const plans = [
    // Paracetamol: healthy stock, far expiry
    { medicine: medicines.Paracetamol, batchNumber: 'PARA-A', expiryDate: daysFromNow(400), quantity: 200, purchasePrice: 0.5, issuePrice: 1 },
    // Amoxicillin: low stock (below minStock 30)
    { medicine: medicines.Amoxicillin, batchNumber: 'AMOX-A', expiryDate: daysFromNow(300), quantity: 15, purchasePrice: 1.2, issuePrice: 2 },
    // Omeprazole: near-expiry (within default 90-day window)
    { medicine: medicines.Omeprazole, batchNumber: 'OMEP-A', expiryDate: daysFromNow(30), quantity: 60, purchasePrice: 0.8, issuePrice: 1.5 },
    // Azithromycin: healthy stock, two batches to exercise FEFO
    { medicine: medicines.Azithromycin, batchNumber: 'AZITH-A', expiryDate: daysFromNow(60), quantity: 20, purchasePrice: 2, issuePrice: 3.5 },
    { medicine: medicines.Azithromycin, batchNumber: 'AZITH-B', expiryDate: daysFromNow(500), quantity: 50, purchasePrice: 2, issuePrice: 3.5 },
    // ORS: healthy stock
    { medicine: medicines.ORS, batchNumber: 'ORS-A', expiryDate: daysFromNow(600), quantity: 100, purchasePrice: 0.3, issuePrice: 0.6 },
  ];

  for (const p of plans) {
    const existing = await pharmacyInventoryService.listBatches({ medicineId: String(p.medicine._id), batchNumber: p.batchNumber });
    if (existing.total > 0) continue;
    await pharmacyInventoryService.addStock(
      {
        medicineId: String(p.medicine._id),
        batchNumber: p.batchNumber,
        expiryDate: p.expiryDate,
        supplier: 'Demo Pharma Supplies',
        purchasePrice: p.purchasePrice,
        issuePrice: p.issuePrice,
        quantity: p.quantity,
      },
      actor,
    );
  }

  // Expired batch, deliberately for the demo — an inactive/expired
  // Paracetamol batch so "expired stock is detected/never dispensed" is
  // visibly demonstrable.
  const expiredExists = await pharmacyInventoryService.listBatches({
    medicineId: String(medicines.Paracetamol._id),
    batchNumber: 'PARA-EXPIRED',
  });
  if (expiredExists.total === 0) {
    await pharmacyInventoryService.addStock(
      {
        medicineId: String(medicines.Paracetamol._id),
        batchNumber: 'PARA-EXPIRED',
        expiryDate: daysFromNow(-30),
        supplier: 'Demo Pharma Supplies',
        purchasePrice: 0.5,
        issuePrice: 1,
        quantity: 40,
      },
      actor,
    );
  }
};

const openVisitFor = async (patient, doctor, offsetDays, hour) => {
  const when = daysFromNow(offsetDays);
  when.setHours(hour, 0, 0, 0);
  const date = when.toISOString().slice(0, 10);
  const time = `${String(when.getHours()).padStart(2, '0')}:00`;

  let appointment = await Appointment.findOne({ doctorId: doctor._id, scheduledAt: when });
  if (!appointment) {
    appointment = await Appointment.create({
      patientId: patient._id,
      doctorId: doctor._id,
      departmentCode: doctor.department,
      date,
      time,
      scheduledAt: when,
      status: 'Confirmed',
      appointmentType: 'Offline',
      reason: 'Demo seed visit (pharmacy)',
      bookingSource: 'Reception',
      createdBy: doctor._id,
    });
  }
  if (appointment.visitId) return appointment.visitId;

  appointment.status = 'Arrived';
  appointment.arrivedAt = new Date();
  await appointment.save();
  const visit = await createOrGetVisitForAppointment(appointment, systemActor(doctor._id));
  appointment.visitId = visit._id;
  await appointment.save();
  return visit._id;
};

export const seedPharmacy = async () => {
  await seedRadiology();

  const patient = await Patient.findOne();
  const doctor = await User.findOne({ role: 'doctor' });
  const pharmacist = await User.findOne({ role: 'pharmacist' });
  const admin = await User.findOne({ role: 'admin' });
  if (!patient || !doctor || !admin) {
    logger.warn('No patient/doctor/admin available — skipping pharmacy seed');
    return;
  }

  const medicines = await ensureMedicines(admin._id);
  await ensureBatches(medicines, admin._id);

  const doctorActor = { id: String(doctor._id), role: 'doctor' };
  const pharmacistActor = pharmacist ? { id: String(pharmacist._id), role: 'pharmacist' } : systemActor(admin._id);

  // Prescription plans, each on its own visit/consultation.
  const plans = [
    { hour: 8, label: 'finalized', dispense: 0 },
    { hour: 9, label: 'partially-dispensed', dispense: 'partial' },
    { hour: 10, label: 'fully-dispensed', dispense: 'full' },
    { hour: 11, label: 'cancelled', dispense: 0, cancel: true },
  ];

  for (const plan of plans) {
    const visitId = await openVisitFor(patient, doctor, 25, plan.hour);
    const existing = await Prescription.findOne({ visitId });
    if (existing) continue;

    // A consultation is required for a prescription.
    const Consultation = (await import('../models/Consultation.js')).Consultation;
    let consultation = await Consultation.findOne({ visitId });
    if (!consultation) {
      const consultationService = await import('../services/consultationService.js');
      consultation = await consultationService.createConsultation(
        { visitId: String(visitId), chiefComplaint: 'Demo consultation for pharmacy seed data' },
        doctorActor,
      );
    }

    const prescription = await prescriptionService.createPrescription(
      {
        visitId: String(visitId),
        consultationId: String(consultation._id),
        items: [
          { medicineId: String(medicines.Paracetamol._id), dosage: '1 tablet', frequency: 'Every 8 hours', route: 'Oral', duration: '5 days', quantity: 15 },
          { medicineId: String(medicines.Azithromycin._id), dosage: '1 tablet', frequency: 'Once daily', route: 'Oral', duration: '3 days', quantity: 3 },
        ],
        instructions: 'Take after meals (demo data)',
      },
      doctorActor,
    );

    await prescriptionService.finalizePrescription(doctorActor, String(prescription._id));

    if (plan.cancel) {
      // No cancellation endpoint exists in this step (not part of the
      // required API surface) — set directly for demo data purposes only.
      await Prescription.updateOne({ _id: prescription._id }, { status: 'Cancelled' });
      continue;
    }

    if (plan.dispense === 'partial') {
      await medicineIssueService.createMedicineIssue(
        { prescriptionId: String(prescription._id), items: [{ medicineId: String(medicines.Paracetamol._id), quantity: 8 }] },
        pharmacistActor,
      );
    } else if (plan.dispense === 'full') {
      await medicineIssueService.createMedicineIssue(
        {
          prescriptionId: String(prescription._id),
          items: [
            { medicineId: String(medicines.Paracetamol._id), quantity: 15 },
            { medicineId: String(medicines.Azithromycin._id), quantity: 3 },
          ],
        },
        pharmacistActor,
      );
    }
  }

  logger.info('Seeded demo pharmacy medicines, batches, prescriptions, and issues');
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedPharmacy)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Pharmacy seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Pharmacy seed failed');
      process.exit(1);
    });
}
