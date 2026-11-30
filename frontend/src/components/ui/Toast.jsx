import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export default function Toast({
  message,
  type = 'success', // 'success' | 'error' | 'warning' | 'info'
  onClose,
  duration = 4000,
}) {
  if (!message) return null;

  const iconMap = {
    success: <CheckCircle2 size={17} color="var(--ss-success)" />,
    error: <AlertCircle size={17} color="var(--ss-danger)" />,
    warning: <AlertTriangle size={17} color="var(--ss-warning)" />,
    info: <Info size={17} color="var(--ss-info)" />,
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.95 }}
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          zIndex: 10002,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '12px 18px',
          background: 'var(--ss-cream-50)',
          borderRadius: 'var(--ss-radius-md)',
          border: '1px solid var(--ss-cream-300)',
          boxShadow: 'var(--ss-shadow-lg)',
          fontSize: '13.5px',
          fontWeight: 600,
          color: 'var(--ss-text-primary)',
          maxWidth: '440px',
        }}
      >
        {iconMap[type]}
        <span style={{ flex: 1, lineHeight: 1.4 }}>{message}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--ss-text-muted)',
              cursor: 'pointer',
              padding: '2px',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <X size={15} />
          </button>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
