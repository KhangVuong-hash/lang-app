-- ============================================================
-- Viết: loại chủ đề "Mô tả ảnh" - người ra đề upload 1-3 ảnh, học viên viết đoạn mô tả.
--   writing_topics.topic_type  : thêm 'image'
--   writing_topics.image_paths : path ảnh trong bucket 'writing-images' (tối đa 3)
-- App chỉ nhận JPG/PNG/WebP <= 2MB/ảnh, đổi sang WebP và đặt tên uuid trước khi upload.
-- Storage 'writing-images' (private): app đổi ảnh sang WebP <= 2MB, path = {class_id}/{uuid}.webp
--   -> thành viên lớp (giáo viên, học viên active, admin) xem/upload/xoá - khớp policy
--      "writing_topics: members edit" (thành viên được sửa đề, kể cả đổi ảnh).
-- ============================================================

alter table writing_topics drop constraint if exists writing_topics_topic_type_check;
alter table writing_topics
  add constraint writing_topics_topic_type_check
  check (topic_type in ('essay', 'translation', 'image'));

alter table writing_topics
  add column if not exists image_paths text[] not null default '{}',
  add constraint writing_topics_image_paths_max check (cardinality(image_paths) <= 3);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('writing-images', 'writing-images', false, 2097152, array['image/webp'])
on conflict (id) do nothing;

-- helper: thư mục đầu tiên của path là class_id hợp lệ? (tránh lỗi cast khi path rác)
create or replace function public.storage_class_id(object_name text)
returns uuid
language plpgsql
stable
set search_path = ''
as $$
begin
  return ((storage.foldername(object_name))[1])::uuid;
exception when others then
  return null;
end;
$$;

create or replace function public.is_class_member(cid uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select public.is_class_teacher(cid) or public.is_enrolled(cid) or public.is_admin();
$$;

create policy "writing-images: class members read"
on storage.objects for select
to authenticated
using (bucket_id = 'writing-images' and public.is_class_member(public.storage_class_id(name)));

create policy "writing-images: class members upload"
on storage.objects for insert
to authenticated
with check (bucket_id = 'writing-images' and public.is_class_member(public.storage_class_id(name)));

create policy "writing-images: class members delete"
on storage.objects for delete
to authenticated
using (bucket_id = 'writing-images' and public.is_class_member(public.storage_class_id(name)));
