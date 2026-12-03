# Smart Soil – System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Frontend (React 19 + Vite + Chart.js + Leaflet)"]
        UI["Pages: Home, Labs Map, Book Test, Farmer/Lab/Admin Dashboards"]
        I18N["LanguageContext (EN / KN / HI + Unicode Noto Fonts)"]
        CHAT["ChatbotWidget (Web Speech API Voice + TTS + Navigation)"]
        API["Axios Client (JWT Bearer Interceptor)"]
        UI --> I18N
        UI --> CHAT
        UI --> API
    end

    subgraph Server["Backend API (Node.js + Express 5)"]
        AUTH["Auth & RBAC Middleware (JWT + bcryptjs + requireApprovedLab)"]
        CTRL["Controllers: Auth, Farmer, Lab, Appointment, Sample QR, Report, Analytics, Recommendation, Fertilizer, Chatbot"]
        SVC["Services: reportService (PDFKit + QRCode), cropRecommendationService, fertilizerCalculatorService, chatbotService, notificationService"]
        API --> AUTH --> CTRL --> SVC
    end

    subgraph Data["Persistence & External Providers"]
        PG[("PostgreSQL (16 Tables, Row Locks FOR UPDATE, Partial Unique Indexes)")]
        FS["Local Uploads (/uploads for Lab Accreditation Docs)"]
        SMTP["External Email (Nodemailer SMTP - Optional Env Vars)"]
        SMS["External SMS (Twilio REST API - Optional Env Vars)"]
        OSM["OpenStreetMap / Google Maps Directions"]
    end

    CTRL --> PG
    SVC --> PG
    CTRL --> FS
    SVC --> SMTP
    SVC --> SMS
    UI --> OSM
```
