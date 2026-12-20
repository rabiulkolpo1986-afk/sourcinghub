# Sourcing HUB AI Agent — Phase 1 Lead Database

## Current scope
This folder contains the Google Apps Script receiver for website enquiries. It writes validated leads into a Google Sheet and initializes a Leads tab with a standard schema.

## Deploy the Google Sheet endpoint
1. Sign in to the Google account that should own the Sourcing HUB lead database.
2. Open https://script.google.com/ and create a **New project** named `Sourcing HUB Lead Capture`.
3. Replace the editor contents with `Code.gs` from this folder.
4. Save, then select **Deploy → New deployment → Web app**.
5. Set **Execute as: Me** and **Who has access: Anyone**. Deploy and complete Google's authorization.
6. Copy the Web app URL ending in `/exec`. Keep it private until it is connected to the website.
7. Open the URL in a browser. It should return a JSON health response. On first valid submission, the script creates a spreadsheet called **Sourcing HUB — Lead Database** in the deploying Google account, with a **Leads** tab.

## Lead columns
Lead ID, Submitted At, Name, Company, Email, Phone, Country, Service Category, Product / Requirement, Quantity, Target Date, Details, Source, Status, Priority, Owner Notes.

Default status is **New**. Update status manually to Contacted, Qualified, Quotation, Negotiation, Won, or Lost as work progresses.

## Important deployment/security notes
- The public Web App endpoint is intentionally a simple intake endpoint. Add a Cloudflare Worker proxy with a server-side secret, origin controls and rate limiting before production use if spam becomes a concern.
- Do not place OpenAI API keys, Google credentials, or other private secrets in website JavaScript or this repository.
- The Apps Script endpoint is not yet connected to the live website. Do not change the Cloudflare production deployment until the endpoint has been deployed and tested.
- This first version does not send email/WhatsApp notifications and does not use an AI model. Those are Phase 1 follow-on tasks after the sheet endpoint is confirmed.

## Test payload
Send a POST request with JSON:
```json
{
  "name": "Test User",
  "company": "Example Importer",
  "email": "test@example.com",
  "phone": "+8801XXXXXXXXX",
  "category": "Global Sourcing",
  "product": "Ceramic raw material",
  "quantity": "20 MT",
  "details": "Test lead — please delete after verification.",
  "source": "Website",
  "website": ""
}
```
Expected response: `ok: true` with a generated lead ID. Delete the test row afterwards.
