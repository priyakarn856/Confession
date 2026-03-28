'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { formatDate } from '@/lib/utils'
import { CommentSection } from './CommentSection'
import { toggleLike, hasUserLiked } from '@/lib/likes'
import { FullscreenMediaViewer } from './FullscreenMediaViewer'

interface ConfessionCardProps {
  id: string
  content: string
  createdAt: string
  likeCount: number
  commentCount: number
  userId: string
  currentUserId: string | null
  blockLevel: number
  onDelete?: () => void
  isAdmin?: boolean
  mediaUrl?: string
  mediaType?: 'image' | 'video'
}

export function ConfessionCard({
  id,
  content,
  createdAt,
  likeCount,
  commentCount,
  userId,
  currentUserId,
  blockLevel,
  onDelete,
  isAdmin = false,
  mediaUrl,
  mediaType,
}: ConfessionCardProps) {
  const [likes, setLikes] = useState(likeCount)
  const [liked, setLiked] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showReportForm, setShowReportForm] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [reportLoading, setReportLoading] = useState(false)
  const [reported, setReported] = useState(false)
  const [showFullscreenMedia, setShowFullscreenMedia] = useState(false)

  // Initialize liked status on mount
  useEffect(() => {
    const initializeLikedStatus = async () => {
      if (currentUserId) {
        const isLiked = await hasUserLiked(currentUserId, id)
        setLiked(isLiked)
      }
    }

    initializeLikedStatus()
  }, [currentUserId, id])

  // Real-time subscription for like changes
  useEffect(() => {
    if (!currentUserId) return

    const channel = supabase
      .channel(`likes-${id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'likes',
          filter: `confession_id=eq.${id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            if (payload.new?.user_id === currentUserId) {
              setLiked(true)
              setLikes((prev) => prev + 1)
            } else {
              setLikes((prev) => prev + 1)
            }
          } else if (payload.eventType === 'DELETE') {
            if (payload.old?.user_id === currentUserId) {
              setLiked(false)
              setLikes((prev) => Math.max(0, prev - 1))
            } else {
              setLikes((prev) => Math.max(0, prev - 1))
            }
          }
        }
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [id, currentUserId])

  // Cross-tab synchronization
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === `like-${id}-${currentUserId}`) {
        const newLiked = event.newValue === 'true'
        setLiked(newLiked)
        setLikes((prev) => (newLiked ? prev + 1 : Math.max(0, prev - 1)))
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [id, currentUserId])

  const handleLike = async () => {
    if (!currentUserId) {
      alert('Please login to like confessions')
      return
    }

    // Block level 1+ cannot like
    if (blockLevel > 0) {
      alert(blockLevel === 2 ? 'Your account is suspended.' : 'Your account is restricted from liking.')
      return
    }

    setLoading(true)
    const newLiked = !liked

    try {
      const result = await toggleLike(currentUserId, id)

      if (result && 'error' in result) {
        alert(result.error)
      } else if (result && 'liked' in result) {
        setLiked(newLiked)
        setLikes((prev) => (newLiked ? prev + 1 : Math.max(0, prev - 1)))

        // Broadcast to other tabs
        localStorage.setItem(`like-${id}-${currentUserId}`, String(newLiked))
      }
    } finally {
      setLoading(false)
    }
  }

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!reportReason.trim()) {
      alert('Please enter a reason for reporting')
      return
    }

    if (!currentUserId) {
      alert('Please login to report confessions')
      return
    }

    setReportLoading(true)

    try {
      const { error } = await supabase
        .from('reports')
        .insert({
          confession_id: id,
          user_id: currentUserId,
          reason: reportReason,
        })

      if (!error) {
        setReported(true)
        setShowReportForm(false)
        setReportReason('')
        alert('Thank you for reporting this confession. Our team will review it.')
      } else {
        alert('Failed to report. Please try again.')
      }
    } finally {
      setReportLoading(false)
    }
  }

  return (
    <div className="confession-card">
      <div className="card-header">
        <div className="user-info">
          <div className="username">
            Anonymous
          </div>
          <div className="card-date">{formatDate(createdAt)}</div>
        </div>
        {(isAdmin || currentUserId === userId) && onDelete && (
          <button className="delete-btn" onClick={onDelete}>
            🗑️
          </button>
        )}
      </div>

      <p className="confession-text">{content}</p>

      {mediaUrl && (
        <div
          className="confession-media confession-media-clickable"
          onClick={() => setShowFullscreenMedia(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setShowFullscreenMedia(true)
            }
          }}
          aria-label="Click to view fullscreen"
        >
          {mediaType === 'video' ? (
            <video className="confession-media-video" controls onClick={(e) => e.stopPropagation()}>
              <source src={mediaUrl} />
              Your browser does not support the video tag.
            </video>
          ) : (
            <img src={mediaUrl} alt="Confession media" className="confession-media-image" />
          )}
        </div>
      )}

      <div className="card-actions">
        <button
          className={`action-btn action-btn-like ${liked ? 'liked' : ''}`}
          onClick={handleLike}
          disabled={loading || blockLevel > 0}
          style={{opacity: blockLevel > 0 ? '0.5' : '1', cursor: blockLevel > 0 ? 'not-allowed' : 'pointer'}}
          title={blockLevel > 0 ? (blockLevel === 2 ? 'Your account is suspended' : 'Your account is restricted from liking') : 'Like'}
        >
          <span className="action-icon">{liked ? '❤️' : '🤍'}</span>
          <span className="count">{likes}</span>
        </button>

        <button
          className="action-btn action-btn-comment"
          onClick={() => setShowComments(!showComments)}
          disabled={blockLevel === 2}
          style={{opacity: blockLevel === 2 ? '0.5' : '1', cursor: blockLevel === 2 ? 'not-allowed' : 'pointer'}}
          title={blockLevel === 2 ? 'Your account is suspended' : 'View comments'}
        >
          <span className="action-icon">💬</span>
          <span className="count">{commentCount}</span>
          <span style={{marginLeft: '4px', fontSize: '12px'}}>{showComments ? '▼' : '▶'}</span>
        </button>

        {!isAdmin && (
          <button
            className={`action-btn action-btn-report ${reported ? 'reported' : ''}`}
            onClick={() => setShowReportForm(!showReportForm)}
            title="Report this confession"
          >
            <span className="action-icon">🚩</span>
            <span style={{marginLeft: '4px', fontSize: '12px'}}>{showReportForm ? '▼' : '▶'}</span>
          </button>
        )}
      </div>

      {showComments && (
        <div className="comments-section">
          <CommentSection confessionId={id} currentUserId={currentUserId} blockLevel={blockLevel} />
        </div>
      )}

      {showReportForm && !reported && (
        <form onSubmit={handleReport} className="report-form">
          <textarea
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Why are you reporting this confession?"
            rows={3}
            className="report-textarea"
            disabled={reportLoading}
          />
          <div className="report-actions">
            <button
              type="submit"
              className="report-submit-btn"
              disabled={reportLoading}
            >
              {reportLoading ? 'Reporting...' : 'Submit Report'}
            </button>
            <button
              type="button"
              className="report-cancel-btn"
              onClick={() => setShowReportForm(false)}
              disabled={reportLoading}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {reported && (
        <div className="report-success">
          <p>✓ Thank you for reporting this confession</p>
        </div>
      )}

      {mediaUrl && mediaType && (
        <FullscreenMediaViewer
          isOpen={showFullscreenMedia}
          mediaUrl={mediaUrl}
          mediaType={mediaType}
          onClose={() => setShowFullscreenMedia(false)}
        />
      )}
    </div>
  )
}
