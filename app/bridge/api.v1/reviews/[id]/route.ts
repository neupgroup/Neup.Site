import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../../members/_helpers';

/** Loads one review only when it belongs to the authenticated active project. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const review = await db.review.findFirst({ where: { id: (await context.params).id, projectId: access.projectId } });
    if (!review) return NextResponse.json({ success: false, error: 'Review not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: review });
  } catch (error) {
    await logApiError('bridge.reviews.get-one', error);
    return NextResponse.json({ success: false, error: 'Unable to load this review.' }, { status: 500 });
  }
}

/** Updates an existing review after validating project administrator access. */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const { id } = await context.params;
    const body = await request.json();
    const existing = await db.review.findFirst({ where: { id, projectId: access.projectId }, select: { id: true } });
    if (!existing) return NextResponse.json({ success: false, error: 'Review not found.' }, { status: 404 });
    const rating = body.rating === undefined ? undefined : Number(body.rating);
    if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return NextResponse.json({ success: false, error: 'Rating must be from 1 to 5.' }, { status: 422 });
    const reviewer = body.reviewer ?? body.name;
    if (reviewer !== undefined && (typeof reviewer !== 'string' || !reviewer.trim())) return NextResponse.json({ success: false, error: 'Reviewer cannot be empty.' }, { status: 422 });
    const review = await db.review.update({ where: { id }, data: {
      ...(reviewer !== undefined ? { reviewer: reviewer.trim() } : {}),
      ...(rating !== undefined ? { rating } : {}),
      ...(body.content !== undefined ? { content: typeof body.content === 'string' ? body.content.trim() || null : null } : {}),
    } });
    return NextResponse.json({ success: true, data: review });
  } catch (error) {
    await logApiError('bridge.reviews.patch', error);
    return NextResponse.json({ success: false, error: 'Unable to update this review.' }, { status: 400 });
  }
}
