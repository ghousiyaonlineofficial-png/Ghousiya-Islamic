import { FormEvent, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { Edit3, MapPin, Plus, Save, Trash2, X } from "lucide-react";
import { db } from "../firebase";
import type { AreaItem } from "../types";
import { FreeOsmMap } from "./FreeOsmMap";

interface Props {
  areas: AreaItem[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AreasView({ areas, actorUid, actorEmail, onNotify }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameUr, setNameUr] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Pakistan");
  const [lat, setLat] = useState("31.5204");
  const [lng, setLng] = useState("74.3587");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setSlug("");
    setNameEn("");
    setNameUr("");
    setCity("");
    setCountry("Pakistan");
    setLat("31.5204");
    setLng("74.3587");
    setActive(true);
  };

  const startEdit = (area: AreaItem) => {
    setEditingId(area.id);
    setSlug(area.id);
    setNameEn(area.nameEn);
    setNameUr(area.nameUr);
    setCity(area.city);
    setCountry(area.country);
    setLat(String(area.latitude));
    setLng(String(area.longitude));
    setActive(area.active);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanId = (editingId || slug).trim().replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase();
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!cleanId || !nameEn.trim() || !nameUr.trim() || !city.trim() || !country.trim()) {
      onNotify("All area fields are required.", true);
      return;
    }
    if (Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      onNotify("Latitude/longitude values are out of range.", true);
      return;
    }

    setBusy(true);
    try {
      if (editingId) {
        const prev = areas.find((a) => a.id === editingId);
        await updateDoc(doc(db, "areas", editingId), {
          nameEn: nameEn.trim(),
          nameUr: nameUr.trim(),
          city: city.trim(),
          country: country.trim(),
          latitude,
          longitude,
          active,
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "UPDATE_AREA",
          targetCollection: "areas",
          targetId: editingId,
          areaId: editingId,
          summary: `Updated area ${nameEn.trim()} (${city.trim()}, ${country.trim()})`,
          previousValues: prev ? { nameEn: prev.nameEn, nameUr: prev.nameUr, city: prev.city, country: prev.country, active: prev.active } : null,
          newValues: { nameEn: nameEn.trim(), nameUr: nameUr.trim(), city: city.trim(), country: country.trim(), active },
          createdAt: serverTimestamp(),
        });
        onNotify("Area updated.");
      } else {
        await setDoc(doc(db, "areas", cleanId), {
          nameEn: nameEn.trim(),
          nameUr: nameUr.trim(),
          city: city.trim(),
          country: country.trim(),
          latitude,
          longitude,
          active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await addDoc(collection(db, "audit_logs"), {
          actorUid,
          actorRole: "super_admin",
          actorEmail,
          action: "CREATE_AREA",
          targetCollection: "areas",
          targetId: cleanId,
          areaId: cleanId,
          summary: `Created area ${nameEn.trim()} (${city.trim()}, ${country.trim()})`,
          createdAt: serverTimestamp(),
        });
        onNotify("Area created.");
      }
      resetForm();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to save area.", true);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (area: AreaItem) => {
    if (!db) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, "areas", area.id), {
        nameEn: area.nameEn,
        nameUr: area.nameUr,
        city: area.city,
        country: area.country,
        latitude: area.latitude,
        longitude: area.longitude,
        active: !area.active,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "TOGGLE_AREA_ACTIVE",
        targetCollection: "areas",
        targetId: area.id,
        areaId: area.id,
        summary: `Set area ${area.nameEn} active=${!area.active}`,
        previousValues: { active: area.active },
        newValues: { active: !area.active },
        createdAt: serverTimestamp(),
      });
      onNotify(`Area "${area.nameEn}" is now ${!area.active ? "active" : "inactive"}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to update area.", true);
    } finally {
      setBusy(false);
    }
  };

  const removeArea = async (area: AreaItem) => {
    if (!db) return;
    if (!window.confirm(`Delete area "${area.nameEn}"?`)) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, "areas", area.id));
      await addDoc(collection(db, "audit_logs"), {
        actorUid,
        actorRole: "super_admin",
        actorEmail,
        action: "DELETE_AREA",
        targetCollection: "areas",
        targetId: area.id,
        areaId: area.id,
        summary: `Deleted area ${area.nameEn}`,
        createdAt: serverTimestamp(),
      });
      if (editingId === area.id) resetForm();
      onNotify("Area deleted.");
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Failed to delete area.", true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Countries, Cities &amp; Areas</h2>
          <p>Define, edit, activate, or remove geographic areas used to scope Area Admins, masjids, and Ramadan calendars.</p>
        </div>
      </div>

      <div className="card">
        <h3>
          <MapPin size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          {editingId ? `Edit Area — ${editingId}` : "Add Area"}
        </h3>
        <form onSubmit={handleSave}>
          <div className="form-grid">
            <div className="field">
              <label>Area ID (slug)</label>
              <input value={slug} onChange={(e) => setSlug(e.target.value)} disabled={Boolean(editingId)} placeholder="lahore_model_town" required />
            </div>
            <div className="field">
              <label>Area Name (English)</label>
              <input value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
            </div>
            <div className="field">
              <label>Area Name (Urdu)</label>
              <input value={nameUr} onChange={(e) => setNameUr(e.target.value)} dir="rtl" required />
            </div>
            <div className="field">
              <label>City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} required />
            </div>
            <div className="field">
              <label>Country</label>
              <input value={country} onChange={(e) => setCountry(e.target.value)} required />
            </div>
            <div className="field">
              <label>Latitude</label>
              <input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} required />
            </div>
            <div className="field">
              <label>Longitude</label>
              <input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} required />
            </div>

            <div className="field" style={{ gridColumn: "span 2" }}>
              <label>Pick Area Center on Free OpenStreetMap</label>
              <FreeOsmMap
                mode="pick"
                pickedLat={Number(lat) || 31.5204}
                pickedLng={Number(lng) || 74.3587}
                height="220px"
                onLocationPicked={(newLat, newLng) => {
                  setLat(String(newLat));
                  setLng(String(newLng));
                }}
              />
            </div>

            <div className="field" style={{ justifyContent: "flex-end" }}>
              <label className="check-label">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                Area Active (Visible in Android App)
              </label>
            </div>
          </div>
          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {editingId ? <Save size={16} /> : <Plus size={16} />} {editingId ? "Update Area" : "Save Area"}
            </button>
            {editingId && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                <X size={15} /> Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h3>Configured Areas ({areas.length})</h3>

        {areas.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <FreeOsmMap
              mode="overview"
              height="260px"
              markers={areas.map((a) => ({
                id: a.id,
                lat: a.latitude,
                lng: a.longitude,
                title: `${a.nameEn} (${a.nameUr})`,
                subtitle: `${a.city}, ${a.country}`,
                badge: a.active ? "Active" : "Inactive",
              }))}
              onMarkerClick={(id) => {
                const found = areas.find((a) => a.id === id);
                if (found) startEdit(found);
              }}
            />
          </div>
        )}

        {areas.length === 0 ? (
          <div className="empty-state">No areas configured yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>English / Urdu</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {areas.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <code>{a.id}</code>
                    </td>
                    <td>
                      <strong>{a.nameEn}</strong>
                      <div dir="rtl" style={{ color: "var(--muted)" }}>
                        {a.nameUr}
                      </div>
                    </td>
                    <td>
                      {a.city}, {a.country}
                      <div style={{ color: "var(--muted)", fontSize: "0.78rem" }}>
                        {a.latitude.toFixed(4)}, {a.longitude.toFixed(4)}
                      </div>
                    </td>
                    <td>
                      <span className={a.active ? "pill pill-ok" : "pill pill-danger"}>
                        {a.active ? "Active" : "Hidden"}
                      </span>
                    </td>
                    <td>
                      <div className="actions-row">
                        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => startEdit(a)}>
                          <Edit3 size={13} /> Edit
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => toggleActive(a)}>
                          {a.active ? "Deactivate" : "Activate"}
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => removeArea(a)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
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
