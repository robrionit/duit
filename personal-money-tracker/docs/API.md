# API Documentation

Base URL: `http://localhost:4000/api`

## Authentication

All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

---

## Auth Endpoints

### POST /auth/register
Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "name": "John Doe"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "clxxx...",
      "email": "user@example.com",
      "name": "John Doe"
    },
    "token": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

### POST /auth/login
Login with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": { ... },
    "token": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

### POST /auth/refresh
Refresh access token using refresh token.

**Request Body:**
```json
{
  "refreshToken": "eyJhbGc..."
}
```

### GET /auth/me
Get current authenticated user profile.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "clxxx...",
      "email": "user@example.com",
      "name": "John Doe"
    }
  }
}
```

---

## Transaction Endpoints

### GET /transactions
List all transactions with filtering and pagination.

**Query Parameters:**
- `page` (default: 1)
- `limit` (default: 20)
- `type` (INCOME|EXPENSE|TRANSFER|SAVING)
- `categoryId`
- `accountId`
- `startDate` (ISO date)
- `endDate` (ISO date)
- `search` (text search in description/merchant)

**Response:**
```json
{
  "success": true,
  "data": {
    "transactions": [
      {
        "id": "clxxx...",
        "type": "EXPENSE",
        "amount": 50000,
        "description": "Lunch at restaurant",
        "date": "2024-01-15T12:00:00Z",
        "account": { "name": "BCA", "icon": "bank" },
        "category": { "name": "Food & Dining", "color": "#FF6B6B" }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 150,
      "totalPages": 8
    }
  }
}
```

### POST /transactions
Create a new transaction.

**Request Body:**
```json
{
  "accountId": "clxxx...",
  "categoryId": "clxxx...",
  "type": "EXPENSE",
  "amount": 50000,
  "description": "Grocery shopping",
  "date": "2024-01-15",
  "tags": ["groceries", "weekly"]
}
```

### PUT /transactions/:id
Update an existing transaction.

### DELETE /transactions/:id
Delete a transaction.

---

## Dashboard Endpoints

### GET /dashboard/summary
Get dashboard summary with income, expense, balance, and recent transactions.

**Response:**
```json
{
  "success": true,
  "data": {
    "summary": {
      "income": 5000000,
      "expense": 3500000,
      "balance": 1500000,
      "totalBalance": 25000000,
      "period": {
        "start": "2024-01-01T00:00:00Z",
        "end": "2024-01-31T23:59:59Z"
      }
    },
    "accounts": [...],
    "recentTransactions": [...]
  }
}
```

### GET /dashboard/monthly-trend
Get monthly income/expense trend for the last 6 months.

### GET /dashboard/category-breakdown
Get expense breakdown by category with percentages.

---

## Account Endpoints

### GET /accounts
List all user accounts.

### POST /accounts
Create a new account.

**Request Body:**
```json
{
  "name": "BCA Debit",
  "type": "BANK",
  "balance": 5000000,
  "currency": "IDR",
  "color": "#3B82F6",
  "icon": "bank",
  "isDefault": true
}
```

---

## Category Endpoints

### GET /categories
List all categories (income and expense).

---

## Budget Endpoints

### GET /budgets
List all budgets with current usage.

---

## Goal Endpoints

### GET /goals
List all savings goals.

---

## Telegram Endpoints

### GET /telegram/status
Get Telegram bot connection status.

**Response:**
```json
{
  "success": true,
  "data": {
    "isReady": true,
    "isPolling": true,
    "isWebhook": false
  }
}
```

### POST /telegram/link
Link Telegram account to user.

### POST /telegram/unlink
Unlink Telegram account.

---

## Error Responses

All errors follow this format:

```json
{
  "success": false,
  "message": "Error message here",
  "details": { ... } // optional
}
```

### Common HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `422` - Validation Error
- `500` - Internal Server Error

---

## Rate Limiting

API is rate limited to:
- 100 requests per 15 minutes per IP

When exceeded:
```json
{
  "message": "Too many requests from this IP, please try again later."
}
```
