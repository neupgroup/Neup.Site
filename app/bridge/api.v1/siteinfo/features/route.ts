import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../../members/_helpers';

/** Parses the feature JSON submitted from the mobile settings form. */
function parseFeatures(value: unknown) {
  if (typeof value !== 'string') return value;
  if (!value.trim()) return null;
  try { return JSON.parse(value); } catch { throw new Error('Features configuration must be valid JSON.'); }
}

/** Reads feature configuration for the active project. */
export async function GET(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const project = await db.project.findUnique({ where: { id: access.projectId }, select: { features: true } });
    if (!project) return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: { features: project.features } });
  } catch (error) {
    await logApiError('bridge.siteinfo.features.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load site features.' }, { status: 500 });
  }
}

/** Saves feature configuration for an administrator of the active project. */
export async function PATCH(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    const features = parseFeatures(body.features);
    await db.project.update({ where: { id: access.projectId }, data: { features: features as any, updatedAt: new Date() } });
    return NextResponse.json({ success: true, data: { features } });
  } catch (error) {
    await logApiError('bridge.siteinfo.features.patch', error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Unable to update site features.' }, { status: 400 });
  }
}
