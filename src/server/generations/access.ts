import { getAuth } from '@/core/auth';
import { getConfig } from '@/modules/config/service';
import { getUserPlan } from '@/modules/invite-codes/service';
import { hasPermission } from '@/modules/rbac/service';

/**
 * The signed-in user's id, or a refusal. Applies the invite-only gate on the
 * server: the page hides the studio, but the API must refuse on its own.
 */
export async function requireCreator(
  request: Request,
  options: { checkInvite?: boolean } = {}
): Promise<{ userId: string } | { error: string }> {
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user) return { error: 'Unauthorized' };
  const userId = session.user.id;
  if (
    options.checkInvite &&
    (await getConfig('invite_code_required')) === 'true' &&
    (await getUserPlan(userId)).plan === 'none' &&
    !(await hasPermission(userId, 'admin.*'))
  )
    return { error: 'Redeem an invite code first' };
  return { userId };
}
