import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../../members/_helpers';

/** Parses the design JSON submitted from the mobile settings form. */
function parseDesign(value: unknown) {
  if (typeof value !== 'string') return value;
  if (!value.trim()) return null;
  try { return JSON.parse(value); } catch { throw new Error('Design configuration must be valid JSON.'); }
}

/** Reads design configuration for the active project. */
export async function GET(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const project = await db.project.findUnique({ where: { id: access.projectId }, select: { design: true } });
    if (!project) return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: { design: project.design } });
  } catch (error) {
    await logApiError('bridge.siteinfo.design.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load site design.' }, { status: 500 });
  }
}

/** Saves design configuration for an administrator of the active project. */
export async function PATCH(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    const design = parseDesign(body.design);
    await db.project.update({ where: { id: access.projectId }, data: { design: design as any, updatedAt: new Date() } });
    return NextResponse.json({ success: true, data: { design } });
  } catch (error) {
    await logApiError('bridge.siteinfo.design.patch', error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Unable to update site design.' }, { status: 400 });
  }
}
