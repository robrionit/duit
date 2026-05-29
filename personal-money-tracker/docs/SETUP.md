# Personal Money Tracker - Setup Guide

## Quick Start

### 1. Prerequisites

Make sure you have the following installed:
- Node.js 18+ (`nvm use` if using nvm)
- Docker & Docker Compose (optional, for database)
- Git

### 2. Clone and Install

```bash
cd personal-money-tracker

# Install root dependencies
npm install

# Install API dependencies
cd apps/api
npm install

# (Optional) Install web dependencies
cd ../web
npm install
```

### 3. Environment Setup

```bash
# Copy environment file
cp .env.example .env

# Edit .env with your credentials
# Required: DATABASE_URL, JWT_SECRET
# Optional: TELEGRAM_BOT_TOKEN, AWS keys, etc.
```

### 4. Database Setup

**Option A: Using Docker (Recommended)**

```bash
# Start PostgreSQL and Redis
docker-compose up -d postgres redis

# Wait for services to be ready
docker-compose ps

# Run migrations
npm run db:migrate
```

**Option B: Local PostgreSQL**

```bash
# Create database
createdb money_tracker

# Update DATABASE_URL in .env
# Then run migrations
npm run db:migrate
```

### 5. Start Development

```bash
# From project root
npm run dev
```

This will start:
- Backend API on http://localhost:4000
- Frontend Web on http://localhost:3000

### 6. Test API

```bash
# Health check
curl http://localhost:4000/api/health

# Register a user
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test123!",
    "name": "Test User"
  }'
```

## Telegram Bot Setup

### 1. Create Bot

1. Open Telegram and search for `@BotFather`
2. Send `/newbot` command
3. Follow instructions to create bot
4. Copy the bot token

### 2. Configure Bot

Add token to `.env`:
```
TELEGRAM_BOT_TOKEN=your-bot-token-here
```

### 3. Start Bot

```bash
# Restart API server
cd apps/api
npm run dev
```

### 4. Use Bot

1. Open your bot in Telegram
2. Send `/start` to see the main menu
3. Try commands like `/summary`, `/add`, `/budget`

## Available Scripts

### Root Level
```bash
npm run dev          # Start both frontend and backend
npm run build        # Build both apps
npm run docker:up    # Start Docker services
npm run docker:down  # Stop Docker services
```

### API (apps/api)
```bash
npm run dev          # Development mode
npm run build        # Build TypeScript
npm run start        # Production mode
npm run db:migrate   # Run migrations
npm run db:seed      # Seed database
npm run db:studio    # Open Prisma Studio
npm run test         # Run tests
```

### Web (apps/web)
```bash
npm run dev          # Development mode
npm run build        # Build for production
npm run start        # Production mode
npm run lint         # Run ESLint
```

## Project Structure

```
personal-money-tracker/
├── apps/
│   ├── api/              # Express.js backend
│   │   ├── src/
│   │   │   ├── config/   # Database config
│   │   │   ├── controllers/
│   │   │   ├── middleware/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── utils/
│   │   │   └── validators/
│   │   └── prisma/
│   │       └── schema.prisma
│   └── web/              # Next.js frontend (to be implemented)
├── packages/             # Shared packages
├── docker-compose.yml
├── .env.example
└── README.md
```

## Troubleshooting

### Database Connection Error
```bash
# Check if PostgreSQL is running
docker-compose ps

# View logs
docker-compose logs postgres

# Restart services
docker-compose restart postgres
```

### Port Already in Use
```bash
# Change ports in .env
BACKEND_PORT=4001
FRONTEND_PORT=3001
```

### Migration Errors
```bash
# Reset database (WARNING: deletes all data)
cd apps/api
npx prisma migrate reset

# Or manually fix and create new migration
npx prisma migrate dev --create-only
```

## Next Steps

1. **Frontend Development**: Implement Next.js frontend
2. **OCR Integration**: Add Tesseract.js or Google Vision API
3. **Testing**: Write unit and integration tests
4. **Deployment**: Set up CI/CD pipeline

For more details, see the full README.md
