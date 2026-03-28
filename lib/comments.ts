import { supabase } from './supabase'

export async function getCommentsForConfession(confessionId: string) {
  const { data, error } = await supabase
    .from('comments')
    .select(`
      *,
      users:user_id(username, email),
      replies:comments(
        id,
        content,
        user_id,
        created_at,
        users:user_id(username, email)
      )
    `)
    .eq('confession_id', confessionId)
    .is('parent_comment_id', null)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('Error fetching comments:', error)
    return []
  }

  return data || []
}

export async function createComment(
  userId: string,
  confessionId: string,
  content: string,
  parentCommentId?: string
) {
  try {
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

    if (userData && userData.block_level >= 1) {
      return { 
        error: userData.block_level === 2 
          ? 'Your account has been permanently suspended.' 
          : 'Your account is restricted from commenting.'
      }
    }

    const { data, error } = await supabase
      .from('comments')
      .insert([{
        user_id: userId,
        confession_id: confessionId,
        content,
        parent_comment_id: parentCommentId || null,
        created_at: new Date().toISOString()
      }])
      .select(`
        *,
        users:user_id(username, email)
      `)
      .single()

    if (error) {
      console.error('Error creating comment:', error)
      return { error: error.message }
    }

    return data
  } catch (error) {
    console.error('Exception creating comment:', error)
    return { error: 'Failed to create comment' }
  }
}

export async function deleteComment(commentId: string) {
  const { error } = await supabase
    .from('comments')
    .delete()
    .eq('id', commentId)

  if (error) {
    console.error('Error deleting comment:', error)
    return false
  }

  return true
}
