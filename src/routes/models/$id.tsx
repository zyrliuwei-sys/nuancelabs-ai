import { createFileRoute, notFound } from '@tanstack/react-router';

import { getGenerationModel } from '@/config/generation-models';
import { toolPageHead } from '@/lib/tool-page-head';
import { ToolPage } from '@/blocks/tool-page';

export const Route = createFileRoute('/models/$id')({
  loader: ({ params }) => {
    if (!getGenerationModel(params.id)) throw notFound();
  },
  head: ({ params }) =>
    getGenerationModel(params.id)
      ? toolPageHead('model_pages', params.id, `/models/${params.id}`)
      : {},
  component: ModelPage,
});

function ModelPage() {
  const { id } = Route.useParams();
  const { mediaType } = getGenerationModel(id)!;
  return (
    <ToolPage
      kind="model_pages"
      id={id}
      preset={{ tab: `text-to-${mediaType}`, model: id }}
    />
  );
}
