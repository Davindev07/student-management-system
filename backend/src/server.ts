import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { loadEnv } from "./config/env.js";
import { mongooseStudentRepository } from "./modules/students/student.repository.js";
import { logger } from "./utilities/logger.js";

async function startServer(): Promise<void> {
  const env = loadEnv();

  await connectDatabase(env.MONGODB_URI);

  const app = createApp({
    studentRepository: mongooseStudentRepository,
    allowedOrigin: env.FRONTEND_URL ?? "http://localhost:5173",
    isProduction: env.NODE_ENV === "production",
    enableLegacyRoutes: env.NODE_ENV !== "production"
  });

  app.listen(env.PORT, () => {
    logger.info("Modular TypeScript API listening", {
      port: env.PORT,
      env: env.NODE_ENV,
      apiVersion: "v1"
    });
  });
}

startServer().catch((err) => {
  logger.error("Failed to start server", { err });
  process.exit(1);
});
