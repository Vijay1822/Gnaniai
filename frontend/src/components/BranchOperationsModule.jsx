import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  Warehouse,
  Store,
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  Package,
  Plus,
  RefreshCw,
  MapPin,
  Boxes,
} from 'lucide-react';
import MetricCard from './ui/MetricCard';
import Modal from './ui/Modal';
import { getProducts, performStockOperation, getCachedProducts } from '../services/api';

export default function BranchOperationsModule() {
  const initialProducts = getCachedProducts() || [];
  const [products, setProducts] = useState(() => initialProducts);
  const [loading, setLoading] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState(() => initialProducts[0]?._id || '');
  const [targetLocation, setTargetLocation] = useState('Godown / Backroom');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);

  const loadData = async () => {
    try {
      if (!products.length) setLoading(true);
      const prods = await getProducts();
      setProducts(Array.isArray(prods) ? prods : []);
      if (prods.length > 0 && !selectedProductId) {
        setSelectedProductId(prods[0]._id);
      }
    } catch (err) {
      console.error('Failed to load branch operations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const byLocation = useMemo(() => {
    const groups = {};
    products.forEach((p) => {
      const loc = p.location?.trim() || 'Main Store Shelf';
      if (!groups[loc]) groups[loc] = [];
      groups[loc].push(p);
    });
    return groups;
  }, [products]);

  const handleAssignLocation = async (e) => {
    e.preventDefault();
    const prod = products.find((p) => p._id === selectedProductId);
    if (!prod || !targetLocation.trim()) return;

    try {
      setTransferring(true);
      setError('');
      await performStockOperation(prod._id, {
        operationType: 'transfer',
        quantity: prod.currentStock || 0,
        unit: prod.unit,
        location: targetLocation.trim(),
        reason: `Location reassigned to ${targetLocation.trim()}`,
      });
      setNotice(`Assigned "${prod.name}" to storage location "${targetLocation.trim()}".`);
      setShowTransferModal(false);
      await loadData();
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setTransferring(false);
    }
  };

  const totalLocations = Object.keys(byLocation).length;
  const mainStoreCount = (byLocation['Main Store Shelf'] || byLocation['Main Store'] || []).length;
  const godownCount = (byLocation['Godown / Backroom'] || byLocation['Godown'] || []).length;

  if (loading) {
    return (
      <div className="ss-page-layout">
        <div className="catalog-empty" style={{ padding: '60px 20px', textAlign: 'center' }}>
          <div className="animate-spin" style={{ display: 'inline-block', marginBottom: '12px' }}>
            <Building2 size={28} color="var(--ss-forest-600)" />
          </div>
          <p>Loading multi-location store inventory…</p>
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
              STORAGE & MULTI-ZONE OPERATIONS
            </span>
            <span style={{ color: 'var(--ss-cream-400)' }}>•</span>
            <span className="ss-badge ss-badge-success" style={{ fontSize: '11px' }}>
              Live Store
            </span>
          </div>
          <h1>Branch & Location Management</h1>
          <p>
            Organize retail inventory across front shelves, godown backrooms, cold storage, and counter bins.
          </p>
        </div>

        <div className="ss-page-actions">
          <button
            type="button"
            className="ss-btn ss-btn-secondary"
            onClick={loadData}
          >
            <RefreshCw size={15} />
            <span>Refresh Locations</span>
          </button>

          <button
            type="button"
            className="ss-btn ss-btn-primary"
            onClick={() => setShowTransferModal(true)}
          >
            <ArrowRightLeft size={15} />
            <span>Move Stock Zone</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="ss-badge ss-badge-success" style={{ marginBottom: '16px', padding: '10px 16px', fontSize: '13px' }}>
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="ss-badge ss-badge-danger" style={{ marginBottom: '16px', padding: '10px 16px', fontSize: '13px' }}>
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* METRIC CARDS */}
      <div className="ss-metrics-grid" style={{ marginBottom: '24px' }}>
        <MetricCard
          title="Active Storage Zones"
          value={String(totalLocations)}
          subtitle="Identified store areas"
          positive={true}
          icon={Building2}
          color="green"
          note="Across current shop"
        />

        <MetricCard
          title="Main Retail Floor"
          value={`${mainStoreCount} items`}
          subtitle="Customer visible shelves"
          positive={true}
          icon={Store}
          color="gold"
          note="Front of store"
        />

        <MetricCard
          title="Godown / Backroom"
          value={`${godownCount} items`}
          subtitle="Bulk storage boxes"
          positive={true}
          icon={Warehouse}
          color="navy"
          note="Replenishment buffer"
        />

        <MetricCard
          title="Total Catalog Products"
          value={String(products.length)}
          subtitle="Mapped to storage bins"
          positive={true}
          icon={Package}
          color="green"
          note="100% location tracked"
        />
      </div>

      {/* STORAGE LOCATIONS GRID */}
      <div className="ss-grid-3" style={{ marginBottom: '24px' }}>
        {Object.entries(byLocation).map(([loc, items]) => (
          <div className="ss-card" key={loc}>
            <div className="ss-card-header">
              <div className="ss-card-title-group">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MapPin size={16} color="var(--ss-forest-600)" />
                  <h3 className="ss-card-title">{loc}</h3>
                </div>
                <p className="ss-card-subtitle">{items.length} products stored here</p>
              </div>
              <span className="ss-badge ss-badge-neutral">{items.length} SKUs</span>
            </div>

            <div className="ss-card-body" style={{ padding: '12px 18px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {items.slice(0, 6).map((item) => (
                  <div
                    key={item._id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      background: 'var(--ss-cream-100)',
                      fontSize: '13px',
                    }}
                  >
                    <strong style={{ color: 'var(--ss-forest-800)' }}>{item.name}</strong>
                    <span style={{ color: 'var(--ss-cream-600)' }}>
                      {item.currentStock} {item.unit}
                    </span>
                  </div>
                ))}

                {items.length > 6 && (
                  <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', textAlign: 'center', marginTop: '4px' }}>
                    +{items.length - 6} more products in this zone
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* MOVE LOCATION MODAL */}
      <Modal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        title="Move Product Storage Location"
        size="md"
        footer={
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', width: '100%' }}>
            <button
              type="button"
              className="ss-btn ss-btn-secondary"
              onClick={() => setShowTransferModal(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="ss-btn ss-btn-primary"
              onClick={handleAssignLocation}
              disabled={transferring}
            >
              <ArrowRightLeft size={15} />
              <span>{transferring ? 'Updating…' : 'Confirm Relocation'}</span>
            </button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="ss-form-label">Select Product to Move</label>
            <select
              className="ss-input"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} (Current: {p.location || 'Main Store Shelf'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="ss-form-label">Target Storage Zone</label>
            <input
              type="text"
              className="ss-input"
              value={targetLocation}
              onChange={(e) => setTargetLocation(e.target.value)}
              placeholder="e.g. Godown Shelf B, Front Counter, Cold Chiller"
            />
            <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
              {['Main Store Shelf', 'Godown / Backroom', 'Front Counter Bins', 'Cold Storage Chiller'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="ss-btn ss-btn-secondary ss-btn-sm"
                  onClick={() => setTargetLocation(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
