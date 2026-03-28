'use client'

import { useState, useEffect, useRef } from 'react'
import { getCommentsForConfession, createComment, deleteComment } from '@/lib/comments'
import { formatDate } from '@/lib/utils'

interface User {
  username: string
  email: string
}

interface Reply {
  id: string
  content: string
  user_id: string
  created_at: string
  users: User
}

interface Comment {
  id: string
  content: string
  user_id: string
  created_at: string
  users: User
  replies?: Reply[]
}

interface CommentSectionProps {
  confessionId: string
  currentUserId: string | null
  blockLevel: number
}

// Helper function to generate user labels (User A, User B, etc.)
function generateUserLabel(userId: string, userIdMap: Map<string, string>): string {
  if (!userIdMap.has(userId)) {
    const label = String.fromCharCode(65 + userIdMap.size) // A=65, B=66, etc.
    userIdMap.set(userId, `User ${label}`)
  }
  return userIdMap.get(userId)!;
}

export function CommentSection({
  confessionId,
  currentUserId,
  blockLevel,
}: CommentSectionProps) {
  const [comments, setComments] = useState<Comment[]>([])
  const [newCommentContent, setNewCommentContent] = useState('')
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitLoading, setSubmitLoading] = useState(false)
  const userIdMap = useRef<Map<string, string>>(new Map())

  useEffect(() => {
    const fetchComments = async () => {
      const data = await getCommentsForConfession(confessionId)
      setComments(data as Comment[])
      setLoading(false)
    }

    fetchComments()
  }, [confessionId])

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!currentUserId) {
      alert('Please login to comment')
      return
    }
    // Block level 1+ cannot comment
    if (blockLevel > 0) {
      alert(blockLevel === 2 ? 'Your account is suspended.' : 'Your account is restricted from commenting.')
      return
    }
    if (!newCommentContent.trim()) {
      alert('Comment cannot be empty')
      return
    }

    setSubmitLoading(true)
    const result = await createComment(
      currentUserId,
      confessionId,
      newCommentContent
    )
    setSubmitLoading(false)

    if (result && 'error' in result) {
      alert(result.error)
    } else if (result && 'id' in result) {
      setComments([...comments, result as Comment])
      setNewCommentContent('')
    }
  }

  const handleAddReply = async (e: React.FormEvent, parentCommentId: string) => {
    e.preventDefault()

    if (!currentUserId) {
      alert('Please login to reply')
      return
    }

    // Block level 1+ cannot reply
    if (blockLevel > 0) {
      alert(blockLevel === 2 ? 'Your account is suspended.' : 'Your account is restricted from replying.')
      return
    }

    if (!replyContent.trim()) {
      alert('Reply cannot be empty')
      return
    }

    setSubmitLoading(true)
    const result = await createComment(
      currentUserId,
      confessionId,
      replyContent,
      parentCommentId
    )
    setSubmitLoading(false)

    if (result && 'error' in result) {
      alert(result.error)
    } else if (result && 'id' in result) {
      setComments(comments.map(comment => {
        if (comment.id === parentCommentId) {
          return {
            ...comment,
            replies: [...(comment.replies || []), result as Reply]
          }
        }
        return comment
      }))
      setReplyContent('')
      setReplyingTo(null)
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    if (confirm('Delete this comment?')) {
      const success = await deleteComment(commentId)
      if (success) {
        setComments(comments.filter(c => c.id !== commentId))
      }
    }
  }

  const handleDeleteReply = async (commentId: string, replyId: string) => {
    if (confirm('Delete this reply?')) {
      const success = await deleteComment(replyId)
      if (success) {
        setComments(comments.map(comment => {
          if (comment.id === commentId) {
            return {
              ...comment,
              replies: comment.replies?.filter(r => r.id !== replyId) || []
            }
          }
          return comment
        }))
      }
    }
  }

  return (
    <div>
      <form onSubmit={handleAddComment} className="comment-input-row">
        <input
          type="text"
          placeholder="Share your thoughts here..."
          value={newCommentContent}
          onChange={(e) => setNewCommentContent(e.target.value)}
          className="comment-input"
          disabled={submitLoading || replyingTo !== null}
        />
        <button
          type="submit"
          disabled={submitLoading || replyingTo !== null}
          className="send-btn"
        >
          ✨
        </button>
      </form>

      {loading ? (
        <p style={{color: 'var(--text-muted)', fontSize: '14px'}}>Loading comments...</p>
      ) : comments.length === 0 ? (
        <p style={{color: 'var(--text-muted)', fontSize: '14px', fontStyle: 'italic'}}>No comments yet. Be the first to respond!</p>
      ) : (
        <div>
          {comments.map((comment) => (
            <div key={comment.id}>
              {/* Main Comment */}
              <div className="comment">
                <div className="comment-header">
                  <span className="comment-user">{generateUserLabel(comment.user_id, userIdMap.current)}</span>
                  <span className="comment-time">{formatDate(comment.created_at)}</span>
                </div>
                <p className="comment-body">{comment.content}</p>
                <div className="comment-actions">
                  <button
                    className="comment-action"
                    onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                  >
                    {replyingTo === comment.id ? '✕ Cancel' : '↳ Reply'}
                  </button>
                  {currentUserId === comment.user_id && (
                    <button
                      className="comment-action"
                      onClick={() => handleDeleteComment(comment.id)}
                    >
                      🗑️ Delete
                    </button>
                  )}
                </div>
              </div>

              {/* Reply Form */}
              {replyingTo === comment.id && (
                <form onSubmit={(e) => handleAddReply(e, comment.id)} className="reply-form">
                  <input
                    type="text"
                    placeholder="Reply to this..."
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    className="comment-input"
                    disabled={submitLoading}
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={submitLoading}
                    className="send-btn"
                  >
                    💬
                  </button>
                </form>
              )}

              {/* Replies */}
              {comment.replies && comment.replies.length > 0 && (
                <div className="replies">
                  {comment.replies.map((reply) => (
                    <div key={reply.id} className="reply">
                      <div className="comment-header">
                        <span className="comment-user">{generateUserLabel(reply.user_id, userIdMap.current)}</span>
                        <span className="comment-time">{formatDate(reply.created_at)}</span>
                      </div>
                      <p className="comment-body">{reply.content}</p>
                      {currentUserId === reply.user_id && (
                        <button
                          className="comment-action"
                          onClick={() => handleDeleteReply(comment.id, reply.id)}
                        >
                          🗑️ Delete
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
