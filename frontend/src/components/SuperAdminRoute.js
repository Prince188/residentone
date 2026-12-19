import { Navigate } from "react-router-dom";
import useAuthStore from "../stores/auth.store";

/**
 * Route guard that restricts nested routes to authenticated platform `super_admin` users.
 *
 * Layout role:
 * - Wraps platform-level admin routes in the router configuration.
 * - Redirects unauthenticated visitors to `/login`, and authenticated non-super-admins to
 *   `/dashboard`, using `replace` so unauthorized URLs do not pollute browser history.
 *
 * Props:
 * - `children` (ReactNode): Super-admin route element(s) to render when authorized.
 *
 * Consumers: `src/App.js` / router definition.
 */
export default function SuperAdminRoute({ children }) {
  // Select only auth status and user record from the store to keep guard checks lightweight.
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);

  // First ensure the visitor is signed in before inspecting role privileges.
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Require the `super_admin` role; otherwise bounce regular residents/society admins back to `/dashboard`.
  if (!user?.role?.includes("super_admin")) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
