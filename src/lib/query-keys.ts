// Key factories for React Query (admin). Every useQuery and every
// invalidateQueries prefix is built here so a key is never spelled by hand
// in two places. `xxxAll` is the prefix used to invalidate every variant.

type Id = string | number | null | undefined;

export const queryKeys = {
  adminListings: (filters: unknown) => ["adminListings", filters] as const,
  adminListingsAll: ["adminListings"] as const,
  adminBookings: (filters: unknown) => ["adminBookings", filters] as const,
  adminBookingsAll: ["adminBookings"] as const,
  adminAttention: ["adminAttention"] as const,
  adminGuests: (filters: unknown) => ["adminGuests", filters] as const,
  adminGuestsAll: ["adminGuests"] as const,
  property: (id: Id) => ["property", id] as const,
  bookingById: (bookingId: Id) => ["bookingId", bookingId] as const,
  adminKyc: (hostId: Id) => ["adminKyc", hostId] as const,
  adminKycDocuments: (hostId: Id) => ["adminKycDocuments", hostId] as const,
  siteHero: ["siteHero"] as const,
  emailControl: ["emailControl"] as const,
  // `params` is the query string without the time window (the window is added when the request is made)
  adminLogs: (kind: string, params: string) => ["adminLogs", kind, params] as const,
  adminLogsAll: ["adminLogs"] as const,
  adminLogsSummary: ["adminLogsSummary"] as const,
  logDetail: (kind: string, id: Id) => ["logDetail", kind, id] as const,
  calendarSyncOverview: ["calendarSyncOverview"] as const,
  // `identity` fingerprints the admin session (never the token itself), so
  // a different admin signing in on this tab never sees the previous name.
  adminProfile: (identity: string | null) => ["adminProfile", identity] as const,
  adminProfileAll: ["adminProfile"] as const,
};
