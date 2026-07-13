import { useEffect, useRef, useState } from "react";
import { X, Image as ImageIcon, Upload, Loader2, AlertCircle } from "lucide-react";
import { Field, inputCls } from "./ui";
import {
  createTenant, updateTenant, uploadAadharPhoto, deleteAadharPhoto,
  fetchAadharPhotoBlobUrl, listBuildings,
} from "../api/client";

const blank = {
  name: "",
  phone: "",
  aadhar_number: "",
  building_id: "",
  room_id: "",
  joining_date: new Date().toISOString().slice(0, 10),
  father_name: "",
  father_phone: "",
  permanent_address: "",
  qualification: "studying",
  college_office_address: "",
  guardian_address: "",
  guardian_phone: "",
  deposit_amount: "",
  fee_per_month: "",
  rules_agreed: false,
  aadhar_on_file: false,
};

const FIELD_LABELS = {
  name: "Full name",
  phone: "Phone number",
  aadhar_number: "Aadhar number",
  room_id: "Room (pick a building, then a room)",
  joining_date: "Joining date",
  father_name: "Father's name",
  father_phone: "Father's phone",
  permanent_address: "Permanent address",
  college_office_address: "College / office address",
  guardian_address: "Local guardian address",
  guardian_phone: "Guardian phone",
  deposit_amount: "Deposit amount",
  fee_per_month: "Monthly fee",
  rules_agreed: "Rules & regulations agreement",
  photo: "Aadhar card photo",
};

export default function TenantForm({ tenant, onCancel, onSaved }) {
  const [form, setForm] = useState(tenant ? { ...blank, ...tenant, building_id: tenant.room_id ? "" : "" } : blank);
  const [buildings, setBuildings] = useState([]);
  const [preview, setPreview] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState([]);
  const fileRef = useRef(null);

  const set = (k) => (e) =>
    setForm({ ...form, [k]: e.target?.type === "checkbox" ? e.target.checked : e.target.value });

  useEffect(() => {
    listBuildings().then((data) => {
      setBuildings(data);
      // when editing, figure out which building the tenant's current room belongs to
      if (tenant?.room_id) {
        const b = data.find((bld) => bld.rooms.some((r) => r.id === tenant.room_id));
        if (b) setForm((f) => ({ ...f, building_id: b.id }));
      }
    });
  }, []);

  useEffect(() => {
    let objUrl;
    if (tenant?.has_aadhar_photo) {
      fetchAadharPhotoBlobUrl(tenant.id).then((u) => {
        objUrl = u;
        setPreview(u);
      });
    }
    return () => objUrl && URL.revokeObjectURL(objUrl);
  }, [tenant?.id]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    setError("");
    setPendingFile(file);
    setPhotoRemoved(false);
    setPreview(URL.createObjectURL(file));
  };

  const removePhoto = () => {
    setPendingFile(null);
    setPreview(null);
    setPhotoRemoved(true);
    if (fileRef.current) fileRef.current.value = "";
  };

  const selectedBuilding = buildings.find((b) => String(b.id) === String(form.building_id));
  const availableRooms = selectedBuilding
    ? selectedBuilding.rooms.filter((r) => r.vacant_beds > 0 || String(r.id) === String(form.room_id))
    : [];

  const validate = () => {
    const missingFields = [];
    for (const key of ["name", "phone", "aadhar_number", "joining_date", "father_name", "father_phone",
      "permanent_address", "college_office_address", "guardian_address", "guardian_phone",
      "deposit_amount", "fee_per_month"]) {
      if (form[key] === "" || form[key] === null || form[key] === undefined) missingFields.push(key);
    }
    if (!form.room_id) missingFields.push("room_id");
    if (!form.rules_agreed) missingFields.push("rules_agreed");
    if (!preview) missingFields.push("photo"); // require an Aadhar photo, existing or newly picked
    return missingFields;
  };

  const handleSave = async () => {
    setError("");
    const missingFields = validate();
    setMissing(missingFields);
    if (missingFields.length > 0) {
      setError("Please fill in every field before saving — nothing here is optional.");
      return;
    }

    setSaving(true);
    try {
      const { building_id, ...rest } = form;
      const payload = { ...rest, room_id: Number(form.room_id) };
      let saved;
      if (tenant?.id) {
        saved = await updateTenant(tenant.id, payload);
      } else {
        saved = await createTenant(payload);
      }
      if (pendingFile) {
        await uploadAadharPhoto(saved.id, pendingFile);
      } else if (photoRemoved) {
        await deleteAadharPhoto(saved.id);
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
      <div className="bg-white rounded-2xl max-w-2xl w-full my-8">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h3 className="font-semibold">{tenant ? "Edit tenant" : "Add tenant"}</h3>
            <p className="text-xs text-slate-400 mt-0.5">Every field is required — the owner wants complete records, no partial entries.</p>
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

          <div className={flagCls("name")}><Field label="Full name (with surname)"><input className={inputCls} value={form.name} onChange={set("name")} /></Field></div>
          <div className={flagCls("phone")}><Field label="Phone number (used to log in)"><input className={inputCls} value={form.phone} onChange={set("phone")} /></Field></div>
          <div className={flagCls("aadhar_number")}><Field label="Aadhar No."><input className={inputCls} value={form.aadhar_number || ""} onChange={set("aadhar_number")} /></Field></div>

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

          <div className={`sm:col-span-2 ${isMissing("photo") ? "ring-2 ring-rose-400 rounded-lg p-1" : ""}`}>
            <Field label="Aadhar card photo" span>
              <div className="flex items-center gap-3 flex-wrap">
                {preview ? (
                  <div className="w-28 h-20 rounded-lg overflow-hidden border border-slate-200">
                    <img src={preview} alt="Aadhar preview" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-28 h-20 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-slate-300">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded-md cursor-pointer w-fit">
                    <Upload className="w-3.5 h-3.5" />
                    {preview ? "Replace photo" : "Upload photo"}
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
                  </label>
                  {preview && (
                    <button type="button" onClick={removePhoto} className="text-xs text-rose-500 hover:text-rose-700 w-fit">
                      Remove photo
                    </button>
                  )}
                  <span className="text-[11px] text-slate-400">Required — resized & compressed automatically on save.</span>
                </div>
              </div>
            </Field>
          </div>

          <div className={flagCls("father_name")}><Field label="Father's name"><input className={inputCls} value={form.father_name || ""} onChange={set("father_name")} /></Field></div>
          <div className={flagCls("father_phone")}><Field label="Father's phone"><input className={inputCls} value={form.father_phone || ""} onChange={set("father_phone")} /></Field></div>
          <div className={`sm:col-span-2 ${flagCls("permanent_address")}`}><Field label="Permanent address" span><textarea className={inputCls} rows={2} value={form.permanent_address || ""} onChange={set("permanent_address")} /></Field></div>
          <Field label="Qualification">
            <select className={inputCls} value={form.qualification || "studying"} onChange={set("qualification")}>
              <option value="studying">Studying</option>
              <option value="employed">Employed</option>
              <option value="unemployed">Unemployed</option>
            </select>
          </Field>
          <div className={flagCls("college_office_address")}><Field label="College / office address"><input className={inputCls} value={form.college_office_address || ""} onChange={set("college_office_address")} /></Field></div>
          <div className={`sm:col-span-2 ${flagCls("guardian_address")}`}><Field label="Local guardian address" span><textarea className={inputCls} rows={2} value={form.guardian_address || ""} onChange={set("guardian_address")} /></Field></div>
          <div className={flagCls("guardian_phone")}><Field label="Guardian phone"><input className={inputCls} value={form.guardian_phone || ""} onChange={set("guardian_phone")} /></Field></div>
          <div className={flagCls("joining_date")}><Field label="Joining date"><input type="date" className={inputCls} value={form.joining_date || ""} onChange={set("joining_date")} /></Field></div>
          <div className={flagCls("fee_per_month")}><Field label="Monthly fee (₹)"><input type="number" className={inputCls} value={form.fee_per_month || ""} onChange={set("fee_per_month")} /></Field></div>
          <div className={flagCls("deposit_amount")}><Field label="Deposit amount (₹)"><input type="number" className={inputCls} value={form.deposit_amount || ""} onChange={set("deposit_amount")} /></Field></div>

          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={!!form.aadhar_on_file} onChange={set("aadhar_on_file")} />
            Physical / scanned Aadhar copy also collected on paper
          </label>
          <label className={`flex items-center gap-2 text-sm sm:col-span-2 ${isMissing("rules_agreed") ? "ring-2 ring-rose-400 rounded-lg p-1.5" : ""}`}>
            <input type="checkbox" checked={!!form.rules_agreed} onChange={set("rules_agreed")} />
            Tenant has agreed to the hostel rules & regulations (signed) — required
          </label>

          {!tenant && (
            <p className="sm:col-span-2 text-xs text-slate-400 bg-slate-50 rounded-lg px-3 py-2">
              A login is created automatically for this tenant using the phone number above.
              The default password is the last 6 digits of the phone number; they'll be asked
              to set a new one on first login.
            </p>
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
