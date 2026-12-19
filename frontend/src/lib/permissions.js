/**
 * @fileoverview Role-based access control (RBAC) definitions and permission checks.
 * Declares all grantable society capability keys, default per-role permission sets,
 * and helpers for evaluating single roles or multi-role memberships (including
 * society-specific `customPermissions` overrides and legacy `membership.roles`).
 */

/**
 * Catalog of all society-level permissions rendered in role management UIs
 * and checked across navigation, buttons, and route guards.
 */
export const PERMISSIONS = [
  { key: "manage_committee", label: "Manage Committee", desc: "Add / remove roles", icon: "groups" },
  { key: "manage_houses", label: "Manage Houses", desc: "Assign owner / renter", icon: "home" },
  { key: "manage_maintenance", label: "Manage Maintenance", desc: "Billing & dues", icon: "request_quote" },
  { key: "manage_collections", label: "Manage Collections", desc: "Festival & occasion funds (Navratri, events, etc)", icon: "volunteer_activism" },
  { key: "collect_transfer_fees", label: "Collect Transfer Fees", desc: "Flat ownership transfer fees", icon: "swap_horiz" },
  { key: "manage_expenses", label: "Manage Expenses", desc: "Society expenses & vendor payouts", icon: "trending_down" },
  { key: "manage_wallet", label: "Society Wallet", desc: "Wallet balance & transactions", icon: "account_balance_wallet" },
  { key: "create_notice", label: "Create Notice", desc: "Publish notices", icon: "campaign" },
  { key: "manage_amenities", label: "Manage Amenities", desc: "Facility setup & rules", icon: "event_available" },
  { key: "create_poll", label: "Create Poll", desc: "Voting", icon: "how_to_vote" },
  { key: "create_survey", label: "Create Survey", desc: "Feedback", icon: "assignment" },
  { key: "manage_complaints", label: "Manage Complaints", desc: "Resolve complaints", icon: "report" },
  { key: "manage_visitors", label: "Manage Visitors", desc: "Gate & visitors", icon: "badge" },
  { key: "manage_staff", label: "Manage Staff", desc: "Add / remove guards & staff", icon: "shield_person" },
  { key: "view_financials", label: "View Financials", desc: "Reports, dues & audits", icon: "account_balance" },
  { key: "manage_documents", label: "Manage Documents", desc: "Upload bills & sheets", icon: "folder_open" },
  { key: "manage_bank_details", label: "Manage Bank Details", desc: "Society bank account & direct settlements", icon: "account_balance" },
];

/**
 * Fallback permission matrix used when a society has not configured custom
 * overrides for a role. Admins receive all permissions; guards get gate access.
 */
export const DEFAULT_ROLE_PERMISSIONS = {
  society_admin: PERMISSIONS.map((p) => p.key),
  super_admin: PERMISSIONS.map((p) => p.key),
  wing_admin: [],
  manager: [],
  treasurer: [],
  accountant: [],
  helpdesk_manager: [],
  auditor: [],
  committee_member: [],
  owner: [],
  tenant: [],
  resident: [],
  staff: [],
  security_guard: ["manage_visitors"],
  guard: ["manage_visitors"],
};

/**
 * Returns the effective permission keys for a role, preferring society-level
 * `customPermissions[role]` overrides (including explicit empty arrays) over defaults.
 */
export function getPermissionsForRole(role, customPermissions) {
  if (customPermissions && customPermissions[role]) {
    return customPermissions[role];
  }
  return DEFAULT_ROLE_PERMISSIONS[role] || [];
}

/**
 * Checks whether a single role grants a permission.
 * `society_admin` and `super_admin` unconditionally bypass permission checks.
 */
export function hasPermission(role, permission, customPermissions) {
  if (!role || !permission) return false;
  if (["society_admin", "super_admin"].includes(role)) return true;
  const perms = getPermissionsForRole(role, customPermissions);
  return perms.includes(permission);
}

/**
 * Collects a deduplicated list of all roles assigned to a membership, combining
 * the primary `role`, `additionalRoles`, and legacy `roles` array field.
 */
export function getMembershipRoles(membership) {
  if (!membership) return [];
  const primary = membership.role ? [membership.role] : [];
  const additional = Array.isArray(membership.additionalRoles) ? membership.additionalRoles : [];
  // legacy support: roles array
  const rolesArr = Array.isArray(membership.roles) ? membership.roles : [];
  return [...new Set([...primary, ...additional, ...rolesArr])];
}

/**
 * Evaluates whether any role on a membership grants the requested permission.
 * Short-circuits to true for `society_admin` and `super_admin`.
 */
export function hasPermissionForMembership(membership, permission, customPermissions) {
  const roles = getMembershipRoles(membership);
  if (roles.includes("society_admin") || roles.includes("super_admin")) return true;
  for (const r of roles) if (hasPermission(r, permission, customPermissions)) return true;
  return false;
}

/**
 * Returns true if the membership includes the `wing_admin` role (even alongside other roles).
 */
export function isWingAdmin(membership) {
  return getMembershipRoles(membership).includes("wing_admin");
}

/**
 * Returns true if the membership is a wing-scoped admin without full society/super admin rights.
 * Used to restrict views and actions to the admin's assigned wing(s).
 */
export function isPureWingAdmin(membership) {
  const roles = getMembershipRoles(membership);
  return roles.includes("wing_admin") && !roles.includes("society_admin") && !roles.includes("super_admin");
}

// Hook helper for React (pure wrapper; does not invoke React hooks internally)
export function useHasPermission(activeMembership, permission, customPermissions) {
  return hasPermissionForMembership(activeMembership, permission, customPermissions);
}
