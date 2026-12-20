# Sourcing HUB AI Agent — Phase 1 API scaffold

This repository scaffold provides a Cloudflare Worker API for the first Sourcing HUB assistant integration.

## Current scope
- `GET /api/health`: health check.
- `POST /api/chat`: OpenAI Responses API-backed assistant with Sourcing HUB guardrails.
- `POST /api/leads`: consent-based lead intake into Cloudflare KV.
- No supplier award, purchase order, price commitment, payment or other commercial action is automated.

## Required Cloudflare configuration
1. Create a Worker and connect this repository (or deploy with Wrangler).
2. Set secret `OPENAI_API_KEY` in Worker settings. Never place it in source code.
3. Optionally set `OPENAI_MODEL` as a Worker variable (default: `gpt-4.1-mini`).
4. Create a Cloudflare KV namespace and bind it to the Worker as `LEADS`.
5. Add the exact production website origin to `ALLOWED_ORIGINS` in `worker.js`.
6. Deploy and test `/api/health`, then chat and lead intake.

## Important
This is an API scaffold, not a live or deployed agent. The website UI has not yet been modified.
Do not publish the lead form until the privacy notice, retention policy, access controls and KV binding
have been reviewed. Add rate limiting / abuse protection before public launch. Restrict CORS to the
confirmed production hostname.

## Existing website audit
The supplied ZIP contains a static HTML/CSS website, GA4 tracking and a client-side enquiry builder
that opens email or WhatsApp. It does not currently submit enquiries to a backend database.
