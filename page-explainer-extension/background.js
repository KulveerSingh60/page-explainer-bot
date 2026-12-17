const WORKER_URL = "https://page-explainer-bot.kingksd999.workers.dev";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "EXPLAIN_PAGE") return;

  (async () => {
    try {
      const res = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: message.prompt,
          title: message.title,
          url: message.url,
          pageText: message.pageText,
          history: message.history || [],
          language: message.language || "English"
        })
      });

      const rawText = await res.text();
      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        sendResponse({
          ok: false,
          error: `Non-JSON response (HTTP ${res.status}): ${rawText.slice(0, 180)}`
        });
        return;
      }

      if (!res.ok) {
        sendResponse({
          ok: false,
          error: data.error || `HTTP ${res.status}`
        });
        return;
      }

      sendResponse({
        ok: true,
        reply: data.reply || data.error || "No response from worker."
      });
    } catch (err) {
      sendResponse({
        ok: false,
        error: err?.message || "Background fetch failed."
      });
    }
  })();

  return true;
});