import { Link } from '@neup/components/ui/link';
import { LinkButton } from '@neup/components/ui/link-button';
import { ArrowRight, Newspaper, Plus } from 'lucide-react';
import { getArticles } from '@/services/articles';
import { articleReference, formatArticlePublishedTime } from '@/services/news-reference';

// Return the card guide's corner treatment for each position in a card group.
function getArticleCardCorners(index: number, cardCount: number) {
  if (cardCount === 1) return 'rounded-[var(--card-group-radius-outer)]';
  if (index === 0) return 'rounded-t-[var(--card-group-radius-outer)] rounded-b-[var(--card-group-radius-inner)]';
  if (index === cardCount - 1) return 'rounded-t-[var(--card-group-radius-inner)] rounded-b-[var(--card-group-radius-outer)]';
  return 'rounded-[var(--card-group-radius-inner)]';
}

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  const projectQuery = project ? `?project=${encodeURIComponent(project)}` : '';
  const result = await getArticles();
  const articles = result.articles ?? [];

  return (
    <div className="w-full space-y-8">
      <header className="space-y-2">
        <h1 className="font-headline text-2xl font-semibold tracking-tight">Articles</h1>
        <p className="text-muted-foreground">Read and manage articles published on your site.</p>
      </header>
      {result.error ? <p className="text-destructive">{result.error}</p> : null}
      {!result.error ? (
        <div className="space-y-3">
          <LinkButton
            variant="plain"
            className="grid h-auto w-full justify-start gap-4 rounded-[var(--card-group-radius-outer)] bg-card px-4 py-4 text-left text-card-foreground transition-colors hover:bg-muted/80 md:grid-cols-[auto_1fr_auto] md:items-center"
            href={`/articles/write${projectQuery}`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Plus className="h-5 w-5 text-muted-foreground" />
            </span>
            <span>
              <span className="block font-medium">Write a new article</span>
              <span className="block text-sm text-muted-foreground">Publish an article on this site.</span>
            </span>
            <ArrowRight className="h-4 w-4" />
          </LinkButton>

          {articles.length ? (
            <section aria-label="Articles" className="space-y-1">
              {articles.map((article, index) => (
                <Link key={article.id} href={`/articles/${articleReference(article)}${projectQuery}`} className="block">
                  <div className={`bg-card px-4 py-4 text-left text-card-foreground transition-colors hover:bg-muted/80 ${getArticleCardCorners(index, articles.length)}`}>
                    <div className="flex items-center gap-4">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
                        <Newspaper className="h-5 w-5 text-muted-foreground" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{article.title}</span>
                        <span className="block text-sm text-muted-foreground">{article.author} <span aria-hidden="true">|</span> {formatArticlePublishedTime(article.publishedAt)}</span>
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </div>
                  </div>
                </Link>
              ))}
            </section>
          ) : null}

          {!articles.length ? <div className="rounded-[var(--card-group-radius-outer)] bg-card p-4 text-center text-muted-foreground">No articles yet.</div> : null}
        </div>
      ) : null}
    </div>
  );
}
