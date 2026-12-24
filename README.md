# Depo Tela Gas Station

Gas station records app: **Expo React Native + TypeScript + NativeWind (Tailwind)** on the client, **Express + TypeScript + PostgreSQL** on the server.

Features: Vehicle Customer, Wholesale, Wholesale order, Fuel types, Prices, Vehicle (CRUD), History, and Accounts. Wholesale order shows today only. History looks up past Vehicle sales and Wholesale orders by name or date.

## Folder structure

```
Depo-Tela/
├── package.json              npm start runs backend + frontend together
├── backend/                  Express API, full map in backend/README.md
│   └── src/
│       ├── server.ts         Start: create admin, listen on port 3005
│       ├── app.ts            Build the Express app (middleware, routes, web proxy)
│       ├── routes/           URL → controller map (start reading at routes/index.ts)
│       ├── controllers/      Read the request, call a service, send the response
│       ├── services/         Business logic and SQL (prices, reports, history, auth)
│       ├── middleware/       Session and sign-in / admin checks
│       ├── dto/              Each table: fields, SQL, validation
│       ├── views/            HTML for the admin /history page
│       ├── db/pool.ts        Postgres connection
│       └── config/, utils/, types/
└── frontend/                 Expo app (iOS, Android, web), full map in frontend/README.md
    ├── index.ts              Entry point
    └── src/
        ├── app/              Shell, nav, HTTP client
        ├── features/         One folder per page (dashboard, customer, prices…)
        └── shared/           Table, form, buttons, types, CSS
```

How a save works: a form in `shared/FormModal` sends JSON through `app/client.ts` to an `/api/...` route. The backend checks the session, validates with `dto/validate.ts`, calculates totals, and saves to Postgres.

## Setup (Mac)

1. Install Node.js (LTS) from https://nodejs.org. Check with `node -v`.
2. Create an empty Postgres database.
3. Copy env files:
   ```
   cp backend/.env.example backend/.env
   ```
   Set `DATABASE_URL` in `backend/.env` to that database, with your Postgres password.
4. Create the station tables in pgAdmin for that database (the API creates `users` and `session` on first start).
5. Install API and app together from the project root:
   ```
   npm run setup
   ```

## Run

One command starts the **API and the Expo app together**:

```
npm start
```

Then open **http://localhost:3005** — the backend serves `/api` and proxies the React Native web UI.

Expo also stays on http://localhost:8081. For a phone, run `npm run app` and set `frontend/.env` to this computer’s LAN address:

```
EXPO_PUBLIC_API_URL=http://192.168.1.12:3005
```

On a **phone**, set `frontend/.env` to this computer’s LAN address, then restart Expo:

```
EXPO_PUBLIC_API_URL=http://192.168.1.12:3005
```

Do not start the API twice. If you see `EADDRINUSE`, it is already running.

## Accounts

- **Admin** can change records, open History, and manage accounts.
- **Operation** can manage Vehicle Customer, Wholesale, Wholesale order, Fuel types, Prices, Vehicle, and History.

First start creates an admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env` (default `admin@school.edu` / `Admin123!`). Create account makes an Operation user.

## API

The React Native app calls JSON routes such as `/api/dashboard`, `/api/vehicle-customers`, `/api/wholesale-customers`, `/api/wholesale-orders`, `/api/wholesale-today`, `/api/fuel-types`, `/api/vehicle-prices`, `/api/wholesale-prices`, `/api/customer-trucks`, `/api/history`, and `/api/users`. Sign-in uses `/api/auth/login` and a session token (`Authorization: Bearer …`) so it works on native, not only in a browser.
