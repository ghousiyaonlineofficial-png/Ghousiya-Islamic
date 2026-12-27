import { useEffect, useState } from "react";
import { addDoc, collection, doc, serverTimestamp, setDoc } from "firebase/firestore";
import {
  Check,
  Eye,
  Globe,
  LayoutTemplate,
  Monitor,
  Palette,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { db } from "../firebase";
import type { BrandingSettings, Language } from "../types";
import {
  applyThemeTemplate,
  DEFAULT_THEME_ID,
  getThemeTemplate,
  THEME_TEMPLATES,
  type ThemeTemplate,
} from "../utils/themeTemplates";

interface ThemeTemplatesViewProps {
  branding: BrandingSettings;
  actorUid: string;
  actorEmail: string;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function ThemeTemplatesView({
  branding,
  actorUid,
  actorEmail,
  lang,
  onNotify,
}: ThemeTemplatesViewProps) {
  const ur = lang === "ur";
  const [masterId, setMasterId] = useState<string>(branding.themeTemplateId || DEFAULT_THEME_ID);
  const [superAdminId, setSuperAdminId] = useState<string>(branding.superAdminThemeId || "");
  const [areaAdminId, setAreaAdminId] = useState<string>(branding.areaAdminThemeId || "");
  const [webAppId, setWebAppId] = useState<string>(branding.webAppThemeId || "");
  const [androidId, setAndroidId] = useState<string>(branding.androidThemeId || "");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMasterId(branding.themeTemplateId || DEFAULT_THEME_ID);
    setSuperAdminId(branding.superAdminThemeId || "");
    setAreaAdminId(branding.areaAdminThemeId || "");
    setWebAppId(branding.webAppThemeId || "");
    setAndroidId(branding.androidThemeId || "");
  }, [
    branding.themeTemplateId,
    branding.superAdminThemeId,
    branding.areaAdminThemeId,
    branding.webAppThemeId,
    branding.androidThemeId,
  ]);

  const savedSuperId = branding.superAdminThemeId || branding.themeTemplateId || DEFAULT_THEME_ID;
  const activeMaster = getThemeTemplate(masterId);

  const handleSelectPreview = (tpl: ThemeTemplate) => {
    setMasterId(tpl.id);
    setPreviewId(tpl.id);
    applyThemeTemplate(tpl.id);
  };

  const handleRevertPreview = () => {
    setMasterId(branding.themeTemplateId || DEFAULT_THEME_ID);
    setSuperAdminId(branding.superAdminThemeId || "");
    setAreaAdminId(branding.areaAdminThemeId || "");
    setWebAppId(branding.webAppThemeId || "");
    setAndroidId(branding.androidThemeId || "");
    setPreviewId(null);
    applyThemeTemplate(savedSuperId);
  };

  const persistThemes = async (
    nextMaster: string,
    overrides: {
      superAdminThemeId: string | null;
      areaAdminThemeId: string | null;
      webAppThemeId: string | null;
      androidThemeId: string | null;
    },
    summaryText: string,
    successMsg: string
  ) => {
    if (!db) return;
    setSaving(true);
    try {
      const payload = {
        themeTemplateId: getThemeTemplate(nextMaster).id,
        superAdminThemeId: overrides.superAdminThemeId,
        areaAdminThemeId: overrides.areaAdminThemeId,
        webAppThemeId: overrides.webAppThemeId,
        androidThemeId: overrides.androidThemeId,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, "app_settings", "branding"), payload, { merge: true });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "UPDATE_THEME_TEMPLATE",
        targetCollection: "app_settings",
        targetId: "branding",
        summary: summaryText,
        newValues: {
          themeTemplateId: payload.themeTemplateId,
          superAdminThemeId: payload.superAdminThemeId,
          areaAdminThemeId: payload.areaAdminThemeId,
          webAppThemeId: payload.webAppThemeId,
          androidThemeId: payload.androidThemeId,
        },
        createdAt: serverTimestamp(),
      }).catch(() => {});
      setPreviewId(null);
      applyThemeTemplate(payload.superAdminThemeId || payload.themeTemplateId);
      onNotify(successMsg);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save theme templates", true);
    } finally {
      setSaving(false);
    }
  };

  const applyTemplateAsDefault = async (tpl: ThemeTemplate) => {
    setMasterId(tpl.id);
    setSuperAdminId("");
    setAreaAdminId("");
    setWebAppId("");
    setAndroidId("");
    await persistThemes(
      tpl.id,
      {
        superAdminThemeId: null,
        areaAdminThemeId: null,
        webAppThemeId: null,
        androidThemeId: null,
      },
      `Set "${tpl.nameEn}" (${tpl.id}) as the platform default theme for ALL panels & Android app`,
      ur
        ? `"${tpl.nameUr}" اب تمام پینلز اور اینڈرائیڈ ایپ کا ڈیفالٹ تھیم بن گیا ہے!`
        : `"${tpl.nameEn}" is now the default theme across ALL panels & Android app!`
    );
  };

  const handleApplyAll = async () => {
    const tpl = getThemeTemplate(masterId);
    await applyTemplateAsDefault(tpl);
  };

  const handleSaveOverrides = async () => {
    const clean = (v: string) => (v.trim() ? getThemeTemplate(v.trim()).id : null);
    const sa = clean(superAdminId);
    const aa = clean(areaAdminId);
    const wa = clean(webAppId);
    const an = clean(androidId);
    const tpl = getThemeTemplate(masterId);
    await persistThemes(
      tpl.id,
      {
        superAdminThemeId: sa,
        areaAdminThemeId: aa,
        webAppThemeId: wa,
        androidThemeId: an,
      },
      `Updated per-panel theme setup (master: ${tpl.id}, sa: ${sa || "master"}, aa: ${aa || "master"}, web: ${wa || "master"}, android: ${an || "master"})`,
      ur
        ? "تمام پینلز کی الگ الگ تھیم سیٹنگز لائیو محفوظ ہو گئیں!"
        : "Per-panel theme setup saved live across the entire platform!"
    );
  };

  const handleResetDefault = async () => {
    setMasterId(DEFAULT_THEME_ID);
    setSuperAdminId("");
    setAreaAdminId("");
    setWebAppId("");
    setAndroidId("");
    const tpl = getThemeTemplate(DEFAULT_THEME_ID);
    await persistThemes(
      tpl.id,
      {
        superAdminThemeId: null,
        areaAdminThemeId: null,
        webAppThemeId: null,
        androidThemeId: null,
      },
      `Reset all panels & Android app to default "${tpl.nameEn}" template`,
      ur ? "تمام پینلز ڈیفالٹ ایمرلڈ اور گولڈ تھیم پر ری سیٹ ہو گئے!" : "Reset all panels to default Emerald & Gold template."
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <LayoutTemplate size={22} />
            {ur ? "12 تھیم ٹیمپلیٹس (مکمل سیٹ اپ)" : "12 Theme Templates (Full Platform Setup)"}
          </h2>
          <p>
            {ur
              ? "ایک کلک سے سپر ایڈمن، ایریا ایڈمن، پبلک ویب پینل اور اینڈرائیڈ ایپ کا پورا ڈیزائن اور رنگ لائیو تبدیل کریں۔"
              : "Switch the complete color system and visual mood of Super Admin, Area Admin, Public Web Panel, and Android Users App live."}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {previewId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={handleRevertPreview} disabled={saving}>
              <Eye size={14} /> {ur ? "پریویو واپس کریں" : "Revert Preview"}
            </button>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={handleResetDefault} disabled={saving}>
            <RotateCcw size={14} /> {ur ? "ڈیفالٹ پر واپس" : "Reset Default"}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleApplyAll} disabled={saving}>
            <Sparkles size={16} />{" "}
            {saving
              ? ur
                ? "محفوظ ہو رہا ہے..."
                : "Applying..."
              : ur
                ? "سب پینلز پر لائیو لاگو کریں"
                : "Apply to ALL Panels (1-Click)"}
          </button>
        </div>
      </div>

      {/* Selected Master Banner */}
      <div
        className="card"
        style={{
          background: `linear-gradient(125deg, ${activeMaster.vars.emerald950}, ${activeMaster.vars.emerald800})`,
          color: "#ffffff",
          border: `1px solid ${activeMaster.vars.gold500}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: activeMaster.vars.gold500,
              color: activeMaster.vars.emerald950,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Palette size={24} />
          </div>
          <div>
            <div style={{ fontSize: "0.76rem", opacity: 0.85, letterSpacing: "0.04em", textTransform: "uppercase" }}>
              {previewId
                ? ur
                  ? "لائیو پریویو موڈ (ڈیفالٹ سیٹ کرنے کے لیے بٹن دبائیں)"
                  : "Live Local Preview (Click Set as Default to Save)"
                : ur
                  ? "موجودہ ڈیفالٹ تھیم (سپر ایڈمن کی منتخب کردہ)"
                  : "Active Platform Default Theme (Super Admin Selection)"}
            </div>
            <div style={{ fontSize: "1.18rem", fontWeight: 700, marginTop: 2 }}>
              {activeMaster.nameEn} · {activeMaster.nameUr}
            </div>
            <div style={{ fontSize: "0.82rem", opacity: 0.85 }}>
              {ur
                ? "جو تھیم آپ یہاں سے منتخب کر کے محفوظ کریں گے وہی تمام صارفین، ویب پینل اور ایڈمن پینلز کا ڈیفالٹ ہوگا۔"
                : "Whichever theme you set here becomes the live default for Android App, Public Web Panel, and Admin Panels."}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {[activeMaster.vars.emerald950, activeMaster.vars.emerald700, activeMaster.vars.gold500, activeMaster.vars.gold300, activeMaster.vars.bg].map(
              (hex, idx) => (
                <span
                  key={idx}
                  title={hex}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: "50%",
                    background: hex,
                    border: "2px solid rgba(255,255,255,0.65)",
                    display: "inline-block",
                  }}
                />
              )
            )}
          </div>
          {previewId && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={saving}
              onClick={handleApplyAll}
              style={{
                background: activeMaster.vars.gold500,
                color: activeMaster.vars.emerald950,
                fontWeight: 700,
                border: "none",
              }}
            >
              <Check size={14} /> {ur ? "ڈیفالٹ سیٹ کریں" : "Set as Default"}
            </button>
          )}
        </div>
      </div>

      {/* 12 Template Gallery Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(265px, 1fr))",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {THEME_TEMPLATES.map((tpl, index) => {
          const isSelected = masterId === tpl.id;
          const isLiveMaster = (branding.themeTemplateId || DEFAULT_THEME_ID) === tpl.id;
          const v = tpl.vars;
          return (
            <div
              key={tpl.id}
              role="button"
              tabIndex={0}
              className={`template-card ${isSelected ? "template-card-selected" : ""}`}
              onClick={() => handleSelectPreview(tpl)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectPreview(tpl);
                }
              }}
              style={{
                animationDelay: `${index * 0.03}s`,
                textAlign: "start",
                background: "var(--surface)",
                border: isSelected ? `2px solid ${v.gold500}` : "1px solid var(--border)",
                borderRadius: "var(--radius)",
                padding: 12,
                cursor: "pointer",
                boxShadow: isSelected ? `0 8px 24px ${v.emerald900}28` : "var(--shadow)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
                color: "var(--text)",
              }}
            >
              {/* Miniature Layout Preview */}
              <div
                style={{
                  width: "100%",
                  height: 112,
                  borderRadius: `calc(${v.radius} * 0.65)`,
                  overflow: "hidden",
                  border: `1px solid ${v.border}`,
                  display: "flex",
                  background: v.bg,
                }}
              >
                {/* Mini sidebar */}
                <div
                  style={{
                    width: "28%",
                    background: `linear-gradient(180deg, ${v.emerald950}, ${v.emerald900})`,
                    padding: "8px 6px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 5,
                  }}
                >
                  <div style={{ height: 7, width: "75%", borderRadius: 4, background: v.gold400 }} />
                  <div style={{ height: 6, width: "100%", borderRadius: 4, background: v.gold500, marginTop: 4 }} />
                  <div style={{ height: 5, width: "85%", borderRadius: 4, background: "rgba(255,255,255,0.28)" }} />
                  <div style={{ height: 5, width: "70%", borderRadius: 4, background: "rgba(255,255,255,0.22)" }} />
                  <div style={{ height: 5, width: "80%", borderRadius: 4, background: "rgba(255,255,255,0.2)" }} />
                </div>

                {/* Mini content area */}
                <div style={{ flex: 1, padding: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div
                    style={{
                      height: 22,
                      borderRadius: 6,
                      background: v.emerald800,
                      padding: "0 8px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ height: 5, width: "48%", borderRadius: 3, background: "#ffffff" }} />
                    <div style={{ height: 9, width: 22, borderRadius: 99, background: v.gold500 }} />
                  </div>
                  <div style={{ display: "flex", gap: 6, flex: 1 }}>
                    <div
                      style={{
                        flex: 1,
                        background: v.surface,
                        border: `1px solid ${v.border}`,
                        borderRadius: 6,
                        padding: 6,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div style={{ height: 4, width: "70%", borderRadius: 3, background: v.muted, opacity: 0.45 }} />
                      <div style={{ height: 8, width: "52%", borderRadius: 3, background: v.emerald900 }} />
                      <div style={{ height: 4, width: "90%", borderRadius: 3, background: v.emerald100 }} />
                    </div>
                    <div
                      style={{
                        flex: 1,
                        background: v.gold100,
                        border: `1px solid ${v.gold300}`,
                        borderRadius: 6,
                        padding: 6,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                      }}
                    >
                      <div style={{ height: 4, width: "65%", borderRadius: 3, background: v.gold600, opacity: 0.6 }} />
                      <div style={{ height: 8, width: "48%", borderRadius: 3, background: v.gold600 }} />
                      <div style={{ height: 4, width: "85%", borderRadius: 3, background: v.gold300 }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Meta */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: "0.94rem", color: "var(--text)" }}>
                    {index + 1}. {tpl.nameEn}
                  </div>
                  <div style={{ fontSize: "0.84rem", color: "var(--muted)", marginTop: 2 }}>{tpl.nameUr}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>{tpl.mood}</div>
                </div>
                {isSelected ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "3px 9px",
                      borderRadius: 99,
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      background: v.emerald900,
                      color: "#ffffff",
                      flexShrink: 0,
                    }}
                  >
                    <Check size={12} /> {ur ? "منتخب" : "Selected"}
                  </span>
                ) : isLiveMaster ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "3px 9px",
                      borderRadius: 99,
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      background: "#d1fae5",
                      color: "#065f46",
                      flexShrink: 0,
                    }}
                  >
                    {ur ? "لائیو" : "Live"}
                  </span>
                ) : null}
              </div>

              {/* Swatch Row */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ display: "flex", gap: 5 }}>
                  {[v.emerald950, v.emerald800, v.emerald700, v.gold500, v.emerald100, v.bg].map((hex, i) => (
                    <span
                      key={i}
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: "50%",
                        background: hex,
                        border: "1px solid rgba(0,0,0,0.14)",
                        display: "inline-block",
                      }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={saving}
                  onClick={(e) => {
                    e.stopPropagation();
                    void applyTemplateAsDefault(tpl);
                  }}
                  style={{
                    padding: "4px 10px",
                    fontSize: "0.73rem",
                    fontWeight: 700,
                    background: isLiveMaster ? "#d1fae5" : v.emerald900,
                    color: isLiveMaster ? "#065f46" : "#ffffff",
                    border: "none",
                    borderRadius: 8,
                    cursor: "pointer",
                  }}
                >
                  {isLiveMaster
                    ? ur ? "ڈیفالٹ ہے ✓" : "Active Default ✓"
                    : ur ? "ڈیفالٹ سیٹ کریں" : "Set as Default"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Per-Panel Custom Overrides */}
      <div className="card">
        <h3 style={{ marginBottom: 4 }}>
          {ur ? "ہر پینل کے لیے الگ ٹیمپلیٹ منتخب کریں (اختیاری)" : "Per-Panel Theme Overrides (Optional)"}
        </h3>
        <p style={{ color: "var(--muted)", fontSize: "0.86rem", marginBottom: 16 }}>
          {ur
            ? "اگر آپ چاہیں تو سپر ایڈمن، ایریا ایڈمن، پبلک ویب پینل اور اینڈرائیڈ ایپ کے لیے الگ الگ ٹیمپلیٹس بھی سیٹ کر سکتے ہیں۔"
            : "Leave a panel on 'Use Master Template' to stay unified, or assign a dedicated template per platform."}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 14,
            marginBottom: 16,
          }}
        >
          <div className="field">
            <label htmlFor="tpl-super-admin" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Monitor size={15} /> {ur ? "سپر ایڈمن پینل" : "Super Admin Panel"}
            </label>
            <select id="tpl-super-admin" value={superAdminId} onChange={(e) => setSuperAdminId(e.target.value)}>
              <option value="">{ur ? `ماسٹر ٹیمپلیٹ (${activeMaster.nameEn})` : `Use Master (${activeMaster.nameEn})`}</option>
              {THEME_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nameEn} ({t.nameUr})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="tpl-area-admin" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Users size={15} /> {ur ? "ایریا ایڈمن پینل" : "Area Admin Panel"}
            </label>
            <select id="tpl-area-admin" value={areaAdminId} onChange={(e) => setAreaAdminId(e.target.value)}>
              <option value="">{ur ? `ماسٹر ٹیمپلیٹ (${activeMaster.nameEn})` : `Use Master (${activeMaster.nameEn})`}</option>
              {THEME_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nameEn} ({t.nameUr})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="tpl-web-app" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Globe size={15} /> {ur ? "پبلک ویب پینل" : "Public Web Panel"}
            </label>
            <select id="tpl-web-app" value={webAppId} onChange={(e) => setWebAppId(e.target.value)}>
              <option value="">{ur ? `ماسٹر ٹیمپلیٹ (${activeMaster.nameEn})` : `Use Master (${activeMaster.nameEn})`}</option>
              {THEME_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nameEn} ({t.nameUr})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="tpl-android" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Smartphone size={15} /> {ur ? "اینڈرائیڈ یوزرز ایپ" : "Android Users App"}
            </label>
            <select id="tpl-android" value={androidId} onChange={(e) => setAndroidId(e.target.value)}>
              <option value="">{ur ? `ماسٹر ٹیمپلیٹ (${activeMaster.nameEn})` : `Use Master (${activeMaster.nameEn})`}</option>
              {THEME_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nameEn} ({t.nameUr})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={handleSaveOverrides} disabled={saving}>
            <Save size={15} /> {saving ? (ur ? "محفوظ ہو رہا ہے..." : "Saving...") : ur ? "الگ سیٹنگز لائیو محفوظ کریں" : "Save Panel Setup Live"}
          </button>
          <button type="button" className="btn btn-outline" onClick={handleApplyAll} disabled={saving}>
            <Sparkles size={15} /> {ur ? "تمام 4 پینلز ایک جیسے کریں" : "Sync All 4 Panels to Master"}
          </button>
        </div>
      </div>
    </div>
  );
}
