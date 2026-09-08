let counter = 1000

export function nextId(prefix) {
  counter += 1
  return `${prefix}-${counter}`
}

export function nextMrn() {
  counter += 1
  return `SH-${String(counter).padStart(6, '0')}`
}

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}
