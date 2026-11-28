# MediWise – AI-Powered Smart Healthcare Assistance Platform

MediWise is an enterprise-ready, patient-first full-stack healthcare platform designed to simplify hospital discovery, transparent healthcare cost estimation, multi-generational family and elderly healthcare management, and automated plain-language clinical report explanations using Google Gemini AI and OCR.

---

## Architecture Overview

```
                               ┌───────────────────────────────────────────────┐
                               │           Next.js 14 Frontend App             │
                               │   (React 18, TypeScript, Tailwind CSS)        │
                               └──────────────────────┬────────────────────────┘
                                                      │
                                                      │ REST APIs & JWT
                                                      ▼
                               ┌───────────────────────────────────────────────┐
                               │             Express.js Backend                │
                               │  (Node.js, Helmet, CORS, Rate-Limiting, Multer)│
                               └──┬───────────────────┬──────────────────────┬──┘
                                  │                   │                      │
                   SQL Queries    │                   │ OCR & GenAI          │ Private Storage
                   (Prepared)     ▼                   ▼                      ▼
                     ┌──────────────────┐    ┌──────────────────┐   ┌──────────────────┐
                     │ MySQL 8.0 Server │    │ Google Gemini AI │   │ Private Storage  │
                     │  (mediwise_db)   │    │  & Tesseract OCR │   │ (Medical Docs)   │
                     │    12 Tables     │    │  (@google/genai) │   │ (Outside Public) │
                     └──────────────────┘    └──────────────────┘   └──────────────────┘
```

---

## Core Modules & Capabilities

### 1. Smart Hospital Recommendation & Cost Estimation
* **Verified Hospital Directory:** Real hospital directory covering Bengaluru and Mysuru with zero fabricated ratings or reviews.
* **Transparent Healthcare Cost Estimator:** Interactive procedure calculator covering surgical fees, consultations, diagnostic estimates, and room rent (General, Private, Deluxe).
* **Multi-Hospital Comparison:** Side-by-side comparison across specialties, ICU availability, emergency 24/7 care, and cashless insurance.
* **Intelligent Recommendation Engine:** Recommends facilities within user budget constraints while identifying unverified pricing with clear contact guidance.

### 2. Family Healthcare & Senior Care Management
* **Centralized Family Profiles:** Multi-member tracking (Self, Parents, Children, Spouse) with automatic senior citizen detection (age 60+).
* **Senior-Friendly Accessibility Mode:** High-contrast typography, large touch targets, and text-to-speech voice reminders.
* **Appointment Scheduling Lifecycle:** Full appointment booking, doctor selection, time slot allocation, rescheduling, and cancellation.
* **Digital Prescription Vault:** Medication tracker with dosage, meal timings (Before/After Meals), frequency, and doctor follow-up dates.

### 3. Medical Report OCR & Gemini AI Analysis
* **Dual-Mode Document Ingestion:** Extracts text from digital PDFs using `pdf-parse` and scanned laboratory images via `tesseract.js`.
* **Structured Clinical Biomarker Extraction:** Parses clinical parameters (Fasting Sugar, Hemoglobin, Vitamin D3, HbA1c, etc.) into `Normal`, `Low`, `High`, or `Critical`.
* **Nutritional Guidance & Dietary Insights:** Identifies potential nutrient deficiencies and suggests whole-food dietary sources.
* **Safety First:** Includes doctor consultation questions and mandatory educational clinical disclaimers.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide Icons |
| **Backend** | Node.js, Express.js 5, Helmet, CORS, Cookie-Parser, Multer |
| **Database** | MySQL 8.0 (`mysql2` connection pool with prepared statements) |
| **AI & OCR** | Google Gemini AI (`@google/genai`), `pdf-parse`, `tesseract.js` |
| **Security** | JWT Authentication, Bcrypt Password Hashing, Parameterized SQL Queries |
| **Process Manager** | PM2 (`ecosystem.config.js`) |
| **Reverse Proxy** | Nginx (`nginx.conf.example`) with SSL / TLS |

---

## Getting Started

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher (v20 LTS recommended)
- **MySQL Server**: 8.0 or higher
- **Google Gemini API Key**: (Get one at [Google AI Studio](https://aistudio.google.com/))

### 2. Database Setup

1. Open your MySQL client and create the database:
   ```sql
   CREATE DATABASE IF NOT EXISTS mediwise_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Copy the backend environment configuration template:
   ```bash
   cp backend/.env.example backend/.env
   ```

3. Update `backend/.env` with your MySQL credentials:
   ```env
   PORT=5000
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=YourPasswordHere
   DB_NAME=mediwise_db
   JWT_SECRET=your_super_secret_jwt_key_here
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

4. Run the automated database setup to build the 12 normalized tables and seed real hospital records:
   ```bash
   npm run db:setup
   npm run db:test
   ```

### 3. Running Development Servers

Start the Express backend API (Port 5000):
```bash
npm run server
```

In a separate terminal, start the Next.js frontend (Port 3000):
```bash
npm run dev
```

Visit `http://localhost:3000` in your browser.

---

## Automated Verification & Test Suites

The platform includes 7 comprehensive automated test suites covering all functionality:

```bash
npm run db:test           # Database connectivity and 12-table schema audit
npm run auth:test         # Authentication, bcrypt hashing, JWT tokens (15 tests)
npm run hospitals:test    # Real hospital finder, city filters, recommendations (16 tests)
npm run family:test       # Family management, appointments, prescriptions (18 tests)
npm run reports:test      # Document OCR & Gemini AI clinical analysis (15 tests)
npm run integration:test  # End-to-end frontend-to-backend API integration (17 tests)
npm run security:test     # SQL injection defense, JWT tampering, IDOR isolation (17 tests)
```

**Total: 98 / 98 automated assertions passing (100% success rate)**

---

## Production Build & Deployment

Build the Next.js production bundle:
```bash
npm run build
```

Manage production processes with PM2:
```bash
pm2 start ecosystem.config.js
pm2 save
```

Configure Nginx reverse proxy using the provided template:
```bash
sudo cp nginx.conf.example /etc/nginx/sites-available/medwise.conf
sudo ln -s /etc/nginx/sites-available/medwise.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

Secure with free SSL:
```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

---

## Security & Privacy Compliance

- **No Plaintext Passwords:** User passwords hashed using Bcrypt with salt rounds = 10.
- **SQL Injection Defense:** All database queries strictly utilize parameterized prepared statements.
- **Strict Tenant Isolation:** IDOR safeguards ensure users can only access their own family records, appointments, and medical analyses.
- **Private Medical Document Storage:** Uploaded files are isolated in private disk directories outside public web routes.
- **Zero Fabricated Clinical or Pricing Data:** Initial facility listings are marked `pending` verification with explicit contact guidance.

---

## License

This project is licensed under the MIT License.
