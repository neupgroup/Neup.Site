import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../../members/_helpers';

/** Loads one form submission belonging to the active project. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const submission = await db.formSubmission.findFirst({
      where: { id: (await context.params).id, projectId: access.projectId },
      include: { form: { select: { name: true, slug: true } } },
    });
    if (!submission) return NextResponse.json({ success: false, error: 'Inbox submission not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: {
      id: submission.id, form: submission.form.name, formSlug: submission.form.slug,
      response: submission.response, status: submission.status, postedOn: submission.postedOn,
    } });
  } catch (error) {
    await logApiError('bridge.inbox.get-one', error);
    return NextResponse.json({ success: false, error: 'Unable to load this inbox submission.' }, { status: 500 });
  }
}
