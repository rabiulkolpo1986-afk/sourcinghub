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
    if (request.method === "GET" && url.pathname === "/api/ebook/download") {
      if (!env.EBOOK_ORDERS || !env.EBOOK_FILES) return new Response("Download service is not configured.", { status: 503 });
      const token = String(url.searchParams.get("token") || "");
      if (!/^[a-f0-9]{48}$/.test(token)) return new Response("Invalid or expired download link.", { status: 403 });
      const grant = await env.EBOOK_ORDERS.get("download:" + token, "json");
      if (!grant || grant.expires < Date.now()) return new Response("Invalid or expired download link.", { status: 403 });
      const object = await env.EBOOK_FILES.get("ebooks/import-documentation-master-guide.pdf");
      if (!object) return new Response("Ebook file is not available yet.", { status: 404 });
      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set("content-type", "application/pdf");
      headers.set("content-disposition", 'attachment; filename="Sourcing-HUB-Import-Documentation-Master-Guide.pdf"');
      headers.set("cache-control", "private, no-store");
      return new Response(object.body, { headers });
    }

    if (!origin) return json({ error: "Origin not allowed" }, 403);
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);

    // Manual bKash ebook sales. Requires EBOOK_ORDERS (KV), EBOOK_FILES (private R2),
    // and EBOOK_ADMIN_TOKEN (Worker secret). The PDF must never be placed in public assets.
    if (url.pathname === "/api/ebook/order") {
      if (!env.EBOOK_ORDERS) return json({ error: "Ebook order storage is not configured." }, 503, origin);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400, origin); }
      const name = String(body.name || "").trim().slice(0, 120);
      const phone = String(body.phone || "").trim().slice(0, 30);
      const trx = String(body.trx || "").trim().replace(/\s+/g, "").slice(0, 40);
      const email = String(body.email || "").trim().slice(0, 160);
      if (!name || !phone || !trx || !/^[A-Za-z0-9]{6,40}$/.test(trx)) {
        return json({ error: "নাম, মোবাইল নম্বর এবং সঠিক Transaction ID দিন।" }, 400, origin);
      }
      // Reject a Transaction ID that has already been submitted for another order.
      const existingOrderId = await env.EBOOK_ORDERS.get("trx:" + trx);
      if (existingOrderId) return json({ error: "এই Transaction ID দিয়ে আগেই একটি অর্ডার জমা হয়েছে। প্রয়োজনে WhatsApp-এ যোগাযোগ করুন।" }, 409, origin);
      const id = "SH-" + crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
      const record = { id, name, phone, trx_id: trx, email, amount: 199, currency: "BDT",
        status: "pending", created_at: new Date().toISOString(), source: "ebook-page" };
      await env.EBOOK_ORDERS.put("trx:" + trx, id, { expirationTtl: 60 * 60 * 24 * 120 });
      await env.EBOOK_ORDERS.put("order:" + id, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 120 });
      return json({ ok: true, order_id: id, message: "Order submitted for manual payment verification." }, 201, origin);
    }

    if (url.pathname === "/api/ebook/admin") {
      if (!env.EBOOK_ORDERS || !env.EBOOK_ADMIN_TOKEN) return json({ error: "Ebook admin is not configured." }, 503, origin);
      if (request.headers.get("X-Admin-Token") !== env.EBOOK_ADMIN_TOKEN) return json({ error: "Unauthorized." }, 401, origin);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400, origin); }
      if (body.action === "list") {
        const keys = await env.EBOOK_ORDERS.list({ prefix: "order:", limit: 100 });
        const orders = [];
        for (const key of keys.keys) {
          const value = await env.EBOOK_ORDERS.get(key.name, "json");
          if (value) orders.push(value);
        }
        orders.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
        return json({ ok: true, orders }, 200, origin);
      }
      if (body.action === "approve") {
        if (!env.EBOOK_FILES) return json({ error: "Private ebook storage is not configured." }, 503, origin);
        const id = String(body.order_id || "");
        if (!/^SH-[A-F0-9]{12}$/.test(id)) return json({ error: "Invalid order ID." }, 400, origin);
        const key = "order:" + id;
        const order = await env.EBOOK_ORDERS.get(key, "json");
        if (!order) return json({ error: "Order not found." }, 404, origin);
        if (order.status === "approved" && order.download_path) return json({ ok: true, download_path: order.download_path }, 200, origin);
        const token = Array.from(crypto.getRandomValues(new Uint8Array(24)), x => x.toString(16).padStart(2, "0")).join("");
        const expires = Date.now() + 48 * 60 * 60 * 1000;
        await env.EBOOK_ORDERS.put("download:" + token, JSON.stringify({ order_id: id, expires }), { expirationTtl: 48 * 60 * 60 });
        order.status = "approved";
        order.approved_at = new Date().toISOString();
        order.download_path = "/api/ebook/download?token=" + token;
        await env.EBOOK_ORDERS.put(key, JSON.stringify(order), { expirationTtl: 60 * 60 * 24 * 120 });
        return json({ ok: true, download_path: order.download_path }, 200, origin);
      }
      return json({ error: "Unknown admin action." }, 400, origin);
    }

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