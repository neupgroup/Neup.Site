import { revalidatePath } from 'next/cache';
import { prisma as db } from '@neup/core/database/prisma';
import type { ConnectionProfile } from '@/services/asset/type';
import { syncAssetProfileSubjects } from '@/services/profiles';
import { markAssetsAsPending } from '@/services/structure';

export const CONNECTION_PROFILE_NAME_PATTERN = /^[a-zA-Z0-9_-]+$/;

const emptyDefaultProfile = (): ConnectionProfile => ({
  id: 'default',
  name: 'Default',
  socialProfiles: [],
  contactEmail: [],
  contactPhone: [],
  contactLocation: '',
  mailingAddress: '',
});

function normalizeProfiles(value: unknown): ConnectionProfile[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const profile = item as Partial<ConnectionProfile>;
    if (typeof profile.id !== 'string' || typeof profile.name !== 'string') return [];
    return [{
      id: profile.id,
      name: profile.name,
      socialProfiles: Array.isArray(profile.socialProfiles) ? profile.socialProfiles : [],
      contactEmail: Array.isArray(profile.contactEmail) ? profile.contactEmail : [],
      contactPhone: Array.isArray(profile.contactPhone) ? profile.contactPhone : [],
      contactLocation: typeof profile.contactLocation === 'string' ? profile.contactLocation : '',
      mailingAddress: typeof profile.mailingAddress === 'string' ? profile.mailingAddress : '',
    } as ConnectionProfile];
  }).map((profile, index) => index === 0 ? { ...profile, name: 'Default' } : profile);
}

async function readProjectProfiles(projectId: string) {
  const [project, profileEntries] = await Promise.all([
    db.project.findUnique({ where: { id: projectId }, select: { id: true, connections: true } }),
    db.profile.findMany({
      where: { assetId: projectId },
      select: { subject: true, value: true },
      orderBy: { id: 'asc' },
    }),
  ]);
  if (!project) return null;
  const profiles = normalizeProfiles(project.connections);
  if (profiles.length) return { profiles };

  const defaultProfile = emptyDefaultProfile();
  for (const entry of profileEntries) {
    if (entry.subject === 'contact.email') defaultProfile.contactEmail.push({ value: entry.value });
    else if (entry.subject === 'contact.phone') defaultProfile.contactPhone.push({ value: entry.value });
    else if (entry.subject === 'contact.location') defaultProfile.contactLocation = entry.value;
    else if (entry.subject === 'contact.mailingAddress') defaultProfile.mailingAddress = entry.value;
    else if (entry.subject.startsWith('socialProfile.')) {
      defaultProfile.socialProfiles.push({
        platformName: entry.subject.slice('socialProfile.'.length),
        url: entry.value,
      });
    }
  }
  return { profiles: [defaultProfile] };
}

async function writeProjectProfiles(projectId: string, profiles: ConnectionProfile[]) {
  await db.project.update({
    where: { id: projectId },
    data: { connections: profiles, updatedAt: new Date() },
  });
  revalidatePath('@neup/', 'layout');
}

function validateProfileUpdates(value: unknown): { updates?: Partial<ConnectionProfile>; error?: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'A profile object is required.' };
  }
  const input = value as Record<string, unknown>;
  const updates: Partial<ConnectionProfile> = {};

  if ('name' in input) {
    if (typeof input.name !== 'string' || !CONNECTION_PROFILE_NAME_PATTERN.test(input.name)) {
      return { error: 'Profile names may contain only letters, numbers, underscores, and hyphens.' };
    }
    updates.name = input.name;
  }
  if ('socialProfiles' in input) {
    if (!Array.isArray(input.socialProfiles) || input.socialProfiles.some((item) => !item || typeof item.platformName !== 'string' || typeof item.url !== 'string')) {
      return { error: 'socialProfiles must be an array of platformName and url values.' };
    }
    updates.socialProfiles = input.socialProfiles as ConnectionProfile['socialProfiles'];
  }
  for (const key of ['contactEmail', 'contactPhone'] as const) {
    if (key in input) {
      if (!Array.isArray(input[key]) || input[key].some((item) => !item || typeof item.value !== 'string')) {
        return { error: `${key} must be an array of value strings.` };
      }
      updates[key] = input[key] as ConnectionProfile[typeof key];
    }
  }
  for (const key of ['contactLocation', 'mailingAddress'] as const) {
    if (key in input) {
      if (typeof input[key] !== 'string') return { error: `${key} must be a string.` };
      updates[key] = input[key] as string;
    }
  }

  return { updates };
}

async function syncDefaultProfile(projectId: string, profile: ConnectionProfile) {
  return syncAssetProfileSubjects({
    assetId: projectId,
    socialProfiles: profile.socialProfiles,
    contactEmail: profile.contactEmail,
    contactPhone: profile.contactPhone,
    contactLocation: profile.contactLocation,
    mailingAddress: profile.mailingAddress,
  });
}

export async function getConnectionProfiles(projectId: string) {
  const result = await readProjectProfiles(projectId);
  return result
    ? { success: true as const, profiles: result.profiles }
    : { success: false as const, error: 'Project not found.' };
}

export async function createConnectionProfile(projectId: string, name?: unknown) {
  const result = await readProjectProfiles(projectId);
  if (!result) return { success: false as const, error: 'Project not found.' };

  const profileName = name === undefined ? `Profile${result.profiles.length + 1}` : name;
  if (typeof profileName !== 'string' || !CONNECTION_PROFILE_NAME_PATTERN.test(profileName)) {
    return { success: false as const, error: 'Profile names may contain only letters, numbers, underscores, and hyphens.' };
  }

  const profile: ConnectionProfile = {
    ...emptyDefaultProfile(),
    id: crypto.randomUUID(),
    name: profileName,
  };
  const profiles = [...result.profiles, profile];
  await writeProjectProfiles(projectId, profiles);
  return { success: true as const, profile, profiles };
}

export async function updateConnectionProfile(projectId: string, profileId: string, value: unknown) {
  const result = await readProjectProfiles(projectId);
  if (!result) return { success: false as const, error: 'Project not found.' };
  const profileIndex = result.profiles.findIndex((profile) => profile.id === profileId);
  if (profileIndex < 0) return { success: false as const, error: 'Profile not found.' };

  const validation = validateProfileUpdates(value);
  if (!validation.updates) return { success: false as const, error: validation.error };
  if (profileIndex === 0 && 'name' in validation.updates) {
    return { success: false as const, error: 'The Default profile cannot be renamed.' };
  }

  const profiles = result.profiles.map((profile, index) => index === profileIndex
    ? { ...profile, ...validation.updates }
    : profile);
  await writeProjectProfiles(projectId, profiles);

  if (profileIndex === 0 && Object.keys(validation.updates).some((key) => key !== 'name')) {
    const sync = await syncDefaultProfile(projectId, profiles[0]);
    if (!sync.success) return { success: false as const, error: sync.error || 'Failed to update default profile details.' };
    if ('socialProfiles' in validation.updates) await markAssetsAsPending(projectId);
  }
  return { success: true as const, profile: profiles[profileIndex], profiles };
}

export async function deleteConnectionProfile(projectId: string, profileId: string) {
  const result = await readProjectProfiles(projectId);
  if (!result) return { success: false as const, error: 'Project not found.' };
  const profileIndex = result.profiles.findIndex((profile) => profile.id === profileId);
  if (profileIndex < 0) return { success: false as const, error: 'Profile not found.' };
  if (profileIndex === 0) return { success: false as const, error: 'The Default profile cannot be deleted.' };

  const profiles = result.profiles.filter((profile) => profile.id !== profileId);
  await writeProjectProfiles(projectId, profiles);
  return { success: true as const, profileId, profiles };
}
