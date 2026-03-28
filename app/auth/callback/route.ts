import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')

  if (code) {
    try {
      // Create Supabase client
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

      if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error('Supabase credentials missing')
      }

      const supabase = createClient(supabaseUrl, supabaseAnonKey)

      // Exchange code for session
      const { data, error: sessionError } = await supabase.auth.exchangeCodeForSession(code)

      if (sessionError || !data.session) {
        console.error('Session exchange error:', sessionError)
        return NextResponse.redirect(new URL('/login', requestUrl.origin))
      }

      // Get the authenticated user
      const { data: { user }, error: userError } = await supabase.auth.getUser(data.session.access_token)

      if (userError || !user) {
        console.error('User fetch error:', userError)
        return NextResponse.redirect(new URL('/login', requestUrl.origin))
      }

      // Check if user profile exists
      const { data: profile } = await supabase
        .from('users')
        .select('id')
        .eq('id', user.id)
        .single()

      // Redirect based on profile status
      const redirectUrl = profile ? '/home' : '/setup-username'

      const response = NextResponse.redirect(new URL(redirectUrl, requestUrl.origin))

      // Set auth cookie if needed (done automatically by Supabase)
      return response
    } catch (error) {
      console.error('Callback error:', error)
      return NextResponse.redirect(new URL('/login', requestUrl.origin))
    }
  }

  // No code provided, redirect to login
  return NextResponse.redirect(new URL('/login', requestUrl.origin))
}

