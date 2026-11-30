'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import PageHeader from '@/components/ui/PageHeader';
import TopicImagesField from '@/components/writing/TopicImagesField';
import {
  TOPIC_TYPE_LABEL,
  WRITING_TOPIC_TYPES,
  removeWritingImages,
  uploadImageItems,
  type WritingImageItem,
  type WritingTopicType,
} from '@/lib/writing';

export default function NewWritingTopicPage() {
  const { classId } = useParams<{ classId: string }>();
  const router = useRouter();
  const supabase = createClient();

  const [topicType, setTopicType] = useState<WritingTopicType>('essay');
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [images, setImages] = useState<WritingImageItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (topicType === 'image' && images.length === 0) {
      setError('Vui lòng chọn ít nhất 1 ảnh cần mô tả.');
      return;
    }
    setSaving(true);
    setError(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    let imagePaths: string[] = [];
    if (topicType === 'image') {
      try {
        imagePaths = (await uploadImageItems(supabase, classId, images)).paths;
      } catch (err) {
        setSaving(false);
        setError(err instanceof Error ? err.message : 'Không tải được ảnh lên.');
        return;
      }
    }

    const { data, error } = await supabase
      .from('writing_topics')
      .insert({
        class_id: classId,
        teacher_id: user?.id,
        created_by: user?.id,
        topic_type: topicType,
        title,
        prompt: topicType !== 'translation' ? prompt.trim() || null : null,
        source_text: topicType === 'translation' ? sourceText : null,
        image_paths: imagePaths,
      })
      .select()
      .single();

    setSaving(false);
    if (error) {
      await removeWritingImages(supabase, imagePaths);
      setError(error.message);
      return;
    }
    router.refresh();
    router.push(`/classes/${classId}/writing/${data.id}`);
  }

  return (
    <div className="container-page py-8">
      <PageHeader
        back={{ href: `/classes/${classId}/writing`, label: 'Chủ đề viết' }}
        title="Tạo chủ đề viết"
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
          <label className="field-label">Tiêu đề <span className="text-danger">*</span></label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
        </div>

        {topicType === 'essay' && (
          <div>
            <label className="field-label">Đề bài / chủ đề</label>
            <textarea
              required
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              className="textarea"
              placeholder="VD: Viết đoạn văn 150 từ mô tả về gia đình bạn…"
            />
          </div>
        )}

        {topicType === 'translation' && (
          <div>
            <label className="field-label">Đoạn văn cần dịch</label>
            <textarea
              required
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              rows={6}
              className="textarea"
              placeholder="Dán đoạn văn gốc học sinh cần dịch…"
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
                placeholder="VD: Mô tả bức ảnh trong khoảng 100 từ: ai, ở đâu, đang làm gì…"
              />
            </div>
          </>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        <button disabled={saving} className="btn-primary w-full">
          {saving ? 'Đang lưu…' : 'Tạo chủ đề'}
        </button>
      </form>
    </div>
  );
}
