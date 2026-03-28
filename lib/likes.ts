import { supabase } from './supabase'

export async function toggleLike(userId: string, confessionId: string) {
  try {
    // Check block_level before toggling like
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('block_level')
      .eq('id', userId)
      .single()

    if (userError) {
      console.error('Error checking user block status:', userError)
      return { error: 'Failed to verify user status' }
    }

    if (userData && userData.block_level >= 1) {
      return { 
        error: userData.block_level === 2 
          ? 'Your account has been permanently suspended.' 
          : 'Your account is restricted from liking.'
      }
    }

    // Check if like exists
    const { data: existingLike, error: fetchError } = await supabase
      .from('likes')
      .select('id')
      .eq('user_id', userId)
      .eq('confession_id', confessionId)
      .maybeSingle()

    if (fetchError) {
      console.error('Error checking like:', fetchError)
      return { error: 'Failed to check like status' }
    }

    if (existingLike) {
      // Unlike
      const { error: deleteError } = await supabase
        .from('likes')
        .delete()
        .eq('id', existingLike.id)

      if (deleteError) {
        console.error('Error unliking:', deleteError)
        return { error: 'Failed to unlike' }
      }

      return { liked: false }
    } else {
      // Like
      const { error: insertError } = await supabase
        .from('likes')
        .insert([{ user_id: userId, confession_id: confessionId }])

      if (insertError) {
        console.error('Error liking:', insertError)
        return { error: 'Failed to like' }
      }

      return { liked: true }
    }
  } catch (error) {
    console.error('Exception in toggleLike:', error)
    return { error: 'An error occurred while toggling like' }
  }
}

export async function getLikeCount(confessionId: string) {
  const { count, error } = await supabase
    .from('likes')
    .select('*', { count: 'exact', head: true })
    .eq('confession_id', confessionId)

  if (error) {
    console.error('Error fetching like count:', error)
    return 0
  }

  return count || 0
}

export async function hasUserLiked(userId: string, confessionId: string) {
  try {
    const { data, error } = await supabase
      .from('likes')
      .select('id')
      .eq('user_id', userId)
      .eq('confession_id', confessionId)
      .maybeSingle()

    if (error) {
      console.error('Error checking if user liked:', error)
      return false
    }

    return !!data
  } catch (error) {
    console.error('Exception in hasUserLiked:', error)
    return false
  }
}
