/**
 * @fileoverview Shared TanStack React Query client singleton.
 * Configures conservative defaults across the app: a single retry on failure,
 * no automatic refetch when switching browser tabs, and a 30-second stale window
 * to avoid unnecessary API chatter during normal navigation.
 */

import { QueryClient } from "@tanstack/react-query";
import { attachOfflineQueryPersistence } from "./offlinePersister";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30 * 1000,
    },
  },
});

attachOfflineQueryPersistence(queryClient);

export default queryClient;
