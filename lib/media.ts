import { supabase } from './supabase'

export async function uploadConfessionMedia(
  userId: string,
  file: File
): Promise<{ url: string; type: string } | { error: string }> {
  try {
    // Validate file size (max 10MB)
    const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
    if (file.size > MAX_FILE_SIZE) {
      return { error: 'File size must be less than 10MB' }
    }

    // Validate file type
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/quicktime', // MOV files
    ]

    if (!allowedTypes.includes(file.type)) {
      return {
        error:
          'Only images (JPG, PNG, GIF, WebP) and videos (MP4, WebM, MOV) are supported',
      }
    }

    // Check user block status before upload
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('block_level')
      .eq('id', userId)
      .single()

    if (userError || !userData) {
      return { error: 'Failed to verify user status' }
    }

    if (userData.block_level > 0) {
      return {
        error:
          userData.block_level === 2
            ? 'Your account is suspended'
            : 'Your account is restricted',
      }
    }

    // Determine media type
    const mediaType = file.type.startsWith('image')
      ? 'image'
      : file.type.startsWith('video')
        ? 'video'
        : 'image'

    // Generate unique file name
    const timestamp = Date.now()
    const random = Math.random().toString(36).substring(2, 8)
    const fileExtension = file.name.split('.').pop() || 'bin'
    const fileName = `${userId}/${timestamp}-${random}.${fileExtension}`

    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from('confessions')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false,
      })

    if (error) {
      console.error('Upload error:', error)
      return { error: `Upload failed: ${error.message}` }
    }

    // Get public URL
    const { data: publicData } = supabase.storage
      .from('confessions')
      .getPublicUrl(data.path)

    return {
      url: publicData.publicUrl,
      type: mediaType,
    }
  } catch (error) {
    console.error('Media upload error:', error)
    return { error: 'Failed to upload media' }
  }
}

export async function deleteConfessionMedia(mediaUrl: string) {
  try {
    // Extract file path from URL
    const urlParts = mediaUrl.split('/storage/v1/object/public/confessions/')
    if (urlParts.length !== 2) {
      console.error('Invalid media URL:', mediaUrl)
      return false
    }

    const filePath = decodeURIComponent(urlParts[1])

    const { error } = await supabase.storage
      .from('confessions')
      .remove([filePath])

    if (error) {
      console.error('Delete error:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('Media delete error:', error)
    return false
  }
}
