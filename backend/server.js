const express = require("express");
const { Pool } = require("pg");
const { createClient } = require("redis");
const client = require("prom-client");

const app = express();
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

const redis = createClient({
  url: process.env.REDIS_URL
});

redis.on("error", err => console.error("Redis:", err));

const register = new client.Registry();

client.collectDefaultMetrics({
  register
});

const httpRequestsTotal = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "status"]
});

register.registerMetric(httpRequestsTotal);

const httpRequestDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "status"],
  buckets: [0.05, 0.1, 0.3, 0.5, 1, 2, 5]
});

register.registerMetric(httpRequestDuration);

app.use((req, res, next) => {
  if (req.path === "/metrics") {
    return next();
  }

  const end = httpRequestDuration.startTimer();

  res.on("finish", () => {
    const labels = {
      method: req.method,
      status: String(res.statusCode)
    };

    httpRequestsTotal.inc(labels);
    end(labels);
  });

  next();
});

app.get("/metrics", async (req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});


app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    await redis.ping();
    res.json({ status: "healthy" });
  } catch {
    res.status(503).json({ status: "unhealthy" });
  }
});

app.get("/api/posts", async (req, res) => {
  try {
    const cached = await redis.get("posts");

    if (cached) {
      return res.json(JSON.parse(cached));
    }

    const result = await pool.query(
      "SELECT * FROM posts ORDER BY created_at DESC"
    );

    await redis.set("posts", JSON.stringify(result.rows), {
      EX: 60
    });

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

app.post("/api/posts", async (req, res) => {
  const { title, content } = req.body;

  if (
    typeof title !== "string" ||
    typeof content !== "string" ||
    !title.trim() ||
    !content.trim()
  ) {
    return res.status(400).json({
      error: "Title and content are required"
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO posts (title, content)
       VALUES ($1, $2) RETURNING *`,
      [title.trim(), content.trim()]
    );

    await redis.del("posts");

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Cannot create post" });
  }
});

app.delete("/api/posts/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM posts WHERE id = $1 RETURNING id",
      [req.params.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({ error: "Post not found" });
    }

    await redis.del("posts");
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Cannot delete post" });
  }
});

const port = process.env.PORT || 3000;

async function start() {
  await redis.connect();
  await pool.query("SELECT 1");

  app.listen(port, "0.0.0.0", () => {
    console.log(`CMS API running on port ${port}`);
  });
}


app.get("/api/posts/search", async (req, res) => {
  const query = typeof req.query.q === "string"
    ? req.query.q.trim()
    : "";

  if (!query) {
    return res.status(400).json({
      error: "Search query is required"
    });
  }

  try {
    const result = await pool.query(
      `SELECT * FROM posts
       WHERE title ILIKE $1 OR content ILIKE $1
       ORDER BY created_at DESC`,
      [`%${query}%`]
    );

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Cannot search posts"
    });
  }
});

start().catch(err => {
  console.error("Backend startup error:", err);
  process.exit(1);
});

