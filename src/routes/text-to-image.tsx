import { createFileRoute } from '@tanstack/react-router';

import { toolPageHead } from '@/lib/tool-page-head';
import { ToolPage } from '@/blocks/tool-page';

export const Route = createFileRoute('/text-to-image')({
  head: () => toolPageHead('tools', 'text-to-image', '/text-to-image'),
  component: () => (
    <ToolPage
      kind="tools"
      id="text-to-image"
      preset={{ tab: 'text-to-image' }}
    />
  ),
});
