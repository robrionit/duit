# Personal Money Tracker

Aplikasi web Personal Money Tracker full-featured dengan integrasi Telegram Bot.

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment Setup](#environment-setup)
- [Development](#development)
- [Deployment](#deployment)
- [Telegram Bot Setup](#telegram-bot-setup)
- [API Documentation](#api-documentation)
- [Project Structure](#project-structure)

## ✨ Features

### Dashboard
- Real-time total balance dari semua akun
- Income vs Expense bulan ini dengan grafik
- Budget summary per kategori dengan progress bar
- Recent transactions (10 terakhir)
- Quick add buttons

### Transaction Management
- CRUD transaksi (Income, Expense, Transfer, Saving)
- Upload foto struk dengan OCR auto-extract
- Bulk upload transaksi dari CSV/Excel
- Recurring transactions
- Split transactions
- Multi-currency support

### Budgeting
- Set budget per kategori
- Budget period (daily, weekly, monthly, yearly)
- Alert notification saat budget >80% dan >100%
- Rollover budget

### Accounts & Wallets
- Multi-account support (Bank, E-wallet, Cash, Credit Card, Investment)
- Account balance tracking
- Transfer antar akun dengan fee calculation

### Reports & Analytics
- Monthly/Yearly financial reports
- Category-wise expense breakdown
- Income trend analysis
- Export PDF/Excel reports

### Telegram Bot Integration
- Interactive inline keyboard menu
- Add transaction via chat
- OCR receipt scanning via bot
- Real-time sync dengan web app
- Anti-spam message update system

## 🛠️ Tech Stack

### Frontend
- **Framework**: Next.js 14 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: Radix UI, shadcn/ui
- **Charts**: Recharts
- **Animations**: Framer Motion
- **State Management**: Zustand
- **Forms**: React Hook Form + Zod

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **Language**: TypeScript
- **ORM**: Prisma
- **Database**: PostgreSQL
- **Cache**: Redis
- **Authentication**: JWT + bcrypt
- **Validation**: Zod
- **OCR**: Tesseract.js

### DevOps
- **Container**: Docker & Docker Compose
- **CI/CD**: GitHub Actions
- **Testing**: Jest, Supertest, Playwright

## 📦 Prerequisites

- Node.js 18+ 
- PostgreSQL 15+
- Redis 7+
- npm or yarn
- Docker (optional)

## 🚀 Installation

### Option 1: Local Development

```bash
# Clone repository
git clone <repository-url>
cd personal-money-tracker

# Install dependencies
npm install

# Setup environment variables
cp .env.example .env

# Setup database
docker-compose up -d postgres redis
# OR use local PostgreSQL

# Run migrations
npx prisma migrate dev

# Seed database (optional)
npx prisma db seed

# Start development servers
npm run dev
```

### Option 2: Docker

```bash
# Build and run all services
docker-compose up -d

# View logs
docker-compose logs -f
```

## ⚙️ Environment Setup

Copy `.env.example` to `.env` and configure:

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/money_tracker?schema=public"

# Redis
REDIS_URL="redis://localhost:6379"

# JWT
JWT_SECRET="your-super-secret-jwt-key-change-this"
JWT_EXPIRES_IN="7d"

# OAuth (Optional)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
APPLE_CLIENT_ID=""
APPLE_TEAM_ID=""
APPLE_KEY_ID=""
APPLE_PRIVATE_KEY=""

# File Storage (AWS S3)
AWS_ACCESS_KEY_ID=""
AWS_SECRET_ACCESS_KEY=""
AWS_REGION="ap-southeast-1"
AWS_S3_BUCKET="money-tracker-receipts"

# OCR (Google Vision API - Optional)
GOOGLE_APPLICATION_CREDENTIALS=""
GOOGLE_VISION_API_KEY=""

# Telegram Bot
TELEGRAM_BOT_TOKEN=""
TELEGRAM_WEBHOOK_URL=""

# App
NEXT_PUBLIC_APP_URL="http://localhost:3000"
BACKEND_URL="http://localhost:4000"
NODE_ENV="development"
```

## 💻 Development

### Available Scripts

```bash
# Frontend (Next.js)
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint

# Backend (Express)
npm run dev:backend  # Start backend in development
npm run build:backend # Build backend
npm run start:backend # Start backend in production

# Database
npm run db:migrate   # Run migrations
npm run db:seed      # Seed database
npm run db:studio    # Open Prisma Studio

# Testing
npm run test         # Run all tests
npm run test:unit    # Run unit tests
npm run test:e2e     # Run E2E tests

# Docker
docker-compose up -d              # Start all services
docker-compose down               # Stop all services
docker-compose logs -f            # View logs
```

## 🌐 Deployment

### Vercel (Frontend)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

### Railway/Render (Backend)

1. Connect your GitHub repository
2. Set environment variables
3. Deploy automatically on push

### Docker Production

```bash
docker-compose -f docker-compose.prod.yml up -d
```

## 🤖 Telegram Bot Setup

### Create Bot

1. Open Telegram dan cari `@BotFather`
2. Kirim `/newbot` command
3. Ikuti instruksi untuk membuat bot
4. Simpan token yang diberikan

### Configure Bot

1. Update `TELEGRAM_BOT_TOKEN` di `.env`
2. Set webhook URL:
```bash
curl -X POST "https://api.telegram.org/bot<YOUR_TOKEN>/setWebhook?url=<YOUR_BACKEND_URL>/api/telegram/webhook"
```

### Bot Commands

- `/start` - Welcome message & menu utama
- `/add` - Menu tambah transaksi
- `/summary` - Ringkasan keuangan bulan ini
- `/budget` - Status budget per kategori
- `/accounts` - Saldo semua akun
- `/recent` - 5 transaksi terakhir
- `/help` - Panduan penggunaan
- `/settings` - Pengaturan user

## 📚 API Documentation

API documentation tersedia di `/api/docs` setelah deployment.

### Authentication Endpoints

```
POST /api/auth/register     - Register new user
POST /api/auth/login        - Login user
POST /api/auth/refresh      - Refresh JWT token
POST /api/auth/link-telegram - Link Telegram account
```

### Transaction Endpoints

```
GET    /api/transactions           - List transactions
POST   /api/transactions           - Create transaction
PUT    /api/transactions/:id       - Update transaction
DELETE /api/transactions/:id       - Delete transaction
POST   /api/transactions/upload    - Upload receipt with OCR
POST   /api/transactions/bulk      - Bulk import from CSV
```

### Dashboard Endpoints

```
GET /api/dashboard/summary         - Dashboard summary
GET /api/dashboard/balance-overview - Balance overview
GET /api/dashboard/monthly-trend   - Monthly trend
GET /api/dashboard/category-breakdown - Category breakdown
```

## 📁 Project Structure

```
personal-money-tracker/
├── apps/
│   ├── web/                    # Next.js frontend
│   │   ├── app/                # App router pages
│   │   ├── components/         # React components
│   │   ├── hooks/              # Custom hooks
│   │   ├── lib/                # Utilities
│   │   └── stores/             # Zustand stores
│   └── api/                    # Express.js backend
│       ├── src/
│       │   ├── controllers/    # Route controllers
│       │   ├── middleware/     # Express middleware
│       │   ├── routes/         # API routes
│       │   ├── services/       # Business logic
│       │   ├── utils/          # Utilities
│       │   └── validators/     # Zod schemas
│       └── prisma/
│           ├── schema.prisma   # Database schema
│           └── migrations/     # Database migrations
├── packages/
│   ├── database/               # Shared database utilities
│   ├── types/                  # Shared TypeScript types
│   └── ui/                     # Shared UI components
├── docker-compose.yml          # Docker configuration
├── .env.example                # Environment variables template
└── README.md                   # This file
```

## 🔒 Security

- Password hashing dengan bcrypt
- JWT authentication
- Rate limiting
- Input validation dengan Zod
- CORS configuration
- HTTPS enforcement
- SQL injection prevention
- XSS protection

## 📝 License

MIT License

## 👥 Contributors

- Your Name

---

For more information, check the [documentation](./docs).
