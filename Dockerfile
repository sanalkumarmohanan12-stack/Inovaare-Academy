# The app as a container, for Azure or any other host. See docs/hosting.md.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN BUILD_STANDALONE=1 npm run build

# Creates or updates the tables. Run it once before each new version of the app.
FROM build AS migrate
CMD ["npx", "prisma", "migrate", "deploy"]

FROM node:22-slim AS app
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 MEDIA_DIR=/data/media
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
