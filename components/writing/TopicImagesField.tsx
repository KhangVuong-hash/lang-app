'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { ACCEPTED_IMAGE_TYPES, validateImage } from '@/lib/personal-notes';
import { MAX_WRITING_IMAGES, type WritingImageItem } from '@/lib/writing';

// Chọn 1-3 ảnh cho đề "Mô tả ảnh". Ảnh mới chỉ giữ File ở client (kèm object URL để xem
// trước) - form cha upload khi bấm lưu. Ảnh cũ (khi sửa đề) có path + signed URL.
export default function TopicImagesField({
  items,
  onChange,
}: {
  items: WritingImageItem[];
  onChange: (items: WritingImageItem[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);

  // thu hồi object URL của ảnh mới khi rời form
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(
    () => () => {
      for (const it of itemsRef.current) if (it.file) URL.revokeObjectURL(it.url);
    },
    []
  );

  const remaining = MAX_WRITING_IMAGES - items.length;

  function add(list: FileList | null | undefined) {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const errs: string[] = [];
    const valid: File[] = [];
    for (const f of files) {
      const invalid = validateImage(f);
      if (invalid) errs.push(invalid);
      else valid.push(f);
    }
    if (valid.length > remaining) {
      errs.push(`Chỉ được tối đa ${MAX_WRITING_IMAGES} ảnh - đã bỏ ${valid.length - remaining} ảnh thừa.`);
      valid.length = Math.max(0, remaining);
    }
    setErrors(errs);
    if (valid.length)
      onChange([
        ...items,
        ...valid.map((file) => ({ key: crypto.randomUUID(), file, url: URL.createObjectURL(file) })),
      ]);
  }

  function remove(key: string) {
    const it = items.find((i) => i.key === key);
    if (it?.file) URL.revokeObjectURL(it.url);
    onChange(items.filter((i) => i.key !== key));
  }

  return (
    <div>
      <label className="field-label">
        Ảnh cần mô tả <span className="text-danger">*</span>{' '}
        <span className="font-normal text-ink-faint">
          ({items.length}/{MAX_WRITING_IMAGES})
        </span>
      </label>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((it, i) => (
          <div key={it.key} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={it.url}
              alt={`Ảnh ${i + 1}`}
              className="aspect-[4/3] w-full rounded-lg border border-line bg-paper object-cover"
            />
            <button
              type="button"
              onClick={() => remove(it.key)}
              aria-label={`Xoá ảnh ${i + 1}`}
              className="absolute right-1.5 top-1.5 rounded-full bg-ink/70 p-1 text-white hover:bg-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}

        {remaining > 0 && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              add(e.dataTransfer.files);
            }}
            className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line bg-paper px-3 text-center text-sm text-ink-soft hover:border-brand hover:text-ink"
          >
            <ImagePlus className="h-6 w-6" />
            <span>Bấm hoặc kéo thả ảnh</span>
            <span className="text-xs text-ink-faint">JPG, PNG, WebP · ≤ 2MB/ảnh</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        className="hidden"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = '';
        }}
      />
      {errors.map((err) => (
        <p key={err} className="mt-1 text-sm text-danger">
          {err}
        </p>
      ))}
    </div>
  );
}
