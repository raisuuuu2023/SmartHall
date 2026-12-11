
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB } from "./config/db.js";
import { protect, adminOnly } from "./middleware/auth.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admin/index.js";
import studentRoutes from "./routes/student.js";
import authorityRoutes from "./routes/authority.js";
import maintenanceRoutes from "./routes/maintenance.js";
import profileRoutes from "./routes/profile.js";
import notificationRoutes from "./routes/notifications.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

// Trust the Render proxy so rate limiting can identify client IPs correctly.
app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

app.use(
  cors({
    origin: (process.env.CLIENT_URL || "http://localhost:5173").split(","),
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));

app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/authority", protect, authorityRoutes);
app.use("/api/maintenance", protect, maintenanceRoutes);
app.use("/api/student", protect, studentRoutes);
app.use("/api/profile", protect, profileRoutes);
app.use("/api/notifications", protect, notificationRoutes);
app.use("/api/admin", protect, adminOnly, adminRoutes);

app.use(notFound);
app.use(errorHandler);

const port = process.env.PORT || 5000;

connectDB()
  .then(() =>
    app.listen(port, () =>
      console.log(`API running on http://localhost:${port}`)
    )
  )
  .catch((err) => {
    console.error("Failed to start:", err.message);
    process.exit(1);
  });
