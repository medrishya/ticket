#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2bd5a1f3d5b0c67fe90feb1a89b6e3df3e9a358de018fb1f3458298e264cc4a9/contract';
import endContract from '../../snapshots/2bd5a1f3d5b0c67fe90feb1a89b6e3df3e9a358de018fb1f3458298e264cc4a9/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'bookings',
        columns: [
          col('booking_reference', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reservation_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('CONFIRMED'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('total_amount_cents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'bookings_status_check_3d451d5f',
            sql`"status" IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'REFUNDED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'concerts',
        columns: [
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('starts_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('DRAFT'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('venue', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'concerts_status_check_b6910847',
            sql`"status" IN ('DRAFT', 'PUBLISHED', 'ON_SALE', 'SOLD_OUT', 'CANCELLED', 'COMPLETED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'idempotency_keys',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('request_hash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('response_body', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('response_status', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'inventory',
        columns: [
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reserved_quantity', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('sold_quantity', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('ticket_tier_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('total_quantity', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'payments',
        columns: [
          col('amount_cents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reservation_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('transaction_reference', 'text', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'payments_status_check_218a9bc3',
            sql`"status" IN ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'reservation_items',
        columns: [
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('quantity', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('reservation_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ticket_tier_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('unit_price_cents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'reservations',
        columns: [
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expires_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('PENDING'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('user_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'reservations_status_check_ca6b5ff0',
            sql`"status" IN ('PENDING', 'CONFIRMED', 'EXPIRED', 'CANCELLED', 'PAYMENT_FAILED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ticket_tiers',
        columns: [
          col('concert_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('price_cents', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('total_quantity', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ticket_tiers_name_check_05c7be56',
            sql`"name" IN ('VIP', 'FRONT_ROW', 'GA')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'bookings',
        constraint: 'bookings_booking_reference_key',
        columns: ['booking_reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'bookings',
        constraint: 'bookings_reservation_id_key',
        columns: ['reservation_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'idempotency_keys',
        constraint: 'idempotency_keys_key_key',
        columns: ['key'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'inventory',
        constraint: 'inventory_ticket_tier_id_key',
        columns: ['ticket_tier_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'payments',
        constraint: 'payments_transaction_reference_key',
        columns: ['transaction_reference'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'reservation_items',
        constraint: 'reservation_items_reservation_id_ticket_tier_id_key',
        columns: ['reservation_id', 'ticket_tier_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ticket_tiers',
        constraint: 'ticket_tiers_concert_id_name_key',
        columns: ['concert_id', 'name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'bookings',
        index: 'bookings_created_at_idx_225d8c0f',
        columns: ['created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'concerts',
        index: 'concerts_status_starts_at_idx_8e83cd59',
        columns: ['status', 'starts_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'idempotency_keys',
        index: 'idempotency_keys_created_at_idx_225d8c0f',
        columns: ['created_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payments',
        index: 'payments_reservation_id_idx_919eec76',
        columns: ['reservation_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payments',
        index: 'payments_reservation_id_status_idx_4ef0f80e',
        columns: ['reservation_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'reservation_items',
        index: 'reservation_items_reservation_id_idx_919eec76',
        columns: ['reservation_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'reservation_items',
        index: 'reservation_items_ticket_tier_id_idx_a4511a58',
        columns: ['ticket_tier_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'reservations',
        index: 'reservations_status_expires_at_idx_1a485174',
        columns: ['status', 'expires_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'reservations',
        index: 'reservations_user_id_status_idx_ad5e5afd',
        columns: ['user_id', 'status'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ticket_tiers',
        index: 'ticket_tiers_concert_id_idx_22ae3bc6',
        columns: ['concert_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'bookings',
        foreignKey: {
          name: 'bookings_reservation_id_fkey',
          columns: ['reservation_id'],
          references: { schema: 'public', table: 'reservations', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'inventory',
        foreignKey: {
          name: 'inventory_ticket_tier_id_fkey',
          columns: ['ticket_tier_id'],
          references: { schema: 'public', table: 'ticket_tiers', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payments',
        foreignKey: {
          name: 'payments_reservation_id_fkey',
          columns: ['reservation_id'],
          references: { schema: 'public', table: 'reservations', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'reservation_items',
        foreignKey: {
          name: 'reservation_items_reservation_id_fkey',
          columns: ['reservation_id'],
          references: { schema: 'public', table: 'reservations', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'reservation_items',
        foreignKey: {
          name: 'reservation_items_ticket_tier_id_fkey',
          columns: ['ticket_tier_id'],
          references: { schema: 'public', table: 'ticket_tiers', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ticket_tiers',
        foreignKey: {
          name: 'ticket_tiers_concert_id_fkey',
          columns: ['concert_id'],
          references: { schema: 'public', table: 'concerts', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
