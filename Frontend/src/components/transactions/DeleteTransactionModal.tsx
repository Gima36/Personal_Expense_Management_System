import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import Modal from '../Modal';
import Alert from '../Alert';
import { deleteTransaction, type Transaction } from '../../api/transactions';
import { errorMessage } from '../../api/client';
import { formatDate, useMoney } from '../../utils/format';

interface Props {
  tx: Transaction | null;
  onClose: () => void;
  onDeleted: (message: string) => void;
}

export default function DeleteTransactionModal({ tx, onClose, onDeleted }: Props) {
  const money = useMoney();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    setError('');
    onClose();
  };

  async function confirm() {
    if (!tx) return;
    setBusy(true);
    setError('');
    try {
      const r = await deleteTransaction(tx.id);
      onDeleted(r.message);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={!!tx} title="Delete this transaction?" onClose={close} tone="danger">
      {tx && (
        <>
          <p className="modal__text">
            <strong>{tx.title}</strong> — {tx.type === 'income' ? '+' : '−'}
            {money(tx.amount)} on {formatDate(tx.date)}. This can't be undone.
          </p>
          {error && <Alert tone="error">{error}</Alert>}
          <div className="modal__actions">
            <button className="btn btn--outline" onClick={close}>
              Keep it
            </button>
            <button className="btn btn--danger" onClick={confirm} disabled={busy}>
              {busy ? <span className="spinner" /> : <Trash2 size={16} />} Delete
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
