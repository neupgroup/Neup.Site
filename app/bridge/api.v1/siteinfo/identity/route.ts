import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../../members/_helpers';

/** Reads identity details for the active project. */
export async function GET(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const project = await db.project.findUnique({ where: { id: access.projectId }, select: { id: true, name: true } });
    if (!project) return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    const profiles = await db.profile.findMany({ where: { assetId: project.id, subject: { in: ['brand.logo', 'brand.description'] } }, select: { subject: true, value: true } });
    return NextResponse.json({ success: true, data: {
      name: project.name,
      description: profiles.find((item) => item.subject === 'brand.description')?.value ?? '',
      logoUrl: profiles.find((item) => item.subject === 'brand.logo')?.value ?? '',
    } });
  } catch (error) {
    await logApiError('bridge.siteinfo.identity.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load site identity.' }, { status: 500 });
  }
}

/** Updates identity details for an administrator of the active project. */
export async function PATCH(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim())) return NextResponse.json({ success: false, error: 'Site name cannot be empty.' }, { status: 422 });
    if (body.logoUrl !== undefined && typeof body.logoUrl === 'string' && body.logoUrl.trim() && !/^https?:\/\//i.test(body.logoUrl.trim())) return NextResponse.json({ success: false, error: 'Logo URL must use HTTP or HTTPS.' }, { status: 422 });
    await db.$transaction(async (transaction) => {
      if (body.name !== undefined) await transaction.project.update({ where: { id: access.projectId }, data: { name: body.name.trim(), updatedAt: new Date() } });
      for (const [subject, value] of [['brand.description', body.description], ['brand.logo', body.logoUrl]] as const) {
        if (value === undefined) continue;
        const current = await transaction.profile.findFirst({ where: { assetId: access.projectId, subject }, select: { id: true } });
        const cleaned = typeof value === 'string' ? value.trim().slice(0, 512) : '';
        if (current && cleaned) await transaction.profile.update({ where: { id: current.id }, data: { value: cleaned } });
        else if (current) await transaction.profile.delete({ where: { id: current.id } });
        else if (cleaned) await transaction.profile.create({ data: { assetId: access.projectId, subject, value: cleaned } });
      }
    });
    return NextResponse.json({ success: true, data: body });
  } catch (error) {
    await logApiError('bridge.siteinfo.identity.patch', error);
    return NextResponse.json({ success: false, error: 'Unable to update site identity.' }, { status: 400 });
  }
}
