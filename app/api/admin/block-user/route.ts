import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { userId, action, level } = await request.json()

    if (!userId || !action) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, action' },
        { status: 400 }
      )
    }

    if (action === 'block' && (!level || (level !== 1 && level !== 2))) {
      return NextResponse.json(
        { error: 'Invalid block level. Must be 1 or 2.' },
        { status: 400 }
      )
    }

    // Get Supabase credentials
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      console.error('Missing Supabase credentials in environment')
      return NextResponse.json(
        { error: 'Server configuration error' },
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
      .filter(email => email.length > 0)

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
        autoRefreshToken: false,
      },
    })

    if (action === 'block') {
      // Block user at specified level
      const { error } = await supabaseAdmin
        .from('users')
        .update({ is_blocked: true, block_level: level })
        .eq('id', userId)

      if (error) {
        console.error('Block user error:', error)
        return NextResponse.json(
          { error: `Failed to block user: ${error.message}` },
          { status: 400 }
        )
      }

      return NextResponse.json({
        success: true,
        message: `User blocked successfully at Level ${level}`,
      })
    } else if (action === 'unblock') {
      // Unblock user
      const { error } = await supabaseAdmin
        .from('users')
        .update({ is_blocked: false, block_level: 0 })
        .eq('id', userId)

      if (error) {
        console.error('Unblock user error:', error)
        return NextResponse.json(
          { error: `Failed to unblock user: ${error.message}` },
          { status: 400 }
        )
      }

      return NextResponse.json({
        success: true,
        message: 'User unblocked successfully',
      })
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Must be "block" or "unblock".' },
        { status: 400 }
      )
    }
  } catch (err) {
    console.error('Block user API error:', err)
    return NextResponse.json(
      { error: `Internal server error: ${err instanceof Error ? err.message : 'Unknown error'}` },
      { status: 500 }
    )
  }
}
