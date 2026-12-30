/**
 * Sidebar navigation configuration for the authenticated app shell.
 *
 * Exports two declarative menu trees consumed by the layout sidebar/drawer:
 * - `RESIDENT_NAV_SECTIONS`: default navigation for society residents and
 *   society-level members (admins, committee, etc.).
 * - `ADMIN_NAV_SECTIONS`: platform-wide navigation shown to super admins when
 *   not managing an individual society.
 *
 * Each section has a stable `id`, display `label`, and array of route `items`
 * using Material Symbol icon names. Route paths must stay aligned with the
 * `<Route>` definitions in `src/App.js`. Fine-grained role-based visibility
 * (e.g., committee/admin-only management screens) is handled elsewhere in the
 * layout or feature pages rather than duplicated here.
 */

/**
 * Navigation groups displayed for resident/society workspace users.
 * Organized into daily operations (`main`), treasury and payment flows
 * (`finances`), and personal unit/account utilities (`account`).
 */
export const RESIDENT_NAV_SECTIONS = [
  {
    id: "main",
    label: "Main",
    items: [
      { label: "Dashboard", to: "/dashboard", icon: "dashboard" },
      { label: "Community", to: "/community", icon: "forum" },
      { label: "Notices", to: "/notices", icon: "campaign" },
      { label: "Complaints", to: "/complaints", icon: "report_problem" },
      { label: "Visitors", to: "/visitors", icon: "badge" },
      { label: "Amenities", to: "/amenities", icon: "pool" },
      { label: "Documents", to: "/documents", icon: "folder_open" },
    ],
  },
  {
    // Links society financial modules; note that Collections points residents
    // directly to the payment view (`/collections/pay`) rather than management.
    id: "finances",
    label: "Finances & Treasury",
    items: [
      { label: "Maintenance Dues", to: "/maintenance", icon: "build" },
      { label: "Collections", to: "/collections/pay", icon: "handshake" },
      { label: "Donations", to: "/donations", icon: "volunteer_activism" },
      { label: "Expenses & Ledgers", to: "/expenses", icon: "payments" },
      { label: "Transfer Fees", to: "/transfer-fees", icon: "real_estate_agent" },
      { label: "Society Wallet", to: "/wallet", icon: "account_balance_wallet" },
      { label: "Bank & Settlement", to: "/society/bank-details", icon: "account_balance" },
      { label: "Verify Receipt", to: "/verify", icon: "verified" },
    ],
  },
  {
    id: "account",
    label: "Account",
    items: [
      { label: "My Unit", to: "/my-unit", icon: "home_work" },
      { label: "Vehicles", to: "/vehicles", icon: "directions_car" },
      { label: "Emergency", to: "/emergency-contacts", icon: "emergency" },
      { label: "Refer & Earn 🎁", to: "/referrals", icon: "card_giftcard" },
      { label: "Help & Support", to: "/help", icon: "help" },
    ],
  },
];

/**
 * Navigation groups displayed for platform super admins.
 * Exposes multi-society management, analytics, approvals, growth/promo tools
 * (referrals, coupons), and remote app-content controls (launcher icon, daily
 * thought, and home ads). All `/admin/*` targets are additionally gated by
 * `<SuperAdminRoute>` in `src/App.js`.
 */
export const ADMIN_NAV_SECTIONS = [
  {
    id: "main",
    label: "Main",
    items: [{ label: "Dashboard", to: "/dashboard", icon: "dashboard" }],
  },
  {
    id: "platform",
    label: "Platform",
    items: [
      { label: "Societies", to: "/admin/societies", icon: "apartment" },
      {
        label: "Maintenance Collections",
        to: "/admin/maintenance-analytics",
        icon: "payments",
      },
      {
        label: "Fund Collections",
        to: "/admin/collections-analytics",
        icon: "volunteer_activism",
      },
      {
        label: "Pending Approvals",
        to: "/admin/societies/pending",
        icon: "pending_actions",
      },
      {
        label: "User Management",
        to: "/admin/users",
        icon: "manage_accounts",
      },
      {
        label: "Referrals & Gifts 🎁",
        to: "/admin/referrals",
        icon: "card_giftcard",
      },
      {
        label: "Freelancers & Payouts",
        to: "/admin/freelancers",
        icon: "handshake",
      },
      {
        label: "Coupon Codes",
        to: "/admin/coupons",
        icon: "confirmation_number",
      },
      {
        label: "App Launcher Icon",
        to: "/admin/app-icon",
        icon: "palette",
      },
      {
        label: "Daily Hindi Thought",
        to: "/admin/daily-thought",
        icon: "auto_awesome",
      },
      {
        label: "Home Ads",
        to: "/admin/home-ads",
        icon: "campaign",
      },
    ],
  },
  {
    id: "account",
    label: "Account",
    items: [{ label: "Help & Support", to: "/help", icon: "help" }],
  },
];
