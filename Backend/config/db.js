import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
// Prisma 7 generates the client as TypeScript into database/generated/prisma (see the schema's
// generator). Node 24 runs it directly by stripping the types.
import { PrismaClient } from '../../database/generated/prisma/client.ts';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set — local dev: mysql://pba:pba@localhost:3306/photosbyarelli (database/docker-compose.yml).');
}

// Single shared Prisma client instance. The schema lives in database/prisma/schema.prisma
// (see the db-migrations skill); MySQL is reached through the MariaDB driver adapter.
//
// allowPublicKeyRetrieval: MySQL 8.4 authenticates with caching_sha2_password. Without TLS, the first
// login after a MySQL restart needs the server's RSA public key, and the driver refuses to ask for it
// unless allowed: every query then fails with "pool failed to retrieve a connection". The trade-off
// (someone on the network path could hand out a false key) is accepted because in production the API
// reaches MySQL over an internal Docker network (deploy/docker-compose.yml). Revisit this if the
// database ever moves to another host.
const databaseUrl = new URL(process.env.DATABASE_URL);
databaseUrl.searchParams.set('allowPublicKeyRetrieval', 'true');

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl.toString()) });

export default prisma;
