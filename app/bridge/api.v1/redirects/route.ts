import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../members/_helpers';
import { markRedirectsAsPending } from '@/services/structure';

/** Lists redirect rules for the selected site. */
export async function GET(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const redirects = await db.redirect.findMany({ where: { assetId: access.projectId }, orderBy: [{ created_on: 'desc' }, { id: 'asc' }] });
    return NextResponse.json({ success: true, redirects: redirects.map(({ id, from, to, type, created_on }) => ({ id, from, to, type, created_on })) });
  } catch (error) {
    await logApiError('bridge.redirects.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load redirects.' }, { status: 500 });
  }
}

/** Creates a redirect rule for an administrator of the selected site. */
export async function POST(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin || !access.accountId) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    if (typeof body.from !== 'string' || !body.from.trim() || typeof body.to !== 'string' || !body.to.trim()) {
      return NextResponse.json({ success: false, error: 'Both source and destination paths are required.' }, { status: 422 });
    }
    if (!['temporary', 'permanent'].includes(body.type)) return NextResponse.json({ success: false, error: 'Redirect type must be temporary or permanent.' }, { status: 422 });
    const redirect = await db.redirect.create({ data: {
      assetId: access.projectId, from: body.from.trim(), to: body.to.trim(), type: body.type,
      created_by: access.accountId, created_on: new Date(),
    }, select: { id: true, from: true, to: true, type: true, created_on: true } });
    await markRedirectsAsPending(access.projectId);
    return NextResponse.json({ success: true, redirect }, { status: 201 });
  } catch (error) {
    await logApiError('bridge.redirects.post', error);
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}
