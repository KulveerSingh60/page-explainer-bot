(() => {
  const HOST_ID = "uct-ext-explain-host";
  if (document.getElementById(HOST_ID)) return;

  const STORAGE_KEY = "uct_chat_" + location.origin + location.pathname;
  let chatHistory = [];
  let savedLang = "English";
  let useSelection = false;
  let activeTab = "study";
  let isOpen = true;

  const PRESETS = {
    study: [
      {
        label: "Exam Q&A (3+2)",
        prompt: "Generate 3 short-answer (3-mark) questions and 2 long-answer (10-mark) questions with concise exam-ready answers based on this content."
      },
      {
        label: "Cheat Sheet",
        prompt: "Extract key formulas, definitions, complexities, or step-by-step rules into a compact cheat-sheet table."
      },
      {
        label: "Bilingual Terms",
        prompt: "List key technical terms side-by-side: exact English term | simple Punjabi/Hindi meaning | 1-line exam definition."
      },
      {
        label: "Explain Simply",
        prompt: "Explain this simply like I am a beginner."
      }
    ],
    read: [
      {
        label: "TL;DR + Check",
        prompt: "Give a 2-line TL;DR summary, then list 'What is missing or needs verification' from this content."
      },
      {
        label: "Summarize",
        prompt: "Summarize this in 3-5 clear bullet points."
      },
      {
        label: "Key Terms",
        prompt: "List and briefly define the key terms from this content."
      },
      {
        label: "Takeaways",
        prompt: "What are the main takeaways or action items here?"
      }
    ],
    dev: [
      {
        label: "Code Example",
        prompt: "Show a minimal, clean working code example (JavaScript, PHP, or C++ as most relevant) illustrating the main concept here."
      },
      {
        label: "Debug Steps",
        prompt: "List likely root causes, edge cases, and step-by-step troubleshooting checks for this topic."
      },
      {
        label: "Architecture",
        prompt: "Break down the architecture, inputs, outputs, and workflow of this concept in bullet steps."
      }
    ]
  };

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.style.cssText =
    "display:block!important;visibility:visible!important;opacity:1!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;font-family:system-ui,sans-serif;";
  (document.body || document.documentElement).appendChild(host);

  const sh = host.attachShadow({ mode: "open" });

  // Keep floating corner bubble hidden by default (toolbar click / Alt+E workflow)
  const fab = document.createElement("button");
  fab.type = "button";
  fab.textContent = "🤖";
  fab.style.cssText = "display:none!important;";

  const box = document.createElement("div");
  box.style.cssText =
    "display:flex!important;visibility:visible!important;opacity:1!important;position:fixed!important;bottom:24px!important;left:20px!important;width:390px!important;max-width:calc(100vw - 24px)!important;height:520px!important;max-height:calc(100vh - 48px)!important;background:#091322!important;color:#e6f1ff!important;border:1px solid #38bdf8!important;border-radius:14px!important;box-shadow:0 16px 40px rgba(0,0,0,.65)!important;flex-direction:column!important;overflow:hidden!important;pointer-events:auto!important;z-index:2147483647!important;";

  // Draggable header
  const hdr = document.createElement("div");
  hdr.style.cssText =
    "background:#0d1f38;padding:9px 10px;display:flex;justify-content:space-between;align-items:center;gap:6px;border-bottom:1px solid rgba(56,189,248,.25);font-weight:700;font-size:11px;cursor:grab;user-select:none;";

  const ttl = document.createElement("span");
  ttl.textContent = "☁️ Explainer · 0w · ~0m";
  ttl.style.cssText = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";

  const hdrBtns = document.createElement("div");
  hdrBtns.style.cssText = "display:flex;align-items:center;gap:4px;flex-shrink:0;";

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

  // Local audit bar (zero API cost)
  const auditBar = document.createElement("div");
  auditBar.style.cssText =
    "display:flex;gap:5px;padding:5px 8px;background:#0a1526;border-bottom:1px solid rgba(56,189,248,.16);flex-wrap:wrap;align-items:center;";

  function makeAuditBtn(label, handler) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.style.cssText =
      "background:#10243e;color:#5eead4;border:1px solid rgba(45,212,191,.3);border-radius:6px;padding:2px 7px;font-size:10px;font-weight:600;cursor:pointer;";
    b.onclick = handler;
    return b;
  }

  // Messages area
  const msgs = document.createElement("div");
  msgs.style.cssText =
    "flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px;font-size:12px;";

  // Mode, Tabs, and Presets
  const toolsBar = document.createElement("div");
  toolsBar.style.cssText =
    "display:flex;flex-direction:column;gap:5px;padding:6px 8px;border-top:1px solid rgba(56,189,248,.16);background:#0a1526;";

  const modeRow = document.createElement("div");
  modeRow.style.cssText =
    "display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10px;color:#94a3b8;";

  const modeBtn = document.createElement("button");
  modeBtn.type = "button";
  modeBtn.style.cssText =
    "background:#10243e;color:#5eead4;border:1px solid rgba(45,212,191,.3);border-radius:999px;padding:2px 8px;font-size:10px;font-weight:600;cursor:pointer;";

  const tabRow = document.createElement("div");
  tabRow.style.cssText = "display:flex;gap:4px;";
  const tabButtons = {};
  ["study", "read", "dev"].forEach((t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t.charAt(0).toUpperCase() + t.slice(1);
    b.onclick = () => {
      activeTab = t;
      renderTabsAndChips();
    };
    tabButtons[t] = b;
    tabRow.appendChild(b);
  });

  modeRow.append(modeBtn, tabRow);

  const chipRow = document.createElement("div");
  chipRow.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;";

  function renderTabsAndChips() {
    Object.entries(tabButtons).forEach(([key, btn]) => {
      const active = key === activeTab;
      btn.style.cssText = active
        ? "background:#0284c7;color:#fff;border:1px solid #38bdf8;border-radius:6px;padding:2px 7px;font-size:10px;font-weight:700;cursor:pointer;"
        : "background:#132844;color:#94a3b8;border:1px solid rgba(56,189,248,.22);border-radius:6px;padding:2px 7px;font-size:10px;font-weight:600;cursor:pointer;";
    });
    chipRow.innerHTML = "";
    (PRESETS[activeTab] || PRESETS.study).forEach((p) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.textContent = p.label;
      chip.style.cssText =
        "background:#132844;color:#bae6fd;border:1px solid rgba(56,189,248,.28);border-radius:999px;padding:3px 8px;font-size:10px;font-weight:600;cursor:pointer;";
      chip.onclick = () => askBot(p.prompt);
      chipRow.appendChild(chip);
    });
  }

  function updateModeUI() {
    const selLen = (window.getSelection?.().toString() || "").trim().length;
    if (useSelection) {
      modeBtn.textContent = selLen ? `✂️ Selection (${selLen} chars)` : "✂️ Selection (highlight text)";
      modeBtn.style.color = "#fbbf24";
    } else {
      modeBtn.textContent = "📄 Full Page Mode";
      modeBtn.style.color = "#5eead4";
    }
    updateHeaderStats();
  }

  modeBtn.onclick = () => {
    useSelection = !useSelection;
    updateModeUI();
  };
  document.addEventListener("selectionchange", updateModeUI);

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
  box.append(hdr, auditBar, msgs, toolsBar, form);
  sh.append(fab, box);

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
      "max-width:92%;padding:8px 10px;border-radius:10px;line-height:1.45;white-space:pre-wrap;word-break:break-word;align-self:" +
      (me
        ? "flex-end;background:#0284c7;color:#fff;"
        : "flex-start;background:#10243e;color:#e0f2fe;border:1px solid rgba(56,189,248,.2);");

    const contentEl = document.createElement("div");
    appendFormattedText(contentEl, txt);
    d.appendChild(contentEl);

    const copyBtn = !me && copyable ? addCopyBtn(d, contentEl) : null;
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;

    return {
      setText(newTxt, makeCopyable = false) {
        while (contentEl.firstChild) contentEl.removeChild(contentEl.firstChild);
        appendFormattedText(contentEl, newTxt);
        if (makeCopyable && !copyBtn) addCopyBtn(d, contentEl);
        msgs.scrollTop = msgs.scrollHeight;
      }
    };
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

  function updateHeaderStats() {
    const txt = getContextText();
    const words = txt ? txt.trim().split(/\s+/).length : 0;
    const mins = words ? Math.max(1, Math.ceil(words / 200)) : 0;
    ttl.textContent = `☁️ Explainer · ${words}w · ~${mins}m`;
  }

  // Local DOM Audit Buttons
  auditBar.append(
    makeAuditBtn("Cite", async () => {
      const date = new Date().toISOString().slice(0, 10);
      const cite = `Title: ${document.title}\nURL: ${location.href}\nAccessed: ${date}`;
      await copyToClipboard(cite);
      addMsg("Copied citation card:\n`" + cite.replace(/\n/g, " | ") + "`", false, false);
    }),
    makeAuditBtn("Outline", () => {
      const headings = [...document.querySelectorAll("h1,h2,h3")]
        .slice(0, 20)
        .map((h) => `${h.tagName}: ${(h.innerText || "").trim()}`)
        .filter((line) => line.length > 4);
      const extLinks = [...document.querySelectorAll("a[href]")].filter((a) => {
        try {
          return new URL(a.href).origin !== location.origin;
        } catch {
          return false;
        }
      }).length;
      const out =
        `External links: ${extLinks}\n` +
        (headings.length ? headings.join("\n") : "No H1-H3 headings found.");
      addMsg("**Page Outline**\n" + out, false, true);
    }),
    makeAuditBtn("Meta", () => {
      const desc = document.querySelector('meta[name="description"]')?.content || "—";
      const canonical = document.querySelector('link[rel="canonical"]')?.href || "—";
      const ogTitle = document.querySelector('meta[property="og:title"]')?.content || "—";
      const info = `og:title: ${ogTitle}\ncanonical: ${canonical}\ndescription: ${desc}`;
      addMsg("**Meta / OG Inspector**\n" + info, false, true);
    })
  );

  function showWelcome() {
    addMsg(
      "Use **Study / Read / Dev** chips, run zero-API **Cite / Outline / Meta** checks, or ask anything. Press `Alt + E` to toggle.",
      false
    );
  }

  function saveState() {
    try {
      chrome.storage?.local?.set({
        [STORAGE_KEY]: { history: chatHistory.slice(-16), language: savedLang }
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
          chatHistory.forEach((m) => addMsg(m.content, m.role === "user", m.role === "assistant"));
        } else {
          showWelcome();
        }
      });
    } catch (_) {
      showWelcome();
    }
  }

  renderTabsAndChips();
  updateModeUI();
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

    chrome.runtime.sendMessage(
      {
        type: "EXPLAIN_PAGE",
        prompt: q,
        title: document.title,
        url: location.href,
        pageText: contextText,
        history: chatHistory.slice(-6),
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
        chatHistory.push({ role: "user", content: q }, { role: "assistant", content: response.reply });
        saveState();
      }
    );
  }

  snd.onclick = () => askBot();
  inp.onkeydown = (e) => {
    if (e.key === "Enter") askBot();
  };

  function toggle(open) {
    isOpen = Boolean(open);
    box.style.setProperty("display", isOpen ? "flex" : "none", "important");
    fab.style.setProperty("display", "none", "important");
    if (isOpen) {
      updateModeUI();
      inp.focus();
    }
  }

  cls.onclick = () => toggle(false);

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "TOGGLE_EXPLAINER") {
      toggle(!isOpen);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.altKey && (e.key === "e" || e.key === "E")) {
      e.preventDefault();
      toggle(!isOpen);
    }
  });

  // Draggable header
  let dragging = false, sx = 0, sy = 0, ol = 0, ot = 0;
  hdr.onmousedown = (e) => {
    if (e.target.tagName === "BUTTON" || e.target.tagName === "SELECT") return;
    dragging = true;
    hdr.style.cursor = "grabbing";
    const r = box.getBoundingClientRect();
    ol = r.left; ot = r.top; sx = e.clientX; sy = e.clientY;
    box.style.left = ol + "px"; box.style.top = ot + "px";
    box.style.right = "auto"; box.style.bottom = "auto";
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

  inp.focus();
})();
