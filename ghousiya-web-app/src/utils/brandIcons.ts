export function safeIconUrl(val?: string | null): string | null {
  const t = val?.trim();
  if (!t) return null;
  if (t.startsWith("https://") || t.startsWith("data:image/")) return t;
  return null;
}

export function resolveWebAppIcon(branding?: {
  webAppIconUrl?: string | null;
  logoUrl?: string | null;
}): string | null {
  return safeIconUrl(branding?.webAppIconUrl) || safeIconUrl(branding?.logoUrl);
}

export function resolveFaviconIcon(branding?: {
  faviconUrl?: string | null;
  webAppIconUrl?: string | null;
  logoUrl?: string | null;
}): string | null {
  return (
    safeIconUrl(branding?.faviconUrl) ||
    safeIconUrl(branding?.webAppIconUrl) ||
    safeIconUrl(branding?.logoUrl)
  );
}

const DYNAMIC_ICON_ATTR = "data-ghousiya-dynamic-icon";

function upsertIconLink(rel: string, href: string | null) {
  const existing = document.head.querySelector<HTMLLinkElement>(
    `link[rel="${rel}"][${DYNAMIC_ICON_ATTR}="true"]`
  );
  if (!href) {
    if (existing) existing.remove();
    return;
  }
  const el = existing || document.createElement("link");
  el.rel = rel;
  el.setAttribute(DYNAMIC_ICON_ATTR, "true");
  el.href = href;
  if (!existing) document.head.appendChild(el);
}

export function applyBrowserIcons(
  faviconUrl: string | null,
  appleTouchIconUrl?: string | null
) {
  if (typeof document === "undefined") return;
  const safeFav = safeIconUrl(faviconUrl);
  const safeApple = safeIconUrl(appleTouchIconUrl) || safeFav;
  upsertIconLink("icon", safeFav);
  upsertIconLink("shortcut icon", safeFav);
  upsertIconLink("apple-touch-icon", safeApple);
}

export function cacheAndApplyBrowserIcons(
  cachePrefix: string,
  branding?: {
    faviconUrl?: string | null;
    webAppIconUrl?: string | null;
    logoUrl?: string | null;
  }
) {
  const favicon = resolveFaviconIcon(branding);
  const appleIcon = resolveWebAppIcon(branding) || favicon;
  applyBrowserIcons(favicon, appleIcon);
  if (typeof window === "undefined") return;
  try {
    if (favicon) localStorage.setItem(`${cachePrefix}_favicon`, favicon);
    else localStorage.removeItem(`${cachePrefix}_favicon`);
    if (appleIcon) localStorage.setItem(`${cachePrefix}_webicon`, appleIcon);
    else localStorage.removeItem(`${cachePrefix}_webicon`);
  } catch {
    // Ignore storage quota errors for large data URLs
  }
}

export function applyCachedBrowserIcons(cachePrefix: string) {
  if (typeof window === "undefined") return;
  try {
    const cachedFav = localStorage.getItem(`${cachePrefix}_favicon`);
    const cachedApple = localStorage.getItem(`${cachePrefix}_webicon`);
    if (cachedFav || cachedApple) {
      applyBrowserIcons(cachedFav, cachedApple);
    }
  } catch {
    // Ignore storage errors
  }
}
