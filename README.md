# Alumni System

Full-stack application built with **React** (Vite) and **Express**.

## Project Structure

```
Alumni-System/
├── package.json           # Root – scripts to run both client & server
├── client/                # React + Vite frontend
│   ├── src/
│   │   ├── assets/        # Static assets (images, fonts, etc.)
│   │   ├── components/    # Reusable UI components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── pages/         # Page-level components (route targets)
│   │   ├── services/      # API call helpers
│   │   └── utils/         # Utility / helper functions
│   ├── public/            # Public static files
│   ├── index.html         # HTML entry point
│   ├── vite.config.js     # Vite configuration (includes API proxy)
│   └── eslint.config.js   # ESLint configuration
└── server/                # Express backend
    ├── src/
    │   ├── config/        # App & DB configuration
    │   ├── controllers/   # Route handlers / business logic
    │   ├── middleware/     # Express middleware
    │   ├── models/        # Database models / schemas
    │   ├── routes/        # Route definitions
    │   └── utils/         # Utility / helper functions
    ├── .env               # Environment variables (git-ignored)
    └── .env.example       # Template for environment variables
```

## Getting Started

### Prerequisites

- **Node.js** >= 18
- **npm** >= 9

### Install all dependencies

```bash
npm run install:all
```

### Run in development

Starts both the Express server (port 5000) and the Vite dev server (port 3000) concurrently:

```bash
npm run dev
```

Or run them individually:

```bash
npm run dev:server   # Express on :5000
npm run dev:client   # Vite on :3000
```

### Build for production

```bash
npm run build        # Builds the React client
npm start            # Starts the Express server
```

## API Proxy

During development, the Vite dev server proxies `/api` requests to `http://localhost:5000` so you can call your backend from the frontend without CORS issues.
