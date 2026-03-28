'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { getAllConfessions } from '@/lib/confessions'
import { ConfessionCard } from '@/components/ConfessionCard'
import { CreateConfessionModal } from '@/components/CreateConfessionModal'
import { deleteConfession } from '@/lib/confessions'
import { getUserProfile } from '@/lib/auth'
import type { User } from '@supabase/supabase-js'

interface Confession {
  id: string
  content: string
  user_id: string
  created_at: string
  media_url?: string
  media_type?: 'image' | 'video'
  users: { username: string; email: string }
  likes: { count: number }[]
  comments: { count: number }[]
}

type SortType = 'newest' | 'trending' | 'commented'

export default function HomePage() {
  const router = useRouter()
  const [confessions, setConfessions] = useState<Confession[]>([])
  const [sortedConfessions, setSortedConfessions] = useState<Confession[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [userBlockLevel, setUserBlockLevel] = useState(0)
  const [loading, setLoading] = useState(true)
  const [sortType, setSortType] = useState<SortType>('newest')
  const [showCreateModal, setShowCreateModal] = useState(false)

  useEffect(() => {
    const initPage = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser()

      if (!authUser) {
        router.push('/login')
        return
      }

      // Check if user has a profile
      const profile = await getUserProfile(authUser.id)
      if (!profile) {
        router.push('/setup-username')
        return
      }

      setUser(authUser)
      setUserBlockLevel(profile.block_level || 0)

      // If user is Level 2 blocked, don't fetch confessions
      if (profile.block_level === 2) {
        setLoading(false)
        return
      }

      // Fetch confessions
      const data = await getAllConfessions()
      const confessionsData = data as Confession[]
      setConfessions(confessionsData)
      applySorting(confessionsData, 'newest')
      setLoading(false)
    }

    initPage()
  }, [router])

  const applySorting = (data: Confession[], sort: SortType) => {
    let sorted = [...data]

    switch (sort) {
      case 'trending':
        // Sort by most likes
        sorted.sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0))
        break
      case 'commented':
        // Sort by most comments
        sorted.sort((a, b) => (b.comments?.length || 0) - (a.comments?.length || 0))
        break
      case 'newest':
      default:
        // Sort by newest first (default)
        sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        break
    }

    setSortedConfessions(sorted)
  }

  const handleSortChange = (sort: SortType) => {
    setSortType(sort)
    applySorting(confessions, sort)
  }

  const handleDelete = async (confessionId: string) => {
    if (userBlockLevel > 0) {
      alert(userBlockLevel === 2 ? 'Your account is suspended.' : 'Your account is restricted.')
      return
    }
    if (confirm('Delete this confession?')) {
      const success = await deleteConfession(confessionId)
      if (success) {
        const updated = confessions.filter(c => c.id !== confessionId)
        setConfessions(updated)
        applySorting(updated, sortType)
      }
    }
  }

  const handleCreateSuccess = async () => {
    // Refresh confessions
    const data = await getAllConfessions()
    const confessionsData = data as Confession[]
    setConfessions(confessionsData)
    applySorting(confessionsData, sortType)
  }

  if (loading) {
    return (
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh'}}>
        <p style={{color: 'var(--text-muted)'}}>Loading confessions...</p>
      </div>
    )
  }

  // Level 2 blocked users see complete block message
  if (userBlockLevel === 2) {
    return (
      <>
        <div className="main">
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '60vh',
            flexDirection: 'column',
            gap: '20px'
          }}>
            <p style={{
              fontSize: '48px',
              marginBottom: '10px'
            }}>🚫</p>
            <h1 style={{
              color: 'var(--wine)',
              fontSize: '24px',
              fontWeight: 'bold',
              textAlign: 'center'
            }}>Account Suspended</h1>
            <p style={{
              color: 'var(--text-muted)',
              textAlign: 'center',
              maxWidth: '400px',
              marginBottom: '30px'
            }}>Your account has been permanently suspended. You no longer have access to this platform.</p>
            <button
              onClick={async () => {
                await supabase.auth.signOut()
                window.location.href = '/login'
              }}
              style={{
                padding: '8px 16px',
                fontSize: '13px',
                backgroundColor: 'var(--wine)',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: '500',
                transition: 'opacity 0.2s'
              }}
              onMouseOver={(e) => {
                (e.target as HTMLButtonElement).style.opacity = '0.8'
              }}
              onMouseOut={(e) => {
                (e.target as HTMLButtonElement).style.opacity = '1'
              }}
            >
              🚪 Sign Out
            </button>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="main">
        <div className="page-header">
          <div>
            <h1 className="page-title">✨ Confessions</h1>
            <p className="page-subtitle">Share your heart with the world</p>
            {userBlockLevel > 0 && (
              <p style={{color: '#d32f2f', fontSize: '13px', marginTop: '8px', fontWeight: '600'}}>
                🚫 Your account is restricted. {userBlockLevel === 2 ? 'You cannot access confessions.' : 'You cannot create, comment, or like.'}
              </p>
            )}
          </div>
          {userBlockLevel === 0 && <button className="new-btn" onClick={() => setShowCreateModal(true)}>💕 New</button>}
        </div>

        <div className="filters">
          <button className={`filter-btn ${sortType === 'newest' ? 'active' : ''}`} onClick={() => handleSortChange('newest')}>🕐 Newest</button>
          <button className={`filter-btn ${sortType === 'trending' ? 'active' : ''}`} onClick={() => handleSortChange('trending')}>🔥 Trending</button>
          <button className={`filter-btn ${sortType === 'commented' ? 'active' : ''}`} onClick={() => handleSortChange('commented')}>💬 Most Commented</button>
        </div>

        {sortedConfessions.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">💔</span>
            <p className="empty-text">No confessions yet. Be the first to share your heart!</p>
            <button className="submit-btn" onClick={() => setShowCreateModal(true)}>💕 Create Confession</button>
          </div>
        ) : (
          <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
            {sortedConfessions.map((confession) => (
              <ConfessionCard
                key={confession.id}
                id={confession.id}
                content={confession.content}
                createdAt={confession.created_at}
                likeCount={confession.likes?.length || 0}
                commentCount={confession.comments?.length || 0}
                userId={confession.user_id}
                currentUserId={user?.id || null}
                blockLevel={userBlockLevel}
                mediaUrl={confession.media_url}
                mediaType={confession.media_type}
                onDelete={() => handleDelete(confession.id)}
              />
            ))}
          </div>
        )}
      </div>

      <CreateConfessionModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        user={user}
        blockLevel={userBlockLevel}
        onSuccess={handleCreateSuccess}
      />
    </>
  )
}
