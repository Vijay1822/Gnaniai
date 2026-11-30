import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Truck,
  CheckCircle2,
  GitCompare,
  Wallet,
  Building2,
  Settings,
  RotateCcw,
  ArrowRightLeft,
} from 'lucide-react';
import {
  getInventoryAlerts,
  getProcurementIntelligence,
  createPurchaseOrder,
  getProducts,
  getSales,
  getPurchaseOrders,
  performStockOperation,
  updateBusinessSettings,
  resetDemoData,
} from '../services/api';

/* -------------------- DEMAND & EXPIRY RADAR -------------------- */
export function DemandRadar({ onNavigate }) {
  const [alerts, setAlerts] = useState(null);
  const [intel, setIntel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const [a, i] = await Promise.all([
        getInventoryAlerts(),
        getProcurementIntelligence(),
      ]);
      setAlerts(a);
      setIntel(i);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    window.addEventListener('stocksaathi-data-updated', load);
    return () => window.removeEventListener('stocksaathi-data-updated', load);
  }, []);

  if (loading) return <div className="catalog-empty">Loading Demand & Expiry Radar…</div>;

  return (
    <section className="catalog-section">
      <div className="catalog-heading-row">
        <div>
          <span className="catalog-eyebrow">RISK & EXPIRY MONITORING</span>
          <h1>Demand & Expiry Radar</h1>
          <p>
            Track out-of-stock items, low-stock thresholds, high-demand items from
            real sales history, near-expiry stock, and stock ageing.
          </p>
        </div>
      </div>

      {notice && (
        <div className="pos-message success" style={{ marginBottom: '16px' }}>
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className="catalog-stats">
        <div className="catalog-stat">
          <span>Out of stock</span>
          <strong>{alerts?.outOfStock?.length || 0}</strong>
          <AlertTriangle size={19} />
        </div>
        <div className="catalog-stat">
          <span>Low stock</span>
          <strong>{alerts?.lowStock?.length || 0}</strong>
          <Truck size={19} />
        </div>
        <div className="catalog-stat">
          <span>Expired / Expiring ({alerts?.expiryAlertDays || 30}d)</span>
          <strong>
            {(alerts?.expired?.length || 0) + (alerts?.nearExpiry?.length || 0)}
          </strong>
          <Clock size={19} />
        </div>
      </div>

      <div className="stock-alert-card">
        <div className="stock-alert-heading">
          <Clock size={18} />
          <div>
            <h3>Expiry & Near-Expiry Watchlist</h3>
            <p>Items past expiry or expiring within {alerts?.expiryAlertDays || 30} days.</p>
          </div>
        </div>
        {!alerts?.expired?.length && !alerts?.nearExpiry?.length ? (
          <div className="stock-empty">No expired or near-expiry products detected.</div>
        ) : (
          <div className="stock-recommendation-list">
            {[...(alerts.expired || []), ...(alerts.nearExpiry || [])].map((p) => {
              const isExp = new Date(p.expiryDate) < new Date().setHours(0, 0, 0, 0);
              return (
                <div className="stock-recommendation" key={p._id}>
                  <div>
                    <strong>
                      {p.name}{' '}
                      <span className={`pill-badge ${isExp ? 'danger' : 'warning'}`}>
                        {isExp ? 'EXPIRED' : 'EXPIRING SOON'}
                      </span>
                    </strong>
                    <div style={{ fontSize: '12px', color: '#777' }}>
                      {p.currentStock} {p.unit} · Expiry:{' '}
                      {new Date(p.expiryDate).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                  <button
                    className="catalog-secondary"
                    onClick={() => onNavigate('Inventory Intelligence')}
                  >
                    Manage in Inventory
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="stock-alert-card" style={{ marginTop: '18px' }}>
        <div className="stock-alert-heading">
          <AlertTriangle size={18} />
          <div>
            <h3>Replenishment Queue</h3>
            <p>Create purchase orders directly from threshold & velocity alerts.</p>
          </div>
        </div>
        {!intel?.recommendations?.length ? (
          <div className="stock-empty">No items need replenishment right now.</div>
        ) : (
          <div className="stock-recommendation-list">
            {intel.recommendations.map((rec) => (
              <div className="stock-recommendation" key={rec.productId}>
                <div>
                  <strong>{rec.productName}</strong>
                  <div style={{ fontSize: '12px', color: '#777' }}>
                    Current: {rec.currentStock} {rec.unit} · 30-day sales:{' '}
                    {rec.soldLast30Days} {rec.unit} · Est. cost: ₹
                    {Number(rec.estimatedCost || 0).toLocaleString('en-IN')}
                  </div>
                </div>
                <button
                  className="catalog-add-stock"
                  style={{ flex: 'none' }}
                  onClick={async () => {
                    const po = await createPurchaseOrder({
                      supplierId: rec.preferredSupplier?._id || null,
                      status: 'Ordered',
                      source: 'reorder_suggestion',
                      items: [
                        {
                          productId: rec.productId,
                          orderedQty: rec.suggestedReorderQty,
                          unitCost: rec.unitCost,
                        },
                      ],
                    });
                    setNotice(`Created ${po.orderNumber} for ${rec.productName}.`);
                    await load();
                  }}
                >
                  <Truck size={14} /> Order +{rec.suggestedReorderQty} {rec.unit}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* -------------------- WHAT-IF SIMULATOR -------------------- */
export function WhatIfSimulator() {
  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [expectedUnits, setExpectedUnits] = useState('30');

  useEffect(() => {
    getProducts().then((prods) => {
      setProducts(prods);
      if (prods.length > 0) {
        setSelectedId(prods[0]._id);
        setNewPrice(String(prods[0].sellingPrice));
      }
    });
  }, []);

  const product = products.find((p) => p._id === selectedId);
  const qty = Math.max(0, Number(expectedUnits) || 0);
  const simPrice = Math.max(0, Number(newPrice) || 0);
  const currentMargin = product ? product.sellingPrice - product.costPrice : 0;
  const simMargin = product ? simPrice - product.costPrice : 0;

  return (
    <section className="catalog-section">
      <div className="catalog-heading-row">
        <div>
          <span className="catalog-eyebrow">SCENARIO MODELING</span>
          <h1>What-If Price & Margin Simulator</h1>
          <p>
            Test price adjustments using real product purchase costs before
            updating your catalog.
          </p>
        </div>
      </div>

      {product ? (
        <div className="catalog-form" style={{ marginTop: 0 }}>
          <div className="catalog-form-grid">
            <label>
              Select Product
              <select
                value={selectedId}
                onChange={(e) => {
                  const p = products.find((x) => x._id === e.target.value);
                  setSelectedId(e.target.value);
                  if (p) setNewPrice(String(p.sellingPrice));
                }}
              >
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} (Cost ₹{p.costPrice} · Sell ₹{p.sellingPrice})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Simulated Selling Price (₹ / {product.unit})
              <input
                type="number"
                min="0"
                step="0.5"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
              />
            </label>

            <label>
              Assumed Monthly Sales Volume ({product.unit})
              <input
                type="number"
                min="0"
                value={expectedUnits}
                onChange={(e) => setExpectedUnits(e.target.value)}
              />
            </label>
          </div>

          <div className="catalog-stats" style={{ marginTop: '20px', marginBottom: 0 }}>
            <div className="catalog-stat">
              <span>Current Profit / {product.unit}</span>
              <strong>₹{currentMargin.toFixed(2)}</strong>
              <GitCompare size={18} />
            </div>
            <div className="catalog-stat">
              <span>Simulated Profit / {product.unit}</span>
              <strong style={{ color: simMargin >= 0 ? '#2f6848' : '#b74736' }}>
                ₹{simMargin.toFixed(2)}
              </strong>
              <GitCompare size={18} />
            </div>
            <div className="catalog-stat">
              <span>Monthly Profit Difference</span>
              <strong>
                {simMargin - currentMargin >= 0 ? '+' : ''}₹
                {Number(((simMargin - currentMargin) * qty) || 0).toLocaleString('en-IN')}
              </strong>
              <GitCompare size={18} />
            </div>
          </div>
        </div>
      ) : (
        <div className="catalog-empty">Add products to simulate pricing scenarios.</div>
      )}
    </section>
  );
}

/* -------------------- KHATA & FINANCE -------------------- */
export function KhataFinance() {
  const [sales, setSales] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getSales(), getPurchaseOrders()])
      .then(([s, po]) => {
        setSales(Array.isArray(s) ? s : []);
        setOrders(Array.isArray(po) ? po : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const completedSales = sales.filter((s) => (s.status || 'completed') === 'completed');
  const creditBills = completedSales.filter((s) => s.paymentMethod === 'Credit');
  const creditTotal = creditBills.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalSalesRev = completedSales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalProcurement = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  if (loading) return <div className="catalog-empty">Loading Khata & Finance…</div>;

  return (
    <section className="catalog-section">
      <div className="catalog-heading-row">
        <div>
          <span className="catalog-eyebrow">LEDGER & CASHFLOW</span>
          <h1>Khata & Finance</h1>
          <p>
            Real customer credit sales, total collections, and supplier
            procurement spend from store records.
          </p>
        </div>
      </div>

      <div className="catalog-stats">
        <div className="catalog-stat">
          <span>Completed Sales Revenue</span>
          <strong>₹{Number(totalSalesRev || 0).toLocaleString('en-IN')}</strong>
          <Wallet size={19} />
        </div>
        <div className="catalog-stat">
          <span>Customer Credit (Khata Due)</span>
          <strong>₹{Number(creditTotal || 0).toLocaleString('en-IN')}</strong>
          <span>{creditBills.length} credit bills</span>
        </div>
        <div className="catalog-stat">
          <span>Procurement Orders Spend</span>
          <strong>₹{Number(totalProcurement || 0).toLocaleString('en-IN')}</strong>
          <Truck size={19} />
        </div>
      </div>

      <div className="sales-transactions-card">
        <h3>Credit Sales Ledger</h3>
        {creditBills.length === 0 ? (
          <div className="stock-empty">No Credit (Khata) bills recorded yet.</div>
        ) : (
          <div className="sales-table-wrapper">
            <table className="sales-history-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Date</th>
                  <th>Amount Due</th>
                </tr>
              </thead>
              <tbody>
                {creditBills.map((b) => (
                  <tr key={b._id}>
                    <td>{b.invoiceNumber || b._id.slice(-6)}</td>
                    <td><strong>{b.customerName}</strong></td>
                    <td>{b.customerPhone || '—'}</td>
                    <td>{new Date(b.saleDate).toLocaleDateString('en-IN')}</td>
                    <td><strong>₹{Number(b.totalAmount || 0).toLocaleString('en-IN')}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

/* -------------------- BRANCH / LOCATION OPERATIONS -------------------- */
export function BranchOperations() {
  const [products, setProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [targetLocation, setTargetLocation] = useState('Godown / Backroom');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const prods = await getProducts();
    setProducts(prods);
    if (!selectedProductId && prods.length > 0) {
      setSelectedProductId(prods[0]._id);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const byLocation = useMemo(() => {
    const groups = {};
    products.forEach((p) => {
      const loc = p.location || 'Main Store';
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
      setError('');
      await performStockOperation(prod._id, {
        operationType: 'transfer',
        quantity: prod.currentStock || 0,
        unit: prod.unit,
        location: targetLocation.trim(),
        reason: `Location updated to ${targetLocation.trim()}`,
      });
      setNotice(`Assigned ${prod.name} to "${targetLocation.trim()}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="catalog-section">
      <div className="catalog-heading-row">
        <div>
          <span className="catalog-eyebrow">STORE LOCATIONS</span>
          <h1>Branch & Location Operations</h1>
          <p>
            Organize stock across storage areas (Main Store, Godown, Counter).
            Multi-branch cloud sync is currently unavailable in single-store
            mode.
          </p>
        </div>
      </div>

      {notice && (
        <div className="pos-message success" style={{ marginBottom: '14px' }}>
          <span>{notice}</span>
        </div>
      )}
      {error && <div className="catalog-error">{error}</div>}

      <form className="catalog-form" onSubmit={handleAssignLocation} style={{ marginTop: 0 }}>
        <h3>Move Product Storage Location</h3>
        <div className="catalog-form-grid" style={{ marginTop: '12px' }}>
          <label>
            Product
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} (Currently: {p.location || 'Main Store'})
                </option>
              ))}
            </select>
          </label>
          <label>
            Target Storage Location
            <input
              value={targetLocation}
              onChange={(e) => setTargetLocation(e.target.value)}
              placeholder="e.g. Main Store, Godown, Shelf A"
            />
          </label>
        </div>
        <div className="catalog-form-actions">
          <button type="submit" className="catalog-primary">
            <ArrowRightLeft size={15} /> Update Location
          </button>
        </div>
      </form>

      <div className="catalog-grid">
        {Object.entries(byLocation).map(([loc, items]) => (
          <article className="catalog-product-card" key={loc}>
            <div className="catalog-product-body">
              <div className="catalog-product-category">
                <Building2 size={13} style={{ display: 'inline', marginRight: 4 }} />
                STORAGE AREA
              </div>
              <h3>{loc}</h3>
              <p style={{ fontSize: '13px', color: '#666' }}>
                {items.length} products stored here
              </p>
              <ul style={{ paddingLeft: '16px', fontSize: '13px', margin: '8px 0' }}>
                {items.slice(0, 6).map((i) => (
                  <li key={i._id}>
                    {i.name}: {i.currentStock} {i.unit}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* -------------------- STORE SETTINGS & DEMO RESET -------------------- */
export function StoreSettings({ business, onBusinessUpdated }) {
  const [form, setForm] = useState({
    businessName: business?.businessName || '',
    ownerName: business?.ownerName || '',
    businessType: business?.businessType || 'Kirana Store',
    phone: business?.phone || '',
    address: business?.address || '',
    gstNumber: business?.gstNumber || '',
    preferredLanguage: business?.preferredLanguage || 'English',
    confirmationMode: business?.confirmationMode || 'risky_only',
    allowNegativeStock: Boolean(business?.allowNegativeStock),
    expiryAlertDays: business?.expiryAlertDays || 30,
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (business) {
      setForm({
        businessName: business.businessName || '',
        ownerName: business.ownerName || '',
        businessType: business.businessType || 'Kirana Store',
        phone: business.phone || '',
        address: business.address || '',
        gstNumber: business.gstNumber || '',
        preferredLanguage: business.preferredLanguage || 'English',
        confirmationMode: business.confirmationMode || 'risky_only',
        allowNegativeStock: Boolean(business.allowNegativeStock),
        expiryAlertDays: business.expiryAlertDays || 30,
      });
    }
  }, [business]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await updateBusinessSettings({
        ...form,
        expiryAlertDays: Number(form.expiryAlertDays) || 30,
      });
      if (onBusinessUpdated) onBusinessUpdated(updated);
      setNotice('Store settings saved successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    const ok = window.confirm(
      'Reset store business data (products, suppliers, sales, and purchase orders) back to the default starter dataset?'
    );
    if (!ok) return;
    try {
      setSaving(true);
      setError('');
      await resetDemoData();
      setNotice('Store business data reset successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="catalog-section">
      <div className="catalog-heading-row">
        <div>
          <span className="catalog-eyebrow">WORKSPACE CONFIGURATION</span>
          <h1>Store Settings & AI Safety</h1>
          <p>
            Configure store identity, AI confirmation rules, negative stock
            policy, and data reset management.
          </p>
        </div>

        <button
          className="catalog-secondary"
          disabled={saving}
          onClick={handleResetDemo}
        >
          <RotateCcw size={15} />
          Reset Starter Data
        </button>
      </div>

      {notice && (
        <div className="pos-message success" style={{ marginBottom: '16px' }}>
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      )}
      {error && <div className="catalog-error">{error}</div>}

      <form className="catalog-form" onSubmit={handleSave} style={{ marginTop: 0 }}>
        <div className="catalog-form-title">
          <div>
            <h3>
              <Settings size={17} style={{ display: 'inline', marginRight: 6 }} />
              Business & Safety Preferences
            </h3>
            <p>Active Business ID: {business?._id}</p>
          </div>
        </div>

        <div className="catalog-form-grid">
          <label>
            Store Name *
            <input
              required
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            />
          </label>
          <label>
            Owner Name *
            <input
              required
              value={form.ownerName}
              onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
            />
          </label>
          <label>
            Business Type
            <select
              value={form.businessType}
              onChange={(e) => setForm({ ...form, businessType: e.target.value })}
            >
              {['Kirana Store', 'Supermarket', 'Wholesale', 'Warehouse', 'Retail', 'Other'].map(
                (t) => (
                  <option key={t}>{t}</option>
                )
              )}
            </select>
          </label>
          <label>
            Phone
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label>
            Address
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </label>
          <label>
            Preferred Voice Language
            <select
              value={form.preferredLanguage}
              onChange={(e) =>
                setForm({ ...form, preferredLanguage: e.target.value })
              }
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Telugu">Telugu</option>
            </select>
          </label>
          <label>
            AI Confirmation Mode
            <select
              value={form.confirmationMode}
              onChange={(e) =>
                setForm({ ...form, confirmationMode: e.target.value })
              }
            >
              <option value="risky_only">
                Confirm risky/large edits (auto-execute low-risk additions)
              </option>
              <option value="always">
                Always ask confirmation before every stock/sale action
              </option>
            </select>
          </label>
          <label>
            Expiry Alert Window (days)
            <input
              type="number"
              min="1"
              max="365"
              value={form.expiryAlertDays}
              onChange={(e) =>
                setForm({ ...form, expiryAlertDays: e.target.value })
              }
            />
          </label>
          <label className="checkbox-inline" style={{ gridColumn: '1 / -1' }}>
            <input
              type="checkbox"
              checked={form.allowNegativeStock}
              onChange={(e) =>
                setForm({ ...form, allowNegativeStock: e.target.checked })
              }
            />
            Allow backorders / negative stock quantities (off by default to protect inventory accuracy)
          </label>
        </div>

        <div className="catalog-form-actions">
          <button className="catalog-primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>
    </section>
  );
}
