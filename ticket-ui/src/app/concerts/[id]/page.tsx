import { Suspense } from 'react';
import Link from 'next/link';
import { getConcertById } from '@/lib/api';
import { TicketTierList } from '@/components/TicketTierList';

interface ConcertDetailPageProps {
  params: Promise<{ id: string }>;
}

async function ConcertAvailabilityContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const concert = await getConcertById(id);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          {concert.title}
        </h1>
        <p className="mt-1 text-lg text-zinc-700">
          {concert.artist} &bull; {concert.venue}
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          {new Date(concert.startsAt).toLocaleString('en-US', {
            dateStyle: 'full',
            timeStyle: 'short',
          })}
        </p>
      </div>

      <div>
        <h2 className="mb-4 text-xl font-semibold text-zinc-900">
          Select Tickets
        </h2>
        <TicketTierList concertId={concert.id} tiers={concert.tiers} />
      </div>
    </div>
  );
}

export default function ConcertDetailPage({ params }: ConcertDetailPageProps) {
  return (
    <section className="space-y-6">
      <Link
        href="/"
        className="text-sm font-medium text-zinc-500 hover:text-zinc-900"
      >
        &larr; Back to Concerts
      </Link>

      <Suspense
        fallback={
          <div className="rounded-xl border border-zinc-200 bg-white p-8 text-sm text-zinc-500">
            Loading ticket availability...
          </div>
        }
      >
        <ConcertAvailabilityContent params={params} />
      </Suspense>
    </section>
  );
}
