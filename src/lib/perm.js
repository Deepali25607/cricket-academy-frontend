/**
 * Does the signed-in user hold any of these permissions (FR-A06)? Mirrors the API's check;
 * the server always has the final say. Super Admins hold everything.
 */
export function can(user, ...keys) {
  if (!user) return false
  if (user.role === 'super_admin') return true
  const held = user.permissions ?? []
  return keys.some((k) => held.includes(k))
}

/** Permissions that open some part of the Manage page. */
export const MANAGE_PERMS = ['players.manage', 'batches.manage', 'staff.manage', 'branches.manage', 'announcements.send']
