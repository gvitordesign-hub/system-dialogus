import { createClient } from '@/lib/supabase/server'

/**
 * Checks if the current authenticated user is a Super Admin.
 * Works seamlessly with both Supabase mock-mode and real DB schemas.
 */
export async function checkSuperAdmin(): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false

    const { data: profile } = await supabase
      .from('profiles')
      .select('is_super_admin')
      .eq('user_id', user.id)
      .single()

    return !!profile?.is_super_admin
  } catch (error) {
    console.error('Error checking super admin status:', error)
    return false
  }
}
