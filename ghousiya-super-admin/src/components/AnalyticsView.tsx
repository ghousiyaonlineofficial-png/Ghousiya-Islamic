import { useMemo } from "react";
import { deleteDoc, doc } from "firebase/firestore";
import {
  Activity,
  BarChart3,
  BookOpen,
  Building2,
  Download,
  ExternalLink,
  Globe,
  MessageSquare,
  Navigation,
  Smartphone,
  Trash2,
  TrendingUp,
  Users,
} from "lucide-react";
import { db } from "../firebase";
import type { Language, PlatformAnalyticsRecord } from "../types";

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function AnalyticsView({
  summary,
  dailyRows,
  totalUsers,
  totalMasjids,
  lang,
  onNotify,
}: {
  summary: PlatformAnalyticsRecord | null;
  dailyRows: PlatformAnalyticsRecord[];
  totalUsers: number;
  totalMasjids: number;
  lang: Language;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const ur = lang === "ur";
  const todayStr = getTodayDateString();

  const s = useMemo(() => {
    const base = summary || { id: "summary" };
    return {
      webVisits: base.webVisits ?? 0,
      uniqueWebVisitors: base.uniqueWebVisitors ?? 0,
      apkDownloads: base.apkDownloads ?? 0,
      playStoreClicks: base.playStoreClicks ?? 0,
      androidInstalls: base.androidInstalls ?? 0,
      androidAppOpens: base.androidAppOpens ?? 0,
      masjidViews: base.masjidViews ?? 0,
      directionsClicks: base.directionsClicks ?? 0,
      quranViews: base.quranViews ?? 0,
      communityViews: base.communityViews ?? 0,
    };
  }, [summary]);

  const totalDownloadsAndInstalls = s.apkDownloads + s.playStoreClicks + s.androidInstalls;

  const todayRow = useMemo(
    () => dailyRows.find((r) => r.date === todayStr || r.id === `daily_${todayStr}`) || null,
    [dailyRows, todayStr]
  );

  const last7Totals = useMemo(() => {
    const slice = dailyRows.slice(0, 7);
    return slice.reduce(
      (acc, r) => ({
        webVisits: acc.webVisits + (r.webVisits ?? 0),
        downloads: acc.downloads + (r.apkDownloads ?? 0) + (r.playStoreClicks ?? 0),
        installs: acc.installs + (r.androidInstalls ?? 0),
        appOpens: acc.appOpens + (r.androidAppOpens ?? 0),
      }),
      { webVisits: 0, downloads: 0, installs: 0, appOpens: 0 }
    );
  }, [dailyRows]);

  const chartDays = useMemo(() => [...dailyRows].slice(0, 14).reverse(), [dailyRows]);

  const maxChartValue = useMemo(() => {
    let maxVal = 1;
    for (const r of chartDays) {
      const visits = r.webVisits ?? 0;
      const dl = (r.apkDownloads ?? 0) + (r.playStoreClicks ?? 0) + (r.androidInstalls ?? 0);
      const opens = r.androidAppOpens ?? 0;
      maxVal = Math.max(maxVal, visits, dl, opens);
    }
    return maxVal;
  }, [chartDays]);

  const handleDeleteDailyRow = async (row: PlatformAnalyticsRecord) => {
    if (!db || !window.confirm(`Delete daily analytics record "${row.date || row.id}"?`)) return;
    try {
      await deleteDoc(doc(db, "platform_analytics", row.id));
      onNotify("Daily analytics row deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete analytics record.", true);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>
            <BarChart3 size={22} style={{ verticalAlign: "middle", marginInlineEnd: 8 }} />
            {ur ? "ایپ ڈاؤنلوڈز اور ویب وزٹس اینالیٹکس" : "App Downloads & Web Traffic Analytics"}
          </h2>
          <p>
            {ur
              ? "پبلک ویب پینل کے وزٹس، اے پی کے ڈاؤنلوڈز، اینڈرائیڈ انسٹالز اور صارفین کی سرگرمی کا لائیو ریکارڈ۔"
              : "Live telemetry of Public Web Panel visits, APK downloads, Play Store clicks, Android installs, and app opens."}
          </p>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="stats-grid">
        <div className="stat-card gold">
          <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Globe size={14} /> {ur ? "کل ویب وزٹس" : "Total Web Visits"}
          </div>
          <div className="stat-value">{s.webVisits.toLocaleString()}</div>
          <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
            {ur ? `آج: ${todayRow?.webVisits ?? 0}` : `Today: ${todayRow?.webVisits ?? 0}`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Users size={14} /> {ur ? "منفرد ویب صارفین" : "Unique Web Visitors"}
          </div>
          <div className="stat-value">{s.uniqueWebVisitors.toLocaleString()}</div>
          <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
            {ur ? `آج: ${todayRow?.uniqueWebVisitors ?? 0}` : `Today: ${todayRow?.uniqueWebVisitors ?? 0}`}
          </div>
        </div>

        <div className="stat-card gold">
          <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Download size={14} /> {ur ? "APK ڈاؤنلوڈ کلکس" : "APK Downloads"}
          </div>
          <div className="stat-value">{s.apkDownloads.toLocaleString()}</div>
          <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
            {ur ? `آج: ${todayRow?.apkDownloads ?? 0}` : `Today: ${todayRow?.apkDownloads ?? 0}`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <ExternalLink size={14} /> {ur ? "پلے اسٹور / لنک کلکس" : "Play Store / Update Clicks"}
          </div>
          <div className="stat-value">{s.playStoreClicks.toLocaleString()}</div>
          <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
            {ur ? `آج: ${todayRow?.playStoreClicks ?? 0}` : `Today: ${todayRow?.playStoreClicks ?? 0}`}
          </div>
        </div>

        <div className="stat-card gold">
          <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Smartphone size={14} /> {ur ? "اینڈرائیڈ ایپ انسٹالز" : "Android App Installs"}
          </div>
          <div className="stat-value">{s.androidInstalls.toLocaleString()}</div>
          <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
            {ur ? `آج: ${todayRow?.androidInstalls ?? 0}` : `Today: ${todayRow?.androidInstalls ?? 0}`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Activity size={14} /> {ur ? "اینڈرائیڈ ایپ اوپنز" : "Android App Opens"}
          </div>
          <div className="stat-value">{s.androidAppOpens.toLocaleString()}</div>
          <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
            {ur ? `آج: ${todayRow?.androidAppOpens ?? 0}` : `Today: ${todayRow?.androidAppOpens ?? 0}`}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <TrendingUp size={14} /> {ur ? "مجموعی ایپ ریچ" : "Combined Downloads & Installs"}
          </div>
          <div className="stat-value">{totalDownloadsAndInstalls.toLocaleString()}</div>
          <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
            {ur
              ? `رجسٹرڈ صارفین: ${totalUsers} • مساجد: ${totalMasjids}`
              : `Registered Users: ${totalUsers} • Masjids: ${totalMasjids}`}
          </div>
        </div>
      </div>

      {/* Period Comparison Card */}
      <div className="card">
        <h3>{ur ? "آج بمقابلہ آخری 7 دن بمقابلہ کل" : "Today vs Last 7 Days vs All-Time"}</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{ur ? "مدت" : "Period"}</th>
                <th>{ur ? "ویب وزٹس" : "Web Visits"}</th>
                <th>{ur ? "ڈاؤنلوڈ کلکس" : "Download Clicks"}</th>
                <th>{ur ? "اینڈرائیڈ انسٹالز" : "Android Installs"}</th>
                <th>{ur ? "ایپ اوپنز" : "App Opens"}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>{ur ? "آج" : "Today"} ({todayStr})</strong></td>
                <td>{(todayRow?.webVisits ?? 0).toLocaleString()}</td>
                <td>{((todayRow?.apkDownloads ?? 0) + (todayRow?.playStoreClicks ?? 0)).toLocaleString()}</td>
                <td>{(todayRow?.androidInstalls ?? 0).toLocaleString()}</td>
                <td>{(todayRow?.androidAppOpens ?? 0).toLocaleString()}</td>
              </tr>
              <tr>
                <td><strong>{ur ? "آخری 7 دن" : "Last 7 Days"}</strong></td>
                <td>{last7Totals.webVisits.toLocaleString()}</td>
                <td>{last7Totals.downloads.toLocaleString()}</td>
                <td>{last7Totals.installs.toLocaleString()}</td>
                <td>{last7Totals.appOpens.toLocaleString()}</td>
              </tr>
              <tr>
                <td><strong>{ur ? "مجموعی (All-Time)" : "All-Time Total"}</strong></td>
                <td>{s.webVisits.toLocaleString()}</td>
                <td>{(s.apkDownloads + s.playStoreClicks).toLocaleString()}</td>
                <td>{s.androidInstalls.toLocaleString()}</td>
                <td>{s.androidAppOpens.toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Feature Engagement Grid */}
      <div className="card">
        <h3>{ur ? "فیچر انگیجمنٹ (ویب + اینڈرائیڈ)" : "Feature Engagement (Web + Android)"}</h3>
        <div className="stats-grid" style={{ marginBottom: 0 }}>
          <div className="stat-card">
            <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Building2 size={14} /> {ur ? "مساجد ویوز" : "Masjid Views"}
            </div>
            <div className="stat-value">{s.masjidViews.toLocaleString()}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Navigation size={14} /> {ur ? "میپ ڈائریکشن کلکس" : "Directions Clicks"}
            </div>
            <div className="stat-value">{s.directionsClicks.toLocaleString()}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <BookOpen size={14} /> {ur ? "قرآن پاک ویوز" : "Quran Views"}
            </div>
            <div className="stat-value">{s.quranViews.toLocaleString()}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <MessageSquare size={14} /> {ur ? "کمیونٹی ویوز" : "Community Views"}
            </div>
            <div className="stat-value">{s.communityViews.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* 14-Day Bar Visualization */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{ur ? "آخری 14 دن کا روزانہ گراف" : "14-Day Activity Trend"}</h3>
          <div style={{ display: "flex", gap: 14, fontSize: "0.78rem", color: "var(--muted)", flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "var(--emerald-800, #0f5132)", display: "inline-block" }} />
              {ur ? "ویب وزٹس" : "Web Visits"}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "var(--gold-500, #c89b3c)", display: "inline-block" }} />
              {ur ? "ڈاؤنلوڈز/انسٹالز" : "Downloads & Installs"}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: "#2563eb", display: "inline-block" }} />
              {ur ? "ایپ اوپنز" : "App Opens"}
            </span>
          </div>
        </div>

        {chartDays.length === 0 ? (
          <div className="empty-state">
            {ur
              ? "ابھی تک روزانہ اینالیٹکس ریکارڈ نہیں ہوئے۔ جیسے ہی صارفین ویب یا ایپ کھولیں گے، ڈیٹا یہاں لائیو نظر آئے گا۔"
              : "No daily analytics recorded yet. Data will populate automatically as visitors open the Web Panel or Android App."}
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 10, overflowX: "auto", padding: "12px 4px 4px", minHeight: 190 }}>
            {chartDays.map((r) => {
              const visits = r.webVisits ?? 0;
              const dl = (r.apkDownloads ?? 0) + (r.playStoreClicks ?? 0) + (r.androidInstalls ?? 0);
              const opens = r.androidAppOpens ?? 0;
              const hVisits = Math.max(4, Math.round((visits / maxChartValue) * 130));
              const hDl = Math.max(4, Math.round((dl / maxChartValue) * 130));
              const hOpens = Math.max(4, Math.round((opens / maxChartValue) * 130));
              const shortLabel = (r.date || r.id.replace("daily_", "")).slice(5);
              return (
                <div key={r.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 46, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 136 }}>
                    <div
                      title={`Web Visits: ${visits}`}
                      style={{ width: 10, height: hVisits, borderRadius: "4px 4px 0 0", background: "var(--emerald-800, #0f5132)" }}
                    />
                    <div
                      title={`Downloads & Installs: ${dl}`}
                      style={{ width: 10, height: hDl, borderRadius: "4px 4px 0 0", background: "var(--gold-500, #c89b3c)" }}
                    />
                    <div
                      title={`App Opens: ${opens}`}
                      style={{ width: 10, height: hOpens, borderRadius: "4px 4px 0 0", background: "#2563eb" }}
                    />
                  </div>
                  <span style={{ fontSize: "0.7rem", color: "var(--muted)", marginTop: 6 }}>{shortLabel}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Daily History Table */}
      <div className="card">
        <h3>{ur ? "روزانہ تفصیلی ریکارڈ" : "Daily Analytics Breakdown"} ({dailyRows.length})</h3>
        {dailyRows.length === 0 ? (
          <div className="empty-state">
            {ur ? "کوئی روزانہ ریکارڈ موجود نہیں ہے۔" : "No daily records yet."}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{ur ? "تاریخ" : "Date"}</th>
                  <th>{ur ? "ویب وزٹس" : "Web Visits"}</th>
                  <th>{ur ? "منفرد" : "Unique"}</th>
                  <th>APK</th>
                  <th>{ur ? "پلے/لنک" : "Store"}</th>
                  <th>{ur ? "انسٹالز" : "Installs"}</th>
                  <th>{ur ? "ایپ اوپنز" : "App Opens"}</th>
                  <th>{ur ? "مساجد" : "Masjids"}</th>
                  <th>{ur ? "قرآن" : "Quran"}</th>
                  <th>{ur ? "کمیونٹی" : "Community"}</th>
                  <th>{ur ? "عمل" : "Action"}</th>
                </tr>
              </thead>
              <tbody>
                {dailyRows.slice(0, 60).map((row) => (
                  <tr key={row.id}>
                    <td><strong>{row.date || row.id.replace("daily_", "")}</strong></td>
                    <td>{row.webVisits ?? 0}</td>
                    <td>{row.uniqueWebVisitors ?? 0}</td>
                    <td>{row.apkDownloads ?? 0}</td>
                    <td>{row.playStoreClicks ?? 0}</td>
                    <td>{row.androidInstalls ?? 0}</td>
                    <td>{row.androidAppOpens ?? 0}</td>
                    <td>{row.masjidViews ?? 0}</td>
                    <td>{row.quranViews ?? 0}</td>
                    <td>{row.communityViews ?? 0}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteDailyRow(row)}
                        title="Delete daily record"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
