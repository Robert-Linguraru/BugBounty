import React, { useState, useEffect, useCallback } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const STATUSES = ['PENDING', 'TRIAGED', 'RESOLVED', 'REJECTED'];
const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export default function AdminPanel() {
  const [reports, setReports] = useState([]);
  const [edits, setEdits] = useState({});
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const initializeEdits = (reportList) => {
    const nextEdits = {};
    for (const r of reportList) {
      nextEdits[r.id] = {
        status: r.status,
        severity: r.severity,
        bountyAmount: String(parseFloat(r.bountyAmount) || 0),
        isDisclosed: Boolean(r.isDisclosed),
      };
    }
    setEdits(nextEdits);
  };

  const fetchAllReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/admin/reports`, {
        method: 'GET',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to load system reports');
      }
      const list = json.data?.reports || [];
      setReports(list);
      initializeEdits(list);
    } catch (err) {
      setError(err.message || 'Unable to fetch reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllReports();
  }, [fetchAllReports]);

  const handleFieldChange = (id, field, value) => {
    setFeedback('');
    setEdits((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      },
    }));
  };

  const hasChanges = (report) => {
    const draft = edits[report.id];
    if (!draft) return false;
    const origBounty = parseFloat(report.bountyAmount) || 0;
    const draftBounty = parseFloat(draft.bountyAmount) || 0;
    return (
      draft.status !== report.status ||
      draft.severity !== report.severity ||
      draftBounty !== origBounty ||
      draft.isDisclosed !== Boolean(report.isDisclosed)
    );
  };

  const handleSaveTriage = async (reportId) => {
    const draft = edits[reportId];
    if (!draft) return;

    const numericBounty = Number(draft.bountyAmount);
    if (Number.isNaN(numericBounty) || numericBounty < 0) {
      setError('Bounty amount must be a valid non-negative number.');
      return;
    }

    setSavingId(reportId);
    setError('');
    setFeedback('');

    try {
      const res = await fetch(`${API_URL}/api/admin/reports/${reportId}/triage`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          status: draft.status,
          severity: draft.severity,
          bountyAmount: numericBounty,
          isDisclosed: draft.isDisclosed,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to update report triage');
      }

      const updated = json.data.report;
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? updated : r))
      );
      setEdits((prev) => ({
        ...prev,
        [reportId]: {
          status: updated.status,
          severity: updated.severity,
          bountyAmount: String(parseFloat(updated.bountyAmount) || 0),
          isDisclosed: Boolean(updated.isDisclosed),
        },
      }));
      setFeedback(`Saved triage updates for "${updated.title}".`);
    } catch (err) {
      setError(err.message || 'Error saving triage update');
    } finally {
      setSavingId(null);
    }
  };

  const filteredReports =
    statusFilter === 'ALL'
      ? reports
      : reports.filter((r) => r.status === statusFilter);

  const pendingCount = reports.filter((r) => r.status === 'PENDING').length;
  const resolvedCount = reports.filter((r) => r.status === 'RESOLVED').length;
  const totalBounties = reports.reduce(
    (sum, r) => sum + (parseFloat(r.bountyAmount) || 0),
    0
  );

  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
        }}
      >
        <h2 style={{ margin: 0 }}>Admin Triage &amp; Moderation</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="admin-status-filter" style={{ fontSize: '0.9rem' }}>
            Filter Status:
          </label>
          <select
            id="admin-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '0.4rem' }}
          >
            <option value="ALL">ALL ({reports.length})</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '0.75rem',
            marginBottom: '1rem',
            backgroundColor: '#fee2e2',
            border: '1px solid #ef4444',
            color: '#991b1b',
            borderRadius: '4px',
          }}
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          style={{
            padding: '0.75rem',
            marginBottom: '1rem',
            backgroundColor: '#dcfce7',
            border: '1px solid #22c55e',
            color: '#166534',
            borderRadius: '4px',
          }}
        >
          {feedback}
        </div>
      )}

      {/* Summary Metrics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div style={{ border: '1px solid #d1d5db', padding: '1rem', borderRadius: '4px' }}>
          <div style={{ fontSize: '0.85rem', color: '#4b5563' }}>Total Reports</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{reports.length}</div>
        </div>
        <div style={{ border: '1px solid #d1d5db', padding: '1rem', borderRadius: '4px' }}>
          <div style={{ fontSize: '0.85rem', color: '#4b5563' }}>Pending Triage</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{pendingCount}</div>
        </div>
        <div style={{ border: '1px solid #d1d5db', padding: '1rem', borderRadius: '4px' }}>
          <div style={{ fontSize: '0.85rem', color: '#4b5563' }}>Resolved</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{resolvedCount}</div>
        </div>
        <div style={{ border: '1px solid #d1d5db', padding: '1rem', borderRadius: '4px' }}>
          <div style={{ fontSize: '0.85rem', color: '#4b5563' }}>Total Bounties</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>
            ${totalBounties.toFixed(2)}
          </div>
        </div>
      </div>

      {/* System Reports Table */}
      {loading ? (
        <p>Loading all system reports...</p>
      ) : filteredReports.length === 0 ? (
        <p>No reports match the selected filter.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #d1d5db' }}>
                <th style={{ padding: '0.5rem' }}>Report &amp; Target</th>
                <th style={{ padding: '0.5rem' }}>Researcher</th>
                <th style={{ padding: '0.5rem' }}>Severity</th>
                <th style={{ padding: '0.5rem' }}>Status</th>
                <th style={{ padding: '0.5rem' }}>Bounty ($)</th>
                <th style={{ padding: '0.5rem' }}>Disclosed</th>
                <th style={{ padding: '0.5rem' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredReports.map((report) => {
                const draft = edits[report.id] || {
                  status: report.status,
                  severity: report.severity,
                  bountyAmount: String(parseFloat(report.bountyAmount) || 0),
                  isDisclosed: Boolean(report.isDisclosed),
                };
                const dirty = hasChanges(report);
                const isExpanded = expandedId === report.id;

                return (
                  <React.Fragment key={report.id}>
                    <tr
                      style={{
                        borderBottom: isExpanded ? 'none' : '1px solid #e5e7eb',
                        backgroundColor: dirty ? '#fffbeb' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '0.5rem' }}>
                        <div style={{ fontWeight: '600' }}>{report.title}</div>
                        <div style={{ fontSize: '0.8rem', color: '#4b5563' }}>
                          <code>{report.targetSystem}</code> ·{' '}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : report.id)
                            }
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 0,
                              color: '#2563eb',
                              textDecoration: 'underline',
                              cursor: 'pointer',
                              fontSize: '0.8rem',
                            }}
                          >
                            {isExpanded ? 'Hide PoC' : 'View PoC'}
                          </button>
                        </div>
                      </td>

                      <td style={{ padding: '0.5rem', fontSize: '0.9rem' }}>
                        {report.user?.username || 'Unknown'}
                      </td>

                      <td style={{ padding: '0.5rem' }}>
                        <select
                          aria-label={`Severity for ${report.title}`}
                          value={draft.severity}
                          onChange={(e) =>
                            handleFieldChange(report.id, 'severity', e.target.value)
                          }
                          style={{ padding: '0.35rem' }}
                        >
                          {SEVERITIES.map((sev) => (
                            <option key={sev} value={sev}>
                              {sev}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td style={{ padding: '0.5rem' }}>
                        <select
                          aria-label={`Status for ${report.title}`}
                          value={draft.status}
                          onChange={(e) =>
                            handleFieldChange(report.id, 'status', e.target.value)
                          }
                          style={{ padding: '0.35rem' }}
                        >
                          {STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td style={{ padding: '0.5rem' }}>
                        <input
                          type="number"
                          aria-label={`Bounty for ${report.title}`}
                          min="0"
                          step="0.01"
                          value={draft.bountyAmount}
                          onChange={(e) =>
                            handleFieldChange(report.id, 'bountyAmount', e.target.value)
                          }
                          style={{ width: '90px', padding: '0.35rem' }}
                        />
                      </td>

                      <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={`Disclosed for ${report.title}`}
                          checked={draft.isDisclosed}
                          onChange={(e) =>
                            handleFieldChange(report.id, 'isDisclosed', e.target.checked)
                          }
                        />
                      </td>

                      <td style={{ padding: '0.5rem' }}>
                        <button
                          type="button"
                          disabled={!dirty || savingId === report.id}
                          onClick={() => handleSaveTriage(report.id)}
                          style={{
                            padding: '0.35rem 0.75rem',
                            cursor: dirty ? 'pointer' : 'not-allowed',
                            fontWeight: dirty ? '600' : 'normal',
                          }}
                        >
                          {savingId === report.id ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr style={{ borderBottom: '1px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
                        <td colSpan={7} style={{ padding: '0.75rem 1rem', fontSize: '0.9rem' }}>
                          <strong>Proof of Concept &amp; Details:</strong>
                          <pre
                            style={{
                              margin: '0.5rem 0 0 0',
                              whiteSpace: 'pre-wrap',
                              fontFamily: 'inherit',
                              color: '#1f2937',
                            }}
                          >
                            {report.details}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}