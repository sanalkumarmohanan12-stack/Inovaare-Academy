import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The container (Dockerfile) needs a server that runs on its own. Vercel makes its own kind.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  // HeyGen's avatar pictures in the editor's avatar picker. They are full-size photos, so they are made small first.
  images: { remotePatterns: [{ protocol: "https", hostname: "**.heygen.ai" }] },
  // The login page is the landing page. It sends people who are already signed in to /welcome.
  async redirects() {
    return [{ source: "/", destination: "/sign-in", permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
