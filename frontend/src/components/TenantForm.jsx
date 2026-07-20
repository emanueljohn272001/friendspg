import { useEffect, useState } from "react";
import { X, Loader2, AlertCircle, Info, ChevronDown } from "lucide-react";
import { Field, inputCls } from "./ui";
import { createTenant, updateTenant, listBuildings } from "../api/client";

const blank = {
  name: "",
  phone: "",
  building_id: "",
  room_id: "",
  joining_date: new Date().toISOString().slice(0, 10),
  deposit_amount: "",
  fee_per_month: "",
  aadhar_number: "",
  father_name: "",
  father_phone: "",
  permanent_address: "",
  qualification: "studying",
  college_office_address: "",
  guardian_address: "",
  guardian_phone: "",
};

const FIELD_LABELS = {
  name: "Full name",
  phone: "Phone number",
  room_id: "Room (pick a building, then a room)",
  joining_date: "Joining date",
  deposit_amount: "Deposit amount",
  fee_per_month: "Monthly fee",
};

// Admin "quick add" — only what the owner controls: identity, room, dates,
// money. Everything about the tenant's own personal details (Aadhar,
// family, guardian, photo, rules agreement) is filled in by the TENANT
// themselves after their first login — see TenantDashboard's profile-
// completion gate. This keeps admin logins out of tenants' hands while
// still letting the office fix a tenant's own fields later if needed
// (via the "Edit" action on an existing tenant, which reuses this form
// for the admin-controlled fields only — personal-detail corrections
// happen through the "Unlock for editing" flow instead).
export default function TenantForm({ tenant, onCancel, onSaved }) {
  const [form, setForm] = useState(tenant ? { ...blank, ...tenant } : blank);
  const [buildings, setBuildings] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState([]);
  const [showPersonal, setShowPersonal] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    listBuildings().then((data) => {
      setBuildings(data);
      if (tenant?.room_id) {
        const b = data.find((bld) => bld.rooms.some((r) => r.id === tenant.room_id));
        if (b) setForm((f) => ({ ...f, building_id: b.id }));
      }
    });
  }, []);

  const selectedBuilding = buildings.find((b) => String(b.id) === String(form.building_id));
  const availableRooms = selectedBuilding
    ? selectedBuilding.rooms.filter((r) => r.vacant_beds > 0 || String(r.id) === String(form.room_id))
    : [];

  const validate = () => {
    const missingFields = [];
    for (const key of ["name", "phone", "joining_date", "deposit_amount", "fee_per_month"]) {
      if (form[key] === "" || form[key] === null || form[key] === undefined) missingFields.push(key);
    }
    if (!form.room_id) missingFields.push("room_id");
    return missingFields;
  };

  const handleSave = async () => {
    setError("");
    const missingFields = validate();
    setMissing(missingFields);
    if (missingFields.length > 0) {
      setError("Please fill in every field before saving.");
      return;
    }

    setSaving(true);
    try {
      const { building_id, aadhar_number, father_name, father_phone, permanent_address,
        qualification, college_office_address, guardian_address, guardian_phone, ...rest } = form;
      const payload = { ...rest, room_id: Number(form.room_id) };
      if (tenant?.id) {
        // Editing: also let admin correct the tenant-filled personal fields directly
        Object.assign(payload, {
          aadhar_number, father_name, father_phone, permanent_address,
          qualification, college_office_address, guardian_address, guardian_phone,
        });
        await updateTenant(tenant.id, payload);
      } else {
        await createTenant(payload);
      }
      onSaved();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not save tenant. Please check the fields.");
    } finally {
      setSaving(false);
    }
  };

  const isMissing = (key) => missing.includes(key);
  const flagCls = (key) => (isMissing(key) ? "ring-2 ring-rose-400 rounded-lg" : "");

  return (
    <div className="fixed inset-0 bg-black/40 flex items-start sm:items-center justify-center p-4 z-20 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="font-semibold">{tenant ? "Edit tenant" : "Add tenant"}</h3>
            <p className="text-xs text-slate-400 mt-0.5">Just the essentials — room, dates, and money.</p>
          </div>
          <button onClick={onCancel}><X className="w-5 h-5 text-slate-400" /></button>
        </div>

        <div className="p-5 grid sm:grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="sm:col-span-2 text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                {error}
                {missing.length > 0 && (
                  <ul className="list-disc list-inside mt-1 text-xs">
                    {missing.map((m) => <li key={m}>{FIELD_LABELS[m] || m}</li>)}
                  </ul>
                )}
              </div>
            </div>
          )}

          {!tenant && (
            <div className="sm:col-span-2 text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2 flex items-start gap-2">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>Tenants should normally sign up themselves</strong> — share the signup link (Overview tab has a copy button) so they create their own account and fill in their own Aadhar/family/guardian details and photo. Use this form only as a fallback for someone without a smartphone: it creates their login with the default password set to the last 6 digits of their phone, and they'll still complete their own details after logging in.
              </div>
            </div>
          )}

          <div className={flagCls("name")}><Field label="Full name (with surname)"><input className={inputCls} value={form.name} onChange={set("name")} /></Field></div>
          <div className={flagCls("phone")}><Field label="Phone number (used to log in)"><input className={inputCls} value={form.phone} onChange={set("phone")} /></Field></div>

          <div className={flagCls("room_id")}>
            <Field label="Building">
              <select className={inputCls} value={form.building_id} onChange={(e) => setForm({ ...form, building_id: e.target.value, room_id: "" })}>
                <option value="">Select a building…</option>
                {buildings.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.vacant_beds} vacant)</option>)}
              </select>
            </Field>
          </div>
          <div className={flagCls("room_id")}>
            <Field label="Room">
              <select className={inputCls} value={form.room_id} onChange={set("room_id")} disabled={!form.building_id}>
                <option value="">{form.building_id ? "Select a room…" : "Pick a building first"}</option>
                {availableRooms.map((r) => (
                  <option key={r.id} value={r.id}>Room {r.room_number} ({r.vacant_beds} vacant / {r.total_beds} beds)</option>
                ))}
              </select>
            </Field>
          </div>
          {buildings.length === 0 && (
            <p className="sm:col-span-2 text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              No buildings set up yet. Go to the "Buildings & Vacancies" tab first and add at least one building and room.
            </p>
          )}

          <div className={flagCls("joining_date")}><Field label="Joining date"><input type="date" className={inputCls} value={form.joining_date || ""} onChange={set("joining_date")} /></Field></div>
          <div className={flagCls("fee_per_month")}><Field label="Monthly fee (₹)"><input type="number" className={inputCls} value={form.fee_per_month || ""} onChange={set("fee_per_month")} /></Field></div>
          <div className={flagCls("deposit_amount")}><Field label="Deposit amount (₹)"><input type="number" className={inputCls} value={form.deposit_amount || ""} onChange={set("deposit_amount")} /></Field></div>

          {tenant && (
            <div className="sm:col-span-2 border-t border-slate-100 pt-3 mt-1">
              <button
                type="button"
                onClick={() => setShowPersonal(!showPersonal)}
                className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showPersonal ? "rotate-180" : ""}`} />
                Correct tenant-filled details (Aadhar, family, guardian)
              </button>
              {showPersonal && (
                <div className="grid sm:grid-cols-2 gap-4 mt-3">
                  <p className="sm:col-span-2 text-xs text-slate-400 bg-slate-50 rounded-lg px-3 py-2">
                    Normally the tenant fills these in themselves on first login. Use this only to fix a mistake —
                    it overrides whatever they entered, admin edits always work even on a verified/locked profile.
                  </p>
                  <Field label="Aadhar No."><input className={inputCls} value={form.aadhar_number || ""} onChange={set("aadhar_number")} /></Field>
                  <Field label="Father's name"><input className={inputCls} value={form.father_name || ""} onChange={set("father_name")} /></Field>
                  <Field label="Father's phone"><input className={inputCls} value={form.father_phone || ""} onChange={set("father_phone")} /></Field>
                  <Field label="Qualification">
                    <select className={inputCls} value={form.qualification || "studying"} onChange={set("qualification")}>
                      <option value="studying">Studying</option>
                      <option value="employed">Employed</option>
                      <option value="unemployed">Unemployed</option>
                    </select>
                  </Field>
                  <Field label="Permanent address" span><textarea className={inputCls} rows={2} value={form.permanent_address || ""} onChange={set("permanent_address")} /></Field>
                  <Field label="College / office address"><input className={inputCls} value={form.college_office_address || ""} onChange={set("college_office_address")} /></Field>
                  <Field label="Guardian phone"><input className={inputCls} value={form.guardian_phone || ""} onChange={set("guardian_phone")} /></Field>
                  <Field label="Local guardian address" span><textarea className={inputCls} rows={2} value={form.guardian_address || ""} onChange={set("guardian_address")} /></Field>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100">
          <button onClick={onCancel} className="px-4 py-2 text-sm rounded-lg border border-slate-200 text-slate-500">Cancel</button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-sm rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium flex items-center gap-1.5"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save tenant
          </button>
        </div>
      </div>
    </div>
  );
}
