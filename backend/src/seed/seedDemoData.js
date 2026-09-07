import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedReferenceData } from './seedReferenceData.js';
import { User } from '../models/User.js';
import { Medicine } from '../models/Medicine.js';
import { HospitalInventoryItem } from '../models/HospitalInventoryItem.js';
import { BillingServiceCatalog } from '../models/BillingServiceCatalog.js';
import { LabTestCatalog } from '../models/LabTestCatalog.js';
import { RadiologyStudyCatalog } from '../models/RadiologyStudyCatalog.js';
import { Ward } from '../models/Ward.js';
import { Room } from '../models/Room.js';
import { Bed } from '../models/Bed.js';
import * as medicineService from '../services/medicineService.js';
import * as pharmacyInventoryService from '../services/pharmacyInventoryService.js';
import * as hospitalInventoryService from '../services/hospitalInventoryService.js';
import * as billingServiceCatalogService from '../services/billingServiceCatalogService.js';
import * as labTestCatalogService from '../services/labTestCatalogService.js';
import * as radiologyStudyCatalogService from '../services/radiologyStudyCatalogService.js';
import * as ipdWardService from '../services/ipdWardService.js';
import { logger } from '../utils/logger.js';

// Step — Demo/reference/master data for HMS testing (master & inventory
// data ONLY: no patients, appointments, consultations, prescriptions, lab
// orders, admissions, bills, or payments are created here — see
// seedPharmacy.js/seedIpd.js for the existing patient-dependent
// transactional demo pipeline, which this script deliberately does not
// call). Every creation goes through the same service-layer functions the
// real API routes use — never a raw Model.create() bypassing business
// logic (atomic stock guards, sequence-generated codes, audit logging).
//
// Idempotency: every section checks for an existing matching record
// (by name, code, or the service's own built-in duplicate check) before
// creating anything, and skips if found. Safe to run any number of times
// against the same database — it only ever fills in what's missing.

const systemActor = (userId) => ({ id: String(userId), role: 'admin' });

const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

// ---------------------------------------------------------------------------
// 1. Pharmacy / medicine master data
// ---------------------------------------------------------------------------

const DEMO_MEDICINES = [
  { name: 'Paracetamol', genericName: 'Paracetamol', dosageForm: 'Tablet', strength: '500mg', unit: 'tablet', category: 'Analgesic/Antipyretic', minStock: 100 },
  { name: 'Ibuprofen', genericName: 'Ibuprofen', dosageForm: 'Tablet', strength: '400mg', unit: 'tablet', category: 'NSAID', minStock: 80 },
  { name: 'Amoxicillin', genericName: 'Amoxicillin', dosageForm: 'Capsule', strength: '250mg', unit: 'capsule', category: 'Antibiotic', minStock: 60 },
  { name: 'Azithromycin', genericName: 'Azithromycin', dosageForm: 'Tablet', strength: '500mg', unit: 'tablet', category: 'Antibiotic', minStock: 40 },
  { name: 'Omeprazole', genericName: 'Omeprazole', dosageForm: 'Capsule', strength: '20mg', unit: 'capsule', category: 'Antacid (PPI)', minStock: 50 },
  { name: 'Pantoprazole', genericName: 'Pantoprazole', dosageForm: 'Tablet', strength: '40mg', unit: 'tablet', category: 'Antacid (PPI)', minStock: 40 },
  { name: 'Cetirizine', genericName: 'Cetirizine', dosageForm: 'Tablet', strength: '10mg', unit: 'tablet', category: 'Antihistamine', minStock: 60 },
  { name: 'Loratadine', genericName: 'Loratadine', dosageForm: 'Tablet', strength: '10mg', unit: 'tablet', category: 'Antihistamine', minStock: 40 },
  { name: 'Metformin', genericName: 'Metformin', dosageForm: 'Tablet', strength: '500mg', unit: 'tablet', category: 'Antidiabetic', minStock: 60 },
  { name: 'Amlodipine', genericName: 'Amlodipine', dosageForm: 'Tablet', strength: '5mg', unit: 'tablet', category: 'Antihypertensive', minStock: 50 },
  { name: 'Losartan', genericName: 'Losartan', dosageForm: 'Tablet', strength: '50mg', unit: 'tablet', category: 'Antihypertensive', minStock: 50 },
  { name: 'Atorvastatin', genericName: 'Atorvastatin', dosageForm: 'Tablet', strength: '20mg', unit: 'tablet', category: 'Lipid-lowering', minStock: 40 },
  { name: 'Diclofenac', genericName: 'Diclofenac', dosageForm: 'Tablet', strength: '50mg', unit: 'tablet', category: 'NSAID', minStock: 50 },
  { name: 'Ondansetron', genericName: 'Ondansetron', dosageForm: 'Tablet', strength: '4mg', unit: 'tablet', category: 'Antiemetic', minStock: 30 },
  { name: 'ORS', genericName: 'Oral Rehydration Salts', dosageForm: 'Sachet', strength: '', unit: 'sachet', category: 'Rehydration', minStock: 100 },
  { name: 'Vitamin B Complex', genericName: 'Vitamin B Complex', dosageForm: 'Tablet', strength: '', unit: 'tablet', category: 'Vitamin/Supplement', minStock: 60 },
  { name: 'Calcium + Vitamin D3', genericName: 'Calcium Carbonate + Cholecalciferol', dosageForm: 'Tablet', strength: '500mg+250IU', unit: 'tablet', category: 'Supplement', minStock: 60 },
  { name: 'Salbutamol', genericName: 'Salbutamol', dosageForm: 'Inhaler', strength: '100mcg', unit: 'inhaler', category: 'Bronchodilator', minStock: 20 },
  { name: 'Cefixime', genericName: 'Cefixime', dosageForm: 'Tablet', strength: '200mg', unit: 'tablet', category: 'Antibiotic', minStock: 40 },
  { name: 'Domperidone', genericName: 'Domperidone', dosageForm: 'Tablet', strength: '10mg', unit: 'tablet', category: 'Antiemetic', minStock: 40 },
  { name: 'Ibuprofen Syrup', genericName: 'Ibuprofen', dosageForm: 'Syrup', strength: '100mg/5ml', unit: 'bottle', category: 'NSAID', minStock: 20 },
  { name: 'Paracetamol Syrup', genericName: 'Paracetamol', dosageForm: 'Syrup', strength: '120mg/5ml', unit: 'bottle', category: 'Analgesic/Antipyretic', minStock: 30 },
  { name: 'Ranitidine', genericName: 'Ranitidine', dosageForm: 'Tablet', strength: '150mg', unit: 'tablet', category: 'Antacid', minStock: 30 },
  { name: 'Metronidazole', genericName: 'Metronidazole', dosageForm: 'Tablet', strength: '400mg', unit: 'tablet', category: 'Antibiotic', minStock: 40 },
  { name: 'Ciprofloxacin', genericName: 'Ciprofloxacin', dosageForm: 'Tablet', strength: '500mg', unit: 'tablet', category: 'Antibiotic', minStock: 40 },
  { name: 'Insulin Glargine', genericName: 'Insulin Glargine', dosageForm: 'Injection', strength: '100IU/ml', unit: 'vial', category: 'Antidiabetic', minStock: 10 },
  { name: 'Multivitamin Syrup', genericName: 'Multivitamin', dosageForm: 'Syrup', strength: '', unit: 'bottle', category: 'Vitamin/Supplement', minStock: 20 },
];

const seedMedicines = async (actor) => {
  const counts = { created: 0, skipped: 0 };
  const byName = {};
  for (const m of DEMO_MEDICINES) {
    try {
      byName[m.name] = await medicineService.createMedicine(m, actor);
      counts.created++;
    } catch (err) {
      if (err.statusCode === 409) {
        byName[m.name] = err.data?.candidate || (await Medicine.findOne({ name: m.name }));
        counts.skipped++;
      } else {
        throw err;
      }
    }
  }
  return { byName, counts };
};

// ---------------------------------------------------------------------------
// 2. Pharmacy inventory batches — realistic mix of Normal / Low Stock /
// Near Expiry / Expired (see pharmacyInventoryService.computeBatchStockStatus:
// expiry is checked first, then medicine-wide totalQuantity vs minStock).
// Batch numbers are prefixed DM- so they never collide with any batches
// the separate seedPharmacy.js demo pipeline may have already created for
// the same medicine names.
// ---------------------------------------------------------------------------

const BATCH_PLANS = [
  // -- Normal stock (well above minStock, far from expiry) --
  { medicine: 'Paracetamol', batchNumber: 'DM-PARA-A', qty: 400, expiry: 400, purchasePrice: 0.5, issuePrice: 1 },
  { medicine: 'Paracetamol', batchNumber: 'DM-PARA-B', qty: 200, expiry: 550, purchasePrice: 0.5, issuePrice: 1 }, // 2nd batch — FEFO demo
  { medicine: 'Ibuprofen', batchNumber: 'DM-IBU-A', qty: 250, expiry: 380, purchasePrice: 0.6, issuePrice: 1.2 },
  { medicine: 'Metformin', batchNumber: 'DM-METF-A', qty: 300, expiry: 420, purchasePrice: 0.7, issuePrice: 1.4 },
  { medicine: 'Amlodipine', batchNumber: 'DM-AMLO-A', qty: 250, expiry: 450, purchasePrice: 1, issuePrice: 2 },
  { medicine: 'Losartan', batchNumber: 'DM-LOSA-A', qty: 250, expiry: 450, purchasePrice: 1.1, issuePrice: 2.2 },
  { medicine: 'ORS', batchNumber: 'DM-ORS-A', qty: 300, expiry: 600, purchasePrice: 0.3, issuePrice: 0.6 },
  { medicine: 'ORS', batchNumber: 'DM-ORS-B', qty: 150, expiry: 700, purchasePrice: 0.3, issuePrice: 0.6 }, // 2nd batch — FEFO demo
  { medicine: 'Vitamin B Complex', batchNumber: 'DM-VITB-A', qty: 300, expiry: 500, purchasePrice: 0.4, issuePrice: 0.9 },
  { medicine: 'Calcium + Vitamin D3', batchNumber: 'DM-CAVD-A', qty: 250, expiry: 500, purchasePrice: 0.5, issuePrice: 1.1 },
  { medicine: 'Cefixime', batchNumber: 'DM-CFX-A', qty: 150, expiry: 380, purchasePrice: 2, issuePrice: 3.5 },
  { medicine: 'Ciprofloxacin', batchNumber: 'DM-CIPRO-A', qty: 200, expiry: 400, purchasePrice: 1.5, issuePrice: 3 },
  { medicine: 'Multivitamin Syrup', batchNumber: 'DM-MVSY-A', qty: 80, expiry: 450, purchasePrice: 1.2, issuePrice: 2.5 },

  // -- Low stock (below the medicine's own minStock) --
  { medicine: 'Amoxicillin', batchNumber: 'DM-AMOX-A', qty: 25, expiry: 300, purchasePrice: 1.2, issuePrice: 2 },
  { medicine: 'Cetirizine', batchNumber: 'DM-CETI-A', qty: 20, expiry: 320, purchasePrice: 0.3, issuePrice: 0.7 },
  { medicine: 'Diclofenac', batchNumber: 'DM-DICLO-A', qty: 15, expiry: 300, purchasePrice: 0.6, issuePrice: 1.2 },
  { medicine: 'Salbutamol', batchNumber: 'DM-SALB-A', qty: 6, expiry: 350, purchasePrice: 3, issuePrice: 5.5 },
  { medicine: 'Domperidone', batchNumber: 'DM-DOMP-A', qty: 12, expiry: 300, purchasePrice: 0.5, issuePrice: 1 },
  { medicine: 'Ranitidine', batchNumber: 'DM-RANI-A', qty: 10, expiry: 300, purchasePrice: 0.4, issuePrice: 0.8 },

  // -- Near expiry (within the default 90-day window, config: PHARMACY_NEAR_EXPIRY_DAYS) --
  { medicine: 'Omeprazole', batchNumber: 'DM-OMEP-A', qty: 70, expiry: 35, purchasePrice: 0.8, issuePrice: 1.5 },
  { medicine: 'Pantoprazole', batchNumber: 'DM-PANTO-A', qty: 60, expiry: 40, purchasePrice: 1, issuePrice: 1.8 },
  { medicine: 'Atorvastatin', batchNumber: 'DM-ATORVA-A', qty: 50, expiry: 25, purchasePrice: 1.5, issuePrice: 3 },
  { medicine: 'Ondansetron', batchNumber: 'DM-ONDA-A', qty: 40, expiry: 45, purchasePrice: 1, issuePrice: 2 },
  { medicine: 'Metronidazole', batchNumber: 'DM-METRO-A', qty: 60, expiry: 20, purchasePrice: 0.5, issuePrice: 1 },

  // -- Expired (already past expiry — demonstrates the pharmacy dashboard's expired-stock detection) --
  { medicine: 'Azithromycin', batchNumber: 'DM-AZITH-EXP', qty: 30, expiry: -15, purchasePrice: 2, issuePrice: 3.5 },
  { medicine: 'Azithromycin', batchNumber: 'DM-AZITH-A', qty: 60, expiry: 300, purchasePrice: 2, issuePrice: 3.5 }, // 2nd, current batch — FEFO demo
  { medicine: 'Loratadine', batchNumber: 'DM-LORA-EXP', qty: 25, expiry: -10, purchasePrice: 0.4, issuePrice: 0.9 },
  { medicine: 'Ibuprofen Syrup', batchNumber: 'DM-IBUSYR-EXP', qty: 10, expiry: -20, purchasePrice: 1.5, issuePrice: 3 },
  { medicine: 'Paracetamol Syrup', batchNumber: 'DM-PARASYR-EXP', qty: 12, expiry: -5, purchasePrice: 1.2, issuePrice: 2.5 },
  { medicine: 'Insulin Glargine', batchNumber: 'DM-INSU-EXP', qty: 5, expiry: -30, purchasePrice: 8, issuePrice: 15 },
];

const seedBatches = async (medicinesByName, actor) => {
  const counts = { created: 0, skipped: 0 };
  for (const p of BATCH_PLANS) {
    const medicine = medicinesByName[p.medicine];
    if (!medicine) continue; // shouldn't happen — every plan targets a seeded medicine

    const existing = await pharmacyInventoryService.listBatches({ medicineId: String(medicine._id), batchNumber: p.batchNumber });
    if (existing.total > 0) {
      counts.skipped++;
      continue;
    }
    await pharmacyInventoryService.addStock(
      {
        medicineId: String(medicine._id),
        batchNumber: p.batchNumber,
        expiryDate: daysFromNow(p.expiry),
        supplier: 'Demo Pharma Supplies',
        purchasePrice: p.purchasePrice,
        issuePrice: p.issuePrice,
        quantity: p.qty,
      },
      actor,
    );
    counts.created++;
  }
  return counts;
};

// ---------------------------------------------------------------------------
// 3. Hospital inventory (separate from Pharmacy — assets/consumables/
// equipment/furniture). `itemCode` is server-generated (sequence-based),
// so `itemName` is this seed's own stable idempotency key.
// ---------------------------------------------------------------------------

const DEMO_HOSPITAL_ITEMS = [
  { itemName: 'Hospital Bed (Standard)', category: 'Ward Equipment', itemType: 'Equipment', quantity: 20, unit: 'piece', department: 'General Ward', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Wheelchair', category: 'Ward Equipment', itemType: 'Equipment', quantity: 8, unit: 'piece', department: 'General', location: 'Main Store', condition: 'Good' },
  { itemName: 'Examination Table', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 6, unit: 'piece', department: 'OPD', location: 'OPD Store', condition: 'Good' },
  { itemName: 'Patient Chair', category: 'Furniture', itemType: 'Furniture', quantity: 15, unit: 'piece', department: 'OPD', location: 'OPD Store', condition: 'Good' },
  { itemName: 'Office Chair', category: 'Furniture', itemType: 'Furniture', quantity: 20, unit: 'piece', department: 'Administration', location: 'Admin Store', condition: 'Good' },
  { itemName: 'Computer (Desktop)', category: 'IT Equipment', itemType: 'Asset', quantity: 12, unit: 'piece', department: 'Administration', location: 'IT Store', condition: 'New' },
  { itemName: 'Monitor (LED)', category: 'IT Equipment', itemType: 'Asset', quantity: 12, unit: 'piece', department: 'Administration', location: 'IT Store', condition: 'New' },
  { itemName: 'BP Machine (Sphygmomanometer)', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 10, unit: 'piece', department: 'General', location: 'Main Store', condition: 'Good' },
  { itemName: 'Pulse Oximeter', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 15, unit: 'piece', department: 'General', location: 'Main Store', condition: 'Good' },
  { itemName: 'Digital Thermometer', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 20, unit: 'piece', department: 'General', location: 'Main Store', condition: 'Good' },
  { itemName: 'IV Stand', category: 'Ward Equipment', itemType: 'Equipment', quantity: 25, unit: 'piece', department: 'General Ward', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Bedside Table', category: 'Furniture', itemType: 'Furniture', quantity: 20, unit: 'piece', department: 'General Ward', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Blanket', category: 'Linen', itemType: 'Supply', quantity: 100, unit: 'piece', department: 'General Ward', location: 'Linen Store', condition: 'Good', minimumStock: 20 },
  { itemName: 'Bedsheet', category: 'Linen', itemType: 'Supply', quantity: 150, unit: 'piece', department: 'General Ward', location: 'Linen Store', condition: 'Good', minimumStock: 30 },
  { itemName: 'Pillow', category: 'Linen', itemType: 'Supply', quantity: 60, unit: 'piece', department: 'General Ward', location: 'Linen Store', condition: 'Good', minimumStock: 15 },
  { itemName: 'Curtain (Privacy)', category: 'Furniture', itemType: 'Furniture', quantity: 30, unit: 'piece', department: 'General Ward', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Filing Cabinet', category: 'Furniture', itemType: 'Furniture', quantity: 8, unit: 'piece', department: 'Administration', location: 'Admin Store', condition: 'Fair' },
  { itemName: 'Printer', category: 'IT Equipment', itemType: 'Asset', quantity: 6, unit: 'piece', department: 'Administration', location: 'IT Store', condition: 'Good' },
  { itemName: 'Desk (Office)', category: 'Furniture', itemType: 'Furniture', quantity: 15, unit: 'piece', department: 'Administration', location: 'Admin Store', condition: 'Good' },
  { itemName: 'Oxygen Cylinder', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 10, unit: 'piece', department: 'General Ward', location: 'Ward Store', condition: 'Good' },
];

// A handful of items get an extra service-layer transition after creation
// so the Hospital Inventory dashboard shows a realistic status mix —
// `status` is always derived server-side from the quantity buckets
// (never settable directly at creation), so these calls go through the
// exact same assign/maintenance/damage/retire operations the real UI uses.
const STATUS_DEMOS = [
  { itemName: 'Wheelchair', op: 'assign', quantity: 2, toDepartment: 'Nursing', reason: 'Demo seed — assigned to Nursing' },
  { itemName: 'Examination Table', op: 'maintenance', quantity: 1, reason: 'Demo seed — routine servicing' },
  { itemName: 'BP Machine (Sphygmomanometer)', op: 'damage', quantity: 1, reason: 'Demo seed — cracked display' },
  { itemName: 'Filing Cabinet', op: 'retire', quantity: 1, reason: 'Demo seed — end of life' },
];

const seedHospitalInventory = async (actor) => {
  const counts = { created: 0, skipped: 0 };
  const byName = {};
  for (const def of DEMO_HOSPITAL_ITEMS) {
    let item = await HospitalInventoryItem.findOne({ itemName: def.itemName, isActive: true });
    if (item) {
      counts.skipped++;
      byName[def.itemName] = item;
      continue;
    }
    item = await hospitalInventoryService.createItem(def, actor);
    counts.created++;
    byName[def.itemName] = item;

    const demo = STATUS_DEMOS.find((d) => d.itemName === def.itemName);
    if (demo) {
      if (demo.op === 'assign') {
        await hospitalInventoryService.assignItem(item._id, { quantity: demo.quantity, toDepartment: demo.toDepartment, reason: demo.reason }, actor);
      } else if (demo.op === 'maintenance') {
        await hospitalInventoryService.sendForMaintenance(item._id, { quantity: demo.quantity, reason: demo.reason }, actor);
      } else if (demo.op === 'damage') {
        await hospitalInventoryService.markDamaged(item._id, { quantity: demo.quantity, reason: demo.reason }, actor);
      } else if (demo.op === 'retire') {
        await hospitalInventoryService.retireItem(item._id, { quantity: demo.quantity, reason: demo.reason }, actor);
      }
    }
  }
  return counts;
};

// ---------------------------------------------------------------------------
// 4. Billing service catalog
// ---------------------------------------------------------------------------

const DEMO_SERVICES = [
  { serviceCode: 'CONSULT-GEN', name: 'General Consultation', category: 'Consultation', defaultPriceMinor: 5000 },
  { serviceCode: 'CONSULT-SPEC', name: 'Specialist Consultation', category: 'Consultation', defaultPriceMinor: 10000 },
  { serviceCode: 'CONSULT-FU', name: 'Follow-up Consultation', category: 'Consultation', defaultPriceMinor: 3000 },
  { serviceCode: 'CONSULT-EMRG', name: 'Emergency Consultation', category: 'Consultation', defaultPriceMinor: 15000 },
  { serviceCode: 'NURSING-SVC', name: 'Nursing Service', category: 'Procedure', defaultPriceMinor: 2000 },
  { serviceCode: 'OPD-REG', name: 'OPD Registration', category: 'Other', defaultPriceMinor: 1000 },
  { serviceCode: 'IPD-ADM', name: 'IPD Admission', category: 'RoomCharge', defaultPriceMinor: 20000 },
  { serviceCode: 'ROOM-CHG', name: 'Room/Bed Charge (per day)', category: 'RoomCharge', defaultPriceMinor: 5000 },
  { serviceCode: 'PROC-DRESS', name: 'Dressing', category: 'Procedure', defaultPriceMinor: 1500 },
  { serviceCode: 'PROC-INJ', name: 'Injection Administration', category: 'Procedure', defaultPriceMinor: 1000 },
  { serviceCode: 'PROC-ECG', name: 'ECG', category: 'Procedure', defaultPriceMinor: 3000 },
  { serviceCode: 'PROC-BHC', name: 'Basic Health Check', category: 'Procedure', defaultPriceMinor: 8000 },
];

const seedServiceCatalog = async (actor) => {
  const counts = { created: 0, skipped: 0 };
  for (const s of DEMO_SERVICES) {
    const existing = await BillingServiceCatalog.findOne({ serviceCode: s.serviceCode });
    if (existing) {
      counts.skipped++;
      continue;
    }
    await billingServiceCatalogService.createService(s, actor);
    counts.created++;
  }
  return counts;
};

// ---------------------------------------------------------------------------
// 5. Lab test catalog
// ---------------------------------------------------------------------------

const DEMO_LAB_TESTS = [
  { name: 'Complete Blood Count (CBC)', code: 'CBC', category: 'Hematology', specimenType: 'Blood' },
  { name: 'Hemoglobin', code: 'HB', category: 'Hematology', specimenType: 'Blood', unit: 'g/dL', referenceRange: '13-17 (M), 12-15 (F)' },
  { name: 'Blood Glucose (Fasting)', code: 'GLU-F', category: 'Biochemistry', specimenType: 'Blood', unit: 'mg/dL', referenceRange: '70-100' },
  { name: 'HbA1c', code: 'HBA1C', category: 'Biochemistry', specimenType: 'Blood', unit: '%', referenceRange: '<5.7' },
  { name: 'Lipid Profile', code: 'LIPID', category: 'Biochemistry', specimenType: 'Blood' },
  { name: 'Liver Function Test (LFT)', code: 'LFT', category: 'Biochemistry', specimenType: 'Blood' },
  { name: 'Kidney Function Test (KFT)', code: 'KFT', category: 'Biochemistry', specimenType: 'Blood' },
  { name: 'Urine Routine', code: 'URINE-R', category: 'Pathology', specimenType: 'Urine' },
  { name: 'CRP (C-Reactive Protein)', code: 'CRP', category: 'Immunology', specimenType: 'Blood' },
  { name: 'ESR', code: 'ESR', category: 'Hematology', specimenType: 'Blood', unit: 'mm/hr' },
  { name: 'TSH', code: 'TSH', category: 'Endocrinology', specimenType: 'Blood', unit: 'µIU/mL' },
  { name: 'Vitamin D (25-OH)', code: 'VITD', category: 'Biochemistry', specimenType: 'Blood', unit: 'ng/mL' },
];

const seedLabCatalog = async (actor) => {
  const counts = { created: 0, skipped: 0 };
  for (const t of DEMO_LAB_TESTS) {
    try {
      await labTestCatalogService.createTestCatalog(t, actor);
      counts.created++;
    } catch (err) {
      if (err.statusCode === 409) counts.skipped++;
      else throw err;
    }
  }
  return counts;
};

// ---------------------------------------------------------------------------
// 6. Radiology study catalog
// ---------------------------------------------------------------------------

const DEMO_RADIOLOGY_STUDIES = [
  { studyName: 'Chest X-Ray', modality: 'X-Ray', code: 'XR-CHEST' },
  { studyName: 'Abdomen X-Ray', modality: 'X-Ray', code: 'XR-ABD' },
  { studyName: 'Ultrasound Abdomen', modality: 'Ultrasound', code: 'US-ABD' },
  { studyName: 'Ultrasound Pelvis', modality: 'Ultrasound', code: 'US-PELVIS' },
  { studyName: 'CT Head', modality: 'CT', code: 'CT-HEAD' },
  { studyName: 'CT Abdomen', modality: 'CT', code: 'CT-ABD' },
  { studyName: 'MRI Brain', modality: 'MRI', code: 'MRI-BRAIN' },
  { studyName: 'MRI Spine', modality: 'MRI', code: 'MRI-SPINE' },
];

const seedRadiologyCatalog = async (actor) => {
  const counts = { created: 0, skipped: 0 };
  for (const s of DEMO_RADIOLOGY_STUDIES) {
    try {
      await radiologyStudyCatalogService.createStudyCatalog(s, actor);
      counts.created++;
    } catch (err) {
      if (err.statusCode === 409) counts.skipped++;
      else throw err;
    }
  }
  return counts;
};

// ---------------------------------------------------------------------------
// 7. Ward / Room / Bed master data. No admission/bed-assignment is ever
// created here — every bed created below is left at its default
// `Available` status.
// ---------------------------------------------------------------------------

const seedWardSetup = async (actor) => {
  const counts = { wards: 0, rooms: 0, beds: 0, skipped: 0 };

  const ensureWard = async (payload) => {
    let ward = await Ward.findOne({ name: payload.name });
    if (ward) {
      counts.skipped++;
      return ward;
    }
    ward = await ipdWardService.createWard(payload, actor);
    counts.wards++;
    return ward;
  };

  const ensureRoom = async (payload) => {
    let room = await Room.findOne({ wardId: payload.wardId, roomNumber: payload.roomNumber });
    if (room) {
      counts.skipped++;
      return room;
    }
    room = await ipdWardService.createRoom(payload, actor);
    counts.rooms++;
    return room;
  };

  const ensureBed = async (payload) => {
    let bed = await Bed.findOne({ roomId: payload.roomId, bedNumber: payload.bedNumber });
    if (bed) {
      counts.skipped++;
      return bed;
    }
    bed = await ipdWardService.createBed(payload, actor);
    counts.beds++;
    return bed;
  };

  const generalWard = await ensureWard({ name: 'General Ward', wardType: 'General', departmentCode: 'GEN', floor: '2nd Floor' });
  const privateWard = await ensureWard({ name: 'Private Ward', wardType: 'Private', departmentCode: 'PVT', floor: '3rd Floor' });
  // Reuses the existing "ICU" ward if the separate seedIpd.js pipeline
  // already created one — never creates a second ICU ward.
  const icuWard = await ensureWard({ name: 'ICU', wardType: 'ICU', departmentCode: 'ICU', floor: '4th Floor' });

  const room201 = await ensureRoom({ wardId: String(generalWard._id), roomNumber: '201', roomType: 'General' });
  const room202 = await ensureRoom({ wardId: String(generalWard._id), roomNumber: '202', roomType: 'Semi-Private' });
  const room301 = await ensureRoom({ wardId: String(privateWard._id), roomNumber: '301', roomType: 'Private' });
  const room302 = await ensureRoom({ wardId: String(privateWard._id), roomNumber: '302', roomType: 'Private' });
  // Room number distinct from seedIpd.js's "ICU-1" so both can coexist
  // safely in the same ward if that script has also been run.
  const roomIcu2 = await ensureRoom({ wardId: String(icuWard._id), roomNumber: 'ICU-2', roomType: 'ICU' });

  const bedPlans = [
    { room: room201, ward: generalWard, bedNumber: 'A' },
    { room: room201, ward: generalWard, bedNumber: 'B' },
    { room: room201, ward: generalWard, bedNumber: 'C' },
    { room: room201, ward: generalWard, bedNumber: 'D' },
    { room: room202, ward: generalWard, bedNumber: 'A' },
    { room: room202, ward: generalWard, bedNumber: 'B' },
    { room: room301, ward: privateWard, bedNumber: 'A' },
    { room: room302, ward: privateWard, bedNumber: 'A' },
    { room: roomIcu2, ward: icuWard, bedNumber: '1' },
    { room: roomIcu2, ward: icuWard, bedNumber: '2' },
  ];
  for (const p of bedPlans) {
    await ensureBed({ wardId: String(p.ward._id), roomId: String(p.room._id), bedNumber: p.bedNumber, bedType: p.ward.wardType });
  }

  return counts;
};

// ---------------------------------------------------------------------------

export const seedDemoData = async () => {
  await seedReferenceData();

  const admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    logger.warn('No admin user found — run `npm run seed:admin` first. Skipping demo data seed.');
    return;
  }
  const actor = systemActor(admin._id);

  const medicines = await seedMedicines(actor);
  const batches = await seedBatches(medicines.byName, actor);
  const hospitalInventory = await seedHospitalInventory(actor);
  const services = await seedServiceCatalog(actor);
  const labTests = await seedLabCatalog(actor);
  const radiologyStudies = await seedRadiologyCatalog(actor);
  const wards = await seedWardSetup(actor);

  logger.info(
    {
      medicines: medicines.counts,
      pharmacyBatches: batches,
      hospitalInventoryItems: hospitalInventory,
      billingServices: services,
      labTests,
      radiologyStudies,
      wardSetup: wards,
    },
    'Demo reference/master data seed complete',
  );
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedDemoData)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Demo data seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Demo data seed failed');
      process.exit(1);
    });
}
