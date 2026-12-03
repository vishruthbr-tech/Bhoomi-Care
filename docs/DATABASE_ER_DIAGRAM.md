# Smart Soil – Database Entity-Relationship (ER) Diagram

All 16 PostgreSQL tables defined in `server/database/schema.sql`:

```mermaid
erDiagram
    users ||--o| farmers : "1:1 (role=farmer)"
    users ||--o| laboratories : "1:1 (role=lab)"
    users ||--o{ notifications : "receives"
    users ||--o{ notification_logs : "delivery logs"
    users ||--o{ audit_logs : "actor"
    users ||--o{ password_reset_tokens : "requests"

    farmers ||--o{ farms : "owns 1:N"
    farmers ||--o{ appointments : "books 1:N"
    farmers ||--o{ saved_crop_recommendations : "saves 1:N"
    farmers ||--o{ fertilizer_calculations : "saves 1:N"

    farms ||--o{ appointments : "tested in 1:N"
    farms ||--o{ soil_reports : "has 1:N"

    laboratories ||--o{ appointments : "assigned 1:N"
    laboratories ||--o{ soil_reports : "publishes 1:N"

    appointments ||--o| soil_samples : "1:1 sample"
    appointments ||--o| soil_reports : "1:1 report"

    soil_samples ||--o| soil_results : "1:1 measurements"
    soil_samples ||--o{ sample_status_history : "1:N timestamps"

    soil_results ||--o| soil_reports : "1:1 published"
    soil_results ||--o{ soil_result_history : "1:N drafts/verify"

    soil_reports ||--o{ crop_recommendations : "1:N"
    soil_reports ||--o{ fertilizer_guidelines : "1:N"
```
