
'use client';
import { Link } from '@neup/components/ui/link';
import { useSearchParams } from 'next/navigation';
import { ChevronRight, Users, Network, User, KeyRound, Terminal, RefreshCw, Palette, Home, Upload, Download, Sparkles } from 'lucide-react';
import { usePageTitle } from '@neup/core/hooks/use-page-title';
import { appendProject } from '@/inapp/helpers/application-mode';

// Return the card guide's outer and inner corners for a grouped setting card.
function getSettingCardCorners(index: number, cardCount: number) {
  if (cardCount === 1) return 'rounded-[var(--card-group-radius-outer)]';
  if (index === 0) return 'rounded-t-[var(--card-group-radius-outer)] rounded-b-[var(--card-group-radius-inner)]';
  if (index === cardCount - 1) return 'rounded-t-[var(--card-group-radius-inner)] rounded-b-[var(--card-group-radius-outer)]';
  return 'rounded-[var(--card-group-radius-inner)]';
}

export default function SettingsPage() {
  usePageTitle('Settings');
  const searchParams = useSearchParams();
  const project = searchParams.get('project');

  const settingsOptions = [
    {
      title: 'Accounts',
      description: 'Manage your linked accounts like GitHub.',
      icon: <Users className="h-6 w-6 text-primary" />,
      href: '@neup/settings/accounts',
    },
    {
      title: 'API Tokens',
      description: 'Generate and manage tokens for API access.',
      icon: <KeyRound className="h-6 w-6 text-primary" />,
      href: '@neup/settings/tokens',
    },
    {
      title: 'Domains and Proxy',
      description: 'Manage your site domains and reverse proxy settings.',
      icon: <Network className="h-6 w-6 text-primary" />,
      href: '@neup/settings/domain',
    },
    {
      title: 'Development Info',
      description: 'View technical details, server allocation, and ports.',
      icon: <Terminal className="h-6 w-6 text-primary" />,
      href: '@neup/settings/info',
    },
    {
      title: 'Syncer',
      description: 'Manage synchronization workflows and sync-related controls.',
      icon: <RefreshCw className="h-6 w-6 text-primary" />,
      href: '@neup/settings/syncer',
    },
  ];

  return (
    <div className="w-full space-y-6">
      <header>
        <h1 className="font-headline text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your account and application settings.</p>
      </header>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Profile</h2>
          <p className="text-sm text-muted-foreground">Manage your site profile, identity, and visual design.</p>
        </div>
        <div className="space-y-1">
          <Link href={appendProject('/home', project)} className={`block w-full bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80 ${getSettingCardCorners(0, 4)}`}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-muted"><Home className="h-6 w-6 text-primary" /></div>
                <div><h3 className="font-semibold">Home</h3><p className="text-sm text-muted-foreground">View your site dashboard and overview.</p></div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </div>
          </Link>
          <Link href={appendProject('/identity', project)} className={`block w-full bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80 ${getSettingCardCorners(1, 4)}`}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-muted"><User className="h-6 w-6 text-primary" /></div>
                <div><h3 className="font-semibold">Identity</h3><p className="text-sm text-muted-foreground">Manage your site assets, social links, and contact information.</p></div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </div>
          </Link>
          <Link href={appendProject('/settings/design', project)} className={`block w-full bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80 ${getSettingCardCorners(2, 4)}`}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-muted"><Palette className="h-6 w-6 text-primary" /></div>
                <div><h3 className="font-semibold">Design</h3><p className="text-sm text-muted-foreground">Customize colors, typography, spacing, and elevation.</p></div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </div>
          </Link>
          <Link href={appendProject('/settings/features', project)} className={`block w-full bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80 ${getSettingCardCorners(3, 4)}`}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-muted"><Sparkles className="h-6 w-6 text-primary" /></div>
                <div><h3 className="font-semibold">Features</h3><p className="text-sm text-muted-foreground">Configure the features available on your site.</p></div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </div>
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Import / Export</h2>
          <p className="text-sm text-muted-foreground">Move configuration and content into or out of your site.</p>
        </div>
        <div className="space-y-1">
          <Link href={appendProject('/settings/import', project)} className={`block w-full bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80 ${getSettingCardCorners(0, 2)}`}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-muted"><Upload className="h-6 w-6 text-primary" /></div>
                <div><h3 className="font-semibold">Import</h3><p className="text-sm text-muted-foreground">Import site configuration and content.</p></div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </div>
          </Link>
          <Link href={appendProject('/settings/export', project)} className={`block w-full bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80 ${getSettingCardCorners(1, 2)}`}>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-muted"><Download className="h-6 w-6 text-primary" /></div>
                <div><h3 className="font-semibold">Export</h3><p className="text-sm text-muted-foreground">Export site configuration and content.</p></div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </div>
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">More Details</h2>
          <p className="text-sm text-muted-foreground">More options for detailed configuration.</p>
        </div>
        <div className="space-y-1">
          {settingsOptions.map((option, index) => {
            return (
              <Link
                key={option.title}
                href={appendProject(option.href, project)}
                className={[
                  'block w-full bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80',
                  getSettingCardCorners(index, settingsOptions.length),
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-muted">
                      {option.icon}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-base font-semibold">{option.title}</h2>
                      <p className="text-sm text-muted-foreground">{option.description}</p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
