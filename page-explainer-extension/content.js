(() => {
  const HOST_ID = "uct-ext-explain-host";
  if (document.getElementById(HOST_ID)) return;

  const STORAGE_KEY = "uct_chat_" + location.origin + location.pathname;
  let chatHistory = [];
  let savedLang = "English";
  let useSelection = false;

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.style.cssText =
    "display:block!important;visibility:visible!important;opacity:1!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;font-family:system-ui,sans-serif;";
  (document.body || document.documentElement).appendChild(host);

  const sh = host.attachShadow({ mode: "open" });

  const fab = document.createElement("button");
  fab.type = "button";
  fab.textContent = "🤖";
  fab.title = "Page Explainer Bot (Alt + E)";
  fab.style.cssText =
    "display:flex!important;visibility:visible!important;opacity:1!important;position:fixed!important;bottom:20px!important;left:20px!important;width:50px!important;height:50px!important;border-radius:50%!important;border:1px solid #38bdf8!important;background:#0b192c!important;color:#38bdf8!important;font-size:22px!important;cursor:pointer!important;box-shadow:0 8px 24px rgba(0,0,0,.5)!important;align-items:center!important;justify-content:center!important;pointer-events:auto!important;z-index:2147483647!important;";

  const box = document.createElement("div");
  box.style.cssText =
    "display:none;visibility:visible!important;opacity:1!important;position:fixed!important;bottom:80px!important;left:20px!important;width:375px!important;max-width:calc(100vw - 24px)!important;height:490px!important;max-height:calc(100vh - 104px)!important;background:#091322!important;color:#e6f1ff!important;border:1px solid #38bdf8!important;border-radius:14px!important;box-shadow:0 16px 40px rgba(0,0,0,.65)!important;flex-direction:column!important;overflow:hidden!important;pointer-events:auto!important;z-index:2147483647!important;";

  // Header (Draggable)
  const hdr = document.createElement("div");
  hdr.style.cssText =
    "background:#0d1f38;padding:9px 10px;display:flex;justify-content:space-between;align-items:center;gap:6px;border-bottom:1px solid rgba(56,189,248,.25);font-weight:700;font-size:12px;cursor:grab;user-select:none;";

  const ttl = document.createElement("span");
  ttl.textContent = "☁️ Explainer Bot";

  const hdrBtns = document.createElement("div");
  hdrBtns.style.cssText = "display:flex;align-items:center;gap:5px;";

  const ctrlStyle =
    "background:#132844;color:#7dd3fc;border:1px solid rgba(56,189,248,.3);border-radius:6px;padding:3px 6px;font-size:11px;font-weight:600;cursor:pointer;outline:none;";

  const langSel = document.createElement("select");
  langSel.title = "Response language";
  langSel.style.cssText = ctrlStyle;
  ["English", "Punjabi", "Hindi"].forEach((lang) => {
    const opt = document.createElement("option");
    opt.value = lang;
    opt.textContent = lang === "Punjabi" ? "ਪੰਜਾਬੀ" : lang === "Hindi" ? "हिन्दी" : "EN";
    langSel.appendChild(opt);
  });
  langSel.onchange = () => {
    savedLang = langSel.value;
    saveState();
  };

  const clrBtn = document.createElement("button");
  clrBtn.type = "button";
  clrBtn.textContent = "Clear";
  clrBtn.title = "Clear saved chat for this page";
  clrBtn.style.cssText = ctrlStyle;

  const cls = document.createElement("button");
  cls.type = "button";
  cls.textContent = "✕";
  cls.title = "Close (Alt + E)";
  cls.style.cssText = ctrlStyle;

  hdrBtns.append(langSel, clrBtn, cls);
  hdr.append(ttl, hdrBtns);

  // Messages area
  const msgs = document.createElement("div");
  msgs.style.cssText =
    "flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px;font-size:12px;";

  // Mode bar (Full Page vs Selected Text) + Quick-Action chips
  const toolsBar = document.createElement("div");
  toolsBar.style.cssText =
    "display:flex;flex-direction:column;gap:5px;padding:6px 8px;border-top:1px solid rgba(56,189,248,.16);background:#0a1526;";

  const modeRow = document.createElement("div");
  modeRow.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10px;color:#94a3b8;";

  const modeBtn = document.createElement("button");
  modeBtn.type = "button";
  modeBtn.style.cssText =
    "background:#10243e;color:#5eead4;border:1px solid rgba(45,212,191,.3);border-radius:999px;padding:2px 8px;font-size:10px;font-weight:600;cursor:pointer;";

  const modeHint = document.createElement("span");
  modeHint.textContent = "Alt + E to toggle";

  function updateModeUI() {
    const selLen = (window.getSelection?.().toString() || "").trim().length;
    if (useSelection) {
      modeBtn.textContent = selLen ? `✂️ Selection (${selLen} chars)` : "✂️ Selection (highlight text)";
      modeBtn.style.color = "#fbbf24";
    } else {
      modeBtn.textContent = "📄 Full Page Mode";
      modeBtn.style.color = "#5eead4";
    }
  }
  modeBtn.onclick = () => {
    useSelection = !useSelection;
    updateModeUI();
  };
  document.addEventListener("selectionchange", updateModeUI);
  updateModeUI();

  modeRow.append(modeBtn, modeHint);

  const chipRow = document.createElement("div");
  chipRow.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;";

  const presets = [
    { label: "Summarize", prompt: "Summarize this in 3-5 clear bullet points." },
    { label: "Explain Simply", prompt: "Explain this simply like I am a beginner." },
    { label: "Key Terms", prompt: "List and briefly define the key terms from this content." },
    { label: "Takeaways", prompt: "What are the main takeaways or action items here?" }
  ];

  presets.forEach((p) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = p.label;
    chip.style.cssText =
      "background:#132844;color:#bae6fd;border:1px solid rgba(56,189,248,.28);border-radius:999px;padding:3px 8px;font-size:10px;font-weight:600;cursor:pointer;";
    chip.onclick = () => askBot(p.prompt);
    chipRow.appendChild(chip);
  });

  toolsBar.append(modeRow, chipRow);

  // Input form
  const form = document.createElement("div");
  form.style.cssText =
    "display:flex;gap:6px;padding:8px;border-top:1px solid rgba(56,189,248,.2);background:#0b1626;";

  const inp = document.createElement("input");
  inp.id = "uct-ext-inp";
  inp.name = "uct-ext-inp";
  inp.placeholder = "Ask anything or follow up...";
  inp.style.cssText =
    "flex:1;background:#07101d;color:#f1f5f9;border:1px solid rgba(56,189,248,.3);border-radius:8px;padding:7px 9px;font-size:12px;outline:none;";

  const snd = document.createElement("button");
  snd.type = "button";
  snd.textContent = "Ask";
  snd.style.cssText =
    "background:#0284c7;color:#fff;border:none;border-radius:8px;padding:7px 11px;font-size:12px;font-weight:600;cursor:pointer;";

  form.append(inp, snd);
  box.append(hdr, msgs, toolsBar, form);
  sh.append(fab, box);

  // Safe inline markdown (**bold** and `code`)
  function appendFormattedText(target, text) {
    const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
    String(text || "")
      .split(tokenRegex)
      .forEach((part) => {
        if (!part) return;
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          const strong = document.createElement("strong");
          strong.textContent = part.slice(2, -2);
          strong.style.color = "#ffffff";
          target.appendChild(strong);
        } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
          const code = document.createElement("code");
          code.textContent = part.slice(1, -1);
          code.style.cssText =
            "background:#07101d;color:#7dd3fc;padding:1px 4px;border-radius:4px;font-family:monospace;font-size:11px;";
          target.appendChild(code);
        } else {
          target.appendChild(document.createTextNode(part));
        }
      });
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  function addCopyBtn(parent, contentEl) {
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = "Copy Reply";
    copyBtn.style.cssText =
      "margin-top:6px;background:#0b192c;color:#7dd3fc;border:1px solid rgba(56,189,248,.3);border-radius:5px;padding:2px 7px;font-size:10px;font-weight:600;cursor:pointer;display:inline-block;";
    copyBtn.onclick = async () => {
      const ok = await copyToClipboard(contentEl.textContent || "");
      copyBtn.textContent = ok ? "Copied!" : "Copy failed";
      setTimeout(() => {
        copyBtn.textContent = "Copy Reply";
      }, 1400);
    };
    parent.appendChild(copyBtn);
    return copyBtn;
  }

  function addMsg(txt, me, copyable = false) {
    const d = document.createElement("div");
    d.style.cssText =
      "max-width:90%;padding:8px 10px;border-radius:10px;line-height:1.45;white-space:pre-wrap;word-break:break-word;align-self:" +
      (me
        ? "flex-end;background:#0284c7;color:#fff;"
        : "flex-start;background:#10243e;color:#e0f2fe;border:1px solid rgba(56,189,248,.2);");

    const contentEl = document.createElement("div");
    appendFormattedText(contentEl, txt);
    d.appendChild(contentEl);

    let copyBtn = !me && copyable ? addCopyBtn(d, contentEl) : null;

    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;

    return {
      setText(newTxt, makeCopyable = false) {
        while (contentEl.firstChild) contentEl.removeChild(contentEl.firstChild);
        appendFormattedText(contentEl, newTxt);
        if (makeCopyable && !copyBtn) {
          copyBtn = addCopyBtn(d, contentEl);
        }
        msgs.scrollTop = msgs.scrollHeight;
      }
    };
  }

  function showWelcome() {
    addMsg(
      "Ask anything about this page, use a quick button below, or highlight text and switch to **Selection** mode. Press `Alt + E` to toggle.",
      false
    );
  }

  function saveState() {
    try {
      chrome.storage?.local?.set({
        [STORAGE_KEY]: {
          history: chatHistory.slice(-16),
          language: savedLang
        }
      });
    } catch (_) {}
  }

  function loadState() {
    try {
      chrome.storage?.local?.get([STORAGE_KEY], (res) => {
        const saved = res && res[STORAGE_KEY];
        if (saved && Array.isArray(saved.history) && saved.history.length) {
          chatHistory = saved.history;
          savedLang = saved.language || "English";
          langSel.value = savedLang;
          chatHistory.forEach((m) => {
            addMsg(m.content, m.role === "user", m.role === "assistant");
          });
        } else {
          showWelcome();
        }
      });
    } catch (_) {
      showWelcome();
    }
  }

  function getContextText() {
    if (useSelection) {
      const sel = (window.getSelection?.().toString() || "").trim();
      if (sel) return sel.slice(0, 12000);
    }
    const src = document.querySelector("article") || document.querySelector("main") || document.body;
    if (!src) return "";
    const cl = src.cloneNode(true);
    cl.querySelectorAll(`#${HOST_ID},#uct-shadow-host,script,style,noscript`).forEach((n) => n.remove());
    return (cl.innerText || "").replace(/\s+/g, " ").trim().slice(0, 12000);
  }

  loadState();

  clrBtn.onclick = () => {
    chatHistory = [];
    while (msgs.firstChild) msgs.removeChild(msgs.firstChild);
    saveState();
    showWelcome();
  };

  function askBot(presetPrompt) {
    const q = (typeof presetPrompt === "string" ? presetPrompt : inp.value).trim();
    if (!q) return;

    const contextText = getContextText();
    addMsg(q, true);
    if (typeof presetPrompt !== "string") inp.value = "";
    const wait = addMsg("Thinking...", false);

    const historyToSend = chatHistory.slice(-6);

    chrome.runtime.sendMessage(
      {
        type: "EXPLAIN_PAGE",
        prompt: q,
        title: document.title,
        url: location.href,
        pageText: contextText,
        history: historyToSend,
        language: savedLang
      },
      (response) => {
        if (chrome.runtime.lastError) {
          wait.setText("Extension error: " + chrome.runtime.lastError.message, false);
          return;
        }
        if (!response || !response.ok) {
          wait.setText("Error: " + (response?.error || "Unknown error"), false);
          return;
        }
        wait.setText(response.reply, true);
        chatHistory.push({ role: "user", content: q });
        chatHistory.push({ role: "assistant", content: response.reply });
        saveState();
      }
    );
  }

  snd.onclick = () => askBot();
  inp.onkeydown = (e) => {
    if (e.key === "Enter") askBot();
  };

  function toggle(open) {
    box.style.setProperty("display", open ? "flex" : "none", "important");
    if (open) {
      updateModeUI();
      inp.focus();
    }
  }

  fab.onclick = () => toggle(box.style.display !== "flex");
  cls.onclick = () => toggle(false);

  // Keyboard shortcut: Alt + E
  document.addEventListener("keydown", (e) => {
    if (e.altKey && (e.key === "e" || e.key === "E")) {
      e.preventDefault();
      toggle(box.style.display !== "flex");
    }
  });

  // Draggable header
  let dragging = false, sx = 0, sy = 0, ol = 0, ot = 0;
  hdr.onmousedown = (e) => {
    if (e.target.tagName === "BUTTON" || e.target.tagName === "SELECT") return;
    dragging = true;
    hdr.style.cursor = "grabbing";
    const r = box.getBoundingClientRect();
    ol = r.left;
    ot = r.top;
    sx = e.clientX;
    sy = e.clientY;
    box.style.left = ol + "px";
    box.style.top = ot + "px";
    box.style.right = "auto";
    box.style.bottom = "auto";
    e.preventDefault();
  };
  document.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const mx = Math.max(8, innerWidth - box.offsetWidth - 8);
    const my = Math.max(8, innerHeight - box.offsetHeight - 8);
    box.style.left = Math.min(mx, Math.max(8, ol + (e.clientX - sx))) + "px";
    box.style.top = Math.min(my, Math.max(8, ot + (e.clientY - sy))) + "px";
  });
  document.addEventListener("mouseup", () => {
    if (dragging) {
      dragging = false;
      hdr.style.cursor = "grab";
    }
  });
})();