# Oak Fees – School Fee Payment and Bursary Management System

A web-based school fee payment and bursary management system developed for Oak Business School as a final-year project.

The system digitizes school fee administration by providing students with an online platform to view fee invoices, make payments, and access receipts, while enabling accountants and administrators to manage fee structures, monitor collections, reconcile transactions, and generate financial reports.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement](#problem-statement)
- [Project Objectives](#project-objectives)
- [Key Features](#key-features)
- [User Roles](#user-roles)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Database Design](#database-design)
- [Payment Processing](#payment-processing)
- [Security and Data Integrity](#security-and-data-integrity)
- [Prerequisites](#prerequisites)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Database Commands](#database-commands)
- [Development Commands](#development-commands)
- [Payment Testing](#payment-testing)
- [Deployment](#deployment)
- [Limitations and Future Improvements](#limitations-and-future-improvements)
- [Contributing](#contributing)
- [License](#license)

---

## Project Overview

Oak Fees is a web-based school fee payment and bursary management application designed to improve the efficiency, transparency, and accountability of financial operations within an educational institution.

Traditional school fee administration often involves manual record keeping, physical receipts, spreadsheet-based reconciliation, and time-consuming verification of student payments.

This application provides a centralized platform for managing the fee payment lifecycle, from fee creation and invoice generation to payment verification, settlement, receipt generation, and financial reporting.

The application supports three user roles:

- **Student:** Views assigned invoices, makes payments, and accesses payment receipts.
- **Accountant:** Reviews payment submissions, verifies bank transfers, and monitors financial transactions.
- **Administrator:** Manages students, fee structures, reports, reconciliation, and system audit records.

The application is designed around role-based access control, transaction integrity, and reliable financial record keeping.

## Problem Statement

Manual school fee management creates several operational challenges:

1. Difficulty tracking payments across different students and academic levels.
2. Errors caused by manual calculation of outstanding balances.
3. Delays in confirming and reconciling student payments.
4. Risk of duplicate, incomplete, or inaccurate payment records.
5. Difficulty generating accurate financial reports.
6. Limited transparency for students regarding their payment history.
7. Inadequate accountability when financial activities are not properly recorded.

Oak Fees addresses these challenges through a centralized digital payment and bursary management platform.

## Project Objectives

The major objectives are to:

- Develop a centralized system for managing student fee records.
- Automate the creation and tracking of student fee invoices.
- Provide online payment functionality through Paystack.
- Support manual bank transfer submission and accountant verification.
- Automatically calculate outstanding balances.
- Generate digital payment receipts.
- Provide administrators with financial reports and export functionality.
- Implement transaction reconciliation and payment verification.
- Maintain audit records of important administrative and financial activities.
- Enforce role-based access control and secure authentication.

## Key Features

### 1. Authentication and Authorization

- Secure login for students and staff.
- Password hashing using bcrypt.
- JWT-based session authentication.
- HTTP-only session cookies.
- Role-based access control.
- Protected dashboard routes and server-side operations.

### 2. Student Management

- Register and manage student accounts.
- Assign matriculation numbers.
- Store student department and academic level.
- Support ND1, ND2, HND1, and HND2.
- View student fee and payment information.

### 3. Fee Management

- Create and manage school fee definitions.
- Support different fee categories.
- Configure fees by academic level, semester, and academic session.
- Update existing fee definitions.
- Maintain fee assignment records.

Supported fee categories include:

- School Fees
- Study Materials

### 4. Invoice Management

- Automatically generate invoices for applicable students when fees are created.
- Track invoice payment status.
- Calculate outstanding balances.
- Support partial and full payments.
- Generate missing invoices when required.
- Prevent duplicate invoice creation through database constraints and duplicate-safe operations.

Invoice statuses:

| Status | Description |
|---|---|
| UNPAID | No payment has been received. |
| PARTIAL | A portion of the invoice has been paid. |
| PAID | The invoice has been fully settled. |

### 5. Online Payment Integration

The system integrates with Paystack to support online school fee payments.

Features include:

- Payment initialization.
- Secure payment reference generation.
- Redirect to Paystack checkout.
- Payment callback verification.
- Paystack webhook processing.
- Transaction status validation.
- Automatic invoice settlement.
- Receipt generation after successful settlement.

The application uses Paystack's test environment during development and testing.

### 6. Bank Transfer Management

Students can submit bank transfer payment information for verification.

Accountants can:

- Review submitted transfer payments.
- Approve valid transfers.
- Reject invalid or unverified submissions.
- Monitor payment statuses.

Successful payment approval triggers the shared payment settlement workflow.

### 7. Payment Settlement

The settlement process ensures that successful payments are properly reflected in student invoices.

It includes:

- Payment verification.
- Payment allocation validation.
- Prevention of overpayment.
- Invoice balance updates.
- Payment status updates.
- Receipt generation.
- Database transaction handling.

### 8. Digital Receipts

- Automatically generate receipts for settled payments.
- Allow students to access their receipts.
- Maintain receipt records for financial reference.
- Support receipt verification against payment records.

### 9. Admin Dashboard and Financial Reports

Administrators can monitor financial activities through the reporting dashboard.

Reporting capabilities include:

- Total fee collections.
- Outstanding fee balances.
- Payment summaries.
- Student financial records.
- Filtering by academic session, semester, department, level, and fee type.
- CSV export of financial reports.

### 10. Payment Reconciliation

The reconciliation module checks financial records for inconsistencies.

It is designed to identify issues such as:

- Successful payments without receipts.
- Missing payment allocations.
- Incorrect allocation totals.
- Invoice balance inconsistencies.
- Fully funded invoices not marked as paid.
- Overpaid invoices.

### 11. Audit Logs

The system maintains audit records of important administrative and financial activities.

Examples include:

- Student creation.
- Fee creation and updates.
- Fee status changes.
- Payment approval and rejection.
- Payment settlement.
- Invoice generation.

Audit records improve accountability and provide a history of important system operations.

---

## User Roles

| Role | Responsibilities |
|---|---|
| STUDENT | View invoices, make payments, track balances, and access receipts. |
| ACCOUNTANT | Review payment submissions, verify transfers, and monitor transactions. |
| ADMIN | Manage students, fees, invoices, reports, reconciliation, and audit logs. |

Each role has access only to the features permitted by its authorization level.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack web application framework |
| React 19 | User interface |
| TypeScript | Static typing |
| Tailwind CSS 4 | Styling |
| shadcn/ui | Reusable UI components |
| Lucide React | Icons |
| Node.js | JavaScript runtime |
| PostgreSQL | Relational database |
| Neon | Managed PostgreSQL hosting |
| Prisma ORM 7 | Database access and schema management |
| Paystack | Online payment processing |
| bcryptjs | Password hashing |
| jose | JWT signing and verification |
| React Hook Form | Form management |
| Sonner | Notifications |
| pnpm | Package management |

---

## System Architecture

Oak Fees uses the Next.js App Router architecture.

The application combines the presentation layer, server-side business logic, authentication, and database access within a single codebase.

```text
                  STUDENT / ACCOUNTANT / ADMIN
                              |
                              v
                       Next.js Frontend
                              |
                              v
                       Next.js App Router
                              |
                 +------------+------------+
                 |                         |
                 v                         v
          Server Actions              API Routes
                 |                         |
                 +------------+------------+
                              |
                              v
                     Business Logic Layer
                              |
                 +------------+------------+
                 |                         |
                 v                         v
          Authentication             Payment Services
                 |                         |
                 |                         v
                 |                      Paystack
                 |                         |
                 +------------+------------+
                              |
                              v
                         Prisma ORM
                              |
                              v
                       PostgreSQL
                         (Neon)
```

### Architectural Principles

- Server-side authorization for protected operations.
- Separation of application logic and database access.
- Centralized payment settlement logic.
- Database transactions for critical financial operations.
- Reusable components and shared utilities.
- Type-safe database access through Prisma.
- Request validation and controlled error handling.

---

## Project Structure

The project follows a modular Next.js App Router structure.

```text
oak-fees/
│
├── actions/                 # Server actions
│
├── app/
│   ├── (dashboard)/
│   │   ├── admin/           # Administrator pages
│   │   ├── accountant/      # Accountant pages
│   │   └── student/          # Student pages
│   │
│   ├── api/
│   │   ├── admin/           # Administrative API endpoints
│   │   └── webhooks/        # Paystack webhook endpoint
│   │
│   ├── login/               # Authentication pages
│   ├── layout.tsx
│   └── globals.css
│
├── components/
│   ├── admin/
│   ├── accountant/
│   ├── student/
│   └── ui/
│
├── generated/
│   └── prisma/              # Generated Prisma Client
│
├── hooks/                   # Custom React hooks
│
├── lib/
│   ├── auth.ts              # Authentication and authorization
│   ├── prisma.ts            # Prisma client configuration
│   ├── paystack.ts          # Paystack integration
│   ├── reconciliation.ts    # Payment reconciliation
│   └── ...                  # Shared business logic and utilities
│
├── prisma/
│   ├── schema.prisma        # Database schema
│   └── migrations/          # Database migrations, when present
│
├── public/                  # Static assets
│
├── prisma.config.ts         # Prisma configuration
├── next.config.ts           # Next.js configuration
├── package.json
├── pnpm-lock.yaml
└── tsconfig.json
```

---

## Database Design

The application uses PostgreSQL as its relational database and Prisma ORM for database operations.

The database schema defines the entities, relationships, enumerations, and constraints required for school fee administration.

Core domain entities include:

- User
- Student
- Fee
- Invoice
- Payment
- PaymentAllocation
- Receipt
- AuditLog

The schema also uses enumerated values for roles, academic levels, departments, fee categories, payment methods, and transaction statuses.

### Important Database Relationships

- A user account can be associated with a student profile.
- Students can have multiple invoices.
- Fee definitions can be associated with applicable invoices.
- Payments can have payment allocations.
- Successful payments can generate receipts.
- Administrative operations can generate audit records.

The Prisma schema is the source of truth for the database model.

---

## Payment Processing

The payment workflow is designed to prevent unverified transactions from affecting student invoice balances.

### Paystack Payment Workflow

```text
Student selects an invoice
          |
          v
Application initializes payment
          |
          v
Paystack checkout
          |
          v
Student completes payment
          |
          v
Payment callback / webhook
          |
          v
Verify transaction with Paystack
          |
          v
Validate payment reference and amount
          |
          v
Execute settlement transaction
          |
          v
Update invoice balances
          |
          v
Generate receipt
          |
          v
Payment successfully recorded
```

The application does not rely solely on the browser callback to establish successful payment. The transaction must be verified before settlement.

### Bank Transfer Workflow

```text
Student submits transfer details
          |
          v
Payment marked as pending
          |
          v
Accountant reviews submission
          |
          +----------------------+
          |                      |
          v                      v
       Approve                 Reject
          |                      |
          v                      v
   Payment settlement      Rejected status
          |
          v
   Invoice updated
          |
          v
    Receipt generated
```

---

## Security and Data Integrity

Security and financial consistency are important considerations in the system.

Implemented safeguards include:

- Password hashing with bcrypt.
- JWT-based authentication.
- HTTP-only session cookies.
- Server-side role authorization.
- Environment-based secret management.
- Paystack transaction verification.
- Webhook signature validation.
- Payment reference validation.
- Prevention of duplicate settlement.
- Payment allocation validation.
- Prevention of invoice overpayment.
- Transactional database updates.
- Audit logging of important operations.
- Database constraints and relational integrity.

Sensitive configuration values must be stored in environment variables and must never be committed to source control.

---

## Prerequisites

Before running the application locally, ensure that the following are installed:

- Node.js 24 or a compatible supported version.
- pnpm.
- PostgreSQL database or Neon PostgreSQL account.
- Git.
- Paystack developer account for payment testing.

Check your installed versions:

```bash
node --version
pnpm --version
git --version
```

---

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/GodswillUdida/oak-fees.git
cd oak-fees
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Environment Variables

Create a local environment file:

```bash
cp .env.example .env
```

On Windows Command Prompt, you can use:

```cmd
copy .env.example .env
```

Update `.env` with your own database credentials, authentication secret, and Paystack credentials.

See [Environment Variables](#environment-variables).

### 4. Generate Prisma Client

```bash
pnpm exec prisma generate
```

### 5. Apply Database Migrations

If the repository contains committed Prisma migrations:

```bash
pnpm exec prisma migrate deploy
```

For local schema development, use the appropriate migration workflow:

```bash
pnpm exec prisma migrate dev --name init
```

Do not run development migrations against a production database.

### 6. Start the Development Server

```bash
pnpm dev
```

Open:

```text
http://localhost:3000
```

---

## Environment Variables

The following environment variables are used by the application.

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL pooled connection string |
| `DIRECT_URL` | Direct PostgreSQL connection string used by Prisma configuration |
| `AUTH_SECRET` | Secret used for JWT session signing and verification |
| `PAYSTACK_SECRET_KEY` | Paystack secret API key |
| `NEXT_PUBLIC_APP_URL` | Public application base URL |

Example `.env.example`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"

DIRECT_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"

AUTH_SECRET="replace-with-a-secure-random-secret-of-at-least-32-characters"

PAYSTACK_SECRET_KEY="sk_test_your_paystack_secret_key"

NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

**Important:**

- Replace all example values with your own credentials.
- Never commit `.env` to GitHub.
- Never expose `PAYSTACK_SECRET_KEY` to client-side code.
- Use a securely generated `AUTH_SECRET`.
- Use separate credentials for development and production.
- Do not use test Paystack credentials for live transactions.

---

## Database Commands

Generate the Prisma Client:

```bash
pnpm exec prisma generate
```

Create a development migration:

```bash
pnpm exec prisma migrate dev --name migration_name
```

Apply existing migrations:

```bash
pnpm exec prisma migrate deploy
```

Inspect the database using Prisma Studio:

```bash
pnpm exec prisma studio
```

Format the Prisma schema:

```bash
pnpm exec prisma format
```

The generated Prisma Client is placed in:

```text
generated/prisma/
```

Generated files are not intended to be committed to the repository.

---

## Development Commands

Start the development server:

```bash
pnpm dev
```

Run TypeScript checks:

```bash
pnpm exec tsc --noEmit
```

Run ESLint:

```bash
pnpm lint
```

Generate Prisma Client:

```bash
pnpm exec prisma generate
```

Build the application:

```bash
pnpm build
```

Run the production server locally:

```bash
pnpm start
```

Recommended pre-deployment checks:

```bash
pnpm exec prisma generate
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

---

## Payment Testing

The application integrates with Paystack for online payment processing.

For development and testing:

1. Create a Paystack account.
2. Obtain your Paystack test secret key.
3. Add the key to your local `.env`.
4. Start the application.
5. Log in with a configured student account.
6. Select an available invoice.
7. Initiate a payment.
8. Complete the test transaction using Paystack's supported test payment details.
9. Verify that the application records the successful transaction.
10. Confirm that the invoice balance and receipt are updated correctly.

The application should also be tested for:

- Failed transactions.
- Cancelled transactions.
- Duplicate callbacks.
- Duplicate webhook delivery.
- Invalid payment references.
- Incorrect transaction amounts.
- Pending bank transfers.
- Rejected bank transfers.
- Partial payments.
- Fully settled invoices.

Use Paystack's official test documentation for current test payment credentials and procedures.

---

## Deployment

The application is designed to be deployed using a hosting platform that supports Next.js.

A recommended deployment architecture is:

| Service | Responsibility |
|---|---|
| Vercel | Next.js application hosting |
| Neon | Managed PostgreSQL database |
| Paystack | Online payment processing |
| GitHub | Source code repository and version control |

### Recommended Deployment Process

1. Push the latest application code to GitHub.
2. Import the repository into Vercel.
3. Configure all required environment variables.
4. Confirm the production database connection.
5. Apply committed Prisma migrations.
6. Deploy the application.
7. Configure the Paystack webhook URL.
8. Test authentication and role authorization.
9. Test the payment lifecycle.
10. Verify invoice settlement and receipt generation.

### Paystack Webhook Configuration

After deployment, configure the webhook endpoint in the Paystack dashboard:

```text
https://YOUR-DOMAIN/api/webhooks/paystack
```

Replace `YOUR-DOMAIN` with the actual deployed domain.

The webhook endpoint must be publicly accessible over HTTPS.

Before enabling live payments, verify:

- Paystack signature validation.
- Payment reference verification.
- Correct amount validation.
- Duplicate webhook handling.
- Successful settlement.
- Receipt generation.
- Production database integrity.

---

## Limitations and Future Improvements

The current implementation provides the core functionality required for school fee payment and bursary management.

Potential future improvements include:

1. Email notifications for payment confirmation and invoice reminders.
2. SMS notifications for important payment events.
3. Advanced financial analytics and visual dashboards.
4. Automated scheduled invoice reminders.
5. Bulk student import through CSV or Excel.
6. More advanced academic session management.
7. Configurable payment plans and installment schedules.
8. Improved financial forecasting and collection trends.
9. Multi-campus support.
10. Automated backup and disaster recovery procedures.

These enhancements can extend the system as institutional requirements grow.

---

## Contributing

Contributions and suggestions are welcome.

To contribute:

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Run the TypeScript and lint checks.
5. Submit a pull request describing your changes.

Example:

```bash
git checkout -b feature/your-feature
git add .
git commit -m "feat: add your feature"
git push origin feature/your-feature
```

---

## License

This project was developed for academic purposes as a final-year project.

Unless a separate license is added to this repository, all rights are reserved by the project author.

---

## Project Information

**Project Title:** Design and Implementation of a Web-Based School Fee Payment and Bursary Management System

**Project Name:** Oak Fees

**Institution:** Oak Business School

**Project Type:** Final-Year Academic Project

**Repository:** https://github.com/GodswillUdida/oak-fees

**Primary Technologies:** Next.js, TypeScript, PostgreSQL, Prisma ORM, and Paystack

---

*Oak Fees – Improving transparency, efficiency, and accountability in school fee management.*