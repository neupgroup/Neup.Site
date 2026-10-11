/**
 * Connection profile detail API.
 *
 * Fetch: GET /bridge/api.v1/profiles/PROFILE_ID with x-project: PROJECT_ID
 * Update: PATCH /bridge/api.v1/profiles/PROFILE_ID with x-project, token, and
 *         a JSON object containing any of name, socialProfiles, contactEmail,
 *         contactPhone, contactLocation, or mailingAddress.
 * Delete: DELETE /bridge/api.v1/profiles/PROFILE_ID with x-project and token.
 *
 * Responses use { "success": true, "data": PROFILE } for fetch and update,
 * and { "success": true, "data": { "id": "PROFILE_ID" } } for deletion.
 * The first profile is always named Default and cannot be renamed or deleted.
 */
import { NextResponse } from 'next/server';
import {
  deleteConnectionProfile,
  getConnectionProfiles,
  updateConnectionProfile,
} from '@/services/connection-profiles';
import { logApiError, requireProject } from '../../members/_helpers';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;

  try {
    const { id } = await context.params;
    const result = await getConnectionProfiles(validation.projectId);
    if (!result.success) return NextResponse.json({ success: false, error: result.error }, { status: 404 });
    const profile = result.profiles.find((item) => item.id === id);
    if (!profile) return NextResponse.json({ success: false, error: 'Profile not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: profile });
  } catch (error) {
    await logApiError('bridge.profiles.get-one', error);
    return NextResponse.json({ success: false, error: 'Unable to load this profile right now.' }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: Context) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  if (!validation.authenticated) return NextResponse.json({ success: false, error: 'Authentication token is required.' }, { status: 401 });

  try {
    const { id } = await context.params;
    const result = await updateConnectionProfile(validation.projectId, id, await request.json());
    return NextResponse.json({ success: result.success, data: result.success ? result.profile : undefined, error: result.error }, {
      status: result.success ? 200 : result.error === 'Project not found.' ? 404 : result.error === 'Profile not found.' ? 404 : 400,
    });
  } catch (error) {
    await logApiError('bridge.profiles.patch', error);
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}

export async function DELETE(request: Request, context: Context) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  if (!validation.authenticated) return NextResponse.json({ success: false, error: 'Authentication token is required.' }, { status: 401 });

  try {
    const { id } = await context.params;
    const result = await deleteConnectionProfile(validation.projectId, id);
    return NextResponse.json({
      success: result.success,
      data: result.success ? { id: result.profileId } : undefined,
      error: result.error,
    }, {
      status: result.success ? 200 : result.error === 'Project not found.' || result.error === 'Profile not found.' ? 404 : 400,
    });
  } catch (error) {
    await logApiError('bridge.profiles.delete', error);
    return NextResponse.json({ success: false, error: 'Unable to delete this profile right now.' }, { status: 500 });
  }
}
