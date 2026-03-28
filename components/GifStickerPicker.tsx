'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

interface GifStickerPickerProps {
  isOpen: boolean
  onClose: () => void
  onSelect: (gifUrl: string) => void
  multiSelect?: boolean
  selectedGifs?: string[]
}

export function GifStickerPicker({
  isOpen,
  onClose,
  onSelect,
  multiSelect = false,
  selectedGifs = [],
}: GifStickerPickerProps) {
  const [search, setSearch] = useState('')
  const [gifs, setGifs] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const gridRef = useRef<HTMLDivElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const currentSearchRef = useRef('')
  const [isDragging, setIsDragging] = useState(false)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [modalPos, setModalPos] = useState({ x: 0, y: 0 })

  const GIPHY_API_KEY = process.env.NEXT_PUBLIC_GIPHY_API_KEY
  const GIFS_PER_PAGE = 16

  useEffect(() => {
    if (isOpen && !search) {
      setOffset(0)
      setGifs([])
      setHasMore(true)
      loadTrendingGifs(0)
    }
  }, [isOpen])

  const loadTrendingGifs = async (newOffset: number) => {
    if (!GIPHY_API_KEY) {
      setError('GIF feature not configured')
      return
    }

    if (loading || !hasMore) return

    setLoading(true)
    try {
      const response = await fetch(
        `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=${GIFS_PER_PAGE}&offset=${newOffset}`
      )
      const data = await response.json()
      const newGifs = data.data || []
      
      setGifs((prev) => (newOffset === 0 ? newGifs : [...prev, ...newGifs]))
      setHasMore(newGifs.length === GIFS_PER_PAGE)
      setOffset(newOffset + GIFS_PER_PAGE)
      setError('')
    } catch (err) {
      setError('Failed to load GIFs')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const searchGifs = async (query: string, newOffset: number) => {
    if (!query.trim() || !GIPHY_API_KEY) return

    if (loading || !hasMore) return

    setLoading(true)
    try {
      const response = await fetch(
        `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=${GIFS_PER_PAGE}&offset=${newOffset}`
      )
      const data = await response.json()
      const newGifs = data.data || []
      
      setGifs((prev) => (newOffset === 0 ? newGifs : [...prev, ...newGifs]))
      setHasMore(newGifs.length === GIFS_PER_PAGE)
      setOffset(newOffset + GIFS_PER_PAGE)
      setError('')
    } catch (err) {
      setError('Failed to search GIFs')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value
    setSearch(query)
    setOffset(0)
    setGifs([])
    setHasMore(true)
    currentSearchRef.current = query
    
    if (query.trim()) {
      searchGifs(query, 0)
    } else {
      loadTrendingGifs(0)
    }
  }

  const handleSelectGif = (gifUrl: string) => {
    onSelect(gifUrl)
    if (!multiSelect) {
      // Single select mode: close after selection
      onClose()
      setSearch('')
      setGifs([])
    }
  }

  const isGifSelected = (gifUrl: string) => {
    return selectedGifs.includes(gifUrl)
  }

  // Draggable functionality
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!modalRef.current) return
    
    // Only start dragging from the header
    if (!(e.target as HTMLElement).closest('.gif-picker-header')) return
    
    setIsDragging(true)
    setDragOffset({
      x: e.clientX - modalPos.x,
      y: e.clientY - modalPos.y,
    })
  }

  useEffect(() => {
    if (!isDragging) return

    const handleMouseMove = (e: MouseEvent) => {
      setModalPos({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y,
      })
    }

    const handleMouseUp = () => {
      setIsDragging(false)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging, dragOffset])

  // Infinite scroll: load more when reaching bottom
  const handleScroll = useCallback(() => {
    if (!gridRef.current) return

    const { scrollTop, scrollHeight, clientHeight } = gridRef.current
    const isNearBottom = scrollHeight - (scrollTop + clientHeight) < 200

    if (isNearBottom && hasMore && !loading) {
      if (currentSearchRef.current) {
        searchGifs(currentSearchRef.current, offset)
      } else {
        loadTrendingGifs(offset)
      }
    }
  }, [offset, hasMore, loading])

  useEffect(() => {
    const grid = gridRef.current
    if (!grid) return

    grid.addEventListener('scroll', handleScroll)
    return () => grid.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  if (!isOpen) return null

  return (
    <>
      <div className="gif-picker-modal-backdrop" onClick={onClose} />
      <div 
        className={`gif-picker-modal ${isDragging ? 'dragging' : ''}`}
        ref={modalRef}
        style={{
          transform: `translate(calc(-50% + ${modalPos.x}px), calc(-50% + ${modalPos.y}px))`,
        }}
      >
        <div 
          className="gif-picker-header"
          onMouseDown={handleMouseDown}
        >
          <h3 className="gif-picker-title">🎬 GIF & Stickers</h3>
          <button
            className="gif-picker-close-btn"
            onClick={onClose}
            title="Close GIF picker"
            type="button"
          >
            ✕
          </button>
        </div>

        <div className="gif-picker-dropdown">
          <div className="gif-picker-search">
            <input
              type="text"
              placeholder="Search GIFs..."
              value={search}
              onChange={handleSearch}
              autoFocus
              className="gif-search-input"
            />
          </div>

          {error && <div className="gif-picker-error">{error}</div>}

          {!GIPHY_API_KEY && (
            <div className="gif-picker-error">
              🔧 GIF feature requires NEXT_PUBLIC_GIPHY_API_KEY environment variable
            </div>
          )}

          {gifs.length > 0 ? (
            <div className="gif-picker-grid" ref={gridRef}>
              {gifs.map((gif) => {
                const gifUrl = gif.images.downsized.url
                const isSelected = isGifSelected(gifUrl)
                return (
                  <button
                    key={gif.id}
                    className={`gif-picker-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelectGif(gifUrl)}
                    title={gif.title}
                    type="button"
                  >
                    <img
                      src={gif.images.preview_gif.url}
                      alt={gif.title}
                      loading="lazy"
                    />
                  </button>
                )
              })}
              {loading && (
                <div style={{ 
                  gridColumn: '1 / -1',
                  padding: '12px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: '12px'
                }}>
                  Loading more GIFs...
                </div>
              )}
            </div>
          ) : (
            !loading && (
              <div className="gif-picker-empty">
                {search ? 'No GIFs found' : 'No trending GIFs available'}
              </div>
            )
          )}
        </div>
      </div>
    </>
  )
}
