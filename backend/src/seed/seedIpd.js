import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { Ward } from '../models/Ward.js';
import { Room } from '../models/Room.js';
import { Bed } from '../models/Bed.js';
import { seedPharmacy } from './seedPharmacy.js';
import * as ipdWardService from '../services/ipdWardService.js';
import * as admissionService from '../services/admissionService.js';
import * as nursingService from '../services/nursingService.js';
import { logger } from '../utils/logger.js';

const systemActor = (userId) => ({ id: String(userId), role: 'admin' });

const ensureWardCatalog = async (adminId) => {
  const actor = systemActor(adminId);

  let generalWard = await Ward.findOne({ name: 'General Ward A' });
  if (!generalWard) {
    generalWard = await ipdWardService.createWard(
      { name: 'General Ward A', wardType: 'General', departmentCode: 'GEN', floor: '2nd Floor' },
      actor,
    );
  }
  let icuWard = await Ward.findOne({ name: 'ICU' });
  if (!icuWard) {
    icuWard = await ipdWardService.createWard({ name: 'ICU', wardType: 'ICU', departmentCode: 'ICU', floor: '3rd Floor' }, actor);
  }

  let room101 = await Room.findOne({ wardId: generalWard._id, roomNumber: '101' });
  if (!room101) {
    room101 = await ipdWardService.createRoom({ wardId: String(generalWard._id), roomNumber: '101', roomType: 'General' }, actor);
  }
  let roomIcu1 = await Room.findOne({ wardId: icuWard._id, roomNumber: 'ICU-1' });
  if (!roomIcu1) {
    roomIcu1 = await ipdWardService.createRoom({ wardId: String(icuWard._id), roomNumber: 'ICU-1', roomType: 'ICU' }, actor);
  }

  const bedPlans = [
    { room: room101, ward: generalWard, bedNumber: 'A' },
    { room: room101, ward: generalWard, bedNumber: 'B' },
    { room: roomIcu1, ward: icuWard, bedNumber: '1' },
  ];
  const beds = {};
  for (const p of bedPlans) {
    let bed = await Bed.findOne({ roomId: p.room._id, bedNumber: p.bedNumber });
    if (!bed) {
      bed = await ipdWardService.createBed(
        { wardId: String(p.ward._id), roomId: String(p.room._id), bedNumber: p.bedNumber, bedType: p.ward.wardType },
        actor,
      );
    }
    beds[`${p.room.roomNumber}-${p.bedNumber}`] = bed;
  }

  return { generalWard, icuWard, room101, roomIcu1, beds };
};

export const seedIpd = async () => {
  await seedPharmacy();

  const patients = await Patient.find().limit(2);
  const doctor = await User.findOne({ role: 'doctor' });
  const nurse = await User.findOne({ role: 'nursing' });
  const admin = await User.findOne({ role: 'admin' });
  if (patients.length < 1 || !doctor || !admin) {
    logger.warn('No patient/doctor/admin available — skipping IPD seed');
    return;
  }

  const { beds } = await ensureWardCatalog(admin._id);
  const doctorActor = { id: String(doctor._id), role: 'doctor' };
  const nursingActor = nurse ? { id: String(nurse._id), role: 'nursing' } : systemActor(admin._id);

  // Admission 1: fully worked example — admitted, bed assigned, vitals +
  // notes recorded, still Active (demonstrates the "current" IPD state).
  const patientA = patients[0];
  let admissionA = await admissionService
    .listAdmissions(systemActor(admin._id), { patientId: String(patientA._id), limit: 1 })
    .then((r) => r.items[0]);

  if (!admissionA) {
    admissionA = await admissionService.createAdmission(
      {
        patientId: String(patientA._id),
        admittingDoctorId: String(doctor._id),
        admissionType: 'Elective',
        departmentCode: 'GEN',
        reason: 'Demo seed admission — observation',
        diagnosis: 'Demo diagnosis (seed data)',
      },
      doctorActor,
    );
    admissionA = await admissionService.assignBed(nursingActor, String(admissionA._id), String(beds['101-A']._id));
    await admissionService.updateAdmissionStatus(nursingActor, String(admissionA._id), 'Active');

    await nursingService.recordVitals(nursingActor, String(admissionA._id), {
      temperatureC: 37.1,
      heartRate: 78,
      respiratoryRate: 16,
      bpSystolic: 118,
      bpDiastolic: 76,
      spo2: 98,
      remarks: 'Demo seed vitals — stable',
    });
    await nursingService.createNursingNote(nursingActor, String(admissionA._id), {
      noteType: 'Shift Handover',
      content: 'Demo seed nursing note — patient comfortable, no complaints (seed data).',
    });
  }

  // Admission 2 (if a second demo patient exists): a discharged example,
  // demonstrating the full admit -> bed -> discharge cycle with the bed
  // correctly released back to Available.
  if (patients.length > 1) {
    const patientB = patients[1];
    const existingB = await admissionService
      .listAdmissions(systemActor(admin._id), { patientId: String(patientB._id), status: 'Discharged', limit: 1 })
      .then((r) => r.items[0]);

    if (!existingB) {
      let admissionB = await admissionService.createAdmission(
        {
          patientId: String(patientB._id),
          admittingDoctorId: String(doctor._id),
          admissionType: 'Emergency',
          departmentCode: 'ICU',
          reason: 'Demo seed admission — since discharged',
        },
        doctorActor,
      );
      admissionB = await admissionService.assignBed(nursingActor, String(admissionB._id), String(beds['ICU-1-1']._id));
      await admissionService.updateAdmissionStatus(nursingActor, String(admissionB._id), 'Active');
      await admissionService.dischargeAdmission(nursingActor, String(admissionB._id), {
        dischargeReason: 'Recovered — demo seed discharge',
        dischargeSummary: 'Demo seed discharge summary: condition improved, discharged in stable state.',
      });
    }
  }

  logger.info('Seeded demo wards/rooms/beds/admissions/vitals/nursing notes');
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedIpd)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('IPD seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'IPD seed failed');
      process.exit(1);
    });
}
