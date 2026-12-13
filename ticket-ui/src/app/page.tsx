import { Suspense } from 'react';
import Link from 'next/link';
import { getConcerts, ConcertTierSummary } from '@/lib/api';
import { formatCents } from '@/lib/format';

interface ConcertsPageProps {
  searchParams: Promise<{ page?: string }>;
}

function getTierStats(tiers?: ConcertTierSummary[]) {
  if (!tiers || tiers.length === 0) {
    return null;
  }

  const totalAvailable = tiers.reduce(
    (sum, tier) => sum + Math.max(0, tier.availableQuantity ?? 0),
    0,
  );
  const lowestPrice = Math.min(...tiers.map((tier) => tier.priceCents));

  return {
    totalAvailable,
    lowestPrice: Number.isFinite(lowestPrice) ? lowestPrice : 0,
  };
}

function buildPageHref(page: number) {
  return page <= 1 ? '/' : `?page=${page}`;
}

async function ConcertsList({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const resolvedParams = await searchParams;
  const parsedPage = Number(resolvedParams.page);
  const currentPage =
    Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const { items: concerts, meta } = await getConcerts({
    status: 'ON_SALE',
    page: currentPage,
    limit: 1,
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/reservations"
          className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
        >
          Go to Reservations &rarr;
        </Link>
        {meta.total > 0 && (
          <p className="text-sm text-zinc-500">
            Page {meta.page} of {Math.max(1, meta.totalPages)} ({meta.total}{' '}
            total)
          </p>
        )}
      </div>

      {concerts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 p-12 text-center text-zinc-500">
          No concerts on sale right now.
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            {concerts.map((concert) => {
              const tierStats = getTierStats(concert.tiers);

              return (
                <Link
                  key={concert.id}
                  href={`/concerts/${concert.id}`}
                  className="group flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-900"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                        {new Date(concert.startsAt).toLocaleDateString(
                          'en-US',
                          {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          },
                        )}
                      </p>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        {concert.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <h2 className="mt-2 text-xl font-bold text-zinc-900 group-hover:text-indigo-600">
                      {concert.name}
                    </h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      {concert.venue}
                    </p>
                  </div>

                  {tierStats && (
                    <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-4 text-sm">
                      <span className="font-semibold text-zinc-900">
                        From {formatCents(tierStats.lowestPrice)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          tierStats.totalAvailable > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {tierStats.totalAvailable > 0
                          ? `${tierStats.totalAvailable} tickets left`
                          : 'Sold Out'}
                      </span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>

          {meta.totalPages > 1 && (
            <nav
              aria-label="Concerts pagination"
              className="mt-8 flex items-center justify-between border-t border-zinc-200 pt-6"
            >
              {meta.hasPreviousPage ? (
                <Link
                  href={buildPageHref(meta.page - 1)}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
                >
                  Previous
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-medium text-zinc-400">
                  Previous
                </span>
              )}

              <span className="text-sm font-medium text-zinc-700">
                Page {meta.page} of {meta.totalPages}
              </span>

              {meta.hasNextPage ? (
                <Link
                  href={buildPageHref(meta.page + 1)}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
                >
                  Next
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-medium text-zinc-400">
                  Next
                </span>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}

export default function ConcertsPage({ searchParams }: ConcertsPageProps) {
  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Upcoming Concerts</h1>
        <p className="mt-1 text-zinc-600">
          Select an event to view available ticket tiers.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="rounded-xl border border-zinc-200 bg-white p-8 text-sm text-zinc-500">
            Loading concerts...
          </div>
        }
      >
        <ConcertsList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}
