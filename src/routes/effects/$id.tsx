import { createFileRoute, notFound } from '@tanstack/react-router';

import { getEffect } from '@/config/effects';
import { toolPageHead } from '@/lib/tool-page-head';
import { ToolPage } from '@/blocks/tool-page';

export const Route = createFileRoute('/effects/$id')({
  loader: ({ params }) => {
    if (!getEffect(params.id)) throw notFound();
  },
  head: ({ params }) =>
    getEffect(params.id)
      ? toolPageHead('effects', params.id, `/effects/${params.id}`)
      : {},
  component: EffectPage,
});

function EffectPage() {
  const { id } = Route.useParams();
  return <ToolPage kind="effects" id={id} preset={getEffect(id)!} />;
}
