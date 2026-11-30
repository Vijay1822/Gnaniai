import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, ChevronRight } from 'lucide-react';

export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendDirection = 'up', // 'up' | 'down' | 'neutral'
  trendLabel,
  color = 'forest', // 'forest' | 'gold' | 'emerald' | 'amber' | 'blue'
  onClick,
  badge,
}) {
  const colorMap = {
    forest: {
      bg: 'var(--ss-forest-50)',
      iconColor: 'var(--ss-forest-700)',
      border: 'var(--ss-forest-100)',
    },
    gold: {
      bg: 'var(--ss-gold-50)',
      iconColor: 'var(--ss-gold-600)',
      border: 'var(--ss-gold-200)',
    },
    emerald: {
      bg: 'var(--ss-success-bg)',
      iconColor: 'var(--ss-success)',
      border: 'var(--ss-success-border)',
    },
    amber: {
      bg: 'var(--ss-warning-bg)',
      iconColor: 'var(--ss-warning)',
      border: 'var(--ss-warning-border)',
    },
    blue: {
      bg: 'var(--ss-info-bg)',
      iconColor: 'var(--ss-info)',
      border: 'var(--ss-info-border)',
    },
  };

  const activeColor = colorMap[color] || colorMap.forest;

  return (
    <motion.div
      whileHover={onClick ? { y: -2, transition: { duration: 0.15 } } : {}}
      className={`ss-card ss-metric-card ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
      style={{
        padding: '20px',
        position: 'relative',
        cursor: onClick ? 'pointer' : 'default',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <span style={{ fontSize: '13px', fontWeight: 650, color: 'var(--ss-text-muted)' }}>
          {title}
        </span>
        {Icon && (
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: activeColor.bg,
              color: activeColor.iconColor,
              border: `1px solid ${activeColor.border}`,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Icon size={18} />
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '6px' }}>
        <strong style={{ fontSize: '26px', fontWeight: 800, color: 'var(--ss-text-primary)', letterSpacing: '-0.5px' }}>
          {value}
        </strong>
        {badge && (
          <span className="ss-badge ss-badge-neutral" style={{ fontSize: '11px' }}>
            {badge}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: 'var(--ss-text-secondary)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {trend && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                fontWeight: 700,
                color:
                  trendDirection === 'up'
                    ? 'var(--ss-success)'
                    : trendDirection === 'down'
                    ? 'var(--ss-danger)'
                    : 'var(--ss-text-muted)',
              }}
            >
              {trendDirection === 'up' ? (
                <TrendingUp size={13} />
              ) : trendDirection === 'down' ? (
                <TrendingDown size={13} />
              ) : (
                <Minus size={13} />
              )}
              {trend}
            </span>
          )}
          <span>{trendLabel || subtitle}</span>
        </div>

        {onClick && (
          <span style={{ color: 'var(--ss-text-muted)', display: 'flex', alignItems: 'center' }}>
            <ChevronRight size={14} />
          </span>
        )}
      </div>
    </motion.div>
  );
}
