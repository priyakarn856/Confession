import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function GET(_request: NextRequest) {
  try {
    // Create Supabase client with service role key (bypasses RLS)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Missing Supabase credentials' },
        { status: 500 }
      )
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
      },
    })

    // Fetch all reports with confession data and user info
    let { data: reports, error } = await supabase
      .from('reports')
      .select(`
        *,
        confessions:confession_id(
          *,
          users:user_id(id, username, email),
          likes(*),
          comments(*, users:user_id(id, username, email))
        )
      `)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching reports:', error)
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      )
    }

    // Manually fetch reporter user info for each report
    if (reports && reports.length > 0) {
      const reporterIds = [...new Set(reports.map(r => r.user_id))]
      
      const { data: reporters } = await supabase
        .from('users')
        .select('id, username, email')
        .in('id', reporterIds)

      const reportersMap = new Map(reporters?.map(r => [r.id, r]) || [])
      
      // Add reporter info to each report
      reports = reports.map((r: any) => ({
        ...r,
        users: reportersMap.get(r.user_id) || { username: 'Unknown', email: 'N/A' }
      }))
    }

    return NextResponse.json({ reports })
  } catch (err) {
    console.error('Reports fetch error:', err)
    return NextResponse.json(
      { error: 'Failed to fetch reports' },
      { status: 400 }
    )
  }
}
