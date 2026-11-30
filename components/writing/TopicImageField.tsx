'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { ACCEPTED_IMAGE_TYPES, validateImage } from '@/lib/personal-notes';

// Chọn ảnh cho đề "Mô tả ảnh". Chỉ giữ File ở client - form cha upload khi bấm lưu.
// currentUrl: ảnh đang có (khi sửa đề), hiện khi chưa chọn ảnh mới.
export default function TopicImageField({
  file,
  onChange,
  currentUrl,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  currentUrl?: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(f: File | undefined) {
    if (!f) return;
    const invalid = validateImage(f);
    setError(invalid);
    if (!invalid) onChange(f);
  }

  const shown = preview ?? currentUrl ?? null;

  return (
    <div>
      <label className="field-label">
        Ảnh cần mô tả <span className="text-danger">*</span>
      </label>

      {shown ? (
        <div className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shown}
            alt="Ảnh đề bài"
            className="max-h-80 rounded-lg border border-line object-contain"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="btn-secondary btn-sm"
            >
              Đổi ảnh
            </button>
            {file && (
              <button
                type="button"
                onClick={() => onChange(null)}
                className="btn-secondary btn-sm"
                aria-label="Bỏ ảnh vừa chọn"
              >
                <X className="h-4 w-4" /> Bỏ chọn
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files?.[0]);
          }}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line bg-paper px-4 py-10 text-sm text-ink-soft hover:border-brand hover:text-ink"
        >
          <ImagePlus className="h-6 w-6" />
          <span>Bấm hoặc kéo thả ảnh vào đây</span>
          <span className="text-xs text-ink-faint">JPG, PNG hoặc WebP, tối đa 2MB</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <p className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}
