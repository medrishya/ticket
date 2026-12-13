import { randomUUID } from 'crypto';

const SEED_CONCERTS = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    name: 'New Year Live Kickoff',
    venue: 'Kathmandu Arena',
    startsAt: new Date('2027-01-01T19:00:00.000Z'),
    status: 'ON_SALE',
    tiers: [
      {
        id: '22222222-2222-4222-8222-222222222101',
        name: 'VIP',
        priceCents: 15000, // $150.00
        totalQuantity: 50,
      },
      {
        id: '22222222-2222-4222-8222-222222222102',
        name: 'FRONT_ROW',
        priceCents: 10000, // $100.00
        totalQuantity: 100,
      },
      {
        id: '22222222-2222-4222-8222-222222222103',
        name: 'GA',
        priceCents: 5000, // $50.00
        totalQuantity: 300,
      },
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    name: 'Winter Synth & Bass Night',
    venue: 'Pulse Hall',
    startsAt: new Date('2027-01-09T20:30:00.000Z'),
    status: 'ON_SALE',
    tiers: [
      {
        id: '22222222-2222-4222-8222-222222222201',
        name: 'VIP',
        priceCents: 12000, // $120.00
        totalQuantity: 40,
      },
      {
        id: '22222222-2222-4222-8222-222222222202',
        name: 'FRONT_ROW',
        priceCents: 8500, // $85.00
        totalQuantity: 80,
      },
      {
        id: '22222222-2222-4222-8222-222222222203',
        name: 'GA',
        priceCents: 4500, // $45.00
        totalQuantity: 250,
      },
    ],
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    name: 'Indie Acoustic Sessions',
    venue: 'Garden Stage',
    startsAt: new Date('2027-01-16T18:00:00.000Z'),
    status: 'ON_SALE',
    tiers: [
      {
        id: '22222222-2222-4222-8222-222222222301',
        name: 'VIP',
        priceCents: 9500, // $95.00
        totalQuantity: 30,
      },
      {
        id: '22222222-2222-4222-8222-222222222302',
        name: 'GA',
        priceCents: 4000, // $40.00
        totalQuantity: 200,
      },
    ],
  },
];

export async function runSeed(db: {
  db: {
    transaction: <T>(fn: (tx: any) => Promise<T>) => Promise<T>;
  };
}) {
  const now = new Date();

  await db.db.transaction(async (tx) => {
    for (const concert of SEED_CONCERTS) {
      const existingConcert = await tx.orm.public.Concert.where((c: any) =>
        c.id.eq(concert.id),
      ).first();

      if (!existingConcert) {
        await tx.orm.public.Concert.create({
          id: concert.id,
          name: concert.name,
          venue: concert.venue,
          startsAt: concert.startsAt,
          status: concert.status,
        });
      }

      for (const tier of concert.tiers) {
        const existingTier = await tx.orm.public.TicketTier.where((t: any) =>
          t.id.eq(tier.id),
        ).first();

        if (!existingTier) {
          await tx.orm.public.TicketTier.create({
            id: tier.id,
            concertId: concert.id,
            name: tier.name,
            priceCents: tier.priceCents,
            totalQuantity: tier.totalQuantity,
          });
        }

        const existingInventory = await tx.orm.public.Inventory.where(
          (inv: any) => inv.ticketTierId.eq(tier.id),
        ).first();

        if (!existingInventory) {
          await tx.orm.public.Inventory.create({
            id: randomUUID(),
            ticketTierId: tier.id,
            totalQuantity: tier.totalQuantity,
            reservedQuantity: 0,
            soldQuantity: 0,
          });
        }
      }
    }
  });

  console.log(`Seeded ${SEED_CONCERTS.length} ON_SALE concerts from Jan 2027.`);
}
