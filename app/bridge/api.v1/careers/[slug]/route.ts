/*
 * Career detail API.
 *
 * Fetch request:
 *   curl https://example.com/bridge/api.v1/careers/slug--CAREER_UUID \
 *     -H 'x-project: PROJECT_ID'
 *
 * Fetch response:
 *   { "success": true, "data": { "id": "career_123", "title": "Designer", "status": "Open" } }
 *
 * Update request:
 *   curl -X PATCH https://example.com/bridge/api.v1/careers/slug--CAREER_UUID \
 *     -H 'x-project: PROJECT_ID' -H 'token: API_TOKEN' \
 *     -H 'content-type: application/json' --data '{"status":"Closed"}'
 *
 * Update response:
 *   { "success": true }
 *
 * Delete request:
 *   curl -X DELETE https://example.com/bridge/api.v1/careers/slug--CAREER_UUID \
 *     -H 'x-project: PROJECT_ID' -H 'token: API_TOKEN'
 *
 * Delete response:
 *   { "success": true }
 */
import { NextResponse } from 'next/server';
import { deleteJobPosting, getJobPostingById, updateJobPosting } from '@/services/hiring';
import { parseCareerReference } from '@/services/career-reference';
import { requireProject } from '../../members/_helpers';

function publicCareer<T extends { id: string }>(career: T) {
  const { id, slug, ...withoutId } = career as T & { slug: string };
  return { ...withoutId, slug: `${slug}--${id}` };
}

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: Context) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  const result = await getJobPostingById((await context.params).slug);
  return NextResponse.json({ success: result.success, data: result.posting ? publicCareer(result.posting) : undefined, error: result.error }, { status: result.success ? 200 : 404 });
}

export async function PATCH(request: Request, context: Context) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  if (!validation.authenticated || !validation.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const reference = parseCareerReference((await context.params).slug);
    if (!reference) return NextResponse.json({ success: false, error: 'Career reference is invalid.' }, { status: 400 });
    const existing = await getJobPostingById((await context.params).slug);
    if (!existing.success) return NextResponse.json({ success: false, error: 'Job posting not found.' }, { status: 404 });
    const body = await request.json();
    if (body.status !== undefined && !['Draft', 'Open', 'Closed'].includes(body.status)) return NextResponse.json({ success: false, error: 'Status must be Draft, Open, or Closed.' }, { status: 422 });
    const result = await updateJobPosting(reference.id, body);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch { return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 }); }
}

export async function DELETE(request: Request, context: Context) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  if (!validation.authenticated || !validation.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  const reference = parseCareerReference((await context.params).slug);
  if (!reference) return NextResponse.json({ success: false, error: 'Career reference is invalid.' }, { status: 400 });
  const existing = await getJobPostingById((await context.params).slug);
  if (!existing.success) return NextResponse.json({ success: false, error: 'Job posting not found.' }, { status: 404 });
  const result = await deleteJobPosting(reference.id);
  return NextResponse.json(result, { status: result.success ? 200 : 404 });
}
