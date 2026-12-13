import { Link } from '@neup/components/ui/link';
import { FileText, Inbox, List, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { appendProject } from '@/inapp/helpers/application-mode';
import { getFormSubmissions } from '@/services/forms';

// Return the card guide's outer and inner corners for a grouped card position.
function getInboxCardCorners(index: number, cardCount: number) {
  if (cardCount === 1) return 'rounded-[var(--card-group-radius-outer)]';
  if (index === 0) return 'rounded-t-[var(--card-group-radius-outer)] rounded-b-[var(--card-group-radius-inner)]';
  if (index === cardCount - 1) return 'rounded-t-[var(--card-group-radius-inner)] rounded-b-[var(--card-group-radius-outer)]';
  return 'rounded-[var(--card-group-radius-inner)]';
}

// Render the inbox overview and its form and submission navigation cards.
export default async function InboxPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  const submissions = await getFormSubmissions();
  const projectContext = project || null;
  const actionCards = [
    {
      href: appendProject('/inbox/forms', projectContext),
      icon: FileText,
      title: 'View Forms',
      description: 'Review and manage your forms.',
    },
    {
      href: appendProject('/inbox', projectContext),
      icon: List,
      title: 'View Field Submissions',
      description: 'Review submissions received from your forms.',
    },
    {
      href: appendProject('/inbox/new', projectContext),
      icon: Plus,
      title: 'Create a new Submission',
      description: 'Add a submission directly from the app.',
    },
  ];

  return (
    <div className="w-full max-w-5xl space-y-6">
      <header>
        <h1 className="font-headline text-2xl font-semibold">Inbox</h1>
        <p className="text-sm text-muted-foreground">Contact form submissions from your projects.</p>
      </header>

      <section aria-label="Inbox actions" className="space-y-1">
        {actionCards.map(({ href, icon: Icon, title, description }, index) => (
          <Link
            key={href}
            href={href}
            className={`grid gap-4 bg-card px-4 py-4 text-card-foreground transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:grid-cols-[auto_1fr] md:items-center ${getInboxCardCorners(index, actionCards.length)}`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Icon className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <div className="font-medium">{title}</div>
              <div className="text-sm text-muted-foreground">{description}</div>
            </div>
          </Link>
        ))}
      </section>

      {submissions.length ? (
        <section aria-label="Recent submissions" className="space-y-1">
          {submissions.map((item, index) => (
            <Link
              key={item.id}
              href={`/inbox/${item.id}`}
              className={`flex items-center justify-between gap-4 bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${getInboxCardCorners(index, submissions.length)}`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <Inbox className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <div className="truncate font-medium">{item.form.name}</div>
                  <div className="text-sm text-muted-foreground">{format(item.postedOn, 'PPP p')}</div>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs">{item.status}</span>
            </Link>
          ))}
        </section>
      ) : (
        <div className="rounded-[var(--card-group-radius-outer)] bg-card p-4 text-center text-muted-foreground">
          No submissions received yet.
        </div>
      )}
    </div>
  );
}
