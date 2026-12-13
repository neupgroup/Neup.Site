
'use client';

/*
::neup.documentation::dashboard-shell

::public

Main dashboard shell and navigation for authenticated management routes.

The manage navigation links to `/manage/member` for team and member
management.

::public end
::end
*/

import { Link } from '@neup/components/ui/link';
import Image from 'next/image';
import {
  Rocket,
  FileText,
  LayoutTemplate,
  Bug,
  Home,
  Settings,
  Link as LinkIcon,
  Database,
  Server,
  Puzzle,
  Palette,
  HardDrive,
  CreditCard,
  Newspaper,
  BarChart,
  Plus,
  Tag,
  Star,
  Eye,
  EyeOff,
  Loader2,
  Share2,
  List,
  Wrench,
  UploadCloud,
  Users,
  Briefcase,
  Menu,
  X,
  Shield,
  User,
  Package,
  Mountain,
  UtensilsCrossed,
  Activity,
  Redo,
  FolderKanban,
  FileLock,
  Replace,
  RefreshCw,
  ExternalLink,
  Globe,
  Inbox,
  MessageSquareQuote,
  Blocks,
} from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@neup/core/utils';
import { useProfile } from '@/inapp/context/ProfileContext';
import { Skeleton } from '@neup/components/ui/skeleton';
import type { Asset, AssetTheme } from '@/services/asset/type';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@neup/components/ui/collapsible';
import { NavLink as SidebarNavLink } from '@neup/components/ui/nav-link';
import { ChevronRight } from 'lucide-react';
import { useToast } from '@neup/core/hooks/useToast';
import { useState, useEffect } from 'react';
import { isResolvedAssetLogoSvg, resolveAssetLogoUrl } from '@/inapp/helpers/asset/logo';
import { getLogo } from '@neup/logica/base/assets';
import { getAppName } from '@neup/logica/base/identity';
import { getSelfAccountBasics, type SelfAccountBasics } from '@/services/accounts';
import { appendProject } from '@/inapp/helpers/application-mode';
import { getAssetsForAccount } from '@/services/assets';
import { HeaderAddSidebarFullScreenV1 } from '@neup/components/layout/header.addSidebar.fullScreen.v1';

const navLinkClassName = (isActive: boolean) => cn(
  'flex w-full items-center justify-start gap-2 rounded-[var(--sidebar-item-radius)] border border-transparent px-3 py-2 text-left text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:bg-primary/10 focus-visible:text-primary focus-visible:ring-0',
  isActive && 'bg-primary/15 font-semibold text-primary hover:bg-primary/20 active:bg-primary/25'
);

function SidebarNavItem({ href, children, currentPath, project, onClick }: { href: string; children: React.ReactNode; currentPath: string, project: string | null, onClick?: () => void }) {
  // Navigation hrefs use the source alias in a few places, while Next's
  // pathname is always a public URL path. Compare the same representation.
  const publicHref = href.replace(/^@neup\//, '/');
  const publicPath = currentPath.replace(/^@neup\//, '/');
  const isActive = publicHref === '/'
    ? publicPath === '/'
    : publicPath === publicHref || publicPath.startsWith(`${publicHref}/`);
  return (
    <div className="block w-full">
      <SidebarNavLink
        href={appendProject(href, project)}
        active={isActive}
        alignment="left"
        className={navLinkClassName(isActive)}
        onClick={onClick}
      >
        {children}
      </SidebarNavLink>
    </div>
  );
}

function buildAnalyticsUrl(propertyId: string | null, currentUrl: string) {
  const params = new URLSearchParams({
    property: propertyId ?? '',
    'backTo.app': 'site',
    'backTo.url': currentUrl,
  });

  return `https://neupgroup.com/analytics?${params.toString()}`;
}

function ExternalAnalyticsNavLink({ propertyId, currentUrl, children, onClick }: { propertyId: string | null; currentUrl: string; children: React.ReactNode; onClick?: () => void }) {
  return (
    <div className="block w-full">
      <SidebarNavLink
        href={buildAnalyticsUrl(propertyId, currentUrl)}
        alignment="left"
        className={navLinkClassName(false)}
        onClick={(event) => {
          event.preventDefault();
          onClick?.();
          window.location.assign(buildAnalyticsUrl(propertyId, window.location.href));
        }}
      >
        {children}
      </SidebarNavLink>
    </div>
  );
}

function MainNavContent({ currentPath, currentUrl, isAuthenticated, propertyId, project, onLinkClick }: { currentPath: string, currentUrl: string, isAuthenticated: boolean, propertyId: string | null, project: string | null, onLinkClick?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="flex w-full flex-col items-stretch gap-1 py-4">
      <SidebarNavItem href="/home" currentPath={currentPath} project={project} onClick={onLinkClick}><Home className="h-4 w-4" /><span>Dashboard</span></SidebarNavItem>
      <SidebarNavItem href="/status" currentPath={currentPath} project={project} onClick={onLinkClick}><Activity className="h-4 w-4" /><span>Status</span></SidebarNavItem>

      {/* TODO: Add permission-based filtering when permissions are implemented */}
      {/* For now, showing all navigation items regardless of authentication status */}
      <div className="mt-3 space-y-1">
        <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Manage
        </div>
        <SidebarNavItem href="/manage/projects" currentPath={currentPath} project={project} onClick={onLinkClick}><FolderKanban className="h-4 w-4" /><span>Projects</span></SidebarNavItem>
        <SidebarNavItem href="/manage/billing" currentPath={currentPath} project={project} onClick={onLinkClick}><CreditCard className="h-4 w-4" /><span>Billing</span></SidebarNavItem>
        <SidebarNavItem href="/access" currentPath={currentPath} project={project} onClick={onLinkClick}><Shield className="h-4 w-4" /><span>Access</span></SidebarNavItem>
        <SidebarNavItem href="/manage/permissions" currentPath={currentPath} project={project} onClick={onLinkClick}><Shield className="h-4 w-4" /><span>Permissions</span></SidebarNavItem>
        <SidebarNavItem href="/manage/redirects" currentPath={currentPath} project={project} onClick={onLinkClick}><Redo className="h-4 w-4" /><span>Redirects</span></SidebarNavItem>
        <SidebarNavItem href="/manage/contacts" currentPath={currentPath} project={project} onClick={onLinkClick}><Users className="h-4 w-4" /><span>Contacts</span></SidebarNavItem>
        <SidebarNavItem href="/inbox" currentPath={currentPath} project={project} onClick={onLinkClick}><Inbox className="h-4 w-4" /><span>Inbox</span></SidebarNavItem>
        <ExternalAnalyticsNavLink propertyId={propertyId} currentUrl={currentUrl} onClick={onLinkClick}><BarChart className="h-4 w-4" /><span>Analytics</span><ExternalLink className="h-3.5 w-3.5" aria-label="Opens external page" /></ExternalAnalyticsNavLink>
        <SidebarNavItem href="/manage/syncer" currentPath={currentPath} project={project} onClick={onLinkClick}><RefreshCw className="h-4 w-4" /><span>Syncer</span></SidebarNavItem>
        <SidebarNavItem href="/manage/referrals" currentPath={currentPath} project={project} onClick={onLinkClick}><Share2 className="h-4 w-4" /><span>Referrals</span></SidebarNavItem>
      </div>

      <div className="mt-3 space-y-1">
        <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Content</div>
        <SidebarNavItem href="/manage/member" currentPath={currentPath} project={project} onClick={onLinkClick}><Users className="h-4 w-4" /><span>Members</span></SidebarNavItem>
        <SidebarNavItem href="/careers" currentPath={currentPath} project={project} onClick={onLinkClick}><Briefcase className="h-4 w-4" /><span>Careers</span></SidebarNavItem>
        <SidebarNavItem href="/articles" currentPath={currentPath} project={project} onClick={onLinkClick}><Newspaper className="h-4 w-4" /><span>Articles</span></SidebarNavItem>
        <SidebarNavItem href="/reviews" currentPath={currentPath} project={project} onClick={onLinkClick}><MessageSquareQuote className="h-4 w-4" /><span>Reviews</span></SidebarNavItem>
        <SidebarNavItem href="/blocks" currentPath={currentPath} project={project} onClick={onLinkClick}><Blocks className="h-4 w-4" /><span>Blocks</span></SidebarNavItem>
      </div>

      <div className="mt-3 space-y-1">
        <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Commerce</div>
        <SidebarNavItem href="/products" currentPath={currentPath} project={project} onClick={onLinkClick}><Package className="h-4 w-4" /><span>Products</span></SidebarNavItem>
        <SidebarNavItem href="/products/add" currentPath={currentPath} project={project} onClick={onLinkClick}><Plus className="h-4 w-4" /><span>Add Product</span></SidebarNavItem>
        <SidebarNavItem href="/products/list/overview" currentPath={currentPath} project={project} onClick={onLinkClick}><List className="h-4 w-4" /><span>Category, List</span></SidebarNavItem>
      </div>

      <div className="mt-3 space-y-1">
        <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          News
        </div>
        <SidebarNavItem href="/news" currentPath={currentPath} project={project} onClick={onLinkClick}><Newspaper className="h-4 w-4" /><span>All Articles</span></SidebarNavItem>
        <SidebarNavItem href="/news/create" currentPath={currentPath} project={project} onClick={onLinkClick}><Plus className="h-4 w-4" /><span>Create New</span></SidebarNavItem>
        <SidebarNavItem href="/news/category" currentPath={currentPath} project={project} onClick={onLinkClick}><Tag className="h-4 w-4" /><span>Categories</span></SidebarNavItem>
        <SidebarNavItem href="/news/featured" currentPath={currentPath} project={project} onClick={onLinkClick}><Star className="h-4 w-4" /><span>Featured</span></SidebarNavItem>
      </div>

      <div className="mt-3 space-y-1">
        <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Tourio
        </div>
        <SidebarNavItem href="/tourio/experience" currentPath={currentPath} project={project} onClick={onLinkClick}><Mountain className="h-4 w-4" /><span>Experiences</span></SidebarNavItem>
        <SidebarNavItem href="/tourio/dish" currentPath={currentPath} project={project} onClick={onLinkClick}><UtensilsCrossed className="h-4 w-4" /><span>Dishes</span></SidebarNavItem>
      </div>

      {/* Asset Section */}
      <div className="mt-3 space-y-1">
        <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Asset
        </div>
        <SidebarNavItem href="/site/sources" currentPath={currentPath} project={project} onClick={onLinkClick}><Database className="h-4 w-4" /><span>Sources</span></SidebarNavItem>
        <SidebarNavItem href="/site/datalists" currentPath={currentPath} project={project} onClick={onLinkClick}><List className="h-4 w-4" /><span>Datalists</span></SidebarNavItem>
        <SidebarNavItem href="/site/servers" currentPath={currentPath} project={project} onClick={onLinkClick}><Server className="h-4 w-4" /><span>Servers</span></SidebarNavItem>
        <SidebarNavItem href="/modules" currentPath={currentPath} project={project} onClick={onLinkClick}><Puzzle className="h-4 w-4" /><span>Modules</span></SidebarNavItem>
        <SidebarNavItem href="/site/uploads" currentPath={currentPath} project={project} onClick={onLinkClick}><UploadCloud className="h-4 w-4" /><span>Uploads</span></SidebarNavItem>
        <SidebarNavItem href="/appbase" currentPath={currentPath} project={project} onClick={onLinkClick}><FolderKanban className="h-4 w-4" /><span>App Base</span></SidebarNavItem>
        <SidebarNavItem href="/appbase/custom" currentPath={currentPath} project={project} onClick={onLinkClick}><FileText className="h-4 w-4" /><span>Custom Data</span></SidebarNavItem>
        <SidebarNavItem href="/site/environment" currentPath={currentPath} project={project} onClick={onLinkClick}><FileLock className="h-4 w-4" /><span>Environments</span></SidebarNavItem>
        <SidebarNavItem href="/site/advanced" currentPath={currentPath} project={project} onClick={onLinkClick}><Wrench className="h-4 w-4" /><span>Advanced</span></SidebarNavItem>
      </div>

      <div className="mt-3 space-y-1">
        <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Site
        </div>
        <SidebarNavItem href="/settings" currentPath={currentPath} project={project} onClick={onLinkClick}><Settings className="h-4 w-4" /><span>Settings</span></SidebarNavItem>
        <SidebarNavItem href="/codebase" currentPath={currentPath} project={project} onClick={onLinkClick}><UploadCloud className="h-4 w-4" /><span>Codebase</span></SidebarNavItem>
      </div>

      {/* Root Section */}
      <div className="mt-3 space-y-1">
        <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Root
        </div>
        <SidebarNavItem href="/root/pages" currentPath={currentPath} project={project} onClick={onLinkClick}><Globe className="h-4 w-4" /><span>Pages</span></SidebarNavItem>
        <SidebarNavItem href="/root/templates" currentPath={currentPath} project={project} onClick={onLinkClick}><LayoutTemplate className="h-4 w-4" /><span>Templates</span></SidebarNavItem>
        <SidebarNavItem href="/root/servers" currentPath={currentPath} project={project} onClick={onLinkClick}><Server className="h-4 w-4" /><span>Servers</span></SidebarNavItem>
        <SidebarNavItem href="/root/servers/allocations" currentPath={currentPath} project={project} onClick={onLinkClick}><Share2 className="h-4 w-4" /><span>Allocations</span></SidebarNavItem>
        <SidebarNavItem href="/root/storage" currentPath={currentPath} project={project} onClick={onLinkClick}><HardDrive className="h-4 w-4" /><span>Storage</span></SidebarNavItem>
        <SidebarNavItem href="/root/billing" currentPath={currentPath} project={project} onClick={onLinkClick}><CreditCard className="h-4 w-4" /><span>Billing</span></SidebarNavItem>
        <SidebarNavItem href="/root/modules" currentPath={currentPath} project={project} onClick={onLinkClick}><Puzzle className="h-4 w-4" /><span>Modules</span></SidebarNavItem>
        <SidebarNavItem href="/root/errors" currentPath={currentPath} project={project} onClick={onLinkClick}><Bug className="h-4 w-4" /><span>Errors</span></SidebarNavItem>
      </div>

      <div className="mt-auto pt-8">
        <div className="mt-3 space-y-1">
          <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Account
          </div>
          <SidebarNavItem href="/switch" currentPath={currentPath} project={project} onClick={onLinkClick}><Replace className="h-4 w-4" /><span>Switch</span></SidebarNavItem>
          <SidebarNavItem href="/accounts" currentPath={currentPath} project={project} onClick={onLinkClick}><User className="h-4 w-4" /><span>Accounts</span></SidebarNavItem>
        </div>
      </div>
    </nav>
  );
}

function DashboardShell({
  children,
  navigation,
  project,
  initialAsset,
  initialAccountBasics,
}: {
  children: React.ReactNode;
  navigation: React.ReactNode;
  project: string | null;
  initialAsset?: Asset;
  initialAccountBasics?: SelfAccountBasics | null;
}) {
  const { asset, loading } = useProfile();
  const [accountBasics, setAccountBasics] = useState<SelfAccountBasics | null>(initialAccountBasics ?? null);

  const headerAsset = asset ?? initialAsset;
  const selectedSiteName = initialAsset?.name?.trim() || headerAsset?.name?.trim() || null;
  const logoUrl = resolveAssetLogoUrl(headerAsset?.logoUrl);
  const isSvgLogo = isResolvedAssetLogoSvg(logoUrl);
  const isInlineLogo = logoUrl?.startsWith('data:image/') ?? false;

  useEffect(() => {
    let active = true;

    async function loadAccountBasics() {
      const result = await getSelfAccountBasics();
      if (!active) return;
      if (result.basics) setAccountBasics(result.basics);
    }

    loadAccountBasics();

    return () => {
      active = false;
    };
  }, []);

  const displayName = accountBasics?.displayName?.trim() || null;
  const neupid = accountBasics?.neupid?.trim() || null;
  const displayImage = accountBasics?.displayImage?.trim() || null;
  const brand = (
    <div className="flex min-w-0 items-center">
          <Link href={appendProject('/home', project)} className="flex items-center gap-3">
            {((loading && !initialAsset) ? (
              <Skeleton className="h-7 w-7" />
            ) : logoUrl ? (
              <div className="relative h-7 w-auto" style={{ aspectRatio: 'auto' }}>
                {isInlineLogo ? (
                  <img
                    src={logoUrl}
                    alt="Asset Logo"
                    className="h-7 w-auto object-contain"
                  />
                ) : (
                  <Image
                    src={logoUrl}
                    alt="Asset Logo"
                    width={160}
                    height={28}
                    unoptimized={isSvgLogo}
                    className="h-7 w-auto"
                    style={{ objectFit: 'contain', width: 'auto' }}
                  />
                )}
              </div>
            ) : (
              <Image src={getLogo().url} alt={getLogo().alt} width={28} height={28} className="h-7 w-7 object-contain" />
            ))}

            <div className="flex flex-col leading-none">
              <span className="font-headline text-xl font-semibold tracking-tight">{getAppName()}</span>
              {selectedSiteName && (
                <span className="-mt-0.5 text-xs font-medium text-muted-foreground">
                  {selectedSiteName}
                </span>
              )}
            </div>
          </Link>
    </div>
  );

  return (
    <HeaderAddSidebarFullScreenV1
      brand={brand}
      profileHref={appendProject('/profile', project)}
      profile={{ displayName, displayImage, neupId: neupid }}
      navigation={navigation}
    >
      {children}
    </HeaderAddSidebarFullScreenV1>
  );
}

export function Dashboard({
  children,
  theme,
  initialAsset,
  initialAccountBasics,
}: {
  children: React.ReactNode;
  theme?: Partial<AssetTheme>;
  initialAsset?: Asset;
  initialAccountBasics?: SelfAccountBasics | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [propertyId, setPropertyId] = useState<string | null>(null);
  const [currentUrl, setCurrentUrl] = useState('');
  const [lastProject, setLastProject] = useState<string | null>(null);
  const project = searchParams.get('project');

  useEffect(() => {
    if (pathname !== '/switch' || project) {
      setLastProject(null);
      return;
    }

    let cancelled = false;

    getAssetsForAccount().then(({ assets }) => {
      if (cancelled) return;
      setLastProject(assets?.find((asset) => asset.isDefault)?.id ?? null);
    });

    return () => {
      cancelled = true;
    };
  }, [pathname, project]);

  const projectForLinks = project ?? (pathname === '/switch' ? lastProject : null);

  useEffect(() => {
    setPropertyId(project);
    setCurrentUrl(window.location.href);
    setIsAuthenticated(!!project);
  }, [pathname, project]);

  return (
    <DashboardShell
      project={projectForLinks}
      initialAsset={initialAsset}
      initialAccountBasics={initialAccountBasics}
      navigation={<MainNavContent currentPath={pathname} currentUrl={currentUrl} isAuthenticated={isAuthenticated} propertyId={propertyId} project={projectForLinks} />}
    >
      {children}
    </DashboardShell>
  );
}
