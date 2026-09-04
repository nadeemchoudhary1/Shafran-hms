// Escapes regex metacharacters so user-supplied search text can be used
// safely inside a MongoDB regex query without behaving as a regex itself
// (ReDoS / unintended pattern injection).
export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
