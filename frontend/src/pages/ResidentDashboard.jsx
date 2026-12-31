import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Home,
  IdCard,
  MessageSquare,
  QrCode,
  Shield,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import ChatPanel from '../components/ChatPanel';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'id-proof', label: 'ID Proof', icon: IdCard },
  { id: 'rent', label: 'Rent & Pay', icon: CreditCard },
  { id: 'chat', label: 'Owner Chat', icon: MessageSquare },
  { id: 'complaints', label: 'Complaints', icon: AlertTriangle },
];

export default function ResidentDashboard() {
  const { user, refresh: refreshAuth } = useAuth();
  const [tab, setTab] = useState('overview');
  const [terms, setTerms] = useState(null);
  const [residency, setResidency] = useState(null);
  const [payments, setPayments] = useState([]);
  const [docs, setDocs] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [messages, setMessages] = useState([]);
  const [toast, setToast] = useState('');

  // Upload form
  const [docType, setDocType] = useState('AADHAAR');
  const [idNumber, setIdNumber] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Complaint form
  const [complaintForm, setComplaintForm] = useState({ title: '', description: '' });

  // QR payment flow
  const [qrInfo, setQrInfo] = useState(null);
  const [qrModalPayment, setQrModalPayment] = useState(null);
  const [utrRef, setUtrRef] = useState('');
  const [markingScanned, setMarkingScanned] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadAll = useCallback(async () => {
    const [t, res, pay, d, c, m, qr] = await Promise.all([
      apiFetch('/api/resident/terms/status').catch(() => null),
      apiFetch('/api/resident/residency').catch(() => null),
      apiFetch('/api/resident/payments').catch(() => []),
      apiFetch('/api/resident/id-documents').catch(() => []),
      apiFetch('/api/resident/complaints').catch(() => []),
      apiFetch('/api/resident/chat/messages').catch(() => []),
      apiFetch('/api/resident/payments/qr-info').catch(() => null),
    ]);
    setTerms(t);
    setResidency(res?.assigned ? res.residency : null);
    setPayments(pay || []);
    setDocs(d || []);
    setComplaints(c || []);
    setMessages(m || []);
    setQrInfo(qr);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAcceptTerms = async () => {
    await apiFetch('/api/resident/terms/accept', { method: 'POST' });
    showToast('Terms & Conditions accepted.');
    await refreshAuth();
    await loadAll();
  };

  const handleUploadId = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('docType', docType);
      if (idNumber.trim()) fd.append('idNumber', idNumber.trim());
      await apiFetch('/api/resident/id-documents', { method: 'POST', body: fd });
      setFile(null);
      setIdNumber('');
      showToast('ID proof encrypted and uploaded for owner verification.');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleMarkScanned = async (e) => {
    e.preventDefault();
    if (!qrModalPayment) return;
    setMarkingScanned(true);
    try {
      await apiFetch(`/api/resident/payments/${qrModalPayment.id}/mark-scanned`, {
        method: 'POST',
        body: { utrRef: utrRef.trim() || null },
      });
      setQrModalPayment(null);
      setUtrRef('');
      showToast('Payment marked as CONFIRMING. It will be marked PAID once the owner confirms in the Admin Portal.');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Could not update payment status.');
    } finally {
      setMarkingScanned(false);
    }
  };

  const handleComplaint = async (e) => {
    e.preventDefault();
    try {
      const created = await apiFetch('/api/resident/complaints', {
        method: 'POST',
        body: complaintForm,
      });
      setComplaintForm({ title: '', description: '' });
      showToast(`Complaint logged (${created.category} · ${created.urgency} priority).`);
      loadAll();
    } catch (err) {
      showToast(err.message || 'Could not submit complaint.');
    }
  };

  const handleNewChatMessage = useCallback((msg) => {
    setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
  }, []);

  const nextUnpaid = payments.find((p) => p.status !== 'PAID');
  const latestDoc = docs[0];

  // Mandatory Terms Acceptance Gate (FR-09)
  if (terms && !terms.accepted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="card-surface p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-ink-900">{terms.title}</h1>
              <p className="text-xs font-medium text-ink-500">Version {terms.version} · Acceptance required before continuing</p>
            </div>
          </div>
          <div className="mt-5 max-h-96 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 p-5 text-sm whitespace-pre-line text-ink-700 leading-relaxed">
            {terms.bodyMarkdown}
          </div>
          <button onClick={handleAcceptTerms} className="btn-primary mt-6 w-full">
            <CheckCircle2 className="h-4 w-4" /> I Read & Accept Terms ({terms.version})
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {toast && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {toast}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900">Welcome, {user?.name}</h1>
          <p className="text-sm text-ink-500">
            Resident Dashboard · Terms accepted ({terms?.version || 'v1.0'})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-ink-900 text-white shadow-sm'
                  : 'bg-white border border-neutral-200 text-ink-700 hover:bg-neutral-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-ink-500">Assigned Room</p>
              <p className="mt-2 text-lg font-extrabold text-ink-900">
                {residency ? residency.roomTypeName : 'Pending Assignment'}
              </p>
              <p className="text-xs text-ink-500 mt-1">
                {residency?.bedLabel ? `Bed ${residency.bedLabel}` : 'Owner will assign soon'}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-ink-500">Monthly Rent</p>
              <p className="mt-2 text-lg font-extrabold text-ink-900">
                {residency ? `₹${Number(residency.monthlyRent).toLocaleString()}` : '—'}
              </p>
              <p className="text-xs text-ink-500 mt-1">
                {residency ? `Due on day ${residency.dueDay} each month` : 'Not set yet'}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-ink-500">Next Due Date</p>
              <p className="mt-2 text-lg font-extrabold text-brand-700">
                {nextUnpaid ? nextUnpaid.dueDate : residency ? residency.nextDueDate : '—'}
              </p>
              <p className="text-xs text-ink-500 mt-1 flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5" /> Auto reminder 1 day prior
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-ink-500">ID Proof Status</p>
              <p className="mt-2 text-lg font-extrabold text-emerald-700">
                {latestDoc ? latestDoc.verificationStatus : 'Not Uploaded'}
              </p>
              <p className="text-xs text-ink-500 mt-1 flex items-center gap-1">
                <Shield className="h-3.5 w-3.5" /> AES-256 encrypted
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="card-surface p-6">
              <h3 className="font-bold text-ink-900">Next Actions</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-ink-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Terms & Conditions accepted ({terms?.version})
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className={`h-4 w-4 ${latestDoc ? 'text-emerald-600' : 'text-neutral-300'}`} />
                  {latestDoc ? `ID proof uploaded (${latestDoc.docType})` : 'Upload your government ID proof in the ID Proof tab'}
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className={`h-4 w-4 ${!nextUnpaid && residency ? 'text-emerald-600' : 'text-amber-500'}`} />
                  {nextUnpaid
                    ? `Unpaid rent bill of ₹${Number(nextUnpaid.totalDue).toLocaleString()} due ${nextUnpaid.dueDate}`
                    : 'No overdue rent bills'}
                </li>
              </ul>
            </div>

            <div className="card-surface p-6">
              <h3 className="font-bold text-ink-900">Reminder Rule (FR-15 / FR-16)</h3>
              <p className="mt-2 text-sm text-ink-500 leading-relaxed">
                If you join on the <strong>23rd of December</strong>, your monthly rent is automatically scheduled for the <strong>23rd of each month</strong> (or the last day of shorter months). Both you and the PG owner receive an email & in-app reminder <strong>1 day before</strong> the due date.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ID PROOF */}
      {tab === 'id-proof' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="card-surface p-6 lg:col-span-5">
            <h2 className="text-lg font-extrabold text-ink-900">Upload ID Proof</h2>
            <p className="mt-1 text-xs text-ink-500">
              Files are encrypted with AES-256-GCM in private storage. Only the PG owner can inspect them. Aadhaar numbers are automatically masked.
            </p>
            <form onSubmit={handleUploadId} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">Document Type</label>
                <select value={docType} onChange={(e) => setDocType(e.target.value)} className="input-field">
                  <option value="AADHAAR">Aadhaar Card</option>
                  <option value="PAN">PAN Card</option>
                  <option value="PASSPORT">Passport</option>
                  <option value="COLLEGE_ID">College / Office ID</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">ID Number (optional — stored masked)</label>
                <input
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  className="input-field"
                  placeholder={docType === 'AADHAAR' ? '1234 5678 9012' : 'Document number'}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">File (PDF, JPG, PNG · max 5 MB)</label>
                <input
                  type="file"
                  required
                  accept="application/pdf,image/jpeg,image/png"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="input-field !p-2 text-xs"
                />
              </div>
              <button type="submit" disabled={uploading || !file} className="btn-primary w-full">
                <Upload className="h-4 w-4" /> {uploading ? 'Encrypting & Uploading...' : 'Upload Securely'}
              </button>
            </form>
          </div>

          <div className="card-surface p-6 lg:col-span-7">
            <h3 className="text-lg font-extrabold text-ink-900">Your Uploaded Documents</h3>
            <div className="mt-4 space-y-3">
              {docs.length === 0 ? (
                <p className="text-sm text-ink-500">No documents uploaded yet.</p>
              ) : (
                docs.map((d) => (
                  <div key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                    <div>
                      <p className="text-sm font-bold text-ink-900">
                        {d.docType} {d.maskedNumber && <span className="text-ink-500 font-medium">({d.maskedNumber})</span>}
                      </p>
                      <p className="text-xs text-ink-500 mt-0.5">Uploaded {new Date(d.uploadedAt).toLocaleString()}</p>
                      {d.ownerNote && <p className="mt-1 text-xs text-brand-700">Owner note: {d.ownerNote}</p>}
                    </div>
                    <span
                      className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${
                        d.verificationStatus === 'VERIFIED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : d.verificationStatus === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {d.verificationStatus}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* RENT & PAY */}
      {tab === 'rent' && (
        <div className="mt-6 space-y-6">
          <div className="card-surface p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-ink-900">Rent Bills & QR Code Payment</h2>
                <p className="mt-1 text-xs text-ink-500">
                  Scan the PG UPI QR code, click <strong>&quot;I Have Scanned &amp; Paid&quot;</strong>, and status becomes <strong>Payment Confirming</strong> until the owner confirms receipt in the Admin Portal.
                </p>
              </div>
              {qrInfo && (
                <div className="rounded-xl bg-neutral-50 border border-neutral-200 px-3 py-2 text-xs">
                  <p className="font-bold text-ink-900">{qrInfo.payeeName}</p>
                  <p className="text-ink-500">UPI: <span className="font-mono font-semibold">{qrInfo.upiId}</span></p>
                </div>
              )}
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200 text-xs uppercase text-ink-500">
                  <tr>
                    <th className="py-2.5 pr-4">Cycle</th>
                    <th className="py-2.5 pr-4">Due Date</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Receipt / Note</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-ink-500">
                        No rent bills generated yet. Bills appear once the owner assigns your room &amp; joining date.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-medium">{p.cycleMonth}</td>
                        <td className="py-3 pr-4">{p.dueDate}</td>
                        <td className="py-3 pr-4 font-bold">₹{Number(p.totalDue).toLocaleString()}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              p.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'CONFIRMING'
                                ? 'bg-sky-100 text-sky-800'
                                : p.status === 'OVERDUE'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.status === 'CONFIRMING' && <Clock className="h-3 w-3" />}
                            {p.status === 'CONFIRMING' ? 'Payment Confirming' : p.status}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-xs text-ink-500">
                          {p.receiptRef || (p.utrRef ? `UTR: ${p.utrRef}` : '')}
                          {p.ownerPaymentNote && (
                            <p className="text-[11px] text-rose-700 mt-0.5">{p.ownerPaymentNote}</p>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {p.status === 'PAID' ? (
                            <span className="text-xs font-semibold text-emerald-700">Confirmed</span>
                          ) : p.status === 'CONFIRMING' ? (
                            <span className="text-xs font-semibold text-sky-700">Awaiting Owner</span>
                          ) : (
                            <button
                              onClick={() => {
                                setQrModalPayment(p);
                                setUtrRef(p.utrRef || '');
                              }}
                              className="btn-primary !py-1.5 !px-3 text-xs"
                            >
                              <QrCode className="h-3.5 w-3.5" /> Pay via QR
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* QR Code Scan Modal */}
          {qrModalPayment && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-neutral-200">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-ink-900">Scan QR to Pay Rent</h3>
                    <p className="text-xs text-ink-500">
                      Due {qrModalPayment.dueDate} · Amount:{' '}
                      <strong className="text-ink-900">₹{Number(qrModalPayment.totalDue).toLocaleString()}</strong>
                    </p>
                  </div>
                  <button
                    onClick={() => setQrModalPayment(null)}
                    className="rounded-lg p-1 text-ink-500 hover:bg-neutral-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 flex flex-col items-center rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                  <img
                    src={qrInfo?.qrImageUrl ? `${qrInfo.qrImageUrl}?t=${encodeURIComponent(qrInfo.updatedAt || '')}` : '/images/upi-qr-placeholder.svg'}
                    alt="Atulyam PG UPI QR Code"
                    className="h-56 w-56 rounded-xl bg-white object-contain border border-neutral-200 p-2"
                  />
                  <p className="mt-3 text-xs font-bold text-ink-900">{qrInfo?.payeeName || 'Atulyam PG'}</p>
                  <p className="text-xs font-mono text-ink-700">{qrInfo?.upiId || 'atulyampg@upi'}</p>
                  <p className="mt-2 text-center text-[11px] text-ink-500 leading-relaxed">
                    {qrInfo?.instructions || 'Scan with any UPI app, pay the exact amount, then click Scanned below.'}
                  </p>
                </div>

                <form onSubmit={handleMarkScanned} className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-ink-700">
                      UPI Reference / UTR Number (optional, helps owner verify faster)
                    </label>
                    <input
                      value={utrRef}
                      onChange={(e) => setUtrRef(e.target.value)}
                      className="input-field text-xs"
                      placeholder="e.g. 432198765432"
                    />
                  </div>
                  <button type="submit" disabled={markingScanned} className="btn-primary w-full">
                    <CheckCircle2 className="h-4 w-4" />
                    {markingScanned ? 'Submitting...' : 'I Have Scanned & Paid'}
                  </button>
                  <p className="text-center text-[11px] text-ink-500">
                    Clicking this sets status to <strong>Payment Confirming</strong> until the owner clicks <strong>Confirm</strong> in the Admin Portal.
                  </p>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* OWNER CHAT */}
      {tab === 'chat' && (
        <div className="mt-6">
          <ChatPanel
            currentUserId={user?.id}
            messages={messages}
            onNewMessage={handleNewChatMessage}
            onSendRest={(body) => apiFetch('/api/resident/chat/messages', { method: 'POST', body: { body } })}
            title="Chat with PG Owner"
          />
        </div>
      )}

      {/* COMPLAINTS */}
      {tab === 'complaints' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="card-surface p-6 lg:col-span-5">
            <h2 className="text-lg font-extrabold text-ink-900">Raise a Complaint</h2>
            <p className="mt-1 text-xs text-ink-500">
              Our AI classifier automatically tags category & urgency so urgent issues reach the owner faster.
            </p>
            <form onSubmit={handleComplaint} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">Issue Title</label>
                <input
                  required
                  value={complaintForm.title}
                  onChange={(e) => setComplaintForm({ ...complaintForm, title: e.target.value })}
                  className="input-field"
                  placeholder="e.g. Bathroom tap leaking"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-700">Description</label>
                <textarea
                  rows={4}
                  required
                  value={complaintForm.description}
                  onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
                  className="input-field"
                  placeholder="Describe the issue and your room number..."
                />
              </div>
              <button type="submit" className="btn-primary w-full">Submit Complaint</button>
            </form>
          </div>

          <div className="card-surface p-6 lg:col-span-7">
            <h3 className="text-lg font-extrabold text-ink-900">Your Complaints</h3>
            <div className="mt-4 space-y-3">
              {complaints.length === 0 ? (
                <p className="text-sm text-ink-500">No complaints submitted.</p>
              ) : (
                complaints.map((c) => (
                  <div key={c.id} className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-ink-900 text-sm">{c.title}</p>
                      <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[10px] font-bold text-ink-700">{c.category}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          c.urgency === 'CRITICAL'
                            ? 'bg-rose-600 text-white'
                            : c.urgency === 'HIGH'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {c.urgency}
                      </span>
                      <span className="ml-auto rounded-full bg-white border border-neutral-200 px-2.5 py-0.5 text-[10px] font-bold">
                        {c.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-ink-500">{c.description}</p>
                    {c.ownerResponse && (
                      <p className="mt-2 rounded-lg bg-white p-2 text-xs text-emerald-800 border border-emerald-200">
                        Owner response: {c.ownerResponse}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
