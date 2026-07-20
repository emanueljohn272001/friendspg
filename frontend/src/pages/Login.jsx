import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Home,
  Loader2,
  Phone,
  Lock,
  ArrowRight,
  Building2,
  Users,
  BadgeIndianRupee,
} from "lucide-react";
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
      console.log("LOGIN ERROR", err.response?.data);

    const detail = err.response?.data?.detail;

    if (Array.isArray(detail)) {
        setError(detail.map((e) => e.msg).join(", "));
    } else if (typeof detail === "string") {
        setError(detail);
    } else {
        setError("Invalid phone number or password.");
    }
    } finally {
      setLoading(false);
    }
  };

  return (
  <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-900 to-blue-700 flex items-center justify-center p-6">

    <div className="max-w-6xl w-full grid lg:grid-cols-2 rounded-3xl overflow-hidden shadow-2xl">

      {/* LEFT PANEL */}

      <div className="hidden lg:flex flex-col justify-between p-12 bg-white/10 backdrop-blur-xl text-white">

        <div>

          <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center mb-8">
            <Home className="w-8 h-8" />
          </div>

          <h1 className="text-5xl font-bold leading-tight">
            Friends
            <br />
            Luxury PG
          </h1>

          <p className="mt-6 text-blue-100 text-lg">
            Smart Hostel Management Platform
          </p>

          <div className="space-y-4 mt-12">

            <div className="flex items-center gap-3">
              ✓ Digital Tenant Records
            </div>

            <div className="flex items-center gap-3">
              ✓ Online Registration
            </div>

            <div className="flex items-center gap-3">
              ✓ Fee Management
            </div>

            <div className="flex items-center gap-3">
              ✓ Building & Room Tracking
            </div>

          </div>

        </div>

        <div className="grid grid-cols-3 gap-6">

          <div>
            <div className="text-3xl font-bold">245+</div>
            <div className="text-blue-200 text-sm">
              Tenants
            </div>
          </div>

          <div>
            <div className="text-3xl font-bold">6</div>
            <div className="text-blue-200 text-sm">
              Buildings
            </div>
          </div>

          <div>
            <div className="text-3xl font-bold">97%</div>
            <div className="text-blue-200 text-sm">
              Occupancy
            </div>
          </div>

        </div>

      </div>

      {/* RIGHT PANEL */}

      <div className="bg-white p-10 lg:p-14">

        <div className="text-center mb-8">

          <div className="inline-flex w-16 h-16 rounded-2xl bg-blue-100 items-center justify-center mb-5">

            <Home className="w-8 h-8 text-blue-700" />

          </div>

          <h2 className="text-3xl font-bold text-slate-900">
            Welcome Back 👋
          </h2>

          <p className="text-slate-500 mt-2">
            Login to manage your hostel
          </p>

        </div>

        <form onSubmit={submit} className="space-y-5">

          <div>

            <label className="text-sm font-medium text-slate-700">
              Phone Number
            </label>

            <div className="relative mt-2">

              <Phone className="absolute left-4 top-4 w-5 h-5 text-slate-400" />

              <input
                className={`${inputCls} h-12 pl-12 rounded-xl`}
                value={phone}
                onChange={(e)=>setPhone(e.target.value)}
                autoFocus
              />

            </div>

          </div>

          <div>

            <label className="text-sm font-medium text-slate-700">
              Password
            </label>

            <div className="relative mt-2">

              <Lock className="absolute left-4 top-4 w-5 h-5 text-slate-400" />

              <input
                type="password"
                className={`${inputCls} h-12 pl-12 rounded-xl`}
                value={password}
                onChange={(e)=>setPassword(e.target.value)}
              />

            </div>

          </div>

          {error && (

            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-red-600 text-sm">
              {error && (
  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-600 text-sm">
    {typeof error === "string"
      ? error
      : Array.isArray(error)
      ? error.map((e) => e.msg).join(", ")
      : error?.msg || JSON.stringify(error)}
  </div>
)}{error}
            </div>

          )}

          <button
            disabled={loading}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 hover:shadow-xl hover:scale-[1.02] transition-all duration-300 text-white font-semibold flex items-center justify-center gap-2"
          >

            {loading ? (
              <Loader2 className="animate-spin w-5 h-5" />
            ) : (
              <>
                Login
                <ArrowRight className="w-4 h-4" />
              </>
            )}

          </button>

        </form>

        <div className="mt-8 text-center">

          <p className="text-slate-500 text-sm">

            New Tenant?

            <Link
              to="/signup"
              className="ml-2 text-blue-600 font-semibold hover:text-blue-700"
            >
              Create Account
            </Link>

          </p>

          <p className="text-xs text-slate-400 mt-4">
            Forgotten your password?
            Contact the hostel office.
          </p>

        </div>

      </div>

    </div>

  </div>
);
}
