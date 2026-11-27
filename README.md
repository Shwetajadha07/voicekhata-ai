# VoiceKhata AI

**A multilingual, voice-first bookkeeping assistant for Indian small businesses.**

VoiceKhata AI helps small shopkeepers record daily sales, expenses, customer credit (udhaar), and payment collections using voice. It is designed to support Marathi, Hindi, and English.

## Problem

Many small shopkeepers maintain business transactions manually. Recording sales, tracking customer dues, and remembering partial payments can be time-consuming.

## Solution

VoiceKhata AI provides a simple dashboard and voice-based transaction entry so shopkeepers can record business activities and track their balances.

## Key Features

- Multilingual voice input: Marathi, Hindi, and English
- Voice-based transaction recording
- Sales, expenses, and net balance dashboard
- Customer records and outstanding dues
- Credit (udhaar) and payment collection tracking
- Partial payment support
- Transaction editing and deletion
- Reports and transaction history

## Technology Stack

- Frontend: React, Vite, JavaScript
- Backend: Node.js, Express
- Speech recognition: Sarvam AI
- Authentication: Firebase Authentication
- Database: Cloud Firestore
- Containerization: Docker and Docker Compose

## Run with Docker (Recommended)

### Prerequisites

- Docker Desktop
- Docker Compose

### 1. Clone the repository

```bash
git clone https://github.com/Shwetajadha07/voicekhata-ai.git
cd voicekhata-ai
```

### 2. Configure the optional Sarvam API key

Copy the example environment file:

```bash
cp .env.example .env
```

Open `.env` and add your Sarvam AI API subscription key:

```env
SARVAM_API_KEY=your_sarvam_api_key_here
```

Get an API key from the [Sarvam AI Dashboard](https://dashboard.sarvam.ai/admin).

The application can also start without this key. In that case, the frontend and backend remain available, but voice transcription is disabled.

### 3. Build and start the application

```bash
docker compose up --build
```

### 4. Open the application

- Frontend: http://localhost:5173
- Backend health check: http://localhost:3001/api/health

To stop the containers:

```bash
docker compose down
```

## Run Locally Without Docker

### Prerequisites

- Node.js 22 or later
- npm

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file using `.env.example` and add your Sarvam API key if voice transcription is required.

### 3. Start the backend

```bash
node --env-file=.env server/server.js
```

If you do not have a Sarvam API key, start the backend without the `--env-file=.env` option:

```bash
node server/server.js
```

### 4. Start the frontend

Open another terminal in the project directory:

```bash
npm run dev
```

Open http://localhost:5173.

## Firebase Configuration

The frontend uses Firebase Authentication and Cloud Firestore.

The Firebase web configuration is currently provided in:

```text
src/firebase.js
```

To use your own Firebase project:

1. Create a Firebase project.
2. Enable the required Authentication provider.
3. Create a Cloud Firestore database.
4. Update the Firebase configuration in `src/firebase.js`.
5. Configure appropriate Firestore security rules before using real business data.

Firebase Authentication and Firestore access require a correctly configured Firebase project and internet connectivity.

## API Health Check

The backend provides:

```text
GET /api/health
```

Example response when transcription is available:

```json
{
  "success": true,
  "message": "VoiceKhata backend is running",
  "transcriptionAvailable": true
}
```

When the Sarvam API key is not configured, `transcriptionAvailable` returns `false`. The backend remains operational, but transcription requests return a service-unavailable response.

## Environment Variables and Security

- Never commit `.env` files or private API keys.
- `.env.example` contains a placeholder, not a real API key.
- The Sarvam API key is used by the backend and must not be exposed through frontend variables.
- Configure Firebase Authentication and Firestore security rules appropriately.

## Build

To create a production frontend build:

```bash
npm run build
```

## Project Status

VoiceKhata AI is a working prototype developed for the Scaler × Wispr Flow **India Runs on Voice** hackathon.

The prototype focuses on demonstrating a practical voice-first bookkeeping workflow for small Indian businesses.
