import { FormEvent, useState } from "react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { MapPin, Plus, Trash2 } from "lucide-react";
import { db } from "../firebase";
import type { AreaItem } from "../types";

interface Props {
  areas: AreaItem[];
  actorUid: string;
  actorEmail: string;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AreasView({ areas, actorUid, actorEmail, onNotify }: Props) {
  const [slug, setSlug] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameUr, setNameUr] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Pakistan");
  const [lat, setLat] = useState("31.5204");
  const [lng, setLng] = useState("74.3587");
  const [busy, setBusy] = useState(false);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!db) return;
    const cleanId = slug.trim().replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase();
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
      await setDoc(doc(db, "areas", cleanId), {
        nameEn: nameEn.trim(),
        nameUr: nameUr.trim(),
        city: city.trim(),
        country: country.trim(),
        latitude,
        longitude,
        active: true,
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
      setSlug("");
      setNameEn("");
      setNameUr("");
      setCity("");
      onNotify("Area created.");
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
          <p>Define geographic areas used to scope Area Admins, masjids, and Ramadan calendars.</p>
        </div>
      </div>

      <div className="card">
        <h3>
          <MapPin size={18} style={{ verticalAlign: "middle", marginRight: 8 }} />
          Add Area
        </h3>
        <form onSubmit={handleAdd}>
          <div className="form-grid">
            <div className="field">
              <label>Area ID (slug)</label>
              <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="lahore_model_town" required />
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
          </div>
          <div style={{ marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Plus size={16} /> Save Area
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3>Configured Areas ({areas.length})</h3>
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
                        <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => toggleActive(a)}>
                          {a.active ? "Deactivate" : "Activate"}
                        </button>
                        <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => removeArea(a)}>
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
