'use server';

import { cookies } from 'next/headers';
import { prisma as db } from '@neup/core/database/prisma';
import { getBasics } from '@neup/logica/account/self';
import { verifyNeupIdToken } from '@neup/logica/account/token/verify';

/* Resolves an explicit auth token or the current request's auth cookie. */
async function resolveAuthToken(authToken?: string | null): Promise<string | null> {
  const explicitToken = authToken?.trim();
  if (explicitToken) return explicitToken;

  const cookieStore = await cookies();
  return cookieStore.get('auth')?.value?.trim() || null;
}

/* Verifies the current identity and synchronizes its profile into the local account table. */
export async function ensureAccount(authToken?: string | null) {
  const token = await resolveAuthToken(authToken);
  const verification = await verifyNeupIdToken(token);
  if (!verification.valid || typeof verification.payload.aid !== 'string' || !verification.payload.aid.trim()) {
    return null;
  }

  const id = verification.payload.aid.trim();
  const basics = (await getBasics(token))[0];

  return db.account.upsert({
    where: { id },
    create: {
      id,
      displayName: basics?.displayName ?? '',
      displayImage: basics?.displayImage ?? '',
      neupId: basics?.neupid ?? null,
    },
    update: {
      ...(basics?.displayName ? { displayName: basics.displayName } : {}),
      ...(basics?.displayImage ? { displayImage: basics.displayImage } : {}),
      ...(basics?.neupid ? { neupId: basics.neupid } : {}),
    },
  });
}
