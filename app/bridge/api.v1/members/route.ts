import { NextResponse } from 'next/server';
import { createMember, getMembers } from '@/services/members';
import { logApiError, requireProject } from './_helpers';

function apiMember(member: Record<string, unknown>) {
  const { id, imageUrl, slug, teamId: _teamId, assetId: _assetId, permissions, ...record } = member as Record<string, unknown> & { id?: string; imageUrl?: string | null; slug?: string };
  const details = permissions && typeof permissions === 'object' && !Array.isArray(permissions) ? permissions as Record<string, unknown> : {};
  return { ...record, phone: details.phone ?? null, description: details.description ?? null, slug: `${slug}--${id}`, displayImage: imageUrl ?? null };
}

export async function GET(request: Request) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  try {
    const result = await getMembers();
    if (!result.success) return NextResponse.json(result, { status: 500 });
    const teams = await (await import('@neup/core/database/prisma')).prisma.team.findMany({
      where: { assetId: validation.projectId }, select: { id: true, slug: true },
    });
    const teamReferences = new Map(teams.map((team) => [team.id, `${team.slug}--${team.id}`]));
    if (!validation.authenticated) {
      const members = result.members
        ?.filter((member) => member.status !== 'hidden')
        .map((member) => ({
          ...apiMember(member as unknown as Record<string, unknown>),
          team: member.teamId ? teamReferences.get(member.teamId) ?? null : null,
        }));
      return NextResponse.json({ success: true, data: members });
    }
    const database = (await import('@neup/core/database/prisma')).prisma;
    const accounts = await database.account.findMany({
      where: { roles: { some: { assetId: validation.projectId } } },
      select: { id: true, displayName: true, displayImage: true, status: true, type: true },
      orderBy: { displayName: 'asc' },
    });
    return NextResponse.json({
      success: true,
      data: (result.members ?? []).map((member) => {
        const { teamId, ...record } = member;
        return { ...apiMember(record as unknown as Record<string, unknown>), team: teamId ? teamReferences.get(teamId) ?? null : null };
      }),
      accounts,
    });
  } catch (error) {
    await logApiError('bridge.members.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load members right now.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  if (!validation.authenticated) {
    return NextResponse.json({ success: false, error: 'Authentication token is required.' }, { status: 401 });
  }
  if (!validation.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    delete body.teamId;
    if (body.team !== undefined) {
      if (body.team === null || body.team === '') body.teamId = null;
      else if (typeof body.team === 'string') {
        const separator = body.team.lastIndexOf('--');
        if (separator < 1) return NextResponse.json({ success: false, error: 'Team reference must use slug--id.' }, { status: 400 });
        const team = await (await import('@neup/core/database/prisma')).prisma.team.findFirst({
          where: { id: body.team.slice(separator + 2), slug: body.team.slice(0, separator), assetId: validation.projectId }, select: { id: true },
        });
        if (!team) return NextResponse.json({ success: false, error: 'Team not found for this site.' }, { status: 404 });
        body.teamId = team.id;
      }
      delete body.team;
    }
    if (body.status !== undefined && !['active', 'paused', 'hidden'].includes(body.status)) {
      return NextResponse.json({ success: false, error: 'Invalid status. Use active, paused, or hidden.' }, { status: 422 });
    }
    const profileDetails = {
      ...(body.permissions && typeof body.permissions === 'object' && !Array.isArray(body.permissions) ? body.permissions : {}),
      ...(typeof body.phone === 'string' ? { phone: body.phone.trim() } : {}),
      ...(typeof body.description === 'string' ? { description: body.description.trim() } : {}),
    };
    if (Object.keys(profileDetails).length) body.permissions = profileDetails;
    else delete body.permissions;
    delete body.phone;
    delete body.description;
    const result = await createMember(body);
    if (!result.success || !result.id) return NextResponse.json(result, { status: 400 });
    const member = await (await import('@neup/core/database/prisma')).prisma.member.findFirst({
      where: { id: result.id, assetId: validation.projectId }, select: { id: true, slug: true },
    });
    return NextResponse.json({ success: true, data: member ? { slug: `${member.slug}--${member.id}` } : undefined }, { status: 201 });
  } catch (error) {
    await logApiError('bridge.members.post', error);
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}
