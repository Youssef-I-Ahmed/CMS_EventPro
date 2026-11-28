import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { connect, disconnect } from "../src/db.js";
import { DEMO_PASSWORD, seed } from "../src/seed.js";
import { Event } from "../src/models/index.js";

let app;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const login = async (email) => (await request(app).post("/api/auth/login").send({ email, password: DEMO_PASSWORD }).expect(200)).body.token;

beforeAll(async () => {
  await connect(); // in-memory MongoDB
  await seed();
  app = createApp();
});
afterAll(() => disconnect());

describe("events catalogue", () => {
  it("lists published upcoming events and hides drafts", async () => {
    const res = await request(app).get("/api/events?limit=24").expect(200);
    expect(res.body.total).toBe(12);
    expect(res.body.events.some((e) => e.status === "draft")).toBe(false);
  });

  it("filters by category, price and search", async () => {
    const music = await request(app).get("/api/events?category=music&limit=24").expect(200);
    expect(music.body.events.every((e) => e.category.slug === "music")).toBe(true);
    const free = await request(app).get("/api/events?price=free&limit=24").expect(200);
    expect(free.body.events.every((e) => e.minPrice === 0)).toBe(true);
    const search = await request(app).get("/api/events?q=jazz").expect(200);
    expect(search.body.events.length).toBe(2);
  });

  it("returns 404 for drafts by slug", async () => {
    await request(app).get("/api/events/winter-gala-draft").expect(404);
  });
});

describe("booking rules", () => {
  it("books one ticket per user per event and frees the seat on cancel", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "New Fan", email: "fan@demo.test", password: "password123" }).expect(201);
    const token = res.body.token;
    const { body } = await request(app).get("/api/events/cybersecurity-world-summit");
    const ticket = body.event.tickets[0];

    const first = await request(app).post("/api/events/cybersecurity-world-summit/book").set(auth(token)).send({ ticketId: ticket._id }).expect(201);
    expect(first.body.booking.code).toMatch(/^EP-/);
    const second = await request(app).post("/api/events/cybersecurity-world-summit/book").set(auth(token)).send({ ticketId: ticket._id });
    expect(second.status).toBe(409);

    const after = await Event.findOne({ slug: "cybersecurity-world-summit" });
    expect(after.tickets[0].sold).toBe(ticket.sold + 1);

    // Double-cancel in parallel must release the seat exactly once.
    const cancels = await Promise.all([1, 2].map(() => request(app).post(`/api/bookings/${first.body.booking._id}/cancel`).set(auth(token))));
    expect(cancels.map((c) => c.status).sort()).toEqual([200, 404]);
    const restored = await Event.findOne({ slug: "cybersecurity-world-summit" });
    expect(restored.tickets[0].sold).toBe(ticket.sold);
  });

  it("refuses sold-out tickets", async () => {
    const token = await login("user@demo.test");
    const { body } = await request(app).get("/api/events/indie-rock-live");
    const ticket = body.event.tickets[0]; // 279 of 280 sold
    await Event.updateOne({ slug: "indie-rock-live", "tickets._id": ticket._id }, { $set: { "tickets.$.sold": ticket.quantity } });
    const res = await request(app).post("/api/events/indie-rock-live/book").set(auth(token)).send({ ticketId: ticket._id });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/sold out/);
  });

  it("never oversells the last seat under concurrent requests", async () => {
    const event = await Event.findOne({ slug: "street-art-weekend" });
    const t = event.tickets[0];
    await Event.updateOne({ _id: event._id, "tickets._id": t._id }, { $set: { "tickets.$.sold": t.quantity - 1 } });
    const tokens = await Promise.all(
      [1, 2, 3, 4].map(async (i) => (await request(app).post("/api/auth/register").send({ name: `Racer ${i}`, email: `racer${i}@demo.test`, password: "password123" })).body.token),
    );
    const results = await Promise.all(tokens.map((tk) => request(app).post("/api/events/street-art-weekend/book").set(auth(tk)).send({ ticketId: String(t._id) })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    const final = await Event.findById(event._id);
    expect(final.tickets[0].sold).toBe(t.quantity);
  });
});

describe("admin", () => {
  it("blocks non-admins and validates venue capacity", async () => {
    const user = await login("user@demo.test");
    await request(app).get("/api/admin/overview").set(auth(user)).expect(403);

    const admin = await login("admin@demo.test");
    const { body: cats } = await request(app).get("/api/categories");
    const { body: venues } = await request(app).get("/api/venues");
    const lounge = venues.venues.find((v) => v.name === "The Velvet Lounge");
    const res = await request(app)
      .post("/api/admin/events")
      .set(auth(admin))
      .send({
        title: "Too Big Show",
        description: "This show has more tickets than the venue holds.",
        category: cats.categories[0]._id,
        venue: lounge._id,
        startsAt: new Date(Date.now() + 86_400_000 * 10).toISOString(),
        tickets: [{ name: "Standard", price: 10, quantity: lounge.capacity + 1 }],
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/capacity/);
  });

  it("rejects malformed ids with 404 instead of crashing", async () => {
    const admin = await login("admin@demo.test");
    await request(app).patch("/api/admin/events/not-an-id").set(auth(admin)).send({ status: "cancelled" }).expect(404);
    expect(mongoose.connection.readyState).toBe(1);
  });
});
