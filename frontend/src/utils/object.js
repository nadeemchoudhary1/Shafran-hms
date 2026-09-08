// Optional form fields (email, whatsapp, nationality, ...) start as ''
// in React form state, but the backend's zod schemas validate optional
// string fields with format constraints (email, phone regex) — an empty
// string fails `.email().optional()` where `undefined` would pass. Strip
// blanks before sending so "the user left this optional field empty"
// reaches the API as "field omitted", not "field is an empty string".
export function omitEmpty(obj) {
  const out = {}
  for (const [key, value] of Object.entries(obj)) {
    if (value !== '' && value !== null && value !== undefined) out[key] = value
  }
  return out
}
