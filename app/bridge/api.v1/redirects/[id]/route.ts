import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject } from '../../members/_helpers';
import { markRedirectsAsPending } from '@/services/structure';

/** Deletes a redirect scoped to the selected site. */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  const { id } = await context.params;
  const result = await db.redirect.deleteMany({ where: { id, assetId: access.projectId } });
  if (!result.count) return NextResponse.json({ success: false, error: 'Redirect not found.' }, { status: 404 });
  await markRedirectsAsPending(access.projectId);
  return NextResponse.json({ success: true });
}

/** Updates a redirect rule scoped to the selected site. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    if (body.from !== undefined && (typeof body.from !== 'string' || !body.from.trim())) return NextResponse.json({ success: false, error: 'Source path is required.' }, { status: 422 });
    if (body.to !== undefined && (typeof body.to !== 'string' || !body.to.trim())) return NextResponse.json({ success: false, error: 'Destination path is required.' }, { status: 422 });
    if (body.type !== undefined && !['temporary', 'permanent'].includes(body.type)) return NextResponse.json({ success: false, error: 'Redirect type must be temporary or permanent.' }, { status: 422 });
    const { id } = await context.params;
    const result = await db.redirect.updateMany({ where: { id, assetId: access.projectId }, data: {
      ...(body.from !== undefined ? { from: body.from.trim() } : {}),
      ...(body.to !== undefined ? { to: body.to.trim() } : {}),
      ...(body.type !== undefined ? { type: body.type } : {}),
    } });
    if (!result.count) return NextResponse.json({ success: false, error: 'Redirect not found.' }, { status: 404 });
    await markRedirectsAsPending(access.projectId);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}
