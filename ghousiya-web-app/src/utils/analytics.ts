import { doc, type Firestore, increment, serverTimestamp, setDoc } from "firebase/firestore";

export type WebAnalyticsMetric =
  | "webVisits"
  | "uniqueWebVisitors"
  | "apkDownloads"
  | "playStoreClicks"
  | "masjidViews"
  | "quranViews"
  | "communityViews"
  | "directionsClicks";

const VISIT_SESSION_KEY = "ghousiya_web_visit_logged";
const UNIQUE_VISITOR_KEY = "ghousiya_web_unique_v1";

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function trackAnalyticsIncrements(
  db: Firestore | null,
  metrics: Partial<Record<WebAnalyticsMetric, number>>
): Promise<void> {
  if (!db) return;
  const entries = Object.entries(metrics).filter(([, v]) => typeof v === "number" && v > 0 && v <= 5);
  if (entries.length === 0) return;

  const dateStr = getTodayDateString();
  const summaryPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  const dailyPayload: Record<string, unknown> = { date: dateStr, updatedAt: serverTimestamp() };

  for (const [key, val] of entries) {
    summaryPayload[key] = increment(val as number);
    dailyPayload[key] = increment(val as number);
  }

  await Promise.all([
    setDoc(doc(db, "platform_analytics", "summary"), summaryPayload, { merge: true }),
    setDoc(doc(db, "platform_analytics", `daily_${dateStr}`), dailyPayload, { merge: true }),
  ]).catch(() => {
    // Analytics must never interrupt user flows.
  });
}

export function trackWebSessionVisit(db: Firestore | null): void {
  if (!db) return;
  let shouldCountSession = false;
  let isUniqueVisitor = false;
  try {
    if (!sessionStorage.getItem(VISIT_SESSION_KEY)) {
      sessionStorage.setItem(VISIT_SESSION_KEY, "1");
      shouldCountSession = true;
    }
    if (!localStorage.getItem(UNIQUE_VISITOR_KEY)) {
      localStorage.setItem(UNIQUE_VISITOR_KEY, "1");
      isUniqueVisitor = true;
    }
  } catch {
    shouldCountSession = true;
  }

  if (!shouldCountSession && !isUniqueVisitor) return;

  const payload: Partial<Record<WebAnalyticsMetric, number>> = {};
  if (shouldCountSession) payload.webVisits = 1;
  if (isUniqueVisitor) payload.uniqueWebVisitors = 1;
  void trackAnalyticsIncrements(db, payload);
}

const sessionTabLogged = new Set<string>();

export function trackWebTabViewOnce(
  db: Firestore | null,
  metric: "masjidViews" | "quranViews" | "communityViews"
): void {
  if (!db || sessionTabLogged.has(metric)) return;
  sessionTabLogged.add(metric);
  void trackAnalyticsIncrements(db, { [metric]: 1 });
}
