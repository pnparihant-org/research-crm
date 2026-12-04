// Enable/disable helpers shared across models (User, Client, ClientCategory).
// Legacy documents have no isActive field — only an explicit `false` means disabled,
// so every existing record stays enabled without a migration.

export function isActiveDoc(doc: { isActive?: boolean | null } | null | undefined): boolean {
  return doc?.isActive !== false;
}

/** Mongo filter matching active docs, including legacy docs without the field. */
export const ACTIVE_FILTER = { isActive: { $ne: false } };
