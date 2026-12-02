# MoneyMate

A personal expense management system for tracking income, expenses, budgets, savings goals and regular payments, with reports and notifications.

- **Backend:** Node.js, Express, MongoDB (Mongoose)
- **Frontend:** React, TypeScript, Vite

## Features

- Sign up, log in, forgotten-password and change-password codes by email or SMS
- Profile editing, profile picture upload, account deletion
- Dashboard with balance, monthly income vs expenses, budgets, upcoming bills and goals
- Transactions, Income and Expenses with categories, filters, search and CSV export
- Monthly budgets per category, with warnings near or over the limit
- Savings goals with deposits, withdrawals and history
- Regular payments (bills and subscriptions), optionally added to expenses automatically
- Reports & analytics with period comparison, insights and print / save as PDF
- In-app notifications for budgets, bills, goals, security and a weekly summary
- Admin role: user management, suspensions, announcements and an activity log

## Getting started

You need [Node.js](https://nodejs.org/) 20 or newer and [MongoDB](https://www.mongodb.com/try/download/community) running locally.

```bash
# 1. Install dependencies
npm --prefix Backend install
npm --prefix Frontend install

# 2. Create the backend settings file, then fill in JWT_SECRET (any long random string)
cp Backend/.env.example Backend/.env

# 3. Start the API (http://localhost:5000) and the app (http://localhost:5173)
npm --prefix Backend run dev
npm --prefix Frontend run dev
```

### Administrator account

There are two roles: **user** (everyone who signs up) and **admin**. Admins get an *Administration* section with a system overview, user management (edit, suspend/reactivate, make/remove admin, log out everywhere, send a reset code, delete), announcements to all users and an activity log of every admin action. Admins see account details and totals only — never a user's individual transactions.

To create the first admin (or promote an existing account), set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `Backend/.env`, then run:

```bash
npm --prefix Backend run create-admin
```

Wrap the password in double quotes if it contains `#`, and remove `ADMIN_PASSWORD` from `.env` afterwards. An existing account keeps its password unless you add `-- --reset-password`.

### Email and SMS codes

Verification codes are delivered only through a configured provider. Set one or both providers in `Backend/.env`, then restart the backend:

- **Gmail:** `SMTP_USER` and `SMTP_PASS` (use a Gmail App Password, not your normal account password)
- **SMS (Twilio):** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`

When the selected provider is not configured, the request returns an error instead of displaying or logging the verification code.

## Project layout

```
Backend/
  src/models/        Mongoose schemas (User, Transaction, Budget, SavingsGoal, RecurringPayment, Notification…)
  src/controllers/   Route handlers
  src/routes/        Express routers (/api/auth, /api/users, /api/transactions, /api/budgets, …)
  src/utils/         Shared helpers (codes, notifications, recurring payments, budget status)
Frontend/
  src/pages/         Home page, auth pages and the app pages
  src/components/    Shared UI (forms, charts, modals, notifications)
  src/api/           Typed API calls
  src/styles/        Stylesheets
```
