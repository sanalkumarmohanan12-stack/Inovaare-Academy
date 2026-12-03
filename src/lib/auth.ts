import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";

export const auth = betterAuth({
  appName: "Inovaare Academy",
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
  user: {
    additionalFields: {
      // input: false stops anyone from choosing their own role at sign-up.
      role: { type: "string", defaultValue: "LEARNER", input: false },
    },
  },
  plugins: [nextCookies()],
});
