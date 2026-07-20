import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Home, Loader2, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { inputCls, Field } from "../components/ui";
import { listBuildingsPublic } from "../api/client";

export default function Signup() {
  const [buildings, setBuildings] = useState([]);
  const [loadingBuildings, setLoadingBuildings] = useState(true);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [buildingId, setBuildingId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { signup } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    listBuildingsPublic()
      .then(setBuildings)
      .finally(() => setLoadingBuildings(false));
  }, []);

  const selectedBuilding = buildings.find((b) => String(b.id) === String(buildingId));
  const availableRooms = selectedBuilding ? selectedBuilding.rooms.filter((r) => r.vacant_beds > 0) : [];

  const submit = async (e) => {
  e.preventDefault();
  setError("");

  // Validation
  if (!name.trim()) {
    setError("Please enter your full name.");
    return;
  }

  if (!phone.trim()) {
    setError("Please enter your phone number.");
    return;
  }

  if (!buildingId) {
    setError("Please select a building.");
    return;
  }

  if (!roomId) {
    setError("Please select a room.");
    return;
  }

  if (!password.trim()) {
    setError("Please enter a password.");
    return;
  }

  if (password.length < 6) {
    setError("Password must be at least 6 characters.");
    return;
  }

  if (!password2.trim()) {
    setError("Please confirm your password.");
    return;
  }

  if (password !== password2) {
    setError("Passwords don't match.");
    return;
  }

  setLoading(true);

  try {
    const sess = await signup(
      name.trim(),
      phone.trim(),
      password,
      Number(roomId)
    );

    navigate(sess.role === "admin" ? "/admin" : "/tenant");
  } catch (err) {
    console.log(err.response?.data);

    const detail = err.response?.data?.detail;

    if (Array.isArray(detail)) {
      setError(detail.map((item) => item.msg).join(", "));
    } else if (typeof detail === "string") {
      setError(detail);
    } else {
      setError("Could not create your account. Please try again.");
    }
  } finally {
    setLoading(false);
  }
};
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-900 to-blue-950 flex items-center justify-center p-8 py-10">
      <div className="max-w-md w-full">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-blue-100 shadow-lg mb-6">
            <Home className="w-7 h-7 text-blue-700" />
          </div>
          <h1 className="text-4xl font-bold text-white tracking-tight">Friends Luxury PG</h1>
          <p className="text-slate-100 text-sm mt-1">Create Your Account

Join Friends Luxury PG</p>
        </div>

        <form onSubmit={submit} className="bg-white rounded-3xl shadow-2xl p-8 space-y-5">
          <div>
            <label className="text-sm text-slate-700 font-medium">Full name (with surname)</label>
            <input className={`${inputCls} mt-2 h-12 rounded-xl border-slate-300 focus:ring-2 focus:ring-blue-500`} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div>
            <label className="text-sm text-slate-700 font-medium">Phone number</label>
            <input className={`${inputCls} mt-2 h-12 rounded-xl border-slate-300 focus:ring-2 focus:ring-blue-500`} value={phone} onChange={(e) => setPhone(e.target.value)} />
            <p className="text-[11px] text-slate-500 mt-1">This is how you'll log in from now on.</p>
          </div>

          <div>
            <label className="text-sm text-slate-700 font-medium">Building</label>
            <select
              className={`${inputCls} mt-2 h-12 rounded-xl border-slate-300 focus:ring-2 focus:ring-blue-500`}
              value={buildingId}
              onChange={(e) => { setBuildingId(e.target.value); setRoomId(""); }}
              disabled={loadingBuildings}
            >
              <option value="">{loadingBuildings ? "Loading…" : "Select a building…"}</option>
              {buildings.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.vacant_beds} beds free)</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-700 font-medium">Room</label>
            <select className={`${inputCls} mt-2 h-12 rounded-xl border-slate-300 focus:ring-2 focus:ring-blue-500`} value={roomId} onChange={(e) => setRoomId(e.target.value)} disabled={!buildingId}>
              <option value="">{buildingId ? "Select a room…" : "Pick a building first"}</option>
              {availableRooms.map((r) => (
                <option key={r.id} value={r.id}>Room {r.room_number} ({r.vacant_beds} beds free)</option>
              ))}
            </select>
            {buildingId && availableRooms.length === 0 && (
              <p className="text-[11px] text-amber-400 mt-1">No free beds in this building right now — try another, or check with the office.</p>
            )}
          </div>

          <div>
            <label className="text-sm text-slate-700 font-medium">Choose a password</label>
            <input type="password" className={`${inputCls} mt-2 h-12 rounded-xl border-slate-300 focus:ring-2 focus:ring-blue-500`} value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div>
            <label className="text-sm text-slate-700 font-medium">Confirm password</label>
            <input type="password" className={`${inputCls} mt-2 h-12 rounded-xl border-slate-300 focus:ring-2 focus:ring-blue-500`} value={password2} onChange={(e) => setPassword2(e.target.value)} />
          </div>

          {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-600 text-sm">{error}</div>}

          <button
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-700 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl py-2.5 text-sm font-medium flex items-center justify-center gap-1.5"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />} Create my account
          </button>
        </form>

        <p className="text-slate-200 text-sm mt-6 text-center">
          Right after this, you'll fill in your Aadhar and other details — application form, just takes couple of minutes.
        </p>
        <p className="text-slate-200 text-sm mt-3 text-center">
          Already have an account? <Link to="/login" className="text-indigo-300 hover:text-indigo-200">Log in</Link>
        </p>
      </div>
    </div>
  );
}
