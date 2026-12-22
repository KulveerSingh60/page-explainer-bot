const MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";

function stripHtml(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Send a POST request with JSON." }), {
        status: 405,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }

    try {
      const body = await request.json();

      // Mode 1: URL Fetcher for Mobile Web App
      if (body && body.action === "fetch_url") {
        let targetUrl = String(body.url || "").trim();
        if (!targetUrl) {
          return new Response(JSON.stringify({ error: "Missing URL." }), {
            status: 400,
            headers: { "Content-Type": "application/json", ...corsHeaders }
          });
        }
        if (!/^https?:\/\//i.test(targetUrl)) {
          targetUrl = "https://" + targetUrl;
        }
        const res = await fetch(targetUrl, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; PageExplainerBot/1.0)" }
        });
        if (!res.ok) {
          return new Response(
            JSON.stringify({ error: `Site returned HTTP ${res.status}. Paste the text manually instead.` }),
            { status: 502, headers: { "Content-Type": "application/json", ...corsHeaders } }
          );
        }
        const html = await res.text();
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const title = titleMatch ? stripHtml(titleMatch[1]).slice(0, 140) : targetUrl;
        const text = stripHtml(html).slice(0, 12000);
        return new Response(JSON.stringify({ ok: true, title, url: targetUrl, text }), {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders }
        });
      }

      // Mode 2: AI Explanation Chat
      const prompt = body && body.prompt ? String(body.prompt) : "";
      const title = body && body.title ? String(body.title) : "Unknown";
      const url = body && body.url ? String(body.url) : "Unknown";
      const language = body && body.language ? String(body.language) : "English";
      const pageText =
        body && typeof body.pageText === "string" ? body.pageText.slice(0, 12000) : "";
      const rawHistory = Array.isArray(body && body.history) ? body.history : [];

      if (!prompt.trim()) {
        return new Response(JSON.stringify({ error: "Missing prompt." }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders }
        });
      }

      const systemContent =
        "You are a helpful assistant that explains and answers questions about web page content clearly, thoroughly, and concisely. " +
        "Respond in " + language + ". " +
        "Keep exact English technical terms where helpful for exams. Always finish your final point cleanly.";

      const messages = [{ role: "system", content: systemContent }];

      if (pageText) {
        messages.push({
          role: "user",
          content:
            "Reference context:\nTitle: " + title + "\nURL: " + url + "\n\nContent:\n" + pageText
        });
        messages.push({
          role: "assistant",
          content: "Got it. Ready to answer in " + language + "."
        });
      }

      rawHistory.slice(-6).forEach((item) => {
        if (
          item &&
          (item.role === "user" || item.role === "assistant") &&
          typeof item.content === "string" &&
          item.content.trim()
        ) {
          messages.push({ role: item.role, content: item.content.slice(0, 4000) });
        }
      });

      messages.push({ role: "user", content: prompt });

      if (!env || !env.AI || typeof env.AI.run !== "function") {
        return new Response(
          JSON.stringify({ error: "Workers AI binding 'AI' is missing." }),
          { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      const aiResponse = await env.AI.run(MODEL, {
        max_tokens: 1536,
        messages
      });

      const reply =
        (aiResponse && aiResponse.response) ||
        (aiResponse && aiResponse.result && aiResponse.result.response) ||
        (aiResponse && aiResponse.output_text) ||
        (aiResponse &&
          aiResponse.choices &&
          aiResponse.choices[0] &&
          aiResponse.choices[0].message &&
          aiResponse.choices[0].message.content) ||
        JSON.stringify(aiResponse);

      return new Response(JSON.stringify({ reply }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: (err && err.message) || "Worker error." }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }
  }
};
