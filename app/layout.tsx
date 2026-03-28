import type { Metadata } from 'next'
import { Navbar } from '@/components/Navbar'
import './globals.css'
import './media-features.css'

export const metadata: Metadata = {
  title: 'CampusConfess',
  description: 'Share your secrets anonymously on campus',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#ffffff" />
        <meta name="color-scheme" content="light dark" />
      </head>
      <body>
        <Navbar />
        <main className="container">{children}</main>
      </body>
    </html>
  )
}
