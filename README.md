# StockSaathi (स्टॉक साथी / స్టాక్ సాథి)
### Voice-First Operating & Reconciliation Platform for Indian Kirana Stores

StockSaathi is a modern, high-performance retail SaaS platform designed for independent Indian Kirana retailers. It unites multilingual voice POS billing, barcode scanning, an immutable inventory ledger, supplier delivery dispute resolution, customer udhaar (Khata), and business intelligence into one fast, intuitive workspace.

---

## 🌟 Key Capabilities

- **Voice-To-Bill POS**: Speak customer orders in colloquial Hinglish, Hindi, Telugu, or English (e.g., *"5 kg Ashirvaad atta aur 2 packet Tata Salt bill mein add karo"*). Generates fractional units, calculates real wholesale margins, and produces thermal receipt slips with instant UPI QR codes.
- **Store Overview & Financial Reconciliation**: Real-time Gross Revenue, Wholesale COGS Net Profit, Customer Khata Due, and Cash vs. UPI payment splits calculated directly from live database transactions.
- **Immutable Inventory Ledger with 1-Click Undo**: Every stock change produces an auditable receipt with rollback capabilities to prevent accidental cashier mistakes.
- **Supplier & PO Dispute Guardian**: Reconcile physical cartons against wholesale delivery invoices and generate credit note claims for missing/damaged goods.
- **Customer Khata (Udhaar)**: Track credit balances, debt aging, and generate 1-click WhatsApp payment links.
- **Demand Radar & Expiry Shield**: Prevent shrinkage and dead stock with batch-level expiry countdowns and velocity-based reorder alerts.
- **Multilingual Support**: Fully localized interface in **English**, **हिन्दी (Hindi)**, and **తెలుగు (Telugu)**.

---

## 🏗️ Architecture

```mermaid
flowchart TD
    Client["Client Browser (PC / Tablet / Mobile)"] -->|Port 5173| Frontend["React 19 + Vite Frontend"]
    Client -->|Port 5000 / API| Backend["Node.js + Express 5 Backend"]
    Frontend -->|HTTP / JSON| Backend
    Backend -->|Mongoose ODM| Mongo[("MongoDB v7 Container")]
    
    subgraph Optional AI Cloud Services
        Backend -.->|STT / TTS| GnaniAI["Gnani AI (Prisma STT + Timbre TTS)"]
        Backend -.->|NLP & Tool Calling| GroqAI["Groq AI (Whisper + Llama 3)"]
        Backend -.->|Optional Admin| Firebase["Firebase Auth"]
    end
```

---

## 🚀 Quickstart via Docker Compose (Recommended for Evaluation)

The application is fully containerized and configured for hackathon and jury evaluation. **It starts and runs completely without requiring private API keys.**

### 1. Prerequisites
- [Docker](https://docs.docker.com/get-docker/) (v20+) and [Docker Compose](https://docs.docker.com/compose/) (v2+).

### 2. Launch the Application
Clone the repository and run:

```bash
docker compose up --build
```

### 3. Access Evaluation Ports
Once the containers report healthy:
- **Frontend Web Application**: [http://localhost:5173](http://localhost:5173)
- **Backend API Health Check**: [http://localhost:5000/api/health](http://localhost:5000/api/health)
- **Database (MongoDB)**: `mongodb://localhost:27017/stocksaathi`

*Note: On first startup, the database automatically initializes with a clean starter catalog (13 authentic Kirana products, verified suppliers, and sample ledger transactions). Subsequent startups are strictly idempotent and do not duplicate seed data.*

To shut down the containers:
```bash
docker compose down
```

To shut down and wipe persistent database volumes:
```bash
docker compose down -v
```

---

## 💻 Manual Host Development Setup

If you prefer to run services natively without Docker:

### 1. Start MongoDB
Ensure MongoDB is running locally on port `27017` (e.g., via MongoDB Community Server or Homebrew).

### 2. Configure Backend
```bash
cd backend
npm install
node server.js
```
The backend will launch on `http://localhost:5000`.

### 3. Configure Frontend
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
The frontend will launch on `http://localhost:5173`.

---

## 🌐 Netlify Deployment (Frontend Edge Hosting)

StockSaathi includes native Netlify configuration ([netlify.toml](file:///d:/GnaniAI%202026/netlify.toml) and [_redirects](file:///d:/GnaniAI%202026/frontend/public/_redirects)) for one-click deployment to Netlify Edge CDN.

### Option A: Deploy via Netlify Dashboard (Git Continuous Deployment)
1. Push your repository to GitHub / GitLab.
2. In [Netlify App](https://app.netlify.com/), click **Add new site** > **Import an existing project**.
3. Select your repository. Netlify automatically detects `netlify.toml`:
   - **Base directory**: `frontend`
   - **Build command**: `npm run build`
   - **Publish directory**: `dist` (or `frontend/dist`)
4. **Configure Environment Variables** in Netlify Site Settings > Environment variables:
   - `VITE_API_URL`: Your deployed backend URL (e.g. `https://stocksaathi-backend.onrender.com/api` or `/api` if using Netlify proxy redirect).
5. Click **Deploy Site**.

### Option B: Deploy via Netlify CLI
From your terminal:
```bash
# 1. Build the production bundle
cd frontend
npm run build

# 2. Deploy directly to Netlify
npx netlify deploy --prod --dir=dist
```

> [!NOTE]
> Netlify handles SPA client-side routing automatically via `frontend/public/_redirects` (`/*  /index.html  200`) so direct page refreshes on `/overview`, `/inventory`, or `/pos` never return 404.

---

## ⚙️ Environment Variables Reference

StockSaathi includes complete `.env.example` templates in the root directory, `backend/`, and `frontend/`.

| Variable | Required? | Default / Example | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | Backend HTTP server port |
| `NODE_ENV` | No | `production` | Environment mode (`development` / `production`) |
| `MONGO_URI` | **Yes** | `mongodb://mongo:27017/stocksaathi` | MongoDB connection URI (automatically set in Docker) |
| `JWT_SECRET` | No | `stocksaathi_default_eval_jwt_secret_2026` | Secret key used for signing session tokens |
| `GNANI_API_KEY` | Optional | `""` (Empty) | Gnani AI API key for Prisma STT & Timbre TTS |
| `GROQ_API_KEY` | Optional | `""` (Empty) | Groq API key for high-speed speech transcription & NLP |
| `GROQ_MODEL` | Optional | `openai/gpt-oss-20b` | Target language model for tool parsing |
| `VITE_API_URL` | No | `http://localhost:5000/api` | Base URL used by the frontend to reach the backend |

> [!IMPORTANT]
> **Zero-Credential Startup Guarantee**:
> If `GNANI_API_KEY` and `GROQ_API_KEY` are omitted or left blank, the entire platform boots cleanly into **Store Mode**. The UI displays clear configuration notifications when invoking speech features rather than crashing or faking execution.

---

## 🎙️ AI Voice & Speech Integration

StockSaathi integrates **Gnani AI** and **Groq** for fast Indian language processing:

1. **Speech-to-Text (STT)**:
   - **Gnani Prisma v3.0** (`https://api.vachana.ai/stt/v3`): Codemix speech-to-text trained on Indian vernacular languages.
   - **Groq Whisper** (`whisper-large-v3-turbo`): Sub-second fallback transcription across Indian languages.
2. **Text-to-Speech (TTS)**:
   - **Gnani Timbre v3.0** (`https://api.vachana.ai/api/v1/tts/sse`): Natural Indian voice synthesis (e.g., `Shivani`).
3. **Intent Recognition & Tool Execution**:
   - Neural tool calling for Kirana inventory adjustments, barcode searches, purchase order drafting, and POS billing.
4. **Graceful Degradation When Keys Are Absent**:
   - The backend returns HTTP `503` or `{ configured: false }`.
   - The UI displays: *"Voice AI recognition is not configured on backend. You can type your command below."*
   - Typed search, manual POS billing, and full application navigation remain 100% operational.

---

## 🔒 Security & Verification Checklist

- [x] **No Secrets in Git**: No private API keys, Firebase service accounts, or database dumps are tracked in Git.
- [x] **Docker Isolation**: Internal database networking is restricted to the bridged Docker network.
- [x] **Input Sanitization**: MongoDB queries and file uploads are protected with file size constraints (10MB) and schema validations.
- [x] **Rate Limiting & Safety Guardrails**: Voice commands that result in massive stock reductions or data wipes require explicit user confirmation.

---

## 📄 License & Attribution

Built for the **Gnani AI Hackathon 2026**. Designed for independent Indian retail businesses.
All rights reserved © 2026 StockSaathi.
