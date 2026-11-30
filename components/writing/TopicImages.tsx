// Hiển thị 1-3 ảnh của đề "Mô tả ảnh". Không dùng hook -> dùng được ở cả server và client.
// 1 ảnh: hiện lớn; 2-3 ảnh: lưới, bấm vào ảnh để mở bản đầy đủ ở tab mới.
export default function TopicImages({
  images,
  title,
  className = '',
}: {
  images: { path: string; url: string }[];
  title: string;
  className?: string;
}) {
  if (images.length === 0) return null;

  const single = images.length === 1;
  return (
    <div
      className={`grid gap-3 ${single ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'} ${className}`}
    >
      {images.map((img, i) => (
        <a
          key={img.path}
          href={img.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block overflow-hidden rounded-lg border border-line bg-paper"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img.url}
            alt={`${title} - ảnh ${i + 1}`}
            className={
              single
                ? 'mx-auto max-h-[28rem] w-auto object-contain'
                : 'aspect-[4/3] w-full object-cover transition-transform hover:scale-[1.02]'
            }
          />
        </a>
      ))}
    </div>
  );
}
