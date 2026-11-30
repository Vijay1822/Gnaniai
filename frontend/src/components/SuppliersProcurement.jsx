import { useEffect, useState } from 'react';
import {
  Truck,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  PackageCheck,
  AlertTriangle,
  Pencil,
  Trash2,
  Eye,
  X,
  Sparkles,
} from 'lucide-react';
import {
  getSuppliers,
  addSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierHistory,
  getPurchaseOrders,
  getProcurementIntelligence,
  createPurchaseOrder,
  confirmPurchaseOrder,
  receivePurchaseOrder,
  cancelPurchaseOrder,
  getProducts,
  getCachedProducts,
  getCachedSuppliers,
} from '../services/api';
import { useLanguage } from '../context/LanguageContext';

const EMPTY_SUPPLIER = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  gstNumber: '',
  notes: '',
};

export default function SuppliersProcurement() {
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState('orders'); // orders | suppliers | intelligence
  const [suppliers, setSuppliers] = useState(() => getCachedSuppliers() || []);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState(() => getCachedProducts() || []);
  const [intelligence, setIntelligence] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [supSearch, setSupSearch] = useState('');

  const [loading, setLoading] = useState(() => (getCachedSuppliers()?.length ? false : true));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Supplier form
  const [showSupForm, setShowSupForm] = useState(false);
  const [editingSupId, setEditingSupId] = useState(null);
  const [supForm, setSupForm] = useState(EMPTY_SUPPLIER);

  // Supplier history modal
  const [supHistory, setSupHistory] = useState(null);

  // Create PO form
  const [showPoForm, setShowPoForm] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poStatus, setPoStatus] = useState('Ordered');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState([]);

  // Partial / Full Receive modal
  const [receiveTarget, setReceiveTarget] = useState(null);
  const [receiveQuantities, setReceiveQuantities] = useState({});

  async function loadAll() {
    try {
      setError('');
      const [supsRes, posRes, prodsRes, intelRes] = await Promise.allSettled([
        getSuppliers(supSearch),
        getPurchaseOrders(statusFilter),
        getProducts(),
        getProcurementIntelligence(),
      ]);

      const sups =
        supsRes.status === 'fulfilled' && Array.isArray(supsRes.value)
          ? supsRes.value
          : [];
      const pos =
        posRes.status === 'fulfilled' && Array.isArray(posRes.value)
          ? posRes.value
          : [];
      const prods =
        prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value)
          ? prodsRes.value
          : [];
      const intel =
        intelRes.status === 'fulfilled' && intelRes.value
          ? intelRes.value
          : { recommendations: [], totalEstimatedReorderCost: 0 };

      setSuppliers(sups);
      setOrders(pos);
      setProducts(prods);
      setIntelligence(intel);
      if (!poSupplierId && sups.length > 0) {
        setPoSupplierId(sups[0]._id);
      }
    } catch (err) {
      console.warn('Procurement load notice:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [statusFilter, supSearch]);

  useEffect(() => {
    window.addEventListener('stocksaathi-data-updated', loadAll);
    return () => {
      window.removeEventListener('stocksaathi-data-updated', loadAll);
    };
  }, []);

  async function handleSupplierSubmit(e) {
    e.preventDefault();
    try {
      setError('');
      if (editingSupId) {
        await updateSupplier(editingSupId, supForm);
        setNotice(`Updated supplier ${supForm.name}.`);
      } else {
        await addSupplier(supForm);
        setNotice(`Added supplier ${supForm.name}.`);
      }
      setShowSupForm(false);
      setEditingSupId(null);
      setSupForm(EMPTY_SUPPLIER);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function openSupplierHistory(supplier) {
    try {
      const data = await getSupplierHistory(supplier._id);
      setSupHistory(data);
    } catch (err) {
      setError(err.message);
    }
  }

  function addLineToPo() {
    if (products.length === 0) return;
    const first = products[0];
    setPoItems((prev) => [
      ...prev,
      {
        productId: first._id,
        orderedQty: 10,
        unitCost: first.costPrice || 0,
      },
    ]);
  }

  async function submitPurchaseOrder(e) {
    e.preventDefault();
    if (poItems.length === 0) {
      setError('Add at least one product to the purchase order.');
      return;
    }
    try {
      setError('');
      const po = await createPurchaseOrder({
        supplierId: poSupplierId || null,
        status: poStatus,
        notes: poNotes,
        items: poItems,
      });
      setNotice(
        `Created ${po.orderNumber} (${po.status}). Stock will update once goods are received.`
      );
      setShowPoForm(false);
      setPoItems([]);
      setPoNotes('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  function openReceiveModal(po) {
    const initial = {};
    po.items.forEach((item) => {
      const rem = Math.max(0, item.orderedQty - (item.receivedQty || 0));
      initial[item.productId] = rem;
    });
    setReceiveQuantities(initial);
    setReceiveTarget(po);
  }

  async function submitReceiveGoods(e) {
    e.preventDefault();
    if (!receiveTarget) return;
    try {
      setError('');
      const items = Object.entries(receiveQuantities)
        .map(([productId, qty]) => ({ productId, quantity: Number(qty) }))
        .filter((x) => x.quantity > 0);
      const res = await receivePurchaseOrder(receiveTarget._id, items);
      setNotice(res.message);
      setReceiveTarget(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreatePoFromSuggestion(rec) {
    try {
      setError('');
      const po = await createPurchaseOrder({
        supplierId: rec.preferredSupplier?._id || null,
        status: 'Ordered',
        source: 'reorder_suggestion',
        notes: `Replenishment order for ${rec.productName}`,
        items: [
          {
            productId: rec.productId,
            orderedQty: rec.suggestedReorderQty,
            unitCost: rec.unitCost,
          },
        ],
      });
      setNotice(
        `Created ${po.orderNumber} for ${rec.suggestedReorderQty} ${rec.unit} of ${rec.productName}.`
      );
      setTab('orders');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const formatCurrency = (val) =>
    `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  return (
    <section className="catalog-section">
      <div className="catalog-heading-row">
        <div>
          <span className="catalog-eyebrow">{t('nav.manage') || 'SUPPLIERS & PROCUREMENT'}</span>
          <h1>{t('suppliers.title') || 'Suppliers & Purchase Orders'}</h1>
          <p>
            {t('suppliers.subtitle') || 'Manage supplier directory, raise purchase orders, receive partial or full deliveries, and view reorder intelligence.'}
          </p>
        </div>

        <div className="catalog-top-actions">
          <button
            className="catalog-secondary"
            onClick={() => {
              setTab('suppliers');
              setEditingSupId(null);
              setSupForm(EMPTY_SUPPLIER);
              setShowSupForm(true);
            }}
          >
            <Plus size={16} />
            {t('suppliers.addSupplier') || 'Add Supplier'}
          </button>
          <button
            className="catalog-primary"
            onClick={() => {
              setTab('orders');
              if (poItems.length === 0 && products.length > 0) {
                setPoItems([
                  {
                    productId: products[0]._id,
                    orderedQty: 10,
                    unitCost: products[0].costPrice || 0,
                  },
                ]);
              }
              setShowPoForm(true);
            }}
          >
            <Truck size={16} />
            {t('suppliers.createPO') || 'New Purchase Order'}
          </button>
        </div>
      </div>

      <div className="module-tabs">
        <button
          className={`module-tab ${tab === 'orders' ? 'active' : ''}`}
          onClick={() => setTab('orders')}
        >
          {t('suppliers.title') || 'Purchase Orders'} ({orders.length})
        </button>
        <button
          className={`module-tab ${tab === 'suppliers' ? 'active' : ''}`}
          onClick={() => setTab('suppliers')}
        >
          {t('suppliers.supplierName') || 'Suppliers'} ({suppliers.length})
        </button>
        <button
          className={`module-tab ${tab === 'intelligence' ? 'active' : ''}`}
          onClick={() => setTab('intelligence')}
        >
          Procurement Intelligence ({intelligence?.recommendations?.length || 0})
        </button>
      </div>

      {notice && (
        <div className="pos-message success" style={{ marginBottom: '16px' }}>
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="catalog-error">
          {error}
          <button onClick={() => setError('')}>×</button>
        </div>
      )}

      {/* Receive Delivery Modal */}
      {receiveTarget && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Receive Delivery — {receiveTarget.orderNumber}</h3>
              <button
                className="catalog-icon-button"
                onClick={() => setReceiveTarget(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-sub">
              Supplier: <strong>{receiveTarget.supplierName}</strong>. Enter
              quantities actually received (supports partial receipt).
            </p>
            <form className="modal-form" onSubmit={submitReceiveGoods}>
              {receiveTarget.items.map((item) => {
                const remaining = Math.max(
                  0,
                  item.orderedQty - (item.receivedQty || 0)
                );
                if (remaining <= 0) return null;
                return (
                  <div className="receive-row" key={item.productId}>
                    <div>
                      <strong>{item.productName}</strong>
                      <div style={{ fontSize: '12px', color: '#777D73' }}>
                        Ordered: {item.orderedQty} {item.unit} · Remaining:{' '}
                        {remaining} {item.unit}
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={remaining}
                      step="any"
                      value={receiveQuantities[item.productId] ?? remaining}
                      onChange={(e) =>
                        setReceiveQuantities({
                          ...receiveQuantities,
                          [item.productId]: e.target.value,
                        })
                      }
                    />
                  </div>
                );
              })}

              <div className="catalog-form-actions">
                <button
                  type="button"
                  className="catalog-secondary"
                  onClick={() => setReceiveTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="catalog-primary">
                  Confirm Receipt & Add to Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier History Modal */}
      {supHistory && (
        <div className="modal-backdrop">
          <div className="modal-card invoice-modal">
            <div className="modal-header">
              <h3>{supHistory.supplier.name} — History</h3>
              <button
                className="catalog-icon-button"
                onClick={() => setSupHistory(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="invoice-meta" style={{ marginBottom: '12px' }}>
              <div>
                <strong>Contact:</strong> {supHistory.supplier.contactPerson || '—'}
              </div>
              <div>
                <strong>Phone:</strong> {supHistory.supplier.phone || '—'}
              </div>
              <div>
                <strong>Total POs:</strong> {supHistory.totalOrders}
              </div>
              <div>
                <strong>Total Spend:</strong> {formatCurrency(supHistory.totalSpend)}
              </div>
            </div>
            <h4 style={{ margin: '10px 0 6px' }}>
              Linked Products ({supHistory.linkedProducts.length})
            </h4>
            <div style={{ fontSize: '13px', color: '#555', marginBottom: '12px' }}>
              {supHistory.linkedProducts.length > 0
                ? supHistory.linkedProducts
                    .map((p) => `${p.name} (${p.currentStock} ${p.unit})`)
                    .join(' · ')
                : 'No products linked yet.'}
            </div>
            <h4 style={{ margin: '10px 0 6px' }}>Purchase Orders</h4>
            {supHistory.orders.length === 0 ? (
              <p style={{ fontSize: '13px', color: '#777' }}>No orders yet.</p>
            ) : (
              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>PO #</th>
                    <th>Status</th>
                    <th>Amount</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {supHistory.orders.map((o) => (
                    <tr key={o._id}>
                      <td>{o.orderNumber}</td>
                      <td>{o.status}</td>
                      <td>{formatCurrency(o.totalAmount)}</td>
                      <td>{new Date(o.createdAt).toLocaleDateString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Create PO Form */}
      {showPoForm && tab === 'orders' && (
        <form className="catalog-form" onSubmit={submitPurchaseOrder}>
          <div className="catalog-form-title">
            <div>
              <h3>Create Purchase Order</h3>
              <p>
                Inventory stock increases only when items are marked received.
              </p>
            </div>
            <button
              type="button"
              className="catalog-icon-button"
              onClick={() => setShowPoForm(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div className="catalog-form-grid">
            <label>
              Supplier *
              <select
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
                required
              >
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Initial Status
              <select
                value={poStatus}
                onChange={(e) => setPoStatus(e.target.value)}
              >
                <option value="Ordered">Ordered (Confirmed)</option>
                <option value="Draft">Draft (Save for later)</option>
              </select>
            </label>

            <label style={{ gridColumn: '1 / -1' }}>
              Notes
              <input
                value={poNotes}
                onChange={(e) => setPoNotes(e.target.value)}
                placeholder="Delivery instructions or reference"
              />
            </label>
          </div>

          <div style={{ marginTop: '14px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px',
              }}
            >
              <strong>Order Items</strong>
              <button
                type="button"
                className="catalog-secondary"
                onClick={addLineToPo}
              >
                <Plus size={14} /> Add Line
              </button>
            </div>

            {poItems.map((line, idx) => (
              <div className="po-line-row" key={idx}>
                <select
                  value={line.productId}
                  onChange={(e) => {
                    const p = products.find((x) => x._id === e.target.value);
                    const next = [...poItems];
                    next[idx] = {
                      ...next[idx],
                      productId: e.target.value,
                      unitCost: p ? p.costPrice : 0,
                    };
                    setPoItems(next);
                  }}
                >
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0.001"
                  step="any"
                  value={line.orderedQty}
                  onChange={(e) => {
                    const next = [...poItems];
                    next[idx].orderedQty = Number(e.target.value);
                    setPoItems(next);
                  }}
                  placeholder="Qty"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={line.unitCost}
                  onChange={(e) => {
                    const next = [...poItems];
                    next[idx].unitCost = Number(e.target.value);
                    setPoItems(next);
                  }}
                  placeholder="Unit cost ₹"
                />
                <button
                  type="button"
                  className="catalog-action-icon danger"
                  onClick={() =>
                    setPoItems(poItems.filter((_, i) => i !== idx))
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>

          <div className="catalog-form-actions">
            <button
              type="button"
              className="catalog-secondary"
              onClick={() => setShowPoForm(false)}
            >
              Cancel
            </button>
            <button type="submit" className="catalog-primary">
              Save Purchase Order
            </button>
          </div>
        </form>
      )}

      {/* Supplier Add / Edit Form */}
      {showSupForm && tab === 'suppliers' && (
        <form className="catalog-form" onSubmit={handleSupplierSubmit}>
          <div className="catalog-form-title">
            <div>
              <h3>{editingSupId ? 'Edit Supplier' : 'Add Supplier'}</h3>
              <p>Save vendor contact and GST details.</p>
            </div>
            <button
              type="button"
              className="catalog-icon-button"
              onClick={() => setShowSupForm(false)}
            >
              <X size={18} />
            </button>
          </div>
          <div className="catalog-form-grid">
            <label>
              Supplier Name *
              <input
                required
                value={supForm.name}
                onChange={(e) =>
                  setSupForm({ ...supForm, name: e.target.value })
                }
              />
            </label>
            <label>
              Contact Person
              <input
                value={supForm.contactPerson}
                onChange={(e) =>
                  setSupForm({ ...supForm, contactPerson: e.target.value })
                }
              />
            </label>
            <label>
              Phone
              <input
                value={supForm.phone}
                onChange={(e) =>
                  setSupForm({ ...supForm, phone: e.target.value })
                }
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={supForm.email}
                onChange={(e) =>
                  setSupForm({ ...supForm, email: e.target.value })
                }
              />
            </label>
            <label>
              Address
              <input
                value={supForm.address}
                onChange={(e) =>
                  setSupForm({ ...supForm, address: e.target.value })
                }
              />
            </label>
            <label>
              GSTIN
              <input
                value={supForm.gstNumber}
                onChange={(e) =>
                  setSupForm({ ...supForm, gstNumber: e.target.value })
                }
              />
            </label>
          </div>
          <div className="catalog-form-actions">
            <button
              type="button"
              className="catalog-secondary"
              onClick={() => setShowSupForm(false)}
            >
              Cancel
            </button>
            <button type="submit" className="catalog-primary">
              {editingSupId ? 'Save Changes' : 'Save Supplier'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="catalog-empty">Loading procurement workspace…</div>
      ) : tab === 'orders' ? (
        <div className="sales-transactions-card">
          <div className="catalog-filter-row" style={{ marginBottom: '16px' }}>
            {[
              'All',
              'Draft',
              'Ordered',
              'Partially Received',
              'Received',
              'Cancelled',
            ].map((st) => (
              <button
                key={st}
                className={`catalog-filter ${
                  statusFilter === st ? 'selected' : ''
                }`}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>

          {orders.length === 0 ? (
            <div className="catalog-empty">
              <Truck size={28} />
              <strong>No purchase orders match this filter</strong>
            </div>
          ) : (
            <div className="sales-table-wrapper">
              <table className="sales-history-table">
                <thead>
                  <tr>
                    <th>PO #</th>
                    <th>Supplier</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((po) => (
                    <tr key={po._id}>
                      <td>
                        <strong>{po.orderNumber}</strong>
                      </td>
                      <td>{po.supplierName}</td>
                      <td>
                        {po.items
                          .map(
                            (i) =>
                              `${i.productName}: ${i.receivedQty || 0}/${i.orderedQty} ${i.unit}`
                          )
                          .join(', ')}
                      </td>
                      <td>
                        <strong>{formatCurrency(po.totalAmount)}</strong>
                      </td>
                      <td>
                        <span
                          className={`pill-badge ${
                            po.status === 'Received'
                              ? 'good'
                              : po.status === 'Cancelled'
                              ? 'danger'
                              : 'warning'
                          }`}
                        >
                          {po.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {po.status === 'Draft' && (
                            <button
                              className="catalog-secondary"
                              style={{ padding: '5px 10px', fontSize: '11px' }}
                              onClick={async () => {
                                await confirmPurchaseOrder(po._id);
                                setNotice(`${po.orderNumber} confirmed.`);
                                await loadAll();
                              }}
                            >
                              <CheckCircle2 size={13} /> Confirm
                            </button>
                          )}
                          {['Draft', 'Ordered', 'Partially Received'].includes(
                            po.status
                          ) && (
                            <>
                              <button
                                className="catalog-add-stock"
                                style={{ padding: '5px 10px', fontSize: '11px', flex: 'none' }}
                                onClick={() => openReceiveModal(po)}
                              >
                                <PackageCheck size={13} /> Receive
                              </button>
                              <button
                                className="catalog-secondary"
                                style={{ padding: '5px 10px', fontSize: '11px' }}
                                onClick={async () => {
                                  if (
                                    !window.confirm(`Cancel ${po.orderNumber}?`)
                                  )
                                    return;
                                  await cancelPurchaseOrder(po._id);
                                  setNotice(`${po.orderNumber} cancelled.`);
                                  await loadAll();
                                }}
                              >
                                <XCircle size={13} /> Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === 'suppliers' ? (
        <div>
          <div className="catalog-search" style={{ marginBottom: '16px', maxWidth: '420px' }}>
            <Search size={16} />
            <input
              value={supSearch}
              onChange={(e) => setSupSearch(e.target.value)}
              placeholder="Search supplier name, contact or phone..."
            />
          </div>

          <div className="catalog-grid">
            {suppliers.map((sup) => (
              <article className="catalog-product-card" key={sup._id}>
                <div className="catalog-product-body">
                  <div className="catalog-product-category">
                    SUPPLIER {sup.gstNumber ? `· GST ${sup.gstNumber}` : ''}
                  </div>
                  <h3>{sup.name}</h3>
                  <p style={{ fontSize: '13px', color: '#666' }}>
                    {sup.contactPerson || 'Primary contact'} ·{' '}
                    {sup.phone || 'No phone'}
                  </p>
                  <p style={{ fontSize: '12px', color: '#888' }}>
                    {sup.address || 'No address saved'}
                  </p>
                  <div className="catalog-card-actions" style={{ marginTop: '12px' }}>
                    <button
                      className="catalog-add-stock"
                      onClick={() => openSupplierHistory(sup)}
                    >
                      <Eye size={14} /> View History
                    </button>
                    <button
                      className="catalog-action-icon"
                      onClick={() => {
                        setEditingSupId(sup._id);
                        setSupForm({
                          name: sup.name || '',
                          contactPerson: sup.contactPerson || '',
                          phone: sup.phone || '',
                          email: sup.email || '',
                          address: sup.address || '',
                          gstNumber: sup.gstNumber || '',
                          notes: sup.notes || '',
                        });
                        setShowSupForm(true);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="catalog-action-icon danger"
                      onClick={async () => {
                        if (!window.confirm(`Archive ${sup.name}?`)) return;
                        await deleteSupplier(sup._id);
                        await loadAll();
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="stock-alert-card">
          <div className="stock-alert-heading">
            <Sparkles size={18} />
            <div>
              <h3>Procurement & Replenishment Intelligence</h3>
              <p>
                Based on real stock levels, minimum/target stock, open POs, and
                30-day sales history. Total estimated reorder budget:{' '}
                <strong>
                  {formatCurrency(intelligence?.totalEstimatedReorderCost || 0)}
                </strong>
              </p>
            </div>
          </div>

          {!intelligence?.recommendations?.length ? (
            <div className="stock-empty">
              All products are sufficiently stocked based on current thresholds.
            </div>
          ) : (
            <div className="stock-recommendation-list">
              {intelligence.recommendations.map((rec) => (
                <div className="stock-recommendation" key={rec.productId}>
                  <div className="stock-recommendation-product">
                    <div className="inventory-product-icon">
                      {rec.productName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <strong>
                        {rec.productName}{' '}
                        <span
                          className={`pill-badge ${
                            rec.urgency === 'critical' ? 'danger' : 'warning'
                          }`}
                        >
                          {rec.urgency === 'critical' ? 'OUT OF STOCK' : 'LOW STOCK'}
                        </span>
                      </strong>
                      <span>
                        Stock: {rec.currentStock} {rec.unit} · Target:{' '}
                        {rec.targetStock} {rec.unit} · 30d Sold:{' '}
                        {rec.soldLast30Days} {rec.unit} · Est. Cost:{' '}
                        {formatCurrency(rec.estimatedCost)}
                      </span>
                    </div>
                  </div>
                  <div className="stock-reorder-actions">
                    <div className="stock-reorder">
                      <span>Suggested PO</span>
                      <strong>
                        +{rec.suggestedReorderQty} {rec.unit}
                      </strong>
                    </div>
                    <button
                      className="catalog-add-stock"
                      onClick={() => handleCreatePoFromSuggestion(rec)}
                    >
                      <Truck size={14} /> Order Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
