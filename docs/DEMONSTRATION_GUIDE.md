# Smart Soil – Project Demonstration Guide

1. **Public Portal & Multilingual Switch (1 min)**
   - Open `http://localhost:5173/`. Switch language in the navbar between **English**, **ಕನ್ನಡ**, and **हिन्दी**.
   - Open **Laboratories** (`/labs`) to demonstrate location filtering, the interactive Leaflet map, and **Directions**.
2. **Farmer Workflow (3 min)**
   - Sign in as `ramesh.farmer@smartsoil.org` (`Password@123`).
   - Show summary cards, add/edit a farm under **My Farms**, and book a soil test on `/book-test` showing real-time slot capacity.
   - Show **Soil Analytics** (Chart.js graphs), **Crop Advisor** (rule-based recommendations + disclaimer), and **Fertilizer Calculator** (unit conversion + step-by-step math).
   - Open **Soil Reports → View Details** and click **Download PDF** to show the generated PDFKit report with embedded QR code.
3. **Laboratory & QR Workflow (3 min)**
   - Sign in as `contact@greenleaflab.org` (`Password@123`).
   - Accept the new booking under **Appointment Requests**.
   - Generate a Sample QR code, open **Print Label**, then open **Scan Sample QR** to update sample status across the 6 stages.
   - Open **Results & Report**, save a draft, verify all 6 parameters, and publish the finalized report.
4. **Admin & Chatbot Demo (2 min)**
   - Sign in as `admin@smartsoil.org` to show pending lab review (`info@agricarelab.org`).
   - Open the bottom-right **Soil Assistant** widget, ask about Soil pH in English and Kannada, test voice input/TTS, and demonstrate safe refusal on pesticide dosage questions.
5. **Automated Test Verification (1 min)**
   - Run `npm test --prefix server` and `node client/tests/i18n.test.mjs` to show all 12 backend suites and multilingual checks passing against PostgreSQL.
