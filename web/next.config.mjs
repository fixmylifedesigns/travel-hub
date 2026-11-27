/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: the same files are served by Netlify and bundled into the
  // Android app (app/src/main/assets/www) so the app works offline.
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
