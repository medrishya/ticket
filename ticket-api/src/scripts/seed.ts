import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';
import { runSeed } from '../prisma/seed';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const prisma = app.get(PrismaService);
    await runSeed(prisma);

    // Close underlying pool/client if exposed on your Prisma/DB wrapper
    const maybePool = (prisma as { pool?: { end?: () => Promise<void> } }).pool;
    if (maybePool?.end) {
      await maybePool.end();
    }

    const maybeDisconnect = prisma as {
      $disconnect?: () => Promise<void>;
      onModuleDestroy?: () => Promise<void>;
    };
    if (maybeDisconnect.$disconnect) {
      await maybeDisconnect.$disconnect();
    } else if (maybeDisconnect.onModuleDestroy) {
      await maybeDisconnect.onModuleDestroy();
    }

    await app.close();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    await app.close().catch(() => {});
    process.exit(1);
  }
}

main();
