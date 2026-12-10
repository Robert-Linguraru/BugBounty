import React, { useEffect, useRef, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_COMMENT_LENGTH = 5000;

function getResponseError(status, payload, fallback) {
  if (payload?.error) {
    return payload.error;
  }
  if (status === 401) {
    return 'Your session has expired. Sign in again to continue.';
  }
  if (status === 403) {
    return 'You do not have permission to access this report.';
  }
  if (status === 404) {
    return 'This report could not be found.';
  }
  if (status === 413) {
    return 'The file exceeds the 5 MB upload limit.';
  }
  return fallback;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString();
}

function formatBounty(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `$${amount.toFixed(2)}` : 'Not set';
}

export default function ReportDetail({ reportId, onBack }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [commentContent, setCommentContent] = useState('');
  const [commentError, setCommentError] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchReport() {
      setLoading(true);
      setLoadError(null);
      try {
        const response = await fetch(
          `${API_URL}/api/reports/${encodeURIComponent(reportId)}`,
          {
            method: 'GET',
            credentials: 'include',
            signal: controller.signal
          }
        );
        const payload = await response.json().catch(() => null);

        if (!response.ok) {
          setLoadError({
            status: response.status,
            message: getResponseError(
              response.status,
              payload,
              'Unable to load this report.'
            )
          });
          return;
        }

        const loadedReport = payload?.data?.report;
        if (!loadedReport) {
          throw new Error('The server returned an invalid report response.');
        }
        setReport(loadedReport);
      } catch (error) {
        if (error.name !== 'AbortError') {
          setLoadError({
            status: null,
            message: error.message || 'Unable to connect to the server.'
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    if (reportId) {
      fetchReport();
    } else {
      setLoadError({ status: 404, message: 'No report was selected.' });
      setLoading(false);
    }

    return () => controller.abort();
  }, [reportId]);

  const selectFile = (file) => {
    setUploadError('');
    if (!file) {
      return;
    }

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.png') && !lowerName.endsWith('.pdf')) {
      setSelectedFile(null);
      setUploadError('Choose a .png or .pdf file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null);
      setUploadError('The selected file exceeds the 5 MB limit.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files.length !== 1) {
      setSelectedFile(null);
      setUploadError('Drop exactly one file at a time.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    selectFile(event.dataTransfer.files[0]);
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    if (!selectedFile || uploading) return;

    setUploading(true);
    setUploadError('');
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await fetch(
        `${API_URL}/api/reports/${encodeURIComponent(reportId)}/attachments`,
        {
          method: 'POST',
          credentials: 'include',
          body: formData
        }
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getResponseError(
            response.status,
            payload,
            'Unable to upload the attachment.'
          )
        );
      }

      const attachment = payload?.data?.attachment;
      if (!attachment) {
        throw new Error('The server returned an invalid attachment response.');
      }
      setReport((current) => ({
        ...current,
        attachments: [...(current.attachments || []), attachment]
      }));
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (error) {
      setUploadError(error.message || 'Unable to connect to the server.');
    } finally {
      setUploading(false);
    }
  };

  const handleCommentSubmit = async (event) => {
    event.preventDefault();
    if (!commentContent.trim() || submittingComment) return;

    setSubmittingComment(true);
    setCommentError('');
    try {
      const response = await fetch(
        `${API_URL}/api/reports/${encodeURIComponent(reportId)}/comments`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: commentContent })
        }
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getResponseError(response.status, payload, 'Unable to post the comment.')
        );
      }

      const comment = payload?.data?.comment;
      if (!comment) {
        throw new Error('The server returned an invalid comment response.');
      }
      setReport((current) => ({
        ...current,
        comments: [...(current.comments || []), comment]
      }));
      setCommentContent('');
    } catch (error) {
      setCommentError(error.message || 'Unable to connect to the server.');
    } finally {
      setSubmittingComment(false);
    }
  };

  if (loading) {
    return <p role="status">Loading report...</p>;
  }

  if (loadError) {
    const heading =
      loadError.status === 401
        ? 'Sign-in required'
        : loadError.status === 403
          ? 'Access denied'
          : loadError.status === 404
            ? 'Report not found'
            : 'Unable to load report';
    return (
      <section>
        <h2>{heading}</h2>
        <p role="alert">{loadError.message}</p>
        <button type="button" onClick={onBack}>
          Back to reports
        </button>
      </section>
    );
  }

  const attachments = report.attachments || [];
  const comments = report.comments || [];

  return (
    <main style={{ fontFamily: 'sans-serif' }}>
      <button type="button" onClick={onBack} style={{ marginBottom: '1rem' }}>
        &larr; Back to reports
      </button>

      <section
        aria-labelledby="report-title"
        style={{ border: '1px solid #d1d5db', borderRadius: '6px', padding: '1rem' }}
      >
        <h2 id="report-title" style={{ marginTop: 0 }}>{report.title}</h2>
        <dl
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '0.75rem',
            margin: 0
          }}
        >
          <div><dt>Target system</dt><dd><code>{report.targetSystem}</code></dd></div>
          <div><dt>Severity</dt><dd>{report.severity}</dd></div>
          <div><dt>Status</dt><dd>{report.status}</dd></div>
          <div><dt>Bounty</dt><dd>{formatBounty(report.bountyAmount)}</dd></div>
          <div><dt>Submitted</dt><dd>{formatDate(report.createdAt)}</dd></div>
        </dl>
        <h3>Details</h3>
        <p style={{ whiteSpace: 'pre-wrap' }}>{report.details}</p>
      </section>

      <section aria-labelledby="attachments-heading" style={{ marginTop: '1.5rem' }}>
        <h2 id="attachments-heading">Attachments</h2>
        {attachments.length === 0 ? (
          <p>No attachments yet.</p>
        ) : (
          <ul>
            {attachments.map((attachment) => (
              <li key={attachment.id}>
                {attachment.originalName} ({attachment.mimeType},{' '}
                {Number(attachment.sizeBytes).toLocaleString()} bytes)
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleUpload}>
          <label
            htmlFor="attachment-file"
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            style={{
              display: 'block',
              border: `2px dashed ${isDragging ? '#2563eb' : '#9ca3af'}`,
              borderRadius: '6px',
              padding: '1.25rem',
              textAlign: 'center',
              cursor: 'pointer',
              background: isDragging ? '#eff6ff' : 'transparent'
            }}
          >
            <input
              ref={fileInputRef}
              id="attachment-file"
              type="file"
              accept=".png,.pdf,image/png,application/pdf"
              onChange={(event) => selectFile(event.target.files?.[0])}
              style={{ display: 'block', margin: '0 auto 0.5rem' }}
            />
            Drop one PNG or PDF here, or choose a file (maximum 5 MB).
          </label>
          {selectedFile && <p>Selected: {selectedFile.name}</p>}
          {uploadError && <p role="alert" style={{ color: '#b91c1c' }}>{uploadError}</p>}
          <button type="submit" disabled={!selectedFile || uploading}>
            {uploading ? 'Uploading...' : 'Upload attachment'}
          </button>
        </form>
      </section>

      <section aria-labelledby="comments-heading" style={{ marginTop: '1.5rem' }}>
        <h2 id="comments-heading">Comments</h2>
        {comments.length === 0 ? (
          <p>No comments yet.</p>
        ) : (
          <ol style={{ paddingLeft: '1.25rem' }}>
            {comments.map((comment) => (
              <li key={comment.id} style={{ marginBottom: '1rem' }}>
                <div style={{ color: '#4b5563', fontSize: '0.9rem' }}>
                  {comment.user?.username || 'Unknown user'}
                  {comment.user?.role ? ` (${comment.user.role})` : ''} ·{' '}
                  {formatDate(comment.createdAt)}
                </div>
                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {comment.content}
                </p>
              </li>
            ))}
          </ol>
        )}

        <form onSubmit={handleCommentSubmit}>
          <label htmlFor="comment-content" style={{ display: 'block', marginBottom: '0.5rem' }}>
            Add a comment
          </label>
          <textarea
            id="comment-content"
            value={commentContent}
            onChange={(event) => setCommentContent(event.target.value)}
            maxLength={MAX_COMMENT_LENGTH}
            rows={4}
            required
            style={{ boxSizing: 'border-box', width: '100%', padding: '0.5rem' }}
          />
          <div style={{ fontSize: '0.85rem', color: '#4b5563', margin: '0.25rem 0 0.75rem' }}>
            {commentContent.length}/{MAX_COMMENT_LENGTH}
          </div>
          {commentError && <p role="alert" style={{ color: '#b91c1c' }}>{commentError}</p>}
          <button type="submit" disabled={!commentContent.trim() || submittingComment}>
            {submittingComment ? 'Posting...' : 'Post comment'}
          </button>
        </form>
      </section>
    </main>
  );
}
