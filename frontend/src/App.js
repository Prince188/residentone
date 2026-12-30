/**
 * Root application component and client-side routing table for ResidentOne.
 *
 * Provider hierarchy (outermost to innermost):
 * 1. `QueryClientProvider` — supplies the shared React Query cache (`queryClient`).
 * 2. `AuthProvider` — hydrates the user session and active society memberships,
 *    blocking route rendering behind a splash loader until ready.
 * 3. `BrowserRouter` — manages URL history and client-side navigation.
 *
 * Route groups:
 * - Public marketing, legal, and auth routes wrapped in `<PublicLayout>`.
 * - Shareable/public utility routes (house invites, receipt verification,
 *   standalone visitor pass without layout chrome).
 * - Authenticated onboarding (`/create-society`) gated by `<ProtectedRoute>`
 *   but using `<PublicLayout>` instead of the full workspace shell.
 * - Authenticated workspace routes nested inside `<ProtectedRoute><AppLayout />`
 *   covering operations, finances, community, unit settings, and `/admin/*`
 *   routes additionally restricted by `<SuperAdminRoute>`.
 * - Catch-all wildcard redirects unknown paths back to `"/"`.
 *
 * Global siblings mounted outside `<Routes>` remain active across all pages:
 * `<CreateSocietyModal>`, `<NotificationToastContainer>`,
 * `<ForceChangePasswordModal>`, and `<ServerKeepAlive>`.
 */
import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { captureReferralFromSearch } from "./lib/referralAttribution";
import { trackFreelancerEvent } from "./lib/freelancers";
import { QueryClientProvider } from "@tanstack/react-query";
import queryClient from "./lib/queryClient";
import AuthProvider from "./providers/AuthProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicLayout from "./components/PublicLayout";
import AppLayout from "./components/app/AppLayout";
import LandingPage from "./features/landing/LandingPage";
import LoginPage from "./features/auth/LoginPage";
import RegisterPage from "./features/auth/RegisterPage";
import SuperAdminRoute from "./components/SuperAdminRoute";
import CreateSocietyModal from "./features/society/CreateSocietyModal";
import NotificationToastContainer from "./components/notifications/NotificationToastContainer";
import ForceChangePasswordModal from "./components/ForceChangePasswordModal";
import ServerKeepAlive from "./components/ServerKeepAlive";
import ScrollToTop from "./components/ScrollToTop";
import ErrorBoundary from "./components/ErrorBoundary";

const AboutPage = lazy(() => import("./features/landing/AboutPage"));
const PricingPage = lazy(() => import("./features/landing/PricingPage"));
const ContactPage = lazy(() => import("./features/landing/ContactPage"));
const FeaturesPage = lazy(() => import("./features/landing/FeaturesPage"));
const PrivacyPolicyPage = lazy(() => import("./features/legal/PrivacyPolicyPage"));
const TermsOfServicePage = lazy(() => import("./features/legal/TermsOfServicePage"));
const ForgotPasswordPage = lazy(() => import("./features/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./features/auth/ResetPasswordPage"));
const CreateSocietyPage = lazy(() => import("./features/society/CreateSocietyPage"));
const AdminSocietiesPage = lazy(() => import("./features/admin/AdminSocietiesPage"));
const PendingApprovalsPage = lazy(() => import("./features/admin/PendingApprovalsPage"));
const AdminCreateSocietyPage = lazy(() => import("./features/admin/AdminCreateSocietyPage"));
const AdminSocietyDetailPage = lazy(() => import("./features/admin/AdminSocietyDetailPage"));
const AdminAnalyticsPage = lazy(() => import("./features/admin/AdminAnalyticsPage"));
const AdminMaintenanceAnalyticsPage = lazy(() => import("./features/admin/AdminMaintenanceAnalyticsPage"));
const AdminCollectionsAnalyticsPage = lazy(() => import("./features/admin/AdminCollectionsAnalyticsPage"));
const AdminUsersPage = lazy(() => import("./features/admin/AdminUsersPage"));
const AdminReferralsPage = lazy(() => import("./features/admin/AdminReferralsPage"));
const AdminFreelancersPage = lazy(() => import("./features/admin/AdminFreelancersPage"));
const AdminCouponsPage = lazy(() => import("./features/admin/AdminCouponsPage"));
const BecomeFreelancerPage = lazy(() => import("./features/freelancer/BecomeFreelancerPage"));
const FreelancerLoginPage = lazy(() => import("./features/freelancer/FreelancerLoginPage"));
const FreelancerDashboardPage = lazy(() => import("./features/freelancer/FreelancerDashboardPage"));
const AdminAppIconPage = lazy(() => import("./features/admin/AdminAppIconPage"));
const AdminDailyThoughtPage = lazy(() => import("./features/admin/AdminDailyThoughtPage"));
const AdminHomeAdsPage = lazy(() => import("./features/admin/AdminHomeAdsPage"));
const DashboardPage = lazy(() => import("./features/dashboard/DashboardPage"));
const MaintenancePage = lazy(() => import("./features/maintenance/MaintenancePage"));
const MaintenanceDetailPage = lazy(() => import("./features/maintenance/MaintenanceDetailPage"));
const PayMaintenancePage = lazy(() => import("./features/maintenance/PayMaintenancePage"));
const SocietyDuesPage = lazy(() => import("./features/maintenance/SocietyDuesPage"));
const SocietyDueDetailPage = lazy(() => import("./features/maintenance/SocietyDueDetailPage"));
const MaintenanceHistoryPage = lazy(() => import("./features/maintenance/MaintenanceHistoryPage"));
const MaintenanceCycleDetailPage = lazy(() => import("./features/maintenance/MaintenanceCycleDetailPage"));
const ComplaintsPage = lazy(() => import("./features/complaints/ComplaintsPage"));
const CreateComplaintPage = lazy(() => import("./features/complaints/CreateComplaintPage"));
const ComplaintDetailPage = lazy(() => import("./features/complaints/ComplaintDetailPage"));
const VisitorsPage = lazy(() => import("./features/visitors/VisitorsPage"));
const GateTerminalPage = lazy(() => import("./features/visitors/GateTerminalPage"));
const PublicVisitorPassPage = lazy(() => import("./features/visitors/PublicVisitorPassPage"));
const NoticesPage = lazy(() => import("./features/notices/NoticesPage"));
const CreateNoticePage = lazy(() => import("./features/notices/CreateNoticePage"));
const AmenitiesPage = lazy(() => import("./features/amenities/AmenitiesPage"));
const ManageAmenitiesPage = lazy(() => import("./features/amenities/ManageAmenitiesPage"));
const AmenityHistoryPage = lazy(() => import("./features/amenities/AmenityHistoryPage"));
const AmenityBookingsPage = lazy(() => import("./features/amenities/AmenityBookingsPage"));
const ManageCommitteePage = lazy(() => import("./features/committee/ManageCommitteePage"));
const ManageStaffPage = lazy(() => import("./features/staff/ManageStaffPage"));
const FamilyMembersPage = lazy(() => import("./features/family-members/FamilyMembersPage"));
const DocumentsPage = lazy(() => import("./features/documents/DocumentsPage"));
const PollsPage = lazy(() => import("./features/polls/PollsPage"));
const CreatePollPage = lazy(() => import("./features/polls/CreatePollPage"));
const PollHistoryPage = lazy(() => import("./features/polls/PollHistoryPage"));
const DirectoryPage = lazy(() => import("./features/directory/DirectoryPage"));
const ChatPage = lazy(() => import("./features/chat/ChatPage"));
const SurveysPage = lazy(() => import("./features/surveys/SurveysPage"));
const CreateSurveyPage = lazy(() => import("./features/surveys/CreateSurveyPage"));
const SurveyDetailPage = lazy(() => import("./features/surveys/SurveyDetailPage"));
const ManageHousesPage = lazy(() => import("./features/houses/ManageHousesPage"));
const HouseDetailPage = lazy(() => import("./features/houses/HouseDetailPage"));
const HouseInvitePage = lazy(() => import("./features/houses/HouseInvitePage"));
const MyUnitPage = lazy(() => import("./features/my-unit/MyUnitPage"));
const VehiclesPage = lazy(() => import("./features/vehicles/VehiclesPage"));
const EmergencyContactsPage = lazy(() => import("./features/emergency/EmergencyContactsPage"));
const ProfilePage = lazy(() => import("./features/profile/ProfilePage"));
const SettingsPage = lazy(() => import("./features/settings/SettingsPage"));
const HelpPage = lazy(() => import("./features/help/HelpPage"));
const CollectionsPage = lazy(() => import("./features/collections/CollectionsPage"));
const CreateCollectionPage = lazy(() => import("./features/collections/CreateCollectionPage"));
const CollectionDetailPage = lazy(() => import("./features/collections/CollectionDetailPage"));
const CollectionUnitPayPage = lazy(() => import("./features/collections/CollectionUnitPayPage"));
const ManageCollectionsPage = lazy(() => import("./features/collections/ManageCollectionsPage"));
const CollectionsHistoryPage = lazy(() => import("./features/collections/CollectionsHistoryPage"));
const PayCollectionsPage = lazy(() => import("./features/collections/PayCollectionsPage"));
const ManageSocietyPage = lazy(() => import("./features/society/ManageSocietyPage"));
const SocietyBankDetailsPage = lazy(() => import("./features/society/SocietyBankDetailsPage"));
const ManageWingPage = lazy(() => import("./features/wing/ManageWingPage"));
const NotificationsPage = lazy(() => import("./features/notifications/NotificationsPage"));
const ManageExpensesPage = lazy(() => import("./features/expenses/ManageExpensesPage"));
const EventExpenseDetailsPage = lazy(() => import("./features/expenses/EventExpenseDetailsPage"));
const DonationsPage = lazy(() => import("./features/donations/DonationsPage"));
const MyDonationsPage = lazy(() => import("./features/donations/MyDonationsPage"));
const TransferFeesPage = lazy(() => import("./features/transferFees/TransferFeesPage"));
const SocietyWalletPage = lazy(() => import("./features/wallet/SocietyWalletPage"));
const VerifyReceiptPage = lazy(() => import("./features/verify/VerifyReceiptPage"));
const CommunityPage = lazy(() => import("./features/community/CommunityPage"));
const ReferralsPage = lazy(() => import("./features/referrals/ReferralsPage"));

function ReferralTracker() {
  const location = useLocation();
  useEffect(() => {
    if (location.search) {
      const code = captureReferralFromSearch(location.search);
      if (code) {
        trackFreelancerEvent(code, "LINK_CLICK");
      }
    }
  }, [location.search]);
  return null;
}

function RouteLoaderFallback() {
  return (
    <div className="mx-auto max-w-5xl p-6 space-y-4">
      <div className="h-8 w-56 animate-pulse rounded-xl bg-surface-container-high" />
      <div className="h-32 animate-pulse rounded-2xl bg-surface-container-high" />
      <div className="h-48 animate-pulse rounded-2xl bg-surface-container-high" />
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <ReferralTracker />
          <ScrollToTop />
          <Suspense fallback={<RouteLoaderFallback />}>
            <Routes>
            {/* ------------------------------------------------------------- */}
            {/* Public Marketing, Legal & Auth Routes                         */}
            {/* Accessible without authentication; framed by PublicLayout.    */}
            {/* ------------------------------------------------------------- */}
            <Route path="/" element={<PublicLayout><LandingPage /></PublicLayout>} />
            <Route path="/about" element={<PublicLayout><AboutPage /></PublicLayout>} />
            <Route path="/pricing" element={<PublicLayout><PricingPage /></PublicLayout>} />
            <Route path="/contact" element={<PublicLayout><ContactPage /></PublicLayout>} />
            <Route path="/features" element={<PublicLayout><FeaturesPage /></PublicLayout>} />
            <Route path="/privacy" element={<PublicLayout><PrivacyPolicyPage /></PublicLayout>} />
            <Route path="/terms" element={<PublicLayout><TermsOfServicePage /></PublicLayout>} />
            <Route path="/login" element={<PublicLayout><LoginPage /></PublicLayout>} />
            <Route path="/register" element={<PublicLayout><RegisterPage /></PublicLayout>} />
            <Route path="/forgot-password" element={<PublicLayout><ForgotPasswordPage /></PublicLayout>} />
            <Route path="/reset-password" element={<PublicLayout><ResetPasswordPage /></PublicLayout>} />
            <Route path="/become-freelancer" element={<PublicLayout><BecomeFreelancerPage /></PublicLayout>} />
            <Route path="/freelancer/login" element={<PublicLayout><FreelancerLoginPage /></PublicLayout>} />
            <Route path="/freelancer/dashboard" element={<PublicLayout><FreelancerDashboardPage /></PublicLayout>} />
            {/* Society Onboarding (Publicly accessible so referral links work directly) */}
            <Route
              path="/create-society"
              element={
                <PublicLayout>
                  <CreateSocietyPage />
                </PublicLayout>
              }
            />
            {/* Public Shareable & Verification Routes                        */}
            {/* Visitor passes intentionally omit layout chrome for quick     */}
            {/* mobile/QR viewing at security gates.                          */}
            <Route path="/house-invite/:token" element={<PublicLayout><HouseInvitePage /></PublicLayout>} />
            <Route path="/visitor-pass/:id" element={<PublicVisitorPassPage />} />
            <Route path="/verify-receipt" element={<PublicLayout><VerifyReceiptPage /></PublicLayout>} />

            {/* ------------------------------------------------------------- */}
            {/* Authenticated Workspace Routes (AppLayout)                    */}
            {/* Every nested route requires an active user session via        */}
            {/* ProtectedRoute and shares the sidebar/header shell.           */}
            {/* ------------------------------------------------------------- */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              {/* Core Dashboard, Community & Utility Entry Points */}
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/community" element={<CommunityPage />} />
              <Route path="/referrals" element={<ReferralsPage />} />
              <Route path="/verify" element={<VerifyReceiptPage />} />

              {/* Houses / Units Directory */}
              <Route path="/houses" element={<ManageHousesPage />} />
              <Route path="/houses/:unitId" element={<HouseDetailPage />} />

              {/* Maintenance Billing & Society Dues Tracking */}
              <Route path="/maintenance" element={<MaintenancePage />} />
              <Route path="/maintenance/:unitId" element={<MaintenanceDetailPage />} />
              <Route path="/maintenance/:unitId/pay" element={<PayMaintenancePage />} />
              <Route path="/dues" element={<SocietyDuesPage />} />
              <Route path="/dues/history" element={<MaintenanceHistoryPage />} />
              <Route path="/dues/cycles/:cycleId" element={<MaintenanceCycleDetailPage />} />
              <Route path="/dues/:unitId" element={<SocietyDueDetailPage />} />

              {/* Complaints, Helpdesk & Gate Visitor Operations */}
              {/* `/guard` aliases `/visitors/terminal` for security kiosks. */}
              <Route path="/complaints" element={<ComplaintsPage />} />
              <Route path="/complaints/new" element={<CreateComplaintPage />} />
              <Route path="/complaints/:id" element={<ComplaintDetailPage />} />
              <Route path="/visitors" element={<VisitorsPage />} />
              <Route path="/visitors/terminal" element={<GateTerminalPage />} />
              <Route path="/guard" element={<GateTerminalPage />} />

              {/* Notices & Amenity Booking */}
              <Route path="/notices" element={<NoticesPage />} />
              <Route path="/notices/new" element={<CreateNoticePage />} />
              <Route path="/amenities" element={<AmenitiesPage />} />
              <Route path="/amenities/manage" element={<ManageAmenitiesPage />} />
              <Route path="/amenities/bookings" element={<AmenityBookingsPage />} />
              <Route path="/amenities/history" element={<AmenityHistoryPage />} />

              {/* Governance, Staff, Residents & Documents */}
              {/* `/staff/manage` aliases `/staff` to support legacy links. */}
              <Route path="/committee" element={<ManageCommitteePage />} />
              <Route path="/staff" element={<ManageStaffPage />} />
              <Route path="/staff/manage" element={<ManageStaffPage />} />
              <Route path="/family-members" element={<FamilyMembersPage />} />
              <Route path="/documents" element={<DocumentsPage />} />

              {/* Engagement: Polls, Directory, Chat & Surveys */}
              <Route path="/polls" element={<PollsPage />} />
              <Route path="/polls/new" element={<CreatePollPage />} />
              <Route path="/polls/history" element={<PollHistoryPage />} />
              <Route path="/directory" element={<DirectoryPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/surveys" element={<SurveysPage />} />
              <Route path="/surveys/new" element={<CreateSurveyPage />} />
              <Route path="/surveys/:id" element={<SurveyDetailPage />} />

              {/* Special Fund Collections, Society & Wing Configuration */}
              <Route path="/collections" element={<CollectionsPage />} />
              <Route path="/collections/manage" element={<ManageCollectionsPage />} />
              <Route path="/collections/history" element={<CollectionsHistoryPage />} />
              <Route path="/collections/pay" element={<PayCollectionsPage />} />
              <Route path="/society/manage" element={<ManageSocietyPage />} />
              <Route path="/society/bank-details" element={<SocietyBankDetailsPage />} />
              <Route path="/wing/manage" element={<ManageWingPage />} />
              <Route path="/collections/new" element={<CreateCollectionPage />} />
              <Route path="/collections/:id" element={<CollectionDetailPage />} />
              <Route path="/collections/:id/units/:unitId" element={<CollectionUnitPayPage />} />

              {/* Personal Unit, Assets, Treasury & Financial Ledgers */}
              <Route path="/vehicles" element={<VehiclesPage />} />
              <Route path="/my-unit" element={<MyUnitPage />} />
              <Route path="/expenses" element={<ManageExpensesPage />} />
              <Route path="/expenses/events/:eventId" element={<EventExpenseDetailsPage />} />
              <Route path="/donations" element={<DonationsPage />} />
              <Route path="/donations/my" element={<MyDonationsPage />} />
              <Route path="/transfer-fees" element={<TransferFeesPage />} />
              <Route path="/wallet" element={<SocietyWalletPage />} />

              {/* Emergency Info, Profile, Notifications & Account Support */}
              <Route path="/emergency-contacts" element={<EmergencyContactsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/help" element={<HelpPage />} />

              {/* ----------------------------------------------------------- */}
              {/* Platform Super Admin Routes                                 */}
              {/* Double-gated by ProtectedRoute + SuperAdminRoute for        */}
              {/* multi-society management, analytics, and app configuration. */}
              {/* ----------------------------------------------------------- */}
              <Route
                path="/admin/societies"
                element={<SuperAdminRoute><AdminSocietiesPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/societies/pending"
                element={<SuperAdminRoute><PendingApprovalsPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/societies/new"
                element={<SuperAdminRoute><AdminCreateSocietyPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/societies/:id"
                element={<SuperAdminRoute><AdminSocietyDetailPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/analytics"
                element={<SuperAdminRoute><AdminAnalyticsPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/maintenance-analytics"
                element={<SuperAdminRoute><AdminMaintenanceAnalyticsPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/collections-analytics"
                element={<SuperAdminRoute><AdminCollectionsAnalyticsPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/users"
                element={<SuperAdminRoute><AdminUsersPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/referrals"
                element={<SuperAdminRoute><AdminReferralsPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/freelancers"
                element={<SuperAdminRoute><AdminFreelancersPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/coupons"
                element={<SuperAdminRoute><AdminCouponsPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/app-icon"
                element={<SuperAdminRoute><AdminAppIconPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/daily-thought"
                element={<SuperAdminRoute><AdminDailyThoughtPage /></SuperAdminRoute>}
              />
              <Route
                path="/admin/home-ads"
                element={<SuperAdminRoute><AdminHomeAdsPage /></SuperAdminRoute>}
              />
            </Route>
            {/* Fallback redirect for any unmatched URL path */}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>

          {/* Persistent global overlays and background keep-alive helper */}
          <CreateSocietyModal />
          <NotificationToastContainer />
          <ForceChangePasswordModal />
          <ServerKeepAlive />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
