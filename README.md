# Financial Agent

AI-Powered Personal Finance Assistant

## Features

- 🤖 **AI Financial Assistant** - Chat with AI about your finances
- 💰 **Expense Tracking** - Track all your transactions
- 📊 **Smart Analytics** - Visual insights into spending patterns
- 🎯 **Budget Management** - Set and track budgets by category
- 🔍 **Natural Language Queries** - Ask questions like "How much did I spend on food last month?"

## Tech Stack

### Frontend
- React + TypeScript
- Tailwind CSS
- Vite
- Recharts
- Axios

### Backend
- NestJS + TypeScript
- SQLite + TypeORM
- Google Gemini API
- JWT Authentication

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn
- Google Gemini API key

### Installation

1. Clone the repository
```bash
git clone <repository-url>
cd financial_agent
```

2. Install backend dependencies
```bash
cd backend
npm install
```

3. Install frontend dependencies
```bash
cd frontend
npm install
```

4. Set up environment variables

Backend (.env):
```
PORT=3000
JWT_SECRET=your-secret-key
GEMINI_API_KEY=your-gemini-api-key
```

Frontend (.env):
```
VITE_API_URL=http://localhost:3000
```

### Running the Application

1. Start the backend server
```bash
cd backend
npm run start:dev
```

2. Start the frontend development server
```bash
cd frontend
npm run dev
```

3. Open http://localhost:5173 in your browser

## Project Structure

```
financial_agent/
├── backend/          # NestJS backend
│   ├── src/
│   │   ├── auth/
│   │   ├── transactions/
│   │   ├── budgets/
│   │   ├── ai/
│   │   └── main.ts
│   └── package.json
├── frontend/         # React frontend
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   └── App.tsx
│   └── package.json
└── README.md
```

## License

MIT
