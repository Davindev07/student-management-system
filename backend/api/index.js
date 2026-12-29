// Vercel Serverless Function entrypoint (compiled `dist/serverless.js` is produced by `npm run vercel-build` / `npm run build`).
// Disables all legacy unauthenticated `/api/students` routes unconditionally via `enableLegacyRoutes: false`.
const serverless = require("../dist/serverless.js");
module.exports = serverless.default || serverless;
