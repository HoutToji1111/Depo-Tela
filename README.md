# Depo Tela Gas Station

Gas station records app: **Expo React Native + TypeScript + NativeWind (Tailwind)** on the client, **Express + TypeScript + PostgreSQL** on the server.

Features: Vehicle Customer, Wholesale, Wholesale order, Fuel types, Prices, Vehicle (CRUD), History, and Accounts. Wholesale order shows today only. History looks up past Vehicle sales and Wholesale orders by name or date.

## Folder structure

```
Depo-Tela/
├── frontend/                 Expo app (iOS, Android, web)
└── backend/                  Express API
```

## Setup (Mac)

1. Install Node.js (LTS) from https://nodejs.org. Check with `node -v`.
2. Create an empty Postgres database and point `DATABASE_URL` at it. Tables are created on first start.
3. Copy env files:
   ```
   cp backend/.env.example backend/.env
   ```
   Put your Postgres password in `backend/.env`.
4. Install API and app together from the project root:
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

The React Native app calls JSON routes such as `/api/vehicle-customers`, `/api/wholesale-customers`, `/api/wholesale-orders`, `/api/wholesale-today`, `/api/fuel-types`, `/api/vehicle-prices`, `/api/wholesale-prices`, `/api/customer-trucks`, `/api/history`, and `/api/users`. Sign-in uses `/api/auth/login` and a session token (`Authorization: Bearer …`) so it works on native, not only in a browser.
