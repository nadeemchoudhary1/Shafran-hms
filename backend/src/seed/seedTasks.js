import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Task } from '../models/Task.js';
import { seedHospitalInventory } from './seedHospitalInventory.js';
import * as taskService from '../services/taskService.js';
import { logger } from '../utils/logger.js';

const adminActor = (userId) => ({ id: String(userId), role: 'admin' });

const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

export const seedTasks = async () => {
  await seedHospitalInventory();

  const admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    logger.warn('No admin available — skipping task seed');
    return;
  }

  const existing = await Task.countDocuments();
  if (existing > 0) {
    logger.info('Task demo data already present — skipping');
    return;
  }

  const actor = adminActor(admin._id);
  const receptionist = await User.findOne({ role: 'receptionist' });
  const doctor = await User.findOne({ role: 'doctor' });
  const lab = await User.findOne({ role: 'lab' });
  const radiology = await User.findOne({ role: 'radiology' });
  const pharmacist = await User.findOne({ role: 'pharmacist' });
  const billing = await User.findOne({ role: 'billing' });
  const nursing = await User.findOne({ role: 'nursing' });
  const worker = await User.findOne({ role: 'worker' });

  const plans = [
    { title: 'Verify new patient documents', taskType: 'DOCUMENT_VERIFICATION', priority: 'MEDIUM', assignee: receptionist, dueInDays: 1 },
    { title: 'Review pending lab report', taskType: 'LAB_FOLLOWUP', priority: 'HIGH', assignee: doctor, dueInDays: 1 },
    { title: 'Complete pending radiology report', taskType: 'RADIOLOGY_FOLLOWUP', priority: 'HIGH', assignee: radiology, dueInDays: 2 },
    { title: 'Check low-stock medicines', taskType: 'PHARMACY', priority: 'MEDIUM', assignee: pharmacist, dueInDays: 3 },
    { title: 'Complete pending bill verification', taskType: 'BILLING', priority: 'MEDIUM', assignee: billing, dueInDays: 2 },
    { title: 'Record ward vitals for IPD patients', taskType: 'IPD', priority: 'HIGH', assignee: nursing, dueInDays: -1 }, // deliberately overdue for demo
    { title: 'Follow up with patient after discharge', taskType: 'PATIENT_FOLLOWUP', priority: 'LOW', assignee: nursing, dueInDays: 5 },
    { title: 'Transfer hospital inventory item to Ward B', taskType: 'INVENTORY', priority: 'LOW', assignee: worker, dueInDays: 4 },
    { title: 'General administrative follow-up', taskType: 'ADMINISTRATIVE', priority: 'URGENT', assignee: undefined, dueInDays: 1 }, // unassigned demo
  ];

  for (const plan of plans) {
    if (!plan.assignee && plan.title !== 'General administrative follow-up') continue; // skip if the demo role doesn't exist

    const task = await taskService.createTask(
      {
        title: plan.title,
        description: `Demo seed task (${plan.taskType})`,
        taskType: plan.taskType,
        priority: plan.priority,
        assignedTo: plan.assignee ? String(plan.assignee._id) : undefined,
        department: plan.assignee?.department,
        dueAt: daysFromNow(plan.dueInDays),
      },
      actor,
    );

    // Progress one task through the full lifecycle for demo purposes.
    if (plan.title === 'Verify new patient documents' && plan.assignee) {
      const assigneeActor = { id: String(plan.assignee._id), role: plan.assignee.role };
      await taskService.startTask(assigneeActor, task._id);
      await taskService.addComment(assigneeActor, task._id, 'Started reviewing the documents.');
    }
  }

  logger.info('Seeded demo tasks (with an assignment notification for each assigned task)');
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedTasks)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Task seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Task seed failed');
      process.exit(1);
    });
}
