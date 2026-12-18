# Student System

School records app: **Expo React Native + TypeScript + NativeWind (Tailwind)** on the client, **Express + TypeScript + PostgreSQL** on the server.

Features: Students, Teachers, Classes, Attendance (CRUD), Operation changes waiting for admin approval, History, and Accounts.

## Folder structure

```
student-system/
├── frontend/                 Expo app (iOS, Android, web)
└── backend/                  Express API
```

## Setup (Mac)

1. Install Node.js (LTS) from https://nodejs.org. Check with `node -v`.
2. In pgAdmin 4, run `backend/sql/schema.sql` against the `student_system` database.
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

- **Admin** can change records immediately, approve/reject Operation work, open History, and manage accounts.
- **Operation** can submit Student / Teacher / Class / Attendance changes. Those wait for admin approval.

First start creates an admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env` (default `admin@school.edu` / `Admin123!`). Create account makes an Operation user.

## API

The React Native app calls JSON routes such as `/api/students`, `/api/approvals`, `/api/history`, and `/api/users`. Sign-in uses `/api/auth/login` and a session token (`Authorization: Bearer …`) so it works on native, not only in a browser.
