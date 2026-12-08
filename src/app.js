import express from "express";
import { rooms, createReservation } from "./domain/booking.js";

const requestDurations = [];
let requestCount = 0;
let failedRequestCount = 0;

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.max(0, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[index].toFixed(2));
}

export function createApp() {
  const app = express();
  app.use(express.json());

  // Instrumentación: registra duración y resultado de cada endpoint,
  // excepto /api/metrics para evitar que la consulta se mida a sí misma.
  app.use((req, res, next) => {
    if (req.path === "/api/metrics") return next();

    const startedAt = Date.now();
    const requestId = `${startedAt}-${Math.random().toString(16).slice(2, 8)}`;

    res.on("finish", () => {
      const durationMs = Date.now() - startedAt;
      requestCount += 1;
      if (res.statusCode >= 400) failedRequestCount += 1;

      requestDurations.push(durationMs);
      if (requestDurations.length > 1000) requestDurations.shift();

      console.log(JSON.stringify({
        timestamp: new Date().toISOString(),
        requestId,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs
      }));
    });

    next();
  });

  app.get("/api/metrics", (_req, res) => {
    const totalDuration = requestDurations.reduce((sum, value) => sum + value, 0);
    res.status(200).json({
      requestCount,
      failedRequestCount,
      averageDurationMs: requestDurations.length
        ? Number((totalDuration / requestDurations.length).toFixed(2))
        : 0,
      p95DurationMs: percentile(requestDurations, 95),
      samplesInWindow: requestDurations.length
    });
  });

  app.get("/api/health", (_req, res) =>
    res.status(200).json({ status: "ok" })
  );

  app.get("/api/rooms", (_req, res) =>
    res.status(200).json({ data: rooms })
  );

  app.post("/api/reservations", (req, res) => {
    const result = createReservation(req.body);
    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.status(201).json({ data: result.reservation });
  });

  app.use(express.static("dist"));
  return app;
}
