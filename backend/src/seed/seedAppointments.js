import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { Appointment } from '../models/Appointment.js';
import { hashPassword, generateTempPassword } from '../utils/password.js';
import { seedPatients } from './seedPatients.js';
import { createOrGetVisitForAppointment } from '../services/visitService.js';
import { logger } from '../utils/logger.js';

const DEMO_DOCTORS = [
  { name: 'Dr. Nodira Yusupova', email: 'nodira.yusupova@shafran-demo.test', department: 'Oncology', designation: 'Consultant Oncologist' },
  { name: 'Dr. Farrukh Tashkentov', email: 'farrukh.tashkentov@shafran-demo.test', department: 'General Medicine', designation: 'General Physician' },
];

const ensureDoctors = async () => {
  const doctors = [];
  for (const demo of DEMO_DOCTORS) {
    let user = await User.findOne({ email: demo.email });
    if (!user) {
      const passwordHash = await hashPassword(generateTempPassword());
      user = await User.create({
        name: demo.name,
        email: demo.email,
        role: 'doctor',
        department: demo.department,
        designation: demo.designation,
        passwordHash,
      });
    }
    doctors.push(user);
  }
  return doctors;
};

const nextWeekdayAt = (daysFromNow, hour) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const toDateTimeStrings = (date) => ({
  date: date.toISOString().slice(0, 10),
  time: `${String(date.getHours()).padStart(2, '0')}:00`,
});

export const seedAppointments = async () => {
  await seedPatients();
  const doctors = await ensureDoctors();

  const patients = await Patient.find().limit(3);
  if (patients.length === 0 || doctors.length === 0) {
    logger.warn('No patients or doctors available — skipping appointment seed');
    return;
  }

  // System actor for seed-created records (no real logged-in user for a
  // one-off script) — reuse the first doctor's id just as a valid User
  // reference for createdBy; the real app never lets a request reach here
  // without an authenticated actor.
  const systemActor = { id: String(doctors[0]._id), role: 'admin' };

  const plans = [
    { patient: patients[0], doctor: doctors[0], daysFromNow: 1, hour: 10, status: 'Requested' },
    { patient: patients[1] || patients[0], doctor: doctors[0], daysFromNow: 1, hour: 11, status: 'Confirmed' },
    { patient: patients[2] || patients[0], doctor: doctors[1], daysFromNow: 2, hour: 9, status: 'Requested' },
    // A same-day appointment for the first doctor, already checked in —
    // demonstrates the Appointment -> Visit link.
    { patient: patients[0], doctor: doctors[1], daysFromNow: 0, hour: 15, status: 'Arrived' },
  ];

  let created = 0;
  for (const plan of plans) {
    const when = nextWeekdayAt(plan.daysFromNow, plan.hour);
    const { date, time } = toDateTimeStrings(when);

    const exists = await Appointment.findOne({ doctorId: plan.doctor._id, scheduledAt: when });
    if (exists) continue;

    const appointment = await Appointment.create({
      patientId: plan.patient._id,
      doctorId: plan.doctor._id,
      departmentCode: plan.doctor.department,
      date,
      time,
      scheduledAt: when,
      status: plan.status === 'Arrived' ? 'Confirmed' : plan.status,
      appointmentType: 'Offline',
      reason: 'Routine check-up (demo data)',
      bookingSource: 'Reception',
      createdBy: doctors[0]._id,
    });

    if (plan.status === 'Arrived') {
      appointment.status = 'Arrived';
      appointment.arrivedAt = new Date();
      await appointment.save();
      const visit = await createOrGetVisitForAppointment(appointment, systemActor);
      appointment.visitId = visit._id;
      await appointment.save();
    }

    created += 1;
  }

  logger.info(`Seeded ${created} demo appointment(s) (${plans.length - created} already present)`);
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedAppointments)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Appointment seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Appointment seed failed');
      process.exit(1);
    });
}
