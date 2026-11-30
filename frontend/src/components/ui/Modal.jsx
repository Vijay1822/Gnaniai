import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = '540px',
  footer,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 10000,
          display: 'grid',
          placeItems: 'center',
          padding: '16px',
        }}
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(12, 30, 23, 0.65)',
            backdropFilter: 'blur(4px)',
          }}
          onClick={onClose}
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 16 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          style={{
            position: 'relative',
            zIndex: 1,
            width: '100%',
            maxWidth,
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--ss-cream-50)',
            borderRadius: 'var(--ss-radius-xl)',
            border: '1px solid var(--ss-cream-300)',
            boxShadow: 'var(--ss-shadow-xl)',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '20px 24px',
              borderBottom: '1px solid var(--ss-cream-200)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 750, color: 'var(--ss-text-primary)' }}>
                {title}
              </h3>
              {subtitle && (
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--ss-text-secondary)' }}>
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ss-btn ss-btn-ghost ss-btn-sm"
              style={{ width: '32px', height: '32px', padding: 0, borderRadius: '50%' }}
              title="Close dialog"
            >
              <X size={18} />
            </button>
          </div>

          {/* Scrollable Content Body */}
          <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
            {children}
          </div>

          {/* Optional Footer */}
          {footer && (
            <div
              style={{
                padding: '16px 24px',
                borderTop: '1px solid var(--ss-cream-200)',
                background: 'var(--ss-cream-100)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '10px',
              }}
            >
              {footer}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
