import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.js";
import { connect } from "./db.js";
import { seed } from "./seed.js";

const { inMemory } = await connect();
// Demo users have a published password, so they are only seeded into throwaway
// in-memory databases unless SEED_DEMO=true is set explicitly.
if (inMemory || process.env.SEED_DEMO === "true") await seed();
console.log(inMemory ? "Using an in-memory MongoDB (set MONGODB_URI to persist data)." : "Connected to MongoDB.");

const app = createApp();
const dist = join(dirname(fileURLToPath(import.meta.url)), "../../client/dist");
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(join(dist, "index.html")));
}

// API_PORT (not PORT) so tools that inject PORT for the web dev server don't collide.
const port = Number(process.env.API_PORT ?? 4001);
app.listen(port, () => console.log(`EventPro API on http://localhost:${port}`));
