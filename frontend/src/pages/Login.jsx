import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Home, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { inputCls } from "../components/ui";

export default function Login() {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const sess = await login(phone.trim(), password);
      if (sess.mustChangePassword) navigate("/change-password");
      else navigate(sess.role === "admin" ? "/admin" : "/tenant");
    } catch (err) {
      setError(err.response?.data?.detail || "Login failed. Check your phone number and password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 flex items-center justify-center p-6">
      <div className="max-w-sm w-full">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 mb-5">
            <Home className="w-7 h-7 text-indigo-300" />
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">Friends Luxury PG</h1>
          <p className="text-slate-400 text-sm mt-1">Accommodation for Men's · KPHB, Hyderabad</p>
        </div>

        <form onSubmit={submit} className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
          <div>
            <label className="text-xs text-slate-400 font-medium">Phone number</label>
            <input
              className={`${inputCls} mt-1 bg-white/90`}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 font-medium">Password</label>
            <input
              type="password"
              className={`${inputCls} mt-1 bg-white/90`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-rose-400">{error}</p>}
          <button
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg py-2.5 text-sm font-medium flex items-center justify-center gap-1.5"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />} Log in
          </button>
        </form>
        <p className="text-slate-600 text-xs mt-6 text-center">
          Tenants: use the phone number registered with the hostel. Ask the office if you've forgotten your password.
        </p>
      </div>
    </div>
  );
}
