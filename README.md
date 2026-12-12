# Ledger 2.0

**Ledger** is a private, offline-first mobile finance tracker crafted with Apple's iOS design language. Zero frameworks, zero build steps, zero npm dependencies — all financial data stays on your device in `localStorage`.

## Features
- **Fast Logging**: Floating quick-add `+` button on every tab and a custom in-app numeric keypad for instant amount entry.
- **Multi-Currency Accounts**: Assign each account its own currency (e.g. MVR + USD). Automatic daily exchange rates roll everything up into your main reporting currency, with per-currency manual overrides and built-in offline fallback rates.
- **Payday Budget Months**: Choose any day (`1–28`) as the start of your budget month.
- **Split Transactions & Tags**: Split an expense or income across multiple categories and organize entries with `#tags`.
- **Plan Tab**:
  - **Budgets**: Overall Activity-style ring with daily pace plus per-category progress bars.
  - **Bills**: Track recurring bills & subscriptions with overdue / due-soon badges, Mark as Paid (with Undo), Skip, or Auto-add.
  - **Goals**: Savings targets with progress rings, target deadlines, monthly savings pace, and contribution/withdrawal history.
  - **Debts & IOUs**: Per-person lent/borrowed tracking with partial repayments, optional account linking, and running balances.
- **Reports Tab**: Month and Year views with savings rate, 12-month trend bars, category & income breakdowns, per-account native inflow/outflow, and tag totals — every row drills into filtered Transactions.
- **App Lock**: Optional 6-digit Passcode (PBKDF2-SHA256) with Face ID (WebAuthn passkey) unlock and app-switcher privacy cover. *Note: The app lock prevents casual access to the UI; data in browser storage is not encrypted.*

## Hosting on GitHub Pages (iPhone Home Screen Install)
1. Create an empty **public** repository on GitHub (e.g. `ledger`).
2. Push this folder to the `main` branch:
   ```bash
   git remote add origin https://github.com/<your-username>/<repo>.git
   git push -u origin main
   ```
3. In your GitHub repository, open **Settings → Pages → Build and deployment**.
4. Set **Source** to **Deploy from a branch**, choose **`main`** and **`/ (root)`**, and click **Save**.
5. After ~1 minute, open `https://<your-username>.github.io/<repo>/` in **Safari** on your iPhone.
6. Tap **Share → Add to Home Screen → Add**. Ledger now runs full-screen and works offline.

## Running Locally
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Open `http://localhost:8080` in your browser.

## Running Tests
```bash
npm test
```

## Exchange Rates Attribution
Live daily exchange rates are provided by [Rates By Exchange Rate API](https://www.exchangerate-api.com).
