import { createFileRoute } from '@tanstack/react-router';
import { requireCreator } from '@/server/generations/access';
import { refreshGeneration, toView } from '@/server/generations/service';

import { deleteTask, findTask } from '@/modules/ai-tasks/service';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr, respOk } from '@/lib/resp';

type Args = { request: Request; params: { id: string } };

async function ownTask(request: Request, id: string) {
  const access = await requireCreator(request);
  if ('error' in access) return access;
  const task = await findTask(id);
  if (!task || task.userId !== access.userId || task.deletedAt)
    return { error: 'Not found' };
  return { task, userId: access.userId };
}

async function GET({ request, params }: Args) {
  const limited = enforceMinIntervalRateLimit(request, {
    intervalMs: 250,
    keyPrefix: 'generation-refresh',
  });
  if (limited) return limited;
  try {
    const own = await ownTask(request, params.id);
    if ('error' in own) return respErr(own.error!);
    // Several tabs may poll one task: answer from the database in between
    // instead of asking the provider again.
    const recent = enforceMinIntervalRateLimit(request, {
      intervalMs: 2000,
      keyPrefix: 'generation-refresh',
      extraKey: own.userId,
    });
    return respData(
      recent ? toView(own.task) : await refreshGeneration(own.task)
    );
  } catch {
    console.error('Could not check generation');
    return respErr('Could not check this generation');
  }
}

async function DELETE({ request, params }: Args) {
  try {
    const own = await ownTask(request, params.id);
    if ('error' in own) return respErr(own.error!);
    await deleteTask({ taskId: params.id, userId: own.userId });
    return respOk();
  } catch (error) {
    console.error('delete generation failed:', error);
    return respErr('Could not delete this creation');
  }
}

export const Route = createFileRoute('/api/generations/$id')({
  server: { handlers: { GET, DELETE } },
});
