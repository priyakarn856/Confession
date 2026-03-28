# 🤫 Confession App - Full Stack Web Application

A modern, privacy-focused confession platform built with Next.js 14, TypeScript, Supabase, and Tailwind CSS.

## Features

✨ **Core Features**
- Anonymous confessions with Google OAuth authentication
- Real-time like and comment system
- User username management and setup
- Admin moderation panel
- Dark mode support with system preferences
- Fully responsive mobile design
- Real-time updates and state management

🎨 **UI/UX**
- Clean, modern design inspired by Reddit
- Dark mode with automatic system preference detection
- Fully responsive for mobile, tablet, and desktop
- Smooth transitions and hover effects
- Optimized performance with Next.js

🔒 **Security**
- Supabase authentication with Google OAuth
- Row-level security (RLS) policies
- Admin-only access control
- Unique constraints on user likes

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS 3 with dark mode
- **Backend**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth + Google OAuth
- **Deployment**: Vercel (optimized)

## Project Structure

```
confession-app/
├── app/
│   ├── layout.tsx           # Root layout with Navbar
│   ├── page.tsx             # Landing page (redirects based on auth)
│   ├── login/
│   │   └── page.tsx         # Google OAuth login
│   ├── setup-username/
│   │   └── page.tsx         # Username creation after signup
│   ├── home/
│   │   └── page.tsx         # Confession feed
│   ├── create/
│   │   └── page.tsx         # Create new confession
│   ├── admin/
│   │   └── page.tsx         # Admin moderation panel
│   ├── auth/
│   │   └── callback/
│   │       └── route.ts     # OAuth callback handler
│   └── globals.css          # Global styles
├── components/
│   ├── Navbar.tsx           # Navigation bar with auth
│   ├── ConfessionCard.tsx    # Confession display component
│   └── CommentSection.tsx    # Comments for confessions
├── lib/
│   ├── supabase.ts          # Supabase client initialization
│   ├── auth.ts              # Authentication functions
│   ├── confessions.ts       # Confession CRUD operations
│   ├── likes.ts             # Like/unlike functionality
│   ├── comments.ts          # Comment operations
│   └── utils.ts             # Utility functions
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.js
├── next.config.js
├── .env.local.example
└── README.md
```

## Quick Start

### 1. Prerequisites

- Node.js 18+ 
- npm or yarn
- Supabase account (https://supabase.com)
- Google OAuth credentials

### 2. Environment Setup

```bash
cp .env.local.example .env.local
```

Fill in the following in `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
NEXT_PUBLIC_ADMIN_EMAIL=your_admin_email@gmail.com
```

### 3. Supabase Setup

#### Create Tables

Go to Supabase Dashboard → SQL Editor and run these queries:

```sql
-- Create users table
create table users (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  username text not null unique,
  created_at timestamp with time zone default now()
);

-- Create confessions table
create table confessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  content text not null,
  created_at timestamp with time zone default now()
);

-- Create likes table with unique constraint
create table likes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  confession_id uuid not null references confessions on delete cascade,
  created_at timestamp with time zone default now(),
  unique(user_id, confession_id)
);

-- Create comments table
create table comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  confession_id uuid not null references confessions on delete cascade,
  content text not null,
  created_at timestamp with time zone default now()
);

-- Create indexes for performance
create index idx_confessions_user_id on confessions(user_id);
create index idx_confessions_created_at on confessions(created_at desc);
create index idx_likes_user_confession on likes(user_id, confession_id);
create index idx_comments_confession_id on comments(confession_id);
create index idx_comments_user_id on comments(user_id);

-- Enable RLS
alter table users enable row level security;
alter table confessions enable row level security;
alter table likes enable row level security;
alter table comments enable row level security;

-- RLS Policies for users
create policy "Users can view any user" on users for select using (true);
create policy "Users can only update their own profile" on users for update using (auth.uid() = id);

-- RLS Policies for confessions
create policy "Everyone can view confessions" on confessions for select using (true);
create policy "Users can only insert their own confessions" on confessions for insert with check (auth.uid() = user_id);
create policy "Users can only delete their own confessions" on confessions for delete using (auth.uid() = user_id);

-- RLS Policies for likes
create policy "Everyone can view likes" on likes for select using (true);
create policy "Users can like confessions" on likes for insert with check (auth.uid() = user_id);
create policy "Users can unlike" on likes for delete using (auth.uid() = user_id);

-- RLS Policies for comments
create policy "Everyone can view comments" on comments for select using (true);
create policy "Users can create comments" on comments for insert with check (auth.uid() = user_id);
create policy "Users can delete their own comments" on comments for delete using (auth.uid() = user_id);
```

#### Setup Google OAuth

1. Go to Google Cloud Console
2. Create OAuth 2.0 credentials (Desktop application)
3. Get your Client ID and Client Secret
4. In Supabase Dashboard → Authentication → Providers → Google
5. Enable and add your credentials
6. Add callback URL: `https://[YOUR_PROJECT].supabase.co/auth/v1/callback`

### 4. Install & Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Usage

### Authentication Flow

1. **Home Page** → Redirects based on auth status
   - Not logged in → `/login`
   - No username → `/setup-username`
   - Has profile → `/home`

2. **Login** → Google OAuth authentication
3. **Setup Username** → Create unique username with validation
4. **Home Feed** → View all confessions with like/comment functionality
5. **Create** → Post new confessions
6. **Admin Panel** → Moderate all confessions (admin only)

### Key Features

**Confessions**
- Create anonymous confessions with max 1000 characters
- View all confessions ordered by newest first
- Like/unlike confessions
- Comment on confessions

**Comments**
- Add comments to confessions
- Delete own comments
- Real-time comment display

**Admin**
- Access restricted to configured admin email
- View all confessions
- Delete any confession for moderation

**Dark Mode**
- Toggle in navbar
- Persists to localStorage
- Respects system preferences

## Dark Mode & Mobile Support

### Dark Mode
- Automatic detection of system preferences
- Manual toggle in navbar (🌙/☀️)
- Persisted to localStorage
- All components fully styled for both modes

### Mobile Responsive
- Optimized for all screen sizes
- Touch-friendly buttons and inputs
- Responsive text sizes
- Mobile-optimized navigation
- Portrait and landscape support

## Styling Details

### Tailwind Configuration
- Dark mode enabled with `darkMode: 'class'`
- Custom dark colors (dark-bg, dark-surface, dark-border)
- Responsive breakpoints
- Custom scrollbar styling

### Color Scheme
**Light Mode**: Clean white with gray accents
**Dark Mode**: Dark gray (#0f1419) background with lighter surfaces

## API Routes

- `POST /auth/callback` - OAuth callback handler

## Database Schema

### users
- id (UUID, PK)
- email (text)
- username (text, unique)
- created_at (timestamp)

### confessions
- id (UUID, PK)
- user_id (UUID, FK)
- content (text)
- created_at (timestamp)

### likes
- id (UUID, PK)
- user_id (UUID, FK)
- confession_id (UUID, FK)
- unique(user_id, confession_id)
- created_at (timestamp)

### comments
- id (UUID, PK)
- user_id (UUID, FK)
- confession_id (UUID, FK)
- content (text)
- created_at (timestamp)

## Deployment on Vercel

1. Push code to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy automatically on push

```bash
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel env add NEXT_PUBLIC_ADMIN_EMAIL
```

## Performance Optimizations

- ✅ Server components for better performance
- ✅ Client components only where interaction needed
- ✅ Image optimization for Google avatars
- ✅ Database indexes on frequently queried columns
- ✅ Efficient real-time state management
- ✅ Next.js 14 with App Router benefits
- ✅ Tailwind CSS for minimal CSS output

## Security Features

- ✅ Row-Level Security (RLS) on all tables
- ✅ Google OAuth for secure authentication
- ✅ Admin email verification
- ✅ CORS configured properly
- ✅ Environment variables for sensitive data
- ✅ Unique constraints on user relationships

## Error Handling

- ✅ Auth state checks on protected pages
- ✅ Loading states for all async operations
- ✅ Error messages for user feedback
- ✅ Graceful redirects on auth failures
- ✅ Input validation on forms

## Future Enhancements

- [ ] Real-time updates with Supabase subscriptions
- [ ] User profiles and statistics
- [ ] Categories/tags for confessions
- [ ] Advanced search and filtering
- [ ] Push notifications
- [ ] Email notifications
- [ ] Two-factor authentication
- [ ] Rate limiting

## Troubleshooting

### "Connection refused" error
- Check Supabase URL and keys in `.env.local`
- Verify network connectivity

### Google OAuth not working
- Confirm authorized redirect URIs in Google Console
- Check callback URL matches Supabase configuration
- Clear browser cookies and try again

### "Permission denied" / "403 Forbidden" / RLS errors
- **See [FIX-RLS-ERRORS.md](./FIX-RLS-ERRORS.md) for comprehensive guide**
- Run `fix-rls-policies.sql` in Supabase SQL Editor
- Most common cause: RLS INSERT policy missing for users table
- Check RLS is enabled on all tables

### Username already taken
- Username must be unique
- Try adding numbers or underscores

### Admin panel not accessible
- Verify `NEXT_PUBLIC_ADMIN_EMAIL` matches your Supabase auth email
- Check capitalization and spacing

For more detailed troubleshooting, see:
- [SETUP.md](./SETUP.md) - Setup instructions & common errors
- [FIX-RLS-ERRORS.md](./FIX-RLS-ERRORS.md) - RLS troubleshooting guide
- [DATABASE.md](./DATABASE.md) - Database schema reference

## Contributing

This is a personal project. Feel free to fork and customize!

## License

MIT

---

Built with ❤️ for sharing confessions anonymously.
#   C o n f e s s i o n  
 