import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../members/_helpers';

/** Lists reviews belonging to the authenticated active project. */
export async function GET(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const reviews = await db.review.findMany({ where: { projectId: access.projectId }, orderBy: { createdOn: 'desc' } });
    return NextResponse.json({ success: true, data: reviews });
  } catch (error) {
    await logApiError('bridge.reviews.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load reviews.' }, { status: 500 });
  }
}

/** Creates a customer review for an administrator of the active project. */
export async function POST(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    const reviewer = typeof body.reviewer === 'string' ? body.reviewer : body.name;
    const rating = Number(body.rating);
    if (typeof reviewer !== 'string' || !reviewer.trim() || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json({ success: false, error: 'Reviewer and a rating from 1 to 5 are required.' }, { status: 422 });
    }
    const review = await db.review.create({ data: {
      projectId: access.projectId, reviewer: reviewer.trim(), rating,
      content: typeof body.content === 'string' ? body.content.trim() || null : null,
      reply: typeof body.reply === 'string' ? body.reply.trim() || null : null,
      repliedOn: typeof body.reply === 'string' && body.reply.trim() ? new Date() : null,
    } });
    return NextResponse.json({ success: true, data: review }, { status: 201 });
  } catch (error) {
    await logApiError('bridge.reviews.post', error);
    return NextResponse.json({ success: false, error: 'Unable to create this review.' }, { status: 400 });
  }
}
