import { useEffect, useState } from "react";
import { Home, LogOut, IndianRupee, CalendarClock, DoorOpen, Loader2, ShieldCheck, Lock, Pencil, AlertTriangle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getTenant, setVacateNotice, confirmVacate } from "../api/client";
import { Badge, Field, inputCls, fmtMoney, fmtDate } from "../components/ui";
import AadharPhotoViewer from "../components/AadharPhotoViewer";
import CompleteProfileForm from "../components/CompleteProfileForm";

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function TenantDashboard() {
  const { session, logout } = useAuth();
  const [t, setT] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingProfile, setEditingProfile] = useState(false);

  const refresh = () => {
    if (session?.tenantId) {
      getTenant(session.tenantId).then((d) => { setT(d); setLoading(false); });
    }
  };

  useEffect(refresh, [session?.tenantId]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">Loading…</div>;
  }
  if (!t) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">No profile found for this account.</div>;
  }

  // Mandatory gate: nothing else is shown until the tenant fills in their
  // own details — this is the "self-registration on arrival" flow.
  if (!t.profile_submitted) {
    return <CompleteProfileForm tenant={t} onSaved={() => { setEditingProfile(false); refresh(); }} />;
  }

  const due = t.fee_status;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Home className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="font-semibold text-sm leading-tight">Friends Luxury PG</div>
            <div className="text-xs text-slate-400 leading-tight">Tenant dashboard</div>
          </div>
        </div>
        <button onClick={logout} className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition">
          <LogOut className="w-3.5 h-3.5" /> Log out
        </button>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
        {!t.is_active && (
          <div className="bg-slate-800 text-white rounded-xl p-4 mb-4 text-sm">
            You vacated on {fmtDate(t.vacated_date)}. Your record is kept on file — contact the office for any refund questions.
          </div>
        )}

        {editingProfile ? (
          <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
            <CompleteProfileForm tenant={t} editing onSaved={() => { setEditingProfile(false); refresh(); }} />
            <button onClick={() => setEditingProfile(false)} className="mt-2 text-xs text-slate-400 hover:text-slate-600">Cancel</button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-semibold text-lg">{t.name}</h2>
                <p className="text-sm text-slate-400">{t.building_name} · Room {t.room_number} · Joined {fmtDate(t.joining_date)}</p>
              </div>
              {t.verified ? (
                <Badge tone="green"><span className="flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> Verified</span></Badge>
              ) : (
                <Badge tone="amber">Pending verification</Badge>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {t.rules_agreed ? <Badge tone="green">Rules agreed</Badge> : <Badge tone="amber">Rules not yet agreed</Badge>}
              {t.has_aadhar_photo ? <Badge tone="green">Aadhar photo on file</Badge> : <Badge tone="amber">Aadhar photo pending</Badge>}
            </div>
            <div className="mt-3">
              <AadharPhotoViewer tenantId={t.id} hasPhoto={t.has_aadhar_photo} compact />
            </div>
            {t.verified ? (
              <p className="text-xs text-slate-400 mt-3 flex items-center gap-1.5">
                <Lock className="w-3 h-3" /> Your details are verified and locked. Contact the office to change anything here.
              </p>
            ) : (
              <button
                onClick={() => setEditingProfile(true)}
                className="mt-3 flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit my details
              </button>
            )}
          </div>
        )}

        {t.is_active && due && due.status !== "paid" && (
          <div
            className={`rounded-xl p-4 mb-4 text-sm border ${
              due.status === "overdue"
                ? "bg-rose-50 border-rose-300 text-rose-800"
                : due.status === "grace"
                ? "bg-amber-50 border-amber-300 text-amber-800"
                : "bg-sky-50 border-sky-300 text-sky-800"
            }`}
          >
            <div className="font-medium flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              {due.status === "overdue"
                ? `Fee overdue — late fine of ${fmtMoney(due.fine)} and counting`
                : due.status === "grace"
                ? "Fee due — you're in the grace period before a late fine starts"
                : `Fee due ${fmtDate(due.due_date)}`}
            </div>
            <p className="text-xs mt-1 opacity-90">Pay at the office to clear this — it updates here as soon as they mark it received.</p>
          </div>
        )}

        {t.is_active && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
            <h3 className="font-medium text-sm mb-3 flex items-center gap-1.5"><IndianRupee className="w-4 h-4 text-indigo-500" /> This month's fee</h3>
            {due ? (
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500">Due {fmtDate(due.due_date)}</div>
                  {due.fine > 0 && <div className="text-xs text-rose-500 mt-1">Late fine accruing: {fmtMoney(due.fine)} (₹100/day after the 4-day grace period)</div>}
                </div>
                <Badge tone={{ paid: "green", overdue: "red", grace: "amber", due: "blue" }[due.status]}>{due.status}</Badge>
              </div>
            ) : <p className="text-sm text-slate-400">No joining date on file.</p>}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
          <h3 className="font-medium text-sm mb-3 flex items-center gap-1.5"><IndianRupee className="w-4 h-4 text-indigo-500" /> Deposit & refund</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><div className="text-xs text-slate-400">Deposit paid</div>{fmtMoney(t.deposit_amount)}</div>
            <div><div className="text-xs text-slate-400">Refund amount</div>{fmtMoney(t.refund_amount)}</div>
          </div>
          <p className="text-xs text-slate-400 mt-3">Hostel fee once paid is non-refundable. Advance is refundable only with 7 days' notice before vacating.</p>
        </div>

        {t.is_active && <VacateCard t={t} onChanged={refresh} />}
      </div>
    </div>
  );
}

function VacateCard({ t, onChanged }) {
  const [noticeDate, setNoticeDate] = useState(t.vacate_notice_date || todayISO());
  const [plannedDate, setPlannedDate] = useState(t.planned_vacate_date || "");
  const [savingNotice, setSavingNotice] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [vacateDate, setVacateDate] = useState(todayISO());

  const saveNotice = async () => {
    setSavingNotice(true);
    try {
      await setVacateNotice(t.id, {
        vacate_notice_date: noticeDate || null,
        planned_vacate_date: plannedDate || null,
      });
      onChanged();
    } finally {
      setSavingNotice(false);
    }
  };

  const doConfirmVacate = async () => {
    setConfirming(true);
    try {
      await confirmVacate(t.id, vacateDate);
      setShowConfirm(false);
      onChanged();
    } finally {
      setConfirming(false);
    }
  };

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-xl p-5 mb-4">
        <h3 className="font-medium text-sm mb-1 flex items-center gap-1.5"><CalendarClock className="w-4 h-4 text-indigo-500" /> Give notice before vacating</h3>
        <p className="text-xs text-slate-400 mb-3">
          Let the office know in advance. Per house rules, your advance is only refundable if you give at least 7 days' notice before your planned vacate date.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Notice date"><input type="date" className={inputCls} value={noticeDate} onChange={(e) => setNoticeDate(e.target.value)} /></Field>
          <Field label="Planned vacate date"><input type="date" className={inputCls} value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} /></Field>
        </div>
        <button
          onClick={saveNotice}
          disabled={savingNotice}
          className="mt-3 w-full flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 rounded-lg py-2 text-sm font-medium"
        >
          {savingNotice && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save notice
        </button>
        {t.vacate_notice_date && (
          <p className="text-xs text-slate-400 mt-2">
            Currently on file: notice given {fmtDate(t.vacate_notice_date)}
            {t.planned_vacate_date ? `, planning to leave ${fmtDate(t.planned_vacate_date)}` : ""}.
          </p>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="font-medium text-sm mb-1 flex items-center gap-1.5"><DoorOpen className="w-4 h-4 text-rose-500" /> Actually moving out today?</h3>
        <p className="text-xs text-slate-400 mb-3">
          Only confirm this on the day you're actually leaving — it frees your bed right away and closes out your active stay. Your record is kept, never deleted.
        </p>
        <button
          onClick={() => setShowConfirm(true)}
          className="w-full text-sm font-medium text-rose-600 border border-rose-200 hover:bg-rose-50 rounded-lg py-2.5"
        >
          I'm vacating
        </button>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-20">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5">
            <h3 className="font-semibold mb-1">Confirm you're vacating</h3>
            <p className="text-xs text-slate-400 mb-4">This frees Room {t.room_number} and moves your account out of active status. This can only be undone by the office.</p>
            <Field label="Vacate date"><input type="date" className={inputCls} value={vacateDate} onChange={(e) => setVacateDate(e.target.value)} /></Field>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setShowConfirm(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-200 text-slate-500">Cancel</button>
              <button
                onClick={doConfirmVacate}
                disabled={confirming}
                className="px-4 py-2 text-sm rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-medium flex items-center gap-1.5"
              >
                {confirming && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Confirm vacate
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
