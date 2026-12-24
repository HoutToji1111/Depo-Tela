# Frontend guide

Expo (React Native) app for Depo Tela Gas Station. It runs on web, iOS, and Android, and talks to the backend API at `/api/...`.

Start it from the project root with `npm start` (runs backend and frontend together), then open http://localhost:3005.

**Find a page:** `src/features/` then the folder with that name.

## Folder map

```
frontend/
├── index.ts                    Entry point (Expo needs this at the root)
├── app.json                    Expo settings: app name, icons
├── package.json                Packages and scripts
├── babel.config.js             Compiles JSX and enables Tailwind classes
├── metro.config.js             Bundler; reads src/shared/styles/global.css
├── tailwind.config.js          Tailwind colors (navy, brand, paper)
├── tsconfig.json               TypeScript settings
├── eslint.config.js            Lint rules
├── nativewind-env.d.ts         Tailwind className types (NativeWind recreates it here)
├── .env                        EXPO_PUBLIC_API_URL for phones
├── assets/                     Icons
└── src/
    ├── app/                    Shell, nav, hash, HTTP client
    ├── features/               One folder per page
    └── shared/                 Table, form, buttons, dates, money, types, CSS
```

Files in the `frontend` root must stay there: Expo, Metro, Babel, Tailwind, and NativeWind look for them by name.

## How the code connects

```
index.ts → src/app/App.tsx → features/auth (signed in?)
                          ├── no  → features/auth/AuthScreen
                          └── yes → app/App.tsx shell
                                     ├── app/NavBar
                                     ├── features/auth/AccountMenu
                                     └── features/<page>/
```

## Where to change things

| I want to… | Edit |
| --- | --- |
| Vehicle Customer or Wholesale list/form | `src/features/customer/pages.ts` |
| Prices | `src/features/prices/pages.ts` |
| Wholesale order | `src/features/wholesale/` |
| Vehicle sales | `src/features/vehicle/pages.ts` |
| Fuel types | `src/features/fuelTypes/pages.ts` |
| Dashboard | `src/features/dashboard/` |
| Top menu | `src/app/NavBar.tsx` |
| Add/Edit popup | `src/shared/FormModal.tsx` |
| Table / mobile cards | `src/shared/ResponsiveTable.tsx` |
| Money, liters, cans | `src/shared/format.ts` |
| Date format | `src/shared/dates.ts` |
| Colors | `tailwind.config.js` |
| Backend address for a phone | `.env` (`EXPO_PUBLIC_API_URL`) |

## Checks before you commit

```
npx tsc --noEmit    # type errors
npx expo lint       # code style
```
