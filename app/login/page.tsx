'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function LoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check if user is already logged in
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()

      if (user) {
        // User is logged in, check if they have a profile
        const { data: profile } = await supabase
          .from('users')
          .select('id')
          .eq('id', user.id)
          .single()

        if (profile) {
          router.push('/home')
        } else {
          router.push('/setup-username')
        }
        return
      }

      setLoading(false)
    }

    checkAuth()

    // Listen to auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' && session) {
          // User just signed in
          const { data: profile } = await supabase
            .from('users')
            .select('id')
            .eq('id', session.user.id)
            .single()

          if (profile) {
            router.push('/home')
          } else {
            router.push('/setup-username')
          }
        }
      }
    )

    return () => {
      if (subscription) {
        subscription.unsubscribe()
      }
    }
  }, [router])

  const handleClickLogin = async () => {
    setLoading(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    if (error) {
      console.error('Login error:', error)
      alert('Login failed: ' + error.message)
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-cream-50 via-white to-wine-50/30 dark:from-deep-blue dark:via-slate-900 dark:to-wine-900/20">
        <div className="text-center">
          <p className="text-deep-blue/60 dark:text-pink-300 text-sm md:text-base">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-cream-50 via-white to-wine-50/30 dark:from-deep-blue dark:via-slate-900 dark:to-wine-900/20 px-4">
      <div className="card-glass rounded-2xl shadow-xl p-6 md:p-8 w-full max-w-md border border-wine-100/50 dark:border-wine-700/50">
        <div className="text-center mb-6 md:mb-8">
          <h1 className="text-5xl md:text-6xl font-bold mb-3">🤫</h1>
          <h2 className="text-3xl md:text-4xl font-bold text-deep-blue dark:text-pink-100 mb-2">
            Confess
          </h2>
          <p className="text-sm md:text-base text-deep-blue/60 dark:text-pink-300/70 leading-relaxed">
            Share your secrets anonymously
          </p>
        </div>

        <button
          onClick={handleClickLogin}
          disabled={loading}
          className="w-full px-6 py-3 md:py-3.5 rounded-full bg-gradient-to-r from-wine-700 to-pink-600 text-white font-semibold hover:shadow-lg dark:shadow-wine-700/40 transition flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed text-sm md:text-base active:scale-95"
        >
          <svg className="w-5 h-5 md:w-6 md:h-6" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="currentColor"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="currentColor"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="currentColor"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          {loading ? 'Signing in...' : 'Continue with Google'}
        </button>

        <p className="text-center text-xs md:text-sm text-deep-blue/60 dark:text-pink-300/70 mt-6 md:mt-8 leading-relaxed">
          By logging in, you agree to share confessions anonymously
        </p>
      </div>
    </div>
  )
}
