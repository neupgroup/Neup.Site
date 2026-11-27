
'use server';

import { ensureAccount } from '@/services/auth/account';

/**
 * Ensures the authenticated account is synchronized into the local accounts table.
 */
export async function initializeUserAccount(): Promise<{ accountId: string | null; }> {
  const account = await ensureAccount();
  return { accountId: account?.id ?? null };
}
