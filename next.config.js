/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    // Pose estimation files never change at a given path (versioned folder / model file name),
    // so phones keep them instead of downloading ~45 MB again.
    const forever = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }]
    return [
      { source: '/mediapipe/:path*', headers: forever },
      { source: '/models/:path*', headers: forever },
    ]
  },
}
module.exports = nextConfig
