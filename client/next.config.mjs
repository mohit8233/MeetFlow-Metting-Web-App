
/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [
    "10.166.133.19",
    "localhost",
    "127.0.0.1",
    "pushing-permits-spray-communications.trycloudflare.com",
  ],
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
