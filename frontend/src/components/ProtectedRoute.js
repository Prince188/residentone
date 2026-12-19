import { Navigate } from "react-router-dom";
import useAuthStore from "../stores/auth.store";

/**
 * Route guard that restricts nested routes to authenticated users.
 *
 * Layout role:
 * - Wraps authenticated route subtrees (typically `AppLayout`) in the router configuration.
 * - Redirects unauthenticated visitors to `/login` using `replace` so the protected URL is not
 *   left on top of the browser history stack.
 *
 * Props:
 * - `children` (ReactNode): Protected route element(s) to render when signed in.
 *
 * Consumers: `src/App.js` / router definition.
 */
export default function ProtectedRoute({ children }) {
  // Subscribe only to `isAuthenticated` so unrelated user profile updates don't re-render the guard.
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
