import * as ImageManipulator from 'expo-image-manipulator';
import { supabase } from './supabase';

// Hermes (RN 0.81) provides a global atob.
function base64ToBytes(base64) {
  const binary = global.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Compress an image and upload it directly to Supabase Storage.
// RLS requires the object path to start with the user's id folder.
// Returns a public URL for public buckets, or the storage path for private
// buckets (admin functions sign those on demand).
export async function uploadImage({ uri, bucket, userId, prefix = 'img' }) {
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1080 } }],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );

  const bytes = base64ToBytes(manipulated.base64);
  const path  = `${userId}/${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;

  if (bucket === 'verification-docs') {
    return path; // private bucket — keep the path, admin signs it
  }
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
