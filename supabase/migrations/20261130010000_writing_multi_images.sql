-- ============================================================
-- "Mô tả ảnh": 1 ảnh -> tối đa 3 ảnh mỗi đề.
--   writing_topics.image_path (text) -> image_paths (text[], cardinality <= 3)
-- App chỉ nhận JPG/PNG/WebP <= 2MB/ảnh, đổi sang WebP và đặt tên uuid trước khi upload
-- (bucket 'writing-images' tạo ở migration 20261130000000).
-- Storage: upload chỉ nhận path {class_id}/{uuid}.webp (bucket chỉ nhận image/webp ≤ 2MB).
-- Idempotent: chạy lại nhiều lần không lỗi (có thể đã chạy tay trên SQL editor).
-- ============================================================

alter table writing_topics
  add column if not exists image_paths text[] not null default '{}';

-- chuyển dữ liệu từ cột 1 ảnh cũ rồi bỏ cột
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'writing_topics' and column_name = 'image_path'
  ) then
    update public.writing_topics
      set image_paths = array[image_path]
      where image_path is not null and cardinality(image_paths) = 0;
    alter table public.writing_topics drop column image_path;
  end if;
end;
$$;

alter table writing_topics drop constraint if exists writing_topics_image_paths_max;
alter table writing_topics
  add constraint writing_topics_image_paths_max check (cardinality(image_paths) <= 3);

-- đảm bảo cấu hình bucket (2MB, chỉ WebP, private)
update storage.buckets
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/webp']
  where id = 'writing-images';

-- Upload chỉ nhận đúng quy ước của app: {class_id}/{uuid}.webp
-- (bucket đã chặn mime khác image/webp; policy chặn thêm tên file tuỳ ý / đuôi khác .webp)
drop policy if exists "writing-images: class members upload" on storage.objects;
create policy "writing-images: class members upload"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'writing-images'
  and name ~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
  and public.is_class_member(public.storage_class_id(name))
);
