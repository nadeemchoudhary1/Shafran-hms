// Pharmacy inventory — batch-level stock. See blueprint §21/§30.
export const MEDICINE_CATEGORIES = ['Analgesic', 'Antibiotic', 'Antiemetic', 'Cardiac', 'Endocrine', 'Hormone Therapy', 'Antihistamine', 'Gastrointestinal']
export const SUPPLIERS = ['Tajik Pharma Distribution', 'Central Asia MedSupply', 'Dushanbe Health Logistics', 'Silk Road Pharmaceuticals']
export const STORAGE_LOCATIONS = ['Shelf A1', 'Shelf A2', 'Shelf B1', 'Shelf B2', 'Cold Storage', 'Controlled Substances Cabinet']

export const initialInventory = [
  { id: 'INV-001', medicineId: 'MED-001', medicine: 'Paracetamol', generic: 'Acetaminophen', category: 'Analgesic', batch: 'PCM-2410', expiry: '2027-03-01', supplier: 'Tajik Pharma Distribution', purchasePrice: 0.05, sellingPrice: 0.12, stock: 420, minStock: 100, location: 'Shelf A1', notes: '', lastUpdated: '2026-08-01T09:00:00Z' },
  { id: 'INV-002', medicineId: 'MED-002', medicine: 'Amoxicillin', generic: 'Amoxicillin', category: 'Antibiotic', batch: 'AMX-2401', expiry: '2026-11-15', supplier: 'Central Asia MedSupply', purchasePrice: 0.15, sellingPrice: 0.35, stock: 38, minStock: 50, location: 'Shelf A2', notes: '', lastUpdated: '2026-08-01T09:00:00Z' },
  { id: 'INV-003', medicineId: 'MED-003', medicine: 'Omeprazole', generic: 'Omeprazole', category: 'Gastrointestinal', batch: 'OMZ-2403', expiry: '2027-06-20', supplier: 'Dushanbe Health Logistics', purchasePrice: 0.10, sellingPrice: 0.25, stock: 210, minStock: 60, location: 'Shelf B1', notes: '', lastUpdated: '2026-08-01T09:00:00Z' },
  { id: 'INV-004', medicineId: 'MED-004', medicine: 'Metformin', generic: 'Metformin HCl', category: 'Endocrine', batch: 'MET-2312', expiry: '2026-09-05', supplier: 'Tajik Pharma Distribution', purchasePrice: 0.08, sellingPrice: 0.18, stock: 15, minStock: 40, location: 'Shelf B2', notes: '5 units written off — expired batch nearing end of shelf life.', lastUpdated: '2026-08-07T09:00:00Z' },
  { id: 'INV-005', medicineId: 'MED-005', medicine: 'Atorvastatin', generic: 'Atorvastatin Calcium', category: 'Cardiac', batch: 'ATV-2405', expiry: '2027-01-10', supplier: 'Central Asia MedSupply', purchasePrice: 0.20, sellingPrice: 0.45, stock: 150, minStock: 40, location: 'Shelf B1', notes: '', lastUpdated: '2026-08-01T09:00:00Z' },
  { id: 'INV-006', medicineId: 'MED-006', medicine: 'Ondansetron', generic: 'Ondansetron HCl', category: 'Antiemetic', batch: 'OND-2408', expiry: '2027-02-18', supplier: 'Silk Road Pharmaceuticals', purchasePrice: 0.30, sellingPrice: 0.65, stock: 90, minStock: 30, location: 'Shelf A1', notes: '', lastUpdated: '2026-08-11T16:00:00Z' },
  { id: 'INV-007', medicineId: 'MED-007', medicine: 'Tamoxifen', generic: 'Tamoxifen Citrate', category: 'Hormone Therapy', batch: 'TMX-2402', expiry: '2026-08-30', supplier: 'Silk Road Pharmaceuticals', purchasePrice: 0.40, sellingPrice: 0.85, stock: 60, minStock: 20, location: 'Controlled Substances Cabinet', notes: '', lastUpdated: '2026-07-27T15:30:00Z' },
  { id: 'INV-008', medicineId: 'MED-008', medicine: 'Amlodipine', generic: 'Amlodipine Besylate', category: 'Cardiac', batch: 'AML-2311', expiry: '2026-08-25', supplier: 'Central Asia MedSupply', purchasePrice: 0.12, sellingPrice: 0.28, stock: 8, minStock: 30, location: 'Shelf B2', notes: '', lastUpdated: '2026-08-01T09:00:00Z' },
  { id: 'INV-009', medicineId: 'MED-009', medicine: 'Cetirizine', generic: 'Cetirizine HCl', category: 'Antihistamine', batch: 'CTZ-2407', expiry: '2027-05-12', supplier: 'Dushanbe Health Logistics', purchasePrice: 0.06, sellingPrice: 0.15, stock: 180, minStock: 40, location: 'Shelf A2', notes: '', lastUpdated: '2026-08-01T09:00:00Z' },
  { id: 'INV-010', medicineId: 'MED-010', medicine: 'Ibuprofen', generic: 'Ibuprofen', category: 'Analgesic', batch: 'IBU-2404', expiry: '2027-04-02', supplier: 'Tajik Pharma Distribution', purchasePrice: 0.07, sellingPrice: 0.16, stock: 260, minStock: 60, location: 'Shelf A1', notes: '', lastUpdated: '2026-08-01T09:00:00Z' },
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
