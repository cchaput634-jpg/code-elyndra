import { createClient } from '@supabase/supabase-js'

// Publishable key: designed to be exposed client-side. All access is
// restricted by RLS policies on the Supabase side, not by hiding this key.
const SUPABASE_URL = 'https://cnvturhfhcjfxnblzdrw.supabase.co'
const SUPABASE_KEY = 'sb_publishable_oiZmmtVo_eHXTcwb1VsKQQ_Y0T6YaTg'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

export const STORAGE_BUCKET = 'elyndra'
