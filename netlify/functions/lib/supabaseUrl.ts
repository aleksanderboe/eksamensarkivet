/** Strip /rest/v1 if copied from the Supabase REST docs by mistake. */
export function normalizeSupabaseUrl(url: string): string {
  return url.trim().replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
}
