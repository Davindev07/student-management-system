const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const studentRoutes = require("./routes/students");

const app = express();
const PORT = process.env.PORT || 5000;

// Local dev keeps working with the original default; production must set MONGODB_URI.
const MONGO_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/studentDB";

if (!process.env.MONGODB_URI) {
  console.warn(
    "MONGODB_URI not set - falling back to local MongoDB (mongodb://127.0.0.1:27017/studentDB). " +
      "Set MONGODB_URI in your environment for MongoDB Atlas / production use."
  );
}

// FRONTEND_URL restricts CORS to the deployed frontend in production.
// If it's not set (e.g. local development), allow all origins like before.
const FRONTEND_URL = process.env.FRONTEND_URL;
app.use(cors(FRONTEND_URL ? { origin: FRONTEND_URL } : {}));

app.use(express.json());

// Ensure the MongoDB connection is established before any request is handled.
// Locally this resolves once at startup (see app.listen below) before traffic
// arrives. On serverless platforms (e.g. Vercel) each cold start re-uses this
// same cached connection instead of reconnecting per-request.
let isConnected = false;
async function connectDB() {
  if (isConnected) return;
  await mongoose.connect(MONGO_URI);
  isConnected = true;
  console.log("MongoDB connected successfully");
}

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("MongoDB connection error:", err);
    res.status(500).json({ message: "Database connection failed" });
  }
});

app.use("/api/students", studentRoutes);

app.get("/", (req, res) => {
  res.send("Student Management API is running...");
});

// When run directly (`node server.js` / `npm start`, local or traditional
// hosting) start a normal listening server, exactly like before.
// When imported instead (e.g. by Vercel, per backend/vercel.json), just
// export the app - Vercel's @vercel/node runtime handles it as a
// serverless function without needing app.listen().
if (require.main === module) {
  if (!process.env.MONGODB_URI) {
    console.warn("Starting with local MongoDB default. Set MONGODB_URI for production.");
  }
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

module.exports = app;
