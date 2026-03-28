import { supabase } from './supabase'

export async function reportConfession(
  confessionId: string,
  userId: string,
  reason: string
) {
  try {
    const { data, error } = await supabase
      .from('reports')
      .insert({
        confession_id: confessionId,
        user_id: userId,
        reason: reason,
        created_at: new Date().toISOString(),
      })
      .select()

    if (error) {
      console.error('Error reporting confession:', error)
      return null
    }

    return data
  } catch (err) {
    console.error('Exception reporting confession:', err)
    return null
  }
}

export async function getReports() {
  try {
    const { data, error } = await supabase
      .from('reports')
      .select('*, confessions(*)')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching reports:', error)
      return []
    }

    return data || []
  } catch (err) {
    console.error('Exception fetching reports:', err)
    return []
  }
}

export async function deleteReport(reportId: string) {
  try {
    const { error } = await supabase
      .from('reports')
      .delete()
      .eq('id', reportId)

    if (error) {
      console.error('Error deleting report:', error)
      return false
    }

    return true
  } catch (err) {
    console.error('Exception deleting report:', err)
    return false
  }
}
