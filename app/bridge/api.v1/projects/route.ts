/*
::neup.documentation::bridge-api-v1-projects
::api GET /bridge/api.v1/projects

Returns every project the authenticated account can access.

::end
*/

import { NextRequest, NextResponse } from 'next/server';

import { logger } from '@neup/logica/logger';
import { getAssetsForAccount } from '@/services/assets';
import { prisma as db } from '@neup/core/database/prisma';
import { getAccountId } from '@/services/accounts';
import { createDefaultAssetTheme } from '@/services/themes';
import crypto from 'crypto';

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: [{ code, message }],
    },
    { status },
  );
}

async function logServerError(error: unknown) {
  if (process.env.NODE_ENV === 'development') {
    console.error('GET /bridge/api.v1/projects failed:', error);
    return;
  }

  await logger.error({
    message: error instanceof Error ? error.message : 'Failed to retrieve projects.',
    stack: error instanceof Error ? error.stack : undefined,
    source: 'GET /bridge/api.v1/projects',
  });
}

export async function GET(request: NextRequest) {
  try {
    const cookieToken = request.cookies.get('auth')?.value?.trim() || null;
    const headerToken = request.headers.get('x-auth')?.trim() || null;
    const authToken = cookieToken || headerToken;

    if (!authToken) {
      return errorResponse(
        'projects.missing_token',
        'An authentication token is required.',
        400,
      );
    }

    const result = await getAssetsForAccount(authToken);

    if (result.error) {
      const isUnauthenticated = result.error === 'User account not found.';

      return errorResponse(
        isUnauthenticated ? 'projects.invalid_token' : 'projects.server_error',
        isUnauthenticated ? 'The authentication token is invalid or expired.' : 'Failed to retrieve projects.',
        isUnauthenticated ? 401 : 500,
      );
    }

    return NextResponse.json({
      success: true,
      projects: result.assets ?? [],
    });
  } catch (error) {
    await logServerError(error);
    return errorResponse('projects.server_error', 'Failed to retrieve projects.', 500);
  }
}

/** Creates a site and assigns its authenticated creator the owner role. */
export async function POST(request: NextRequest) {
  try {
    const authToken = request.headers.get('x-auth')?.trim() || request.cookies.get('auth')?.value?.trim() || null;
    if (!authToken) return errorResponse('projects.missing_token', 'An authentication token is required.', 401);
    let accountId: string;
    try {
      accountId = await getAccountId(authToken);
    } catch {
      return errorResponse('projects.invalid_token', 'The authentication token is invalid or expired.', 401);
    }
    if (!accountId) return errorResponse('projects.invalid_token', 'The authentication token is invalid or expired.', 401);
    const body = await request.json();
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) return errorResponse('projects.invalid_name', 'A site name is required.', 422);

    const projectId = crypto.randomUUID();
    const now = new Date();
    const logoUrl = typeof body.logoUrl === 'string' ? body.logoUrl.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (logoUrl && !/^https?:\/\//i.test(logoUrl)) return errorResponse('projects.invalid_logo', 'Logo must be a valid HTTP or HTTPS URL.', 422);
    const project = await db.$transaction(async (transaction) => {
      const created = await transaction.project.create({
        data: {
          id: projectId,
          name,
          ownerAccountId: accountId,
          type: 'site',
          status: 'active',
          design: { theme: createDefaultAssetTheme() } as any,
          createdAt: now,
          updatedAt: now,
        },
        select: { id: true, name: true },
      });
      if (logoUrl) await transaction.profile.create({ data: { assetId: projectId, subject: 'brand.logo', value: logoUrl.slice(0, 512) } });
      if (description) await transaction.profile.create({ data: { assetId: projectId, subject: 'brand.description', value: description.slice(0, 512) } });
      await transaction.role.create({
        data: { id: crypto.randomUUID(), assetId: projectId, portfolioId: projectId, accountId, role: 'owner', status: 'active' },
      });
      return created;
    });
    return NextResponse.json({ success: true, project: { ...project, logoUrl: logoUrl || null, description: description || null } }, { status: 201 });
  } catch (error) {
    await logServerError(error);
    return errorResponse('projects.create_failed', 'Failed to create the site.', 500);
  }
}
