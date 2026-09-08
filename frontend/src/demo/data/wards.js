// IPD ward/bed reference data — dummy layout only. See blueprint (IPD §1).
export const WARDS = [
  { id: 'WARD-ONC', name: 'Oncology Ward', rooms: ['101', '102', '103'] },
  { id: 'WARD-GEN', name: 'General Ward', rooms: ['201', '202', '203'] },
  { id: 'WARD-PED', name: 'Pediatric Ward', rooms: ['301', '302'] },
]

// Flat bed list generated from the ward/room layout above — 2 beds per room.
export const BEDS = WARDS.flatMap(w =>
  w.rooms.flatMap(room => ['A', 'B'].map(letter => ({
    id: `${w.id}-${room}${letter}`,
    wardId: w.id,
    ward: w.name,
    room,
    bed: `${room}${letter}`,
  }))))

export function bedLabel(bedId) {
  const bed = BEDS.find(b => b.id === bedId)
  return bed ? `${bed.ward} · Room ${bed.room} · Bed ${bed.bed}` : bedId
}
