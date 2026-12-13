import { Shield, Users } from 'lucide-react';
import { Link } from '@neup/components/ui/link';

import { Avatar, AvatarFallback, AvatarImage } from '@neup/components/ui/avatar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@neup/components/ui/card';
import { generatePageMetadata } from '@neup/core/helpers/metadata';
import { getPlatformAccounts } from '@/services/accounts';

/*
::neup.documentation::manage-accounts-page

::public

Accounts overview page for `/accounts`.

It lists the account records stored in this platform.

::public end
::end
*/

export async function generateMetadata() {
  return generatePageMetadata({
    title: 'Accounts',
  });
}

function getInitials(name: string, fallback: string) {
  const source = name.trim() || fallback.trim() || 'A';

  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'A';
}

// Return the card guide's outer and inner corners for a directory card.
function getAccountCardCorners(index: number, cardCount: number) {
  if (cardCount === 1) return 'rounded-[var(--card-group-radius-outer)]';
  if (index === 0) return 'rounded-t-[var(--card-group-radius-outer)] rounded-b-[var(--card-group-radius-inner)]';
  if (index === cardCount - 1) return 'rounded-t-[var(--card-group-radius-inner)] rounded-b-[var(--card-group-radius-outer)]';
  return 'rounded-[var(--card-group-radius-inner)]';
}

export default async function ManageAccountsPage() {
  const { accounts, error } = await getPlatformAccounts();
  const platformAccounts = accounts ?? [];
  const totalAccounts = platformAccounts.length;
  const totalRoles = platformAccounts.reduce((sum, account) => sum + account.roleCount, 0);

  return (
    <div className="w-full space-y-8">
      <header className="space-y-2">
        <h1 className="font-headline text-2xl font-semibold tracking-tight">Accounts</h1>
        <p className="text-sm text-muted-foreground">Review the account records that currently exist in this platform.</p>
      </header>

      <section className="grid gap-3 md:grid-cols-2">
        <Card className="border-0 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardDescription>Total accounts</CardDescription>
              <CardTitle className="mt-2 text-3xl">{totalAccounts}</CardTitle>
            </div>
            <Users className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
        </Card>
        <Card className="border-0 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardDescription>Total assigned roles</CardDescription>
              <CardTitle className="mt-2 text-3xl">{totalRoles}</CardTitle>
            </div>
            <Shield className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
        </Card>
      </section>

      {error ? (
        <Card className="border-0 shadow-none">
          <CardContent className="p-4 text-center text-muted-foreground">
              <Shield className="mx-auto mb-4 h-12 w-12" />
              <p className="font-medium text-foreground">Could not load accounts.</p>
              <p className="mt-1 text-sm">{error}</p>
          </CardContent>
        </Card>
      ) : !platformAccounts.length ? (
        <Card className="border-0 shadow-none">
          <CardContent className="p-4 text-center text-muted-foreground">
              <Users className="mx-auto mb-4 h-12 w-12" />
              <p className="font-medium text-foreground">No accounts found.</p>
              <p className="mt-1 text-sm">No account records have been created in this platform yet.</p>
          </CardContent>
        </Card>
      ) : (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">Account Directory</h2>
            <p className="text-sm text-muted-foreground">Each card represents an account record stored in this platform.</p>
          </div>
          <div className="space-y-1">
            {platformAccounts.map((account, index) => {
              return (
                <Link
                  key={account.id}
                  href={`/accounts/${account.id}`}
                  className={[
                    'block w-full bg-card p-4 text-card-foreground transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                    getAccountCardCorners(index, platformAccounts.length),
                  ].join(' ')}
                >
                  <div className="flex items-center gap-4">
                    <Avatar className="h-12 w-12 rounded-[var(--radius)]">
                      {account.displayImage ? <AvatarImage src={account.displayImage} alt={account.displayName || account.id} /> : null}
                      <AvatarFallback>{getInitials(account.displayName, account.id)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 space-y-1">
                      <p className="text-base font-semibold">{account.displayName || account.id}</p>
                      <p className="text-sm text-muted-foreground">{account.neupId || 'No NeupID'}</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
