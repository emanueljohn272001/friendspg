import { useEffect, useMemo, useState } from "react";
import {
  Home, Users, IndianRupee, FileWarning, Plus, Search,
  Phone, MapPin, GraduationCap, Building2, ShieldCheck, LogOut,
  AlertTriangle, CheckCircle2, ChevronRight, Bed, CalendarClock,
  Trash2, Pencil, Image as ImageIcon, DoorOpen, DoorClosed, Layers,
  RotateCcw, X, Download, Loader2, Link as LinkIcon,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Badge, Field, StatCard, InfoRow, inputCls, fmtMoney, fmtDate } from "../components/ui";
import AadharPhotoViewer from "../components/AadharPhotoViewer";
import TenantForm from "../components/TenantForm";
import {
  listTenants, searchTenants, deleteTenant as apiDeleteTenant, markPaid as apiMarkPaid,
  confirmVacate as apiConfirmVacate, reactivateTenant as apiReactivateTenant, exportTenantsExcel,
  verifyProfile as apiVerifyProfile, unlockProfile as apiUnlockProfile,
  listBuildings, createBuilding, deleteBuilding, createRoom, updateRoom, deleteRoom,
} from "../api/client";

export default function AdminDashboard() {
  const { session, logout } = useAuth();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(null); // null | {} (new) | tenant object

  const refresh = async () => {
    const data = await listTenants();
    setTenants(data);
    setLoading(false);
  };

  useEffect(() => { refresh(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) =>
        t.name?.toLowerCase().includes(q) ||
        t.phone?.includes(q) ||
        t.room_number?.toLowerCase().includes(q) ||
        t.building_name?.toLowerCase().includes(q) ||
        t.aadhar_number?.includes(q)
    );
  }, [tenants, search]);

  const stats = useMemo(() => {
    const total = tenants.length;
    const unpaid = tenants.filter((t) => t.fee_status && t.fee_status.status !== "paid").length;
    const overdue = tenants.filter((t) => t.fee_status?.status === "overdue").length;
    const noticePeriod = tenants.filter((t) => t.vacate_notice_date && !t.vacated_date).length;
    const pendingVerification = tenants.filter((t) => !t.verified).length;
    return { total, unpaid, overdue, noticePeriod, pendingVerification };
  }, [tenants]);

  const onDelete = async (id) => {
    await apiDeleteTenant(id);
    setSelectedId(null);
    refresh();
  };
  const onMarkPaid = async (id, amount) => { await apiMarkPaid(id, amount); refresh(); };
  const onVacate = async (id, vacatedDate) => { await apiConfirmVacate(id, vacatedDate); setSelectedId(null); refresh(); };
  const onReactivate = async (id) => { await apiReactivateTenant(id); refresh(); };
  const onVerify = async (id) => { await apiVerifyProfile(id); refresh(); };
  const onUnlock = async (id) => { await apiUnlockProfile(id); refresh(); };

  const tabs = [
    { id: "overview", label: "Overview", icon: Home },
    { id: "tenants", label: "Tenants", icon: Users },
    { id: "buildings", label: "Buildings & Vacancies", icon: Layers },
    { id: "fees", label: "Fees & fines", icon: IndianRupee },
    { id: "notices", label: "Vacate notices", icon: CalendarClock },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <TopBar name={session?.name} onLogout={logout} />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex gap-1.5 mb-6 overflow-x-auto pb-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                tab === t.id ? "bg-indigo-600 text-white" : "bg-white text-slate-500 hover:text-slate-800 border border-slate-200"
              }`}
            >
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">Loading tenants…</p>
        ) : (
          <>
            {tab === "overview" && <Overview allCount={tenants.length} stats={stats} tenants={tenants} />}
            {tab === "tenants" && (
              <TenantsTab
                tenants={filtered}
                search={search}
                setSearch={setSearch}
                onAdd={() => setEditing({})}
                onEdit={setEditing}
                onDelete={onDelete}
                onVacate={onVacate}
                onReactivate={onReactivate}
                onVerify={onVerify}
                onUnlock={onUnlock}
                selectedId={selectedId}
                setSelectedId={setSelectedId}
              />
            )}
            {tab === "buildings" && <BuildingsTab />}
            {tab === "fees" && <FeesTab tenants={tenants} onMarkPaid={onMarkPaid} />}
            {tab === "notices" && <NoticesTab tenants={tenants} />}
          </>
        )}
      </div>

      {editing !== null && (
        <TenantForm
          tenant={editing.id ? editing : null}
          onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); refresh(); }}
        />
      )}
    </div>
  );
}

function ExportButton({ small }) {
  const [exporting, setExporting] = useState(false);
  const [includeVacated, setIncludeVacated] = useState(false);

  const run = async () => {
    setExporting(true);
    try {
      await exportTenantsExcel(includeVacated);
    } catch {
      alert("Could not generate the Excel file. Try again in a moment.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap justify-end">
      <label className="flex items-center gap-1.5 text-xs text-slate-500">
        <input type="checkbox" checked={includeVacated} onChange={(e) => setIncludeVacated(e.target.checked)} />
        include vacated
      </label>
      <button
        onClick={run}
        disabled={exporting}
        className={`flex items-center gap-1.5 font-medium rounded-lg disabled:opacity-50 ${
          small ? "text-xs px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600" : "text-sm px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white"
        }`}
      >
        {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
        Export to Excel
      </button>
    </div>
  );
}

function TopBar({ name, onLogout }) {
  return (
    <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
          <Home className="w-4 h-4 text-white" />
        </div>
        <div>
          <div className="font-semibold text-sm leading-tight">Friends Luxury PG</div>
          <div className="text-xs text-slate-400 leading-tight">Admin dashboard{name ? ` · ${name}` : ""}</div>
        </div>
      </div>
      <button onClick={onLogout} className="flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition">
        <LogOut className="w-3.5 h-3.5" /> Log out
      </button>
    </div>
  );
}

// ---------- Overview ----------
function CopySignupLinkButton() {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/signup`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt("Copy this link:", url);
    }
  };

  return (
    <button
      onClick={copy}
      className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 shrink-0"
    >
      <LinkIcon className="w-3.5 h-3.5" /> {copied ? "Link copied!" : "Copy tenant signup link"}
    </button>
  );
}

function Overview({ allCount, stats, tenants }) {
  const unpaidList = tenants
    .filter((t) => t.fee_status && t.fee_status.status !== "paid")
    .sort((a, b) => (b.fee_status.fine || 0) - (a.fee_status.fine || 0));
  const needsFinancials = tenants.filter((t) => Number(t.deposit_amount) === 0 && Number(t.fee_per_month) === 0);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <p className="text-sm text-slate-500">Need the tenant list right now — for police verification, a phone that's down, or anything urgent? Grab it as a spreadsheet.</p>
        <div className="flex gap-2 flex-wrap justify-end">
          <CopySignupLinkButton />
          <ExportButton />
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        <StatCard icon={Users} label="Active tenants" value={allCount} tone="indigo" />
        <StatCard icon={FileWarning} label="Fee not paid today" value={stats.unpaid} tone="rose" />
        <StatCard icon={AlertTriangle} label="Overdue with fine" value={stats.overdue} tone="amber" />
        <StatCard icon={ShieldCheck} label="Pending verification" value={stats.pendingVerification} tone="amber" />
        <StatCard icon={CalendarClock} label="In notice period" value={stats.noticePeriod} tone="emerald" />
      </div>
      {needsFinancials.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
          <h3 className="font-medium text-sm mb-2 text-amber-800">Self-signups still need a fee & deposit set</h3>
          <p className="text-xs text-amber-700 mb-2">These tenants signed up themselves — the office still needs to set their actual deposit and monthly fee (Tenants → select → Edit).</p>
          <div className="flex flex-wrap gap-1.5">
            {needsFinancials.map((t) => <Badge key={t.id} tone="amber">{t.name} · Room {t.room_number}</Badge>)}
          </div>
        </div>
      )}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="font-medium text-sm mb-1 flex items-center gap-1.5"><FileWarning className="w-4 h-4 text-rose-500" /> Fee not paid — today's list</h3>
        <p className="text-xs text-slate-400 mb-3">Everyone who hasn't paid this month yet, checked fresh every time you open this page.</p>
        {unpaidList.length === 0 ? (
          <p className="text-sm text-slate-400">Everyone's paid up. Nothing outstanding today.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {unpaidList.map((t) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium">{t.name}</span>
                  <span className="text-slate-400 ml-2">{t.building_name} · Room {t.room_number}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={{ due: "blue", grace: "amber", overdue: "red" }[t.fee_status.status]}>{t.fee_status.status}</Badge>
                  {t.fee_status.fine > 0 && <Badge tone="red">Fine {fmtMoney(t.fee_status.fine)}</Badge>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Tenants (active list + archive search) ----------
function TenantsTab({ tenants, search, setSearch, onAdd, onEdit, onDelete, onVacate, onReactivate, onVerify, onUnlock, selectedId, setSelectedId }) {
  const [archiveMode, setArchiveMode] = useState(false);
  const [archiveQuery, setArchiveQuery] = useState("");
  const [archiveResults, setArchiveResults] = useState(null);
  const [archiveLoading, setArchiveLoading] = useState(false);

  const runArchiveSearch = async (e) => {
    e.preventDefault();
    if (!archiveQuery.trim()) return;
    setArchiveLoading(true);
    const results = await searchTenants(archiveQuery.trim());
    setArchiveResults(results);
    setArchiveLoading(false);
  };

  const list = archiveMode ? (archiveResults || []) : tenants;
  const selected = list.find((t) => t.id === selectedId);

  return (
    <div className="grid lg:grid-cols-5 gap-4">
      <div className="lg:col-span-2">
        <div className="flex items-center gap-1.5 mb-3">
          <button
            onClick={() => { setArchiveMode(false); setSelectedId(null); }}
            className={`flex-1 text-xs font-medium py-2 rounded-lg ${!archiveMode ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-500"}`}
          >
            Active tenants
          </button>
          <button
            onClick={() => { setArchiveMode(true); setSelectedId(null); }}
            className={`flex-1 text-xs font-medium py-2 rounded-lg ${archiveMode ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-500"}`}
          >
            Search all records (incl. vacated)
          </button>
        </div>

        {!archiveMode ? (
          <>
            <div className="flex items-center gap-2 mb-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, room…" className={`${inputCls} pl-9`} />
              </div>
              <button onClick={onAdd} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg p-2.5 shrink-0" aria-label="Add tenant">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-end mb-3"><ExportButton small /></div>
          </>
        ) : (
          <form onSubmit={runArchiveSearch} className="mb-3">
            <p className="text-xs text-slate-400 mb-2">Records are never deleted when a tenant vacates — search their full name (with surname) to find them, no matter how long ago they left.</p>
            <div className="flex items-center gap-2">
              <input
                value={archiveQuery}
                onChange={(e) => setArchiveQuery(e.target.value)}
                placeholder="Full name, e.g. Ravi Kumar"
                className={inputCls}
              />
              <button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 text-sm font-medium shrink-0">Search</button>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-[65vh] overflow-y-auto">
          {archiveMode && archiveLoading && <p className="p-4 text-sm text-slate-400">Searching…</p>}
          {archiveMode && !archiveLoading && archiveResults === null && <p className="p-4 text-sm text-slate-400">Type a name above and search.</p>}
          {archiveMode && !archiveLoading && archiveResults?.length === 0 && <p className="p-4 text-sm text-slate-400">No records match that name.</p>}
          {!archiveMode && list.length === 0 && <p className="p-4 text-sm text-slate-400">No tenants yet. Add your first one.</p>}
          {list.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              className={`w-full text-left p-3.5 flex items-center justify-between hover:bg-slate-50 transition ${selectedId === t.id ? "bg-indigo-50" : ""}`}
            >
              <div>
                <div className="font-medium text-sm">{t.name}</div>
                <div className="text-xs text-slate-400 mt-0.5">{t.building_name} · Room {t.room_number} · {t.phone}</div>
              </div>
              <div className="flex items-center gap-2">
                {!t.is_active && <Badge tone="slate">Vacated {fmtDate(t.vacated_date)}</Badge>}
                {t.is_active && t.fee_status?.status === "overdue" && <Badge tone="red">Overdue</Badge>}
                {t.is_active && t.fee_status?.status === "paid" && <Badge tone="green">Paid</Badge>}
                <ChevronRight className="w-4 h-4 text-slate-300" />
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="lg:col-span-3">
        {selected ? (
          <TenantDetail tenant={selected} onEdit={onEdit} onDelete={onDelete} onVacate={onVacate} onReactivate={onReactivate} onVerify={onVerify} onUnlock={onUnlock} />
        ) : (
          <div className="h-full min-h-[300px] flex items-center justify-center text-sm text-slate-400 border border-dashed border-slate-200 rounded-xl">
            Select a tenant to view details
          </div>
        )}
      </div>
    </div>
  );
}

function VacateDialog({ tenant, onConfirm, onCancel }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-30">
      <div className="bg-white rounded-2xl max-w-sm w-full p-5">
        <h3 className="font-semibold mb-1">Confirm {tenant.name} is vacating</h3>
        <p className="text-xs text-slate-400 mb-4">
          This frees Room {tenant.room_number} immediately and moves them out of the active dashboard.
          Their full record stays saved permanently and stays searchable under "Search all records."
        </p>
        <Field label="Vacate date">
          <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onCancel} className="px-4 py-2 text-sm rounded-lg border border-slate-200 text-slate-500">Cancel</button>
          <button onClick={() => onConfirm(date)} className="px-4 py-2 text-sm rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-medium">Confirm vacate</button>
        </div>
      </div>
    </div>
  );
}

function TenantDetail({ tenant: t, onEdit, onDelete, onVacate, onReactivate, onVerify, onUnlock }) {
  const [vacating, setVacating] = useState(false);
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <h3 className="font-semibold text-lg">{t.name}</h3>
          <p className="text-xs text-slate-400">Joined {fmtDate(t.joining_date)} · {t.building_name} · Room {t.room_number}</p>
        </div>
        <div className="flex gap-1.5">
          {t.is_active && (
            <button onClick={() => onEdit(t)} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"><Pencil className="w-3.5 h-3.5 text-slate-500" /></button>
          )}
          <button onClick={() => { if (confirm(`Permanently delete ${t.name}'s record? This cannot be undone — use "Vacate" instead if they're just moving out.`)) onDelete(t.id); }} className="p-2 rounded-lg border border-slate-200 hover:bg-rose-50"><Trash2 className="w-3.5 h-3.5 text-rose-500" /></button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 my-3">
        {!t.is_active && <Badge tone="slate">Vacated on {fmtDate(t.vacated_date)} — archived record</Badge>}
        {t.is_active && !t.profile_submitted && <Badge tone="amber">Profile not yet filled by tenant</Badge>}
        {t.is_active && t.profile_submitted && !t.verified && <Badge tone="blue">Pending verification</Badge>}
        {t.is_active && t.verified && <Badge tone="green">Verified & locked</Badge>}
        {t.is_active && (t.aadhar_on_file ? <Badge tone="green">Physical copy on file</Badge> : <Badge tone="amber">No physical copy noted</Badge>)}
        {t.is_active && t.fee_status?.status === "overdue" && <Badge tone="red">Overdue · fine {fmtMoney(t.fee_status.fine)}</Badge>}
        {t.is_active && t.fee_status?.status === "paid" && <Badge tone="green">This month paid</Badge>}
      </div>

      {t.is_active && t.profile_submitted && (
        <div className="mb-3">
          {t.verified ? (
            <button
              onClick={() => onUnlock(t.id)}
              className="text-xs font-medium text-slate-500 border border-slate-200 hover:bg-slate-50 rounded-lg px-3 py-1.5"
            >
              Unlock for editing
            </button>
          ) : (
            <button
              onClick={() => { if (confirm(`Confirm ${t.name}'s details match their physical Aadhar card? This locks it from further tenant edits.`)) onVerify(t.id); }}
              className="text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg px-3 py-1.5"
            >
              Verify against Aadhar card & lock
            </button>
          )}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-x-4 divide-y sm:divide-y-0 divide-slate-100 border-t border-slate-100 pt-1">
        <InfoRow icon={Phone} label="Phone" value={t.phone} />
        <InfoRow icon={Users} label="Father's name & phone" value={t.father_name ? `${t.father_name} · ${t.father_phone || "—"}` : ""} />
        <InfoRow icon={MapPin} label="Permanent address" value={t.permanent_address} />
        <InfoRow icon={GraduationCap} label="Qualification" value={t.qualification} />
        <InfoRow icon={Building2} label="College / office address" value={t.college_office_address} />
        <InfoRow icon={ShieldCheck} label="Local guardian" value={t.guardian_address ? `${t.guardian_address} · ${t.guardian_phone || "—"}` : ""} />
        <InfoRow icon={IndianRupee} label="Deposit / Refund" value={`${fmtMoney(t.deposit_amount)} / ${fmtMoney(t.refund_amount)}`} />
        <InfoRow icon={Bed} label="Aadhar No." value={t.aadhar_number} />
      </div>

      <div className="mt-3 pt-3 border-t border-slate-100">
        <div className="text-xs text-slate-400 mb-2 flex items-center gap-1.5"><ImageIcon className="w-3.5 h-3.5" /> Aadhar card photo</div>
        <AadharPhotoViewer tenantId={t.id} hasPhoto={t.has_aadhar_photo} />
      </div>

      {t.vacate_notice_date && (
        <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
          <div className="font-medium text-amber-800 flex items-center gap-1.5"><CalendarClock className="w-4 h-4" /> Vacate notice given {fmtDate(t.vacate_notice_date)}</div>
          {t.planned_vacate_date ? (
            <p className="text-amber-700 text-xs mt-1">
              Planned vacate {fmtDate(t.planned_vacate_date)} ·{" "}
              {(new Date(t.planned_vacate_date) - new Date(t.vacate_notice_date)) / 86400000 >= 7
                ? "advance refundable"
                : "less than 7 days notice — advance not refundable per policy"}
            </p>
          ) : (
            <p className="text-amber-700 text-xs mt-1">No planned vacate date set yet.</p>
          )}
        </div>
      )}

      {t.is_active && (
        <div className="mt-4 pt-3 border-t border-slate-100">
          <button
            onClick={() => setVacating(true)}
            className="w-full flex items-center justify-center gap-1.5 text-sm font-medium text-rose-600 border border-rose-200 hover:bg-rose-50 rounded-lg py-2.5"
          >
            <DoorOpen className="w-4 h-4" /> Mark as vacated — free Room {t.room_number}
          </button>
        </div>
      )}

      {!t.is_active && (
        <div className="mt-4 pt-3 border-t border-slate-100">
          <button
            onClick={() => { if (confirm(`Put ${t.name} back as an active tenant in Room ${t.room_number}?`)) onReactivate(t.id); }}
            className="w-full flex items-center justify-center gap-1.5 text-sm font-medium text-emerald-600 border border-emerald-200 hover:bg-emerald-50 rounded-lg py-2.5"
          >
            <RotateCcw className="w-4 h-4" /> Undo — reactivate this tenant
          </button>
        </div>
      )}

      {vacating && (
        <VacateDialog
          tenant={t}
          onCancel={() => setVacating(false)}
          onConfirm={(date) => { setVacating(false); onVacate(t.id, date); }}
        />
      )}
    </div>
  );
}

// ---------- Buildings & vacancies ----------
function BuildingsTab() {
  const [buildings, setBuildings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newBuildingName, setNewBuildingName] = useState("");
  const [roomDrafts, setRoomDrafts] = useState({}); // buildingId -> {room_number, total_beds}

  const refresh = async () => {
    const data = await listBuildings();
    setBuildings(data);
    setLoading(false);
  };
  useEffect(() => { refresh(); }, []);

  const addBuilding = async (e) => {
    e.preventDefault();
    if (!newBuildingName.trim()) return;
    await createBuilding(newBuildingName.trim());
    setNewBuildingName("");
    refresh();
  };

  const addRoom = async (buildingId) => {
    const draft = roomDrafts[buildingId] || {};
    if (!draft.room_number?.trim()) return;
    await createRoom(buildingId, draft.room_number.trim(), Number(draft.total_beds) || 1);
    setRoomDrafts({ ...roomDrafts, [buildingId]: { room_number: "", total_beds: 1 } });
    refresh();
  };

  const changeBeds = async (roomId, totalBeds) => {
    try {
      await updateRoom(roomId, { total_beds: Number(totalBeds) });
      refresh();
    } catch (err) {
      alert(err.response?.data?.detail || "Could not update beds");
    }
  };

  const removeRoom = async (roomId) => {
    try {
      await deleteRoom(roomId);
      refresh();
    } catch (err) {
      alert(err.response?.data?.detail || "Could not delete room");
    }
  };

  const removeBuilding = async (buildingId) => {
    if (!confirm("Delete this building and all its (empty) rooms?")) return;
    try {
      await deleteBuilding(buildingId);
      refresh();
    } catch (err) {
      alert(err.response?.data?.detail || "Could not delete building");
    }
  };

  if (loading) return <p className="text-sm text-slate-400">Loading buildings…</p>;

  return (
    <div>
      <form onSubmit={addBuilding} className="bg-white border border-slate-200 rounded-xl p-4 mb-4 flex items-end gap-2">
        <Field label="Add a building" span>
          <input value={newBuildingName} onChange={(e) => setNewBuildingName(e.target.value)} placeholder="e.g. Building A" className={inputCls} />
        </Field>
        <button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 text-sm font-medium shrink-0">Add</button>
      </form>

      {buildings.length === 0 && (
        <p className="text-sm text-slate-400 bg-white border border-dashed border-slate-200 rounded-xl p-6 text-center">
          No buildings yet — add your first one above (e.g. "Building A"), then add rooms to it.
        </p>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        {buildings.map((b) => (
          <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-semibold">{b.name}</h3>
              <button onClick={() => removeBuilding(b.id)} className="text-slate-300 hover:text-rose-500"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
              <span className="flex items-center gap-1"><Bed className="w-3.5 h-3.5" /> {b.total_beds} beds total</span>
              <span className="flex items-center gap-1 text-emerald-600"><DoorOpen className="w-3.5 h-3.5" /> {b.vacant_beds} vacant</span>
              <span className="flex items-center gap-1 text-slate-400"><DoorClosed className="w-3.5 h-3.5" /> {b.occupied_beds} occupied</span>
            </div>

            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {b.rooms.map((r) => (
                <div key={r.id} className="py-2 flex items-center justify-between gap-2 flex-wrap text-sm">
                  <div>
                    <span className="font-medium">Room {r.room_number}</span>
                    <span className="text-slate-400 ml-2">{r.occupied_beds}/{r.total_beds} beds</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {r.vacant_beds > 0 ? (
                      <Badge tone="green">{r.vacant_beds} vacant</Badge>
                    ) : (
                      <Badge tone="slate">Full</Badge>
                    )}
                    <input
                      type="number"
                      min={1}
                      defaultValue={r.total_beds}
                      onBlur={(e) => e.target.value != r.total_beds && changeBeds(r.id, e.target.value)}
                      className="w-14 border border-slate-300 rounded-md px-1.5 py-1 text-xs"
                      title="Total beds in this room"
                    />
                    <button onClick={() => removeRoom(r.id)} className="text-slate-300 hover:text-rose-500"><X className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))}
              {b.rooms.length === 0 && <p className="py-2 text-xs text-slate-400">No rooms yet.</p>}
            </div>

            <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-slate-100">
              <input
                placeholder="Room no."
                value={roomDrafts[b.id]?.room_number || ""}
                onChange={(e) => setRoomDrafts({ ...roomDrafts, [b.id]: { ...roomDrafts[b.id], room_number: e.target.value } })}
                className="border border-slate-300 rounded-md px-2 py-1.5 text-xs flex-1"
              />
              <input
                type="number"
                min={1}
                placeholder="Beds"
                value={roomDrafts[b.id]?.total_beds || ""}
                onChange={(e) => setRoomDrafts({ ...roomDrafts, [b.id]: { ...roomDrafts[b.id], total_beds: e.target.value } })}
                className="border border-slate-300 rounded-md px-2 py-1.5 text-xs w-16"
              />
              <button onClick={() => addRoom(b.id)} className="bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md px-2.5 py-1.5 text-xs font-medium shrink-0">Add room</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FeesTab({ tenants, onMarkPaid }) {
  const [drafts, setDrafts] = useState({});
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
          <tr>
            <th className="text-left px-4 py-3 font-medium">Tenant</th>
            <th className="text-left px-4 py-3 font-medium">Due date</th>
            <th className="text-left px-4 py-3 font-medium">Status</th>
            <th className="text-left px-4 py-3 font-medium">Fine</th>
            <th className="text-left px-4 py-3 font-medium">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {tenants.map((t) => {
            const due = t.fee_status;
            if (!due) return null;
            const tone = { paid: "green", overdue: "red", grace: "amber", due: "blue", upcoming: "slate" }[due.status];
            return (
              <tr key={t.id}>
                <td className="px-4 py-3 font-medium">{t.name} <span className="text-slate-400 font-normal">· {t.building_name} · Room {t.room_number}</span></td>
                <td className="px-4 py-3 text-slate-500">{fmtDate(due.due_date)}</td>
                <td className="px-4 py-3"><Badge tone={tone}>{due.status}</Badge></td>
                <td className="px-4 py-3">{due.fine ? fmtMoney(due.fine) : "—"}</td>
                <td className="px-4 py-3">
                  {due.status !== "paid" ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        placeholder={t.fee_per_month || "amount"}
                        value={drafts[t.id] ?? ""}
                        onChange={(e) => setDrafts({ ...drafts, [t.id]: e.target.value })}
                        className="border border-slate-300 rounded-md px-2 py-1 text-xs w-24"
                      />
                      <button
                        onClick={() => onMarkPaid(t.id, Number(drafts[t.id] || t.fee_per_month || 0))}
                        className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-md"
                      >
                        Mark paid
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-emerald-600 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Settled</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {tenants.length === 0 && <p className="p-4 text-sm text-slate-400">No tenants yet.</p>}
    </div>
  );
}

function NoticesTab({ tenants }) {
  const withNotice = tenants.filter((t) => t.vacate_notice_date);
  return (
    <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
      {withNotice.length === 0 && <p className="p-4 text-sm text-slate-400">No vacate notices on record. Tenants can submit one from their own dashboard, or add one from a tenant's edit form.</p>}
      {withNotice.map((t) => {
        const eligible = t.planned_vacate_date
          ? (new Date(t.planned_vacate_date) - new Date(t.vacate_notice_date)) / 86400000 >= 7
          : null;
        return (
          <div key={t.id} className="p-4 flex items-center justify-between text-sm">
            <div>
              <div className="font-medium">{t.name} <span className="text-slate-400 font-normal">· {t.building_name} · Room {t.room_number}</span></div>
              <div className="text-xs text-slate-400 mt-0.5">
                Notice on {fmtDate(t.vacate_notice_date)}{t.planned_vacate_date ? ` · vacating ${fmtDate(t.planned_vacate_date)}` : " · no vacate date set"}
              </div>
            </div>
            {t.planned_vacate_date ? (
              <Badge tone={eligible ? "green" : "red"}>{eligible ? "Advance refundable" : "< 7 days notice"}</Badge>
            ) : (
              <Badge tone="slate">Pending</Badge>
            )}
          </div>
        );
      })}
    </div>
  );
}
