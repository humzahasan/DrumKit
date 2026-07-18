// Each client is a separate Supabase project + separate deploy of this same
// codebase (see README "Reselling to multiple clients"), so their business
// name is just a build-time env var rather than a database-level tenant.
export const ORG_NAME = (import.meta.env.VITE_ORG_NAME as string | undefined)?.trim() || 'PinCheck'
