import { supabase } from './supabase'

export async function getUser() {
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function getUserProfile(userId: string) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single()

  if (error) {
    console.error('Error fetching user profile:', error)
    return null
  }

  return data
}

export async function createUserProfile(
  userId: string,
  email: string,
  username: string
) {
  try {
    const { data, error } = await supabase
      .from('users')
      .insert([{ id: userId, email, username, created_at: new Date().toISOString() }])
      .select()
      .single()

    if (error) {
      console.error('Error creating user profile:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint
      })
      
      // Check if it's an RLS error
      if (error.code === '42501') {
        throw new Error('Database permission error. Please contact support or try again.')
      }
      
      return null
    }

    return data
  } catch (error) {
    console.error('Exception creating profile:', error)
    return null
  }
}

export async function updateUsername(userId: string, username: string) {
  const { data, error } = await supabase
    .from('users')
    .update({ username })
    .eq('id', userId)
    .select()
    .single()

  if (error) {
    console.error('Error updating username:', error)
    return null
  }

  return data
}

export async function checkUsernameExists(username: string) {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id')
      .eq('username', username)
      .maybeSingle()

    if (error) {
      console.error('Error checking username:', error)
      return false
    }

    return !!data
  } catch (error) {
    console.error('Username check error:', error)
    return false
  }
}
