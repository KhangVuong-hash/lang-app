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
/** số ảnh tối đa cho một đề "Mô tả ảnh" (khớp check constraint ở DB) */
export const MAX_WRITING_IMAGES = 3;
const SIGNED_URL_TTL = 3600;

/**
 * Upload ảnh đề bài: kiểm tra JPG/PNG/WebP <= 2MB, đổi sang WebP, đặt tên uuid
 * (không giữ tên file gốc). Path = {classId}/{uuid}.webp
 */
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

/** Upload lần lượt; lỗi giữa chừng -> xoá các ảnh đã lên rồi ném lỗi */
export async function uploadWritingImages(
  supabase: SupabaseClient,
  classId: string,
  files: File[]
) {
  const paths: string[] = [];
  try {
    for (const f of files) paths.push(await uploadWritingImage(supabase, classId, f));
    return paths;
  } catch (err) {
    await removeWritingImages(supabase, paths);
    throw err;
  }
}

/** signed URL theo đúng thứ tự paths (ảnh không ký được bị bỏ qua) */
export async function signWritingImages(
  supabase: SupabaseClient,
  paths: string[] | null | undefined
): Promise<{ path: string; url: string }[]> {
  if (!paths?.length) return [];
  const { data } = await supabase.storage
    .from(WRITING_IMAGE_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_TTL);
  const byPath = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return paths.flatMap((path) => {
    const url = byPath.get(path);
    return url ? [{ path, url }] : [];
  });
}

/** Xoá ảnh (bỏ qua lỗi - file mồ côi không ảnh hưởng người dùng) */
export async function removeWritingImages(supabase: SupabaseClient, paths: string[]) {
  if (paths.length) await supabase.storage.from(WRITING_IMAGE_BUCKET).remove(paths);
}

/** một ảnh trong form: ảnh cũ (có path) hoặc ảnh mới chọn (có file, url = object URL) */
export type WritingImageItem = { key: string; url: string; path?: string; file?: File };

export function toImageItems(signed: { path: string; url: string }[]): WritingImageItem[] {
  return signed.map((s) => ({ key: s.path, path: s.path, url: s.url }));
}

/**
 * Upload các ảnh mới trong items (giữ thứ tự), trả về danh sách path cuối cùng
 * và những path vừa upload (để dọn nếu lưu DB lỗi).
 */
export async function uploadImageItems(
  supabase: SupabaseClient,
  classId: string,
  items: WritingImageItem[]
) {
  const newFiles = items.filter((i) => i.file).map((i) => i.file!);
  const uploaded = await uploadWritingImages(supabase, classId, newFiles);
  let n = 0;
  const paths = items.map((i) => i.path ?? uploaded[n++]);
  return { paths, uploaded };
}
