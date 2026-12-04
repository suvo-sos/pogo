/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Static export: the React app builds to out/, served by the Netlify Server.
  output: "export",
};
export default nextConfig;
