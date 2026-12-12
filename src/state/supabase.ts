import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
export const configured = Boolean(url && key && /^https?:\/\//.test(url));
export const redirectTo = location.origin + location.pathname;

let client: Promise<SupabaseClient> | undefined;
export function supabase() {
  if (!configured) throw new Error('Supabase');
  return (client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true } }),
  ));
}
