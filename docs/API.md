# Backend REST API (OpenAPI 3.1)

Base path: `/v1` (except `/health`). Connects to a plain MySQL 8.4 instance configured exclusively via environment variables (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, or `DATABASE_URL`). All errors return `{ "error": { "code": string, "message": string, "details"?: object, "requestId": string } }`.

```yaml
openapi: 3.1.0
info:
  title: NutriTrack AI API
  version: 2.0.0
servers:
  - url: https://api.nutritrack.local
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
paths:
  /health:
    get:
      summary: Liveness & DB readiness probe
      responses:
        '200': { description: Healthy }
  /v1/auth/signup:
    post:
      summary: Create account, store Argon2id hash, send 6-digit email OTP
      responses:
        '201': { description: User created, verification required }
        '409': { description: Email already exists }
  /v1/auth/verify-email:
    post:
      summary: Verify email OTP (max 5 attempts, 10 min TTL) & issue tokens
      responses:
        '200': { description: Access + refresh tokens issued }
  /v1/auth/resend-otp:
    post:
      summary: Re-issue verification OTP (rate-limited)
      responses:
        '200': { description: OTP sent }
  /v1/auth/login:
    post:
      summary: Authenticate with email + password
      responses:
        '200': { description: Access + rotating refresh token }
        '401': { description: Invalid credentials }
  /v1/auth/forgot-password:
    post:
      summary: Request password reset OTP (always 200 to prevent enumeration)
      responses:
        '200': { description: If email exists, OTP issued }
  /v1/auth/reset-password:
    post:
      summary: Verify reset OTP, update Argon2id password, revoke all sessions
      responses:
        '200': { description: Password updated }
  /v1/auth/refresh:
    post:
      summary: Rotate refresh token with family reuse detection
      responses:
        '200': { description: New access + refresh tokens }
        '401': { description: Expired, revoked, or replayed token family }
  /v1/auth/logout:
    post:
      security: [{ bearerAuth: [] }]
      summary: Revoke current refresh token family
      responses:
        '204': { description: Logged out }
  /v1/sync/push:
    post:
      security: [{ bearerAuth: [] }]
      summary: Idempotent batch upsert/delete mutations via clientMutationId
      responses:
        '200': { description: Per-item accepted/conflict/rejected status + serverSeq }
  /v1/sync/pull:
    get:
      security: [{ bearerAuth: [] }]
      summary: Pull changed rows since monotonic cursor
      parameters:
        - { name: cursor, in: query, required: true, schema: { type: integer, minimum: 0 } }
        - {
            name: limit,
            in: query,
            required: false,
            schema: { type: integer, default: 200, maximum: 500 },
          }
      responses:
        '200': { description: Ordered changes, nextCursor, hasMore }
  /v1/account/export:
    get:
      security: [{ bearerAuth: [] }]
      summary: Export all user data as portable JSON
      responses:
        '200': { description: Complete user data archive }
  /v1/account:
    delete:
      security: [{ bearerAuth: [] }]
      summary: Permanently delete user account and cascade-purge all rows
      responses:
        '204': { description: Purged }
  /v1/feedback:
    post:
      security: [{ bearerAuth: [] }]
      summary: Submit user feedback
      responses:
        '201': { description: Feedback recorded }
```
