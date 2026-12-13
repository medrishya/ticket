## Setup Instructions

- Run `npm install` for `ticket-ui` and `ticket-api` folder.

- Please run migration and seed data to project with following commands

`npx prisma db migrate --yes`
`npx tsx src/scripts/seed.ts`

- Inside `ticket-ui` please make an .env file with following attributes

````NEXT_PUBLIC_API_URL=http://localhost:3001/api
LIMIT_SIZE=1
NEXT_PUBLIC_LIMIT_SIZE=1```

Note: Replace NEXT_PUBLIC_API_URL with api url of ticket-api folder's server.

- Inside `ticket-api` please make an .env file with following attributes

```DATABASE_URL=postgresql://postgres:postgres@localhost:5433/ticket_db
PORT=3001
# Comma-separated list of allowed frontend origins
CORS_ALLOWED_ORIGINS=http://localhost-for-your-ui:3000
````

Note: Replace DATABASE_URL with proper access to your postgres database url and CORS_ALLOWED_ORIGINS with the ui repository's pointing URL.

## Plan for 99.99% availability

1. Host the React application behind a global CDN with cached static assets and redundant origins.
2. Deploy multiple stateless Node.js API instances across at least two Availability Zones (AZs), behind a load balancer with health checks and auto-scaling.
3. Use managed PostgreSQL with Multi-AZ replication, automatic failover, backups, and point-in-time recovery.
4. Keep one authoritative database writer. Use transactions, atomic inventory updates, unique constraints, and idempotency keys to prevent double-booking during failures.
5. Run multiple worker instances for reservation expiry and payment processing. Make jobs idempotent and safely retryable.
6. Maintain standby infrastructure in another geographic region, with database replication and a documented traffic failover procedure.
7. Track API uptime, error rates, p95/p99 latency, database health, replication lag, and booking failures. Configure alerts.
8. Define recovery objectives: Document RTO (recovery time objective) and RPO (recovery point objective), and regularly test backups and failover.

## Scale assumptions: ~1,000,000 DAU; peak ~50000 concurrent users.

1. Serve static assets through a global CDN to reduce API traffic and latency.
2. Run multiple stateless Node.js API instances behind a load balancer with auto-scaling.
3. Use PostgreSQL with connection pooling, proper indexing, and read replicas for non-critical read operations.
4. Use Redis to cache frequently accessed data, such as concert details and ticket availability (availability remains advisory).
5. Use atomic PostgreSQL transactions and conditional inventory updates to prevent overselling during traffic spikes.
6. Apply rate limiting, request queuing, and a virtual waiting room during high-demand ticket sales.
7. Offload reservation expiry, notifications, and other non-critical tasks to background workers.
8. Track concurrent users, request throughput, database load, queue depth, and p95/p99 latency.

## Performance: Booking request p95 < 500ms.

1. Keep database transactions small and avoid external API calls inside them.
2. Use indexed columns, atomic inventory updates, and optimized SQL queries.
3. Reuse PostgreSQL connections to reduce connection overhead.
4. Run multiple stateless API instances behind a load balancer.
5. Cache frequently accessed read-only data such as concert and ticket-tier details.
6. Move non-critical tasks, such as notifications, to background workers.
7. Measure p50, p95, and p99 API latency under realistic load using load tests.

## Overall project described

Proper database schema has been designed to achieve the overall booking functionality. APIs for booking and reservation has been designed along with for concert and ticket tiers. The inventory gets updated based on the changes to these api preventing double booking for race conditions. Also expired tickets are checked periodically and the inventory and reservation gets updated as per that. Payment has been just mocked for now and can show both success and failure.
UI has been designed to show concerts, reservations, ui to book tickets for the concert. Pretty basic UI has been implemented.
