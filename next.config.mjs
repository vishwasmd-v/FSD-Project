/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: [
      'pg',
      '@neondatabase/serverless',
      'mysql2',
      'bcryptjs',
      'jsonwebtoken',
      'nodemailer',
      'pdf-parse',
      'tesseract.js',
      '@google/genai',
      'multer',
    ],
    outputFileTracingIncludes: {
      '/api/**': ['./eng.traineddata'],
    },
  },
};

export default nextConfig;
