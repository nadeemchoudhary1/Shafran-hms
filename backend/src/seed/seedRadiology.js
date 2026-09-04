import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { Appointment } from '../models/Appointment.js';
import { RadiologyStudyCatalog } from '../models/RadiologyStudyCatalog.js';
import { RadiologyRequest } from '../models/RadiologyRequest.js';
import { seedLab } from './seedLab.js';
import { createOrGetVisitForAppointment } from '../services/visitService.js';
import * as radiologyService from '../services/radiologyService.js';
import { logger } from '../utils/logger.js';

const DEMO_STUDY_CATALOG = [
  { modality: 'X-Ray', studyName: 'Chest X-Ray', code: 'XR-CHEST', description: 'PA view chest radiograph' },
  { modality: 'Ultrasound', studyName: 'Abdominal Ultrasound', code: 'US-ABD', description: 'Whole abdomen ultrasound' },
  { modality: 'CT', studyName: 'CT Brain', code: 'CT-BRAIN', description: 'Non-contrast CT of the brain' },
  { modality: 'MRI', studyName: 'MRI Knee', code: 'MRI-KNEE', description: 'MRI of the knee joint, no contrast' },
];

const ensureStudyCatalog = async () => {
  for (const s of DEMO_STUDY_CATALOG) {
    const existing = await RadiologyStudyCatalog.findOne({ code: s.code });
    if (!existing) await RadiologyStudyCatalog.create(s);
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
      reason: 'Demo seed visit (radiology)',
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

// Minimal, valid 1x1 PNG - safe dummy content, not a real medical image.
const DUMMY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

export const seedRadiology = async () => {
  await seedLab();
  await ensureStudyCatalog();

  const patient = await Patient.findOne();
  const doctor = await User.findOne({ role: 'doctor' });
  const radTech = await User.findOne({ role: 'radiology' });
  if (!patient || !doctor) {
    logger.warn('No patient/doctor available — skipping radiology seed');
    return;
  }

  const doctorActor = { id: String(doctor._id), role: 'doctor' };
  const radActor = radTech ? { id: String(radTech._id), role: 'radiology' } : doctorActor;

  const stages = [
    { hour: 8, label: 'Requested' },
    { hour: 9, label: 'Scheduled' },
    { hour: 10, label: 'Imaging Complete' },
    { hour: 11, label: 'Report Entered' },
    { hour: 12, label: 'Completed' },
  ];

  for (const stage of stages) {
    const visitId = await openVisitFor(patient, doctor, 20, stage.hour);
    const existing = await RadiologyRequest.findOne({ visitId });
    if (existing) continue;

    const request = await radiologyService.createRadiologyRequest(
      {
        visitId: String(visitId),
        modality: 'X-Ray',
        studyName: 'Chest X-Ray',
        priority: 'Routine',
        clinicalIndication: `Demo radiology request — target stage: ${stage.label}`,
      },
      doctorActor,
    );

    if (stage.label === 'Requested') continue;

    await radiologyService.scheduleRadiology(radActor, String(request._id), {
      scheduledAt: nextWeekdayAt(20, stage.hour + 1),
    });
    if (stage.label === 'Scheduled') continue;

    await radiologyService.completeImaging(radActor, String(request._id));
    if (stage.label === 'Imaging Complete') continue;

    await radiologyService.enterRadiologyReport(doctorActor, String(request._id), {
      findings: 'No acute cardiopulmonary abnormality (demo data).',
      impression: 'Normal chest radiograph (demo data).',
    });
    if (stage.label === 'Report Entered') continue;

    await radiologyService.uploadRadiologyFile(radActor, String(request._id), {
      buffer: DUMMY_PNG_BUFFER,
      mimetype: 'image/png',
      originalname: 'chest-xray-demo.png',
      size: DUMMY_PNG_BUFFER.length,
    });
    await radiologyService.verifyRadiologyReport(radActor, String(request._id));
  }

  logger.info('Seeded demo radiology study catalog and requests across all workflow stages');
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedRadiology)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Radiology seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Radiology seed failed');
      process.exit(1);
    });
}
