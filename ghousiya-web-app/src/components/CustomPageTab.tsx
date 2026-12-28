import { useState } from "react";
import {
  ArrowLeft,
  CheckSquare,
  ExternalLink,
  Layers,
  Sparkles,
  Square,
} from "lucide-react";
import type { CustomPageRecord } from "../types";

const safeHttps = (val?: string | null): string | null => {
  const t = val?.trim();
  return t && t.startsWith("https://") ? t : null;
};

const safeImage = (val?: string | null): string | null => {
  const t = val?.trim();
  return t && (t.startsWith("https://") || t.startsWith("data:image/")) ? t : null;
};

export function CustomPageTab({
  page,
  ur,
  onBack,
}: {
  page: CustomPageRecord | null;
  ur: boolean;
  onBack: () => void;
}) {
  const storageKey = page ? `ghousiya_web_chk_${page.id}` : "ghousiya_web_chk_none";
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  if (!page) {
    return (
      <div className="card empty-state">
        <p>{ur ? "یہ صفحہ دستیاب نہیں ہے۔" : "This custom page is currently unavailable."}</p>
        <button type="button" className="btn btn-emerald btn-sm" onClick={onBack}>
          <ArrowLeft size={15} /> {ur ? "ہوم پر واپس جائیں" : "Back to Home"}
        </button>
      </div>
    );
  }

  const toggleCheck = (idx: number) => {
    const key = `${page.id}:${idx}`;
    setCheckedMap((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const title = ur && page.titleUr?.trim() ? page.titleUr : page.titleEn;
  const subtitle = ur && page.subtitleUr?.trim() ? page.subtitleUr : page.subtitleEn;
  const content = ur && page.contentUr?.trim() ? page.contentUr : page.contentEn;
  const actionHref = safeHttps(page.actionUrl);
  const actionLabel = ur && page.actionLabelUr?.trim() ? page.actionLabelUr : page.actionLabelEn;
  const heroImg = safeImage(page.imageUrl);
  const items = Array.isArray(page.items) ? page.items : [];

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 14,
          }}
        >
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={onBack}>
                <ArrowLeft size={14} /> {ur ? "واپس" : "Back"}
              </button>
              <span className="pill pill-emerald">
                <Sparkles size={12} /> {ur ? "خصوصی فیچر" : "Featured"}
              </span>
            </div>
            <h2 className="section-title" style={{ margin: "4px 0 4px" }}>
              {title}
            </h2>
            {subtitle && (
              <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.92rem" }}>{subtitle}</p>
            )}
          </div>

          {actionHref && (
            <a
              href={actionHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-gold btn-sm"
            >
              {actionLabel || (ur ? "مزید کھولیں" : "Open Resource")} <ExternalLink size={14} />
            </a>
          )}
        </div>

        {heroImg && (
          <img
            src={heroImg}
            alt={title}
            style={{
              width: "100%",
              maxHeight: 280,
              objectFit: "cover",
              borderRadius: 14,
              marginBottom: 16,
              border: "1px solid var(--border)",
            }}
          />
        )}

        {content && (
          <div
            style={{
              whiteSpace: "pre-wrap",
              lineHeight: 1.75,
              fontSize: "0.96rem",
              color: "var(--text)",
            }}
          >
            {content}
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="card">
          <h3 className="section-title" style={{ marginBottom: 12 }}>
            <Layers size={18} />
            {page.pageType === "checklist"
              ? ur
                ? "مکمل چیک لسٹ"
                : "Interactive Checklist"
              : ur
              ? "تفصیلات اور کارڈز"
              : "Details & Highlights"}
          </h3>

          <div
            className={page.pageType === "feature_cards" ? "grid-2" : undefined}
            style={
              page.pageType === "feature_cards"
                ? undefined
                : { display: "grid", gap: 10 }
            }
          >
            {items.map((item, idx) => {
              const itemTitle = ur && item.titleUr?.trim() ? item.titleUr : item.titleEn;
              const itemBody = ur && item.bodyUr?.trim() ? item.bodyUr : item.bodyEn;
              const itemLink = safeHttps(item.linkUrl);
              const checkKey = `${page.id}:${idx}`;
              const isChecked = Boolean(checkedMap[checkKey]);

              return (
                <div
                  key={idx}
                  role={page.pageType === "checklist" ? "checkbox" : undefined}
                  aria-checked={page.pageType === "checklist" ? isChecked : undefined}
                  tabIndex={page.pageType === "checklist" ? 0 : undefined}
                  onClick={page.pageType === "checklist" ? () => toggleCheck(idx) : undefined}
                  onKeyDown={
                    page.pageType === "checklist"
                      ? (e) => {
                          if (e.key === " " || e.key === "Enter") {
                            e.preventDefault();
                            toggleCheck(idx);
                          }
                        }
                      : undefined
                  }
                  style={{
                    padding: "14px 16px",
                    borderRadius: 14,
                    border: "1px solid var(--border)",
                    background: isChecked ? "var(--emerald-100)" : "var(--bg)",
                    cursor: page.pageType === "checklist" ? "pointer" : "default",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                  }}
                >
                  {page.pageType === "checklist" && (
                    <span style={{ color: "var(--emerald-800)", marginTop: 2, flexShrink: 0 }}>
                      {isChecked ? <CheckSquare size={19} /> : <Square size={19} />}
                    </span>
                  )}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong
                      style={{
                        display: "block",
                        fontSize: "0.96rem",
                        color: "var(--emerald-950)",
                        textDecoration:
                          page.pageType === "checklist" && isChecked ? "line-through" : "none",
                      }}
                    >
                      {itemTitle}
                    </strong>
                    {itemBody && (
                      <div
                        style={{
                          marginTop: 5,
                          fontSize: "0.86rem",
                          color: "var(--muted)",
                          whiteSpace: "pre-line",
                        }}
                      >
                        {itemBody}
                      </div>
                    )}
                  </div>

                  {itemLink && (
                    <a
                      href={itemLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline btn-sm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
