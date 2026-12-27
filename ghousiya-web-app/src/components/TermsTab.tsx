import { ExternalLink, FileText, Mail, ShieldCheck } from "lucide-react";
import type { AboutSectionRecord, BrandingSettings } from "../types";

interface TermsTabProps {
  ur: boolean;
  brandName: string;
  branding: BrandingSettings;
  sections: AboutSectionRecord[];
}

const safeHttps = (val?: string | null): string | null => {
  const t = val?.trim();
  return t && t.startsWith("https://") ? t : null;
};

const safeImage = (val?: string | null): string | null => {
  const t = val?.trim();
  return t && (t.startsWith("https://") || t.startsWith("data:image/")) ? t : null;
};

export function TermsTab({ ur, brandName, branding, sections }: TermsTabProps) {
  const externalTermsUrl = safeHttps(branding.termsUrl);
  const privacyUrl = safeHttps(branding.privacyUrl);

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="hero" style={{ marginBottom: 0 }}>
        <div className="hero-copy">
          <h1 style={{ marginBottom: 6 }}>
            {ur ? "شرائط و ضوابط" : "Terms & Conditions"}
          </h1>
          <p style={{ marginBottom: 0 }}>
            {ur
              ? `${brandName} کے استعمال کے لیے آفیشل شرائط، قواعد اور پالیسیاں۔`
              : `Official terms, usage guidelines, and policies for ${brandName}.`}
          </p>
        </div>
      </section>

      {sections.length === 0 ? (
        <div className="card empty-state">
          <FileText size={28} style={{ opacity: 0.55, marginBottom: 8 }} />
          <div>
            {ur
              ? "شرائط و ضوابط جلد شائع کیے جائیں گے۔"
              : "Terms & Conditions will appear here once published by Super Admin."}
          </div>
          {externalTermsUrl && (
            <div style={{ marginTop: 12 }}>
              <a
                href={externalTermsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-emerald btn-sm"
              >
                {ur ? "بیرونی شرائط و ضوابط دیکھیں" : "Open Terms Document"} <ExternalLink size={14} />
              </a>
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {sections.map((sec, idx) => {
            const img = safeImage(sec.imageUrl);
            const title = ur ? sec.titleUr?.trim() || sec.titleEn : sec.titleEn;
            const body = ur ? sec.contentUr?.trim() || sec.contentEn : sec.contentEn;
            return (
              <article key={sec.id} className="card" style={{ display: "grid", gap: 10 }}>
                {img && (
                  <img
                    src={img}
                    alt={title}
                    style={{ width: "100%", maxHeight: 240, objectFit: "cover", borderRadius: 14, background: "var(--emerald-100)" }}
                  />
                )}
                <h2 style={{ margin: 0, fontSize: "1.12rem", color: "var(--emerald-950)", display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="pill pill-emerald">{idx + 1}</span>
                  <span>{title}</span>
                </h2>
                <p style={{ margin: 0, color: "var(--text)", whiteSpace: "pre-line", fontSize: "0.95rem", lineHeight: 1.7 }}>
                  {body}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {(externalTermsUrl || privacyUrl || branding.supportEmail) && (
        <section className="card" style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {externalTermsUrl && (
              <a href={externalTermsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                <FileText size={15} /> {ur ? "مکمل PDF / بیرونی لنک" : "External Terms Link"} <ExternalLink size={13} />
              </a>
            )}
            {privacyUrl && (
              <a href={privacyUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
                <ShieldCheck size={15} /> {ur ? "پرائیویسی پالیسی" : "Privacy Policy"} <ExternalLink size={13} />
              </a>
            )}
          </div>
          {branding.supportEmail && (
            <a
              href={`mailto:${branding.supportEmail}`}
              style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.86rem", color: "var(--emerald-800)", textDecoration: "none", fontWeight: 600 }}
            >
              <Mail size={15} /> {branding.supportEmail}
            </a>
          )}
        </section>
      )}
    </div>
  );
}
