"use client";
import React, { useState, useRef, useEffect, useCallback } from "react";
import "./RiskScanner.css";

const CRITICAL_RISKS = [
  "PayPal",
  "Payoneer",
  "Wise",
  "Skrill",
  "Binance",
  "Stripe",
  "direct payment",
  "send money",
  "transfer",
  "wire transfer",
  "invoice outside",
  "crypto",
  "USDT",
  "Bitcoin",
  "WhatsApp",
  "Telegram",
  "Skype",
  "Google Meet",
  "Facebook",
  "Messenger",
  "Instagram",
  "LinkedIn",
  "Discord",
  "Viber",
  "IMO",
  "Email",
  "mail",
  "Gmail",
  "Yahoo",
  "number",
  "phone",
  "call",
  "meeting",
  "Contact me outside",
  "text me",
  "bank account",
  "account number",
  "routing number",
  "IBAN",
  "card number",
  "NID",
  "passport",
  "address",
  "phone number",
  "personal email",
  "@",
  "payment",
  "bank transfer",
  "social media",
  "payments",
  "pay",
  "pay outside",
  "contact me",
  "contact me directly",
  "marketplace",
  "bill",
  "money",
  "meetings",
  "TikTok",
  "Slack",
  "% fee",
  "paid",
  "outlook",
  "feedback",
  "review",
  "reviews",
  "rating",
  "ratings",
  "5 star",
  "five star",
  "testimonial",
  "positive review",
  "leave a review",
  "give feedback",
  "rate my",
].sort((a, b) => b.length - a.length);

const WARNING_WORDS = [
  "discuss elsewhere",
  "off platform",
  "work outside Fiverr",
  "cheaper outside",
  "avoid commission",
  "direct deal",
  "long term outside",
].sort((a, b) => b.length - a.length);

const STORAGE_DRAFT_KEY = "fiverr_scanner_draft";
const STORAGE_SAVED_KEY = "fiverr_saved_messages";
const STORAGE_THEME_KEY = "fiverr_scanner_theme";

const RiskScanner = () => {
  const editorRef = useRef(null);
  const [plainText, setPlainText] = useState("");
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [riskCount, setRiskCount] = useState(0);
  const [warningCount, setWarningCount] = useState(0);
  const [currentRiskIndex, setCurrentRiskIndex] = useState(-1);

  // Translation state
  const [banglaText, setBanglaText] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState("");

  // Grammar check state
  const [grammarIssues, setGrammarIssues] = useState([]);
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false);
  const [grammarError, setGrammarError] = useState("");

  // Saved messages state
  const [savedMessages, setSavedMessages] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [saveToast, setSaveToast] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    const savedTheme = localStorage.getItem(STORAGE_THEME_KEY) || "dark";
    setTheme(savedTheme);
    document.documentElement.setAttribute("data-theme", savedTheme);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(STORAGE_THEME_KEY, next);
  };

  const getCaretCharacterOffsetWithin = (element) => {
    let caretOffset = 0;
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      const preCaretRange = range.cloneRange();
      preCaretRange.selectNodeContents(element);
      preCaretRange.setEnd(range.endContainer, range.endOffset);
      caretOffset = preCaretRange.toString().length;
    }
    return caretOffset;
  };

  const setCaretPosition = (element, offset) => {
    const range = document.createRange();
    const selection = window.getSelection();
    let currentOffset = 0;
    let found = false;

    const traverse = (node) => {
      if (found) return;
      if (node.nodeType === 3) {
        const nextOffset = currentOffset + node.length;
        if (offset <= nextOffset) {
          range.setStart(node, offset - currentOffset);
          range.setEnd(node, offset - currentOffset);
          found = true;
        }
        currentOffset = nextOffset;
      } else {
        for (let i = 0; i < node.childNodes.length; i++) {
          traverse(node.childNodes[i]);
        }
      }
    };

    traverse(element);
    if (!found) {
      range.setStart(element, element.childNodes.length);
      range.setEnd(element, element.childNodes.length);
    }
    selection.removeAllRanges();
    selection.addRange(range);
  };

  const escapeHtml = (unsafe) => {
    return unsafe
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  const scrollToRisk = (index) => {
    if (index === -1 || !editorRef.current) return;
    const riskElements = editorRef.current.querySelectorAll(".highlight");
    if (riskElements[index]) {
      riskElements.forEach((el) => el.classList.remove("active"));
      riskElements[index].classList.add("active");
      riskElements[index].scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  };

  const handleNavigate = (direction) => {
    if (riskCount === 0) return;
    const newIndex =
      direction === "next"
        ? (currentRiskIndex + 1) % riskCount
        : (currentRiskIndex - 1 + riskCount) % riskCount;
    setCurrentRiskIndex(newIndex);
    scrollToRisk(newIndex);
  };

  const processText = useCallback(
    (textValue, preserveCaret = true) => {
      const el = editorRef.current;
      if (!el) return;

      const offset = preserveCaret ? getCaretCharacterOffsetWithin(el) : textValue.length;

      const riskPattern = CRITICAL_RISKS.map((word) => {
        if (word === "% fee") return `\\d*%\\s*fee`;
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return /^[a-zA-Z0-9]/.test(word) ? `\\b${escaped}` : escaped;
      }).join("|");
      const riskRegex = new RegExp(`(${riskPattern})`, "gi");

      const warningPattern = WARNING_WORDS.map((word) => {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return /^[a-zA-Z0-9]/.test(word) ? `\\b${escaped}` : escaped;
      }).join("|");
      const warningRegex = new RegExp(`(${warningPattern})`, "gi");

      const risks = textValue.match(riskRegex) || [];
      const warnings = textValue.match(warningRegex) || [];

      let newIndex = currentRiskIndex;
      if (risks.length === 0) {
        newIndex = -1;
      } else if (newIndex >= risks.length) {
        newIndex = risks.length - 1;
      } else if (newIndex === -1 && risks.length > 0 && riskCount === 0) {
        newIndex = 0;
        setTimeout(() => scrollToRisk(0), 10);
      }

      let processed = escapeHtml(textValue);

      let rIdx = 0;
      processed = processed.replace(riskRegex, (match) => {
        const isActive = rIdx === newIndex;
        rIdx++;
        return isActive
          ? `##RISK_ACTIVE_OPEN##${match}##RISK_CLOSE##`
          : `##RISK_OPEN##${match}##RISK_CLOSE##`;
      });

      processed = processed.replace(warningRegex, (match) => {
        return `##WARN_OPEN##${match}##WARN_CLOSE##`;
      });

      const finalHtml = processed
        .split("##RISK_ACTIVE_OPEN##")
        .join('<span class="highlight active">')
        .split("##RISK_OPEN##")
        .join('<span class="highlight">')
        .split("##RISK_CLOSE##")
        .join("</span>")
        .split("##WARN_OPEN##")
        .join('<span class="warning-highlight">')
        .split("##WARN_CLOSE##")
        .join("</span>");

      if (el.innerHTML !== finalHtml) {
        el.innerHTML = finalHtml;
        if (preserveCaret) {
          setCaretPosition(el, offset);
        }
      }

      setPlainText(textValue);
      setRiskCount(risks.length);
      setWarningCount(warnings.length);
      setCharCount(textValue.length);
      setWordCount(textValue.trim() ? textValue.trim().split(/\s+/).length : 0);
      setCurrentRiskIndex(newIndex);

      try {
        localStorage.setItem(STORAGE_DRAFT_KEY, textValue);
      } catch {
        // ignore storage quota errors
      }
    },
    [currentRiskIndex, riskCount]
  );

  const handleInput = () => {
    const el = editorRef.current;
    if (!el) return;
    processText(el.innerText || "", true);
  };

  const handleClear = () => {
    if (editorRef.current) {
      editorRef.current.innerHTML = "";
      setPlainText("");
      setRiskCount(0);
      setWarningCount(0);
      setCharCount(0);
      setWordCount(0);
      setCurrentRiskIndex(-1);
      setBanglaText("");
      setGrammarIssues([]);
      localStorage.removeItem(STORAGE_DRAFT_KEY);
      editorRef.current.focus();
    }
  };

  // Load draft on mount
  useEffect(() => {
    const savedDraft = localStorage.getItem(STORAGE_DRAFT_KEY);
    if (savedDraft && editorRef.current) {
      editorRef.current.innerText = savedDraft;
      processText(savedDraft, false);
    } else if (editorRef.current) {
      editorRef.current.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto Bangla Translate (debounced)
  useEffect(() => {
    const trimmed = plainText.trim();
    if (!trimmed) {
      setBanglaText("");
      setTranslateError("");
      setIsTranslating(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsTranslating(true);
      setTranslateError("");
      try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=bn&dt=t&q=${encodeURIComponent(
          trimmed
        )}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error("Translation request failed");
        const data = await res.json();
        const translated = Array.isArray(data?.[0])
          ? data[0].map((item) => item[0]).join("")
          : "";
        setBanglaText(translated);
      } catch (err) {
        if (err.name !== "AbortError") {
          setTranslateError("Could not translate right now. Check your connection.");
        }
      } finally {
        setIsTranslating(false);
      }
    }, 600);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [plainText]);

  // Auto English Grammar Check (debounced)
  useEffect(() => {
    const trimmed = plainText.trim();
    if (!trimmed) {
      setGrammarIssues([]);
      setGrammarError("");
      setIsCheckingGrammar(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsCheckingGrammar(true);
      setGrammarError("");
      try {
        const body = new URLSearchParams({
          text: plainText,
          language: "en-US",
        });
        const res = await fetch("https://api.languagetool.org/v2/check", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: body.toString(),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Grammar check failed");
        const data = await res.json();
        setGrammarIssues(data.matches || []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setGrammarError("Grammar check unavailable right now.");
        }
      } finally {
        setIsCheckingGrammar(false);
      }
    }, 800);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [plainText]);

  const applyGrammarFix = (issue, replacement) => {
    const before = plainText.slice(0, issue.offset);
    const after = plainText.slice(issue.offset + issue.length);
    const updated = before + replacement + after;
    if (editorRef.current) {
      editorRef.current.innerText = updated;
      processText(updated, false);
    }
  };

  // Save message to localStorage
  const handleSaveMessage = () => {
    const trimmed = plainText.trim();
    if (!trimmed) return;

    const newEntry = {
      id: Date.now(),
      text: trimmed,
      bangla: banglaText,
      wordCount,
      riskCount,
      warningCount,
      createdAt: new Date().toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    const updated = [newEntry, ...savedMessages];
    setSavedMessages(updated);
    localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(updated));
    setSaveToast("Saved!");
    setTimeout(() => setSaveToast(""), 2000);
  };

  const handleLoadSaved = (item) => {
    if (editorRef.current) {
      editorRef.current.innerText = item.text;
      processText(item.text, false);
      editorRef.current.focus();
    }
  };

  const handleDeleteSaved = (id) => {
    const updated = savedMessages.filter((m) => m.id !== id);
    setSavedMessages(updated);
    localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(updated));
  };

  const handleCopyText = async (text, id = "main") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">FS</div>
          <div>
            <h1>Fiverr Message Scanner</h1>
            <p className="subtitle">
              Real-time TOS risk detection, auto Bangla translation &amp; English grammar check
            </p>
          </div>
        </div>
        <div className="topbar-legend">
          <span className="legend-pill risk">
            <span className="dot" /> Critical Risk
          </span>
          <span className="legend-pill warn">
            <span className="dot" /> Warning
          </span>
          <button
            className="btn-ghost theme-toggle"
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>
        </div>
      </header>

      <main className="workspace-grid">
        {/* Left Column: Message Editor */}
        <section className="panel editor-panel">
          <div className="panel-header">
            <span className="panel-title">Your Message (English)</span>
            <div className="panel-actions">
              <button
                className="btn-ghost"
                onClick={() => handleCopyText(plainText, "editor")}
                disabled={!plainText.trim()}
              >
                {copiedId === "editor" ? "✓ Copied" : "Copy"}
              </button>
              <button
                className="btn-primary"
                onClick={handleSaveMessage}
                disabled={!plainText.trim()}
              >
                {saveToast || "Save Message"}
              </button>
              <button className="btn-danger-ghost" onClick={handleClear}>
                Clear
              </button>
            </div>
          </div>

          <div className="editor-wrapper">
            <div
              ref={editorRef}
              className="editable-area"
              contentEditable="true"
              spellCheck="false"
              onInput={handleInput}
              data-placeholder="Paste or type your Fiverr message here..."
            />
          </div>

          <div className="stats-bar">
            <div className={`stat-pill risk ${riskCount > 0 ? "has-items" : ""}`}>
              <span>
                {riskCount} {riskCount === 1 ? "Risk" : "Risks"}
              </span>
              {riskCount > 0 && (
                <div className="risk-nav">
                  <span className="risk-counter">
                    {currentRiskIndex + 1}/{riskCount}
                  </span>
                  <button
                    className="btn-nav"
                    onClick={() => handleNavigate("prev")}
                    title="Previous Risk"
                  >
                    ↑
                  </button>
                  <button
                    className="btn-nav"
                    onClick={() => handleNavigate("next")}
                    title="Next Risk"
                  >
                    ↓
                  </button>
                </div>
              )}
            </div>

            <div className={`stat-pill warn ${warningCount > 0 ? "has-items" : ""}`}>
              {warningCount} {warningCount === 1 ? "Warning" : "Warnings"}
            </div>

            <div className={`stat-pill ${wordCount > 2500 ? "over-limit" : ""}`}>
              {wordCount.toLocaleString()} Words
            </div>

            <div className="stat-pill">
              {charCount.toLocaleString()} Chars
            </div>
          </div>

          {wordCount > 2500 && (
            <div className="limit-alert">
              ⚠️ Your message exceeds 2,500 words. Consider shortening it for Fiverr.
            </div>
          )}
        </section>

        {/* Right Column: Auto Bangla Translate + English Grammar Check */}
        <aside className="assistant-column">
          {/* Bangla Translation Card */}
          <section className="panel translate-panel">
            <div className="panel-header">
              <span className="panel-title">
                Auto Bangla Translation
                {isTranslating && <span className="status-badge">Translating...</span>}
              </span>
              <button
                className="btn-ghost"
                onClick={() => handleCopyText(banglaText, "bangla")}
                disabled={!banglaText}
              >
                {copiedId === "bangla" ? "✓ Copied" : "Copy"}
              </button>
            </div>
            <div className="translate-box">
              {translateError ? (
                <p className="error-text">{translateError}</p>
              ) : banglaText ? (
                <p className="bangla-output">{banglaText}</p>
              ) : (
                <p className="empty-hint">
                  Type or paste an English message on the left to see its Bangla meaning automatically.
                </p>
              )}
            </div>
          </section>

          {/* English Grammar Check Card */}
          <section className="panel grammar-panel">
            <div className="panel-header">
              <span className="panel-title">
                English Grammar Check
                {isCheckingGrammar && <span className="status-badge">Checking...</span>}
              </span>
              {!isCheckingGrammar && plainText.trim() && (
                <span
                  className={`grammar-count ${
                    grammarIssues.length === 0 ? "clean" : "has-issues"
                  }`}
                >
                  {grammarIssues.length === 0
                    ? "✓ Looks Good"
                    : `${grammarIssues.length} ${
                        grammarIssues.length === 1 ? "Issue" : "Issues"
                      }`}
                </span>
              )}
            </div>

            <div className="grammar-list">
              {grammarError ? (
                <p className="error-text">{grammarError}</p>
              ) : !plainText.trim() ? (
                <p className="empty-hint">
                  Grammar &amp; spelling suggestions will appear here as you type.
                </p>
              ) : grammarIssues.length === 0 && !isCheckingGrammar ? (
                <div className="grammar-clean-state">
                  No grammar or spelling issues found.
                </div>
              ) : (
                grammarIssues.map((issue, idx) => {
                  const snippet = plainText.substr(issue.offset, issue.length);
                  return (
                    <div key={`${issue.offset}-${idx}`} className="grammar-item">
                      <div className="grammar-item-top">
                        <span className="grammar-wrong">"{snippet}"</span>
                        <span className="grammar-rule">{issue.rule?.category?.name || "Grammar"}</span>
                      </div>
                      <p className="grammar-message">{issue.message}</p>
                      {issue.replacements?.length > 0 && (
                        <div className="grammar-fixes">
                          {issue.replacements.slice(0, 3).map((rep, rIdx) => (
                            <button
                              key={rIdx}
                              className="fix-chip"
                              onClick={() => applyGrammarFix(issue, rep.value)}
                              title="Click to apply fix"
                            >
                              {rep.value}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </aside>
      </main>

      {/* Saved Messages Section (localStorage) */}
      <section className="panel saved-panel">
        <div className="panel-header">
          <span className="panel-title">
            Saved Messages <span className="count-chip">{savedMessages.length}</span>
          </span>
        </div>

        {savedMessages.length === 0 ? (
          <p className="empty-hint">
            No saved messages yet. Click <strong>Save Message</strong> above to store drafts in your browser.
          </p>
        ) : (
          <div className="saved-grid">
            {savedMessages.map((item) => (
              <div key={item.id} className="saved-card">
                <div className="saved-card-meta">
                  <span className="saved-date">{item.createdAt}</span>
                  <div className="saved-badges">
                    <span>{item.wordCount}w</span>
                    {item.riskCount > 0 && (
                      <span className="mini-risk">{item.riskCount} risk</span>
                    )}
                  </div>
                </div>
                <p className="saved-preview">{item.text}</p>
                {item.bangla && <p className="saved-bangla">{item.bangla}</p>}
                <div className="saved-actions">
                  <button className="btn-ghost" onClick={() => handleLoadSaved(item)}>
                    Load
                  </button>
                  <button
                    className="btn-ghost"
                    onClick={() => handleCopyText(item.text, item.id)}
                  >
                    {copiedId === item.id ? "✓ Copied" : "Copy"}
                  </button>
                  <button
                    className="btn-danger-ghost"
                    onClick={() => handleDeleteSaved(item.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default RiskScanner;

