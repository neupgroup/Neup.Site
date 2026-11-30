import { NextResponse } from 'next/server';
import { deleteTeam, getTeam, updateTeam } from '@/services/teams';
import { requireProject } from '../../_helpers';

type Context = { params: Promise<{ slug: string }> };

/** Parses the required public team reference and rejects bare identifiers. */
function parseTeamReference(value: string) {
  const separator = value.lastIndexOf('--');
  if (separator < 1 || separator === value.length - 2) return null;
  return { slug: value.slice(0, separator), id: value.slice(separator + 2) };
}

/** Loads a team only when both parts of its public reference match. */
async function resolveTeam(request: Request, context: Context) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  const reference = parseTeamReference((await context.params).slug);
  if (!reference) return NextResponse.json({ success: false, error: 'Team reference must use slug--id.' }, { status: 400 });
  const result = await getTeam(reference.id);
  if (!result.success || result.team?.slug !== reference.slug) return NextResponse.json({ success: false, error: 'Team not found.' }, { status: 404 });
  return { access, reference, team: result.team };
}

/** Returns a team when the slug and identifier match the selected site. */
export async function GET(request: Request, context: Context) {
  const resolved = await resolveTeam(request, context);
  if (resolved instanceof Response) return resolved;
  const { id, assetId, ...team } = resolved.team;
  return NextResponse.json({ success: true, data: { ...team, slug: `${team.slug}--${id}` } });
}

/** Updates a site's team after checking administrator access and the public reference. */
export async function PATCH(request: Request, context: Context) {
  const resolved = await resolveTeam(request, context);
  if (resolved instanceof Response) return resolved;
  if (!resolved.access.authenticated || !resolved.access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    const result = await updateTeam(resolved.reference.id, body);
    if (!result.success) return NextResponse.json(result, { status: 400 });
    const updated = await (await import('@neup/core/database/prisma')).prisma.team.findFirst({ where: { id: resolved.reference.id, assetId: resolved.access.projectId }, select: { id: true, slug: true } });
    return NextResponse.json({ ...result, data: updated ? { slug: `${updated.slug}--${updated.id}` } : undefined }, { status: 200 });
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}

/** Removes a site's team after checking administrator access and the public reference. */
export async function DELETE(request: Request, context: Context) {
  const resolved = await resolveTeam(request, context);
  if (resolved instanceof Response) return resolved;
  if (!resolved.access.authenticated || !resolved.access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  const result = await deleteTeam(resolved.reference.id);
  return NextResponse.json(result, { status: result.success ? 200 : 404 });
}
