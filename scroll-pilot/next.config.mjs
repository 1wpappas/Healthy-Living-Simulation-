// Static export so the prototype can be previewed as plain files (no server needed).
// Keep production builds from overwriting the running development server's cache.
const nextConfig = { distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next', output: 'export', images: { unoptimized: true }, reactStrictMode: false };
export default nextConfig;
