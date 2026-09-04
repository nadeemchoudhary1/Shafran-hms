import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { Appointment } from '../models/Appointment.js';
import { Consultation } from '../models/Consultation.js';
import { seedAppointments } from './seedAppointments.js';
import { createOrGetVisitForAppointment } from '../services/visitService.js';
import * as consultationService from '../services/consultationService.js';
import { logger } from '../utils/logger.js';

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
      reason: 'Demo seed visit',
      bookingSource: 'Reception',
      createdBy: doctor._id,
    });
  }

  if (appointment.visitId) {
    return appointment.visitId;
  }

  appointment.status = 'Arrived';
  appointment.arrivedAt = new Date();
  await appointment.save();

  const actor = { id: String(doctor._id), role: 'admin' };
  const visit = await createOrGetVisitForAppointment(appointment, actor);
  appointment.visitId = visit._id;
  await appointment.save();

  return visit._id;
};

export const seedConsultations = async () => {
  await seedAppointments();

  const patient = await Patient.findOne();
  const doctors = await User.find({ role: 'doctor' }).limit(2);
  if (!patient || doctors.length === 0) {
    logger.warn('No patient/doctor available — skipping consultation seed');
    return;
  }
  const [doctorOne, doctorTwo] = [doctors[0], doctors[1] || doctors[0]];

  // Visit 1: current, editable consultation (In Progress).
  const visitOneId = await openVisitFor(patient, doctorOne, 0, 8);
  const existingCurrent = await Consultation.findOne({ visitId: visitOneId });
  if (!existingCurrent) {
    const actor = { id: String(doctorOne._id), role: 'doctor' };
    await consultationService.createConsultation(
      {
        visitId: String(visitOneId),
        chiefComplaint: 'Persistent headache and mild fever for 3 days (demo data)',
        symptoms: 'Headache, low-grade fever, fatigue',
        history: 'No significant past medical history reported (demo data)',
        examination: 'Temp 37.8C, BP 120/80, no focal neurological deficit (demo data)',
        assessment: 'Likely viral illness, monitor for 48 hours',
        diagnoses: [{ name: 'Viral fever', type: 'Provisional', notes: 'Reassess if symptoms persist' }],
        investigations: [{ type: 'Lab', name: 'Complete Blood Count', notes: 'Rule out bacterial infection' }],
        treatmentPlan: 'Rest, hydration, paracetamol as needed (demo data)',
        advice: 'Return if fever exceeds 39C or symptoms worsen',
        followUpRequired: true,
        followUpDate: nextWeekdayAt(4, 10),
        followUpInstructions: 'Follow-up in person if not improving',
        status: 'In Progress',
      },
      actor,
    );
    logger.info({ patientId: String(patient._id) }, 'Seeded current (In Progress) demo consultation');
  }

  // Visit 2: finalized historical consultation with multiple diagnoses.
  const visitTwoId = await openVisitFor(patient, doctorTwo, -14, 9);
  const existingHistorical = await Consultation.findOne({ visitId: visitTwoId });
  if (!existingHistorical) {
    const actor = { id: String(doctorTwo._id), role: 'doctor' };
    const consultation = await consultationService.createConsultation(
      {
        visitId: String(visitTwoId),
        chiefComplaint: 'Follow-up review of chronic condition management (demo data)',
        history: 'Known hypertension, on regular medication (demo data)',
        examination: 'BP 138/88, otherwise unremarkable (demo data)',
        assessment: 'Blood pressure control suboptimal',
        diagnoses: [
          { name: 'Essential hypertension', type: 'Confirmed', code: 'I10' },
          { name: 'Vitamin D deficiency', type: 'Confirmed', notes: 'Mild, dietary advice given' },
        ],
        treatmentPlan: 'Continue antihypertensive, add vitamin D supplementation (demo data)',
        advice: 'Reduce salt intake, moderate exercise',
        treatmentResponse: 'Improving',
        followUpRequired: true,
        followUpDate: nextWeekdayAt(30, 10),
        followUpInstructions: 'Routine 1-month follow-up',
        status: 'In Progress',
      },
      actor,
    );
    await consultationService.finalizeConsultation(actor, String(consultation._id));
    logger.info({ patientId: String(patient._id) }, 'Seeded finalized historical demo consultation');
  }
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedConsultations)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Consultation seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Consultation seed failed');
      process.exit(1);
    });
}
