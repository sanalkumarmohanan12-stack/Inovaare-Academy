import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { genericOAuth, username } from "better-auth/plugins";
import { PRODUCT_NAME } from "./brand";
import { COMPANY_PROVIDER_ID, companySso, usesCompanySso } from "./company-sso";
import { db } from "./db";
import { EMPLOYEE_DOMAINS, isEmployeeEmail } from "./employee-email";

export const auth = betterAuth({
  appName: PRODUCT_NAME,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
  user: {
    additionalFields: {
      // input: false stops anyone from choosing their own role at sign-up.
      role: { type: "string", defaultValue: "LEARNER", input: false },
      // Set by the app (prospect form, customer invite), never by the person signing up.
      audience: { type: "string", defaultValue: "EMPLOYEE", input: false },
      companyId: { type: "string", required: false, input: false },
    },
  },
  hooks: {
    // Passwords are refused for company addresses, so access ends when IT disables the account.
    before: createAuthMiddleware(async (ctx) => {
      const { email, username } = ctx.body ?? {};
      if (ctx.path === "/sign-in/email" || ctx.path === "/sign-up/email") {
        if (typeof email === "string" && usesCompanySso(email)) {
          throw new APIError("FORBIDDEN", {
            message:
              "Your company has its own sign-in. Choose “Sign in with your company” instead.",
          });
        }
      }
      // The sign-up form makes employee accounts: only for Inovaare's own addresses. Customers and prospects get theirs
      // from an invitation or the tour, which don't come through here.
      if (ctx.path === "/sign-up/email" && typeof email === "string" && !isEmployeeEmail(email)) {
        throw new APIError("FORBIDDEN", {
          message: `Sign up with your Inovaare work email (@${EMPLOYEE_DOMAINS[0]}). Customers join with the invitation link from Inovaare.`,
        });
      }
      if (ctx.path === "/sign-in/username" && typeof username === "string") {
        const user = await db.user.findUnique({
          where: { username: username.toLowerCase() },
          select: { email: true },
        });
        // Same answer as a wrong password, so this doesn't reveal which user IDs exist.
        if (user && usesCompanySso(user.email)) throw new APIError("UNAUTHORIZED");
      }
    }),
  },
  databaseHooks: {
    session: {
      create: {
        // Every way of signing in makes a session, so this stops a customer whose access an admin removed.
        before: async (session) => {
          const user = await db.user.findUnique({
            where: { id: session.userId },
            select: { accessRemovedAt: true },
          });
          if (user?.accessRemovedAt) {
            throw new APIError("FORBIDDEN", {
              message: "Your access has been removed. Contact Inovaare if you need it again.",
            });
          }
        },
      },
    },
  },
  // Would let anyone check which user IDs exist.
  disabledPaths: ["/is-username-available"],
  plugins: [
    username({ minUsernameLength: 4, maxUsernameLength: 30, displayUsername: false }),
    genericOAuth({
      config: companySso
        ? [
            {
              providerId: COMPANY_PROVIDER_ID,
              discoveryUrl: companySso.discoveryUrl,
              clientId: companySso.clientId,
              clientSecret: companySso.clientSecret,
              scopes: ["openid", "email", "profile"],
              requireIdTokenVerification: true,
              // Signing out here shouldn't sign people out of their other work apps.
              disableProviderLogout: true,
            },
          ]
        : [],
    }),
    nextCookies(),
  ],
});
