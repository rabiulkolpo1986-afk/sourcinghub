# Sourcing HUB — Google Sheets Lead Database (Phase 1)

## Purpose
This folder contains the Google Apps Script receiver for website enquiries. It validates the submitted fields and writes each accepted enquiry to a Google Sheet named **Sourcing HUB — Lead Database**, in a tab named **Leads**.

## Current website-source integration
The current repository version of `index.html` contains a POST integration to the Apps Script Web App endpoint. It sends these fields: name, company, email, phone, country, category, product, quantity, targetDate, details, source and website (honeypot). The browser uses `mode: no-cors`, so client-side code cannot inspect the Apps Script JSON response. Verify a submission by checking the Google Sheet for a new row.

This describes the repository source. It does not prove that the latest source has been deployed to the public Cloudflare website.

## Sheet columns
Lead ID, Submitted At, Name, Company, Email, Phone, Country, Service Category, Product / Requirement, Quantity, Target Date, Details, Source, Status, Priority, Owner Notes.

New leads receive status **New** and priority **Unreviewed**. The owner can later update status to Contacted, Qualified, Quotation, Negotiation, Won or Lost.

## Apps Script deployment
The Web App should execute as the owning Google account. Its access policy must allow the website backend to submit enquiries. Keep the deployment URL out of public documentation where practical; never put Google credentials or OpenAI keys in website JavaScript or source control.

## Security and operations
- The receiver includes basic field validation, a honeypot field and a script lock to reduce accidental duplicate write collisions.
- A public Apps Script endpoint can still receive spam. Add server-side abuse controls / a protected proxy before expanding public traffic.
- Review the privacy notice, data access, retention period and deletion process before collecting real customer data.
- The Worker `/api/leads` route currently writes to Cloudflare KV and is a separate implementation. Do not treat it as connected to this Google Sheet.
- This endpoint does not send email/WhatsApp notifications and does not invoke an AI model.

## Health check
A GET request to the deployed Web App should return JSON identifying the Sourcing HUB Lead API. A valid POST should return `ok: true` and a generated lead ID. Because the website uses `no-cors`, verify the saved row in Sheets rather than relying only on the browser message.
