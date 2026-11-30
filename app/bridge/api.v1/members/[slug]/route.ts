import { NextResponse } from 'next/server';
import { deleteMember, getMember, updateMember } from '@/services/members';
import { requireProject } from '../_helpers';
import { prisma as db } from '@neup/core/database/prisma';

type Context = { params: Promise<{ slug: string }> };

function apiMember(member: Record<string, unknown>) {
  const { id, imageUrl, slug, teamId: _teamId, assetId: _assetId, permissions: _permissions, ...record } = member as Record<string, unknown> & { id?: string; imageUrl?: string | null; slug?: string };
  return { ...record, slug: `${slug}--${id}`, displayImage: imageUrl ?? null };
}

function parseMemberReference(reference: string) {
  const separator = reference.lastIndexOf('--');
  if (separator <= 0 || separator === reference.length - 2) return null;
  return { slug: reference.slice(0, separator), id: reference.slice(separator + 2) };
}

export async function GET(_request: Request, context: Context) {
  const validation = await requireProject(_request);
  if (validation instanceof Response) return validation;
  const reference = parseMemberReference((await context.params).slug);
  if (!reference) {
    return NextResponse.json({ success: false, error: 'Member reference must use slug--id.' }, { status: 400 });
  }
  const result = await getMember(reference.id);
  if (result.success && result.member?.slug !== reference.slug) {
    return NextResponse.json({ success: false, error: 'Member not found.' }, { status: 404 });
  }
  const team = result.member?.teamId ? await (await import('@neup/core/database/prisma')).prisma.team.findFirst({
    where: { id: result.member.teamId, assetId: validation.projectId }, select: { id: true, slug: true },
  }) : null;
  return NextResponse.json({
    success: result.success,
    data: result.member ? { ...apiMember(result.member as unknown as Record<string, unknown>), team: team ? `${team.slug}--${team.id}` : null } : undefined,
    error: result.error,
  }, { status: result.success ? 200 : 404 });
}

export async function PATCH(request: Request, context: Context) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const reference = parseMemberReference((await context.params).slug);
    if (!reference) return NextResponse.json({ success: false, error: 'Member reference must use slug--id.' }, { status: 400 });
    const body = await request.json();
    delete body.teamId;
    if (body.status !== undefined && !['active', 'paused', 'hidden'].includes(body.status)) {
      return NextResponse.json({ success: false, error: 'Invalid status. Use active, paused, or hidden.' }, { status: 422 });
    }
    const existing = await getMember(reference.id);
    if (!existing.success || existing.member?.slug !== reference.slug) return NextResponse.json({ success: false, error: 'Member not found.' }, { status: 404 });
    if (body.team !== undefined) {
      if (body.team === null || body.team === '') body.teamId = null;
      else if (typeof body.team === 'string') {
        const separator = body.team.lastIndexOf('--');
        if (separator < 1) return NextResponse.json({ success: false, error: 'Team reference must use slug--id.' }, { status: 400 });
        const teamSlug = body.team.slice(0, separator);
        const teamId = body.team.slice(separator + 2);
        const team = await db.team.findFirst({ where: { id: teamId, slug: teamSlug, assetId: access.projectId }, select: { id: true } });
        if (!team) return NextResponse.json({ success: false, error: 'Team not found for this site.' }, { status: 404 });
        body.teamId = team.id;
      }
      delete body.team;
    }
    const result = await updateMember(reference.id, body);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  const access = await requireProject(_request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  const reference = parseMemberReference((await context.params).slug);
  if (!reference) return NextResponse.json({ success: false, error: 'Member reference must use slug--id.' }, { status: 400 });
  const existing = await getMember(reference.id);
  if (!existing.success || existing.member?.slug !== reference.slug) return NextResponse.json({ success: false, error: 'Member not found.' }, { status: 404 });
  const result = await deleteMember(reference.id);
  return NextResponse.json(result, { status: result.success ? 200 : 404 });
}
