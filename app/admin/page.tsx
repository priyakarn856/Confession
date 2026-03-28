'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { getAllConfessions } from '@/lib/confessions'

interface Comment {
  id: string
  confession_id: string
  user_id: string
  content: string
  created_at: string
  users?: { username: string; email: string }
}

interface Confession {
  id: string
  content: string
  user_id: string
  created_at: string
  users: { username: string; email: string }
  likes: any[]
  comments: Comment[]
}

interface Report {
  id: string
  confession_id: string
  user_id: string
  reason: string
  created_at: string
  confessions: Confession
  users?: { username: string; email: string }
  reporter?: { username: string; email: string }
}

interface UserProfile {
  id: string
  username: string
  email: string
  created_at: string
  is_blocked: boolean
  block_level?: 1 | 2
}

type TabType = 'all' | 'users' | 'reported'

export default function AdminPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loginError, setLoginError] = useState('')
  const [confessions, setConfessions] = useState<Confession[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [users, setUsers] = useState<UserProfile[]>([])
  const [activeTab, setActiveTab] = useState<TabType>('all')
  const [selectedConfession, setSelectedConfession] = useState<Confession | null>(null)
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [modalType, setModalType] = useState<'confession' | 'report' | null>(null)
  const [comments, setComments] = useState<any[]>([])
  const [showComments, setShowComments] = useState(false)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean
    title: string
    message: string
    onConfirm: () => void
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  })
  const [blockLevelModal, setBlockLevelModal] = useState<{
    isOpen: boolean
    userId: string | null
    currentLevel: number
  }>({
    isOpen: false,
    userId: null,
    currentLevel: 1,
  })
  const [expandedComments, setExpandedComments] = useState<string | null>(null)
  const [selectedUser, setSelectedUser] = useState<{ id: string; username: string; email: string } | null>(null)
  const [userActivities, setUserActivities] = useState<any[]>([])
  const [toast, setToast] = useState<{
    message: string
    type: 'success' | 'error' | 'info'
    visible: boolean
  }>({
    message: '',
    type: 'info',
    visible: false,
  })

  // Check if user is already logged in via Google OAuth with admin email
  useEffect(() => {
    const checkAdminAccess = async () => {
      try {
        const { data: { user: authUser } } = await supabase.auth.getUser()

        if (authUser?.email) {
          // Get admin emails from env (support multiple: comma-separated)
          const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || '').split(',').map(e => e.trim())
          
          // Check if current user is in admin list
          if (adminEmails.includes(authUser.email)) {
            // Auto-login as admin via Google OAuth
            await loadAdminData()
            setIsAuthenticated(true)
            setLoading(false)
            return
          }
        }
      } catch (err) {
        console.error('Auth check error:', err)
      }
      
      setLoading(false)
    }

    checkAdminAccess()
  }, [])

  const loadAdminData = async () => {
    try {
      // Fetch all confessions
      const confessionsData = await getAllConfessions()
      setConfessions(confessionsData as Confession[])
      
      // Load reports via API (requires admin auth)
      const reportsResponse = await fetch('/api/admin/get-reports')
      if (reportsResponse.ok) {
        const reportsJson = await reportsResponse.json()
        setReports(reportsJson.reports as Report[])
      }
      
      // Load users
      const { data: usersData } = await supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false })
      
      if (usersData) {
        setUsers(usersData as UserProfile[])
      }
    } catch (err) {
      console.error('Error loading admin data:', err)
    }
  }

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError('')
    setLoading(true)

    try {
      // Sign in with email and password
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        setLoginError(error.message)
        setLoading(false)
        return
      }

      if (!data.user) {
        setLoginError('Failed to authenticate')
        setLoading(false)
        return
      }

      // Check if user is in admin list (support multiple admin emails)
      const adminEmails = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || '').split(',').map(e => e.trim())
      
      if (!adminEmails.includes(data.user.email || '')) {
        await supabase.auth.signOut()
        setLoginError('You do not have admin access')
        setLoading(false)
        return
      }

      // Admin authenticated successfully
      await loadAdminData()
      setIsAuthenticated(true)
      setEmail('')
      setPassword('')
      setLoginError('')
      setLoading(false)
    } catch (err) {
      setLoginError('An error occurred. Please try again.')
      setLoading(false)
    }
  }



  const handleDelete = async (confessionId: string) => {
    showConfirmModal(
      '🗑️ Delete Confession',
      'Are you sure you want to delete this confession? This action cannot be undone.',
      async () => {
        try {
          const headers = await getAuthHeader()
          const response = await fetch('/api/admin/delete-confession', {
            method: 'POST',
            headers,
            body: JSON.stringify({ confessionId }),
          })

          if (response.ok) {
            setConfessions(confessions.filter(c => c.id !== confessionId))
            setReports(reports.filter(r => r.confession_id !== confessionId))
            setSelectedConfession(null)
            setSelectedReport(null)
            showToast('✅ Confession deleted successfully!', 'success')
          } else {
            const data = await response.json()
            showToast(data.error || 'Failed to delete confession', 'error')
          }
        } catch (err) {
          console.error('Delete error:', err)
          showToast('Error deleting confession', 'error')
        }
      }
    )
  }

  const handleBlockUser = async (userId: string, currentBlockStatus: boolean) => {
    if (currentBlockStatus) {
      // User is blocked, show unblock confirmation
      showConfirmModal(
        '✅ Unblock User',
        'Are you sure you want to unblock this user? They will be able to view and interact with confessions again.',
        async () => {
          try {
            setLoading(true)
            const headers = await getAuthHeader()
            const response = await fetch('/api/admin/block-user', {
              method: 'POST',
              headers,
              body: JSON.stringify({ userId, action: 'unblock' }),
            })

            const data = await response.json()

            if (!response.ok) {
              showToast(data.error || 'Failed to unblock user', 'error')
              setLoading(false)
              return
            }

            // Refresh users list from database
            const { data: usersData } = await supabase
              .from('users')
              .select('*')
              .order('created_at', { ascending: false })
            
            if (usersData) {
              setUsers(usersData as UserProfile[])
            }
            
            setLoading(false)
            showToast('✅ User unblocked successfully!', 'success')
          } catch (err) {
            console.error('Unblock user error:', err)
            showToast('Error updating user status', 'error')
            setLoading(false)
            alert('Error updating user status')
          }
        }
      )
    } else {
      // User is not blocked, show block level selection
      setBlockLevelModal({
        isOpen: true,
        userId: userId,
        currentLevel: 1,
      })
    }
  }

  const handleLoadDetails = (confession: Confession, report?: Report) => {
    setSelectedConfession(confession)
    if (report) {
      setSelectedReport(report)
      setModalType('report')
    } else {
      setModalType('confession')
      setSelectedReport(null)
    }
    setShowComments(false)
    setComments(confession.comments || [])
  }

  const handleBlockUserWithLevel = (userId: string, level: 1 | 2) => {
    const levelText = level === 1 ? 'Level 1 (Cannot Create/Like/Comment)' : 'Level 2 (Permanent Block)'
    showConfirmModal(
      `🚫 Block User - ${levelText}`,
      `Are you sure you want to block this user? They will be restricted from: ${level === 1 ? 'creating confessions, commenting, and liking (but can still view)' : 'viewing or interacting with any confessions (complete platform block)'}.`,
      async () => {
        try {
          setLoading(true)
          const headers = await getAuthHeader()
          const response = await fetch('/api/admin/block-user', {
            method: 'POST',
            headers,
            body: JSON.stringify({ userId, action: 'block', level }),
          })

          const data = await response.json()

          if (!response.ok) {
            showToast(data.error || 'Failed to block user', 'error')
            setLoading(false)
            return
          }

          // Refresh users list from database
          const { data: usersData } = await supabase
            .from('users')
            .select('*')
            .order('created_at', { ascending: false })
          
          if (usersData) {
            setUsers(usersData as UserProfile[])
          }
          
          setLoading(false)
          showToast(`✅ User blocked successfully at ${levelText}!`, 'success')
        } catch (err) {
          console.error('Block user error:', err)
          showToast('Error updating user status', 'error')
          setLoading(false)
        }
      }
    )
  }

  const showConfirmModal = (
    title: string,
    message: string,
    onConfirm: () => void
  ) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm,
    })
  }

  const closeConfirmModal = () => {
    setConfirmModal({
      ...confirmModal,
      isOpen: false,
    })
  }

  const handleConfirmAction = () => {
    confirmModal.onConfirm()
    closeConfirmModal()
  }

  const handleRefreshData = async () => {
    setLoading(true)
    await loadAdminData()
    setLoading(false)
  }

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({
      message,
      type,
      visible: true,
    })
    // Auto-hide after 3 seconds
    setTimeout(() => {
      setToast({ ...toast, visible: false })
    }, 3000)
  }

  const getAuthHeader = async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) {
      throw new Error('No session found')
    }
    return {
      'Authorization': `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    }
  }

  const fetchUserActivities = async (userId: string, username: string, email: string) => {
    try {
      // Fetch user's confessions
      const { data: userConfessions } = await supabase
        .from('confessions')
        .select('id, content, created_at, likes(*), comments(*)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      // Fetch user's comments
      const { data: userComments } = await supabase
        .from('comments')
        .select('id, confession_id, content, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      // Fetch user's likes
      const { data: userLikes } = await supabase
        .from('likes')
        .select('id, confession_id, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      // Combine activities
      const activities = [
        ...(userConfessions?.map(c => ({ type: 'confession', data: c })) || []),
        ...(userComments?.map(c => ({ type: 'comment', data: c })) || []),
        ...(userLikes?.map(l => ({ type: 'like', data: l })) || []),
      ].sort((a, b) => new Date(b.data.created_at).getTime() - new Date(a.data.created_at).getTime())

      setUserActivities(activities)
      setSelectedUser({ id: userId, username, email })
    } catch (err) {
      console.error('Error fetching user activities:', err)
      showToast('Failed to fetch user activities', 'error')
    }
  }

  // Loading state
  if (loading) {
    return (
      <div className="admin-loading">
        <p style={{color: 'var(--text-muted)'}}>🔍 Checking admin access...</p>
      </div>
    )
  }

  // Login Screen
  if (!isAuthenticated) {
    return (
      <div className="admin-auth-container">
        <div className="admin-auth-card">
          <div className="admin-auth-header">
            <h1 className="admin-auth-title">🔐 Admin Access</h1>
            <p className="admin-auth-subtitle">Enter your credentials to access admin panel</p>
          </div>

          <form onSubmit={handleAdminLogin} className="admin-auth-form">
            <div className="admin-form-group">
              <label className="admin-form-label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="admin-form-input"
                disabled={loading}
                required
              />
            </div>

            <div className="admin-form-group">
              <label className="admin-form-label">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="admin-form-input"
                disabled={loading}
                required
              />
            </div>

            {loginError && (
              <div className="admin-form-error">
                <p>{loginError}</p>
              </div>
            )}

            <button type="submit" className="admin-form-submit" disabled={loading}>
              {loading ? '🔄 Authenticating...' : '✨ Login to Admin'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  // Admin Dashboard
  const totalLikes = confessions.reduce((sum, c) => sum + (c.likes?.length || 0), 0)

  return (
    <div className="admin-container">
      <div className="admin-header">
        <div>
          <h1 className="admin-title">📊 Admin Dashboard</h1>
          <p className="admin-subtitle">Manage confessions, users, and platform content</p>
        </div>
        <button 
          className="admin-refresh-btn" 
          onClick={handleRefreshData}
          disabled={loading}
          title="Refresh data"
        >
          {loading ? '🔄 Refreshing...' : '🔄 Refresh'}
        </button>
      </div>

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <div className="admin-stat-value">{confessions.length}</div>
          <div className="admin-stat-label">Total Confessions</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{users.length}</div>
          <div className="admin-stat-label">Users</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{totalLikes}</div>
          <div className="admin-stat-label">Total Likes</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-value">{reports.length}</div>
          <div className="admin-stat-label">Reports</div>
        </div>
      </div>

      <div className="admin-tabs">
        <button
          className={`admin-tab ${activeTab === 'all' ? 'active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          📋 All Confessions
        </button>
        <button
          className={`admin-tab ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          👥 Users
        </button>
        <button
          className={`admin-tab ${activeTab === 'reported' ? 'active' : ''}`}
          onClick={() => setActiveTab('reported')}
        >
          🚩 Reported
        </button>
      </div>

      {activeTab === 'all' && (
        <div className="admin-content">
          <h2 className="admin-section-title">All Confessions</h2>
          {confessions.length === 0 ? (
            <div className="admin-empty">
              <p>No confessions yet</p>
            </div>
          ) : (
            <div className="admin-confessions-table">
              {confessions.map((confession) => (
                <div key={confession.id} className="admin-confession-row">
                  <div className="admin-confession-info">
                    <div className="admin-confession-header">
                      <span className="admin-username" style={{cursor: 'pointer', color: 'var(--wine)'}} onClick={() => fetchUserActivities(confession.user_id, confession.users.username, confession.users.email)}>
                        @{confession.users.username}
                      </span>
                      <span className="admin-time">
                        {new Date(confession.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="admin-confession-content">{confession.content.substring(0, 100)}{confession.content.length > 100 ? '...' : ''}</p>
                    <div className="admin-confession-stats">
                      <span>❤️ {confession.likes?.length || 0}</span>
                      <span style={{cursor: 'pointer', color: 'var(--wine)'}} onClick={() => setExpandedComments(expandedComments === confession.id ? null : confession.id)}>
                        💬 {confession.comments?.length || 0}
                      </span>
                    </div>
                    
                    {/* Comments list for this confession */}
                    {expandedComments === confession.id && confession.comments && confession.comments.length > 0 && (
                      <div style={{marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)', maxHeight: '200px', overflowY: 'auto'}}>
                        <p style={{fontSize: '12px', fontWeight: '600', marginBottom: '8px', color: 'var(--wine)'}}>Comments:</p>
                        {confession.comments.map((comment: Comment) => (
                          <div key={comment.id} style={{
                            padding: '8px',
                            backgroundColor: 'var(--bg-secondary)',
                            borderRadius: '4px',
                            marginBottom: '6px',
                            fontSize: '12px'
                          }}>
                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
                              <div>
                                <p style={{fontWeight: '600', color: 'var(--wine)', margin: '0 0 2px 0'}}>
                                  @{comment.users?.username || 'Unknown'}
                                </p>
                                <p style={{color: 'var(--text-primary)', margin: '2px 0', wordWrap: 'break-word'}}>
                                  {comment.content}
                                </p>
                                <p style={{fontSize: '10px', color: 'var(--text-muted)', margin: '2px 0 0 0'}}>
                                  {new Date(comment.created_at).toLocaleString()}
                                </p>
                              </div>
                              <button
                                onClick={() => {
                                  showConfirmModal(
                                    '🗑️ Delete Comment',
                                    'Are you sure you want to delete this comment?',
                                    async () => {
                                      try {
                                        const response = await fetch('/api/admin/delete-comment', {
                                          method: 'POST',
                                          headers: { 'Content-Type': 'application/json' },
                                          body: JSON.stringify({ commentId: comment.id }),
                                        })

                                        if (response.ok) {
                                          setConfessions(confessions.map(c => 
                                            c.id === confession.id 
                                              ? { ...c, comments: c.comments.filter(cm => cm.id !== comment.id) }
                                              : c
                                          ))
                                        } else {
                                          showToast('Failed to delete comment', 'error')
                                        }
                                      } catch (err) {
                                        console.error('Delete comment error:', err)
                                        showToast('Error deleting comment', 'error')
                                      }
                                    }
                                  )
                                }}
                                style={{
                                  padding: '2px 6px',
                                  background: '#d32f2f',
                                  color: 'white',
                                  border: 'none',
                                  borderRadius: '3px',
                                  cursor: 'pointer',
                                  fontSize: '10px',
                                  flexShrink: 0,
                                  marginLeft: '8px'
                                }}
                              >
                                🗑️
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="admin-confession-actions">
                    <button 
                      className="admin-details-btn"
                      onClick={() => handleLoadDetails(confession)}
                    >
                      👁️ View
                    </button>
                    <button 
                      className="admin-delete-btn"
                      onClick={() => handleDelete(confession.id)}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'users' && (
        <div className="admin-content">
          <h2 className="admin-section-title">Users Management</h2>
          {users.length === 0 ? (
            <div className="admin-empty">
              <p>No users yet</p>
            </div>
          ) : (
            <div className="admin-users-table">
              {users.map((u) => (
                <div key={u.id} className="admin-user-row">
                  <div className="admin-user-info">
                    <div className="admin-user-name" style={{cursor: 'pointer', color: 'var(--wine)'}} onClick={() => fetchUserActivities(u.id, u.username, u.email)}>
                      @{u.username}
                      {u.is_blocked && <span className="admin-user-blocked">🚫 BLOCKED {u.block_level === 2 ? '(L2-Permanent)' : '(L1-Limited)'}</span>}
                    </div>
                    <div className="admin-user-email">{u.email}</div>
                    <div className="admin-user-joined">
                      Joined {new Date(u.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div style={{display: 'flex', gap: '8px'}}>
                    <button 
                      className="admin-details-btn"
                      onClick={() => fetchUserActivities(u.id, u.username, u.email)}
                      title="View user activities"
                    >
                      📊 Activities
                    </button>
                    {u.is_blocked ? (
                      <button 
                        className="admin-block-btn unblock"
                        onClick={() => handleBlockUser(u.id, u.is_blocked)}
                      >
                        ✅ Unblock
                      </button>
                    ) : (
                      <>
                        <button 
                          className="admin-block-btn"
                          onClick={() => handleBlockUserWithLevel(u.id, 1)}
                          title="Block Level 1: Cannot create/comment/like (can still view)"
                        >
                          🚫 L1
                        </button>
                        <button 
                          className="admin-block-btn"
                          onClick={() => handleBlockUserWithLevel(u.id, 2)}
                          title="Block Level 2: Permanent block (no read access)"
                        >
                          🚫 L2
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'reported' && (
        <div className="admin-content">
          <h2 className="admin-section-title">Reported Confessions</h2>
          {reports.length === 0 ? (
            <div className="admin-empty">
              <p>No reported confessions</p>
            </div>
          ) : (
            <div className="admin-reports-table">
              {reports.map((report) => (
                <div key={report.id} className="admin-report-row">
                  <div className="admin-report-info">
                    <div className="admin-report-header">
                      <span className="admin-report-reason">📋 {report.reason}</span>
                      <span className="admin-time">{new Date(report.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="admin-report-content">
                      <strong>@{report.confessions?.users?.username}</strong>: {report.confessions?.content?.substring(0, 100)}
                    </p>
                    <div className="admin-report-stats">
                      <span>❤️ {report.confessions?.likes?.length || 0}</span>
                      <span>💬 {report.confessions?.comments?.length || 0}</span>
                    </div>
                  </div>
                  <div className="admin-report-actions">
                    <button 
                      className="admin-details-btn"
                      onClick={() => handleLoadDetails(report.confessions, report)}
                    >
                      👁️ View
                    </button>
                    <button 
                      className="admin-delete-btn"
                      onClick={() => handleDelete(report.confession_id)}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Details Modal */}
      {selectedConfession && modalType === 'confession' && (
        <div className="admin-modal-overlay" onClick={() => setSelectedConfession(null)}>
          <div className="admin-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h2>📖 Confession Details</h2>
              <button className="admin-modal-close" onClick={() => setSelectedConfession(null)}>✕</button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-detail-item">
                <label>Author:</label>
                <p>@{selectedConfession.users?.username || 'Unknown'}</p>
              </div>
              <div className="admin-detail-item">
                <label>Email:</label>
                <p>{selectedConfession.users?.email || 'N/A'}</p>
              </div>
              <div className="admin-detail-item">
                <label>Posted:</label>
                <p>{new Date(selectedConfession.created_at).toLocaleString()}</p>
              </div>
              <div className="admin-detail-item">
                <label>Content:</label>
                <p className="admin-full-content">{selectedConfession.content}</p>
              </div>
              <div className="admin-detail-item">
                <label>Engagement:</label>
                <div style={{display: 'flex', alignItems: 'center', gap: '16px', marginTop: '8px'}}>
                  <p>❤️ {selectedConfession.likes?.length || 0} likes</p>
                  <button 
                    className="admin-btn-secondary"
                    onClick={() => setShowComments(!showComments)}
                    style={{padding: '6px 12px', fontSize: '13px'}}
                  >
                    💬 Comments ({selectedConfession.comments?.length || 0})
                  </button>
                </div>
              </div>

              {/* Comments Section */}
              {showComments && selectedConfession.comments && selectedConfession.comments.length > 0 && (
                <div className="admin-comments-section" style={{marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)'}}>
                  <h4 style={{fontSize: '13px', fontWeight: '600', color: 'var(--wine)', marginBottom: '12px'}}>All Comments</h4>
                  {selectedConfession.comments.map((comment: any) => (
                    <div key={comment.id} className="admin-comment-item" style={{
                      padding: '12px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: '8px',
                      marginBottom: '8px',
                      fontSize: '13px'
                    }}>
                      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px'}}>
                        <div>
                          <p className="admin-comment-author" style={{fontWeight: '600', color: 'var(--wine)', marginBottom: '2px'}}>
                            @{comment.users?.username || 'Unknown'}
                          </p>
                          <p className="admin-comment-time" style={{fontSize: '11px', color: 'var(--text-muted)'}}>
                            {new Date(comment.created_at).toLocaleString()}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            showConfirmModal(
                              '🗑️ Delete Comment',
                              'Are you sure you want to delete this comment?',
                              async () => {
                                try {
                                  const response = await fetch('/api/admin/delete-comment', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ commentId: comment.id }),
                                  })

                                  if (response.ok) {
                                    setComments(comments.filter(c => c.id !== comment.id))
                                  } else {
                                    showToast('Failed to delete comment', 'error')
                                  }
                                } catch (err) {
                                  console.error('Delete comment error:', err)
                                  showToast('Error deleting comment', 'error')
                                }
                              }
                            )
                          }}
                          style={{
                            padding: '4px 8px',
                            background: '#d32f2f',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '11px'
                          }}
                        >
                          🗑️ Delete
                        </button>
                      </div>
                      <p className="admin-comment-content" style={{color: 'var(--text-primary)', marginTop: '8px', lineHeight: '1.4'}}>
                        {comment.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {showComments && (!selectedConfession.comments || selectedConfession.comments.length === 0) && (
                <div style={{marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border)', textAlign: 'center', color: 'var(--text-muted)'}}>
                  <p>No comments yet</p>
                </div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button className="admin-delete-btn" onClick={() => {
                handleDelete(selectedConfession.id)
                setSelectedConfession(null)
              }}>
                🗑️ Delete Confession
              </button>
              <button className="admin-modal-cancel" onClick={() => setSelectedConfession(null)}>
                ✕ Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Details Modal */}
      {selectedReport && modalType === 'report' && (
        <div className="admin-modal-overlay" onClick={() => { setSelectedReport(null); setModalType(null); }}>
          <div className="admin-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h2>🚩 Report Details</h2>
              <button className="admin-modal-close" onClick={() => { setSelectedReport(null); setModalType(null); }}>✕</button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-detail-section" style={{borderBottom: '1px solid var(--border)', paddingBottom: '16px', marginBottom: '16px'}}>
                <h3 style={{fontSize: '14px', fontWeight: '600', color: 'var(--wine)', marginBottom: '8px'}}>📋 Report Information</h3>
                <div className="admin-detail-item" style={{marginBottom: '8px'}}>
                  <label>Reason:</label>
                  <p>{selectedReport.reason}</p>
                </div>
                <div className="admin-detail-item" style={{marginBottom: '8px'}}>
                  <label>Reported By:</label>
                  <p>@{selectedReport.users?.username || 'Unknown'}</p>
                  <p style={{fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px'}}>
                    {selectedReport.users?.email || 'N/A'}
                  </p>
                </div>
                <div className="admin-detail-item">
                  <label>Reported On:</label>
                  <p>{new Date(selectedReport.created_at).toLocaleString()}</p>
                </div>
              </div>

              <div className="admin-detail-section">
                <h3 style={{fontSize: '14px', fontWeight: '600', color: 'var(--wine)', marginBottom: '8px'}}>📝 Confession Details</h3>
                <div className="admin-detail-item" style={{marginBottom: '8px'}}>
                  <label>Author:</label>
                  <p>@{selectedConfession?.users?.username || 'Unknown'}</p>
                </div>
                <div className="admin-detail-item" style={{marginBottom: '8px'}}>
                  <label>Email:</label>
                  <p>{selectedConfession?.users?.email || 'N/A'}</p>
                </div>
                <div className="admin-detail-item" style={{marginBottom: '8px'}}>
                  <label>Posted:</label>
                  <p>{new Date(selectedConfession?.created_at || '').toLocaleString()}</p>
                </div>
                <div className="admin-detail-item" style={{marginBottom: '8px'}}>
                  <label>Content:</label>
                  <p className="admin-full-content">{selectedConfession?.content}</p>
                </div>
                <div className="admin-detail-item">
                  <label>Engagement:</label>
                  <p>❤️ {selectedConfession?.likes?.length || 0} likes • 💬 {selectedConfession?.comments?.length || 0} comments</p>
                </div>
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-delete-btn" onClick={() => {
                handleDelete(selectedReport.confession_id)
                setSelectedReport(null)
                setModalType(null)
              }}>
                🗑️ Delete Post
              </button>
              <button className="admin-modal-cancel" onClick={() => { setSelectedReport(null); setModalType(null); }}>
                ✕ Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="admin-modal-overlay" onClick={closeConfirmModal}>
          <div className="admin-modal-content" style={{maxWidth: '400px'}} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h2>{confirmModal.title}</h2>
              <button className="admin-modal-close" onClick={closeConfirmModal}>✕</button>
            </div>
            <div className="admin-modal-body">
              <p>{confirmModal.message}</p>
            </div>
            <div className="admin-modal-footer" style={{gap: '12px'}}>
              <button className="admin-delete-btn" onClick={handleConfirmAction}>
                ✓ Confirm
              </button>
              <button className="admin-modal-cancel" onClick={closeConfirmModal}>
                ✕ Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Block Level Selection Modal */}
      {blockLevelModal.isOpen && (
        <div className="admin-modal-overlay" onClick={() => setBlockLevelModal({...blockLevelModal, isOpen: false})}>
          <div className="admin-modal-content" style={{maxWidth: '400px'}} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h2>🚫 Select Block Level</h2>
              <button className="admin-modal-close" onClick={() => setBlockLevelModal({...blockLevelModal, isOpen: false})}>✕</button>
            </div>
            <div className="admin-modal-body">
              <p style={{marginBottom: '16px', fontSize: '13px'}}>Choose how to restrict this user:</p>
              <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                <label style={{
                  padding: '12px',
                  border: `2px solid ${blockLevelModal.currentLevel === 1 ? 'var(--wine)' : 'var(--border)'}`,
                  borderRadius: '8px',
                  cursor: 'pointer',
                  backgroundColor: blockLevelModal.currentLevel === 1 ? 'rgba(124, 28, 62, 0.1)' : 'var(--bg-secondary)'
                }}>
                  <input
                    type="radio"
                    name="blockLevel"
                    value="1"
                    checked={blockLevelModal.currentLevel === 1}
                    onChange={() => setBlockLevelModal({...blockLevelModal, currentLevel: 1})}
                    style={{marginRight: '8px'}}
                  />
                  <span style={{fontWeight: '600', color: 'var(--wine)'}}>Level 1 - Cannot Create/Like/Comment</span>
                  <p style={{fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', marginLeft: '24px'}}>
                    Cannot create confessions, comments, or like posts (but CAN still view)
                  </p>
                </label>

                <label style={{
                  padding: '12px',
                  border: `2px solid ${blockLevelModal.currentLevel === 2 ? 'var(--wine)' : 'var(--border)'}`,
                  borderRadius: '8px',
                  cursor: 'pointer',
                  backgroundColor: blockLevelModal.currentLevel === 2 ? 'rgba(124, 28, 62, 0.1)' : 'var(--bg-secondary)'
                }}>
                  <input
                    type="radio"
                    name="blockLevel"
                    value="2"
                    checked={blockLevelModal.currentLevel === 2}
                    onChange={() => setBlockLevelModal({...blockLevelModal, currentLevel: 2})}
                    style={{marginRight: '8px'}}
                  />
                  <span style={{fontWeight: '600', color: 'var(--wine)'}}>Level 2 - Permanent Block</span>
                  <p style={{fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', marginLeft: '24px'}}>
                    Complete block from platform (no read access, cannot view confessions)
                  </p>
                </label>
              </div>
            </div>
            <div className="admin-modal-footer" style={{gap: '12px'}}>
              <button className="admin-delete-btn" onClick={() => {
                if (blockLevelModal.userId) {
                  handleBlockUserWithLevel(blockLevelModal.userId, blockLevelModal.currentLevel as 1 | 2)
                  setBlockLevelModal({...blockLevelModal, isOpen: false})
                }
              }}>
                ✓ Block User
              </button>
              <button className="admin-modal-cancel" onClick={() => setBlockLevelModal({...blockLevelModal, isOpen: false})}>
                ✕ Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Activities Modal */}
      {selectedUser && (
        <div className="admin-modal-overlay" onClick={() => setSelectedUser(null)}>
          <div className="admin-modal-content" onClick={(e) => e.stopPropagation()} style={{maxWidth: '600px', maxHeight: '80vh', overflowY: 'auto'}}>
            <div className="admin-modal-header">
              <h2>📊 {selectedUser.username}'s Activities</h2>
              <button className="admin-modal-close" onClick={() => setSelectedUser(null)}>✕</button>
            </div>
            <div className="admin-modal-body">
              {userActivities.length === 0 ? (
                <p style={{textAlign: 'center', color: 'var(--text-muted)'}}>No activities yet</p>
              ) : (
                <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                  {userActivities.map((activity, idx) => (
                    <div key={idx} style={{
                      padding: '12px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: '8px',
                      borderLeft: `4px solid ${activity.type === 'confession' ? '#7c1c3e' : activity.type === 'comment' ? '#e05c8a' : '#fdf6f0'}`,
                      fontSize: '13px'
                    }}>
                      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px'}}>
                        <span style={{fontWeight: '600', color: 'var(--wine)'}}>
                          {activity.type === 'confession' ? '📝 Posted a Confession' : activity.type === 'comment' ? '💬 Commented' : '❤️ Liked'}
                        </span>
                        <span style={{fontSize: '11px', color: 'var(--text-muted)'}}>
                          {new Date(activity.data.created_at).toLocaleString()}
                        </span>
                      </div>
                      {activity.type === 'confession' && (
                        <div>
                          <p style={{color: 'var(--text-primary)', lineHeight: '1.4', margin: '0'}}>{activity.data.content.substring(0, 150)}{activity.data.content.length > 150 ? '...' : ''}</p>
                          <div style={{marginTop: '6px', fontSize: '12px', color: 'var(--text-muted)'}}>
                            ❤️ {activity.data.likes?.length || 0} • 💬 {activity.data.comments?.length || 0}
                          </div>
                        </div>
                      )}
                      {activity.type === 'comment' && (
                        <div>
                          <p style={{color: 'var(--text-primary)', lineHeight: '1.4', margin: '0'}}>{activity.data.content.substring(0, 200)}{activity.data.content.length > 200 ? '...' : ''}</p>
                        </div>
                      )}
                      {activity.type === 'like' && (
                        <p style={{color: 'var(--text-muted)', margin: '0'}}>Liked a confession</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="admin-modal-footer">
              <button className="admin-modal-cancel" onClick={() => setSelectedUser(null)}>
                ✕ Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Toast Notification */}
      {toast.visible && (
        <div
          style={{
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            padding: '12px 20px',
            borderRadius: '8px',
            backgroundColor: 
              toast.type === 'success' ? '#4caf50' :
              toast.type === 'error' ? '#f44336' :
              'var(--text-primary)',
            color: 'white',
            fontSize: '14px',
            fontWeight: '500',
            maxWidth: '300px',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
            animation: 'slideIn 0.3s ease-out',
            zIndex: 10000,
          }}
        >
          {toast.message}
        </div>
      )}

      <style>{`
        @keyframes slideIn {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  )
}
