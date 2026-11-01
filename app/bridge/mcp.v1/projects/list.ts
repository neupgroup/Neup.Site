/*
::neup.documentation::bridge-mcp-v1-projects-list
::api GET /bridge/mcp.v1/projects/list

Lists Neup.Sites projects available to the authenticated account.

::end
*/

import { NextRequest, NextResponse } from 'next/server';

import { prisma as db } from '@neup/core/database/prisma';
import { getAccountId } from '@/services/accounts';

/*
 * Returns a consistent error response for project-list requests.
 */
function createErrorResponse(message: string, status: number) {
  return NextResponse.json({ success: false, error: message }, { status });
}

/*
 * Reads the caller's token from the standard request locations.
 */
function getRequestToken(request: NextRequest) {
  return request.cookies.get('auth_account')?.value?.trim() || request.headers.get('token')?.trim() || null;
}

/*
 * Lists projects owned by or shared with the authenticated account.
 */
export async function GET(request: NextRequest) {
  const token = getRequestToken(request);
  if (!token) return createErrorResponse('An authentication token is required.', 401);

  let accountId: string;
  try {
    accountId = await getAccountId(token);
  } catch {
    return createErrorResponse('The authentication token is invalid or expired.', 401);
  }

  try {
    const projects = await db.project.findMany({
      where: {
        OR: [
          { ownerAccountId: accountId },
          { roles: { some: { accountId } } },
        ],
      },
      select: {
        id: true,
        name: true,
        url: true,
        status: true,
        type: true,
        createdAt: true,
        updatedAt: true,
        ownerAccountId: true,
        roles: { where: { accountId }, select: { role: true } },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return NextResponse.json({
      success: true,
      projects: projects.map((project) => ({
        ...project,
        createdAt: project.createdAt?.toISOString() ?? null,
        updatedAt: project.updatedAt?.toISOString() ?? null,
        roles: project.roles.map(({ role }) => role),
        isOwner: project.ownerAccountId === accountId,
      })),
    });
  } catch {
    return createErrorResponse('Failed to retrieve Neup.Sites projects.', 500);
  }
}
