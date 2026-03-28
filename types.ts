declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NEXT_PUBLIC_SUPABASE_URL: string
      NEXT_PUBLIC_SUPABASE_ANON_KEY: string
      SUPABASE_SERVICE_ROLE_KEY: string
      NEXT_PUBLIC_ADMIN_EMAIL: string
      NEXT_PUBLIC_GIPHY_API_KEY?: string
    }
  }
}

export type Confession = {
  id: string
  content: string
  user_id: string
  created_at: string
  media_url?: string
  media_type?: 'image' | 'video'
  users: {
    username: string
    email: string
  }
  likes: Array<{ count: number }>
  comments: Array<{ count: number }>
}

export type UserProfile = {
  id: string
  email: string
  username: string
  created_at: string
}

export type Comment = {
  id: string
  content: string
  user_id: string
  confession_id: string
  created_at: string
  users: {
    username: string
    email: string
  }
}

export type Like = {
  id: string
  user_id: string
  confession_id: string
  created_at: string
}
