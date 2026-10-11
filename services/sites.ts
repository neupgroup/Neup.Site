
'use server';

import { prisma as db } from '@neup/core/database/prisma';
import { getAccountId } from './accounts';
import type { Asset } from '@/services/asset/type';
import { resolveAssetLogoUrl } from '@/inapp/helpers/asset/logo';
import { getSocialProfileUrl } from '@/services/profile/social-url';

/**
 * Fetches all assets owned by the current account ID.
 * Kept as a backwards-compatible helper (historically named "sites").
 */
export async function getSitesForAccount(): Promise<{ sites?: Asset[]; error?: string }> {
  const accountId = await getAccountId();
  if (!accountId) {
    return { error: 'User account not found.' };
  }

  try {
    const records = await db.project.findMany({
      where: { ownerAccountId: accountId },
      include: {
        profiles: { select: { subject: true, value: true } },
      },
    });

    const sites = records.map((record) => {
      const subjectToValues = new Map<string, string[]>();
      const socialProfiles: { platformName: string; url: string }[] = [];

      record.profiles.forEach((entry) => {
        const values = subjectToValues.get(entry.subject) ?? [];
        values.push(entry.value);
        subjectToValues.set(entry.subject, values);

        if (entry.subject.startsWith('socialProfile.')) {
          const platformName = entry.subject.slice('socialProfile.'.length);
          if (platformName) {
            socialProfiles.push({ platformName, url: getSocialProfileUrl(platformName, entry.value) });
          }
        }
      });

      const logoUrl = subjectToValues.get('brand.logo')?.[0];
      const description = subjectToValues.get('brand.description')?.[0];
      const contactEmail = subjectToValues.get('contact.email')?.map((value) => ({ value })) ?? [];
      const contactPhone = subjectToValues.get('contact.phone')?.map((value) => ({ value })) ?? [];
      const contactLocation = subjectToValues.get('contact.location')?.[0];
      const mailingAddress = subjectToValues.get('contact.mailingAddress')?.[0];
      const design = (record.design as any) || {};
      const theme = (design.theme as Asset['theme']) ?? undefined;

      return {
        id: record.id,
        name: record.name || '',
        url: record.url || '',
        domainSettings: undefined,
        domains: record.domains ?? undefined,
        tier: (record.tier as Asset['tier']) || 'free',
        logoUrl: resolveAssetLogoUrl(logoUrl, theme),
        icons: (record.icons as Asset['icons']) ?? {},
        hideSitename: design.hideSitename ?? false,
        hideLogo: design.hideLogo ?? false,
        description: description ?? undefined,
        socialProfiles,
        contactEmail,
        contactPhone,
        contactLocation,
        mailingAddress,
        connectionProfiles: Array.isArray(record.connections) ? record.connections as Asset['connectionProfiles'] : undefined,
        modules: (record.modules as Asset['modules']) ?? {},
        theme,
        ownerAccountId: record.ownerAccountId ?? undefined,
        status: record.status ?? undefined,
        type: record.type ?? undefined,
      };
    }) as Asset[];

    return { sites };
  } catch (e: any) {
    return { error: 'Failed to retrieve sites.' };
  }
}
