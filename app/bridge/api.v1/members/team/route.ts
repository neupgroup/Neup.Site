import { NextResponse } from 'next/server';
import { createTeam, getTeams } from '@/services/teams';
import { requireProject, logApiError } from '../_helpers';

/** Returns teams for the selected site with public slug--id references. */
export async function GET(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  const result = await getTeams();
  if (!result.success) return NextResponse.json(result, { status: 500 });
  const teams = (result.teams ?? []).map(({ id, slug, ...team }) => ({ ...team, slug: `${slug}--${id}` }));
  return NextResponse.json({ success: true, teams });
}

/** Creates a team after confirming the token has administrative access. */
export async function POST(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    if (typeof body.name !== 'string' || !body.name.trim()) return NextResponse.json({ success: false, error: 'Team name is required.' }, { status: 422 });
    const result = await createTeam(body);
    if (!result.success || !result.id) return NextResponse.json(result, { status: 400 });
    const team = await (await import('@neup/core/database/prisma')).prisma.team.findFirst({ where: { id: result.id, assetId: access.projectId }, select: { slug: true } });
    return NextResponse.json({ success: true, data: { slug: `${team?.slug ?? ''}--${result.id}` } }, { status: 201 });
  } catch (error) {
    await logApiError('bridge.teams.post', error);
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}
