/**
 * @fileoverview Core society role constants and numeric precedence hierarchy.
 * Used when displaying role options or comparing relative authority levels
 * across membership records. Note: additional specialized role keys (such as
 * `wing_admin`, `manager`, and `treasurer`) live in `permissions.js`.
 */

/** Canonical ordered list of primary society roles. */
export const SOCIETY_ROLES = [
  "super_admin",
  "society_admin",
  "committee_member",
  "owner",
  "tenant",
  "staff",
  "security_guard",
];

/** Numeric authority weights for role ranking (higher value = higher privilege). */
export const ROLE_HIERARCHY = {
  super_admin: 100,
  society_admin: 80,
  committee_member: 60,
  owner: 40,
  tenant: 20,
  security_guard: 15,
  staff: 10,
};
