import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Upload, Loader2, AlertCircle, ShieldCheck, Lock } from "lucide-react";
import { Field, inputCls } from "./ui";
import { completeProfile, uploadAadharPhoto, fetchAadharPhotoBlobUrl } from "../api/client";

const FIELD_LABELS = {
  aadhar_number: "Aadhar number",
  father_name: "Father's name",
  father_phone: "Father's phone",
  permanent_address: "Permanent address",
  college_office_address: "College / office address",
  guardian_address: "Local guardian address",
  guardian_phone: "Guardian phone",
  rules_agreed: "Rules & regulations agreement",
  photo: "Aadhar card photo",
};

export default function CompleteProfileForm({ tenant, onSaved, editing }) {
  const [form, setForm] = useState({
    aadhar_number: tenant.aadhar_number || "",
    father_name: tenant.father_name || "",
    father_phone: tenant.father_phone || "",
    permanent_address: tenant.permanent_address || "",
    qualification: tenant.qualification || "studying",
    college_office_address: tenant.college_office_address || "",
    guardian_address: tenant.guardian_address || "",
    guardian_phone: tenant.guardian_phone || "",
    rules_agreed: tenant.rules_agreed || false,
  });
  const [preview, setPreview] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState([]);
  const [hasPhoto, setHasPhoto] = useState(tenant.has_aadhar_photo);
  const fileRef = useRef(null);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target?.type === "checkbox" ? e.target.checked : e.target.value });

  useEffect(() => {
    let objUrl;
    if (tenant.has_aadhar_photo) {
      fetchAadharPhotoBlobUrl(tenant.id).then((u) => { objUrl = u; setPreview(u); });
    }
    return () => objUrl && URL.revokeObjectURL(objUrl);
  }, [tenant.id]);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    setError("");
    setUploadingPhoto(true);
    try {
      await uploadAadharPhoto(tenant.id, file);
      setPreview(URL.createObjectURL(file));
      setHasPhoto(true);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not upload that photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const validate = () => {
    const missingFields = [];
    for (const key of ["aadhar_number", "father_name", "father_phone", "permanent_address",
      "college_office_address", "guardian_address", "guardian_phone"]) {
      if (!form[key] || !form[key].trim()) missingFields.push(key);
    }
    if (!form.rules_agreed) missingFields.push("rules_agreed");
    if (!hasPhoto) missingFields.push("photo");
    return missingFields;
  };

  const handleSubmit = async () => {
    setError("");
    const missingFields = validate();
    setMissing(missingFields);
    if (missingFields.length > 0) {
      setError("A few things are still missing before this can be submitted.");
      return;
    }
    setSaving(true);
    try {
      await completeProfile(tenant.id, form);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.detail || "Could not save your details. Please check the fields.");
    } finally {
      setSaving(false);
    }
  };

  const isMissing = (key) => missing.includes(key);
  const flagCls = (key) => (isMissing(key) ? "ring-2 ring-rose-400 rounded-lg p-1" : "");

  return (
    <div className={editing ? "" : "min-h-screen bg-slate-50 flex items-start justify-center p-4 py-10"}>
      <div className={editing ? "" : "max-w-xl w-full bg-white border border-slate-200 rounded-2xl p-6"}>
        {!editing && (
          <div className="mb-5">
            <h2 className="font-semibold text-lg">Welcome, {tenant.name}</h2>
            <p className="text-sm text-slate-500 mt-1">
              Before you can see your dashboard, please complete your details — the same information the hostel's
              paper guest form asks for. This only takes a minute, and only you and the office can see it.
            </p>
          </div>
        )}

        {error && (
          <div className="mb-4 text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 flex items-start gap-2">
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

        <div className="grid sm:grid-cols-2 gap-4">
          <div className={flagCls("aadhar_number")}><Field label="Aadhar No."><input className={inputCls} value={form.aadhar_number} onChange={set("aadhar_number")} /></Field></div>
          <Field label="Qualification">
            <select className={inputCls} value={form.qualification} onChange={set("qualification")}>
              <option value="studying">Studying</option>
              <option value="employed">Employed</option>
              <option value="unemployed">Unemployed</option>
            </select>
          </Field>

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
                <label className="inline-flex items-center gap-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded-md cursor-pointer w-fit">
                  {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {preview ? "Replace photo" : "Upload photo"}
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} disabled={uploadingPhoto} />
                </label>
              </div>
            </Field>
          </div>

          <div className={flagCls("father_name")}><Field label="Father's name"><input className={inputCls} value={form.father_name} onChange={set("father_name")} /></Field></div>
          <div className={flagCls("father_phone")}><Field label="Father's phone"><input className={inputCls} value={form.father_phone} onChange={set("father_phone")} /></Field></div>
          <div className={`sm:col-span-2 ${flagCls("permanent_address")}`}><Field label="Permanent address" span><textarea className={inputCls} rows={2} value={form.permanent_address} onChange={set("permanent_address")} /></Field></div>
          <div className={flagCls("college_office_address")}><Field label="College / office address"><input className={inputCls} value={form.college_office_address} onChange={set("college_office_address")} /></Field></div>
          <div className={flagCls("guardian_phone")}><Field label="Guardian phone"><input className={inputCls} value={form.guardian_phone} onChange={set("guardian_phone")} /></Field></div>
          <div className={`sm:col-span-2 ${flagCls("guardian_address")}`}><Field label="Local guardian address" span><textarea className={inputCls} rows={2} value={form.guardian_address} onChange={set("guardian_address")} /></Field></div>

          <label className={`flex items-center gap-2 text-sm sm:col-span-2 ${isMissing("rules_agreed") ? "ring-2 ring-rose-400 rounded-lg p-1.5" : ""}`}>
            <input type="checkbox" checked={form.rules_agreed} onChange={set("rules_agreed")} />
            I have read and agree to the hostel rules & regulations
          </label>
        </div>

        <button
          onClick={handleSubmit}
          disabled={saving}
          className="mt-5 w-full flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg py-2.5 text-sm font-medium"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
          {editing ? "Save changes" : "Submit my details"}
        </button>
        <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
          <Lock className="w-3 h-3" /> Visible only to you and the hostel office. Once the office verifies it against your Aadhar card, it locks and only they can change it.
        </p>
      </div>
    </div>
  );
}
