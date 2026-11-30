import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { saveTeamBoardOrder } from '@/services/teams';
import { requireProject } from '../../_helpers';

type TeamGroup = { team: string | null; members: string[] };

/** Parses a slug--id public reference and keeps its slug for database verification. */
function parseReference(value: string) {
  const separator = value.lastIndexOf('--');
  if (separator < 1 || separator === value.length - 2) return null;
  return { slug: value.slice(0, separator), id: value.slice(separator + 2) };
}

/** Reorders teams and members while resolving only references from the selected site. */
export async function POST(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json() as { teams?: string[]; groups?: TeamGroup[] };
    if (!Array.isArray(body.teams) || !Array.isArray(body.groups)) return NextResponse.json({ success: false, error: 'Teams and member groups are required.' }, { status: 422 });
    const teamRefs = body.teams.map(parseReference);
    if (teamRefs.some((reference) => !reference)) return NextResponse.json({ success: false, error: 'Every team must use a slug--id reference.' }, { status: 400 });
    const memberRefs = body.groups.flatMap((group) => Array.isArray(group.members) ? group.members : []).map(parseReference);
    if (memberRefs.some((reference) => !reference)) return NextResponse.json({ success: false, error: 'Every member must use a slug--id reference.' }, { status: 400 });
    const teamRecords = await db.team.findMany({ where: { assetId: access.projectId, id: { in: teamRefs.map((ref) => ref!.id) } }, select: { id: true, slug: true } });
    const memberRecords = await db.member.findMany({ where: { assetId: access.projectId, id: { in: memberRefs.map((ref) => ref!.id) } }, select: { id: true, slug: true } });
    const teamById = new Map(teamRecords.map((team) => [team.id, team.slug]));
    const memberById = new Map(memberRecords.map((member) => [member.id, member.slug]));
    if (teamRecords.length !== teamRefs.length || teamRefs.some((ref) => teamById.get(ref!.id) !== ref!.slug)) return NextResponse.json({ success: false, error: 'A team reference is invalid for this site.' }, { status: 404 });
    if (memberRecords.length !== memberRefs.length || memberRefs.some((ref) => memberById.get(ref!.id) !== ref!.slug)) return NextResponse.json({ success: false, error: 'A member reference is invalid for this site.' }, { status: 404 });
    const [teamCount, memberCount] = await Promise.all([
      db.team.count({ where: { assetId: access.projectId } }),
      db.member.count({ where: { assetId: access.projectId } }),
    ]);
    if (teamCount !== teamRefs.length || memberCount !== memberRefs.length) return NextResponse.json({ success: false, error: 'The board order must include every team and member for this site.' }, { status: 422 });

    const groups = body.groups.map((group) => {
      let teamId: string | null = null;
      if (group.team) {
        const reference = parseReference(group.team);
        const team = reference && teamRecords.find((record) => record.id === reference.id && record.slug === reference.slug);
        if (!team) throw new Error('A group team reference is invalid.');
        teamId = team.id;
      }
      return { teamId, memberIds: group.members.map((value) => parseReference(value)!.id) };
    });
    const result = await saveTeamBoardOrder({ teamIds: teamRefs.map((reference) => reference!.id), groups });
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Invalid team order.' }, { status: 400 });
  }
}
