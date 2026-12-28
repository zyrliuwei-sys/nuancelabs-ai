import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm';

import { db } from '@/core/db';
import { atomic, AtomicGuardError, guard } from '@/core/db/atomic';
import { aiTask } from '@/config/db/schema';
import { planConsume, planRevoke } from '@/modules/credits/service';
import { getUuid } from '@/lib/hash';

export enum AITaskStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELED = 'canceled',
}

/** A task in one of these can still change; the others are final. */
const OPEN_STATUSES = [AITaskStatus.PENDING, AITaskStatus.PROCESSING];

/**
 * Create an AI task with optional credit consumption.
 */
export async function createTask(params: {
  userId: string;
  mediaType: string;
  provider: string;
  model: string;
  prompt: string;
  costCredits?: number;
  options?: any;
}): Promise<any> {
  const { userId, mediaType, provider, model, prompt, costCredits, options } =
    params;

  for (let attempt = 0; attempt < 3; attempt++) {
    const taskData: typeof aiTask.$inferInsert = {
      id: getUuid(),
      userId,
      mediaType,
      provider,
      model,
      prompt,
      status: AITaskStatus.PENDING,
      costCredits: costCredits || 0,
      options: options ? JSON.stringify(options) : null,
    };

    // Plan the credit charge first, then write the task and the charge in one
    // atomic step (D1-safe) — never a task without its charge or vice versa.
    const plan =
      costCredits && costCredits > 0
        ? await planConsume({
            userId,
            credits: costCredits,
            scene: 'ai_task',
            description: `AI ${mediaType} generation`,
            metadata: JSON.stringify({ taskId: taskData.id }),
          })
        : undefined;
    if (plan === null) throw new Error('Insufficient credits');
    if (plan) {
      // Stored for revocation if the task fails.
      taskData.creditId = plan.consumedCredit.id;
      taskData.taskInfo = JSON.stringify({
        creditId: plan.consumedCredit.id,
      });
    }

    try {
      await atomic((q) => [
        q.insert(aiTask).values(taskData),
        ...(plan ? plan.steps(q) : []),
      ]);
    } catch (error) {
      // A concurrent spend drained the grants we planned on: re-plan.
      if (error instanceof AtomicGuardError) continue;
      throw error;
    }

    const [task] = await db()
      .select()
      .from(aiTask)
      .where(eq(aiTask.id, taskData.id))
      .limit(1);
    return task;
  }
  throw new Error('Insufficient credits');
}

/**
 * Move an open task forward. A finished task never changes again, so a late or
 * repeated provider answer is ignored. Failing (or canceling) a task returns
 * its credits in the same atomic write. Resolves to whether this call made
 * the change.
 */
export async function updateTask(params: {
  taskId: string;
  status: AITaskStatus;
  /** The provider's own task id, once it has accepted the job. */
  providerTaskId?: string;
  taskResult?: any;
  /** A stale poll must not overwrite a newer step of an open task. */
  expectedTaskResult?: string | null;
}): Promise<boolean> {
  const { taskId, status, providerTaskId, taskResult, expectedTaskResult } =
    params;
  const task = await findTask(taskId);
  if (!task) throw new Error('Task not found');

  const refund =
    (status === AITaskStatus.FAILED || status === AITaskStatus.CANCELED) &&
    creditIdOf(task)
      ? await planRevoke(creditIdOf(task)!)
      : null;

  try {
    await atomic((q) => [
      guard({
        table: aiTask,
        column: 'userId',
        where: eq(aiTask.id, taskId),
        require: and(
          inArray(aiTask.status, OPEN_STATUSES),
          expectedTaskResult === undefined
            ? undefined
            : expectedTaskResult === null
              ? isNull(aiTask.taskResult)
              : eq(aiTask.taskResult, expectedTaskResult)
        )!,
        message: 'Task already advanced or finished',
      }),
      q
        .update(aiTask)
        .set({
          status,
          ...(providerTaskId ? { taskId: providerTaskId } : {}),
          ...(taskResult ? { taskResult: JSON.stringify(taskResult) } : {}),
        })
        .where(eq(aiTask.id, taskId)),
      ...(refund ? refund.steps(q) : []),
    ]);
    return true;
  } catch (error) {
    if (error instanceof AtomicGuardError) return false;
    throw error;
  }
}

function creditIdOf(task: typeof aiTask.$inferSelect): string | undefined {
  if (task.creditId) return task.creditId;
  // Tasks created before `credit_id` was filled keep it in task_info.
  try {
    return JSON.parse(task.taskInfo || '{}').creditId;
  } catch {
    return undefined;
  }
}

/** Remove a finished task from its owner's lists. */
export async function deleteTask(params: { taskId: string; userId: string }) {
  await db()
    .update(aiTask)
    .set({ deletedAt: new Date() })
    .where(
      and(
        eq(aiTask.id, params.taskId),
        eq(aiTask.userId, params.userId),
        inArray(aiTask.status, [
          AITaskStatus.SUCCESS,
          AITaskStatus.FAILED,
          AITaskStatus.CANCELED,
        ])
      )
    );
}

/** How many of a user's tasks match (for pagination and concurrency caps). */
export async function countTasks(params: {
  userId: string;
  mediaType?: string;
  open?: boolean;
}): Promise<number> {
  const [row] = await db()
    .select({ total: count() })
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, params.userId),
        params.mediaType ? eq(aiTask.mediaType, params.mediaType) : undefined,
        params.open ? inArray(aiTask.status, OPEN_STATUSES) : undefined,
        isNull(aiTask.deletedAt)
      )
    );
  return Number(row?.total ?? 0);
}

/**
 * Get tasks for a user.
 */
export async function getTasks(params: {
  userId: string;
  mediaType?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const { userId, mediaType, status, page = 1, limit = 20 } = params;

  return db()
    .select()
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        mediaType ? eq(aiTask.mediaType, mediaType) : undefined,
        status ? eq(aiTask.status, status) : undefined,
        isNull(aiTask.deletedAt)
      )
    )
    .orderBy(desc(aiTask.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);
}

/**
 * Find task by ID.
 */
export async function findTask(taskId: string) {
  const [result] = await db()
    .select()
    .from(aiTask)
    .where(eq(aiTask.id, taskId))
    .limit(1);
  return result;
}
