# Student System

Simple CRUD project: Node.js + Express + PostgreSQL, with the frontend and backend in separate folders.

Features: Students, Teachers, Classes, Attendance (all with Create / Read / Update / Delete), drop-down lists, DTO validation, Operation changes that wait for admin approval, and an admin-only History page.

## Folder structure

```
student-system/
├── frontend/                 browser UI
│   ├── index.html
│   ├── style.css
│   └── app.js
└── backend/                  Express API + pages
    ├── package.json
    ├── .env.example          -> copy to .env
    ├── sql/schema.sql        -> run in pgAdmin 4
    └── src/
        ├── server.js         starts the app, serves ../frontend
        ├── auth.js           sign in, Google, Admin / Operation roles
        ├── db.js             PostgreSQL connection
        ├── crud.js           generic CRUD routes
        ├── approvals.js      Operation changes wait here for admin approval
        ├── history.js        records approved changes and renders History
        └── dto/              validation
```

## Setup (Mac)

1. Install Node.js (LTS) from https://nodejs.org if you don't have it. Check with `node -v`.
2. In pgAdmin 4, right-click the `student_system` database, choose **Query Tool**, paste everything from `backend/sql/schema.sql`, and press **Run** (F5).
3. In Terminal:
   ```
   cd student-system
   cp backend/.env.example backend/.env
   ```
   Open `backend/.env` and replace `YOUR_PASSWORD` with your postgres password.
4. Install and start:
   ```
   cd backend
   npm install
   npm start
   ```
   Or from the project root: `npm start` (after `npm install` inside `backend`).
5. Open http://localhost:3005 and sign in.

The backend serves the files in `frontend/` and the `/api` routes from the same process.

## Accounts

Two roles:

- **Admin** can add, edit, and delete records immediately, approve or reject Operation changes, view History, manage accounts, and set account passwords.
- **Operation** can add, edit, and delete Students, Teachers, Classes, and Attendance. Those changes stay pending until an admin approves them. Operation cannot open History.

On first start, if there are no accounts, the app creates an admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` (default `admin@school.edu` / `Admin123!`). **Create account** makes an Operation account. An admin can change the role later.

Google sign-in uses an OAuth **Web application** client. Set the authorized redirect URI to `http://localhost:3005/auth/google/callback`, put the client id and secret in `backend/.env`, and restart the server. While the consent screen is in testing, add the Google account as a test user.

## API

| Method | URL | Purpose |
|---|---|---|
| GET / POST | `/api/students` | list / create |
| GET / PUT / DELETE | `/api/students/:id` | read / update / delete |
| same pattern | `/api/teachers`, `/api/classes`, `/api/attendance` | |
| GET | `/api/options` | drop-down data |
| GET | `/history` | History page (admin only) |
| GET | `/approvals` | pending Operation changes (admin approves or rejects) |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | create account / sign in / sign out |
| GET | `/auth/google` | sign in with Google |
| GET / PUT / DELETE | `/api/users` | admin: list accounts, change role, set password, delete |

## How DTOs work

Each entity in `backend/src/dto/index.js` lists its fields (JSON name, database column, type, required, allowed values). `validate.js` checks incoming data against it and returns clear error messages, and converts database rows to the JSON the frontend receives.

## Next steps

Attendance reports per class, and pagination.
