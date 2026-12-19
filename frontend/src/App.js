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
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import queryClient from "./lib/queryClient";
import AuthProvider from "./providers/AuthProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicLayout from "./components/PublicLayout";
import AppLayout from "./components/app/AppLayout";
import LandingPage from "./features/landing/LandingPage";
import AboutPage from "./features/landing/AboutPage";
import PricingPage from "./features/landing/PricingPage";
import ContactPage from "./features/landing/ContactPage";
import FeaturesPage from "./features/landing/FeaturesPage";
import PrivacyPolicyPage from "./features/legal/PrivacyPolicyPage";
import TermsOfServicePage from "./features/legal/TermsOfServicePage";
import LoginPage from "./features/auth/LoginPage";
import RegisterPage from "./features/auth/RegisterPage";
import ForgotPasswordPage from "./features/auth/ForgotPasswordPage";
import ResetPasswordPage from "./features/auth/ResetPasswordPage";
import CreateSocietyPage from "./features/society/CreateSocietyPage";
import SuperAdminRoute from "./components/SuperAdminRoute";
import AdminSocietiesPage from "./features/admin/AdminSocietiesPage";
import PendingApprovalsPage from "./features/admin/PendingApprovalsPage";
import AdminCreateSocietyPage from "./features/admin/AdminCreateSocietyPage";
import AdminSocietyDetailPage from "./features/admin/AdminSocietyDetailPage";
import AdminAnalyticsPage from "./features/admin/AdminAnalyticsPage";
import AdminMaintenanceAnalyticsPage from "./features/admin/AdminMaintenanceAnalyticsPage";
import AdminCollectionsAnalyticsPage from "./features/admin/AdminCollectionsAnalyticsPage";
import AdminUsersPage from "./features/admin/AdminUsersPage";
import AdminReferralsPage from "./features/admin/AdminReferralsPage";
import AdminCouponsPage from "./features/admin/AdminCouponsPage";
import AdminAppIconPage from "./features/admin/AdminAppIconPage";
import AdminDailyThoughtPage from "./features/admin/AdminDailyThoughtPage";
import AdminHomeAdsPage from "./features/admin/AdminHomeAdsPage";
import DashboardPage from "./features/dashboard/DashboardPage";
import MaintenancePage from "./features/maintenance/MaintenancePage";
import MaintenanceDetailPage from "./features/maintenance/MaintenanceDetailPage";
import PayMaintenancePage from "./features/maintenance/PayMaintenancePage";
import SocietyDuesPage from "./features/maintenance/SocietyDuesPage";
import SocietyDueDetailPage from "./features/maintenance/SocietyDueDetailPage";
import MaintenanceHistoryPage from "./features/maintenance/MaintenanceHistoryPage";
import MaintenanceCycleDetailPage from "./features/maintenance/MaintenanceCycleDetailPage";
import ComplaintsPage from "./features/complaints/ComplaintsPage";
import CreateComplaintPage from "./features/complaints/CreateComplaintPage";
import ComplaintDetailPage from "./features/complaints/ComplaintDetailPage";
import VisitorsPage from "./features/visitors/VisitorsPage";
import GateTerminalPage from "./features/visitors/GateTerminalPage";
import PublicVisitorPassPage from "./features/visitors/PublicVisitorPassPage";
import NoticesPage from "./features/notices/NoticesPage";
import CreateNoticePage from "./features/notices/CreateNoticePage";
import AmenitiesPage from "./features/amenities/AmenitiesPage";
import ManageAmenitiesPage from "./features/amenities/ManageAmenitiesPage";
import AmenityHistoryPage from "./features/amenities/AmenityHistoryPage";
import AmenityBookingsPage from "./features/amenities/AmenityBookingsPage";
import ManageCommitteePage from "./features/committee/ManageCommitteePage";
import ManageStaffPage from "./features/staff/ManageStaffPage";
import FamilyMembersPage from "./features/family-members/FamilyMembersPage";
import DocumentsPage from "./features/documents/DocumentsPage";
import PollsPage from "./features/polls/PollsPage";
import CreatePollPage from "./features/polls/CreatePollPage";
import PollHistoryPage from "./features/polls/PollHistoryPage";
import DirectoryPage from "./features/directory/DirectoryPage";
import ChatPage from "./features/chat/ChatPage";
import SurveysPage from "./features/surveys/SurveysPage";
import CreateSurveyPage from "./features/surveys/CreateSurveyPage";
import SurveyDetailPage from "./features/surveys/SurveyDetailPage";
import ManageHousesPage from "./features/houses/ManageHousesPage";
import HouseDetailPage from "./features/houses/HouseDetailPage";
import HouseInvitePage from "./features/houses/HouseInvitePage";
import MyUnitPage from "./features/my-unit/MyUnitPage";
import VehiclesPage from "./features/vehicles/VehiclesPage";
import EmergencyContactsPage from "./features/emergency/EmergencyContactsPage";
import ProfilePage from "./features/profile/ProfilePage";
import SettingsPage from "./features/settings/SettingsPage";
import HelpPage from "./features/help/HelpPage";
import CollectionsPage from "./features/collections/CollectionsPage";
import CreateCollectionPage from "./features/collections/CreateCollectionPage";
import CollectionDetailPage from "./features/collections/CollectionDetailPage";
import CollectionUnitPayPage from "./features/collections/CollectionUnitPayPage";
import ManageCollectionsPage from "./features/collections/ManageCollectionsPage";
import CollectionsHistoryPage from "./features/collections/CollectionsHistoryPage";
import PayCollectionsPage from "./features/collections/PayCollectionsPage";
import ManageSocietyPage from "./features/society/ManageSocietyPage";
import SocietyBankDetailsPage from "./features/society/SocietyBankDetailsPage";
import ManageWingPage from "./features/wing/ManageWingPage";
import NotificationsPage from "./features/notifications/NotificationsPage";
import ManageExpensesPage from "./features/expenses/ManageExpensesPage";
import EventExpenseDetailsPage from "./features/expenses/EventExpenseDetailsPage";
import DonationsPage from "./features/donations/DonationsPage";
import MyDonationsPage from "./features/donations/MyDonationsPage";
import TransferFeesPage from "./features/transferFees/TransferFeesPage";
import SocietyWalletPage from "./features/wallet/SocietyWalletPage";
import VerifyReceiptPage from "./features/verify/VerifyReceiptPage";
import CommunityPage from "./features/community/CommunityPage";
import ReferralsPage from "./features/referrals/ReferralsPage";
import CreateSocietyModal from "./features/society/CreateSocietyModal";
import NotificationToastContainer from "./components/notifications/NotificationToastContainer";
import ForceChangePasswordModal from "./components/ForceChangePasswordModal";
import ServerKeepAlive from "./components/ServerKeepAlive";
import ScrollToTop from "./components/ScrollToTop";

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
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
            {/* Authenticated Society Onboarding                              */}
            {/* Requires sign-in, but stays on PublicLayout since the user    */}
            {/* may not yet belong to a society for AppLayout's sidebar.      */}
            <Route
              path="/create-society"
              element={
                <ProtectedRoute>
                  <PublicLayout>
                    <CreateSocietyPage />
                  </PublicLayout>
                </ProtectedRoute>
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

          {/* Persistent global overlays and background keep-alive helper */}
          <CreateSocietyModal />
          <NotificationToastContainer />
          <ForceChangePasswordModal />
          <ServerKeepAlive />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
