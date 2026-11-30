import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../members/_helpers';

/** Lists form submissions received by the active project. */
export async function GET(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const submissions = await db.formSubmission.findMany({
      where: { projectId: access.projectId }, orderBy: { postedOn: 'desc' },
      include: { form: { select: { name: true, slug: true } } },
    });
    return NextResponse.json({ success: true, data: submissions.map((submission) => ({
      id: submission.id, form: submission.form.name, formSlug: submission.form.slug,
      response: submission.response, status: submission.status, postedOn: submission.postedOn,
    })) });
  } catch (error) {
    await logApiError('bridge.inbox.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load inbox submissions.' }, { status: 500 });
  }
}
