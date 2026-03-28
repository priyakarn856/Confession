import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { confessionId } = await request.json()

    if (!confessionId) {
      return NextResponse.json(
        { error: 'Missing confession ID' },
        { status: 400 }
      )
    }

    // Get Supabase credentials
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Missing Supabase credentials' },
        { status: 500 }
      )
    }

    // Create client with anon key to verify user session
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey)

    // Get authorization header
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Missing authorization header' },
        { status: 401 }
      )
    }

    const token = authHeader.substring(7)
    
    // Verify the token and get user
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser(token)

    if (authError || !user || !user.email) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid session' },
        { status: 401 }
      )
    }

    // Check if user is in admin list (support multiple admin emails, comma-separated)
    const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || '')
      .split(',')
      .map(email => email.trim())

    if (!adminEmails.includes(user.email)) {
      return NextResponse.json(
        { error: 'Unauthorized: You do not have admin access' },
        { status: 403 }
      )
    }

    // Create Supabase client with service role key (bypasses RLS)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
      },
    })

    // Delete the confession (service role bypasses RLS)
    const { error } = await supabaseAdmin
      .from('confessions')
      .delete()
      .eq('id', confessionId)

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Admin delete error:', err)
    return NextResponse.json(
      { error: 'Failed to delete confession' },
      { status: 500 }
    )
  }
}
