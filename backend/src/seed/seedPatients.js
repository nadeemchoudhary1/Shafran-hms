import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Patient } from '../models/Patient.js';
import { User } from '../models/User.js';
import { nextSequence } from '../utils/nextSequence.js';
import { hashPassword } from '../utils/password.js';
import { logger } from '../utils/logger.js';

// Dummy demo data only — no real patient information. Covers: a plain
// reception walk-in with no account, a reception patient later linked to a
// portal account, a self-registered patient with an account, and an
// inactive record — enough surface to exercise search, duplicate
// detection, and patient-login manually against a seeded dataset.
const DEMO_PATIENTS = [
  {
    name: 'Aisha Karimova',
    gender: 'Female',
    dob: new Date('1990-04-12'),
    phone: '+992 900 11 22 33',
    email: 'aisha.karimova@example.test',
    nationality: 'Tajik',
    country: 'Tajikistan',
    preferredLanguage: 'tg',
    address: 'Rudaki Ave 12, Dushanbe',
    emergencyContact: 'Farrukh Karimov (Husband) — +992 900 99 88 77',
    referredBy: 'Self',
    registrationChannel: 'Reception',
    withAccount: false,
  },
  {
    name: 'Elena Petrova',
    gender: 'Female',
    dob: new Date('1985-11-02'),
    phone: '+7 926 123 45 67',
    email: 'elena.petrova@example.test',
    nationality: 'Russian',
    country: 'Russia',
    preferredLanguage: 'ru',
    address: 'Tverskaya 5, Moscow',
    emergencyContact: 'Ivan Petrov (Brother) — +7 926 000 11 22',
    referredBy: 'Dr. Nodira Yusupova',
    registrationChannel: 'Reception',
    withAccount: false,
  },
  {
    name: 'John Smith',
    gender: 'Male',
    dob: new Date('1978-06-23'),
    phone: '+1 917 555 0123',
    email: 'john.smith@example.test',
    nationality: 'American',
    country: 'United States',
    preferredLanguage: 'en',
    address: '221 Baker Street, New York, NY',
    emergencyContact: 'Mary Smith (Wife) — +1 917 555 0199',
    referredBy: 'Walk-in',
    registrationChannel: 'Reception',
    withAccount: true,
    accountPassword: 'DemoPatient123!',
  },
  {
    name: 'Ravi Kumar',
    gender: 'Male',
    dob: new Date('1995-01-30'),
    phone: '+91 98123 45678',
    email: 'ravi.kumar@example.test',
    nationality: 'Indian',
    country: 'India',
    preferredLanguage: 'en',
    address: 'MG Road, Bengaluru',
    emergencyContact: 'Priya Kumar (Sister) — +91 98123 00000',
    referredBy: 'Self (Online)',
    registrationChannel: 'Self',
    withAccount: true,
    accountPassword: 'DemoPatient123!',
  },
  {
    name: 'Bakhtiyor Rahimov',
    gender: 'Male',
    dob: new Date('1960-09-15'),
    phone: '+992 901 22 33 44',
    nationality: 'Tajik',
    country: 'Tajikistan',
    preferredLanguage: 'tg',
    address: 'Ismoili Somoni 40, Dushanbe',
    emergencyContact: 'Zarina Rahimova (Daughter) — +992 901 55 66 77',
    referredBy: 'Self',
    registrationChannel: 'Reception',
    status: 'Inactive',
    withAccount: false,
  },
];

export const seedPatients = async () => {
  let created = 0;

  for (const demo of DEMO_PATIENTS) {
    const existing = await Patient.findOne({
      $or: [{ phoneNormalized: demo.phone.replace(/\D/g, '') }, { email: demo.email }],
    });
    if (existing) continue;

    const year = new Date().getFullYear();
    const seq = await nextSequence(`patient-mrn-${year}`);
    const mrn = `SH-${year}-${String(seq).padStart(6, '0')}`;

    const { withAccount, accountPassword, ...fields } = demo;
    const patient = await Patient.create({ ...fields, mrn });

    if (withAccount) {
      const passwordHash = await hashPassword(accountPassword);
      const user = await User.create({
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        role: 'patient',
        patientId: patient._id,
        passwordHash,
      });
      patient.userId = user._id;
      await patient.save();
    }

    created += 1;
  }

  logger.info(`Seeded ${created} demo patient(s) (${DEMO_PATIENTS.length - created} already present)`);
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedPatients)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Patient seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Patient seed failed');
      process.exit(1);
    });
}
