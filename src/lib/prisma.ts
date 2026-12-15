import { PrismaClient } from "@prisma/client";

// Em produção usa o client PostgreSQL (@prisma/client).
// Nos testes (NODE_ENV=test) usa o client SQLite gerado a partir de
// prisma/schema.test.prisma — mesmos modelos, sem precisar de um Postgres.
function createPrismaClient(): PrismaClient {
  if (process.env.NODE_ENV === "test") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrismaClient: TestPrismaClient } = require("../../node_modules/.prisma/client-test");
    return new TestPrismaClient() as PrismaClient;
  }
  return new PrismaClient();
}

export const prisma = createPrismaClient();
