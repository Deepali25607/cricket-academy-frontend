/**
 * Does the signed-in user hold any of these permissions (FR-A06)? Mirrors the API's check;
 * the server always has the final say. The academy's built-in Admin holds every permission
 * its plan includes; the server already sends that list.
 */
export function can(user, ...keys) {
  if (!user) return false
  const held = user.permissions ?? []
  return keys.some((k) => held.includes(k))
}

/** Is this feature in the academy's subscription plan? */
export const hasFeature = (user, key) => !user?.features || user.features.includes(key)

/** Permissions that open some part of the Manage page. */
export const MANAGE_PERMS = ['players.manage', 'batches.manage', 'staff.manage', 'branches.manage', 'announcements.send']

/** Permissions that open some part of the Settings page. */
export const SETTINGS_PERMS = ['settings.manage', 'roles.manage', 'backups.manage']
