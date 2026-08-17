// Pharmacy inventory — batch-level stock. See blueprint §30.
export const initialInventory = [
  { id: 'INV-001', medicineId: 'MED-001', medicine: 'Paracetamol', generic: 'Acetaminophen', batch: 'PCM-2410', expiry: '2027-03-01', stock: 420, minStock: 100 },
  { id: 'INV-002', medicineId: 'MED-002', medicine: 'Amoxicillin', generic: 'Amoxicillin', batch: 'AMX-2401', expiry: '2026-11-15', stock: 38, minStock: 50 },
  { id: 'INV-003', medicineId: 'MED-003', medicine: 'Omeprazole', generic: 'Omeprazole', batch: 'OMZ-2403', expiry: '2027-06-20', stock: 210, minStock: 60 },
  { id: 'INV-004', medicineId: 'MED-004', medicine: 'Metformin', generic: 'Metformin HCl', batch: 'MET-2312', expiry: '2026-09-05', stock: 15, minStock: 40 },
  { id: 'INV-005', medicineId: 'MED-005', medicine: 'Atorvastatin', generic: 'Atorvastatin Calcium', batch: 'ATV-2405', expiry: '2027-01-10', stock: 150, minStock: 40 },
  { id: 'INV-006', medicineId: 'MED-006', medicine: 'Ondansetron', generic: 'Ondansetron HCl', batch: 'OND-2408', expiry: '2027-02-18', stock: 90, minStock: 30 },
  { id: 'INV-007', medicineId: 'MED-007', medicine: 'Tamoxifen', generic: 'Tamoxifen Citrate', batch: 'TMX-2402', expiry: '2026-08-30', stock: 60, minStock: 20 },
  { id: 'INV-008', medicineId: 'MED-008', medicine: 'Amlodipine', generic: 'Amlodipine Besylate', batch: 'AML-2311', expiry: '2026-08-25', stock: 8, minStock: 30 },
  { id: 'INV-009', medicineId: 'MED-009', medicine: 'Cetirizine', generic: 'Cetirizine HCl', batch: 'CTZ-2407', expiry: '2027-05-12', stock: 180, minStock: 40 },
  { id: 'INV-010', medicineId: 'MED-010', medicine: 'Ibuprofen', generic: 'Ibuprofen', batch: 'IBU-2404', expiry: '2027-04-02', stock: 260, minStock: 60 },
]

export function inventoryStatus(item, todayISO) {
  const today = new Date(todayISO)
  const expiry = new Date(item.expiry)
  const daysToExpiry = Math.round((expiry - today) / 86400000)
  if (daysToExpiry <= 0) return 'Expired'
  if (daysToExpiry <= 45) return 'Near Expiry'
  if (item.stock <= item.minStock) return 'Low Stock'
  return 'Normal'
}
