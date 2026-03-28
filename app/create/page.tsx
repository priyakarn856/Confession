'use client'

// This page redirects to home with modal
// Use router.push('/home?create=true') or just click New button on home page
// Keeping this as a fallback route

export default function CreatePage() {
  return (
    <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh'}}>
      <p style={{color: 'var(--text-muted)'}}>Redirecting to confessions...</p>
    </div>
  )
}
