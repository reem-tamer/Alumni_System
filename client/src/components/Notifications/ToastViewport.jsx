import { HiCheckCircle, HiExclamationTriangle, HiInformationCircle, HiXCircle, HiXMark } from 'react-icons/hi2';
import './ToastViewport.css';

function getIcon(type) {
  switch (type) {
    case 'success':
      return HiCheckCircle;
    case 'error':
      return HiXCircle;
    case 'warning':
      return HiExclamationTriangle;
    default:
      return HiInformationCircle;
  }
}

export default function ToastViewport({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-viewport" role="region" aria-label="Notifications" aria-live="polite" aria-relevant="additions removals">
      {toasts.map((t) => {
        const Icon = getIcon(t.type);
        return (
          <div key={t.id} className={`toast toast--${t.type}`} role="status">
            <div className="toast-icon" aria-hidden="true">
              <Icon />
            </div>
            <div className="toast-body">
              <div className="toast-title">{t.title}</div>
              <div className="toast-message">{t.message}</div>
            </div>
            <button className="toast-close" onClick={() => onDismiss(t.id)} aria-label="Dismiss notification">
              <HiXMark />
            </button>
          </div>
        );
      })}
    </div>
  );
}
