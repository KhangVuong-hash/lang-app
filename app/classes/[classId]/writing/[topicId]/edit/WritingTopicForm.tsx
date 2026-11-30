'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import PageHeader from '@/components/ui/PageHeader';
import Spinner from '@/components/ui/Spinner';
import TopicImageField from '@/components/writing/TopicImageField';
import {
  TOPIC_TYPE_LABEL,
  WRITING_TOPIC_TYPES,
  removeWritingImage,
  uploadWritingImage,
  type WritingTopicType,
} from '@/lib/writing';

export default function WritingTopicForm({
  classId,
  topic,
  imageUrl,
}: {
  classId: string;
  topic: any;
  imageUrl: string | null;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [topicType, setTopicType] = useState<WritingTopicType>(topic.topic_type);
  const [title, setTitle] = useState(topic.title ?? '');
  const [prompt, setPrompt] = useState(topic.prompt ?? '');
  const [sourceText, setSourceText] = useState(topic.source_text ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề.');
      return;
    }
    if (topicType === 'image' && !imageFile && !topic.image_path) {
      setError('Vui lòng chọn ảnh cần mô tả.');
      return;
    }
    setSaving(true);
    setError(null);

    const oldPath: string | null = topic.image_path ?? null;
    let imagePath: string | null = topicType === 'image' ? oldPath : null;
    if (topicType === 'image' && imageFile) {
      try {
        imagePath = await uploadWritingImage(supabase, classId, imageFile);
      } catch (err) {
        setSaving(false);
        setError(err instanceof Error ? err.message : 'Không tải được ảnh lên.');
        return;
      }
    }

    const { error } = await supabase
      .from('writing_topics')
      .update({
        topic_type: topicType,
        title: title.trim(),
        prompt: topicType !== 'translation' ? prompt.trim() || null : null,
        source_text: topicType === 'translation' ? sourceText.trim() || null : null,
        image_path: imagePath,
      })
      .eq('id', topic.id);

    setSaving(false);
    if (error) {
      if (imagePath !== oldPath) await removeWritingImage(supabase, imagePath);
      setError(error.message);
      return;
    }
    // ảnh cũ không còn dùng (đổi ảnh hoặc đổi sang loại khác)
    if (oldPath && oldPath !== imagePath) await removeWritingImage(supabase, oldPath);
    router.refresh();
    router.push(`/classes/${classId}/writing/${topic.id}`);
  }

  return (
    <div className="container-page py-8">
      <PageHeader
        back={{ href: `/classes/${classId}/writing/${topic.id}`, label: 'Chủ đề viết' }}
        title="Sửa chủ đề viết"
      />

      <form onSubmit={handleSubmit} className="card space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {WRITING_TOPIC_TYPES.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setTopicType(t)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                topicType === t ? 'bg-brand text-white' : 'bg-paper text-ink-soft'
              }`}
            >
              {TOPIC_TYPE_LABEL[t]}
            </button>
          ))}
        </div>

        <div>
          <label className="field-label">
            Tiêu đề <span className="text-danger">*</span>
          </label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
        </div>

        {topicType === 'essay' && (
          <div>
            <label className="field-label">Đề bài / chủ đề</label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              className="textarea"
            />
          </div>
        )}

        {topicType === 'translation' && (
          <div>
            <label className="field-label">Đoạn văn cần dịch</label>
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              rows={6}
              className="textarea"
            />
          </div>
        )}

        {topicType === 'image' && (
          <>
            <TopicImageField file={imageFile} onChange={setImageFile} currentUrl={imageUrl} />
            <div>
              <label className="field-label">Yêu cầu (tuỳ chọn)</label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                className="textarea"
              />
            </div>
          </>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex gap-2">
          <button disabled={saving} className="btn-primary">
            {saving && <Spinner />}
            {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
          <a href={`/classes/${classId}/writing/${topic.id}`} className="btn-secondary">
            Huỷ
          </a>
        </div>
      </form>
    </div>
  );
}
