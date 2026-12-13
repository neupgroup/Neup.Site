
'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@neup/components/ui/card';
import { Star } from 'lucide-react';
import { usePageTitle } from '@neup/core/hooks/use-page-title';

export default function NewsFeaturedPage() {
    usePageTitle('Featured Articles');
    
  return (
    <div className="w-full">
      <header className="flex items-center justify-between mb-8">
        <h1 className="font-headline text-2xl font-semibold tracking-tight">Featured Articles</h1>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Manage Featured Articles</CardTitle>
          <CardDescription>
            Select which articles to feature on your site.
          </CardDescription>
        </CardHeader>
        <CardContent>
           <div className="rounded-[var(--card-group-radius-outer)] bg-muted/40 p-4 text-center text-muted-foreground">
            <Star className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <p>Functionality to manage featured articles is coming soon.</p>
           </div>
        </CardContent>
      </Card>
    </div>
  );
}
