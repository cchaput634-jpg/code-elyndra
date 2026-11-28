import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY

if (!url || !key) {
  console.warn('Supabase URL or key missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_KEY in .env.')
}

export const supabase = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder')

export const STORAGE_BUCKET = 'elyndra'
