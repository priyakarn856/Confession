'use client'

import { useEffect } from 'react'

interface FullscreenMediaViewerProps {
  isOpen: boolean
  mediaUrl: string
  mediaType: 'image' | 'video'
  onClose: () => void
}

export function FullscreenMediaViewer({
  isOpen,
  mediaUrl,
  mediaType,
  onClose,
}: FullscreenMediaViewerProps) {
  useEffect(() => {
    if (!isOpen) return

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleEscape)
    document.body.style.overflow = 'hidden'

    return () => {
      window.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <>
      <div
        className="fullscreen-media-backdrop"
        onClick={onClose}
        aria-label="Close fullscreen media viewer"
      />
      <div className="fullscreen-media-wrapper">
        <div className="fullscreen-media-card">
          <button
            className="fullscreen-media-close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>

          <div className="fullscreen-media-container">
            {mediaType === 'video' ? (
              <video
                src={mediaUrl}
                controls
                autoPlay
                className="fullscreen-media-element"
              />
            ) : (
              <img
                src={mediaUrl}
                alt="Fullscreen media"
                className="fullscreen-media-element"
              />
            )}
          </div>
        </div>
      </div>
    </>
  )
}
