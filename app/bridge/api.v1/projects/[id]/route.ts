import { NextRequest, NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { getAccountId } from '@/services/accounts';

/** Resolves the authenticated owner or site administrator for a site ID. */
async function requireSiteAdministrator(request: NextRequest, id: string) {
  const token = request.headers.get('x-auth')?.trim() || request.cookies.get('auth')?.value?.trim() || null;
  if (!token) return { response: NextResponse.json({ success: false, error: 'An authentication token is required.' }, { status: 401 }) };
  let accountId: string;
  try {
    accountId = await getAccountId(token);
  } catch {
    return { response: NextResponse.json({ success: false, error: 'The authentication token is invalid or expired.' }, { status: 401 }) };
  }
  if (!accountId) return { response: NextResponse.json({ success: false, error: 'The authentication token is invalid or expired.' }, { status: 401 }) };
  const project = await db.project.findFirst({
    where: { id, OR: [{ ownerAccountId: accountId }, { roles: { some: { accountId, role: { in: ['owner', 'admin'] } } } }] },
    select: { id: true },
  });
  if (!project) return { response: NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 }) };
  return { accountId, project };
}

/** Updates the selected site's name, description, and logo metadata. */
export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const access = await requireSiteAdministrator(request, id);
  if ('response' in access) return access.response;
  try {
    const body = await request.json();
    const name = body.name;
    const description = body.description;
    const logoUrl = body.logoUrl;
    if (name !== undefined && (typeof name !== 'string' || !name.trim())) return NextResponse.json({ success: false, error: 'Site name cannot be empty.' }, { status: 422 });
    if (description !== undefined && description !== null && typeof description !== 'string') return NextResponse.json({ success: false, error: 'Description must be text.' }, { status: 422 });
    if (logoUrl !== undefined && logoUrl !== null && (typeof logoUrl !== 'string' || (logoUrl !== '' && !/^https?:\/\//i.test(logoUrl)))) {
      return NextResponse.json({ success: false, error: 'Logo must be a valid HTTP or HTTPS URL.' }, { status: 422 });
    }
    await db.$transaction(async (transaction) => {
      await transaction.project.update({ where: { id }, data: { ...(name !== undefined ? { name: name.trim() } : {}), updatedAt: new Date() } });
      for (const [subject, value] of [['brand.description', description], ['brand.logo', logoUrl]] as const) {
        if (value === undefined) continue;
        const current = await transaction.profile.findFirst({ where: { assetId: id, subject }, select: { id: true } });
        const cleanValue = typeof value === 'string' ? value.trim().slice(0, 512) : '';
        if (current && cleanValue) await transaction.profile.update({ where: { id: current.id }, data: { value: cleanValue } });
        else if (current) await transaction.profile.delete({ where: { id: current.id } });
        else if (cleanValue) await transaction.profile.create({ data: { assetId: id, subject, value: cleanValue } });
      }
    });
    const profiles = await db.profile.findMany({ where: { assetId: id, subject: { in: ['brand.logo', 'brand.description'] } }, select: { subject: true, value: true } });
    return NextResponse.json({ success: true, site: {
      id, name: name?.trim() ?? undefined,
      logoUrl: profiles.find((profile) => profile.subject === 'brand.logo')?.value ?? null,
      description: profiles.find((profile) => profile.subject === 'brand.description')?.value ?? null,
    } });
  } catch {
    return NextResponse.json({ success: false, error: 'Unable to update the site.' }, { status: 400 });
  }
}
