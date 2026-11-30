'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import PageHeader from '@/components/ui/PageHeader';
import Spinner from '@/components/ui/Spinner';
import TopicImagesField from '@/components/writing/TopicImagesField';
import {
  TOPIC_TYPE_LABEL,
  WRITING_TOPIC_TYPES,
  removeWritingImages,
  uploadImageItems,
  type WritingImageItem,
  type WritingTopicType,
} from '@/lib/writing';

export default function WritingTopicForm({
  classId,
  topic,
  images: initialImages,
}: {
  classId: string;
  topic: any;
  images: WritingImageItem[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [topicType, setTopicType] = useState<WritingTopicType>(topic.topic_type);
  const [title, setTitle] = useState(topic.title ?? '');
  const [prompt, setPrompt] = useState(topic.prompt ?? '');
  const [sourceText, setSourceText] = useState(topic.source_text ?? '');
  const [images, setImages] = useState<WritingImageItem[]>(initialImages);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề.');
      return;
    }
    if (topicType === 'image' && images.length === 0) {
      setError('Vui lòng chọn ít nhất 1 ảnh cần mô tả.');
      return;
    }
    setSaving(true);
    setError(null);

    const oldPaths: string[] = topic.image_paths ?? [];
    let imagePaths: string[] = [];
    let uploaded: string[] = [];
    if (topicType === 'image') {
      try {
        ({ paths: imagePaths, uploaded } = await uploadImageItems(supabase, classId, images));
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
        image_paths: imagePaths,
      })
      .eq('id', topic.id);

    setSaving(false);
    if (error) {
      await removeWritingImages(supabase, uploaded);
      setError(error.message);
      return;
    }
    // ảnh cũ không còn dùng (bị gỡ khỏi đề hoặc đổi sang loại khác)
    await removeWritingImages(
      supabase,
      oldPaths.filter((p) => !imagePaths.includes(p))
    );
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
            <TopicImagesField items={images} onChange={setImages} />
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
