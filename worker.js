const ALLOWED_ORIGINS = new Set([
  "https://sourcinghub.sourchinghub.workers.dev",
  "https://sourcinghub.sourcinghub.workers.dev",
  "https://sourcinghub-staging.sourcinghub.workers.dev"
]);

const SYSTEM_PROMPT = `You are the Sourcing HUB assistant for Bangladesh importers and procurement professionals.
Help with import operations, procurement, global sourcing, supplier qualification and documentation.
Be concise, practical and evidence-aware. Never invent supplier quotations, freight, HS codes, duty rates,
regulatory requirements, savings, shipment facts or legal conclusions. Clearly label assumptions.
For Bangladesh customs, tax, banking and regulatory decisions, explain that current official rules and
qualified local review are required. Do not approve suppliers, commit prices, issue purchase orders,
promise delivery, or make financial commitments. Escalate those decisions to the Sourcing HUB owner.
Collect only information needed to answer an enquiry. Do not request passwords, OTPs or sensitive IDs.`;

function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": origin || "https://sourcinghub.sourchinghub.workers.dev",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "Content-Type"
    }
  });
}

function getOrigin(request) {
  const origin = request.headers.get("Origin") || "";
  return ALLOWED_ORIGINS.has(origin) ? origin : "";
}

export default {
  async fetch(request, env) {
    const origin = getOrigin(request);
    if (request.method === "OPTIONS") {
      if (!origin) return new Response(null, { status: 403 });
      return new Response(null, { headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "Content-Type",
        "access-control-max-age": "86400"
      }});
    }

    const url = new URL(request.url);

    // Serve the existing static website when a Cloudflare Static Assets binding is configured.
    // API routes remain handled by this Worker; do not deploy until the ASSETS binding is verified.
    if (!url.pathname.startsWith("/api/")) {
      if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
        return env.ASSETS.fetch(request);
      }
      return json({ error: "Static assets binding is not configured." }, 503);
    }

    if (request.method === "GET" && url.pathname === "/api/health") {
      return json({ ok: true, service: "Sourcing HUB AI Agent API", version: "0.1.0" }, 200, origin);
    }
    if (!origin) return json({ error: "Origin not allowed" }, 403);
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

    if (url.pathname === "/api/chat") {
      if (!env.OPENAI_API_KEY) return json({ error: "AI service is not configured yet." }, 503, origin);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400, origin); }
      const message = String(body.message || "").trim();
      if (!message || message.length > 4000) return json({ error: "Message must be 1–4000 characters." }, 400, origin);

      const upstream = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Authorization": "Bearer " + env.OPENAI_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env.OPENAI_MODEL || "gpt-4.1-mini",
          instructions: SYSTEM_PROMPT,
          input: message,
          max_output_tokens: 700
        })
      });
      const result = await upstream.json();
      if (!upstream.ok) {
        const providerError = result && result.error ? result.error : {};
        return json({ error: "AI provider request failed.", provider_status: upstream.status,
          provider_code: typeof providerError.code === "string" ? providerError.code : null,
          provider_type: typeof providerError.type === "string" ? providerError.type : null }, 502, origin);
      }
      const answer = (result.output || []).flatMap(x => x.content || []).filter(x => x.type === "output_text").map(x => x.text).join("\n");
      return json({ answer: answer || "I could not prepare a response. Please try again." }, 200, origin);
    }

    if (url.pathname === "/api/leads") {
      if (!env.LEADS) return json({ error: "Lead storage is not configured yet." }, 503, origin);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400, origin); }
      const name = String(body.name || "").trim().slice(0, 120);
      const contact = String(body.email || body.phone || "").trim().slice(0, 160);
      const details = String(body.details || "").trim().slice(0, 3000);
      const consent = body.consent === true;
      if (!name || !contact || !details || !consent) return json({ error: "Name, contact, details and consent are required." }, 400, origin);
      const id = crypto.randomUUID();
      const record = { id, name, contact, company: String(body.company || "").trim().slice(0, 160),
        category: String(body.category || "").trim().slice(0, 120), details, created_at: new Date().toISOString(),
        status: "new", source: "website" };
      await env.LEADS.put("lead:" + id, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 365 });
      return json({ ok: true, lead_id: id, message: "Your enquiry has been received. The Sourcing HUB team will review it." }, 201, origin);
    }

    return json({ error: "Not found" }, 404, origin);
  }
};