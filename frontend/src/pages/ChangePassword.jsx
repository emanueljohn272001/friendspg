import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { changePassword } from "../api/client";
import { inputCls } from "../components/ui";

export default function ChangePassword() {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { session, clearMustChange } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (pw.length < 6) return setError("Password must be at least 6 characters.");
    if (pw !== pw2) return setError("Passwords don't match.");
    setLoading(true);
    try {
      await changePassword(pw);
      clearMustChange();
      navigate(session.role === "admin" ? "/admin" : "/tenant");
    } catch (err) {
      setError(err.response?.data?.detail || "Could not update password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <form onSubmit={submit} className="max-w-sm w-full bg-white border border-slate-200 rounded-2xl p-6">
        <ShieldCheck className="w-8 h-8 text-indigo-500 mb-3" />
        <h2 className="font-semibold text-lg mb-1">Set a new password</h2>
        <p className="text-sm text-slate-400 mb-5">This is your first login — please choose a password only you know.</p>
        <div className="space-y-3">
          <input type="password" placeholder="New password" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} />
          <input type="password" placeholder="Confirm password" className={inputCls} value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </div>
        {error && <p className="text-sm text-rose-500 mt-3">{error}</p>}
        <button
          disabled={loading}
          className="mt-4 w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg py-2.5 text-sm font-medium flex items-center justify-center gap-1.5"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />} Save password
        </button>
      </form>
    </div>
  );
}
