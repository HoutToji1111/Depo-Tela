# Backend guide

Express + TypeScript + PostgreSQL. The code is split into layers. Each layer has one job, and a request passes through them in order:

```
request → middleware → route → controller → service → database
                                  ↓
response ←──────────────────── controller
```

| Layer | Job | Never does |
|---|---|---|
| **route** | Says which controller handles which URL | Logic, SQL |
| **controller** | Reads `req`, calls a service, sends `res` (status code, JSON) | SQL or business rules |
| **service** | Business rules and SQL (prices, totals, reports) | Touch `req` / `res` |
| **middleware** | Runs before routes (session, "are you signed in?", "are you admin?") | |

## Folder map

```
backend/
├── .env                          DATABASE_URL, SESSION_SECRET, PORT, ADMIN_EMAIL...
└── src/
    ├── server.ts                 Start: ensureReady() then listen
    ├── app.ts                    Express app: json, cors, session, routes, proxy to Expo
    ├── config/env.ts             Loads .env (imported first)
    ├── db/pool.ts                Postgres connection pool
    │
    ├── routes/                   ── URL map ──
    │   ├── index.ts              Every URL in one place: start reading here
    │   ├── auth.routes.ts        /api/auth/*, /auth/google/*
    │   ├── users.routes.ts       /api/users/* (admin only)
    │   ├── vehicleCustomers.routes.ts
    │   ├── wholesaleCustomers.routes.ts
    │   ├── fuelTypes.routes.ts
    │   ├── vehiclePrices.routes.ts
    │   ├── wholesalePrices.routes.ts
    │   ├── customerTrucks.routes.ts  Vehicle sales
    │   └── wholesaleOrders.routes.ts
    │
    ├── controllers/              ── one file per page; URL list is in routes/ ──
    │   ├── dashboard.controller.ts
    │   ├── fuelTypes.controller.ts
    │   ├── vehicleCustomers.controller.ts
    │   ├── wholesaleCustomers.controller.ts
    │   ├── vehiclePrices.controller.ts
    │   ├── wholesalePrices.controller.ts
    │   ├── customerTrucks.controller.ts   Vehicle sales
    │   ├── wholesaleOrders.controller.ts  orders + /api/wholesale-today
    │   ├── history.controller.ts
    │   ├── options.controller.ts
    │   ├── users.controller.ts
    │   ├── auth.controller.ts
    │   └── google.controller.ts
    │
    ├── services/                 ── business logic + SQL ──
    │   ├── report.service.ts     dashboard(), wholesaleToday()
    │   ├── pricing.service.ts    Fills price and totals before saving a sale or order
    │   ├── history.service.ts    log() every change, salesHistory(), auditLog()
    │   ├── options.service.ts    formOptions()
    │   └── auth.service.ts       Users table setup, sessions, Google user lookup
    │
    ├── middleware/
    │   ├── session.ts            Bearer token → cookie, Postgres session store
    │   └── auth.ts               requireAuth, requirePage, requireAdminPage, adminOnly, noStore
    │
    ├── dto/
    │   ├── index.ts              Each table: name, fields, SELECT, ORDER BY
    │   └── validate.ts           parseInput() checks the body, toResponse() shapes rows
    ├── views/auditLog.view.ts    HTML for the admin /history page
    ├── utils/errors.ts           handleDbError(), serverError()
    └── types/                    Shared types (Role, SessionUser, EntityDto...)
```

## Follow one request: the Dashboard

1. The app calls `GET /api/dashboard` with `Authorization: Bearer <session>`.
2. `middleware/session.ts` turns the token into a session; `requireAuth` in `routes/index.ts` checks you are signed in.
3. `routes/index.ts`: `routes.get('/api/dashboard', getDashboard)`.
4. `controllers/dashboard.controller.ts`: calls `dashboard()` and sends it as JSON (or 500 on error).
5. `services/report.service.ts`: runs the SQL (today's totals, counts, last 7 days, prices, recent sales) and returns one object.

## Add a new endpoint (recipe)

Example: `GET /api/fuel-summary`.

1. **Service**: `services/report.service.ts` → `export async function fuelSummary() { ...SQL...; return rows; }`
2. **Controller**: `controllers/report.controller.ts`
   ```ts
   export async function getFuelSummary(_req: Request, res: Response) {
     try {
       res.json(await fuelSummary());
     } catch (err) {
       serverError(err, res);
     }
   }
   ```
3. **Route**: `routes/index.ts` → `routes.get('/api/fuel-summary', getFuelSummary);` (below `requireAuth` if users must be signed in).
4. Restart the backend (`npm start` again): it does not reload on save.

New table with CRUD? Copy `fuelTypes.controller.ts` + `fuelTypes.routes.ts`, change the SQL/table name, add a DTO in `dto/index.ts`, then `routes.use('/api/things', thingsRoutes)` in `routes/index.ts`.

## Check your work

```bash
cd backend
npx tsc --noEmit
```
