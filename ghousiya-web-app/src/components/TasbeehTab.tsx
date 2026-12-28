import { useEffect, useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { TasbeehZikrItem } from "../types";

const TASBEEH_KEY = "ghousiya_web_tasbeeh";
const TASBEEH_MAP_KEY = "ghousiya_web_tasbeeh_v2";

interface StoredTasbeehState {
  selectedId: string;
  counts: Record<string, number>;
  targets: Record<string, number>;
}

const FALLBACK_ZIKRS: Array<{ id: string; ar: string; en: string; ur: string; target: number }> = [
  { id: "subhanallah", ar: "سُبْحَانَ اللَّهِ", en: "SubhanAllah", ur: "سبحان اللہ", target: 33 },
  { id: "alhamdulillah", ar: "الْحَمْدُ لِلَّهِ", en: "Alhamdulillah", ur: "الحمد للہ", target: 33 },
  { id: "allahuakbar", ar: "اللَّهُ أَكْبَرُ", en: "Allahu Akbar", ur: "اللہ اکبر", target: 34 },
  { id: "astaghfirullah", ar: "أَسْتَغْفِرُ اللَّهَ", en: "Astaghfirullah", ur: "استغفر اللہ", target: 100 },
  { id: "durood", ar: "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ", en: "Durood Sharif", ur: "درود شریف", target: 100 },
];

function loadTasbeehState(): StoredTasbeehState {
  try {
    const raw = localStorage.getItem(TASBEEH_MAP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredTasbeehState>;
      return {
        selectedId: typeof parsed.selectedId === "string" ? parsed.selectedId : "",
        counts: parsed.counts && typeof parsed.counts === "object" ? parsed.counts : {},
        targets: parsed.targets && typeof parsed.targets === "object" ? parsed.targets : {},
      };
    }
    const legacy = Number(localStorage.getItem(TASBEEH_KEY) || 0);
    return {
      selectedId: "",
      counts: legacy > 0 ? { subhanallah: legacy } : {},
      targets: {},
    };
  } catch {
    return { selectedId: "", counts: {}, targets: {} };
  }
}

export function TasbeehTab({ ur, zikrs = [] }: { ur: boolean; zikrs?: TasbeehZikrItem[] }) {
  const options = useMemo(
    () =>
      zikrs.length > 0
        ? zikrs.map((z) => ({
            id: z.id,
            ar: z.arabicText,
            en: z.titleEn,
            ur: z.titleUr?.trim() || z.titleEn,
            target: typeof z.defaultTarget === "number" ? z.defaultTarget : 33,
          }))
        : FALLBACK_ZIKRS,
    [zikrs]
  );

  const [stored, setStored] = useState<StoredTasbeehState>(() => loadTasbeehState());

  const selectedZikr = useMemo(
    () => options.find((o) => o.id === stored.selectedId) || options[0],
    [options, stored.selectedId]
  );

  const count = stored.counts[selectedZikr.id] ?? 0;
  const target = stored.targets[selectedZikr.id] ?? selectedZikr.target;

  useEffect(() => {
    try {
      localStorage.setItem(TASBEEH_MAP_KEY, JSON.stringify(stored));
      localStorage.setItem(TASBEEH_KEY, String(count));
    } catch {
      // Ignore storage quota issues
    }
  }, [stored, count]);

  const setSelectedZikr = (id: string) => {
    setStored((prev) => ({ ...prev, selectedId: id }));
  };

  const incrementTasbeeh = () => {
    setStored((prev) => ({
      ...prev,
      selectedId: selectedZikr.id,
      counts: {
        ...prev.counts,
        [selectedZikr.id]: (prev.counts[selectedZikr.id] ?? 0) + 1,
      },
    }));
    if (navigator.vibrate) navigator.vibrate(25);
  };

  const resetCurrentTasbeeh = () => {
    setStored((prev) => ({
      ...prev,
      selectedId: selectedZikr.id,
      counts: {
        ...prev.counts,
        [selectedZikr.id]: 0,
      },
    }));
  };

  const setCurrentTarget = (newTarget: number) => {
    setStored((prev) => ({
      ...prev,
      selectedId: selectedZikr.id,
      targets: {
        ...prev.targets,
        [selectedZikr.id]: newTarget,
      },
    }));
  };

  return (
    <div style={{ maxWidth: 560, margin: "0 auto" }}>
      <section className="card" style={{ textAlign: "center" }}>
        <h2 className="section-title" style={{ justifyContent: "center" }}>
          {ur ? "ڈیجیٹل تسبیح کاؤنٹر" : "Digital Tasbeeh Counter"}
        </h2>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", marginBottom: 14 }}>
          {options.map((z) => (
            <button
              key={z.id}
              type="button"
              className={`btn btn-sm ${z.id === selectedZikr.id ? "btn-emerald" : "btn-outline"}`}
              onClick={() => setSelectedZikr(z.id)}
            >
              {ur ? z.ur : z.en}
            </button>
          ))}
        </div>
        <div style={{ fontSize: "1.7rem", fontWeight: 700, color: "var(--emerald-900)", marginBottom: 14 }}>
          {selectedZikr.ar}
        </div>
        <button
          type="button"
          onClick={incrementTasbeeh}
          aria-label={ur ? "تسبیح شمار کریں" : "Tap to count Tasbeeh"}
          style={{
            width: 176,
            height: 176,
            borderRadius: "999px",
            border: "6px solid var(--gold-500)",
            background: "linear-gradient(145deg, var(--emerald-950), var(--emerald-800))",
            color: "#fff",
            fontSize: "3rem",
            fontWeight: 700,
            cursor: "pointer",
            margin: "8px auto 18px",
            display: "grid",
            placeItems: "center",
            boxShadow: "0 12px 28px rgba(4, 40, 29, 0.25)",
          }}
        >
          {count}
        </button>
        <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {[33, 99, 100, 0].map((t) => (
            <button
              key={t}
              type="button"
              className={`btn btn-sm ${target === t ? "btn-gold" : "btn-outline"}`}
              onClick={() => setCurrentTarget(t)}
            >
              {t === 0 ? "∞" : t}
            </button>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={resetCurrentTasbeeh}>
            <RotateCcw size={14} /> {ur ? "ری سیٹ" : "Reset"}
          </button>
        </div>
        {target > 0 && count >= target && (
          <div style={{ marginTop: 12, color: "var(--emerald-800)", fontWeight: 700, fontSize: "0.92rem" }}>
            {ur ? `ماشاء اللہ! ہدف (${target}) مکمل ہو گیا۔` : `MashaAllah! Target (${target}) completed.`}
          </div>
        )}
      </section>
    </div>
  );
}
