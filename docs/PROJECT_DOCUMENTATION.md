# Smart Soil – Complete Project Documentation

## 1. Overview
**Smart Soil** is a full-stack Soil Testing Appointment & Soil Health Management Portal built with **React 19 + Vite**, **Node.js + Express 5**, and **PostgreSQL**. It connects **Farmers**, **Soil Testing Laboratories**, and **Administrators** across a verified end-to-end soil testing lifecycle.

## 2. Implemented Modules & Features
1. **Authentication & RBAC (`server/src/controllers/authController.js`, `server/src/middleware/authMiddleware.js`)**
   - Farmer registration, separate Laboratory partnership application with accreditation document upload (`multer` PDF/image validation), Login, Forgot/Reset password, and Logout.
   - Passwords hashed with `bcryptjs`; stateless JWT Bearer tokens; `authorizeRoles(...)` and `requireApprovedLab` middleware.
2. **Admin Dashboard (`client/src/pages/AdminDashboardPage.jsx`, `server/src/routes/portalRoutes.js`)**
   - Review pending laboratory applications, view accreditation documents, approve/reject/suspend laboratories, and record `audit_logs`.
3. **Farmer Dashboard (`client/src/pages/FarmerDashboardPage.jsx`, `server/src/controllers/farmerController.js`)**
   - Personal profile management, multi-farm CRUD (location, area in acres, soil type, irrigation, previous crop; safe archiving for linked farms), upcoming appointments, booking history, sample tracking summary, previous reports, and notifications.
4. **Laboratory Dashboard (`client/src/pages/LabDashboardPage.jsx`, `server/src/controllers/labController.js`)**
   - Laboratory registration details, editable profile, coordinates, available testing services, daily capacity, available weekdays/time slots/blocked dates, appointment accept/reject, sample management, testing history, and report publication (strictly locked for unapproved labs and isolated per `lab_id`).
5. **Soil-Testing Appointment Booking (`client/src/pages/BookSoilTestPage.jsx`, `server/src/controllers/appointmentController.js`)**
   - Search approved labs by location/service, inspect 14-day availability & slot counts, book/reschedule/cancel appointments.
   - Prevents overbooking via PostgreSQL `SELECT ... FOR UPDATE` row locking and prevents double-booking via partial unique index `idx_appointments_active_farm_slot`.
6. **QR-Based Sample Identification & Tracking (`server/src/controllers/sampleController.js`, `QrScannerModal.jsx`, `SampleLabelModal.jsx`, `SampleTimelineModal.jsx`)**
   - Unique `SMP-YYYY-XXXXXX` ID & PNG QR code generation (`qrcode`), printable sample labels, live camera/image/manual QR scanning (`jsqr`), and 6-stage timestamped `sample_status_history`.
7. **Laboratory Soil Test Result Entry (`ResultsReportModal.jsx`, `labController.js`)**
   - Required parameters (pH, EC, OC, N, P, K), micronutrients (S, Zn, Fe, B), and custom parameters with unit/range validation.
   - Incomplete draft saving (`draft`), review & verification (`verified`), staff attribution (`tested_by`, `verified_by`), `soil_result_history`, and finalized report publication.
8. **Digital Soil Report & PDF Generation (`server/src/services/reportService.js`, `reportController.js`, `ReportDetailModal.jsx`)**
   - Professional A4 PDF generation (`pdfkit`) with embedded QR code, farmer/farm/sample/lab/verification details, units, validated reference ranges, and parameter interpretations.
9. **Advanced Soil Health Analytics (`SoilAnalyticsTab.jsx`, `farmerController.js#getAnalytics`)**
   - Chart.js (`Bar` and `Line`) NPK, pH, OC, EC, and historical soil health graphs, previous-vs-current report comparison, and farm-wise report history.
10. **Smart Crop Recommendation (`server/src/services/cropRecommendationService.js`, `CropRecommendationTab.jsx`)**
    - Modular, expert-rule-based crop suitability scoring (Kharif/Rainy, Rabi/Winter, Zaid/Summer), soil-management suggestions, advisory disclaimers, and saved recommendations.
11. **Smart Fertilizer Calculator (`server/src/services/fertilizerCalculatorService.js`, `FertilizerCalculatorTab.jsx`)**
    - Configurable ICAR/SAU crop NPK baselines, area unit conversions (`acres`, `hectares`, `bigha`), commercial fertilizer product options (Urea, DAP, SSP, MOP), step-by-step calculation explanations, and saved calculation history.
12. **Multilingual Support (`LanguageContext.jsx`, `client/src/i18n/translations.js`)**
    - Full English (`en`), Kannada (`kn`), and Hindi (`hi`) UI & report status translations with `Noto Sans`, `Noto Sans Kannada`, and `Noto Sans Devanagari` Unicode fonts and `localStorage` persistence.
13. **Agricultural Assistance Chatbot & Voice Navigation (`chatbotService.js`, `ChatbotWidget.jsx`)**
    - English & Kannada Q&A, Web Speech API voice input & text-to-speech, voice/text portal navigation, pesticide/off-topic refusal fallbacks, and strict farmer-privacy isolation.
14. **Laboratory Maps & Multi-Channel Notifications (`LabsMap.jsx`, `notificationService.js`)**
    - Interactive Leaflet/OpenStreetMap lab map with directions, plus Website, Email (`nodemailer`), and SMS (Twilio REST API) notifications with `notification_logs` audit and graceful failure handling.

## 3. Security Controls Implemented
- **Password Hashing**: `bcryptjs` (cost factor 10).
- **Role-Based Access Control**: JWT authentication (`authenticateToken`), role checks (`authorizeRoles`), lab verification gate (`requireApprovedLab`), and strict row-level ownership filtering (`farmer_id`, `lab_id`, `user_id`).
- **Input Validation**: `express-validator` schemas on all write endpoints + PostgreSQL `CHECK` constraints.
- **File Upload Validation**: `multer` size and MIME/extension checks in `server/src/middleware/uploadMiddleware.js`.
- **Audit Logging & Error Handling**: `audit_logs` for admin lab decisions and lab report publications; centralized `errorHandler.js` preventing stack-trace leaks.
