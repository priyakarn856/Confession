import { supabase } from './supabase'

export async function getAllConfessions() {
  const { data, error } = await supabase
    .from('confessions')
    .select(`
      *,
      users:user_id(username, email),
      likes(*),
      comments(*, users:user_id(username, email))
    `)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching confessions:', error)
    return []
  }

  return data || []
}

export async function createConfession(
  userId: string,
  content: string,
  mediaUrl?: string,
  mediaType?: string
) {
  // Check block_level before creation
  const { data: userData, error: userError } = await supabase
    .from('users')
    .select('block_level')
    .eq('id', userId)
    .single()

  if (userError) {
    console.error('Error checking user block status:', userError)
    return { error: 'Failed to verify user status' }
  }

  if (userData && userData.block_level > 0) {
    return {
      error:
        userData.block_level === 2
          ? 'Your account has been permanently suspended.'
          : 'Your account is restricted from creating confessions.',
    }
  }

  const confessionData: any = {
    user_id: userId,
    content,
    created_at: new Date().toISOString(),
  }

  if (mediaUrl) {
    confessionData.media_url = mediaUrl
    confessionData.media_type = mediaType || 'image'
  }

  const { data, error } = await supabase
    .from('confessions')
    .insert([confessionData])
    .select()
    .single()

  if (error) {
    console.error('Error creating confession:', error)
    return { error: error.message }
  }

  return data
}

export async function deleteConfession(confessionId: string) {
  const { error } = await supabase
    .from('confessions')
    .delete()
    .eq('id', confessionId)

  if (error) {
    console.error('Error deleting confession:', error)
    return false
  }

  return true
}

export async function getConfessionById(id: string) {
  const { data, error } = await supabase
    .from('confessions')
    .select(`
      *,
      users:user_id(username, email),
      likes(*),
      comments(*)
    `)
    .eq('id', id)
    .single()

  if (error) {
    console.error('Error fetching confession:', error)
    return null
  }

  return data
}
