import "dotenv/config";
import express from "express";
import { attachPayments } from "./payments/x402SellerHandler.js";
import { fullBriefingRouter } from "./routes/fullBriefing.js";
import { myCaptainPickRouter } from "./routes/myCaptainPick.js";
import { topCaptainPicksRouter } from "./routes/topCaptainPicks.js";
import { transferRecommendationRouter } from "./routes/transferRecommendation.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

app.use((req, res, next) => {
  const started = Date.now();
  res.on("finish", () => {
    if (req.path === "/health") return;
    console.log(
      `${req.method} ${req.path} ${res.statusCode} ${Date.now() - started}ms`,
    );
  });
  next();
});

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "FPL Deadline Brief",
    tagline:
      "Weekly Fantasy Premier League transfer, captain, and rotation guidance before the deadline.",
  });
});

let paymentsEnabled = false;
try {
  paymentsEnabled = attachPayments(app);
} catch (err) {
  console.error("[server] failed to attach payments:", err);
  process.exit(1);
}

app.use("/services/full-briefing", fullBriefingRouter);
app.use("/services/my-captain-pick", myCaptainPickRouter);
app.use("/services/top-captain-picks", topCaptainPicksRouter);
app.use("/services/transfer-recommendation", transferRecommendationRouter);

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("[server] unhandled:", err);
    res.status(500).json({ error: "Internal server error" });
  },
);

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
  console.log(
    `FPL Deadline Brief listening on :${port} (payments ${paymentsEnabled ? "ON" : "OFF"})`,
  );
});

function shutdown(signal: string) {
  console.log(`[server] ${signal} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

export default app;
