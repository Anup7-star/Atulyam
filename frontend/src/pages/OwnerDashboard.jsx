import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BedDouble,
  BellRing,
  CalendarDays,
  Check,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  IdCard,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  QrCode,
  RefreshCw,
  Save,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import ChatPanel from '../components/ChatPanel';
import NotificationBell from '../components/NotificationBell';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'approvals', label: 'Approvals', icon: UserCheck },
  { id: 'rooms', label: 'Rooms & Prices', icon: BedDouble },
  { id: 'residents', label: 'Residencies', icon: Users },
  { id: 'ids', label: 'ID Proofs', icon: IdCard },
  { id: 'payments', label: 'Rent Ledger', icon: CreditCard },
  { id: 'visits', label: 'Visits', icon: CalendarDays },
  { id: 'complaints', label: 'Complaints', icon: AlertTriangle },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'terms', label: 'Terms & AI', icon: FileText },
];

export default function OwnerDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = async () => {
    await logout();
    navigate('/');
  };
  const [tab, setTab] = useState('overview');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');

  const [overview, setOverview] = useState(null);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [roomEdits, setRoomEdits] = useState({});
  const [residencies, setResidencies] = useState([]);
  const [idDocs, setIdDocs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [visits, setVisits] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [threads, setThreads] = useState([]);
  const [selectedThreadId, setSelectedThreadId] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [currentTerms, setCurrentTerms] = useState(null);
  const [termsDraft, setTermsDraft] = useState({ version: '', title: '', bodyMarkdown: '' });
  const [qrInfo, setQrInfo] = useState(null);
  const [qrForm, setQrForm] = useState({ payeeName: 'Atulyam PG', upiId: '', instructions: '' });
  const [qrFile, setQrFile] = useState(null);
  const [savingQr, setSavingQr] = useState(false);

  // Assign residency form
  const [assignForm, setAssignForm] = useState({
    userId: '',
    roomTypeId: '',
    bedLabel: '',
    joiningDate: new Date().toISOString().slice(0, 10),
  });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setOverviewError('');
    }
    try {
      let failed = false;
      const [ov, pu, au, rm, rs, docs, pay, vr, cp, th, tm, qr] = await Promise.all([
        apiFetch('/api/owner/overview').catch((err) => {
          failed = true;
          setOverviewError(err?.message || 'Unable to load overview data. Please try again.');
          return null;
        }),
        apiFetch('/api/owner/pending').catch(() => []),
        apiFetch('/api/owner/users').catch(() => []),
        apiFetch('/api/owner/rooms').catch(() => []),
        apiFetch('/api/owner/residencies').catch(() => []),
        apiFetch('/api/owner/id-documents').catch(() => []),
        apiFetch('/api/owner/payments').catch(() => []),
        apiFetch('/api/owner/visit-requests').catch(() => []),
        apiFetch('/api/owner/complaints').catch(() => []),
        apiFetch('/api/owner/chat/threads').catch(() => []),
        apiFetch('/api/public/terms/current').catch(() => null),
        apiFetch('/api/owner/payments/qr-info').catch(() => null),
      ]);
      if (!failed && ov) {
        setOverview(ov);
        setOverviewError('');
      }
      setPendingUsers(pu || []);
      setAllUsers(au || []);
      setRooms(rm || []);
      const edits = {};
      (rm || []).forEach((r) => {
        edits[r.id] = {
          monthlyPrice: r.monthlyPrice,
          securityDeposit: r.securityDeposit,
          totalBeds: r.totalBeds,
          availableBeds: r.availableBeds,
        };
      });
      setRoomEdits(edits);
      setResidencies(rs || []);
      setIdDocs(docs || []);
      setPayments(pay || []);
      setVisits(vr || []);
      setComplaints(cp || []);
      setThreads(th || []);
      setCurrentTerms(tm);
      setQrInfo(qr);
      if (qr) {
        setQrForm({
          payeeName: qr.payeeName || 'Atulyam PG',
          upiId: qr.upiId || '',
          instructions: qr.instructions || '',
        });
      }
      if (!selectedThreadId && th && th.length > 0) {
        setSelectedThreadId(th[0].userId);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [selectedThreadId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (selectedThreadId) {
      apiFetch(`/api/owner/chat/threads/${selectedThreadId}`)
        .then(setChatMessages)
        .catch(() => setChatMessages([]));
    }
  }, [selectedThreadId]);

  const decideUser = async (id, action) => {
    await apiFetch(`/api/owner/users/${id}/${action}`, { method: 'POST' });
    showToast(`User #${id} ${action}d.`);
    loadAll();
  };

  const saveRoom = async (roomId) => {
    try {
      await apiFetch(`/api/owner/rooms/${roomId}`, {
        method: 'PATCH',
        body: {
          monthlyPrice: Number(roomEdits[roomId].monthlyPrice),
          securityDeposit: Number(roomEdits[roomId].securityDeposit),
          totalBeds: Number(roomEdits[roomId].totalBeds),
          availableBeds: Number(roomEdits[roomId].availableBeds),
        },
      });
      showToast('Room availability & pricing updated (RAG knowledge refreshed).');
      loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  const assignResidency = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/owner/residencies', {
        method: 'POST',
        body: {
          userId: Number(assignForm.userId),
          roomTypeId: Number(assignForm.roomTypeId),
          bedLabel: assignForm.bedLabel,
          joiningDate: assignForm.joiningDate,
        },
      });
      setAssignForm((f) => ({ ...f, userId: '', bedLabel: '' }));
      showToast('Resident assigned! Monthly rent bill auto-generated.');
      loadAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  const verifyDoc = async (docId, action) => {
    await apiFetch(`/api/owner/id-documents/${docId}/${action}`, {
      method: 'POST',
      body: { note: action === 'verify' ? 'Verified by owner' : 'Please re-upload a clearer document' },
    });
    showToast(`ID document ${action === 'verify' ? 'verified' : 'rejected'}.`);
    loadAll();
  };

  const markPaid = async (payId) => {
    await apiFetch(`/api/owner/payments/${payId}/mark-paid`, { method: 'POST' });
    showToast('Payment marked as PAID.');
    loadAll();
  };

  const confirmPayment = async (payId) => {
    await apiFetch(`/api/owner/payments/${payId}/confirm`, { method: 'POST', body: {} });
    showToast('Payment confirmed as PAID and resident notified.');
    loadAll();
  };

  const rejectPayment = async (payId) => {
    await apiFetch(`/api/owner/payments/${payId}/reject`, {
      method: 'POST',
      body: { note: 'Payment not received yet. Please verify in your UPI app and re-submit.' },
    });
    showToast('Payment reverted for resident re-check.');
    loadAll();
  };

  const saveQrSettings = async (e) => {
    e.preventDefault();
    setSavingQr(true);
    try {
      const fd = new FormData();
      fd.append('payeeName', qrForm.payeeName);
      fd.append('upiId', qrForm.upiId);
      fd.append('instructions', qrForm.instructions);
      if (qrFile) fd.append('qrFile', qrFile);
      await apiFetch('/api/owner/payments/qr-settings', { method: 'POST', body: fd });
      setQrFile(null);
      showToast('UPI QR payment settings updated.');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Could not update QR settings.');
    } finally {
      setSavingQr(false);
    }
  };

  const runReminderJob = async () => {
    const res = await apiFetch('/api/owner/payments/run-reminder-job', { method: 'POST' });
    showToast(`Reminder scan done: ${res.remindersSent} reminder(s), ${res.markedOverdue} overdue, ${res.billsCreated} bill(s) created.`);
    loadAll();
  };

  const reindexAi = async () => {
    const res = await apiFetch('/api/owner/ai/reindex', { method: 'POST' });
    showToast(`AI knowledge re-index finished (${res.indexedDocuments} docs synced to pgvector).`);
  };

  const publishTerms = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/owner/terms', { method: 'POST', body: termsDraft });
      setTermsDraft({ version: '', title: '', bodyMarkdown: '' });
      showToast('New Terms & Conditions published and AI knowledge refreshed.');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Could not publish terms.');
    }
  };

  const updateComplaint = async (id, status) => {
    await apiFetch(`/api/owner/complaints/${id}`, {
      method: 'PATCH',
      body: { status },
    });
    showToast(`Complaint #${id} updated to ${status}.`);
    loadAll();
  };

  const updateVisit = async (id, status) => {
    await apiFetch(`/api/owner/visit-requests/${id}`, {
      method: 'PATCH',
      body: { status },
    });
    loadAll();
  };

  const handleNewChatMessage = useCallback(
    (msg) => {
      if (msg.senderId === selectedThreadId || msg.receiverId === selectedThreadId) {
        setChatMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      }
      apiFetch('/api/owner/chat/threads').then(setThreads).catch(() => {});
    },
    [selectedThreadId]
  );

  const approvedCustomers = allUsers.filter((u) => u.status === 'APPROVED');

  return (
    <div className="flex min-h-[calc(100vh-105px)] w-full flex-col px-4 py-4 sm:px-6">
      {toast && (
        <div className="mb-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs font-semibold text-ink-800">
          {toast}
        </div>
      )}

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink-900">Owner Admin Console</h1>
          <p className="mt-0.5 text-xs text-ink-500">Signed in as verified owner: {user?.email}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <NotificationBell />
          <button
            onClick={handleLogout}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-ink-500 transition hover:bg-neutral-100 hover:text-ink-900"
            title="Log out"
            aria-label="Log out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Nav Tabs */}
      <div className="mt-4 flex flex-nowrap gap-1.5 overflow-x-auto border-b border-neutral-200 pb-3 lg:flex-wrap lg:overflow-x-visible">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              tab === id
                ? 'bg-ink-900 text-white shadow-sm'
                : 'bg-white border border-neutral-200 text-ink-700 hover:bg-neutral-50'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
            {id === 'approvals' && pendingUsers.length > 0 && (
              <span className="ml-0.5 rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">
                {pendingUsers.length}
              </span>
            )}
            {id === 'payments' && payments.filter((p) => p.status === 'CONFIRMING').length > 0 && (
              <span className="ml-0.5 rounded-full bg-sky-600 px-1.5 text-[10px] font-bold text-white">
                {payments.filter((p) => p.status === 'CONFIRMING').length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-4 flex flex-1 flex-col gap-4">
          {loading && !overview ? (
            <>
              <div className="card-surface flex-1 p-6 animate-pulse">
                <div className="h-4 w-44 rounded bg-neutral-200" />
                <div className="mt-5 space-y-3">
                  <div className="h-14 rounded-xl bg-neutral-100" />
                  <div className="h-14 rounded-xl bg-neutral-100" />
                  <div className="h-14 rounded-xl bg-neutral-100" />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 animate-pulse">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="card-surface p-6">
                    <div className="h-3 w-28 rounded bg-neutral-200" />
                    <div className="mt-3 h-8 w-16 rounded bg-neutral-100" />
                  </div>
                ))}
              </div>
            </>
          ) : overviewError ? (
            <div className="card-surface flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <div>
                <h2 className="text-base font-bold text-ink-900">Couldn&apos;t load overview</h2>
                <p className="mt-1 text-sm text-ink-500">{overviewError}</p>
              </div>
              <button onClick={() => loadAll()} className="btn-secondary !py-2 !px-4 text-xs shrink-0">
                <RefreshCw className="h-3.5 w-3.5" /> Retry
              </button>
            </div>
          ) : (
            (() => {
              const attentionItems = [
                {
                  key: 'approvals',
                  label: 'Pending account approvals',
                  count: Number(overview?.pendingApprovals ?? 0),
                  tab: 'approvals',
                  overdue: false,
                },
                {
                  key: 'ids',
                  label: 'Pending ID reviews',
                  count: Number(overview?.pendingIdDocs ?? 0),
                  tab: 'ids',
                  overdue: false,
                },
                {
                  key: 'confirming',
                  label: 'Payments to confirm',
                  count: Number(overview?.confirmingPayments ?? 0),
                  tab: 'payments',
                  overdue: false,
                },
                {
                  key: 'overdue',
                  label: 'Overdue rent',
                  count: Number(overview?.overduePayments ?? 0),
                  tab: 'payments',
                  overdue: true,
                },
                {
                  key: 'complaints',
                  label: 'Open complaints',
                  count: Number(overview?.openComplaints ?? 0),
                  tab: 'complaints',
                  overdue: false,
                },
              ].filter((item) => item.count > 0);

              const summaryStats = [
                {
                  label: 'Available Rooms',
                  value: `${overview?.availableBeds ?? 0}/${overview?.totalBeds ?? 0}`,
                },
                {
                  label: 'Approved Residents',
                  value: overview?.approvedResidents ?? 0,
                },
                {
                  label: 'Paid Rent Bills',
                  value: overview?.paidPayments ?? 0,
                },
              ];

              return (
                <>
                  {/* 1. Needs your attention */}
                  <section className="card-surface flex flex-1 flex-col overflow-hidden">
                    <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-4">
                      <h2 className="text-base font-extrabold text-ink-900">Needs your attention</h2>
                      {attentionItems.length > 0 && (
                        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-ink-700">
                          {attentionItems.reduce((sum, item) => sum + item.count, 0)} open
                        </span>
                      )}
                    </div>

                    {attentionItems.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center gap-2.5 px-6 py-12 text-base text-ink-600">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-ink-600">
                          <Check className="h-4 w-4" />
                        </span>
                        <span>You&apos;re all caught up.</span>
                      </div>
                    ) : (
                      <ul className="divide-y divide-neutral-100">
                        {attentionItems.map((item) => (
                          <li
                            key={item.key}
                            className={`flex items-center justify-between gap-4 px-6 py-5 ${
                              item.overdue ? 'bg-rose-50/40' : ''
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-4">
                              <span
                                className={`inline-flex h-10 min-w-[2.5rem] shrink-0 items-center justify-center rounded-xl px-2.5 text-base font-extrabold tabular-nums ${
                                  item.overdue
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                                }`}
                              >
                                {item.count}
                              </span>
                              <span
                                className={`truncate text-base font-semibold ${
                                  item.overdue ? 'text-rose-800' : 'text-ink-900'
                                }`}
                              >
                                {item.label}
                              </span>
                            </div>
                            <button
                              onClick={() => setTab(item.tab)}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                                item.overdue
                                  ? 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
                                  : 'border-neutral-200 bg-white text-ink-900 hover:border-brand-300 hover:text-brand-600'
                              }`}
                            >
                              Review
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* 2. Compact 3-stat row */}
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {summaryStats.map((stat) => (
                      <div key={stat.label} className="card-surface px-6 py-6">
                        <p className="text-sm font-medium text-ink-500">{stat.label}</p>
                        <p className="mt-2 text-3xl sm:text-4xl font-extrabold tabular-nums text-ink-900">
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </section>
                </>
              );
            })()
          )}
        </div>
      )}

      {/* APPROVALS */}
      {tab === 'approvals' && (
        <div className="mt-6 card-surface p-6">
          <h2 className="text-lg font-extrabold text-ink-900">Pending Customer Approvals</h2>
          <p className="text-xs text-ink-500 mt-1">Only approved accounts can log in to the Resident Dashboard.</p>
          <div className="mt-4 space-y-3">
            {pendingUsers.length === 0 ? (
              <p className="text-sm text-ink-500 py-6 text-center">No pending signup requests right now.</p>
            ) : (
              pendingUsers.map((u) => (
                <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                  <div>
                    <p className="font-bold text-ink-900">{u.name}</p>
                    <p className="text-xs text-ink-500">{u.email} {u.phone ? `· ${u.phone}` : ''}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => decideUser(u.id, 'approve')} className="btn-primary !bg-emerald-600 hover:!bg-emerald-700 !py-1.5 !px-3 text-xs">
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button onClick={() => decideUser(u.id, 'reject')} className="btn-secondary !text-rose-700 !border-rose-200 hover:!bg-rose-50 !py-1.5 !px-3 text-xs">
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ROOMS */}
      {tab === 'rooms' && (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r) => (
            <div key={r.id} className="card-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-ink-900">{r.name}</h3>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${r.available ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                  {r.available ? 'Available' : 'Not Available'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-semibold text-ink-500 block mb-1">Monthly Price (₹)</label>
                  <input
                    type="number"
                    value={roomEdits[r.id]?.monthlyPrice ?? ''}
                    onChange={(e) => setRoomEdits({ ...roomEdits, [r.id]: { ...roomEdits[r.id], monthlyPrice: e.target.value } })}
                    className="input-field !py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="font-semibold text-ink-500 block mb-1">Deposit (₹)</label>
                  <input
                    type="number"
                    value={roomEdits[r.id]?.securityDeposit ?? ''}
                    onChange={(e) => setRoomEdits({ ...roomEdits, [r.id]: { ...roomEdits[r.id], securityDeposit: e.target.value } })}
                    className="input-field !py-1.5 text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <label className="font-semibold text-ink-500 block mb-1">Availability</label>
                  <select
                    value={Number(roomEdits[r.id]?.availableBeds ?? r.availableBeds) > 0 ? '1' : '0'}
                    onChange={(e) =>
                      setRoomEdits({
                        ...roomEdits,
                        [r.id]: {
                          ...roomEdits[r.id],
                          totalBeds: 1,
                          availableBeds: Number(e.target.value),
                        },
                      })
                    }
                    className="input-field !py-1.5 text-xs"
                  >
                    <option value="1">Available</option>
                    <option value="0">Not Available</option>
                  </select>
                </div>
              </div>
              <button onClick={() => saveRoom(r.id)} className="btn-primary w-full !py-2 text-xs">
                <Save className="h-3.5 w-3.5" /> Save Changes
              </button>
            </div>
          ))}
        </div>
      )}

      {/* RESIDENCIES */}
      {tab === 'residents' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="card-surface p-6 lg:col-span-4">
            <h2 className="font-extrabold text-ink-900">Assign Room & Joining Date</h2>
            <p className="text-xs text-ink-500 mt-1">Monthly rent due date automatically follows the joining date.</p>
            <form onSubmit={assignResidency} className="mt-4 space-y-3">
              <select required value={assignForm.userId} onChange={(e) => setAssignForm({ ...assignForm, userId: e.target.value })} className="input-field text-xs">
                <option value="">Select approved resident...</option>
                {approvedCustomers.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                ))}
              </select>
              <select required value={assignForm.roomTypeId} onChange={(e) => setAssignForm({ ...assignForm, roomTypeId: e.target.value })} className="input-field text-xs">
                <option value="">Select room type...</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>{r.name} — {r.availableBeds} open</option>
                ))}
              </select>
              <input value={assignForm.bedLabel} onChange={(e) => setAssignForm({ ...assignForm, bedLabel: e.target.value })} placeholder="Bed label (e.g. 201-A)" className="input-field text-xs" />
              <input type="date" required value={assignForm.joiningDate} onChange={(e) => setAssignForm({ ...assignForm, joiningDate: e.target.value })} className="input-field text-xs" />
              <button type="submit" className="btn-primary w-full text-xs">Assign Resident</button>
            </form>
          </div>
          <div className="card-surface p-6 lg:col-span-8 overflow-x-auto">
            <h3 className="font-extrabold text-ink-900 mb-3">Active & Past Residencies</h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 uppercase text-ink-500">
                <tr>
                  <th className="py-2 pr-3">Resident</th>
                  <th className="py-2 pr-3">Room</th>
                  <th className="py-2 pr-3">Joined</th>
                  <th className="py-2 pr-3">Due Day</th>
                  <th className="py-2 pr-3">Rent</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {residencies.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-3 font-semibold">{r.userName}</td>
                    <td className="py-2.5 pr-3">{r.roomTypeName} {r.bedLabel ? `(${r.bedLabel})` : ''}</td>
                    <td className="py-2.5 pr-3">{r.joiningDate}</td>
                    <td className="py-2.5 pr-3">Day {r.dueDay}</td>
                    <td className="py-2.5 pr-3 font-bold">₹{Number(r.monthlyRent).toLocaleString()}</td>
                    <td className="py-2.5">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ID PROOFS */}
      {tab === 'ids' && (
        <div className="mt-6 card-surface p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-ink-900">Resident ID Proof Verification</h2>
          {idDocs.length === 0 ? (
            <p className="text-sm text-ink-500 py-4">No ID proofs uploaded yet.</p>
          ) : (
            idDocs.map((d) => (
              <div key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <div>
                  <p className="font-bold text-ink-900 text-sm">
                    {d.userName} · {d.docType} {d.maskedNumber && <span className="text-ink-500 font-medium">({d.maskedNumber})</span>}
                  </p>
                  <p className="text-xs text-ink-500">{d.userEmail} · Status: <strong>{d.verificationStatus}</strong></p>
                  {d.aiFlagNote && <p className="text-xs text-amber-700 mt-1">Flag: {d.aiFlagNote}</p>}
                </div>
                <div className="flex gap-2">
                  <a
                    href={`/api/owner/id-documents/${d.id}/file`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary !py-1.5 !px-3 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" /> View
                  </a>
                  <button onClick={() => verifyDoc(d.id, 'verify')} className="btn-primary !bg-emerald-600 !py-1.5 !px-3 text-xs">Verify</button>
                  <button onClick={() => verifyDoc(d.id, 'reject')} className="btn-secondary !text-rose-700 !py-1.5 !px-3 text-xs">Reject</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* PAYMENTS */}
      {tab === 'payments' && (
        <div className="mt-6 space-y-6">
          {/* UPI QR Settings Card */}
          <div className="card-surface p-6 grid gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-4 flex flex-col items-center rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-ink-700">
                <QrCode className="h-4 w-4 text-brand-600" /> Active Resident QR Code
              </p>
              <img
                src={qrInfo?.qrImageUrl ? `${qrInfo.qrImageUrl}?t=${encodeURIComponent(qrInfo.updatedAt || '')}` : '/images/upi-qr-placeholder.svg'}
                alt="Active UPI QR Code"
                className="h-44 w-44 rounded-xl bg-white object-contain border border-neutral-200 p-2"
              />
              <p className="mt-2 text-xs font-mono text-ink-700">{qrInfo?.upiId || 'atulyampg@upi'}</p>
            </div>
            <form onSubmit={saveQrSettings} className="lg:col-span-8 space-y-3">
              <h2 className="text-lg font-extrabold text-ink-900">UPI QR Payment Settings</h2>
              <p className="text-xs text-ink-500">
                Upload your real PG UPI QR code. When a resident scans and clicks <strong>Scanned / Paid</strong>, it shows <strong>Payment Confirming</strong> until you click <strong>Confirm</strong> below.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-700">Payee Name</label>
                  <input
                    required
                    value={qrForm.payeeName}
                    onChange={(e) => setQrForm({ ...qrForm, payeeName: e.target.value })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-700">UPI ID</label>
                  <input
                    required
                    value={qrForm.upiId}
                    onChange={(e) => setQrForm({ ...qrForm, upiId: e.target.value })}
                    className="input-field text-xs"
                    placeholder="yourname@okaxis"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">Instructions for Residents</label>
                <input
                  value={qrForm.instructions}
                  onChange={(e) => setQrForm({ ...qrForm, instructions: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setQrFile(e.target.files?.[0] || null)}
                  className="input-field !p-2 text-xs flex-1"
                />
                <button type="submit" disabled={savingQr} className="btn-primary !py-2 text-xs shrink-0">
                  <Upload className="h-3.5 w-3.5" /> {savingQr ? 'Saving...' : 'Save QR Settings'}
                </button>
              </div>
            </form>
          </div>

          {/* Ledger Table */}
          <div className="card-surface p-6 overflow-x-auto">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-extrabold text-ink-900">Rent Payment Ledger</h2>
              <button onClick={runReminderJob} className="btn-secondary !py-1.5 !px-3 text-xs self-start sm:self-auto">
                <BellRing className="h-3.5 w-3.5 text-brand-600" /> Run Reminder Job
              </button>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 uppercase text-ink-500">
                <tr>
                  <th className="py-2 pr-3">Resident</th>
                  <th className="py-2 pr-3">Due Date</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">UTR / Ref</th>
                  <th className="py-2 pr-3">Reminder Sent</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {[...payments]
                  .sort((a, b) => (a.status === 'CONFIRMING' ? -1 : b.status === 'CONFIRMING' ? 1 : 0))
                  .map((p) => (
                    <tr key={p.id} className={p.status === 'CONFIRMING' ? 'bg-sky-50/70' : ''}>
                      <td className="py-2.5 pr-3 font-semibold">{p.userName}</td>
                      <td className="py-2.5 pr-3">{p.dueDate}</td>
                      <td className="py-2.5 pr-3 font-bold">₹{Number(p.totalDue).toLocaleString()}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold ${
                            p.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'CONFIRMING'
                              ? 'bg-sky-100 text-sky-800'
                              : p.status === 'OVERDUE'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.status === 'CONFIRMING' ? 'Payment Confirming' : p.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-ink-600">
                        {p.utrRef || p.receiptRef || '—'}
                      </td>
                      <td className="py-2.5 pr-3">{p.reminderSent ? 'Yes' : 'No'}</td>
                      <td className="py-2.5 text-right">
                        {p.status === 'CONFIRMING' ? (
                          <div className="inline-flex gap-1.5">
                            <button
                              onClick={() => confirmPayment(p.id)}
                              className="btn-primary !bg-emerald-600 hover:!bg-emerald-700 !py-1 !px-2.5 text-[11px]"
                            >
                              <Check className="h-3 w-3" /> Confirm
                            </button>
                            <button
                              onClick={() => rejectPayment(p.id)}
                              className="btn-secondary !text-rose-700 !border-rose-200 !py-1 !px-2.5 text-[11px]"
                            >
                              <X className="h-3 w-3" /> Not Received
                            </button>
                          </div>
                        ) : p.status !== 'PAID' ? (
                          <button onClick={() => markPaid(p.id)} className="btn-secondary !py-1 !px-2.5 text-[11px]">
                            Mark Paid
                          </button>
                        ) : (
                          <span className="font-semibold text-emerald-700">Confirmed</span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VISITS */}
      {tab === 'visits' && (
        <div className="mt-6 card-surface p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-ink-900">Visit Requests</h2>
          {visits.length === 0 ? (
            <p className="text-sm text-ink-500">No visit requests yet.</p>
          ) : (
            visits.map((v) => (
              <div key={v.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs">
                <div>
                  <p className="font-bold text-ink-900 text-sm">{v.name} ({v.phone})</p>
                  <p className="text-ink-500">Preferred Date: {v.preferredDate} · {v.notes || 'No notes'}</p>
                </div>
                <select
                  value={v.status}
                  onChange={(e) => updateVisit(v.id, e.target.value)}
                  className="input-field !w-36 !py-1.5 text-xs"
                >
                  <option value="NEW">NEW</option>
                  <option value="CONTACTED">CONTACTED</option>
                  <option value="VISITED">VISITED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {/* COMPLAINTS */}
      {tab === 'complaints' && (
        <div className="mt-6 card-surface p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-ink-900">Complaints Board (AI Triaged)</h2>
          {complaints.length === 0 ? (
            <p className="text-sm text-ink-500">No complaints logged.</p>
          ) : (
            complaints.map((c) => (
              <div key={c.id} className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-ink-900 text-sm">{c.title}</p>
                    <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[10px] font-bold">{c.category}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.urgency === 'CRITICAL' ? 'bg-rose-600 text-white' : c.urgency === 'HIGH' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'}`}>
                      {c.urgency}
                    </span>
                  </div>
                  <p className="text-xs text-ink-500 mt-1">{c.userName}: {c.description}</p>
                </div>
                <select
                  value={c.status}
                  onChange={(e) => updateComplaint(c.id, e.target.value)}
                  className="input-field !w-36 !py-1.5 text-xs"
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {/* CHAT */}
      {tab === 'chat' && (
        <div className="mt-6 grid gap-4 lg:grid-cols-12">
          <div className="card-surface p-3 lg:col-span-4 space-y-1.5 max-h-[480px] overflow-y-auto">
            <p className="px-2 py-1 text-xs font-bold uppercase text-ink-500">Residents</p>
            {threads.length === 0 ? (
              <p className="px-2 py-4 text-xs text-ink-500">Approve a resident to start chatting.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.userId}
                  onClick={() => setSelectedThreadId(t.userId)}
                  className={`w-full rounded-xl p-3 text-left transition ${
                    selectedThreadId === t.userId ? 'bg-brand-50 border border-brand-200' : 'hover:bg-neutral-50 border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-ink-900">{t.name}</span>
                    {t.unreadCount > 0 && (
                      <span className="rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">{t.unreadCount}</span>
                    )}
                  </div>
                  <p className="truncate text-xs text-ink-500 mt-0.5">{t.lastMessage || 'No messages yet'}</p>
                </button>
              ))
            )}
          </div>
          <div className="lg:col-span-8">
            {selectedThreadId ? (
              <ChatPanel
                currentUserId={user?.id}
                receiverId={selectedThreadId}
                messages={chatMessages}
                onNewMessage={handleNewChatMessage}
                onSendRest={(body) =>
                  apiFetch(`/api/owner/chat/threads/${selectedThreadId}`, {
                    method: 'POST',
                    body: { receiverId: selectedThreadId, body },
                  })
                }
                title={threads.find((t) => t.userId === selectedThreadId)?.name || 'Resident Chat'}
                enableAiSuggestions
              />
            ) : (
              <div className="card-surface flex h-[480px] items-center justify-center text-sm text-ink-500">
                Select a resident thread to chat.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TERMS & AI KNOWLEDGE */}
      {tab === 'terms' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="card-surface p-6 lg:col-span-5">
            <h2 className="text-lg font-extrabold text-ink-900">Publish New Terms & Conditions</h2>
            <p className="mt-1 text-xs text-ink-500">
              Publishing a new version prompts residents to re-accept and automatically re-indexes the AI assistant.
            </p>
            <form onSubmit={publishTerms} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">Version Tag</label>
                <input
                  required
                  value={termsDraft.version}
                  onChange={(e) => setTermsDraft({ ...termsDraft, version: e.target.value })}
                  className="input-field text-xs"
                  placeholder="e.g. v1.1"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">Title</label>
                <input
                  required
                  value={termsDraft.title}
                  onChange={(e) => setTermsDraft({ ...termsDraft, title: e.target.value })}
                  className="input-field text-xs"
                  placeholder="Atulyam PG Resident Terms (v1.1)"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">Terms Body (Markdown)</label>
                <textarea
                  rows={8}
                  required
                  value={termsDraft.bodyMarkdown}
                  onChange={(e) => setTermsDraft({ ...termsDraft, bodyMarkdown: e.target.value })}
                  className="input-field text-xs font-mono"
                  placeholder="Paste your final Terms & Conditions here..."
                />
              </div>
              <button type="submit" className="btn-primary w-full text-xs">
                <Save className="h-3.5 w-3.5" /> Publish Version & Re-index AI
              </button>
            </form>
          </div>

          <div className="card-surface p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-ink-900">
                  Active Terms ({currentTerms?.version || '—'})
                </h3>
                <p className="text-xs text-ink-500">{currentTerms?.title}</p>
              </div>
              <button onClick={reindexAi} className="btn-secondary !py-1.5 !px-3 text-xs">
                <RefreshCw className="h-3.5 w-3.5 text-emerald-600" /> Re-index AI Knowledge
              </button>
            </div>
            <div className="mt-4 max-h-96 overflow-y-auto whitespace-pre-line rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs leading-relaxed text-ink-700">
              {currentTerms?.bodyMarkdown || 'No active Terms & Conditions loaded.'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
