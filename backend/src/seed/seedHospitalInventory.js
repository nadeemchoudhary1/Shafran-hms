import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { HospitalInventoryItem } from '../models/HospitalInventoryItem.js';
import { seedBilling } from './seedBilling.js';
import * as hospitalInventoryService from '../services/hospitalInventoryService.js';
import { logger } from '../utils/logger.js';

const systemActor = (userId) => ({ id: String(userId), role: 'admin' });

const DEMO_ITEMS = [
  { itemName: 'Hospital Bed', itemType: 'Furniture', category: 'Ward Furniture', quantity: 20, unit: 'piece', location: 'General Ward A', department: 'Ward' },
  { itemName: 'Wheelchair', itemType: 'Equipment', category: 'Mobility Aid', quantity: 10, unit: 'piece', location: 'Store', department: 'Store' },
  { itemName: 'Office Computer', itemType: 'Asset', category: 'IT Equipment', quantity: 1, serialNumber: 'SH-PC-DEMO-0001', unit: 'piece', location: 'Reception', department: 'Reception' },
  { itemName: 'Printer', itemType: 'Asset', category: 'IT Equipment', quantity: 1, serialNumber: 'SH-PR-DEMO-0001', unit: 'piece', location: 'Administration', department: 'Administration' },
  { itemName: 'Office Chair', itemType: 'Furniture', category: 'Office Furniture', quantity: 15, unit: 'piece', location: 'Administration', department: 'Administration' },
  { itemName: 'Examination Table', itemType: 'Equipment', category: 'Clinical Equipment', quantity: 5, unit: 'piece', location: 'OPD', department: 'OPD' },
  { itemName: 'Bedsheet', itemType: 'Consumable', category: 'Linen', quantity: 200, unit: 'piece', location: 'Store', department: 'Store', minimumStock: 50 },
  { itemName: 'Blanket', itemType: 'Consumable', category: 'Linen', quantity: 100, unit: 'piece', location: 'Store', department: 'Store', minimumStock: 20 },
  { itemName: 'Cleaning Trolley', itemType: 'Equipment', category: 'Cleaning Equipment', quantity: 4, unit: 'piece', location: 'Store', department: 'Store' },
];

export const seedHospitalInventory = async () => {
  await seedBilling();

  const admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    logger.warn('No admin available — skipping hospital inventory seed');
    return;
  }

  const existing = await HospitalInventoryItem.countDocuments();
  if (existing > 0) {
    logger.info('Hospital inventory demo data already present — skipping');
    return;
  }

  const actor = systemActor(admin._id);
  const items = {};
  for (const plan of DEMO_ITEMS) {
    items[plan.itemName] = await hospitalInventoryService.createItem(plan, actor);
  }

  // A worked example touching most of the lifecycle: assign a wheelchair,
  // damage a bedsheet, send a bed for maintenance, and retire a chair —
  // so the transaction history / summary endpoints have real demo data.
  await hospitalInventoryService.assignItem(
    items.Wheelchair._id,
    { quantity: 2, toLocation: 'IPD Ward', toDepartment: 'IPD', reason: 'Demo seed assignment' },
    actor,
  );
  await hospitalInventoryService.markDamaged(
    items.Bedsheet._id,
    { quantity: 5, reason: 'Demo seed — torn during laundry' },
    actor,
  );
  await hospitalInventoryService.sendForMaintenance(
    items['Hospital Bed']._id,
    { quantity: 1, reason: 'Demo seed — squeaky wheel' },
    actor,
  );
  await hospitalInventoryService.retireItem(
    items['Office Chair']._id,
    { quantity: 1, reason: 'Demo seed — broken beyond repair' },
    actor,
  );

  logger.info('Seeded demo hospital inventory items and lifecycle transactions');
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedHospitalInventory)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Hospital inventory seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Hospital inventory seed failed');
      process.exit(1);
    });
}
