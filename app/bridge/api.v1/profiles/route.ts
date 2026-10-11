/**
 * Connection profiles collection API.
 *
 * List profiles:
 *   GET /bridge/api.v1/profiles with x-project: PROJECT_ID
 *   Response: { "success": true, "data": [{ "id": "...", "name": "Default", ... }] }
 *
 * Create a profile (requires token authentication):
 *   POST /bridge/api.v1/profiles with x-project, token, and JSON { "name": "Work" }
 *   Response: { "success": true, "data": { "id": "...", "name": "Work", ... } }
 */
import { NextResponse } from 'next/server';
import { createConnectionProfile, getConnectionProfiles } from '@/services/connection-profiles';
import { logApiError, requireProject } from '../members/_helpers';

export async function GET(request: Request) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;

  try {
    const result = await getConnectionProfiles(validation.projectId);
    return NextResponse.json({ success: result.success, data: result.success ? result.profiles : undefined, error: result.error }, {
      status: result.success ? 200 : 404,
    });
  } catch (error) {
    await logApiError('bridge.profiles.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load profiles right now.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  if (!validation.authenticated) return NextResponse.json({ success: false, error: 'Authentication token is required.' }, { status: 401 });

  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'A JSON object is required.' }, { status: 400 });
    }
    const result = await createConnectionProfile(validation.projectId, body?.name);
    return NextResponse.json({ success: result.success, data: result.success ? result.profile : undefined, error: result.error }, {
      status: result.success ? 201 : result.error === 'Project not found.' ? 404 : 400,
    });
  } catch (error) {
    await logApiError('bridge.profiles.post', error);
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}
