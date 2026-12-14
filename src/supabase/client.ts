import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
// VITE_DEMO_MODE=true keeps the admin on built-in demo data even when the keys are filled in.
const forceDemo = import.meta.env.VITE_DEMO_MODE === 'true'

/** null = demo data. Real Supabase is used only when the keys exist and demo mode is off. */
export const supabase = url && key && !forceDemo ? createClient(url, key) : null
export const isDemo = !supabase
