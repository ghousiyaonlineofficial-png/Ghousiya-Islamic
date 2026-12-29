import { FormEvent, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { Clock, Edit3, Eye, EyeOff, Plus, Save, Sparkles, Star, Trash2, X } from "lucide-react";
import { db } from "../firebase";
import type { DefaultPrayerSchedule, Language, TasbeehZikrItem } from "../types";

const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

const STARTER_ZIKRS: Array<{
  titleEn: string;
  titleUr: string;
  arabicText: string;
  defaultTarget: number;
}> = [
  { titleEn: "SubhanAllah", titleUr: "سبحان اللہ", arabicText: "سُبْحَانَ اللَّهِ", defaultTarget: 33 },
  { titleEn: "Alhamdulillah", titleUr: "الحمد للہ", arabicText: "الْحَمْدُ لِلَّهِ", defaultTarget: 33 },
  { titleEn: "Allahu Akbar", titleUr: "اللہ اکبر", arabicText: "اللَّهُ أَكْبَرُ", defaultTarget: 34 },
  { titleEn: "Astaghfirullah", titleUr: "استغفر اللہ", arabicText: "أَسْتَغْفِرُ اللَّهَ", defaultTarget: 100 },
  { titleEn: "Durood Sharif", titleUr: "درود شریف", arabicText: "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ", defaultTarget: 100 },
];

interface DefaultsManagerProps {
  schedules: DefaultPrayerSchedule[];
  zikrs: TasbeehZikrItem[];
  lang: Language;
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function DefaultsManagerView({
  schedules,
  zikrs,
  lang,
  actorUid,
  actorEmail,
  onNotify,
}: DefaultsManagerProps) {
  const ur = lang === "ur";

  // --- Default Prayer Time Schedules state ---
  const [editingSchedId, setEditingSchedId] = useState<string | null>(null);
  const [schedTitleEn, setSchedTitleEn] = useState("");
  const [schedTitleUr, setSchedTitleUr] = useState("");
  const [fajr, setFajr] = useState("05:15");
  const [zuhr, setZuhr] = useState("13:15");
  const [asr, setAsr] = useState("16:45");
  const [maghrib, setMaghrib] = useState("18:05");
  const [isha, setIsha] = useState("19:45");
  const [jummah, setJummah] = useState("13:30");
  const [isDefault, setIsDefault] = useState(schedules.length === 0);
  const [schedOrder, setSchedOrder] = useState(String(schedules.length + 1));
  const [schedActive, setSchedActive] = useState(true);
  const [schedBusy, setSchedBusy] = useState(false);

  // --- Tasbeeh / Zikr state ---
  const [editingZikrId, setEditingZikrId] = useState<string | null>(null);
  const [zikrTitleEn, setZikrTitleEn] = useState("");
  const [zikrTitleUr, setZikrTitleUr] = useState("");
  const [zikrArabic, setZikrArabic] = useState("");
  const [zikrTarget, setZikrTarget] = useState("33");
  const [zikrOrder, setZikrOrder] = useState(String(zikrs.length + 1));
  const [zikrActive, setZikrActive] = useState(true);
  const [zikrBusy, setZikrBusy] = useState(false);

  const sortedSchedules = [...schedules].sort((a, b) => {
    if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
    if ((a.order ?? 0) !== (b.order ?? 0)) return (a.order ?? 0) - (b.order ?? 0);
    return a.titleEn.localeCompare(b.titleEn);
  });

  const sortedZikrs = [...zikrs].sort((a, b) => {
    if ((a.order ?? 0) !== (b.order ?? 0)) return (a.order ?? 0) - (b.order ?? 0);
    return a.titleEn.localeCompare(b.titleEn);
  });

  const logAudit = async (action: string, targetCollection: string, targetId: string, summary: string) => {
    if (!db) return;
    await addDoc(collection(db, "audit_logs"), {
      actorUid,
      actorRole: "super_admin",
      actorEmail,
      action,
      targetCollection,
      targetId,
      summary,
      createdAt: serverTimestamp(),
    }).catch(() => {});
  };

  const resetScheduleForm = (nextOrd = schedules.length + 1) => {
    setEditingSchedId(null);
    setSchedTitleEn("");
    setSchedTitleUr("");
    setFajr("05:15");
    setZuhr("13:15");
    setAsr("16:45");
    setMaghrib("18:05");
    setIsha("19:45");
    setJummah("13:30");
    setIsDefault(false);
    setSchedOrder(String(nextOrd));
    setSchedActive(true);
  };

  const loadStarterSchedule = () => {
    setEditingSchedId(null);
    setSchedTitleEn("Standard Schedule");
    setSchedTitleUr("معیاری نماز اوقات");
    setFajr("05:15");
    setZuhr("13:15");
    setAsr("16:45");
    setMaghrib("18:05");
    setIsha("19:45");
    setJummah("13:30");
    setIsDefault(true);
    setSchedOrder("1");
    setSchedActive(true);
  };

  const startEditSchedule = (s: DefaultPrayerSchedule) => {
    setEditingSchedId(s.id);
    setSchedTitleEn(s.titleEn);
    setSchedTitleUr(s.titleUr || "");
    setFajr(s.fajr);
    setZuhr(s.zuhr);
    setAsr(s.asr);
    setMaghrib(s.maghrib);
    setIsha(s.isha);
    setJummah(s.jummah || "");
    setIsDefault(s.isDefault);
    setSchedOrder(String(s.order ?? 1));
    setSchedActive(s.active);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanTitleEn = schedTitleEn.trim();
    if (cleanTitleEn.length < 2) {
      onNotify(ur ? "شیڈول کا انگریزی نام لکھیں۔" : "English schedule title must be at least 2 characters.", true);
      return;
    }
    if (![fajr, zuhr, asr, maghrib, isha].every((t) => TIME_REGEX.test(t.trim()))) {
      onNotify(ur ? "تمام نمازوں کے اوقات HH:mm فارمیٹ میں درج کریں۔" : "All 5 prayer times must use 24-hour HH:mm format.", true);
      return;
    }
    const cleanJummah = jummah.trim();
    if (cleanJummah && !TIME_REGEX.test(cleanJummah)) {
      onNotify(ur ? "جمعہ کا وقت HH:mm فارمیٹ میں درج کریں۔" : "Jummah time must use 24-hour HH:mm format.", true);
      return;
    }
    const safeOrder = Math.max(0, Math.min(999, Math.round(Number(schedOrder) || 0)));

    setSchedBusy(true);
    try {
      const payload = {
        titleEn: cleanTitleEn.slice(0, 80),
        titleUr: schedTitleUr.trim().slice(0, 80) || null,
        fajr: fajr.trim(),
        zuhr: zuhr.trim(),
        asr: asr.trim(),
        maghrib: maghrib.trim(),
        isha: isha.trim(),
        jummah: cleanJummah || null,
        isDefault,
        order: safeOrder,
        active: schedActive,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      if (isDefault) {
        for (const existing of schedules) {
          if (existing.isDefault && existing.id !== editingSchedId) {
            batch.update(doc(db, "default_prayer_times", existing.id), {
              isDefault: false,
              updatedBy: actorUid,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      if (editingSchedId) {
        batch.update(doc(db, "default_prayer_times", editingSchedId), payload);
        await batch.commit();
        await logAudit("UPDATE_DEFAULT_PRAYERS", "default_prayer_times", editingSchedId, `Updated default prayer schedule "${cleanTitleEn}"`);
        onNotify(ur ? "ڈیفالٹ نماز شیڈول اپ ڈیٹ ہو گیا!" : "Default prayer schedule updated live!");
      } else {
        const newRef = doc(collection(db, "default_prayer_times"));
        batch.set(newRef, { ...payload, createdAt: serverTimestamp() });
        await batch.commit();
        await logAudit("CREATE_DEFAULT_PRAYERS", "default_prayer_times", newRef.id, `Added default prayer schedule "${cleanTitleEn}"`);
        onNotify(ur ? "نیا ڈیفالٹ نماز شیڈول شامل ہو گیا!" : "New default prayer schedule added live!");
      }
      resetScheduleForm(schedules.length + 2);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save prayer schedule.", true);
    } finally {
      setSchedBusy(false);
    }
  };

  const handleSetPrimary = async (s: DefaultPrayerSchedule) => {
    if (!db) return;
    setSchedBusy(true);
    try {
      const batch = writeBatch(db);
      for (const item of schedules) {
        if (item.id === s.id) {
          batch.update(doc(db, "default_prayer_times", item.id), {
            isDefault: true,
            active: true,
            updatedBy: actorUid,
            updatedAt: serverTimestamp(),
          });
        } else if (item.isDefault) {
          batch.update(doc(db, "default_prayer_times", item.id), {
            isDefault: false,
            updatedBy: actorUid,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      await logAudit("SET_DEFAULT_PRAYERS", "default_prayer_times", s.id, `Set "${s.titleEn}" as primary default prayer schedule`);
      onNotify(ur ? `"${s.titleEn}" اب بنیادی ڈیفالٹ شیڈول ہے!` : `"${s.titleEn}" is now the primary default schedule!`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update default.", true);
    } finally {
      setSchedBusy(false);
    }
  };

  const handleToggleScheduleActive = async (s: DefaultPrayerSchedule) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "default_prayer_times", s.id), {
        active: !s.active,
        isDefault: !s.active ? s.isDefault : false,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      onNotify(!s.active ? (ur ? "شیڈول فعال ہو گیا۔" : "Schedule enabled.") : (ur ? "شیڈول بند ہو گیا۔" : "Schedule paused."));
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to toggle schedule.", true);
    }
  };

  const handleDeleteSchedule = async (s: DefaultPrayerSchedule) => {
    if (!db || !window.confirm(`Delete default prayer schedule "${s.titleEn}"?`)) return;
    try {
      await deleteDoc(doc(db, "default_prayer_times", s.id));
      await logAudit("DELETE_DEFAULT_PRAYERS", "default_prayer_times", s.id, `Deleted default prayer schedule "${s.titleEn}"`);
      if (editingSchedId === s.id) resetScheduleForm();
      onNotify(ur ? "شیڈول حذف ہو گیا۔" : "Prayer schedule deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete schedule.", true);
    }
  };

  // --- Tasbeeh / Zikr CRUD ---
  const resetZikrForm = (nextOrd = zikrs.length + 1) => {
    setEditingZikrId(null);
    setZikrTitleEn("");
    setZikrTitleUr("");
    setZikrArabic("");
    setZikrTarget("33");
    setZikrOrder(String(nextOrd));
    setZikrActive(true);
  };

  const startEditZikr = (z: TasbeehZikrItem) => {
    setEditingZikrId(z.id);
    setZikrTitleEn(z.titleEn);
    setZikrTitleUr(z.titleUr || "");
    setZikrArabic(z.arabicText);
    setZikrTarget(String(z.defaultTarget ?? 33));
    setZikrOrder(String(z.order ?? 1));
    setZikrActive(z.active);
  };

  const handleSaveZikr = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanTitle = zikrTitleEn.trim();
    const cleanArabic = zikrArabic.trim();
    if (cleanTitle.length < 2 || cleanArabic.length < 1) {
      onNotify(ur ? "انگریزی نام اور عربی ذکر ضروری ہے۔" : "English name and Arabic text are required.", true);
      return;
    }
    const safeTarget = Math.max(0, Math.min(10000, Math.round(Number(zikrTarget) || 0)));
    const safeOrder = Math.max(0, Math.min(999, Math.round(Number(zikrOrder) || 0)));

    setZikrBusy(true);
    try {
      const payload = {
        titleEn: cleanTitle.slice(0, 80),
        titleUr: zikrTitleUr.trim().slice(0, 80) || null,
        arabicText: cleanArabic.slice(0, 300),
        defaultTarget: safeTarget,
        order: safeOrder,
        active: zikrActive,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      };
      if (editingZikrId) {
        await updateDoc(doc(db, "tasbeeh_zikrs", editingZikrId), payload);
        await logAudit("UPDATE_TASBEEH_ZIKR", "tasbeeh_zikrs", editingZikrId, `Updated Zikr "${cleanTitle}"`);
        onNotify(ur ? "ذکر اپ ڈیٹ ہو گیا!" : "Zikr updated live!");
      } else {
        const ref = await addDoc(collection(db, "tasbeeh_zikrs"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        await logAudit("CREATE_TASBEEH_ZIKR", "tasbeeh_zikrs", ref.id, `Added Zikr "${cleanTitle}"`);
        onNotify(ur ? "نیا ذکر شامل ہو گیا!" : "New Zikr added live!");
      }
      resetZikrForm(zikrs.length + 2);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save Zikr.", true);
    } finally {
      setZikrBusy(false);
    }
  };

  const handleSeedDefaultZikrs = async () => {
    if (!db) return;
    const firestore = db;
    setZikrBusy(true);
    try {
      const batch = writeBatch(firestore);
      STARTER_ZIKRS.forEach((z, idx) => {
        const ref = doc(collection(firestore, "tasbeeh_zikrs"));
        batch.set(ref, {
          ...z,
          order: idx + 1,
          active: true,
          updatedBy: actorUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      await logAudit("SEED_TASBEEH_ZIKRS", "tasbeeh_zikrs", "batch_seed", `Seeded ${STARTER_ZIKRS.length} default Azkar`);
      onNotify(ur ? "5 بنیادی اذکار شامل ہو گئے — اب آپ انہیں ایڈٹ یا ڈیلیٹ کر سکتے ہیں!" : "5 starter Azkar added — you can edit or delete any of them!");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to add starter Azkar.", true);
    } finally {
      setZikrBusy(false);
    }
  };

  const handleToggleZikrActive = async (z: TasbeehZikrItem) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, "tasbeeh_zikrs", z.id), {
        active: !z.active,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
      onNotify(!z.active ? (ur ? "ذکر فعال ہو گیا۔" : "Zikr enabled.") : (ur ? "ذکر چھپا دیا گیا۔" : "Zikr hidden."));
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to toggle Zikr.", true);
    }
  };

  const handleDeleteZikr = async (z: TasbeehZikrItem) => {
    if (!db || !window.confirm(`Delete Zikr "${z.titleEn}"?`)) return;
    try {
      await deleteDoc(doc(db, "tasbeeh_zikrs", z.id));
      await logAudit("DELETE_TASBEEH_ZIKR", "tasbeeh_zikrs", z.id, `Deleted Zikr "${z.titleEn}"`);
      if (editingZikrId === z.id) resetZikrForm();
      onNotify(ur ? "ذکر حذف ہو گیا۔" : "Zikr deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete Zikr.", true);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h2>
            {ur
              ? "ڈیفالٹ سیٹنگز (نماز اوقات اور تسبیح / اذکار)"
              : "Defaults Manager (Prayer Times & Tasbeeh Azkar)"}
          </h2>
          <p>
            {ur
              ? "ایپ اور ویب پینل کے تمام ڈیفالٹ نماز اوقات اور تسبیح اذکار یہاں سے شامل، ایڈٹ، اپ ڈیٹ یا ڈیلیٹ کریں۔ تبدیلیاں لائیو تمام یوزرز کو نظر آتی ہیں۔"
              : "Add, edit, update, toggle, or delete default Namaz schedules and Tasbeeh Azkar live across Android App, Web App, and Area Admin."}
          </p>
        </div>
      </div>

      {/* SECTION 1: DEFAULT PRAYER TIMES */}
      <div className="card">
        <div className="card-head">
          <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Clock size={18} />
            {ur ? "ڈیفالٹ نماز اوقات (Add / Edit / Delete)" : "Default Prayer Time Schedules (Add / Edit / Delete)"}
          </h3>
          {schedules.length === 0 && (
            <button type="button" className="btn btn-gold btn-sm" onClick={loadStarterSchedule}>
              <Sparkles size={14} /> {ur ? "اسٹارٹر اوقات لوڈ کریں" : "Load Starter Times"}
            </button>
          )}
        </div>

        <form onSubmit={handleSaveSchedule} style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 }}>
          <div className="grid-3">
            <div className="field">
              <label>{ur ? "شیڈول کا نام (انگریزی)" : "Schedule Name (EN)"}</label>
              <input value={schedTitleEn} onChange={(e) => setSchedTitleEn(e.target.value)} placeholder="e.g. Summer Schedule" maxLength={80} required />
            </div>
            <div className="field">
              <label>{ur ? "شیڈول کا نام (اردو)" : "Schedule Name (UR)"}</label>
              <input dir="rtl" value={schedTitleUr} onChange={(e) => setSchedTitleUr(e.target.value)} placeholder="مثلاً: گرمیوں کے اوقات" maxLength={80} />
            </div>
            <div className="field">
              <label>{ur ? "ترتیب نمبر (Order)" : "Display Order"}</label>
              <input type="number" min={0} max={999} value={schedOrder} onChange={(e) => setSchedOrder(e.target.value)} />
            </div>
          </div>

          <div className="grid-3">
            <div className="field"><label>{ur ? "فجر (HH:mm)" : "Fajr (HH:mm)"}</label><input type="time" value={fajr} onChange={(e) => setFajr(e.target.value)} required /></div>
            <div className="field"><label>{ur ? "ظہر (HH:mm)" : "Zuhr (HH:mm)"}</label><input type="time" value={zuhr} onChange={(e) => setZuhr(e.target.value)} required /></div>
            <div className="field"><label>{ur ? "عصر (HH:mm)" : "Asr (HH:mm)"}</label><input type="time" value={asr} onChange={(e) => setAsr(e.target.value)} required /></div>
            <div className="field"><label>{ur ? "مغرب (HH:mm)" : "Maghrib (HH:mm)"}</label><input type="time" value={maghrib} onChange={(e) => setMaghrib(e.target.value)} required /></div>
            <div className="field"><label>{ur ? "عشاء (HH:mm)" : "Isha (HH:mm)"}</label><input type="time" value={isha} onChange={(e) => setIsha(e.target.value)} required /></div>
            <div className="field"><label>{ur ? "جمعہ (اختیاری)" : "Jummah (Optional)"}</label><input type="time" value={jummah} onChange={(e) => setJummah(e.target.value)} /></div>
          </div>

          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
              <span>{ur ? "بنیادی ڈیفالٹ شیڈول بنائیں" : "Set as Primary Default"}</span>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={schedActive} onChange={(e) => setSchedActive(e.target.checked)} />
              <span>{ur ? "فعال (لائیو دکھائیں)" : "Active (Visible Live)"}</span>
            </label>
          </div>

          <div className="actions-row">
            <button type="submit" className="btn btn-primary" disabled={schedBusy}>
              {editingSchedId ? <Save size={15} /> : <Plus size={15} />}
              {editingSchedId ? (ur ? "شیڈول اپ ڈیٹ کریں" : "Update Schedule") : (ur ? "نیا شیڈول شامل کریں" : "Add Schedule")}
            </button>
            {editingSchedId && (
              <button type="button" className="btn btn-outline" onClick={() => resetScheduleForm()}>
                <X size={15} /> {ur ? "منسوخ" : "Cancel"}
              </button>
            )}
          </div>
        </form>

        {sortedSchedules.length === 0 ? (
          <div className="empty-state">
            {ur
              ? "ابھی کوئی ڈیفالٹ نماز شیڈول محفوظ نہیں۔ اوپر 'اسٹارٹر اوقات لوڈ کریں' دبائیں یا نیا شیڈول شامل کریں۔"
              : "No default prayer schedules saved yet. Click 'Load Starter Times' or add your first schedule above."}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{ur ? "شیڈول" : "Schedule"}</th>
                  <th>{ur ? "فجر" : "Fajr"}</th>
                  <th>{ur ? "ظہر" : "Zuhr"}</th>
                  <th>{ur ? "عصر" : "Asr"}</th>
                  <th>{ur ? "مغرب" : "Maghrib"}</th>
                  <th>{ur ? "عشاء" : "Isha"}</th>
                  <th>{ur ? "جمعہ" : "Jummah"}</th>
                  <th>{ur ? "حالت" : "Status"}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sortedSchedules.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <strong>{s.titleEn}</strong>
                      {s.titleUr ? <div style={{ fontSize: "0.8rem", color: "var(--muted)" }} dir="rtl">{s.titleUr}</div> : null}
                      {s.isDefault && <span className="pill pill-ok" style={{ marginTop: 4 }}>{ur ? "بنیادی ڈیفالٹ" : "Primary Default"}</span>}
                    </td>
                    <td>{s.fajr}</td>
                    <td>{s.zuhr}</td>
                    <td>{s.asr}</td>
                    <td>{s.maghrib}</td>
                    <td>{s.isha}</td>
                    <td>{s.jummah || "—"}</td>
                    <td>
                      <span className={s.active ? "pill pill-ok" : "pill pill-neutral"}>
                        {s.active ? (ur ? "فعال" : "Active") : (ur ? "بند" : "Hidden")}
                      </span>
                    </td>
                    <td className="actions-row" style={{ whiteSpace: "nowrap" }}>
                      {!s.isDefault && (
                        <button type="button" className="btn btn-gold btn-sm" onClick={() => handleSetPrimary(s)} disabled={schedBusy} title="Set as Primary Default">
                          <Star size={13} />
                        </button>
                      )}
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => startEditSchedule(s)} title="Edit">
                        <Edit3 size={13} />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleScheduleActive(s)} title="Toggle Active">
                        {s.active ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteSchedule(s)} title="Delete">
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

      {/* SECTION 2: TASBEEH / ZIKR PRESETS */}
      <div className="card">
        <div className="card-head">
          <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={18} />
            {ur ? "تسبیح اور اذکار لسٹ (Add / Edit / Delete)" : "Tasbeeh / Zikr Presets (Add / Edit / Delete)"}
          </h3>
          {zikrs.length === 0 && (
            <button type="button" className="btn btn-gold btn-sm" onClick={handleSeedDefaultZikrs} disabled={zikrBusy}>
              <Plus size={14} /> {ur ? "5 بنیادی اذکار شامل کریں" : "Seed 5 Common Azkar"}
            </button>
          )}
        </div>

        <form onSubmit={handleSaveZikr} style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 18 }}>
          <div className="grid-2">
            <div className="field">
              <label>{ur ? "ذکر کا نام (انگریزی)" : "Title (EN)"}</label>
              <input value={zikrTitleEn} onChange={(e) => setZikrTitleEn(e.target.value)} placeholder="e.g. SubhanAllah" maxLength={80} required />
            </div>
            <div className="field">
              <label>{ur ? "ذکر کا نام (اردو)" : "Title (UR)"}</label>
              <input dir="rtl" value={zikrTitleUr} onChange={(e) => setZikrTitleUr(e.target.value)} placeholder="مثلاً: سبحان اللہ" maxLength={80} />
            </div>
          </div>
          <div className="field">
            <label>{ur ? "عربی متن" : "Arabic Text"}</label>
            <input dir="rtl" value={zikrArabic} onChange={(e) => setZikrArabic(e.target.value)} placeholder="سُبْحَانَ اللَّهِ" maxLength={300} required style={{ fontSize: "1.15rem" }} />
          </div>
          <div className="grid-3">
            <div className="field">
              <label>{ur ? "ڈیفالٹ ہدف (0 = لامحدود)" : "Default Target (0 = ∞)"}</label>
              <input type="number" min={0} max={10000} value={zikrTarget} onChange={(e) => setZikrTarget(e.target.value)} />
            </div>
            <div className="field">
              <label>{ur ? "ترتیب نمبر" : "Display Order"}</label>
              <input type="number" min={0} max={999} value={zikrOrder} onChange={(e) => setZikrOrder(e.target.value)} />
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", marginTop: 22 }}>
              <input type="checkbox" checked={zikrActive} onChange={(e) => setZikrActive(e.target.checked)} />
              <span>{ur ? "فعال (لائیو دکھائیں)" : "Active (Visible Live)"}</span>
            </label>
          </div>
          <div className="actions-row">
            <button type="submit" className="btn btn-primary" disabled={zikrBusy}>
              {editingZikrId ? <Save size={15} /> : <Plus size={15} />}
              {editingZikrId ? (ur ? "ذکر اپ ڈیٹ کریں" : "Update Zikr") : (ur ? "نیا ذکر شامل کریں" : "Add Zikr")}
            </button>
            {editingZikrId && (
              <button type="button" className="btn btn-outline" onClick={() => resetZikrForm()}>
                <X size={15} /> {ur ? "منسوخ" : "Cancel"}
              </button>
            )}
          </div>
        </form>

        {sortedZikrs.length === 0 ? (
          <div className="empty-state">
            {ur
              ? "ابھی کوئی کسٹم ذکر محفوظ نہیں۔ اوپر '5 بنیادی اذکار شامل کریں' دبائیں یا نیا ذکر لکھیں۔"
              : "No custom Azkar saved yet. Click 'Seed 5 Common Azkar' or add one above."}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>{ur ? "نام" : "Name"}</th>
                  <th>{ur ? "عربی" : "Arabic"}</th>
                  <th>{ur ? "ہدف" : "Target"}</th>
                  <th>{ur ? "حالت" : "Status"}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sortedZikrs.map((z) => (
                  <tr key={z.id}>
                    <td>{z.order}</td>
                    <td>
                      <strong>{z.titleEn}</strong>
                      {z.titleUr ? <div style={{ fontSize: "0.8rem", color: "var(--muted)" }} dir="rtl">{z.titleUr}</div> : null}
                    </td>
                    <td dir="rtl" style={{ fontSize: "1.1rem" }}>{z.arabicText}</td>
                    <td>{z.defaultTarget === 0 ? "∞" : z.defaultTarget}</td>
                    <td>
                      <span className={z.active ? "pill pill-ok" : "pill pill-neutral"}>
                        {z.active ? (ur ? "فعال" : "Active") : (ur ? "بند" : "Hidden")}
                      </span>
                    </td>
                    <td className="actions-row" style={{ whiteSpace: "nowrap" }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => startEditZikr(z)} title="Edit">
                        <Edit3 size={13} />
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleToggleZikrActive(z)} title="Toggle Active">
                        {z.active ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteZikr(z)} title="Delete">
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
    </div>
  );
}
