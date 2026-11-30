/*
 * Careers collection API.
 *
 * Public request:
 *   curl https://example.com/bridge/api.v1/careers \
 *     -H 'x-project: PROJECT_ID'
 *
 * Public response:
 *   { "success": true, "data": [{ "id": "career_123", "title": "Designer", "status": "Open" }] }
 *
 * Authenticated create request:
 *   curl -X POST https://example.com/bridge/api.v1/careers \
 *     -H 'x-project: PROJECT_ID' -H 'token: API_TOKEN' \
 *     -H 'content-type: application/json' \
 *     --data '{"title":"Designer","location":"Remote","type":"Full-time","status":"Open"}'
 *
 * Create response:
 *   { "success": true, "id": "career_123" }
 */
import { NextResponse } from 'next/server';
import { createJobPosting, getJobPostings } from '@/services/hiring';
import { getProjectHiring } from '@/services/bridge/project-hiring';
import { logApiError, requireProject } from '../members/_helpers';

function publicCareer<T extends { id: string }>(career: T) {
  const { id, slug, ...withoutId } = career as T & { slug: string };
  return { ...withoutId, slug: `${slug}--${id}` };
}

export async function GET(request: Request) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  try {
    if (!validation.authenticated) {
      const result = await getProjectHiring(validation.projectId);
      return NextResponse.json({ success: result.success, data: result.success ? result.postings.map(publicCareer) : undefined, error: result.error }, { status: result.success ? 200 : 404 });
    }
    const result = await getJobPostings();
    return NextResponse.json({ success: result.success, data: result.postings?.map(publicCareer), error: result.error }, { status: result.success ? 200 : 500 });
  } catch (error) {
    await logApiError('bridge.careers.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load careers right now.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  if (!validation.authenticated || !validation.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    if (typeof body.title !== 'string' || !body.title.trim()) return NextResponse.json({ success: false, error: 'Job title is required.' }, { status: 422 });
    if (body.status !== undefined && !['Draft', 'Open', 'Closed'].includes(body.status)) return NextResponse.json({ success: false, error: 'Status must be Draft, Open, or Closed.' }, { status: 422 });
    const result = await createJobPosting(body);
    return NextResponse.json({
      success: result.success,
      data: result.success && result.id && result.slug ? { slug: `${result.slug}--${result.id}` } : undefined,
      error: result.error,
    }, { status: result.success ? 201 : 400 });
  } catch (error) {
    await logApiError('bridge.careers.post', error);
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}
