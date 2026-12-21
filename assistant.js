(() => {
  "use strict";

  if (window.__RED_SEA_ASSISTANT_LOADED__) return;
  window.__RED_SEA_ASSISTANT_LOADED__ = true;

  const API_URL = "https://red-sea-intelligence.abdalrhmanisk.workers.dev";
  const STORAGE_KEY = "redSeaAssistantHistory";
  const LANGUAGE_KEYS = ["red-sea-language", "redsea-lang"];
  const MAX_HISTORY = 6;
  const MAX_ITEM_CHARS = 1500;
  const MAX_MESSAGE_LENGTH = 2000;
  const REQUEST_TIMEOUT = 45000;
  const MAX_PER_MINUTE = 10;

  const copy = {
    en: {
      tagline: "Your intelligent guide to the Red Sea",
      welcomeTitle: "Dive into discovery.",
      welcome: "Hello! I'm your Red Sea guide. Ask me about marine life, coral reefs, conservation, destinations, or anything else you're curious about.",
      placeholder: "Ask anything about the Red Sea...",
      send: "Send message",
      open: "Open AI assistant",
      close: "Close assistant",
      newChat: "New conversation",
      online: "AI guide is ready",
      thinking: "Thinking",
      you: "You",
      assistant: "Red Sea Intelligence",
      copy: "Copy response",
      copied: "Copied!",
      copyFail: "Couldn't copy this response.",
      error: "I couldn't get a response right now. Please try again.",
      network: "Connection problem. Check your internet and try again.",
      timeout: "The response is taking too long. Please try again.",
      tooMany: "Too many messages in a short time. Wait a few seconds and try again.",
      starterLabel: "EXPLORE A TOPIC",
      prompts: [
        "What makes the Red Sea unique?",
        "Tell me about coral reefs",
        "How can I protect marine life?"
      ],
      disclaimer: "AI can make mistakes. Verify important information.",
      newChatConfirm: "Start a new conversation? Your current chat will be cleared.",
      pageContext: "Page",
      genericPage: "Red Sea website"
    },

    ar: {
      tagline: "دليلك الذكي لاكتشاف البحر الأحمر",
      welcomeTitle: "ابدأ رحلة الاستكشاف.",
      welcome: "أهلاً بيك! أنا دليلك الذكي للبحر الأحمر. اسألني عن الحياة البحرية، والشعاب المرجانية، وحماية البيئة، والوجهات السياحية، أو أي موضوع تاني.",
      placeholder: "اسألني عن البحر الأحمر...",
      send: "إرسال الرسالة",
      open: "افتح المساعد الذكي",
      close: "إغلاق المساعد",
      newChat: "محادثة جديدة",
      online: "مساعدك الذكي جاهز",
      thinking: "بفكر",
      you: "أنت",
      assistant: "Red Sea Intelligence",
      copy: "انسخ الإجابة",
      copied: "تم النسخ!",
      copyFail: "تعذر نسخ الإجابة.",
      error: "مش قادر أجيب رد دلوقتي. حاول مرة تانية.",
      network: "في مشكلة في الاتصال. اتأكد من الإنترنت وحاول تاني.",
      timeout: "الرد اتأخر أكتر من اللازم. حاول مرة تانية.",
      tooMany: "بعثت رسائل كتير في وقت قصير. استنى شوية وحاول تاني.",
      starterLabel: "ابدأ الاستكشاف",
      prompts: [
        "إيه اللي بيميز البحر الأحمر؟",
        "احكيلي عن الشعاب المرجانية",
        "إزاي نحمي الحياة البحرية؟"
      ],
      disclaimer: "قد يخطئ الذكاء الاصطناعي؛ راجع المعلومات المهمة من مصادر موثوقة.",
      newChatConfirm: "تبدأ محادثة جديدة؟ هيتم مسح المحادثة الحالية.",
      pageContext: "الصفحة",
      genericPage: "موقع البحر الأحمر"
    }
  };

  const pageNames = {
    "index.html": { en: "Home", ar: "الرئيسية" },
    "marine-life.html": { en: "Marine Life", ar: "الحياة البحرية" },
    "protect-marine-life.html": { en: "Protect Marine Life", ar: "حماية الحياة البحرية" },
    "games.html": { en: "Games", ar: "الألعاب" },
    "game.html": { en: "Red Sea Protector game", ar: "لعبة حامي البحر الأحمر" },
    "هرم الشعاب.html": { en: "Reef Pyramid game", ar: "لعبة هرم الشعاب" },
    "reef_descent.html": { en: "Reef Descent game", ar: "لعبة الغوص في الشعاب" }
  };

  const readLanguage = () => {
    for (const key of LANGUAGE_KEYS) {
      try {
        const value = localStorage.getItem(key);
        if (value === "ar" || value === "en") return value;
      } catch (_) {}
    }

    const htmlLang = (document.documentElement.lang || "").toLowerCase();
    return htmlLang.startsWith("ar") ? "ar" : "en";
  };

  let recentSends = [];
  let language = readLanguage();
  let history = [];
  let isOpen = false;
  let isSending = false;

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    if (Array.isArray(saved)) {
      history = saved
        .filter(item =>
          item &&
          ["user", "model", "assistant"].includes(item.role) &&
          typeof item.text === "string"
        )
        .slice(-MAX_HISTORY);

      history = history.map(item => ({
        role: item.role === "user" ? "user" : "model",
        text: item.text.slice(0, MAX_ITEM_CHARS)
      }));
    }
  } catch (_) {
    history = [];
  }

  const t = () => copy[language];

  const esc = value => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));

  const currentPageKey = () => {
    const file = decodeURIComponent(location.pathname.split("/").pop() || "index.html");
    return pageNames[file] ? file : "index.html";
  };

  const currentPage = () => {
    const file = decodeURIComponent(location.pathname.split("/").pop() || "index.html");
    return pageNames[file] || {
      en: t().genericPage,
      ar: t().genericPage
    };
  };

  const root = document.createElement("div");
  root.id = "red-sea-assistant";

  root.innerHTML = `
    <button class="rsa-launcher" type="button" aria-label="${esc(t().open)}" aria-expanded="false">
      <span class="rsa-launcher-orbit"></span>
      <span class="rsa-launcher-mark">✦</span>
      <span class="rsa-launcher-copy">
        <strong>RED SEA</strong>
        <small>AI GUIDE</small>
      </span>
      <span class="rsa-launcher-pulse"></span>
    </button>

    <div class="rsa-panel" aria-label="RED SEA INTELLIGENCE" aria-hidden="true" hidden>

      <div class="rsa-top-glow"></div>

      <div class="rsa-header">
        <div class="rsa-brand">
          <div class="rsa-emblem">✦</div>

          <div class="rsa-brand-text">
            <div class="rsa-brand-name">
              RED SEA <b>INTELLIGENCE</b>
            </div>
            <div class="rsa-tagline"></div>
          </div>
        </div>

        <div class="rsa-actions">
          <button class="rsa-icon-btn rsa-lang" type="button" title="AR / EN">AR</button>
          <button class="rsa-icon-btn rsa-new" type="button" title="New conversation">＋</button>
          <button class="rsa-icon-btn rsa-close" type="button" title="Close">×</button>
        </div>
      </div>

      <div class="rsa-presence">
        <i></i>
        <span class="rsa-status"></span>
        <span class="rsa-page-context"></span>
      </div>

      <div class="rsa-messages" role="log" aria-live="polite"></div>

      <div class="rsa-composer-area">

        <div class="rsa-suggestions">
          <div class="rsa-suggestions-label"></div>

          <div class="rsa-prompt-list">
            <button type="button" data-prompt="0"></button>
            <button type="button" data-prompt="1"></button>
            <button type="button" data-prompt="2"></button>
          </div>
        </div>

        <form class="rsa-form">
          <textarea class="rsa-input" rows="1" maxlength="${MAX_MESSAGE_LENGTH}"></textarea>

          <button class="rsa-send" type="submit" aria-label="${esc(t().send)}">
            <span>➤</span>
          </button>
        </form>

        <div class="rsa-bottom-line">
          <span class="rsa-disclaimer"></span>
          <span class="rsa-powered">POWERED BY AI</span>
        </div>

      </div>
    </div>
  `;

  document.body.appendChild(root);

  const $ = selector => root.querySelector(selector);

  const launcher = $(".rsa-launcher");
  const panel = $(".rsa-panel");
  const messages = $(".rsa-messages");
  const input = $(".rsa-input");
  const sendButton = $(".rsa-send");

  function saveHistory() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(history.slice(-MAX_HISTORY))
      );
    } catch (_) {}
  }

  function scrollToBottom() {
    messages.scrollTop = messages.scrollHeight;
  }

  function addMessage(role, text, options = {}) {
    const isUser = role === "user";

    const row = document.createElement("article");
    row.className = `rsa-message ${isUser ? "rsa-user" : "rsa-assistant-message"}`;

    const avatar = document.createElement("div");
    avatar.className = "rsa-message-avatar";
    avatar.textContent = isUser ? "YOU" : "✦";

    const body = document.createElement("div");
    body.className = "rsa-message-body";

    const meta = document.createElement("div");
    meta.className = "rsa-message-meta";

    const name = document.createElement("span");
    name.className = "rsa-message-name";
    name.textContent = isUser ? t().you : t().assistant;

    const time = document.createElement("time");
    time.className = "rsa-message-time";

    const stamp = options.ts ? new Date(options.ts) : new Date();

    if (!Number.isNaN(stamp.getTime())) {
      time.dateTime = stamp.toISOString();
    }

    time.textContent = new Intl.DateTimeFormat(
      language === "ar" ? "ar-EG" : "en",
      {
        hour: "2-digit",
        minute: "2-digit"
      }
    ).format(Number.isNaN(stamp.getTime()) ? new Date() : stamp);

    meta.append(name, time);

    const bubble = document.createElement("div");
    bubble.className = "rsa-bubble";
    bubble.textContent = text;

    body.append(meta, bubble);

    if (!isUser && !options.typing) {
      const tools = document.createElement("div");
      tools.className = "rsa-message-tools";

      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "rsa-copy";
      copyButton.textContent = "▢ " + t().copy;

      copyButton.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(text);

          copyButton.textContent = "✓ " + t().copied;

          setTimeout(() => {
            copyButton.textContent = "▢ " + t().copy;
          }, 1500);

        } catch (_) {
          copyButton.textContent = t().copyFail;
        }
      });

      tools.appendChild(copyButton);
      body.appendChild(tools);
    }

    if (options.typing) {
      row.classList.add("rsa-typing-row");

      bubble.innerHTML = `
        <span class="rsa-typing-dots">
          <i></i><i></i><i></i>
        </span>
      `;

      bubble.setAttribute("aria-label", t().thinking);
    }

    if (isUser) {
      row.append(body, avatar);
    } else {
      row.append(avatar, body);
    }

    messages.appendChild(row);
    scrollToBottom();

    return row;
  }

  function renderHistory() {
    messages.innerHTML = "";

    if (!history.length) {
      addWelcome();
      return;
    }

    history.forEach(item => {
      addMessage(
        item.role === "user" ? "user" : "model",
        item.text,
        { ts: item.ts }
      );
    });
  }

  function addWelcome() {
    messages.innerHTML = "";

    const welcome = document.createElement("div");
    welcome.className = "rsa-welcome";

    const eyebrow = document.createElement("span");
    eyebrow.className = "rsa-welcome-eyebrow";
    eyebrow.textContent = "✦ RED SEA INTELLIGENCE";

    const title = document.createElement("h3");
    title.textContent = t().welcomeTitle;

    const description = document.createElement("p");
    description.textContent = t().welcome;

    welcome.append(eyebrow, title, description);
    messages.appendChild(welcome);

    scrollToBottom();
  }

  function updateInterface() {
    const tr = t();

    root.dir = language === "ar" ? "rtl" : "ltr";
    root.lang = language;

    launcher.setAttribute("aria-label", tr.open);

    $(".rsa-tagline").textContent = tr.tagline;
    $(".rsa-status").textContent = tr.online;

    $(".rsa-page-context").textContent =
      `${tr.pageContext}: ${currentPage()[language]}`;

    $(".rsa-suggestions-label").textContent = tr.starterLabel;

    $(".rsa-prompt-list").querySelectorAll("button").forEach((button, index) => {
      button.textContent = tr.prompts[index];
    });

    input.placeholder = tr.placeholder;
    input.setAttribute("aria-label", tr.placeholder);

    sendButton.setAttribute("aria-label", tr.send);
    sendButton.title = tr.send;

    $(".rsa-lang").textContent = language === "ar" ? "EN" : "AR";
    $(".rsa-lang").setAttribute("aria-label", language === "ar" ? "English" : "العربية");

    $(".rsa-new").title = tr.newChat;
    $(".rsa-new").setAttribute("aria-label", tr.newChat);

    $(".rsa-close").title = tr.close;
    $(".rsa-close").setAttribute("aria-label", tr.close);

    $(".rsa-disclaimer").textContent = tr.disclaimer;

    if (history.length) {
      renderHistory();
    } else {
      addWelcome();
    }
  }

  function openAssistant() {
    if (document.body.dataset.gameState === "playing") return;

    isOpen = true;

    panel.hidden = false;
    panel.setAttribute("aria-hidden", "false");

    launcher.hidden = true;
    launcher.setAttribute("aria-expanded", "true");

    input.focus();
  }

  function closeAssistant() {
    isOpen = false;

    panel.hidden = true;
    panel.setAttribute("aria-hidden", "true");

    launcher.hidden = false;
    launcher.setAttribute("aria-expanded", "false");

    launcher.focus();
  }

  function setLoading(value) {
    isSending = value;

    sendButton.disabled = value;

    messages.setAttribute("aria-busy", value ? "true" : "false");

    root.classList.toggle("rsa-is-loading", value);

    $(".rsa-status").textContent =
      value ? t().thinking : t().online;
  }

  async function sendMessage(rawText) {
    const text = String(rawText || "").trim();

    if (!text || isSending) return;
    if (text.length > MAX_MESSAGE_LENGTH) return;

    const now = Date.now();
    recentSends = recentSends.filter(stamp => now - stamp < 60000);

    if (recentSends.length >= MAX_PER_MINUTE) {
      addMessage("model", t().tooMany);
      return;
    }

    recentSends.push(now);

    addMessage("user", text);

    const previousHistory = history.slice(-MAX_HISTORY);

    history.push({
      role: "user",
      text,
      ts: Date.now()
    });

    history = history.slice(-MAX_HISTORY);
    saveHistory();

    input.value = "";
    input.style.height = "auto";

    setLoading(true);

    const typingRow = addMessage("model", "", {
      typing: true
    });

    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT);

    try {
      const response = await fetch(API_URL, {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          message: text,

          page: currentPageKey(),

          history: previousHistory.map(item => ({
            role: item.role === "user" ? "user" : "model",
            text: item.text
          }))
        }),

        signal: controller.signal
      });

      if (response.status === 429) {
        const limited = new Error("rate");
        limited.code = 429;
        throw limited;
      }

      let data;

      try {
        data = await response.json();
      } catch (_) {
        throw new Error(t().error);
      }

      if (
        !response.ok ||
        !data ||
        typeof data.reply !== "string" ||
        !data.reply.trim()
      ) {
        throw new Error(
          (data && data.error) || t().error
        );
      }

      typingRow.remove();

      addMessage("model", data.reply.trim());

      history.push({
        role: "model",
        text: data.reply.trim(),
        ts: Date.now()
      });

      history = history.slice(-MAX_HISTORY);
      saveHistory();

    } catch (error) {
      typingRow.remove();

      let message = t().error;

      if (error && error.code === 429) {
        message = t().tooMany;
      } else if (error && error.name === "AbortError") {
        message = t().timeout;
      } else if (error instanceof TypeError) {
        message = t().network;
      }

      addMessage("model", message);

    } finally {
      clearTimeout(timeoutId);

      setLoading(false);

      if (isOpen) {
        input.focus();
      }
    }
  }

  launcher.addEventListener("click", openAssistant);

  $(".rsa-close").addEventListener("click", closeAssistant);

  $(".rsa-lang").addEventListener("click", () => {
    const next = language === "ar" ? "en" : "ar";

    try {
      LANGUAGE_KEYS.forEach(key => localStorage.setItem(key, next));
    } catch (_) {}

    language = next;
    updateInterface();
  });

  panel.addEventListener("keydown", event => {
    if (event.key !== "Tab" || !isOpen) return;

    const focusable = panel.querySelectorAll(
      'button:not([disabled]), textarea:not([disabled]), [href], input:not([disabled]), select:not([disabled])'
    );

    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "k") {
      event.preventDefault();

      if (isOpen) {
        input.focus();
      } else {
        openAssistant();
      }
    }
  });

  $(".rsa-new").addEventListener("click", () => {
    if (
      history.length &&
      !window.confirm(t().newChatConfirm)
    ) {
      return;
    }

    history = [];
    saveHistory();
    addWelcome();
  });

  $(".rsa-form").addEventListener("submit", event => {
    event.preventDefault();
    sendMessage(input.value);
  });

  input.addEventListener("input", () => {
    input.style.height = "auto";

    input.style.height =
      `${Math.min(input.scrollHeight, 112)}px`;
  });

  input.addEventListener("keydown", event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.isComposing
    ) {
      event.preventDefault();
      $(".rsa-form").requestSubmit();
    }
  });

  $(".rsa-prompt-list").addEventListener("click", event => {
    const button = event.target.closest("button[data-prompt]");

    if (!button || isSending) return;

    const index = Number(button.dataset.prompt);

    if (
      Number.isInteger(index) &&
      t().prompts[index]
    ) {
      sendMessage(t().prompts[index]);
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && isOpen) {
      closeAssistant();
    }
  });

  function syncLanguage() {
    const next = readLanguage();

    if (next !== language) {
      language = next;
      updateInterface();
    }
  }

  window.addEventListener("storage", event => {
    if (LANGUAGE_KEYS.includes(event.key)) {
      syncLanguage();
    }
  });

  const languageObserver = new MutationObserver(syncLanguage);

  languageObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang", "dir"]
  });

  function syncGameVisibility() {
    const playing =
      document.body.dataset.gameState === "playing";

    root.classList.toggle("rsa-game-active", playing);

    if (playing && isOpen) {
      closeAssistant();
    }
  }

  const gameObserver = new MutationObserver(syncGameVisibility);

  gameObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ["data-game-state"]
  });

  window.RedSeaAssistant = {
    open: openAssistant,
    close: closeAssistant,

    setLanguage(next) {
      language = next === "ar" ? "ar" : "en";
      updateInterface();
    },

    setGameState(state) {
      document.body.dataset.gameState =
        state === "playing" ? "playing" : state;

      syncGameVisibility();
    },

    clearHistory() {
      history = [];
      saveHistory();
      addWelcome();
    }
  };

  updateInterface();
  syncGameVisibility();

})();