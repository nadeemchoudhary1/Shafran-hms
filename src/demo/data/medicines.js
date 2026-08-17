// Pharmacy catalog — generic medicine reference list.
export const medicineCatalog = [
  { id: 'MED-001', name: 'Paracetamol', generic: 'Acetaminophen' },
  { id: 'MED-002', name: 'Amoxicillin', generic: 'Amoxicillin' },
  { id: 'MED-003', name: 'Omeprazole', generic: 'Omeprazole' },
  { id: 'MED-004', name: 'Metformin', generic: 'Metformin HCl' },
  { id: 'MED-005', name: 'Atorvastatin', generic: 'Atorvastatin Calcium' },
  { id: 'MED-006', name: 'Ondansetron', generic: 'Ondansetron HCl' },
  { id: 'MED-007', name: 'Tamoxifen', generic: 'Tamoxifen Citrate' },
  { id: 'MED-008', name: 'Amlodipine', generic: 'Amlodipine Besylate' },
  { id: 'MED-009', name: 'Cetirizine', generic: 'Cetirizine HCl' },
  { id: 'MED-010', name: 'Ibuprofen', generic: 'Ibuprofen' },
]

export function findMedicine(id) {
  return medicineCatalog.find(m => m.id === id)
}
