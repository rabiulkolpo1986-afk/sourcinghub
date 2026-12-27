# Sourcing HUB — Phase 1

This repository contains the Sourcing HUB website source, the Google Sheets lead-capture integration, and a separate Cloudflare Worker API scaffold for the AI assistant.

## Current components

- Static website: `index.html`, `tools.html`, `blog/`, CSS and image assets. The homepage source now includes a Bengali/English AI chat interface that sends questions to the same-origin `/api/chat` endpoint.
- Website lead capture: the current `index.html` source posts enquiry JSON to the Google Apps Script Web App endpoint and is designed to write leads into the Google Sheet.
- Google Apps Script receiver: `phase1/google-apps-script/Code.gs`; creates/uses the `Leads` sheet and records lead status.
- AI API scaffold: `worker.js`; provides `GET /api/health`, `POST /api/chat` (OpenAI Responses API) and `POST /api/leads` (Cloudflare KV).

## Cloudflare Worker configuration

- `wrangler.jsonc` configures the existing Worker entry point and binds the repository's root static site as `ASSETS`.
- `.assetsignore` prevents repository documentation, GitHub workflow files, and the server-side Apps Script folder from being uploaded as public website assets.
- Only `/api/*` requests are routed through the Worker first; normal website files remain static assets.
- The chat endpoint requires the Cloudflare Worker secret `OPENAI_API_KEY`. `OPENAI_MODEL` is optional and defaults in code to `gpt-4.1-mini`.
- The separate Worker `/api/leads` endpoint additionally requires a KV namespace binding named `LEADS`; the public website enquiry form still uses Google Apps Script and Google Sheets.
- This repository configuration is prepared on `staging` only. A successful GitHub validation does not prove Cloudflare has deployed a preview or that its secrets and KV bindings are configured.

## Important architecture distinction

The website's current enquiry form submits directly to Google Apps Script. The Worker `/api/leads` route is a separate Cloudflare KV implementation; it is not the same database and is not currently the website form's destination. Keep Google Sheets as the Phase 1 lead system of record unless a deliberate migration is approved.

The website form currently uses browser `fetch` with `mode: no-cors`. The browser therefore cannot read the Apps Script response. A success message in the page is not proof that a row was saved; confirm receipt in the Google Sheet.

## Deployment and safety

- The AI Worker is a scaffold, not a verified live service. The chat interface is present in the staging homepage source, but it will not answer until the Worker API is correctly deployed and configured.
- The Worker now forwards non-API requests to the Cloudflare Static Assets binding named `ASSETS`; without that binding it returns HTTP 503 for website routes. Configure the correct public asset directory and `ASSETS` binding before deployment. Do not point the asset directory at the repository root without reviewing which project files would become publicly accessible.
- Do not deploy the Worker over the website until static asset serving, routing, secrets, bindings and preview tests are configured.
- Required AI secret: `OPENAI_API_KEY` (Worker secret; never commit it).
- Optional model variable: `OPENAI_MODEL` (defaults to `gpt-4.1-mini`).
- The current Worker lead route additionally expects a KV namespace binding named `LEADS`; it is not the Google Sheets integration.
- Add rate limiting, abuse controls, privacy notice and retention review before public AI/lead API launch.
- Supplier selection, final quotations, HS-code/duty conclusions, purchase orders, payments and binding commercial commitments require human approval.

## Branch policy

Use `staging` for development and preview checks. Do not merge to `main` or change the production deployment without explicit approval and successful verification.
