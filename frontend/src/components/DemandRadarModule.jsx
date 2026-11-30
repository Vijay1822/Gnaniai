import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ChartNoAxesCombined,
  AlertTriangle,
  Clock,
  Truck,
  CheckCircle2,
  Package,
  Calendar,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Plus,
  TrendingUp,
  Tag,
  ShieldAlert,
} from 'lucide-react';
import MetricCard from './ui/MetricCard';
import Modal from './ui/Modal';
import {
  getInventoryAlerts,
  getProcurementIntelligence,
  createPurchaseOrder,
  getProducts,
} from '../services/api';

export default function DemandRadarModule({ onNavigate }) {
  const [alerts, setAlerts] = useState(null);
  const [intel, setIntel] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState('expiry'); // 'expiry' | 'replenish' | 'stockout'

  // Quick PO modal state
  const [poTarget, setPoTarget] = useState(null);
  const [poQty, setPoQty] = useState('20');
  const [poNotice, setPoNotice] = useState('');
  const [creatingPo, setCreatingPo] = useState(false);

  const loadData = async () => {
    try {
      if (!alerts && !intel) setLoading(true);
      const [aRes, iRes] = await Promise.allSettled([
        getInventoryAlerts(),
        getProcurementIntelligence(),
      ]);
      setAlerts(aRes.status === 'fulfilled' ? aRes.value : null);
      setIntel(iRes.status === 'fulfilled' ? iRes.value : null);
    } catch (err) {
      console.warn('Failed to load Demand Radar:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    window.addEventListener('stocksaathi-data-updated', loadData);
    return () => window.removeEventListener('stocksaathi-data-updated', loadData);
  }, []);

  // Quick PO handler
  const handleCreatePo = async (e) => {
    e.preventDefault();
    if (!poTarget) return;
    try {
      setCreatingPo(true);
      await createPurchaseOrder({
        supplierId: poTarget.suggestedSupplierId || poTarget.supplierId || null,
        supplierName: poTarget.suggestedSupplierName || 'Primary Distributor',
        items: [
          {
            productId: poTarget.productId || poTarget._id,
            productName: poTarget.productName || poTarget.name,
            quantity: Number(poQty) || 20,
            unit: poTarget.unit || 'unit',
            costPrice: poTarget.costPrice || 50,
          },
        ],
        notes: 'Generated from Demand & Expiry Radar replenishment alert.',
      });

      setPoNotice(`Purchase order for ${poTarget.productName || poTarget.name} created successfully!`);
      setTimeout(() => {
        setPoTarget(null);
        setPoNotice('');
        loadData();
      }, 1500);
    } catch (err) {
      setPoNotice(`Error: ${err.message}`);
    } finally {
      setCreatingPo(false);
    }
  };

  const expiredList = alerts?.expired || [];
  const nearExpiryList = alerts?.nearExpiry || [];
  const combinedExpiry = [...expiredList, ...nearExpiryList];
  const outOfStockList = alerts?.outOfStock || [];
  const lowStockList = alerts?.lowStock || [];
  const recommendations = intel?.recommendations || [];

  if (loading && !alerts && !intel) {
    return (
      <div className="ss-page-layout">
        <div className="catalog-empty" style={{ padding: '60px 20px', textAlign: 'center' }}>
          <div className="animate-spin" style={{ display: 'inline-block', marginBottom: '12px' }}>
            <ChartNoAxesCombined size={28} color="var(--ss-forest-600)" />
          </div>
          <p>Scanning sales velocities & shelf life risks…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ss-page-layout">
      {/* HEADER */}
      <div className="ss-page-header">
        <div className="ss-page-title-wrap">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ss-gold-600)', letterSpacing: '0.5px' }}>
              RISK, VELOCITY & SHELF-LIFE MONITORING
            </span>
            <span style={{ color: 'var(--ss-cream-400)' }}>•</span>
            <span className="ss-badge ss-badge-success" style={{ fontSize: '11px' }}>
              Real-time Scanner
            </span>
          </div>
          <h1>Demand & Expiry Radar</h1>
          <p>
            Protect Kirana margins against expired perishable stock, track fast-moving stockouts, and trigger replenishment purchase orders.
          </p>
        </div>

        <div className="ss-page-actions">
          <button
            type="button"
            className="ss-btn ss-btn-secondary"
            onClick={loadData}
          >
            <RefreshCw size={15} />
            <span>Rescan Catalog</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="ss-badge ss-badge-success" style={{ marginBottom: '16px', padding: '10px 16px' }}>
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* METRIC CARDS */}
      <div className="ss-metrics-grid" style={{ marginBottom: '24px' }}>
        <MetricCard
          title="Expired & Near-Expiry"
          value={String(combinedExpiry.length)}
          subtitle={`${expiredList.length} expired · ${nearExpiryList.length} nearing`}
          positive={combinedExpiry.length === 0}
          icon={Clock}
          color="red"
          note={`Within ${alerts?.expiryAlertDays || 30} days`}
        />

        <MetricCard
          title="Out of Stock Items"
          value={String(outOfStockList.length)}
          subtitle="Zero units on shelf"
          positive={outOfStockList.length === 0}
          icon={AlertTriangle}
          color="gold"
          note="Lost sales risk"
        />

        <MetricCard
          title="Low Stock Warning"
          value={String(lowStockList.length)}
          subtitle="Below safety threshold"
          positive={lowStockList.length === 0}
          icon={Truck}
          color="navy"
          note="Replenish soon"
        />

        <MetricCard
          title="Velocity Reorder Suggestions"
          value={String(recommendations.length)}
          subtitle="From recent sales speed"
          positive={true}
          icon={TrendingUp}
          color="green"
          note="Smart purchase queue"
        />
      </div>

      {/* TABS */}
      <div className="ss-tabs-nav" style={{ marginBottom: '20px' }}>
        <button
          type="button"
          className={`ss-tab-btn ${activeTab === 'expiry' ? 'active' : ''}`}
          onClick={() => setActiveTab('expiry')}
        >
          Expiry Watchlist ({combinedExpiry.length})
        </button>
        <button
          type="button"
          className={`ss-tab-btn ${activeTab === 'replenish' ? 'active' : ''}`}
          onClick={() => setActiveTab('replenish')}
        >
          Replenishment Queue ({recommendations.length})
        </button>
        <button
          type="button"
          className={`ss-tab-btn ${activeTab === 'stockout' ? 'active' : ''}`}
          onClick={() => setActiveTab('stockout')}
        >
          Out-of-Stock Watch ({outOfStockList.length})
        </button>
      </div>

      {/* TAB 1: EXPIRY WATCHLIST */}
      {activeTab === 'expiry' && (
        <div className="ss-card">
          <div className="ss-card-header">
            <div className="ss-card-title-group">
              <h3 className="ss-card-title">Near-Expiry & Expired Stock</h3>
              <p className="ss-card-subtitle">
                Items past expiry date or reaching shelf-life expiration within {alerts?.expiryAlertDays || 30} days.
              </p>
            </div>
          </div>

          <div className="ss-card-body" style={{ padding: 0 }}>
            {combinedExpiry.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--ss-cream-600)' }}>
                <CheckCircle2 size={36} color="var(--ss-success)" style={{ margin: '0 auto 12px' }} />
                <p>All stock has healthy expiration dates! No near-expiry items found.</p>
              </div>
            ) : (
              <div className="ss-table-container">
                <table className="ss-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Stock Quantity</th>
                      <th>Expiry Date</th>
                      <th>Status / Urgency</th>
                      <th style={{ textAlign: 'right' }}>Recommended Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combinedExpiry.map((p) => {
                      const expDate = new Date(p.expiryDate);
                      const isExpired = expDate < new Date().setHours(0, 0, 0, 0);
                      const daysLeft = Math.ceil((expDate - new Date()) / (1000 * 60 * 60 * 24));

                      return (
                        <tr key={p._id}>
                          <td>
                            <strong style={{ fontSize: '13.5px', color: 'var(--ss-forest-800)' }}>
                              {p.name}
                            </strong>
                            <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', display: 'block' }}>
                              Cost: ₹{p.costPrice} · MRP: ₹{p.sellingPrice}
                            </span>
                          </td>

                          <td>
                            <span className="ss-badge ss-badge-neutral">
                              {p.category || 'General'}
                            </span>
                          </td>

                          <td>
                            <strong>
                              {p.currentStock} {p.unit}
                            </strong>
                          </td>

                          <td>
                            <span style={{ fontSize: '13px' }}>
                              {expDate.toLocaleDateString('en-IN')}
                            </span>
                          </td>

                          <td>
                            <span className={`ss-badge ${isExpired ? 'ss-badge-danger' : 'ss-badge-warning'}`}>
                              {isExpired ? 'EXPIRED' : `${daysLeft} days remaining`}
                            </span>
                          </td>

                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="ss-btn ss-btn-secondary ss-btn-sm"
                                onClick={() => onNavigate && onNavigate('Inventory Intelligence')}
                              >
                                View in Stock
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REPLENISHMENT QUEUE */}
      {activeTab === 'replenish' && (
        <div className="ss-card">
          <div className="ss-card-header">
            <div className="ss-card-title-group">
              <h3 className="ss-card-title">Procurement & Replenishment Queue</h3>
              <p className="ss-card-subtitle">
                Automated purchase recommendations generated from low stock thresholds and daily sales velocity.
              </p>
            </div>
          </div>

          <div className="ss-card-body" style={{ padding: 0 }}>
            {recommendations.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--ss-cream-600)' }}>
                <Truck size={36} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
                <p>No replenishment purchase orders urgently needed right now.</p>
              </div>
            ) : (
              <div className="ss-table-container">
                <table className="ss-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Current vs Minimum</th>
                      <th>Sales Velocity</th>
                      <th>Suggested Reorder</th>
                      <th>Supplier</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recommendations.map((rec) => (
                      <tr key={rec.productId || rec.productName}>
                        <td>
                          <strong style={{ fontSize: '13.5px', color: 'var(--ss-forest-800)' }}>
                            {rec.productName}
                          </strong>
                        </td>

                        <td>
                          <span style={{ color: '#B91C1C', fontWeight: 600 }}>
                            {rec.currentStock} {rec.unit}
                          </span>
                          <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)' }}>
                            {' '}(Min: {rec.minimumStock})
                          </span>
                        </td>

                        <td>
                          <span style={{ fontSize: '12.5px' }}>
                            {rec.salesVelocity || 'Moderate'}
                          </span>
                        </td>

                        <td>
                          <strong style={{ color: 'var(--ss-forest-700)' }}>
                            +{rec.suggestedQuantity || 20} {rec.unit}
                          </strong>
                        </td>

                        <td>
                          <span className="ss-badge ss-badge-neutral">
                            {rec.suggestedSupplierName || 'Distributor'}
                          </span>
                        </td>

                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="ss-btn ss-btn-primary ss-btn-sm"
                            onClick={() => {
                              setPoTarget(rec);
                              setPoQty(String(rec.suggestedQuantity || 20));
                            }}
                          >
                            <Plus size={13} />
                            <span>Create PO</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: OUT OF STOCK WATCH */}
      {activeTab === 'stockout' && (
        <div className="ss-card">
          <div className="ss-card-header">
            <div className="ss-card-title-group">
              <h3 className="ss-card-title">Out-of-Stock Watchlist</h3>
              <p className="ss-card-subtitle">Zero inventory stock items causing walk-away customer losses.</p>
            </div>
          </div>

          <div className="ss-card-body" style={{ padding: 0 }}>
            {outOfStockList.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--ss-cream-600)' }}>
                <CheckCircle2 size={36} color="var(--ss-success)" style={{ margin: '0 auto 12px' }} />
                <p>No products are currently out of stock!</p>
              </div>
            ) : (
              <div className="ss-table-container">
                <table className="ss-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Wholesale Cost</th>
                      <th>Retail Selling Price</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outOfStockList.map((p) => (
                      <tr key={p._id}>
                        <td>
                          <strong style={{ color: 'var(--ss-forest-800)' }}>{p.name}</strong>
                        </td>
                        <td>
                          <span className="ss-badge ss-badge-neutral">{p.category || 'General'}</span>
                        </td>
                        <td>₹{p.costPrice}</td>
                        <td>₹{p.sellingPrice}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="ss-btn ss-btn-primary ss-btn-sm"
                            onClick={() => {
                              setPoTarget(p);
                              setPoQty('25');
                            }}
                          >
                            <Plus size={13} /> Reorder Stock
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* QUICK PO CREATION MODAL */}
      <Modal
        isOpen={Boolean(poTarget)}
        onClose={() => setPoTarget(null)}
        title={`Create Purchase Order — ${poTarget?.productName || poTarget?.name}`}
        size="md"
        footer={
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', width: '100%' }}>
            <button
              type="button"
              className="ss-btn ss-btn-secondary"
              onClick={() => setPoTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="ss-btn ss-btn-primary"
              onClick={handleCreatePo}
              disabled={creatingPo}
            >
              <Truck size={15} />
              <span>{creatingPo ? 'Generating…' : 'Issue Purchase Order'}</span>
            </button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {poNotice && (
            <div
              className={`ss-badge ${poNotice.includes('Error') ? 'ss-badge-danger' : 'ss-badge-success'}`}
              style={{ padding: '8px 12px' }}
            >
              {poNotice}
            </div>
          )}

          <div>
            <label className="ss-form-label">Product to Reorder</label>
            <div style={{ fontWeight: 600, color: 'var(--ss-forest-800)', fontSize: '15px' }}>
              {poTarget?.productName || poTarget?.name}
            </div>
          </div>

          <div>
            <label className="ss-form-label">Order Quantity ({poTarget?.unit || 'units'}) *</label>
            <input
              type="number"
              min="1"
              className="ss-input"
              value={poQty}
              onChange={(e) => setPoQty(e.target.value)}
              placeholder="e.g. 20"
            />
          </div>

          <div>
            <label className="ss-form-label">Supplier / Distributor</label>
            <input
              type="text"
              disabled
              className="ss-input"
              value={poTarget?.suggestedSupplierName || 'Primary Distributor'}
              style={{ background: 'var(--ss-cream-200)' }}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
