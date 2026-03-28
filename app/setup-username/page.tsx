'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { createUserProfile, checkUsernameExists, getUserProfile } from '@/lib/auth'
import { sanitizeUsername } from '@/lib/utils'

export default function SetupUsernamePage() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [error, setError] = useState('')
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser()

      if (!authUser) {
        router.push('/login')
        return
      }

      // Check if profile already exists
      const existingProfile = await getUserProfile(authUser.id)
      if (existingProfile) {
        router.push('/home')
        return
      }

      // Pre-fill with Google name
      const displayName = authUser.user_metadata?.name || authUser.email?.split('@')[0] || 'user'
      setUsername(sanitizeUsername(displayName))
      setUser(authUser)
      setLoading(false)
    }

    checkUser()
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitLoading(true)

    const sanitized = sanitizeUsername(username)

    if (!sanitized) {
      setError('Username must contain at least one letter or number')
      setSubmitLoading(false)
      return
    }

    if (sanitized.length < 3) {
      setError('Username must be at least 3 characters')
      setSubmitLoading(false)
      return
    }

    try {
      const exists = await checkUsernameExists(sanitized)
      if (exists) {
        setError('Username already taken')
        setSubmitLoading(false)
        return
      }

      const profile = await createUserProfile(
        user.id,
        user.email,
        sanitized
      )

      setSubmitLoading(false)

      if (profile) {
        router.push('/home')
      } else {
        setError('Failed to create profile. Please check console for details and ensure RLS policies are configured.')
      }
    } catch (err: any) {
      setSubmitLoading(false)
      console.error('Setup error:', err)
      setError(err.message || 'An error occurred. Please try again.')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-cream-50 via-white to-wine-50/30 dark:from-deep-blue dark:via-slate-900 dark:to-wine-900/20">
        <p className="text-deep-blue/60 dark:text-pink-300 text-sm md:text-base">Loading...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-cream-50 via-white to-wine-50/30 dark:from-deep-blue dark:via-slate-900 dark:to-wine-900/20 px-4 py-8">
      <div className="card-glass rounded-2xl shadow-xl p-6 md:p-8 w-full max-w-md border border-wine-100/50 dark:border-wine-700/50">
        <h1 className="text-3xl md:text-4xl font-bold mb-2 text-deep-blue dark:text-pink-100">
          Create Your Username
        </h1>
        <p className="text-sm md:text-base text-deep-blue/60 dark:text-pink-300/70 mb-6 md:mb-8 leading-relaxed">
          Choose a username to use on the platform
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 md:space-y-5">
          <div>
            <label className="block text-xs md:text-sm font-semibold text-deep-blue dark:text-pink-200 mb-2 uppercase tracking-wider">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="your_username"
              className="w-full px-4 md:px-5 py-3 md:py-3.5 rounded-lg md:rounded-xl border-2 border-wine-200/50 dark:border-wine-700/50 glass dark:glass-dark text-deep-blue dark:text-pink-100 placeholder-deep-blue/40 dark:placeholder-pink-300/50 focus:outline-none focus:ring-2 focus:ring-wine-500 dark:focus:ring-wine-400 text-sm md:text-base transition-all"
              disabled={submitLoading}
            />
            <p className="text-xs text-deep-blue/50 dark:text-pink-300/60 mt-1.5">
              Letters, numbers, dash and underscore only
            </p>
          </div>

          {error && (
            <div className="card-glass border-l-4 border-wine-500 bg-wine-50/50 dark:bg-wine-900/20 p-4 md:p-5">
              <p className="text-xs md:text-sm text-wine-700 dark:text-wine-300 font-medium">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={submitLoading}
            className="w-full px-6 md:px-8 py-3 md:py-3.5 rounded-full bg-gradient-to-r from-wine-700 to-pink-600 text-white font-semibold hover:shadow-lg dark:shadow-wine-700/40 transition disabled:opacity-50 disabled:cursor-not-allowed text-sm md:text-base active:scale-95"
          >
            {submitLoading ? '📍 Creating...' : '✨ Create Username'}
          </button>
        </form>
      </div>
    </div>
  )
}
