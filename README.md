# StockSaathi (स्टॉक साथी / స్టాక్ సాథి)
### AI & Voice-First Operating & POS Platform for Indian Kirana Stores

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=flat&logo=vercel)](https://vercel.com)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-61DAFB?style=flat&logo=react)](https://react.dev/)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express%205-green?style=flat&logo=node.js)](https://nodejs.org/)
[![Database](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248?style=flat&logo=mongodb)](https://www.mongodb.com/atlas)
[![AI Providers](https://img.shields.io/badge/Voice%20AI-Gnani.ai%20%7C%20Groq-orange)](https://gnani.ai/)

StockSaathi is a retail operating system and point-of-sale (POS) web application designed specifically for independent Indian Kirana store owners. It unites multilingual voice POS billing, barcode scanning, an immutable inventory ledger, supplier delivery dispute resolution, customer udhaar (Khata) ledgers, and real-time business analytics into one unified, fast interface.

---

## 🌟 Key Features

- 🎙️ **Voice-To-Bill POS**: Speak orders naturally in colloquial Hinglish, Hindi, Telugu, or English (e.g., *"5 kg Ashirvaad atta aur 2 packet Tata Salt bill mein add karo"*). Features automated fractional unit conversion, profit margin calculation, and instant UPI QR generation on printable thermal receipts.
- 📦 **Immutable Inventory Ledger with 1-Click Undo**: Every stock change (inward goods, sales, damage, shrinkage) generates an auditable ledger receipt with one-click rollback to fix cashier mistakes without corrupting inventory counts.
- 📱 **Customer Khata (Udhaar)**: Manage customer credit, debt aging, and trigger 1-click WhatsApp payment reminders with integrated UPI links.
- 🛡️ **Supplier Delivery Dispute Guardian**: Cross-verify physical carton deliveries against supplier invoices and generate instant credit note claims for missing or broken stock.
- ⏳ **Demand Radar & Expiry Shield**: Prevent shrinkage and dead inventory with batch-level expiry countdowns and velocity-based restock recommendations.
- 🌐 **Multilingual Localized Experience**: Seamless instant switching between **English**, **हिन्दी (Hindi)**, and **తెలుగు (Telugu)**.

---

## 🏗️ Architecture on Vercel

The application is architected as a high-performance monorepo deployed on **Vercel** with full serverless capabilities:

```mermaid
flowchart TD
    User["Customer / Retailer Browser"] -->|HTTPS| VercelEdge["Vercel Edge Network"]
    
    subgraph Vercel Monorepo Deployment
        VercelEdge -->|Static Assets / SPA Client Routing| Frontend["React 19 + Vite Frontend SPA (dist)"]
        VercelEdge -->|/api/* Rewrites| ServerlessAPI["Vercel Serverless Function (api/index.js)"]
        ServerlessAPI --> BackendExpress["Express.js Server Application"]
    end
    
    BackendExpress -->|Mongoose ODM| MongoAtlas[("MongoDB Atlas Cloud Database")]
    
    subgraph AI Voice Services
        BackendExpress -.->|STT & TTS| GnaniAI["Gnani AI (Prisma STT + Timbre TTS)"]
        BackendExpress -.->|NLP & Tool Calling| GroqAI["Groq AI (Whisper + Llama 3)"]
        Frontend -.->|Client Fallback| BrowserSpeech["Web Speech API"]
    end
```

---

## 🚀 Deploying on Vercel

StockSaathi is pre-configured with root [`vercel.json`](file:///d:/GnaniAI%202026/vercel.json) and serverless entrypoint [`api/index.js`](file:///d:/GnaniAI%202026/api/index.js) for continuous deployment with zero extra configuration.

### Prerequisites
1. A [Vercel Account](https://vercel.com/).
2. A free [MongoDB Atlas](https://www.mongodb.com/atlas) database connection string (e.g., `mongodb+srv://...`).
3. (Optional) Gnani AI or Groq API keys for cloud speech services. The application boots and runs 100% in Store Mode even without external AI keys.

---

### Step-by-Step Vercel Deployment

#### 1. Import Repository into Vercel
1. Go to your [Vercel Dashboard](https://vercel.com/dashboard) and click **Add New...** > **Project**.
2. Select your cloned or forked `Gnaniai` repository from GitHub.

#### 2. Project & Build Configuration
Vercel detects the configuration from the repository root:
- **Framework Preset**: `Other` (or leave default)
- **Root Directory**: `./` (leave blank / root)
- **Build Command**: `cd frontend && npm install && npm run build` *(Pre-configured)*
- **Output Directory**: `frontend/dist` *(Pre-configured)*

#### 3. Set Environment Variables
In the **Environment Variables** section on Vercel, add the following variables:

| Variable | Required | Value / Example | Description |
| :--- | :---: | :--- | :--- |
| `MONGO_URI` | **Yes** | `mongodb+srv://<user>:<password>@cluster.mongodb.net/stocksaathi` | Your MongoDB Atlas connection URI |
| `JWT_SECRET` | **Yes** | `your_long_random_jwt_secret_key_here` | Secret key for signing authentication tokens |
| `NODE_ENV` | **Yes** | `production` | Set node environment to production |
| `VITE_API_URL` | No | `/api` | Relative API path handled automatically by Vercel rewrites |
| `GNANI_API_KEY` | Optional | `your_gnani_api_key` | Gnani AI Prisma STT & Timbre TTS key |
| `GROQ_API_KEY` | Optional | `gsk_...` | Groq Whisper STT and tool-calling model key |
| `GROQ_MODEL` | Optional | `openai/gpt-oss-20b` | Target LLM model for intent classification |

#### 4. Click Deploy
Click **Deploy**. Vercel will install dependencies, build the React 19 frontend bundle, package the backend serverless function, and assign a live production URL (e.g., `https://stocksaathi.vercel.app`).

> [!TIP]
> **Single Domain & No CORS Headaches**:
> Vercel's `vercel.json` automatically routes `/api/*` requests directly to `api/index.js` (which mounts the Express backend) and rewrites all client pages to `/index.html`. This ensures that direct page refreshes on `/pos`, `/inventory`, or `/overview` work out of the box without 404 errors.

---

### Alternative: Deploy via Vercel CLI

You can also deploy directly from your terminal using the Vercel CLI:

```bash
# 1. Install Vercel CLI globally (if not installed)
npm install -g vercel

# 2. Login to your Vercel account
vercel login

# 3. Deploy to production
vercel --prod
```

When prompted:
- Set up and deploy: **Yes**
- Which scope: *(Select your personal or team account)*
- Link to existing project: **No**
- Project name: `stocksaathi`
- In which directory is your code located: `./`

---

## 💻 Local Development Setup

To test or develop locally before deploying to Vercel:

### 1. Clone the Repository
```bash
git clone https://github.com/Vijay1822/Gnaniai.git
cd Gnaniai
```

### 2. Configure Backend
Create `backend/.env` with your database credentials:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/stocksaathi
JWT_SECRET=super_secret_local_dev_key_2026
```

Install and start the backend:
```bash
cd backend
npm install
node server.js
```
The backend starts at `http://localhost:5000`.

### 3. Configure Frontend
In a separate terminal window:
```bash
cd frontend
npm install
npm run dev
```
Open your browser at `http://localhost:5173`.

---

## 🎙️ AI Voice & Multilingual Kirana Commands

StockSaathi includes native support for multilingual voice interactions across Indian vernacular languages:

| Language | Example Voice Command | Action Executed |
| :--- | :--- | :--- |
| **Hinglish** | *"5 kg Ashirvaad atta aur 2 packet Tata Salt bill mein add karo"* | Adds products to current POS cart with auto-unit detection |
| **Hindi** | *"Maggi Noodles ka stock 50 packet badha do"* | Updates stock inventory in real time with an immutable ledger entry |
| **Telugu** | *"రమేష్ గారి ఖాతా ఎంత బ్యాలెన్స్ ఉంది?"* | Looks up customer credit balance and opens Khata ledger |
| **English** | *"Create invoice for supplier delivery 12 cases sunflower oil"* | Initiates supplier carton reconciliation & PO matching |

> [!NOTE]
> **Zero-Credential Store Mode**:
> If external AI keys (`GNANI_API_KEY` / `GROQ_API_KEY`) are not provided, the application runs fully in **Store Mode**. POS billing, barcode scanning, inventory tracking, Khata records, receipt printing, and browser-based Web Speech synthesis remain 100% operational.

---

## 🔒 Security & Best Practices

- **Zero Secrets Tracked**: All sensitive credentials, tokens, and database connection strings are managed strictly via environment variables.
- **Input Sanitization**: Database queries and payload mutations use Mongoose schema validation and strict type casting.
- **Auditable Ledger**: Financial totals and stock counts are computed directly from transactions with idempotent write protections.
- **Thermal Receipt Verification**: Receipt calculations, taxes, wholesale margins, and UPI QR payloads are verified before invoice closure.

---

## 📄 License & Attribution

Built for the **Gnani AI Hackathon 2026**. Designed for independent Indian retail businesses.  
All rights reserved © 2026 StockSaathi.
