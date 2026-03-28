'use client'

import { useState } from 'react'
import { createConfession } from '@/lib/confessions'
import { uploadConfessionMedia, deleteConfessionMedia } from '@/lib/media'
import { GifStickerPicker } from './GifStickerPicker'
import type { User } from '@supabase/supabase-js'

interface CreateConfessionModalProps {
  isOpen: boolean
  onClose: () => void
  user: User | null
  blockLevel: number
  onSuccess: () => void
}

export function CreateConfessionModal({
  isOpen,
  onClose,
  user,
  blockLevel,
  onSuccess,
}: CreateConfessionModalProps) {
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [submitLoading, setSubmitLoading] = useState(false)
  const [mediaFiles, setMediaFiles] = useState<File[]>([])
  const [mediaPreviews, setMediaPreviews] = useState<
    Array<{ preview: string; type: 'image' | 'video' }>
  >([])
  const [uploadingMedia, setUploadingMedia] = useState(false)
  const [mediaUrls, setMediaUrls] = useState<string[]>([])
  const [showGifPicker, setShowGifPicker] = useState(false)
  const [selectedGifUrls, setSelectedGifUrls] = useState<string[]>([])

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    setError('')

    const newFiles: File[] = []
    const newPreviews: Array<{ preview: string; type: 'image' | 'video' }> = []

    for (const file of files) {
      // Validate file type
      let mediaType: 'image' | 'video' | null = null
      if (file.type.startsWith('image')) {
        mediaType = 'image'
      } else if (file.type.startsWith('video')) {
        mediaType = 'video'
      } else {
        setError('Unsupported file type. Please use image or video.')
        continue
      }

      // Create preview
      const reader = new FileReader()
      reader.onload = (event) => {
        const preview = event.target?.result as string
        newPreviews.push({ preview, type: mediaType! })

        if (newPreviews.length === files.length) {
          setMediaFiles((prev) => [...prev, ...newFiles])
          setMediaPreviews((prev) => [...prev, ...newPreviews])
        }
      }
      reader.readAsDataURL(file)
      newFiles.push(file)
    }

    // Reset input
    e.target.value = ''
  }

  const handleRemoveMedia = async (index: number) => {
    // Only delete from server if already uploaded
    if (index < mediaUrls.length && mediaUrls[index]) {
      await deleteConfessionMedia(mediaUrls[index])
    }

    // Remove from state
    setMediaFiles((prev) => prev.filter((_, i) => i !== index))
    setMediaPreviews((prev) => prev.filter((_, i) => i !== index))
    setMediaUrls((prev) => prev.filter((_, i) => i !== index))
  }

  const handleAutoExpandTextarea = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const textarea = e.target
    setContent(textarea.value)
    
    // Auto-expand logic
    textarea.style.height = 'auto'
    textarea.style.height = Math.min(textarea.scrollHeight, 300) + 'px'
  }

  const handleSelectGif = async (gifUrl: string) => {
    // If already selected, deselect
    if (selectedGifUrls.includes(gifUrl)) {
      setSelectedGifUrls((prev) => prev.filter((url) => url !== gifUrl))
      setMediaPreviews((prev) =>
        prev.filter((item) => item.preview !== gifUrl)
      )
      return
    }

    // Add to selected
    setSelectedGifUrls((prev) => [...prev, gifUrl])
    setMediaPreviews((prev) => [...prev, { preview: gifUrl, type: 'image' }])
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!content.trim()) {
      setError('Confession cannot be empty')
      return
    }

    if (content.length > 1000) {
      setError('Confession cannot exceed 1000 characters')
      return
    }

    setSubmitLoading(true)

    let uploadedMediaUrls = [...mediaUrls]

    // Upload new media files (those without URLs yet)
    if (mediaFiles.length > 0 || selectedGifUrls.length > 0) {
      setUploadingMedia(true)

      const toUpload = mediaFiles.slice(mediaUrls.length)
      for (const file of toUpload) {
        const uploadResult = await uploadConfessionMedia(user!.id, file)

        if ('error' in uploadResult) {
          setError(uploadResult.error)
          setSubmitLoading(false)
          setUploadingMedia(false)
          return
        }

        uploadedMediaUrls.push(uploadResult.url)
      }

      setMediaUrls(uploadedMediaUrls)
      setUploadingMedia(false)
    }

    // Create confession with first media (or all? depends on backend)
    // For now, use first media if exists
    const firstMediaUrl = uploadedMediaUrls.length > 0 ? uploadedMediaUrls[0] : ''
    const firstMediaType =
      mediaPreviews.length > 0 ? mediaPreviews[0].type : undefined

    const confession = await createConfession(
      user!.id,
      content,
      firstMediaUrl,
      firstMediaType
    )

    setSubmitLoading(false)

    if (confession && 'error' in confession) {
      setError(confession.error)
      // Clean up uploaded files on error
      for (const url of uploadedMediaUrls) {
        if (!mediaUrls.includes(url)) {
          await deleteConfessionMedia(url)
        }
      }
    } else if (confession && 'id' in confession) {
      setContent('')
      setMediaFiles([])
      setMediaPreviews([])
      setMediaUrls([])
      setSelectedGifUrls([])
      onClose()
      onSuccess()
    } else {
      setError('Failed to create confession')
    }
  }

  const handleCancel = async () => {
    // Clean up uploaded media
    for (let i = 0; i < mediaUrls.length; i++) {
      await handleRemoveMedia(i)
    }
    setContent('')
    setError('')
    setMediaFiles([])
    setMediaPreviews([])
    setMediaUrls([])
    setSelectedGifUrls([])
    onClose()
  }

  if (!isOpen) return null

  // Level 2: Completely blocked
  if (blockLevel === 2) {
    return (
      <>
        <div className="modal-overlay" onClick={onClose} />
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title">🚫 Account Suspended</h2>
          </div>
          <div className="modal-form">
            <div style={{ padding: '20px', textAlign: 'center' }}>
              <p
                style={{
                  color: 'var(--wine)',
                  marginBottom: '16px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                }}
              >
                Your account has been permanently suspended.
              </p>
              <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                You no longer have access to this platform.
              </p>
              <button
                className="submit-btn"
                onClick={onClose}
                style={{ marginTop: '16px' }}
              >
                ✕ Close
              </button>
            </div>
          </div>
        </div>
      </>
    )
  }

  // Level 1: Restricted from creating
  if (blockLevel === 1) {
    return (
      <>
        <div className="modal-overlay" onClick={onClose} />
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title">⚠️ Account Restricted</h2>
          </div>
          <div className="modal-form">
            <div style={{ padding: '20px', textAlign: 'center' }}>
              <p
                style={{
                  color: 'var(--wine)',
                  marginBottom: '16px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                }}
              >
                Your account is restricted.
              </p>
              <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                You cannot create confessions, comment, or like at this time. You
                can still view existing confessions.
              </p>
              <button
                className="submit-btn"
                onClick={onClose}
                style={{ marginTop: '16px' }}
              >
                ✕ Close
              </button>
            </div>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="modal-overlay" onClick={handleCancel} />
      <div className="modal-content">
        <div className="modal-header">
          <h2 className="modal-title">💌 Share Your Heart</h2>
          <p className="modal-subtitle">
            What's on your mind? Share your confession anonymously...
          </p>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="modal-field">
            <label className="modal-label">YOUR CONFESSION</label>
            <div className="textarea-wrapper">
              <textarea
                ref={(el) => {
                  if (el && content) {
                    el.style.height = 'auto'
                    el.style.height = el.scrollHeight + 'px'
                  }
                }}
                value={content}
                onChange={handleAutoExpandTextarea}
                placeholder="Open your heart here... Share your thoughts, feelings, and deepest secrets..."
                rows={1}
                className="modal-textarea modal-textarea-auto"
                disabled={submitLoading || uploadingMedia}
              />
              <div className="textarea-actions">
                <span style={{ marginLeft: 'auto' }} />
              </div>
            </div>
            <div className="modal-footer">
              <p className="modal-hint">Maximum 1000 characters</p>
              <p
                className={`modal-count ${content.length > 1000 ? 'modal-count-error' : ''}`}
              >
                {content.length}/1000
              </p>
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">
              📸 MEDIA ({mediaPreviews.length})
            </label>

            {/* Media Preview Grid */}
            {mediaPreviews.length > 0 && (
              <div className="media-previews-container">
                {mediaPreviews.map((item, index) => (
                  <div key={index} className="media-preview-item">
                    {item.type === 'image' ? (
                      <img
                        src={item.preview}
                        alt={`Preview ${index + 1}`}
                        loading="lazy"
                      />
                    ) : (
                      <video controls>
                        <source src={item.preview} />
                      </video>
                    )}
                    <button
                      type="button"
                      className="media-remove-icon"
                      onClick={() => handleRemoveMedia(index)}
                      disabled={submitLoading || uploadingMedia}
                      title="Remove media"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Upload Area with GIF Picker */}
            <div className="media-upload-area">
              <div className="media-upload-section">
                {/* Upload Area */}
                <label className="media-upload-label">
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={handleFileSelect}
                    disabled={submitLoading || uploadingMedia}
                    style={{ display: 'none' }}
                  />
                  <div className="media-upload-box">
                    <span style={{ fontSize: '24px' }}>📸</span>
                    <p>Click to upload or drop images/videos</p>
                    <small>JPG, PNG, GIF, MP4 (Max 10MB each)</small>
                  </div>
                </label>
              </div>

              {/* GIF Picker Button */}
              <div className="gif-picker-wrapper">
                <button
                  type="button"
                  className="gif-picker-btn"
                  onClick={() => setShowGifPicker(!showGifPicker)}
                  disabled={submitLoading || uploadingMedia}
                  title="Add GIF or sticker"
                >
                  🎬
                </button>
                {showGifPicker && (
                  <GifStickerPicker
                    isOpen={showGifPicker}
                    onClose={() => setShowGifPicker(false)}
                    onSelect={handleSelectGif}
                    multiSelect={true}
                    selectedGifs={selectedGifUrls}
                  />
                )}
              </div>
            </div>
          </div>

          {error && (
            <div className="modal-error">
              <p>{error}</p>
            </div>
          )}

          <div className="modal-actions">
            <button
              type="submit"
              disabled={submitLoading || uploadingMedia}
              className="modal-btn modal-btn-primary"
            >
              {uploadingMedia
                ? '📤 Uploading...'
                : submitLoading
                  ? '💭 Sharing...'
                  : '✨ Share Confession'}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="modal-btn modal-btn-secondary"
              disabled={submitLoading || uploadingMedia}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </>
  )
}
