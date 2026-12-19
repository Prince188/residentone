/**
 * Hook for clearing "new / unseen" dashboard badges when a user visits a page.
 *
 * Data flow:
 * 1. Accepts one or more backend feature keys (e.g., `"notices"`) or frontend
 *    route paths (e.g., `"/notices"`).
 * 2. Translates route paths to feature keys using `PATH_TO_FEATURE`, falling
 *    back to the trimmed raw string when no mapping exists.
 * 3. Calls `markSeen` (single key) or `markSeenBulk` (multiple keys) and
 *    invalidates the React Query `["dashboard-badges"]` cache so the badge
 *    disappears the next time the dashboard renders.
 *
 * Edge cases:
 * - Clearing badges is strictly best-effort; network or API errors are
 *   swallowed silently so a tracking failure never breaks page rendering.
 * - Uses `JSON.stringify(featureOrPath)` in the dependency array so callers
 *   can pass inline array literals without re-firing on every render.
 */
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { markSeen, markSeenBulk, PATH_TO_FEATURE } from "../lib/dashboard";

/**
 * Call this hook inside a page to mark its badge as seen on mount.
 * After visiting the page, the dashboard badge disappears.
 * @param {string|string[]} featureOrPath - feature key(s) or route path(s) like "/notices"
 */
export default function useBadgeSeen(featureOrPath) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!featureOrPath) return;
    const rawList = Array.isArray(featureOrPath) ? featureOrPath : [featureOrPath];
    // Normalize each entry through PATH_TO_FEATURE if it matches a known route,
    // dropping empty/falsy values before hitting the API.
    const features = rawList
      .map((v) => {
        if (!v) return null;
        const key = String(v).trim();
        if (PATH_TO_FEATURE[key]) return PATH_TO_FEATURE[key];
        return key;
      })
      .filter(Boolean);

    if (features.length === 0) return;

    // Prefer the single-item endpoint when only one feature is cleared;
    // otherwise batch into one bulk request to minimize network chatter.
    const doMark = async () => {
      try {
        if (features.length === 1) await markSeen(features[0]);
        else await markSeenBulk(features);
        // Invalidate dashboard badges so badge gone on next dashboard visit
        queryClient.invalidateQueries({ queryKey: ["dashboard-badges"] });
      } catch (_) {
        // silent - badge clear is best effort
      }
    };
    doMark();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(featureOrPath)]);
}
