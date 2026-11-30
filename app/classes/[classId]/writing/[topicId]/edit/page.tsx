import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getClassAccess } from '@/lib/access';
import { signWritingImages, toImageItems } from '@/lib/writing';
import WritingTopicForm from './WritingTopicForm';

export default async function EditWritingTopicPage({
  params,
}: {
  params: { classId: string; topicId: string };
}) {
  const access = await getClassAccess(params.classId);
  if (!access?.canView) notFound();

  const supabase = createClient();
  const { data: topic } = await supabase
    .from('writing_topics')
    .select('*')
    .eq('id', params.topicId)
    .is('deleted_at', null)
    .single();
  if (!topic) notFound();

  const images = toImageItems(await signWritingImages(supabase, topic.image_paths));

  return <WritingTopicForm classId={params.classId} topic={topic} images={images} />;
}
