import Modal from './Modal'
export default function ConfirmDialog({ open, title = 'Delete this item?', message = 'This action cannot be undone.', onCancel, onConfirm }) {
  return <Modal open={open} title={title} onClose={onCancel} size="small">
    <p className="confirm-copy">{message}</p>
    <div className="form-actions"><button className="button secondary" onClick={onCancel}>Keep it</button><button className="button danger" onClick={onConfirm}>Delete</button></div>
  </Modal>
}
