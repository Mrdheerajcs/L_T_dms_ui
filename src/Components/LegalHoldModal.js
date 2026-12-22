// src/components/LegalHoldModal.jsx
import React, { useState } from 'react';
import { placeLegalHold } from '../API/legalHoldApi';

const LegalHoldModal = ({ isOpen, onClose, headerId, onSuccess }) => {
  const [caseReference, setCaseReference] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

try {
  await placeLegalHold(headerId, caseReference, reason);
  setCaseReference('');
  setReason('');
  setError(null);
  onSuccess();
  onClose();
} catch (err) {
  const message =
    err.response?.data?.message ||
    err.response?.data?.error ||
    'Failed to place legal hold.';
  setError(message);
} finally {
  setLoading(false);
}
  };


  const handleClose = () => {
  setCaseReference('');
  setReason('');
  setError(null);
  onClose();
};

  return (
    <div className="modal-overlay" style={styles.overlay}>
      <div className="modal-content" style={styles.modal}>
        <h3>Place Legal Hold</h3>
        <p style={{ fontSize: '13px', color: '#666' }}>
          This will prevent archiving until the hold is released.
        </p>

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={styles.field}>
            <label>Case Reference <span style={{color:'red'}}>*</span></label>
            <input
              type="text"
              value={caseReference}
              onChange={(e) => setCaseReference(e.target.value)}
              required
              placeholder="e.g. CASE-2026-001"
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label>Reason <span style={{color:'red'}}>*</span></label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              rows={3}
              placeholder="Why is this document on hold?"
              style={styles.input}
            />
          </div>

          <div style={styles.actions}>
            <button
  type="button"
  onClick={handleClose}
  style={styles.cancelBtn}
  disabled={loading}
>
  Cancel
</button>
            <button type="submit" disabled={loading} style={styles.submitBtn}>
              {loading ? 'Placing...' : 'Place Hold'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const styles = {
  overlay: { position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 },
  modal: { background: '#fff', padding: '24px', borderRadius: '8px', width: '400px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)' },
  field: { marginBottom: '16px', display: 'flex', flexDirection: 'column', fontSize: '14px' },
  input: { padding: '8px 12px', border: '1px solid #ccc', borderRadius: '4px', marginTop: '6px', fontSize: '14px' },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' },
  submitBtn: { background: '#17426f', color: '#fff', padding: '8px 16px', borderRadius: '4px', border: 'none', cursor: 'pointer' },
  cancelBtn: { background: '#eee', padding: '8px 16px', borderRadius: '4px', border: '1px solid #ccc', cursor: 'pointer' },
  error: { background: '#ffe6e6', color: '#b00020', padding: '10px', borderRadius: '4px', marginBottom: '15px', fontSize: '13px' },
};

export default LegalHoldModal;