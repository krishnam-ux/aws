'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  COLLABORATION_STATUSES,
  CONTRIBUTION_TYPES,
  PARTNER_VERIFICATION_STATUSES,
  PARTNERSHIP_CATEGORIES,
  CollaborationActivityLog,
  CollaborationRequest,
  PartnerVerificationStatus,
  SupportingPartner,
  TechnologyEcosystemEntry,
} from '@/types/collaboration';

interface AdminCollaborationsManagerProps {
  token: string | null;
  initialRef?: string | null;
  onStatsRefresh?: () => void;
}

interface SummaryCounts {
  total: number;
  new: number;
  underReview: number;
  contacted: number;
  inDiscussion: number;
  awaitingResponse: number;
  approved: number;
  rejected: number;
  completed: number;
  archived: number;
}

export default function AdminCollaborationsManager({
  token,
  initialRef,
  onStatsRefresh,
}: AdminCollaborationsManagerProps) {
  const [subTab, setSubTab] = useState<'requests' | 'partners' | 'ecosystem' | 'audit'>('requests');
  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [summary, setSummary] = useState<SummaryCounts>({
    total: 0,
    new: 0,
    underReview: 0,
    contacted: 0,
    inDiscussion: 0,
    awaitingResponse: 0,
    approved: 0,
    rejected: 0,
    completed: 0,
    archived: 0,
  });
  const [requests, setRequests] = useState<CollaborationRequest[]>([]);
  const [partners, setPartners] = useState<SupportingPartner[]>([]);
  const [ecosystem, setEcosystem] = useState<TechnologyEcosystemEntry[]>([]);
  const [activityLogs, setActivityLogs] = useState<CollaborationActivityLog[]>([]);

  // Request filtering & detail modal state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedReq, setSelectedReq] = useState<CollaborationRequest | null>(null);
  const [editStatus, setEditStatus] = useState('');
  const [editStatusNote, setEditStatusNote] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  // Contact organization modal state
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactTo, setContactTo] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactBody, setContactBody] = useState('');

  // Partner modal state
  const [partnerFormOpen, setPartnerFormOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<SupportingPartner>({
    id: '',
    organizationName: '',
    logoUrl: '',
    logoDocId: null,
    website: '',
    partnershipCategory: PARTNERSHIP_CATEGORIES[0],
    partnershipDescription: '',
    contributionTypes: [],
    confirmationStatus: 'Proposed',
    logoDisplayPermission: false,
    publicDisplayPermission: false,
    displayOrder: 1,
    linkedRequestId: null,
    updatedAt: '',
    updatedBy: '',
  });

  // Ecosystem local edits map
  const [ecoEdits, setEcoEdits] = useState<
    Record<
      string,
      { verificationStatus: PartnerVerificationStatus; logoDisplayPermission: boolean; auditNotes: string }
    >
  >({});

  const flash = (type: 'success' | 'error', text: string) => {
    setBannerMsg({ type, text });
    setTimeout(() => setBannerMsg(null), 4500);
  };

  const authHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }, [token]);

  const fetchAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/collaborations', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSummary(data.summary);
        setRequests(data.requests || []);
        setPartners(data.partners || []);
        setEcosystem(data.ecosystem || []);
        setActivityLogs(data.activityLogs || []);

        const initialEco: Record<string, any> = {};
        for (const e of data.ecosystem || []) {
          initialEco[e.id] = {
            verificationStatus: e.verificationStatus,
            logoDisplayPermission: !!e.logoDisplayPermission,
            auditNotes: e.auditNotes || '',
          };
        }
        setEcoEdits(initialEco);

        if (initialRef) {
          const matched = (data.requests || []).find(
            (r: CollaborationRequest) => r.referenceId === initialRef || r.id === initialRef
          );
          if (matched) {
            openDetails(matched);
          }
        }
      } else {
        flash('error', data?.error || 'Failed to load collaborations.');
      }
    } catch {
      flash('error', 'Network error while fetching collaborations.');
    } finally {
      setLoading(false);
    }
  }, [token, initialRef]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openDetails = (req: CollaborationRequest) => {
    setSelectedReq(req);
    setEditStatus(req.status);
    setEditStatusNote('');
    setEditNotes(req.internalNotes || '');
    setContactTo(req.contactEmail || req.officialEmail || '');
    setContactSubject(`Regarding Collaboration [${req.referenceId}] — AWS Student Community Day 2027`);
    setContactBody(
      `Dear ${req.contactName},\n\nThank you for your collaboration request (${req.referenceId}) on behalf of ${req.companyName} for AWS Student Community Day 2027.\n\nWe would love to schedule a brief call to discuss next steps.\n\nBest regards,\nAWS Student Builder Group — Chandigarh University, Uttar Pradesh`
    );
  };

  const runAdminPost = async (payload: Record<string, any>) => {
    const res = await fetch('/api/admin/collaborations', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data?.error || 'Operation failed.');
    }
    return data;
  };

  const handleUpdateStatus = async () => {
    if (!selectedReq) return;
    setSavingAction(true);
    try {
      const data = await runAdminPost({
        action: 'update-status',
        id: selectedReq.id,
        status: editStatus,
        note: editStatusNote,
      });
      setSelectedReq(data.request);
      setEditStatusNote('');
      await fetchAll();
      onStatsRefresh?.();
      flash('success', `Status updated to "${editStatus}".`);
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedReq) return;
    setSavingAction(true);
    try {
      const data = await runAdminPost({
        action: 'update-notes',
        id: selectedReq.id,
        internalNotes: editNotes,
      });
      setSelectedReq(data.request);
      await fetchAll();
      flash('success', 'Internal notes saved.');
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handleArchiveRequest = async (id: string) => {
    setSavingAction(true);
    try {
      const data = await runAdminPost({ action: 'archive-request', id });
      if (selectedReq?.id === id) setSelectedReq(data.request);
      await fetchAll();
      onStatsRefresh?.();
      flash('success', 'Collaboration request archived.');
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handleSendContactEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;
    setSavingAction(true);
    try {
      const data = await runAdminPost({
        action: 'contact-organization',
        id: selectedReq.id,
        to: contactTo,
        subject: contactSubject,
        messageBody: contactBody,
        updateStatusTo: selectedReq.status === 'New' ? 'Contacted' : selectedReq.status,
      });
      setSelectedReq(data.request);
      setContactModalOpen(false);
      await fetchAll();
      onStatsRefresh?.();
      flash('success', `Email sent to ${contactTo} and activity logged.`);
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handleRetryNotification = async (id: string) => {
    setSavingAction(true);
    try {
      const data = await runAdminPost({ action: 'retry-notification-email', id });
      if (selectedReq?.id === id) setSelectedReq(data.request);
      await fetchAll();
      flash('success', 'Notification emails re-dispatched.');
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handlePromoteToPartner = async (id: string) => {
    setSavingAction(true);
    try {
      const data = await runAdminPost({ action: 'promote-to-partner', id });
      await fetchAll();
      setSubTab('partners');
      setSelectedReq(null);
      flash(
        'success',
        data.alreadyExists
          ? 'Partner record already exists under Partner Management.'
          : 'Added to Partner Management as "Proposed" (private until confirmed).'
      );
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAction(true);
    try {
      await runAdminPost({ action: 'upsert-partner', partner: editingPartner });
      setPartnerFormOpen(false);
      await fetchAll();
      flash('success', `Saved partner "${editingPartner.organizationName}".`);
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handleDeletePartner = async (id: string) => {
    if (!window.confirm('Remove this supporting partner entry?')) return;
    setSavingAction(true);
    try {
      await runAdminPost({ action: 'delete-partner', id });
      await fetchAll();
      flash('success', 'Partner deleted.');
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveEcosystem = async (id: string) => {
    const edit = ecoEdits[id];
    if (!edit) return;
    setSavingAction(true);
    try {
      await runAdminPost({
        action: 'update-ecosystem',
        id,
        verificationStatus: edit.verificationStatus,
        logoDisplayPermission: edit.logoDisplayPermission,
        auditNotes: edit.auditNotes,
      });
      await fetchAll();
      flash('success', 'Ecosystem verification & logo display policy updated.');
    } catch (err: any) {
      flash('error', err.message);
    } finally {
      setSavingAction(false);
    }
  };

  const handleExportCsv = async () => {
    if (!token) return;
    try {
      const res = await fetch(
        `/api/admin/collaborations/export?status=${encodeURIComponent(statusFilter)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `scd2027-collaborations-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await fetchAll();
      flash('success', 'CSV exported securely.');
    } catch {
      flash('error', 'Failed to export records.');
    }
  };

  const filteredRequests = requests.filter((r) => {
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.referenceId.toLowerCase().includes(q) ||
      r.companyName.toLowerCase().includes(q) ||
      r.contactName.toLowerCase().includes(q) ||
      r.officialEmail.toLowerCase().includes(q) ||
      (r.contributionTypes || []).some((c) => c.toLowerCase().includes(q));
    return matchStatus && matchSearch;
  });

  const statusBadgeCls = (status: string) => {
    switch (status) {
      case 'New':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Under Review':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'Contacted':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'In Discussion':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Awaiting Response':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Approved':
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Rejected':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'Archived':
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const anyEcosystemConfirmed = ecosystem.some((e) => e.verificationStatus === 'Confirmed');

  return (
    <div className="space-y-6">
      {/* Header & Sub-navigation */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="font-display font-extrabold text-xl text-[#0B1B2B]">
              Sponsorship &amp; Collaboration — AWS Student Community Day 2027
            </h2>
            <p className="text-xs text-[#64748B] font-sans mt-0.5">
              Centralized management for sponsorship requests, partner verification, logo permissions, and technology ecosystem statuses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchAll}
              className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-1.5 text-xs font-bold rounded bg-[#0B1B2B] hover:bg-slate-800 text-white cursor-pointer"
            >
              Export Records (CSV)
            </button>
          </div>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'requests', label: `Collaboration Requests (${summary.total})` },
            { id: 'partners', label: `Partner Management (${partners.length})` },
            { id: 'ecosystem', label: `Technology Ecosystem (${ecosystem.length})` },
            { id: 'audit', label: `Audit & Activity Logs (${activityLogs.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as any)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#FF9900] text-[#0B1B2B] shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {bannerMsg && (
          <div
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold border ${
              bannerMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {bannerMsg.text}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* SUB-TAB 1: COLLABORATION REQUESTS                                   */}
      {/* =================================================================== */}
      {subTab === 'requests' && (
        <div className="space-y-6">
          {/* Summary Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: 'Total Requests', val: summary.total, filter: 'ALL', cls: 'border-slate-300' },
              { label: 'New', val: summary.new, filter: 'New', cls: 'border-blue-300' },
              { label: 'Under Review', val: summary.underReview, filter: 'Under Review', cls: 'border-indigo-300' },
              { label: 'Contacted', val: summary.contacted, filter: 'Contacted', cls: 'border-sky-300' },
              { label: 'In Discussion', val: summary.inDiscussion, filter: 'In Discussion', cls: 'border-purple-300' },
              { label: 'Approved', val: summary.approved, filter: 'Approved', cls: 'border-emerald-300' },
              { label: 'Rejected', val: summary.rejected, filter: 'Rejected', cls: 'border-red-300' },
            ].map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => setStatusFilter(card.filter)}
                className={`text-left bg-white border rounded-lg p-3.5 shadow-xs hover:shadow-sm transition-all cursor-pointer ${
                  statusFilter === card.filter ? 'ring-2 ring-[#FF9900]' : ''
                } ${card.cls}`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  {card.label}
                </span>
                <span className="font-display font-extrabold text-2xl text-[#0B1B2B] mt-1 block">
                  {card.val}
                </span>
              </button>
            ))}
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Reference ID, Organization, Contact Name, Email, or Contribution Type..."
                className="flex-1 px-3.5 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#FF9900]"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3.5 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                {COLLABORATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Records Table */}
            <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
              <table className="min-w-full divide-y divide-[#E2E8F0] text-xs font-sans">
                <thead className="bg-[#F6F8FA] font-display font-bold text-[#475569]">
                  <tr>
                    <th className="px-3.5 py-3 text-left">Reference ID</th>
                    <th className="px-3.5 py-3 text-left">Organization</th>
                    <th className="px-3.5 py-3 text-left">Contact Person</th>
                    <th className="px-3.5 py-3 text-left">Email</th>
                    <th className="px-3.5 py-3 text-left">Phone</th>
                    <th className="px-3.5 py-3 text-left">Contribution Type</th>
                    <th className="px-3.5 py-3 text-left">Estimated Value</th>
                    <th className="px-3.5 py-3 text-left">Submission Date</th>
                    <th className="px-3.5 py-3 text-left">Status</th>
                    <th className="px-3.5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {loading ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                        Loading collaboration requests...
                      </td>
                    </tr>
                  ) : filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                        No collaboration requests match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((req) => (
                      <tr key={req.id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-3 font-mono font-bold text-[#0B1B2B] whitespace-nowrap">
                          {req.referenceId}
                        </td>
                        <td className="px-3.5 py-3 font-semibold text-[#111827]">
                          {req.companyName}
                        </td>
                        <td className="px-3.5 py-3 text-slate-700">{req.contactName}</td>
                        <td className="px-3.5 py-3 font-mono text-[11px] select-all">
                          {req.officialEmail}
                        </td>
                        <td className="px-3.5 py-3 font-mono text-[11px] whitespace-nowrap">
                          {req.contactMobile || req.contactNumber || '—'}
                        </td>
                        <td className="px-3.5 py-3 max-w-[200px]">
                          <div className="flex flex-wrap gap-1">
                            {(req.contributionTypes || []).map((c) => (
                              <span
                                key={c}
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-slate-600">
                          {req.estimatedValue || 'Flexible / N/A'}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap text-slate-500">
                          {new Date(req.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${statusBadgeCls(
                              req.status
                            )}`}
                          >
                            {req.status}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openDetails(req)}
                            className="text-[#0B1B2B] hover:text-[#FF9900] font-bold underline cursor-pointer"
                          >
                            View Full Details
                          </button>
                          {req.status !== 'Archived' && (
                            <button
                              type="button"
                              onClick={() => handleArchiveRequest(req.id)}
                              className="text-slate-500 hover:text-red-600 font-semibold cursor-pointer"
                            >
                              Archive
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
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 2: PARTNER MANAGEMENT                                       */}
      {/* =================================================================== */}
      {subTab === 'partners' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="font-display font-bold text-base text-[#0B1B2B]">
                Supporting Partners Management
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Only partners marked <strong>Confirmed</strong> with <strong>Public Display Permission = Enabled</strong> appear publicly on the SCD 2027 page.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingPartner({
                  id: '',
                  organizationName: '',
                  logoUrl: '',
                  logoDocId: null,
                  website: '',
                  partnershipCategory: PARTNERSHIP_CATEGORIES[0],
                  partnershipDescription: '',
                  contributionTypes: [],
                  confirmationStatus: 'Proposed',
                  logoDisplayPermission: false,
                  publicDisplayPermission: false,
                  displayOrder: partners.length + 1,
                  linkedRequestId: null,
                  updatedAt: '',
                  updatedBy: '',
                });
                setPartnerFormOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#FF9900] hover:bg-[#E08800] text-[#0B1B2B] font-bold text-xs cursor-pointer"
            >
              + Add Supporting Partner
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-[#F6F8FA] text-slate-600 font-bold">
                <tr>
                  <th className="px-3.5 py-3 text-left">Order</th>
                  <th className="px-3.5 py-3 text-left">Organization</th>
                  <th className="px-3.5 py-3 text-left">Category</th>
                  <th className="px-3.5 py-3 text-left">Contributions</th>
                  <th className="px-3.5 py-3 text-left">Confirmation</th>
                  <th className="px-3.5 py-3 text-left">Logo Permission</th>
                  <th className="px-3.5 py-3 text-left">Public Visibility</th>
                  <th className="px-3.5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {partners.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No partners configured yet. Promote an approved Collaboration Request or click &ldquo;+ Add Supporting Partner&rdquo;.
                    </td>
                  </tr>
                ) : (
                  partners.map((p) => {
                    const isLivePublic =
                      p.confirmationStatus === 'Confirmed' && p.publicDisplayPermission;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-3 font-mono font-bold">{p.displayOrder}</td>
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-slate-900">{p.organizationName}</div>
                          {p.website && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                              {p.website}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-3">{p.partnershipCategory}</td>
                        <td className="px-3.5 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[180px]">
                            {(p.contributionTypes || []).map((c) => (
                              <span
                                key={c}
                                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px]"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 font-semibold">{p.confirmationStatus}</td>
                        <td className="px-3.5 py-3">
                          {p.logoDisplayPermission ? (
                            <span className="text-emerald-700 font-bold">Allowed</span>
                          ) : (
                            <span className="text-slate-500">Restricted</span>
                          )}
                        </td>
                        <td className="px-3.5 py-3">
                          {isLivePublic ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                              PUBLICLY VISIBLE
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-semibold">
                              PRIVATE
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPartner(p);
                              setPartnerFormOpen(true);
                            }}
                            className="font-bold text-[#0B1B2B] hover:text-[#FF9900] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePartner(p.id)}
                            className="font-semibold text-red-600 hover:underline cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 3: TECHNOLOGY ECOSYSTEM VERIFICATION                        */}
      {/* =================================================================== */}
      {subTab === 'ecosystem' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-6 space-y-5">
          <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-[#0B1B2B]">
                Technology Ecosystem Verification &amp; Logo Controls
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Only authorized admins may mark AWS, DataCamp, or Scrimba as <strong>Confirmed</strong> or grant <strong>Logo Display Permission</strong>.
              </p>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
              Public Heading Currently Shown:{' '}
              <strong className="text-[#0B1B2B]">
                {anyEcosystemConfirmed
                  ? 'Technology Ecosystem & Learning Platforms'
                  : 'Technology Platforms & Learning Ecosystem (Neutral)'}
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {ecosystem.map((entry) => {
              const edit = ecoEdits[entry.id] || {
                verificationStatus: entry.verificationStatus,
                logoDisplayPermission: entry.logoDisplayPermission,
                auditNotes: entry.auditNotes || '',
              };
              return (
                <div
                  key={entry.id}
                  className="border border-slate-200 rounded-xl p-5 space-y-4 bg-slate-50/70"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-display font-bold text-sm text-[#0B1B2B]">
                      {entry.name}
                    </h4>
                    <span className="text-[10px] font-mono text-slate-500">{entry.slug}</span>
                  </div>

                  <div className="h-14 rounded-lg bg-white border border-slate-200 flex items-center justify-center p-2">
                    <img
                      src={entry.logoPath}
                      alt={entry.name}
                      className="max-h-9 object-contain"
                    />
                  </div>

                  <div className="space-y-2 text-xs">
                    <label className="block font-bold text-slate-700">Verification Status</label>
                    <select
                      value={edit.verificationStatus}
                      onChange={(e) =>
                        setEcoEdits((prev) => ({
                          ...prev,
                          [entry.id]: {
                            ...edit,
                            verificationStatus: e.target.value as PartnerVerificationStatus,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs font-semibold"
                    >
                      {PARTNER_VERIFICATION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={edit.logoDisplayPermission}
                      onChange={(e) =>
                        setEcoEdits((prev) => ({
                          ...prev,
                          [entry.id]: { ...edit, logoDisplayPermission: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#FF9900]"
                    />
                    <span>Grant Public Logo Display Permission</span>
                  </label>

                  <div className="space-y-1 text-xs">
                    <label className="block font-bold text-slate-700">Verification Notes</label>
                    <textarea
                      rows={2}
                      value={edit.auditNotes}
                      onChange={(e) =>
                        setEcoEdits((prev) => ({
                          ...prev,
                          [entry.id]: { ...edit, auditNotes: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={() => handleSaveEcosystem(entry.id)}
                    className="w-full py-2 rounded-lg bg-[#0B1B2B] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Save Verification Status
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 4: AUDIT & ACTIVITY LOGS                                    */}
      {/* =================================================================== */}
      {subTab === 'audit' && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-sm p-6 space-y-4">
          <div>
            <h3 className="font-display font-bold text-base text-[#0B1B2B]">
              Collaboration Audit &amp; Activity Logs
            </h3>
            <p className="text-xs text-slate-500">
              Immutable timestamped record of submissions, status transitions, document downloads, exports, and permission changes.
            </p>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-[#F6F8FA] text-slate-600 font-bold">
                <tr>
                  <th className="px-3.5 py-2.5 text-left">Timestamp</th>
                  <th className="px-3.5 py-2.5 text-left">Action</th>
                  <th className="px-3.5 py-2.5 text-left">Actor</th>
                  <th className="px-3.5 py-2.5 text-left">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {activityLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                      No activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  activityLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-500">
                        {new Date(log.timestamp).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-bold text-[#0B1B2B]">
                        {log.action}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700">{log.actor}</td>
                      <td className="px-3.5 py-2.5 text-slate-600">{log.details}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* FULL REQUEST DETAIL MODAL                                           */}
      {/* =================================================================== */}
      {selectedReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#FF9900] bg-[#0B1B2B] px-2.5 py-1 rounded">
                  {selectedReq.referenceId}
                </span>
                <h3 className="font-display font-extrabold text-xl text-[#0B1B2B] mt-2">
                  {selectedReq.companyName}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedReq.organizationType} • {selectedReq.industry || 'Industry N/A'} • Submitted{' '}
                  {new Date(selectedReq.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReq(null)}
                className="self-start px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close ✕
              </button>
            </div>

            {/* Quick Admin Actions Bar */}
            <div className="flex flex-wrap gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <button
                type="button"
                onClick={() => setContactModalOpen(true)}
                className="px-3.5 py-2 rounded-lg bg-[#0B1B2B] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Contact Organization (Email)
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={() => handlePromoteToPartner(selectedReq.id)}
                className="px-3.5 py-2 rounded-lg bg-[#FF9900] hover:bg-[#E08800] text-[#0B1B2B] text-xs font-bold cursor-pointer"
              >
                Add to Partner Management (Proposed)
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={() => handleRetryNotification(selectedReq.id)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Retry Email Notification
              </button>
              {selectedReq.status !== 'Archived' && (
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={() => handleArchiveRequest(selectedReq.id)}
                  className="px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                >
                  Archive Request
                </button>
              )}
            </div>

            {/* 2-Column Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <h4 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                  Organization Information
                </h4>
                <p><strong>Company:</strong> {selectedReq.companyName}</p>
                <p><strong>Type:</strong> {selectedReq.organizationType || '—'}</p>
                <p><strong>Industry:</strong> {selectedReq.industry || '—'}</p>
                <p><strong>Official Email:</strong> {selectedReq.officialEmail}</p>
                <p><strong>Phone:</strong> {selectedReq.contactNumber || '—'}</p>
                <p><strong>Website:</strong> {selectedReq.website || '—'}</p>
                <p><strong>LinkedIn:</strong> {selectedReq.companyLinkedin || '—'}</p>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <h4 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                  Authorized Contact
                </h4>
                <p><strong>Full Name:</strong> {selectedReq.contactName}</p>
                <p><strong>Designation:</strong> {selectedReq.contactDesignation || '—'}</p>
                <p><strong>Email:</strong> {selectedReq.contactEmail}</p>
                <p><strong>Mobile:</strong> {selectedReq.contactMobile || '—'}</p>
                <p><strong>LinkedIn:</strong> {selectedReq.contactLinkedin || '—'}</p>
                <p>
                  <strong>Email Delivery Status:</strong>{' '}
                  Ack: {selectedReq.emailNotificationStatus?.acknowledgmentSent ? 'Sent' : 'Pending/Failed'} •
                  Admin Alert: {selectedReq.emailNotificationStatus?.adminAlertSent ? 'Sent' : 'Pending/Failed'}
                </p>
              </div>
            </div>

            {/* Contribution & Preferences */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <h4 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                Contribution Details &amp; Partnership Preferences
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {(selectedReq.contributionTypes || []).map((c) => (
                  <span
                    key={c}
                    className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold text-[11px]"
                  >
                    {c}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <p><strong>Estimated Value:</strong> {selectedReq.estimatedValue || 'Not specified'}</p>
                <p><strong>Quantity:</strong> {selectedReq.quantity || '—'}</p>
                <p><strong>Preferred Delivery:</strong> {selectedReq.preferredDeliveryDate || '—'}</p>
              </div>
              <p><strong>Proposed Contribution Details:</strong> {selectedReq.proposedContributionDetails || '—'}</p>
              <p><strong>Product/Service Description:</strong> {selectedReq.productServiceDescription || '—'}</p>
              <p><strong>Additional Requirements:</strong> {selectedReq.additionalRequirements || '—'}</p>
              <p>
                <strong>Partnership Category:</strong> {selectedReq.interestedCategory} |{' '}
                <strong>Requested Engagement:</strong>{' '}
                {[
                  selectedReq.brandingOpportunities && 'Branding',
                  selectedReq.productDemonstration && 'Product Demo',
                  selectedReq.exhibitionBooth && 'Exhibition Booth',
                  selectedReq.speakingMentorship && 'Speaking/Mentorship',
                  selectedReq.recruitmentInteraction && 'Recruitment/Internships',
                ]
                  .filter(Boolean)
                  .join(', ') || 'None specified'}
              </p>
              <p><strong>Additional Expectations:</strong> {selectedReq.additionalExpectations || '—'}</p>
              <p><strong>Message:</strong> {selectedReq.additionalMessage || '—'}</p>
            </div>

            {/* Uploaded Private Documents */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <h4 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                Uploaded Documents &amp; Company Logo ({(selectedReq.documents || []).length})
              </h4>
              {(selectedReq.documents || []).length === 0 ? (
                <p className="text-slate-500">No files were uploaded with this request.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selectedReq.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
                    >
                      <div className="truncate pr-2">
                        <span className="font-bold text-slate-800 block truncate">
                          {doc.fileName}
                        </span>
                        <span className="text-[10px] text-slate-500 uppercase">
                          {doc.category.replace('_', ' ')} • {(doc.size / 1024).toFixed(1)} KB
                        </span>
                      </div>
                      <a
                        href={`/api/admin/collaborations/documents/${doc.id}?token=${encodeURIComponent(
                          token || ''
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded bg-[#0B1B2B] text-white font-bold text-[11px] flex-shrink-0"
                      >
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Status Update & Internal Notes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <h4 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                  Update Request Status
                </h4>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
                >
                  {COLLABORATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editStatusNote}
                  onChange={(e) => setEditStatusNote(e.target.value)}
                  placeholder="Optional reason / audit note for status history..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={handleUpdateStatus}
                  className="px-4 py-2 rounded-lg bg-[#0B1B2B] text-white font-bold cursor-pointer"
                >
                  Update Status
                </button>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <h4 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                  Edit Internal Notes
                </h4>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Internal review comments (never shown publicly)..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={handleSaveNotes}
                  className="px-4 py-2 rounded-lg bg-[#FF9900] text-[#0B1B2B] font-bold cursor-pointer"
                >
                  Save Internal Notes
                </button>
              </div>
            </div>

            {/* Status History Timeline */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
              <h4 className="font-bold uppercase tracking-wider text-slate-500 text-[10px]">
                Timestamped Status History
              </h4>
              <div className="space-y-2">
                {(selectedReq.statusHistory || []).map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-1.5"
                  >
                    <div>
                      <span className="font-bold text-[#0B1B2B]">{h.status}</span>
                      {h.note && <span className="text-slate-600 ml-2">— {h.note}</span>}
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      {h.changedBy} • {new Date(h.timestamp).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* CONTACT ORGANIZATION MODAL                                          */}
      {/* =================================================================== */}
      {contactModalOpen && selectedReq && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 p-4">
          <form
            onSubmit={handleSendContactEmail}
            className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 text-xs"
          >
            <h3 className="font-display font-bold text-base text-[#0B1B2B]">
              Contact {selectedReq.companyName}
            </h3>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Recipient Email</label>
              <input
                type="email"
                required
                value={contactTo}
                onChange={(e) => setContactTo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Subject</label>
              <input
                type="text"
                required
                value={contactSubject}
                onChange={(e) => setContactSubject(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Message</label>
              <textarea
                rows={5}
                required
                value={contactBody}
                onChange={(e) => setContactBody(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setContactModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAction}
                className="px-4 py-2 rounded-lg bg-[#FF9900] text-[#0B1B2B] font-bold cursor-pointer"
              >
                {savingAction ? 'Sending...' : 'Send Email'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* PARTNER CREATE / EDIT MODAL                                         */}
      {/* =================================================================== */}
      {partnerFormOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 p-4 overflow-y-auto">
          <form
            onSubmit={handleSavePartner}
            className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display font-bold text-base text-[#0B1B2B]">
                {editingPartner.id ? 'Edit Supporting Partner' : 'Add Supporting Partner'}
              </h3>
              <button
                type="button"
                onClick={() => setPartnerFormOpen(false)}
                className="text-slate-500 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Organization Name *</label>
                <input
                  type="text"
                  required
                  value={editingPartner.organizationName}
                  onChange={(e) =>
                    setEditingPartner({ ...editingPartner, organizationName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Website</label>
                <input
                  type="url"
                  value={editingPartner.website}
                  onChange={(e) =>
                    setEditingPartner({ ...editingPartner, website: e.target.value })
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Logo URL (optional)</label>
                <input
                  type="text"
                  value={editingPartner.logoUrl}
                  onChange={(e) =>
                    setEditingPartner({ ...editingPartner, logoUrl: e.target.value })
                  }
                  placeholder="/logos/... or https://..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Partnership Category</label>
                <select
                  value={editingPartner.partnershipCategory}
                  onChange={(e) =>
                    setEditingPartner({ ...editingPartner, partnershipCategory: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  {PARTNERSHIP_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Confirmation Status</label>
                <select
                  value={editingPartner.confirmationStatus}
                  onChange={(e) =>
                    setEditingPartner({
                      ...editingPartner,
                      confirmationStatus: e.target.value as PartnerVerificationStatus,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
                >
                  {PARTNER_VERIFICATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Display Order</label>
                <input
                  type="number"
                  value={editingPartner.displayOrder}
                  onChange={(e) =>
                    setEditingPartner({
                      ...editingPartner,
                      displayOrder: Number(e.target.value || 0),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Partnership Description</label>
              <textarea
                rows={2}
                value={editingPartner.partnershipDescription}
                onChange={(e) =>
                  setEditingPartner({ ...editingPartner, partnershipDescription: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Contribution Types</label>
              <div className="flex flex-wrap gap-1.5">
                {CONTRIBUTION_TYPES.map((ct) => {
                  const selected = (editingPartner.contributionTypes || []).includes(ct);
                  return (
                    <button
                      key={ct}
                      type="button"
                      onClick={() => {
                        const cur = editingPartner.contributionTypes || [];
                        setEditingPartner({
                          ...editingPartner,
                          contributionTypes: selected
                            ? cur.filter((item) => item !== ct)
                            : [...cur, ct],
                        });
                      }}
                      className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                        selected
                          ? 'bg-[#0B1B2B] text-white border-[#0B1B2B]'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {ct}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <label className="flex items-center space-x-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPartner.logoDisplayPermission}
                  onChange={(e) =>
                    setEditingPartner({
                      ...editingPartner,
                      logoDisplayPermission: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[#FF9900]"
                />
                <span>Logo Display Permission Granted</span>
              </label>
              <label className="flex items-center space-x-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPartner.publicDisplayPermission}
                  onChange={(e) =>
                    setEditingPartner({
                      ...editingPartner,
                      publicDisplayPermission: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[#FF9900]"
                />
                <span>Public Display Permission Enabled</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPartnerFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAction}
                className="px-4 py-2 rounded-lg bg-[#FF9900] text-[#0B1B2B] font-bold cursor-pointer"
              >
                {savingAction ? 'Saving...' : 'Save Partner'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
