import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * Side-effect-only router utility that resets window scroll to the top (or smoothly scrolls
 * to a matching `#hash` element) on route transitions, without jumping when only query
 * parameters change.
 *
 * Layout role:
 * - Renders `null` inside the `<BrowserRouter>` tree so it listens to every navigation event
 *   across both public and authenticated layouts.
 *
 * Props: None.
 * Consumers: Top-level app router (`src/App.js`).
 */
export default function ScrollToTop() {
  const { pathname, search, hash, key } = useLocation();
  const navigationType = useNavigationType();
  // Store the prior location snapshot so we can distinguish query-only updates and POP/REPLACE reloads.
  const prevLocationRef = useRef({ pathname, search, hash, key });

  // Evaluate navigation changes and decide whether to preserve scroll, scroll to a hash anchor,
  // or jump back to the top of the document.
  useEffect(() => {
    const prev = prevLocationRef.current;
    prevLocationRef.current = { pathname, search, hash, key };

    // Ignore pure query-string updates (e.g., filters, tabs, pagination) on the same path and hash.
    if (prev.pathname === pathname && prev.hash === hash && prev.search !== search) {
      return;
    }

    // Ignore identical location re-renders unless triggered by an explicit PUSH navigation.
    if (
      prev.pathname === pathname &&
      prev.hash === hash &&
      prev.search === search &&
      navigationType !== "PUSH"
    ) {
      return;
    }

    // If the destination includes a fragment identifier, scroll smoothly to that DOM element if present.
    if (hash) {
      const element = document.getElementById(hash.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }

    // Default behavior for new page visits: reset scroll position immediately to the top-left corner.
    window.scrollTo(0, 0);
  }, [pathname, search, hash, key, navigationType]);

  return null;
}
