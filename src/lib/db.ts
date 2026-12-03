import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: Pick<PrismaClient, "$disconnect">;
};

function getClient() {
  const existing = globalForPrisma.prisma;
  // After `prisma generate`, hot reload loads a new PrismaClient class. A client made from the
  // old class doesn't know about schema changes, so it has to be replaced.
  if (existing instanceof PrismaClient) return existing;
  void existing?.$disconnect();
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
}

export const db = getClient();

// Reuse one client across hot reloads so development doesn't exhaust connections.
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
