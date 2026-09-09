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

// Master/reference data initializer for real hospital operations — not a
// demo/showcase script. Populates the catalog and starting-inventory data
// every other module depends on (medicines, pharmacy stock, hospital
// assets, billing/lab/radiology catalogs, ward/room/bed setup) as real,
// persisted MongoDB documents, through the exact same service-layer
// functions the live API routes use (never a raw Model.create() bypassing
// business logic — atomic stock guards, sequence-generated codes, audit
// logging).
//
// Deliberately does NOT create any patient-dependent transactional record
// (patients, appointments, visits, consultations, lab orders, results,
// prescriptions, medicine issues, admissions, nursing records, bills,
// payments, tasks, notifications) — those require real workflow actions
// or the separate, existing patient-dependent seed chain (seedPatients.js
// -> seedAppointments.js -> ... -> seedBilling.js) and are out of scope
// here by design.
//
// Idempotency: every section checks for an existing matching record (by
// name, code, or the service's own built-in duplicate check) before
// creating anything, and skips if found. Safe to run any number of times
// against the same database — it only ever fills in what's missing, and
// never overwrites an existing record's fields.
//
// Not run automatically on server start — invoked only via the explicit
// `npm run seed:master` command, so a normal deploy/restart never mutates
// the database.

const systemActor = (userId) => ({ id: String(userId), role: 'admin' });

const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

// ---------------------------------------------------------------------------
// 1. Pharmacy / medicine master data
// ---------------------------------------------------------------------------

const MEDICINE_MASTER_DATA = [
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
  // NDMA contamination concerns led most regulators (US FDA market
  // withdrawal request April 2020, EMA suspension, and many national
  // authorities since) to pull ranitidine from active distribution.
  // Kept in the catalog for reference/historical continuity, but seeded
  // inactive — never presented as an active, stockable hospital medicine
  // — and deliberately given no pharmacy batch below.
  { name: 'Ranitidine', genericName: 'Ranitidine', dosageForm: 'Tablet', strength: '150mg', unit: 'tablet', category: 'Antacid', minStock: 30, isActive: false },
  { name: 'Metronidazole', genericName: 'Metronidazole', dosageForm: 'Tablet', strength: '400mg', unit: 'tablet', category: 'Antibiotic', minStock: 40 },
  { name: 'Ciprofloxacin', genericName: 'Ciprofloxacin', dosageForm: 'Tablet', strength: '500mg', unit: 'tablet', category: 'Antibiotic', minStock: 40 },
  { name: 'Insulin Glargine', genericName: 'Insulin Glargine', dosageForm: 'Injection', strength: '100IU/ml', unit: 'vial', category: 'Antidiabetic', minStock: 10 },
  { name: 'Multivitamin Syrup', genericName: 'Multivitamin', dosageForm: 'Syrup', strength: '', unit: 'bottle', category: 'Vitamin/Supplement', minStock: 20 },
  { name: 'Normal Saline 0.9%', genericName: 'Sodium Chloride', dosageForm: 'IV Fluid', strength: '0.9% 500ml', unit: 'bottle', category: 'IV Fluid', minStock: 100 },
  { name: "Ringer's Lactate", genericName: "Compound Sodium Lactate", dosageForm: 'IV Fluid', strength: '500ml', unit: 'bottle', category: 'IV Fluid', minStock: 80 },
  { name: 'Adrenaline (Epinephrine)', genericName: 'Epinephrine', dosageForm: 'Injection', strength: '1mg/ml', unit: 'ampoule', category: 'Emergency Medicine', minStock: 20 },
  { name: 'Atropine Sulphate', genericName: 'Atropine', dosageForm: 'Injection', strength: '0.6mg/ml', unit: 'ampoule', category: 'Emergency Medicine', minStock: 20 },
  { name: 'Amoxicillin Pediatric Suspension', genericName: 'Amoxicillin', dosageForm: 'Suspension', strength: '125mg/5ml', unit: 'bottle', category: 'Antibiotic (Pediatric)', minStock: 25 },
];

const seedMedicines = async (actor) => {
  const counts = { created: 0, skipped: 0 };
  const byName = {};
  for (const m of MEDICINE_MASTER_DATA) {
    // Checked directly by exact name first, rather than relying solely on
    // medicineService.createMedicine()'s own duplicate guard: that guard
    // matches on name+strength+dosageForm using `strength || undefined`,
    // which does NOT match a stored empty-string strength (several
    // entries — ORS, Vitamin B Complex, Multivitamin Syrup — have
    // strength: ''), and Medicine.name has no unique index at the schema
    // level to catch it downstream either.
    const existing = await Medicine.findOne({ name: m.name });
    if (existing) {
      byName[m.name] = existing;
      counts.skipped++;
      continue;
    }
    byName[m.name] = await medicineService.createMedicine(m, actor);
    counts.created++;
  }
  return { byName, counts };
};

// ---------------------------------------------------------------------------
// 2. Pharmacy inventory batches — initial reference stock intake, spanning
// the realistic mix of Normal / Low Stock / Near Expiry / Expired every
// batch's real, backend-computed fields (expiry date, medicine-wide
// totalQuantity vs minStock) will naturally produce — never a fabricated
// status field. Batch numbers are prefixed MST- so they never collide
// with any batches the separate seedPharmacy.js patient-dependent demo
// pipeline may have already created for the same medicine names.
// ---------------------------------------------------------------------------

// Realistic, varied supplier names (free-text field on PharmacyBatch —
// there is no separate Supplier model in this schema, confirmed by
// inspection). Assigned thematically per batch below rather than a
// single repeated string, so the Inventory screen shows real variety.
const SUPPLIERS = {
  DUSHANBE: 'Dushanbe Medical Supplies',
  CENTRAL_ASIA: 'Central Asia Pharma',
  SHAFRAN_DIST: 'Shafran Medical Distribution',
  TAJIK_HEALTH: 'Tajik Health Supplies',
  GLOBAL_MEDICA: 'Global Medica',
};

const BATCH_PLANS = [
  // -- Normal stock (well above minStock, far from expiry) --
  { medicine: 'Paracetamol', batchNumber: 'MST-PARA-A', qty: 400, expiry: 400, purchasePrice: 0.5, issuePrice: 1, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Paracetamol', batchNumber: 'MST-PARA-B', qty: 200, expiry: 550, purchasePrice: 0.5, issuePrice: 1, supplier: SUPPLIERS.TAJIK_HEALTH }, // 2nd batch — FEFO
  { medicine: 'Ibuprofen', batchNumber: 'MST-IBU-A', qty: 250, expiry: 380, purchasePrice: 0.6, issuePrice: 1.2, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Metformin', batchNumber: 'MST-METF-A', qty: 300, expiry: 420, purchasePrice: 0.7, issuePrice: 1.4, supplier: SUPPLIERS.CENTRAL_ASIA },
  { medicine: 'Amlodipine', batchNumber: 'MST-AMLO-A', qty: 250, expiry: 450, purchasePrice: 1, issuePrice: 2, supplier: SUPPLIERS.CENTRAL_ASIA },
  { medicine: 'Losartan', batchNumber: 'MST-LOSA-A', qty: 250, expiry: 450, purchasePrice: 1.1, issuePrice: 2.2, supplier: SUPPLIERS.CENTRAL_ASIA },
  { medicine: 'ORS', batchNumber: 'MST-ORS-A', qty: 300, expiry: 600, purchasePrice: 0.3, issuePrice: 0.6, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'ORS', batchNumber: 'MST-ORS-B', qty: 150, expiry: 700, purchasePrice: 0.3, issuePrice: 0.6, supplier: SUPPLIERS.TAJIK_HEALTH }, // 2nd batch — FEFO
  { medicine: 'Vitamin B Complex', batchNumber: 'MST-VITB-A', qty: 300, expiry: 500, purchasePrice: 0.4, issuePrice: 0.9, supplier: SUPPLIERS.TAJIK_HEALTH },
  { medicine: 'Calcium + Vitamin D3', batchNumber: 'MST-CAVD-A', qty: 250, expiry: 500, purchasePrice: 0.5, issuePrice: 1.1, supplier: SUPPLIERS.TAJIK_HEALTH },
  { medicine: 'Cefixime', batchNumber: 'MST-CFX-A', qty: 150, expiry: 380, purchasePrice: 2, issuePrice: 3.5, supplier: SUPPLIERS.GLOBAL_MEDICA },
  { medicine: 'Ciprofloxacin', batchNumber: 'MST-CIPRO-A', qty: 200, expiry: 400, purchasePrice: 1.5, issuePrice: 3, supplier: SUPPLIERS.GLOBAL_MEDICA },
  { medicine: 'Multivitamin Syrup', batchNumber: 'MST-MVSY-A', qty: 80, expiry: 450, purchasePrice: 1.2, issuePrice: 2.5, supplier: SUPPLIERS.TAJIK_HEALTH },
  { medicine: 'Normal Saline 0.9%', batchNumber: 'MST-NS-A', qty: 500, expiry: 500, purchasePrice: 0.8, issuePrice: 1.5, supplier: SUPPLIERS.SHAFRAN_DIST },
  { medicine: "Ringer's Lactate", batchNumber: 'MST-RL-A', qty: 300, expiry: 480, purchasePrice: 0.9, issuePrice: 1.6, supplier: SUPPLIERS.SHAFRAN_DIST },
  { medicine: 'Amoxicillin Pediatric Suspension', batchNumber: 'MST-AMOXPED-A', qty: 60, expiry: 300, purchasePrice: 1.5, issuePrice: 2.8, supplier: SUPPLIERS.CENTRAL_ASIA },

  // -- Low stock (below the medicine's own minStock) --
  { medicine: 'Amoxicillin', batchNumber: 'MST-AMOX-A', qty: 25, expiry: 300, purchasePrice: 1.2, issuePrice: 2, supplier: SUPPLIERS.CENTRAL_ASIA },
  { medicine: 'Cetirizine', batchNumber: 'MST-CETI-A', qty: 20, expiry: 320, purchasePrice: 0.3, issuePrice: 0.7, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Diclofenac', batchNumber: 'MST-DICLO-A', qty: 15, expiry: 300, purchasePrice: 0.6, issuePrice: 1.2, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Salbutamol', batchNumber: 'MST-SALB-A', qty: 6, expiry: 350, purchasePrice: 3, issuePrice: 5.5, supplier: SUPPLIERS.GLOBAL_MEDICA },
  { medicine: 'Domperidone', batchNumber: 'MST-DOMP-A', qty: 12, expiry: 300, purchasePrice: 0.5, issuePrice: 1, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Adrenaline (Epinephrine)', batchNumber: 'MST-ADR-A', qty: 8, expiry: 250, purchasePrice: 4, issuePrice: 7, supplier: SUPPLIERS.SHAFRAN_DIST },

  // -- Near expiry (within the default 90-day window, config: PHARMACY_NEAR_EXPIRY_DAYS) --
  { medicine: 'Omeprazole', batchNumber: 'MST-OMEP-A', qty: 70, expiry: 35, purchasePrice: 0.8, issuePrice: 1.5, supplier: SUPPLIERS.CENTRAL_ASIA },
  { medicine: 'Pantoprazole', batchNumber: 'MST-PANTO-A', qty: 60, expiry: 40, purchasePrice: 1, issuePrice: 1.8, supplier: SUPPLIERS.CENTRAL_ASIA },
  { medicine: 'Atorvastatin', batchNumber: 'MST-ATORVA-A', qty: 50, expiry: 25, purchasePrice: 1.5, issuePrice: 3, supplier: SUPPLIERS.GLOBAL_MEDICA },
  { medicine: 'Ondansetron', batchNumber: 'MST-ONDA-A', qty: 40, expiry: 45, purchasePrice: 1, issuePrice: 2, supplier: SUPPLIERS.GLOBAL_MEDICA },
  { medicine: 'Metronidazole', batchNumber: 'MST-METRO-A', qty: 60, expiry: 20, purchasePrice: 0.5, issuePrice: 1, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Atropine Sulphate', batchNumber: 'MST-ATRO-A', qty: 15, expiry: 50, purchasePrice: 3.5, issuePrice: 6, supplier: SUPPLIERS.SHAFRAN_DIST },

  // -- Expired (already past expiry — a real supplier/reference batch can
  // legitimately start expired if it represents older existing stock
  // being catalogued, not a fabricated status) --
  { medicine: 'Azithromycin', batchNumber: 'MST-AZITH-EXP', qty: 30, expiry: -15, purchasePrice: 2, issuePrice: 3.5, supplier: SUPPLIERS.GLOBAL_MEDICA },
  { medicine: 'Azithromycin', batchNumber: 'MST-AZITH-A', qty: 60, expiry: 300, purchasePrice: 2, issuePrice: 3.5, supplier: SUPPLIERS.GLOBAL_MEDICA }, // 2nd, current batch — FEFO
  { medicine: 'Loratadine', batchNumber: 'MST-LORA-EXP', qty: 25, expiry: -10, purchasePrice: 0.4, issuePrice: 0.9, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Ibuprofen Syrup', batchNumber: 'MST-IBUSYR-EXP', qty: 10, expiry: -20, purchasePrice: 1.5, issuePrice: 3, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Paracetamol Syrup', batchNumber: 'MST-PARASYR-EXP', qty: 12, expiry: -5, purchasePrice: 1.2, issuePrice: 2.5, supplier: SUPPLIERS.DUSHANBE },
  { medicine: 'Insulin Glargine', batchNumber: 'MST-INSU-EXP', qty: 5, expiry: -30, purchasePrice: 8, issuePrice: 15, supplier: SUPPLIERS.CENTRAL_ASIA },

  // Ranitidine is deliberately given no batch — seeded inactive above,
  // never presented as stockable.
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
    // addStock() internally creates the matching PharmacyInventoryTransaction
    // (transactionType: 'STOCK_IN') as part of its own logic — no separate
    // transaction-seeding step is needed on top of this.
    await pharmacyInventoryService.addStock(
      {
        medicineId: String(medicine._id),
        batchNumber: p.batchNumber,
        expiryDate: daysFromNow(p.expiry),
        supplier: p.supplier,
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
// so `itemName` is this seed's own stable idempotency key. Every item
// starts in its natural just-created state (status derived server-side
// from quantity — 'Available' for any quantity > 0) — no assign/damage/
// maintenance/retire simulation is performed here; those only ever
// happen through real hospital transactions via the actual UI/API.
// ---------------------------------------------------------------------------

const HOSPITAL_INVENTORY_MASTER_DATA = [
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
  { itemName: 'Bedside Locker', category: 'Furniture', itemType: 'Furniture', quantity: 25, unit: 'piece', department: 'IPD', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Visitor Chair', category: 'Furniture', itemType: 'Furniture', quantity: 20, unit: 'piece', department: 'IPD', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Storage Cabinet', category: 'Furniture', itemType: 'Furniture', quantity: 10, unit: 'piece', department: 'Store Room', location: 'Store Room', condition: 'Good' },
  { itemName: 'Patient Monitor', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 8, unit: 'piece', department: 'IPD', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Infusion Pump', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 10, unit: 'piece', department: 'IPD', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Oxygen Concentrator', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 4, unit: 'piece', department: 'Emergency', location: 'Emergency Store', condition: 'Good' },
  { itemName: 'Suction Machine', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 4, unit: 'piece', department: 'Emergency', location: 'Emergency Store', condition: 'Good' },
  { itemName: 'Nebulizer', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 6, unit: 'piece', department: 'Emergency', location: 'Emergency Store', condition: 'Good' },
  { itemName: 'ECG Machine', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 3, unit: 'piece', department: 'Emergency', location: 'Emergency Store', condition: 'Good' },
  { itemName: 'Examination Lamp', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 8, unit: 'piece', department: 'OPD', location: 'OPD Store', condition: 'Good' },
  // Below its own minimumStock at creation — a real, naturally-derived
  // low-stock condition (availableQuantity <= minimumStock), not a
  // fabricated status.
  { itemName: 'Patient Gown', category: 'Linen', itemType: 'Supply', quantity: 25, unit: 'piece', department: 'IPD', location: 'Linen Store', condition: 'Good', minimumStock: 30 },
  { itemName: 'Mattress', category: 'Furniture', itemType: 'Furniture', quantity: 22, unit: 'piece', department: 'IPD', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Privacy Screen', category: 'Furniture', itemType: 'Furniture', quantity: 12, unit: 'piece', department: 'IPD', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Laptop', category: 'IT Equipment', itemType: 'Asset', quantity: 6, unit: 'piece', department: 'Administration', location: 'IT Store', condition: 'New' },
  { itemName: 'Barcode Scanner', category: 'IT Equipment', itemType: 'Asset', quantity: 2, unit: 'piece', department: 'Pharmacy', location: 'Pharmacy Store', condition: 'Good' },
  { itemName: 'Reception Desk', category: 'Furniture', itemType: 'Furniture', quantity: 3, unit: 'piece', department: 'Reception', location: 'Reception Store', condition: 'Good' },
  { itemName: 'Waiting Chair', category: 'Furniture', itemType: 'Furniture', quantity: 30, unit: 'piece', department: 'Reception', location: 'Reception Store', condition: 'Good' },
  { itemName: 'Specimen Refrigerator', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 2, unit: 'piece', department: 'Laboratory', location: 'Lab Store', condition: 'Good' },
  { itemName: 'Lead Apron', category: 'Clinical Equipment', itemType: 'Supply', quantity: 6, unit: 'piece', department: 'Radiology', location: 'Radiology Store', condition: 'Good' },
  { itemName: 'Billing Counter Desk', category: 'Furniture', itemType: 'Furniture', quantity: 2, unit: 'piece', department: 'Billing', location: 'Billing Store', condition: 'Good' },
  { itemName: 'Nurse Station Desk', category: 'Furniture', itemType: 'Furniture', quantity: 3, unit: 'piece', department: 'Nursing/Ward', location: 'Ward Store', condition: 'Good' },
  { itemName: 'Portable Ultrasound Machine', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 1, unit: 'piece', department: 'Radiology', location: 'Radiology Store', condition: 'Good' },
  { itemName: 'Defibrillator', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 1, unit: 'piece', department: 'Emergency', location: 'Emergency Store', condition: 'Good' },
  { itemName: 'Autoclave Sterilizer', category: 'Clinical Equipment', itemType: 'Equipment', quantity: 1, unit: 'piece', department: 'Laboratory', location: 'Lab Store', condition: 'Good' },
];

const seedHospitalInventory = async (actor) => {
  const counts = { created: 0, skipped: 0 };
  for (const def of HOSPITAL_INVENTORY_MASTER_DATA) {
    const item = await HospitalInventoryItem.findOne({ itemName: def.itemName, isActive: true });
    if (item) {
      counts.skipped++;
      continue;
    }
    await hospitalInventoryService.createItem(def, actor);
    counts.created++;
  }
  return counts;
};

// ---------------------------------------------------------------------------
// 4. Billing service catalog — prices only, never bills/invoices/payments.
// ---------------------------------------------------------------------------

const BILLING_SERVICE_CATALOG_DATA = [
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
  for (const s of BILLING_SERVICE_CATALOG_DATA) {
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

const LAB_TEST_CATALOG_DATA = [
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
  for (const t of LAB_TEST_CATALOG_DATA) {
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

const RADIOLOGY_STUDY_CATALOG_DATA = [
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
  for (const s of RADIOLOGY_STUDY_CATALOG_DATA) {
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
  // Reuses the existing "ICU" ward if the separate seedIpd.js
  // patient-dependent demo pipeline already created one — never creates a
  // second ICU ward.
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

export const seedMasterData = async () => {
  await seedReferenceData();

  const admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    logger.warn('No admin user found — run `npm run seed:admin` first. Skipping master data seed.');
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
    'Master/reference data seed complete',
  );
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedMasterData)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Master data seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Master data seed failed');
      process.exit(1);
    });
}
