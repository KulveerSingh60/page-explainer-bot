const MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";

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
      return new Response(
        JSON.stringify({ error: "Send a POST request with JSON." }),
        {
          status: 405,
          headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders)
        }
      );
    }

    try {
      const body = await request.json();
      const prompt = body && body.prompt ? String(body.prompt) : "";
      const title = body && body.title ? String(body.title) : "Unknown";
      const url = body && body.url ? String(body.url) : "Unknown";
      const language = body && body.language ? String(body.language) : "English";
      const pageText =
        body && typeof body.pageText === "string"
          ? body.pageText.slice(0, 12000)
          : "";
      const rawHistory = Array.isArray(body && body.history) ? body.history : [];

      if (!prompt.trim()) {
        return new Response(
          JSON.stringify({ error: "Missing prompt." }),
          {
            status: 400,
            headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders)
          }
        );
      }

      const systemContent =
        "You are a helpful assistant that explains and answers questions about web page content clearly, thoroughly, and concisely. " +
        "Respond in " + language + ". " +
        "Always finish your final point or sentence cleanly.";

      const messages = [{ role: "system", content: systemContent }];

      if (pageText) {
        messages.push({
          role: "user",
          content:
            "Reference context for this conversation:\n" +
            "Page Title: " + title + "\n" +
            "Page URL: " + url + "\n\n" +
            "Content:\n" + pageText
        });
        messages.push({
          role: "assistant",
          content: "Got it. I have read the provided page context and am ready to answer your questions in " + language + "."
        });
      }

      rawHistory.slice(-6).forEach(function (item) {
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

      const aiResponse = await env.AI.run(MODEL, {
        max_tokens: 1536,
        messages: messages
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

      return new Response(
        JSON.stringify({ reply: reply }),
        {
          status: 200,
          headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders)
        }
      );
    } catch (err) {
      return new Response(
        JSON.stringify({ error: (err && err.message) || "Worker error." }),
        {
          status: 500,
          headers: Object.assign({ "Content-Type": "application/json" }, corsHeaders)
        }
      );
    }
  }
};
