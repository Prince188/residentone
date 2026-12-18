import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/**
 * Resets window scroll to the top (or scrolls to a matching #hash target)
 * on route transitions, without jumping when only query parameters change.
 */
export default function ScrollToTop() {
  const { pathname, search, hash, key } = useLocation();
  const navigationType = useNavigationType();
  const prevLocationRef = useRef({ pathname, search, hash, key });

  useEffect(() => {
    const prev = prevLocationRef.current;
    prevLocationRef.current = { pathname, search, hash, key };

    if (prev.pathname === pathname && prev.hash === hash && prev.search !== search) {
      return;
    }

    if (
      prev.pathname === pathname &&
      prev.hash === hash &&
      prev.search === search &&
      navigationType !== "PUSH"
    ) {
      return;
    }

    if (hash) {
      const element = document.getElementById(hash.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }

    window.scrollTo(0, 0);
  }, [pathname, search, hash, key, navigationType]);

  return null;
}
