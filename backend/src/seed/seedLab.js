import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { Appointment } from '../models/Appointment.js';
import { LabTestCatalog } from '../models/LabTestCatalog.js';
import { LabOrder } from '../models/LabOrder.js';
import { seedConsultations } from './seedConsultations.js';
import { createOrGetVisitForAppointment } from '../services/visitService.js';
import * as labOrderService from '../services/labOrderService.js';
import { logger } from '../utils/logger.js';

const DEMO_TEST_CATALOG = [
  { name: 'Complete Blood Count', code: 'CBC', category: 'Hematology', specimenType: 'Blood', unit: '', referenceRange: 'See panel' },
  { name: 'Hemoglobin', code: 'HGB', category: 'Hematology', specimenType: 'Blood', unit: 'g/dL', referenceRange: '13.0-17.0' },
  { name: 'Fasting Blood Sugar', code: 'FBS', category: 'Biochemistry', specimenType: 'Blood', unit: 'mg/dL', referenceRange: '70-100' },
  { name: 'Liver Function Test', code: 'LFT', category: 'Biochemistry', specimenType: 'Blood', unit: '', referenceRange: 'See panel' },
];

const ensureTestCatalog = async () => {
  for (const t of DEMO_TEST_CATALOG) {
    const existing = await LabTestCatalog.findOne({ code: t.code });
    if (!existing) await LabTestCatalog.create(t);
  }
};

const nextWeekdayAt = (daysFromNow, hour) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const openVisitFor = async (patient, doctor, daysFromNow, hour) => {
  const when = nextWeekdayAt(daysFromNow, hour);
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
      reason: 'Demo seed visit (lab)',
      bookingSource: 'Reception',
      createdBy: doctor._id,
    });
  }
  if (appointment.visitId) return appointment.visitId;

  appointment.status = 'Arrived';
  appointment.arrivedAt = new Date();
  await appointment.save();

  const actor = { id: String(doctor._id), role: 'admin' };
  const visit = await createOrGetVisitForAppointment(appointment, actor);
  appointment.visitId = visit._id;
  await appointment.save();
  return visit._id;
};

export const seedLab = async () => {
  await seedConsultations();
  await ensureTestCatalog();

  const patient = await Patient.findOne();
  const doctor = await User.findOne({ role: 'doctor' });
  const labTech = await User.findOne({ role: 'lab' });
  if (!patient || !doctor) {
    logger.warn('No patient/doctor available — skipping lab seed');
    return;
  }

  const doctorActor = { id: String(doctor._id), role: 'doctor' };
  const labActor = labTech ? { id: String(labTech._id), role: 'lab' } : doctorActor;

  const stages = [
    { hour: 8, label: 'Pending' },
    { hour: 9, label: 'Sample Collected' },
    { hour: 10, label: 'Testing' },
    { hour: 11, label: 'Result Entered' },
    { hour: 12, label: 'Report Ready' },
  ];

  for (const stage of stages) {
    const visitId = await openVisitFor(patient, doctor, 15, stage.hour);
    const existing = await LabOrder.findOne({ visitId });
    if (existing) continue;

    const order = await labOrderService.createLabOrder(
      {
        visitId: String(visitId),
        tests: [{ name: 'Complete Blood Count' }, { name: 'Fasting Blood Sugar' }],
        priority: 'Routine',
        clinicalIndication: `Demo lab order — target stage: ${stage.label}`,
      },
      doctorActor,
    );

    if (stage.label === 'Pending') continue;

    await labOrderService.collectSample(labActor, String(order._id), { sampleType: 'Venous blood' });
    if (stage.label === 'Sample Collected') continue;

    await labOrderService.updateLabOrderStatus(labActor, String(order._id), 'Testing');
    if (stage.label === 'Testing') continue;

    await labOrderService.enterResults(labActor, String(order._id), {
      results: [
        { name: 'Complete Blood Count', resultValue: 'Within normal limits', abnormalFlag: 'Normal' },
        { name: 'Fasting Blood Sugar', resultValue: '92', unit: 'mg/dL', referenceRange: '70-100', abnormalFlag: 'Normal' },
      ],
    });
    if (stage.label === 'Result Entered') continue;

    await labOrderService.verifyLabOrder(labActor, String(order._id));
  }

  logger.info('Seeded demo lab test catalog and orders across all workflow stages');
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedLab)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Lab seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Lab seed failed');
      process.exit(1);
    });
}
