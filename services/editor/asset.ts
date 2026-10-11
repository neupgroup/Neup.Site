
'use server';

import { getActiveProjectId } from '@/services/projects';
import { Asset, AssetTheme, AssetIcons } from '@/services/asset/type';
import { generateThemeFromColor } from '@neup/core/helpers/color';
import { createDefaultAssetTheme } from '@/services/themes';
import { resolveAssetLogoUrl } from '@/inapp/helpers/asset/logo';
import { markAssetsAsPending, markThemeAsPending } from '@/services/structure';
import { revalidatePath } from 'next/cache';
import { prisma as db } from '@neup/core/database/prisma';
import { syncAssetProfileSubjects } from '@/services/profiles';

/*
::neup.documentation::asset-service

::public

Server-side asset configuration service.

Client callers such as the profile context must receive plain JSON-serializable
objects, so database JSON fields are normalized before being returned.

::public end
::end
*/

export async function getAsset(): Promise<{ success: boolean, asset?: Asset, error?: string }> {
  const assetId = await getActiveProjectId();
  if (!assetId) return { success: true, asset: undefined };

  try {
    const [record, profileEntries] = await Promise.all([
      db.project.findUnique({ where: { id: assetId } }),
      db.profile.findMany({
        where: { assetId },
        select: { subject: true, value: true },
      }),
    ]);

    if (!record) return { success: true, asset: undefined };

    const subjectToValues = new Map<string, string[]>();
    const socialProfilesFromDb: { platformName: string; url: string }[] = [];

    profileEntries.forEach((entry) => {
      const values = subjectToValues.get(entry.subject) ?? [];
      values.push(entry.value);
      subjectToValues.set(entry.subject, values);

      if (entry.subject.startsWith('socialProfile.')) {
        const platformName = entry.subject.slice('socialProfile.'.length);
        if (platformName) socialProfilesFromDb.push({ platformName, url: entry.value });
      }
    });

    const contactEmailFromDb = subjectToValues.get('contact.email')?.map((value) => ({ value })) ?? [];
    const contactPhoneFromDb = subjectToValues.get('contact.phone')?.map((value) => ({ value })) ?? [];
    const contactLocationFromDb = subjectToValues.get('contact.location')?.[0];
    const mailingAddressFromDb = subjectToValues.get('contact.mailingAddress')?.[0];
    const logoUrlFromDb = subjectToValues.get('brand.logo')?.[0];
    const descriptionFromDb = subjectToValues.get('brand.description')?.[0];
    const taglineFromDb = subjectToValues.get('brand.tagline')?.[0];

    const data = record as any;
    const design = (record.design as any) || {};
    const theme = (design.theme as AssetTheme) || createDefaultAssetTheme();
    const asset: Asset = {
      id: record.id,
      name: record.name,
      url: record.url ?? undefined,
      domains: data.domains,
      tier: (record.tier as Asset['tier']) ?? 'free',
      logoUrl: resolveAssetLogoUrl(logoUrlFromDb ?? data.logoUrl, theme) ?? undefined,
      icons: data.icons || {},
      hideSitename: design.hideSitename || false,
      hideLogo: design.hideLogo || false,
      description: descriptionFromDb ?? data.description,
      tagline: taglineFromDb ?? data.tagline,
      socialProfiles: socialProfilesFromDb.length ? socialProfilesFromDb : (data.socialProfiles || []),
      contactEmail: contactEmailFromDb.length ? contactEmailFromDb : (data.contactEmail || []),
      contactPhone: contactPhoneFromDb.length ? contactPhoneFromDb : (data.contactPhone || []),
      contactLocation: contactLocationFromDb ?? data.contactLocation,
      mailingAddress: mailingAddressFromDb ?? data.mailingAddress,
      connectionProfiles: Array.isArray(record.connections) ? record.connections as Asset['connectionProfiles'] : undefined,
      modules: data.modules || {},
      features: data.features || {},
      theme,
      createdAt: record.createdAt ? record.createdAt.toISOString() : null,
      updatedAt: record.updatedAt ? record.updatedAt.toISOString() : null,
    };

    const serializedAsset = JSON.parse(JSON.stringify(asset)) as Asset;

    return { success: true, asset: serializedAsset };
  } catch (error: any) {
    return { success: false, error: 'Failed to fetch asset configuration. An error has been logged.' };
  }
}

export async function saveAsset(data: Partial<Omit<Asset, 'id'>>) {
  const assetId = await getActiveProjectId();
  if (!assetId) return { success: false, error: 'Asset ID not found.' };

  try {
    const existing = await db.project.findUnique({ where: { id: assetId } });

    const {
      hideSitename: nextHideSitename,
      hideLogo: nextHideLogo,
      theme: nextTheme,
      logoUrl,
      description,
      tagline,
      socialProfiles,
      connectionProfiles,
      contactEmail,
      contactPhone,
      contactLocation,
      mailingAddress,
      ...assetDataPatch
    } = data;

    const assetData: Record<string, any> = { ...assetDataPatch, updatedAt: new Date() };

    if (connectionProfiles) assetData.connections = connectionProfiles;

    if (!existing) assetData.createdAt = new Date();

    if (data.domains) {
      const existingDomains = (existing as any)?.domains || {};
      assetData.domains = {
        ...existingDomains,
        production: { ...existingDomains.production, ...data.domains.production },
        development: { ...existingDomains.development, ...data.domains.development },
      };
    }

    if (typeof logoUrl === 'string' && logoUrl.trim()) await markAssetsAsPending(assetId);

    if (data.icons) {
      assetData.icons = { ...((existing as any)?.icons || {}), ...data.icons };
      await markAssetsAsPending(assetId);
    }

    const existingDesign = (existing?.design as any) || {};
    const hideSitenameChanged = typeof nextHideSitename === 'boolean' && nextHideSitename !== existingDesign.hideSitename;
    const hideLogoChanged = typeof nextHideLogo === 'boolean' && nextHideLogo !== existingDesign.hideLogo;

    if (data.name !== existing?.name || hideSitenameChanged || hideLogoChanged) await markAssetsAsPending(assetId);
    if (socialProfiles) await markAssetsAsPending(assetId);

    if (nextTheme) {
      const designData = { ...existingDesign, theme: { ...nextTheme } };
      if (nextTheme.colors && nextTheme.colors.length > 0) {
        designData.theme.generated = generateThemeFromColor(nextTheme.colors);
      }
      if (typeof nextHideSitename === 'boolean') designData.hideSitename = nextHideSitename;
      if (typeof nextHideLogo === 'boolean') designData.hideLogo = nextHideLogo;
      await markThemeAsPending(assetId);
      assetData.design = designData;
    } else if (typeof nextHideSitename === 'boolean' || typeof nextHideLogo === 'boolean') {
      assetData.design = {
        ...existingDesign,
        ...(typeof nextHideSitename === 'boolean' ? { hideSitename: nextHideSitename } : {}),
        ...(typeof nextHideLogo === 'boolean' ? { hideLogo: nextHideLogo } : {}),
      };
    }

    await db.project.upsert({
      where: { id: assetId },
      create: { id: assetId, ...assetData },
      update: assetData,
    });

    const profileSync = await syncAssetProfileSubjects({
      assetId,
      name: typeof data.name === 'string' ? data.name : undefined,
      logoUrl: typeof logoUrl === 'string' ? logoUrl : undefined,
      description: typeof description === 'string' ? description : undefined,
      tagline: typeof tagline === 'string' ? tagline : undefined,
      hideLogo: typeof nextHideLogo === 'boolean' ? nextHideLogo : undefined,
      hideSitename: typeof nextHideSitename === 'boolean' ? nextHideSitename : undefined,
      socialProfiles,
      contactEmail,
      contactPhone,
      contactLocation,
      mailingAddress,
    });
    if (!profileSync.success) return { success: false, error: profileSync.error || 'Failed to sync profile subjects.' };

    revalidatePath('@neup/', 'layout');
    return { success: true, id: assetId };
  } catch (error: any) {
    return { success: false, error: `Failed to save asset config for ${assetId}. An error has been logged.` };
  }
}
