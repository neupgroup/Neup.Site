import { NextResponse } from 'next/server';
import { prisma as db } from '@neup/core/database/prisma';
import { requireProject, logApiError } from '../../members/_helpers';

/** Lists distinct article tags used as news categories by the active project. */
export async function GET(request: Request) {
  const access = await requireProject(request);
  if (access instanceof Response) return access;
  try {
    const articles = await db.article.findMany({ where: { projectId: access.projectId }, select: { tags: true } });
    const categories = new Set<string>();
    articles.forEach(({ tags }) => {
      if (Array.isArray(tags)) tags.forEach((tag) => { if (typeof tag === 'string' && tag.trim()) categories.add(tag.trim()); });
    });
    return NextResponse.json({ success: true, categories: Array.from(categories).sort().map((name) => ({ name })) });
  } catch (error) {
    await logApiError('bridge.news.categories.get', error);
    return NextResponse.json({ success: false, error: 'Unable to load news categories.' }, { status: 500 });
  }
}
