# Mô hình dữ liệu

Nguồn sự thật: `supabase/migrations/` (migration đầu tiên `*_initial_schema.sql`).

## Bảng chính

```
auth.users (Supabase)
  └─ profiles (id = auth.users.id)          role: admin | user
                                            full_name, avatar_url, bio

languages (code PK: en/zh/ja/ko, name)

classes (teacher_id → profiles, language_code → languages)
  ├─ class_skills (class_id, skill_type: listening|speaking|writing|reading, is_enabled)
  │                UNIQUE(class_id, skill_type)
  └─ enrollments (class_id, student_id → profiles, status)   UNIQUE(class_id, student_id)

listening_lessons (class_id, youtube_url, youtube_video_id, transcript_source)
  └─ listening_script_segments (lesson_id, order_index, start_seconds, end_seconds, text_content)

speaking_lessons (class_id, source_url, source_type, youtube_video_id)
  ├─ speaking_script_segments (lesson_id, order_index, start/end_seconds, text_content)
  └─ speaking_submissions (segment_id, student_id, audio_storage_path)

writing_topics (class_id, teacher_id, topic_type: essay|translation|image, prompt, source_text, image_paths[≤3])
  └─ writing_submissions (topic_id, student_id, content, status: draft|submitted|reviewed)
       UNIQUE(topic_id, student_id)
       └─ writing_reviews (submission_id, teacher_id, feedback, score, inline_comments jsonb)

vocabulary_notes (+ part_of_speech?) / grammar_notes (user_id → profiles, class_id?, language_code?, synonyms?)  - sổ tay riêng

study_categories (owner_id → profiles, name, color 0-7)  - danh mục học do user tự tạo
study_schedules (owner_id → profiles, category_id? → study_categories, weekdays smallint[], start/end_time, starts_on, ends_on?, interval_weeks)  - thời khóa biểu tự học
  ├─ study_schedule_exceptions (schedule_id, owner_id, occurs_on, status: cancelled|rescheduled, new_date/start/end?)
  │    UNIQUE(schedule_id, occurs_on)
  └─ study_session_logs (schedule_id, owner_id, occurs_on, completed, actual_minutes?)  - kết quả từng buổi, dùng cho /profile/stats
       UNIQUE(schedule_id, occurs_on)

vocab_decks (slug, title, categories text[])  - bộ từ dùng chung (VD: FCE), chỉ admin sửa
  └─ vocab_deck_words (deck_id, position, word, type, meaning_vi, example?, category)
       └─ vocab_word_progress (user_id, word_id, deck_id, known, correct/wrong_count, srs_box 1-5?, due_on?)  - tiến độ riêng từng user
            PK(user_id, word_id)

personal_notes (owner_id → profiles, skill? skill_type, category_id? → note_categories, title?, content? (HTML), image_paths text[] ≤ 20, pinned)  - ghi chú tab Language (skill null = ghi chú cũ chưa phân loại)
note_categories (owner_id → profiles, skill skill_type, name)  - danh mục ghi chú do người dùng tạo, riêng từng kỹ năng; FK ghép (category_id, owner_id, skill), xoá danh mục → category_id null
```

## Trigger

| Trigger | Khi | Việc |
|---|---|---|
| `on_auth_user_created` | INSERT `auth.users` | tạo `profiles` role `user`, đọc `full_name` từ metadata |
| `on_class_created` | INSERT `classes` | tạo 4 dòng `class_skills` (reading `is_enabled=false`) |
| `trg_prevent_self_role_escalation` | UPDATE `profiles` | chặn user tự đổi `role` (RLS là row-level, không chặn được cột) |
| `trg_writing_submissions_updated_at` | UPDATE `writing_submissions` | tự bump `updated_at` |
| `set_audit_fields()` (trg_audit_*) | UPDATE `classes` / `listening_lessons` / `speaking_lessons` / `writing_topics` | tự set `updated_at = now()`, `updated_by = auth.uid()` |

**Soft delete + audit:** 4 bảng trên có `created_by`, `updated_at/by`, `deleted_at/by`.
Nút "Xoá" chỉ set `deleted_at`/`deleted_by` (không DELETE). Mọi truy vấn đọc lọc
`deleted_at is null`; policy hướng học sinh cũng thêm điều kiện đó. Segments
(`*_script_segments`) vẫn xoá cứng vì bị thay toàn bộ khi sửa script.

Mọi SECURITY DEFINER function đặt `search_path = ''` + schema-qualify (chuẩn Supabase advisor).

## RLS

Bật trên **mọi** bảng public (kể cả `languages` - chỉ đọc, không ai ghi qua API).
Mọi policy giới hạn `to authenticated`. Ba hàm `security definer` làm helper:

- `is_admin()` - user hiện tại có role admin
- `is_enrolled(class_id)` - đang là học sinh active của lớp
- `is_class_teacher(class_id)` - là giáo viên của lớp

Mẫu chung: giáo viên `FOR ALL` trên nội dung lớp mình; học sinh `FOR SELECT` nếu enrolled;
bài nộp / ghi âm / sổ tay là **owner-only** (`user_id/student_id = auth.uid()`); admin thấy tất cả.
Riêng `writing_submissions` có thêm policy `FOR UPDATE` cho giáo viên (đổi status → reviewed).
`writing_reviews` có `UNIQUE(submission_id)` (app dùng upsert onConflict).

## Storage

Bucket `speaking-recordings` (private). Quy ước path: `{user_id}/{segment_id}-{timestamp}.webm`.

Bucket `personal-notes` (private, chỉ nhận `image/webp` ≤ 2MB): ảnh đính kèm ghi chú cá nhân,
path `{user_id}/{uuid}.webp`. App (`lib/personal-notes.ts`) chỉ nhận JPG/PNG/WebP ≤ 2MB, đổi
sang WebP bằng canvas và đặt tên uuid (không giữ tên file gốc) trước khi upload. Chủ sở hữu
upload/đọc/xoá trong thư mục của mình; ảnh hiển thị qua signed URL (1 giờ). Gỡ ảnh khỏi ghi
chú → xoá file khi lưu; đóng hộp thoại không lưu → xoá ảnh vừa upload.
Policy: chủ sở hữu upload/đọc file trong thư mục tên bằng `auth.uid()`. Giáo viên nghe lại
bài học sinh → dự kiến dùng signed URL sinh phía server (service role) - **chưa làm**.

Bucket `writing-images` (private, chỉ nhận `image/webp` ≤ 2MB): ảnh đề bài loại "Mô tả ảnh"
(`writing_topics.image_paths`, tối đa 3 ảnh). Path: `{class_id}/{uuid}.webp` (policy upload chặn tên/đuôi khác; app đổi JPG/PNG/WebP ≤ 2MB sang WebP
bằng canvas, trình duyệt không mã hoá được WebP thì báo lỗi, không upload). Thành viên lớp (`is_class_member`:
giáo viên, học viên active, admin) được xem/upload/xoá; app hiển thị qua signed URL (1 giờ).

**Sổ tay = HTML:** các cột chữ của `vocabulary_notes` / `grammar_notes` (`term`/`title`,
`meaning`/`explanation`, `example_sentence`, `synonyms`) lưu HTML chỉ gồm `b strong i em u br p div`
(không thuộc tính). `lib/rich-text.ts` lọc khi lưu và khi render; nhập qua
`components/ui/RichTextEditor.tsx`, hiển thị qua `components/ui/RichText.tsx`.

**Thời khóa biểu tự học:** mỗi user tự xếp lịch cho bản thân tại `/profile/schedule`
(owner-only như sổ tay). DB chỉ lưu *quy tắc lặp* theo tuần (buổi đơn lẻ = `starts_on = ends_on`)
và *ngoại lệ* cho từng buổi (huỷ / dời). Các buổi cụ thể được sinh trong app bởi
`lib/schedule.ts` (`expandOccurrences`) - ngày là chuỗi `YYYY-MM-DD` giờ địa phương, không đổi múi giờ.
Xoá lịch = soft delete (`deleted_at`).
