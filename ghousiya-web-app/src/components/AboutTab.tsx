import { ExternalLink, FileText, Globe, Info, Mail, Phone, ShieldCheck } from "lucide-react";
import type { AboutSectionRecord, BrandingSettings } from "../types";

interface AboutTabProps {
  ur: boolean;
  brandName: string;
  brandTagline: string;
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

export function AboutTab({ ur, brandName, brandTagline, branding, sections }: AboutTabProps) {
  const websiteUrl = safeHttps(branding.websiteUrl);
  const termsUrl = safeHttps(branding.termsUrl);
  const privacyUrl = safeHttps(branding.privacyUrl);
  const logoUrl = safeImage(branding.webAppIconUrl) || safeImage(branding.logoUrl);

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="hero" style={{ marginBottom: 0 }}>
        <div className="hero-copy" style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          {logoUrl && (
            <img
              src={logoUrl}
              alt={brandName}
              style={{ width: 68, height: 68, borderRadius: 16, objectFit: "cover", border: "2px solid var(--gold-400)" }}
            />
          )}
          <div>
            <h1 style={{ marginBottom: 4 }}>{ur ? `${brandName} کے بارے میں` : `About ${brandName}`}</h1>
            <p style={{ marginBottom: 0 }}>{brandTagline}</p>
          </div>
        </div>
      </section>

      {sections.length === 0 ? (
        <div className="card empty-state">
          <Info size={28} style={{ opacity: 0.55, marginBottom: 8 }} />
          <div>
            {ur
              ? "ہمارے بارے میں معلومات جلد شامل کی جائیں گی۔"
              : "About Us details will appear here once published by Super Admin."}
          </div>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {sections.map((sec) => {
            const img = safeImage(sec.imageUrl);
            const title = ur ? sec.titleUr?.trim() || sec.titleEn : sec.titleEn;
            const body = ur ? sec.contentUr?.trim() || sec.contentEn : sec.contentEn;
            return (
              <article key={sec.id} className="card" style={{ display: "grid", gap: 12 }}>
                {img && (
                  <img
                    src={img}
                    alt={title}
                    style={{ width: "100%", maxHeight: 280, objectFit: "cover", borderRadius: 14, background: "var(--emerald-100)" }}
                  />
                )}
                <h2 style={{ margin: 0, fontSize: "1.2rem", color: "var(--emerald-950)" }}>{title}</h2>
                <p style={{ margin: 0, color: "var(--text)", whiteSpace: "pre-line", fontSize: "0.96rem", lineHeight: 1.7 }}>
                  {body}
                </p>
              </article>
            );
          })}
        </div>
      )}

      <div className="grid-2">
        {(branding.supportEmail || branding.supportPhone || websiteUrl) && (
          <section className="card" style={{ display: "grid", gap: 10 }}>
            <h3 className="section-title" style={{ margin: 0 }}>
              <Info size={18} /> {ur ? "رابطہ کی معلومات" : "Contact Information"}
            </h3>
            {branding.supportEmail && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.92rem" }}>
                <Mail size={16} style={{ color: "var(--emerald-800)" }} />
                <a href={`mailto:${branding.supportEmail}`}>{branding.supportEmail}</a>
              </div>
            )}
            {branding.supportPhone && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.92rem" }}>
                <Phone size={16} style={{ color: "var(--emerald-800)" }} />
                <a href={`tel:${branding.supportPhone.replace(/[^+\d]/g, "")}`}>{branding.supportPhone}</a>
              </div>
            )}
            {websiteUrl && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.92rem" }}>
                <Globe size={16} style={{ color: "var(--emerald-800)" }} />
                <a href={websiteUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  {websiteUrl} <ExternalLink size={13} />
                </a>
              </div>
            )}
          </section>
        )}

        {(termsUrl || privacyUrl) && (
          <section className="card" style={{ display: "grid", gap: 10 }}>
            <h3 className="section-title" style={{ margin: 0 }}>
              <ShieldCheck size={18} /> {ur ? "قوانین اور پالیسیاں" : "Legal & Policies"}
            </h3>
            {termsUrl && (
              <a
                href={termsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ justifyContent: "space-between" }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <FileText size={15} /> {ur ? "شرائط و ضوابط" : "Terms & Conditions"}
                </span>
                <ExternalLink size={14} />
              </a>
            )}
            {privacyUrl && (
              <a
                href={privacyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm"
                style={{ justifyContent: "space-between" }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <ShieldCheck size={15} /> {ur ? "پرائیویسی پالیسی" : "Privacy Policy"}
                </span>
                <ExternalLink size={14} />
              </a>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
