import type { SupabaseClient } from '@supabase/supabase-js';
import { toWebp, validateImage } from './personal-notes';

export type WritingTopicType = 'essay' | 'translation' | 'image';

export const WRITING_TOPIC_TYPES: WritingTopicType[] = ['essay', 'translation', 'image'];

/** nhãn đầy đủ (nút chọn loại, danh sách) */
export const TOPIC_TYPE_LABEL: Record<WritingTopicType, string> = {
  essay: 'Bài luận theo chủ đề',
  translation: 'Dịch đoạn văn',
  image: 'Mô tả ảnh',
};

/** nhãn ngắn (eyebrow trang chi tiết) */
export const TOPIC_TYPE_SHORT: Record<WritingTopicType, string> = {
  essay: 'Bài luận',
  translation: 'Dịch đoạn văn',
  image: 'Mô tả ảnh',
};

export const EDITOR_PLACEHOLDER: Record<WritingTopicType, string> = {
  essay: 'Viết bài của bạn…',
  translation: 'Nhập bản dịch của bạn…',
  image: 'Mô tả những gì bạn thấy trong ảnh…',
};

export function topicTypeLabel(t: string, short = false) {
  const map = short ? TOPIC_TYPE_SHORT : TOPIC_TYPE_LABEL;
  return map[t as WritingTopicType] ?? map.essay;
}

export const WRITING_IMAGE_BUCKET = 'writing-images';
const SIGNED_URL_TTL = 3600;

/** Upload ảnh đề bài: kiểm tra, đổi sang WebP, path = {classId}/{uuid}.webp */
export async function uploadWritingImage(supabase: SupabaseClient, classId: string, file: File) {
  const invalid = validateImage(file);
  if (invalid) throw new Error(invalid);
  const blob = await toWebp(file);
  const path = `${classId}/${crypto.randomUUID()}.webp`;
  const { error } = await supabase.storage
    .from(WRITING_IMAGE_BUCKET)
    .upload(path, blob, { contentType: 'image/webp', cacheControl: '3600' });
  if (error) throw new Error(error.message);
  return path;
}

export async function signWritingImage(supabase: SupabaseClient, path: string | null) {
  if (!path) return null;
  const { data } = await supabase.storage
    .from(WRITING_IMAGE_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL);
  return data?.signedUrl ?? null;
}

/** Xoá ảnh cũ (bỏ qua lỗi - file mồ côi không ảnh hưởng người dùng) */
export async function removeWritingImage(supabase: SupabaseClient, path: string | null) {
  if (path) await supabase.storage.from(WRITING_IMAGE_BUCKET).remove([path]);
}
