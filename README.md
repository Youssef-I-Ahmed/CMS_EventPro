# EventPro — Event Discovery & Ticket Booking (MERN)

> **About this repository**
> EventPro began as a **team project in the Digilians program**. When the team stopped, I took it over and **completed it on my own**. The finished version is live at **[eventpro-rho.vercel.app](https://eventpro-rho.vercel.app)**.
> That code stayed on a Digilians machine I no longer have access to. This repository is a **from-scratch rebuild (November 2026)** made **with AI assistance (Claude Code)**. It documents the finished product's features and architecture. It is **not** the original code, and it does not include the team's commits.

Users discover events, filter by category, date and price, save favourites, and book tickets. Admins publish events, approve venues, and track bookings and sales.

## Features

**For attendees**
- Home: hero search with a location filter, popular categories, upcoming events, and category tiles
- Events: filters for price (free or paid), date (today, this week, this month) and type, plus sorting, URL-synced filters, and "load more" paging
- Event page: ticket types with live availability, booking, favourites, share, and a "You're going" state
- My Tickets: booking codes and cancellation (the seat is released); Favourites; Categories; Explore venues by city

**For admins**
- Dashboard: totals, tickets sold, revenue, pending venues, an events table with capacity bars and publish/draft/delete actions, and recent activity
- Add New Event form: validated against the venue's capacity, with publish or draft
- Bookings list, and venue submission and approval

## Engineering highlights

- **One ticket per user per event, enforced by the database:** a partial unique index on confirmed bookings. A booking that slips past the first check is rolled back.
- **No overselling:** ticket counters use an atomic compare-and-swap (`updateOne` matching the current `sold` value, with retries). A test fires 4 concurrent buyers at the last seat and exactly one wins.
- **Fresh roles on every request:** JWT auth loads the user from MongoDB each time, so role changes apply immediately. Login and register are rate-limited, and production refuses to start without a strong `JWT_SECRET`.
- **Input validation:** Zod on every write. Malformed IDs return 404 instead of crashing, and duplicate keys return 409.
- **Runs with zero setup:** without `MONGODB_URI` the API starts an in-memory MongoDB and seeds demo data. Set `MONGODB_URI` (for example, MongoDB Atlas) to persist data.

## Tech stack

MongoDB · Mongoose · Express · React 18 · Node.js · Vite · Tailwind CSS · React Router · Zod · JWT · Vitest + Supertest

## Run it locally

```bash
npm install
npm run dev     # API :4001, web http://localhost:5200
npm test        # 8 API tests (in-memory MongoDB)
```

The first run downloads the MongoDB test binary (one time only).

**Demo accounts** (password `demo1234`). These are local test data only:

| Email | Role |
|---|---|
| `user@demo.test` | Attendee with a booking and favourites |
| `admin@demo.test` | Admin |
