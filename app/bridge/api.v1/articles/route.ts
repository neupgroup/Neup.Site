/**
 * Articles collection API.
 *
 * Request:
 *   curl https://example.com/bridge/api.v1/articles \
 *     -H 'x-project: PROJECT_ID'
 *
 * Response:
 *   status: 200
 *   headers: { "content-type": "application/json" }
 *   body: {
 *     "success": true,
 *     "data": [{
 *       "slug": "my-article--ARTICLE_UUID",
 *       "writtenAt": "2026-09-30T08:30:00.000Z",
 *       "writtenBy": "Author Name",
 *       "title": "My Article",
 *       "coverImageUrl": null,
 *       "metaDescription": "Article summary.",
 *       "language": "en",
 *       "tags": ["guide", "updates"]
 *     }]
 *   }
 */
import { NextResponse } from 'next/server';
import { createArticle, getArticles } from '@/services/articles';
import { articleReference } from '@/services/news-reference';
import { logApiError, requireProject } from '../members/_helpers';

function publicArticle(article: any) {
  return {
    slug: articleReference(article),
    writtenAt: article.createdAt ?? article.publishedAt,
    writtenBy: article.author,
    title: article.title,
    content: article.content,
    coverImageUrl: article.imageUrl ?? null,
    metaDescription: article.metaDescription ?? null,
    language: article.language ?? null,
    tags: article.tags ?? [],
  };
}

export async function GET(request: Request) {
  const validation = await requireProject(request);
  if (validation instanceof Response) return validation;
  try {
    const result = await getArticles();
    return NextResponse.json({ success: result.success, data: result.articles?.map(publicArticle), error: result.error }, { status: result.success ? 200 : 500 });
  } catch (error) {
    await logApiError('bridge.articles.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load articles right now.' }, { status: 500 });
  }
}

/** Creates a blog article for the selected site. */
export async function POST(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  if (!access.authenticated || !access.isAdmin) return NextResponse.json({ success: false, error: 'Site administrator access is required.' }, { status: 403 });
  try {
    const body = await request.json();
    if (typeof body.title !== 'string' || !body.title.trim()) return NextResponse.json({ success: false, error: 'Article title is required.' }, { status: 422 });
    const result = await createArticle({ ...body, author: body.author ?? body.writtenBy });
    if (!result.success) return NextResponse.json(result, { status: 400 });
    const articles = await getArticles();
    const article = articles.articles?.find((entry) => entry.id === result.id);
    return NextResponse.json({ success: true, data: article ? { slug: articleReference(article) } : undefined }, { status: 201 });
  } catch (error) {
    await logApiError('bridge.articles.post', error);
    return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
  }
}
