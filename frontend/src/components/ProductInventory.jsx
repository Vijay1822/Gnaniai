import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Package,
  Pencil,
  Trash2,
  Boxes,
  X,
  ArrowDownToLine,
  History,
  Undo2,
  Download,
  Upload,
  ScanBarcode,
  AlertTriangle,
  CheckCircle2,
  LayoutGrid,
  List,
} from 'lucide-react';

import {
  getProducts,
  addProduct,
  importProductsCsv,
  updateProduct,
  deleteProduct,
  performStockOperation,
  getInventoryTransactions,
  undoInventoryTransaction,
  getSuppliers,
  getCachedProducts,
  getCachedSuppliers,
} from '../services/api';
import BarcodeScannerModal from './BarcodeScannerModal';
import Modal from './ui/Modal';
import { useLanguage } from '../context/LanguageContext';
import { getProductImageUrl } from '../services/productImages';

const CATEGORY_VISUALS = {
  Grocery: '🥫',
  Staples: '🌾',
  Dairy: '🥛',
  Beverages: '🧃',
  Snacks: '🍪',
  Household: '🧹',
  PersonalCare: '🧴',
  Other: '📦',
};

const CATEGORIES = [
  'All',
  'Grocery',
  'Staples',
  'Dairy',
  'Beverages',
  'Snacks',
  'Household',
  'PersonalCare',
  'Other',
];

const SUPPORTED_UNITS = [
  'kg',
  'g',
  'litre',
  'ml',
  'packet',
  'pouch',
  'bottle',
  'box',
  'piece',
  'bag',
  'carton',
];

const EMPTY_FORM = {
  name: '',
  brand: '',
  sku: '',
  barcode: '',
  category: 'Grocery',
  unit: 'kg',
  costPrice: '',
  sellingPrice: '',
  currentStock: '',
  minimumStock: '5',
  targetStock: '20',
  supplierId: '',
  aliases: '',
  image: '',
  trackExpiry: false,
  expiryDate: '',
};

export default function ProductInventory() {
  const { lang, t } = useLanguage();
  const [products, setProducts] = useState(() => getCachedProducts() || []);
  const [suppliers, setSuppliers] = useState(() => getCachedSuppliers() || []);
  const [transactions, setTransactions] = useState([]);
  const [activeTab, setActiveTab] = useState('catalog'); // catalog | ledger
  const [viewMode, setViewMode] = useState('grid'); // grid | table
  const [stockFilter, setStockFilter] = useState('all'); // all | low | out
  const [loading, setLoading] = useState(() => (getCachedProducts()?.length ? false : true));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Stock operation modal
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [stockOpType, setStockOpType] = useState('stock_in');
  const [stockOpQty, setStockOpQty] = useState('');
  const [stockOpUnit, setStockOpUnit] = useState('');
  const [stockOpReason, setStockOpReason] = useState('');

  // Barcode camera scanner modal
  const [showScanner, setShowScanner] = useState(false);
  const [scannerStatus, setScannerStatus] = useState('');
  const [manualBarcode, setManualBarcode] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const csvInputRef = useRef(null);

  async function loadAll(forceRefresh = true) {
    try {
      setError('');
      const [prods, sups, txs] = await Promise.all([
        getProducts(false, forceRefresh),
        getSuppliers(forceRefresh).catch(() => []),
        getInventoryTransactions({ limit: 80 }).catch(() => []),
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setSuppliers(Array.isArray(sups) ? sups : []);
      setTransactions(Array.isArray(txs) ? txs : []);
    } catch (err) {
      setError(
        err.message || 'Unable to load products. Check that the backend is running.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(true);
    const handleDataUpdated = () => {
      loadAll(true);
    };
    window.addEventListener('stocksaathi-data-updated', handleDataUpdated);
    window.addEventListener('inventory-updated', handleDataUpdated);
    return () => {
      window.removeEventListener('stocksaathi-data-updated', handleDataUpdated);
      window.removeEventListener('inventory-updated', handleDataUpdated);
      stopCameraStream();
    };
  }, []);

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  function openBarcodeScanner() {
    setShowScanner(true);
  }

  function applyScannedBarcode(code) {
    setShowScanner(false);
    const trimmed = String(code || '').trim();
    if (!trimmed) return;

    const existing = products.find(
      (p) => p.barcode === trimmed || p.sku.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setSearch(trimmed);
      setNotice(`Found matching product: ${existing.name} (${trimmed})`);
    } else {
      closeForm();
      setForm((prev) => ({ ...prev, barcode: trimmed, sku: trimmed }));
      setShowForm(true);
      setNotice(`Barcode ${trimmed} captured for new product.`);
    }
  }

  const filtered = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        category === 'All' || (product.category || 'Other') === category;
      const term = search.trim().toLowerCase();
      const matchesSearch =
        !term ||
        `${product.name} ${product.brand || ''} ${product.sku} ${
          product.barcode || ''
        } ${product.category} ${(product.aliases || []).join(' ')}`
          .toLowerCase()
          .includes(term);

      const stock = Number(product.currentStock || 0);
      const min = Number(product.minimumStock || 0);
      const matchesStock =
        stockFilter === 'all' ||
        (stockFilter === 'low' && stock <= min && stock > 0) ||
        (stockFilter === 'out' && stock <= 0);

      return matchesCategory && matchesSearch && matchesStock;
    });
  }, [products, category, search, stockFilter]);

  const lowCount = products.filter(
    (product) => Number(product.currentStock) <= Number(product.minimumStock)
  ).length;

  function startEdit(product) {
    setEditingId(product._id);
    setForm({
      name: product.name || '',
      brand: product.brand || '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      category: product.category || 'Grocery',
      unit: (product.unit || 'piece').toLowerCase(),
      costPrice: String(product.costPrice ?? ''),
      sellingPrice: String(product.sellingPrice ?? ''),
      currentStock: String(product.currentStock ?? ''),
      minimumStock: String(product.minimumStock ?? '5'),
      targetStock: String(product.targetStock ?? '20'),
      supplierId: product.supplierId?._id || product.supplierId || '',
      aliases: Array.isArray(product.aliases) ? product.aliases.join(', ') : '',
      image: product.image || '',
      trackExpiry: Boolean(product.trackExpiry),
      expiryDate: product.expiryDate
        ? new Date(product.expiryDate).toISOString().slice(0, 10)
        : '',
    });
    setShowForm(true);
    setStockModalProduct(null);
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function submitProduct(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    const payload = {
      name: form.name,
      brand: form.brand,
      sku: form.sku,
      barcode: form.barcode,
      category: form.category,
      unit: form.unit,
      costPrice: Number(form.costPrice),
      sellingPrice: Number(form.sellingPrice),
      currentStock: Number(form.currentStock || 0),
      minimumStock: Number(form.minimumStock || 5),
      targetStock: Number(form.targetStock || 0),
      supplierId: form.supplierId || null,
      aliases: form.aliases,
      image: form.image || undefined,
      trackExpiry: Boolean(form.trackExpiry && form.expiryDate),
      expiryDate: form.trackExpiry && form.expiryDate ? form.expiryDate : null,
    };

    try {
      if (editingId) {
        await updateProduct(editingId, payload);
        setNotice(`Updated "${form.name}" successfully.`);
      } else {
        await addProduct(payload);
        setNotice(`Added "${form.name}" to inventory.`);
      }
      await loadAll();
      closeForm();
    } catch (err) {
      setError(err.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  }

  function openStockModal(product) {
    setStockModalProduct(product);
    setStockOpType('stock_in');
    setStockOpQty('');
    setStockOpUnit(product.unit || 'piece');
    setStockOpReason('');
    setShowForm(false);
  }

  async function handleStockModalSubmit(e) {
    e.preventDefault();
    if (!stockModalProduct) return;

    const qtyNum = Number(stockOpQty);
    if (
      !Number.isFinite(qtyNum) ||
      (stockOpType === 'set_stock' ? qtyNum < 0 : qtyNum <= 0)
    ) {
      setError('Enter a valid quantity.');
      return;
    }

    if (
      ['damaged', 'expired', 'stock_out', 'set_stock'].includes(stockOpType) &&
      qtyNum >= 20
    ) {
      const ok = window.confirm(
        `Confirm ${stockOpType.replace('_', ' ')} of ${qtyNum} ${stockOpUnit} for ${stockModalProduct.name}?`
      );
      if (!ok) return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await performStockOperation(stockModalProduct._id, {
        operationType: stockOpType,
        quantity: stockOpType === 'set_stock' ? undefined : qtyNum,
        absoluteTarget: stockOpType === 'set_stock' ? qtyNum : undefined,
        unit: stockOpUnit,
        reason: stockOpReason || `Manual ${stockOpType.replace('_', ' ')}`,
      });
      setNotice(res.message);
      setStockModalProduct(null);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to update stock.');
    } finally {
      setSaving(false);
    }
  }

  async function removeProduct(product) {
    const confirmed = window.confirm(
      `Archive "${product.name}" from your active catalog?`
    );
    if (!confirmed) return;
    try {
      await deleteProduct(product._id, false);
      setNotice(`Archived "${product.name}".`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to archive product.');
    }
  }

  async function handleUndoTx(tx) {
    const ok = window.confirm(
      `Reverse ${tx.operationType.replace('_', ' ')} of ${tx.quantity} ${tx.unit} on ${tx.productName}?`
    );
    if (!ok) return;
    try {
      setError('');
      const res = await undoInventoryTransaction(tx._id, 'Undone from ledger');
      setNotice(res.message);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Unable to undo transaction.');
    }
  }

  function exportProductsCsv() {
    const header =
      'name,brand,sku,barcode,category,unit,costPrice,sellingPrice,currentStock,minimumStock,targetStock,aliases\n';
    const rows = products
      .map((p) =>
        [
          `"${(p.name || '').replace(/"/g, '""')}"`,
          `"${(p.brand || '').replace(/"/g, '""')}"`,
          `"${p.sku || ''}"`,
          `"${p.barcode || ''}"`,
          `"${p.category || 'General'}"`,
          `"${p.unit || 'piece'}"`,
          p.costPrice || 0,
          p.sellingPrice || 0,
          p.currentStock || 0,
          p.minimumStock || 0,
          p.targetStock || 0,
          `"${(p.aliases || []).join(', ')}"`,
        ].join(',')
      )
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stocksaathi-inventory.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError('');
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        throw new Error('CSV file must include a header row and at least one product.');
      }
      const headers = lines[0].split(',').map((h) => h.replace(/"/g, '').trim());
      const rows = lines.slice(1).map((line) => {
        const cols = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g) || line.split(',');
        const obj = {};
        headers.forEach((h, idx) => {
          obj[h] = (cols[idx] || '').replace(/^"|"$/g, '').trim();
        });
        return obj;
      });
      const res = await importProductsCsv(rows);
      setNotice(res.message);
      await loadAll();
    } catch (err) {
      setError(err.message || 'CSV import failed.');
    } finally {
      e.target.value = '';
    }
  }

  return (
    <section className="catalog-section">
      <div className="catalog-heading-row">
        <div>
          <span className="catalog-eyebrow">{t('nav.manage') || 'STOCK MANAGEMENT'}</span>
          <h1>{t('stock.title') || 'Inventory & Product Catalog'}</h1>
          <p>
            {t('stock.subtitle') || 'Manage products, units, aliases, expiry tracking, barcode scan, CSV import/export, and stock ledger.'}
          </p>
        </div>

        <div className="catalog-top-actions">
          <button className="catalog-secondary" onClick={openBarcodeScanner}>
            <ScanBarcode size={16} />
            {t('stock.scanBarcode') || 'Scan Barcode'}
          </button>
          <button className="catalog-secondary" onClick={exportProductsCsv}>
            <Download size={16} />
            {t('stock.exportCsv') || 'Export CSV'}
          </button>
          <button
            className="catalog-secondary"
            onClick={() => csvInputRef.current?.click()}
          >
            <Upload size={16} />
            {t('stock.importCsv') || 'Import CSV'}
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv"
            style={{ display: 'none' }}
            onChange={handleCsvUpload}
          />
          <button
            className="catalog-primary"
            onClick={() => {
              closeForm();
              setShowForm(true);
            }}
          >
            <Plus size={17} />
            {t('stock.addProduct') || 'Add Product'}
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="module-tabs">
        <button
          className={`module-tab ${activeTab === 'catalog' ? 'active' : ''}`}
          onClick={() => setActiveTab('catalog')}
        >
          <Package size={15} />
          {t('stock.title') || 'Products'} ({products.length})
        </button>
        <button
          className={`module-tab ${activeTab === 'ledger' ? 'active' : ''}`}
          onClick={() => setActiveTab('ledger')}
        >
          <History size={15} />
          {t('stock.historyTitle') || 'Stock Movement Ledger'} ({transactions.length})
        </button>
      </div>

      {notice && (
        <div className="pos-message success" style={{ marginBottom: '16px' }}>
          <CheckCircle2 size={17} />
          <span>{notice}</span>
          <button
            style={{ marginLeft: 'auto', background: 'none', border: 0 }}
            onClick={() => setNotice('')}
          >
            ×
          </button>
        </div>
      )}

      {error && (
        <div className="catalog-error">
          {error}
          <button onClick={() => setError('')} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      {/* Universal Camera Barcode Scanner Modal (Html5Qrcode) */}
      <BarcodeScannerModal
        isOpen={showScanner}
        onClose={() => setShowScanner(false)}
        mode="inventory"
        onBarcodeDetected={(code) => applyScannedBarcode(code)}
        onProductScanned={(product) => {
          if (product) {
            setSearch(product.barcode || product.sku || product.name);
            setNotice(`Found matching product: ${product.name}`);
            setShowScanner(false);
          }
        }}
      />

      {/* Stock Operation Modal */}
      {stockModalProduct && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Stock Operation — {stockModalProduct.name}</h3>
              <button
                className="catalog-icon-button"
                onClick={() => setStockModalProduct(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p className="modal-sub">
              Current stock: <strong>{stockModalProduct.currentStock} {stockModalProduct.unit}</strong>
            </p>
            <form className="modal-form" onSubmit={handleStockModalSubmit}>
              <label>
                Operation Type
                <select
                  value={stockOpType}
                  onChange={(e) => setStockOpType(e.target.value)}
                >
                  <option value="stock_in">Stock Received (+)</option>
                  <option value="return">Customer Return (+)</option>
                  <option value="damaged">Damaged Stock (-)</option>
                  <option value="expired">Expired Stock (-)</option>
                  <option value="stock_out">Manual Stock Out (-)</option>
                  <option value="set_stock">Set Exact Stock (=)</option>
                </select>
              </label>

              <div className="modal-row-2">
                <label>
                  {stockOpType === 'set_stock' ? 'New Total Quantity *' : 'Quantity *'}
                  <input
                    type="number"
                    step="any"
                    min={stockOpType === 'set_stock' ? '0' : '0.001'}
                    required
                    value={stockOpQty}
                    onChange={(e) => setStockOpQty(e.target.value)}
                    placeholder="Enter quantity"
                  />
                </label>

                <label>
                  Unit
                  <select
                    value={stockOpUnit}
                    onChange={(e) => setStockOpUnit(e.target.value)}
                  >
                    {SUPPORTED_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                Reason / Reference
                <input
                  value={stockOpReason}
                  onChange={(e) => setStockOpReason(e.target.value)}
                  placeholder="e.g. Supplier delivery, torn bag, expiry check"
                />
              </label>

              <div className="catalog-form-actions">
                <button
                  type="button"
                  className="catalog-secondary"
                  onClick={() => setStockModalProduct(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="catalog-primary"
                  disabled={saving}
                >
                  {saving ? 'Applying…' : 'Apply Stock Change'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'ledger' ? (
        <div className="sales-transactions-card">
          <div className="sales-transactions-heading">
            <div>
              <h3>Inventory Transaction History</h3>
              <p>
                Every stock addition, sale, adjustment, damage, receipt, and
                undo is logged here.
              </p>
            </div>
          </div>

          {transactions.length === 0 ? (
            <div className="catalog-empty">
              <History size={28} />
              <strong>No stock movements recorded yet</strong>
            </div>
          ) : (
            <div className="sales-table-wrapper">
              <table className="sales-history-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Product</th>
                    <th>Operation</th>
                    <th>Change</th>
                    <th>Before → After</th>
                    <th>Source & Reason</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx._id}>
                      <td>
                        {new Date(tx.createdAt).toLocaleString('en-IN', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td>
                        <strong>{tx.productName}</strong>
                      </td>
                      <td>
                        <span className="sales-payment-badge">
                          {tx.operationType.replace('_', ' ')}
                        </span>
                      </td>
                      <td>
                        <strong
                          style={{
                            color:
                              tx.quantityChange >= 0 ? '#2f6848' : '#b74736',
                          }}
                        >
                          {tx.quantityChange >= 0 ? '+' : ''}
                          {tx.quantityChange} {tx.unit}
                        </strong>
                      </td>
                      <td>
                        {tx.previousStock} → <strong>{tx.updatedStock}</strong>{' '}
                        {tx.unit}
                      </td>
                      <td>
                        <div style={{ fontSize: '12px' }}>
                          <strong>{tx.source}</strong> · {tx.reason || '—'}
                        </div>
                      </td>
                      <td>
                        {tx.isReversed ? (
                          <span className="pill-badge muted">Reversed</span>
                        ) : tx.operationType === 'reversal' ||
                          tx.source === 'system' ||
                          tx.operationType === 'sale' ? (
                          <span className="pill-badge muted">
                            {tx.operationType === 'sale'
                              ? 'Return via Sales'
                              : 'Locked'}
                          </span>
                        ) : (
                          <button
                            className="catalog-secondary"
                            style={{ padding: '5px 10px', fontSize: '11px' }}
                            onClick={() => handleUndoTx(tx)}
                          >
                            <Undo2 size={13} />
                            Undo
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="catalog-stats" data-tour="catalog-stats">
            <div className="catalog-stat">
              <span>Total products</span>
              <strong>{products.length}</strong>
              <Package size={19} />
            </div>

            <div className="catalog-stat">
              <span>Low / out of stock</span>
              <strong>{lowCount}</strong>
              <span className="catalog-stat-alert">Needs attention</span>
            </div>

            <div className="catalog-stat">
              <span>Categories</span>
              <strong>
                {
                  new Set(
                    products.map((product) => product.category || 'Other')
                  ).size
                }
              </strong>
              <Boxes size={19} />
            </div>
          </div>

          {showForm && (
            <Modal
              isOpen={showForm}
              onClose={closeForm}
              title={editingId ? `Edit Product — ${form.name || 'Product Details'}` : 'Add New Product'}
              subtitle="Configure units, pricing, barcodes, voice aliases, and expiry tracking."
              maxWidth="680px"
            >
              <form onSubmit={submitProduct} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="catalog-form-grid" style={{ margin: 0 }}>
                  <label>
                    Product name *
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="e.g. Ashirvaad Atta"
                    />
                  </label>

                  <label>
                    Brand
                    <input
                      value={form.brand}
                      onChange={(e) => setForm({ ...form, brand: e.target.value })}
                      placeholder="e.g. Aashirvaad"
                    />
                  </label>

                  <label>
                    SKU *
                    <input
                      required
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value })}
                      placeholder="e.g. ATTA-001"
                    />
                  </label>

                  <label>
                    Barcode
                    <input
                      value={form.barcode}
                      onChange={(e) =>
                        setForm({ ...form, barcode: e.target.value })
                      }
                      placeholder="e.g. 8901725123456"
                    />
                  </label>

                  <label>
                    Category
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value })
                      }
                    >
                      {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Unit *
                    <select
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    >
                      {SUPPORTED_UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Purchase / Cost price (₹) *
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={form.costPrice}
                      onChange={(e) =>
                        setForm({ ...form, costPrice: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    Selling price (₹) *
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={form.sellingPrice}
                      onChange={(e) =>
                        setForm({ ...form, sellingPrice: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    Current stock *
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={form.currentStock}
                      onChange={(e) =>
                        setForm({ ...form, currentStock: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    Minimum stock alert *
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={form.minimumStock}
                      onChange={(e) =>
                        setForm({ ...form, minimumStock: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    Target stock
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={form.targetStock}
                      onChange={(e) =>
                        setForm({ ...form, targetStock: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    Preferred Supplier
                    <select
                      value={form.supplierId}
                      onChange={(e) =>
                        setForm({ ...form, supplierId: e.target.value })
                      }
                    >
                      <option value="">— Select supplier —</option>
                      {suppliers.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ gridColumn: '1 / -1' }}>
                    Voice Aliases (comma-separated, e.g. atta, wheat flour, godhumapindi)
                    <input
                      value={form.aliases}
                      onChange={(e) =>
                        setForm({ ...form, aliases: e.target.value })
                      }
                      placeholder="atta, aata, wheat flour"
                    />
                  </label>

                  <label style={{ gridColumn: '1 / -1' }}>
                    Product Image URL or Path (optional, e.g. /products/ashwagandha.jpg or https://...)
                    <input
                      value={form.image}
                      onChange={(e) =>
                        setForm({ ...form, image: e.target.value })
                      }
                      placeholder="/products/basmati_rice.jpg or web link"
                    />
                  </label>

                  <label className="checkbox-inline">
                    <input
                      type="checkbox"
                      checked={form.trackExpiry}
                      onChange={(e) =>
                        setForm({ ...form, trackExpiry: e.target.checked })
                      }
                    />
                    Track expiry date for this product
                  </label>

                  {form.trackExpiry && (
                    <label>
                      Expiry date
                      <input
                        type="date"
                        value={form.expiryDate}
                        onChange={(e) =>
                          setForm({ ...form, expiryDate: e.target.value })
                        }
                      />
                    </label>
                  )}
                </div>

                <div className="catalog-form-actions" style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    className="catalog-secondary"
                    onClick={closeForm}
                  >
                    Cancel
                  </button>
                  <button
                    disabled={saving}
                    className="catalog-primary"
                    type="submit"
                  >
                    {saving
                      ? 'Saving…'
                      : editingId
                      ? 'Save changes'
                      : 'Create product'}
                  </button>
                </div>
              </form>
            </Modal>
          )}

          <div className="catalog-toolbar" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="catalog-search" style={{ flex: 1, minWidth: '240px' }}>
                <Search size={17} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('stock.searchPlaceholder') || 'Search name, brand, SKU, barcode, or alias…'}
                />
              </div>

              {/* Stock Filter Pills */}
              <div style={{ display: 'flex', gap: '6px', background: '#F0ECE1', padding: '4px', borderRadius: '10px' }}>
                <button
                  type="button"
                  onClick={() => setStockFilter('all')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: stockFilter === 'all' ? 700 : 500,
                    background: stockFilter === 'all' ? '#173D30' : 'transparent',
                    color: stockFilter === 'all' ? '#FAF8F2' : '#556E60',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  All ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter('low')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: stockFilter === 'low' ? 700 : 500,
                    background: stockFilter === 'low' ? '#D97706' : 'transparent',
                    color: stockFilter === 'low' ? '#FFFFFF' : '#8A5310',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {t('stock.lowStockBadge') || 'Low Stock'} ({lowCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter('out')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: stockFilter === 'out' ? 700 : 500,
                    background: stockFilter === 'out' ? '#B74736' : 'transparent',
                    color: stockFilter === 'out' ? '#FFFFFF' : '#8A2A1E',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {t('stock.outOfStockBadge') || 'Out of Stock'} ({products.filter((p) => (p.currentStock || 0) <= 0).length})
                </button>
              </div>

              {/* View Toggle (Grid / Table) */}
              <div style={{ display: 'flex', gap: '4px', background: '#F0ECE1', padding: '4px', borderRadius: '10px' }}>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  title="Grid View"
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: viewMode === 'grid' ? '#173D30' : 'transparent',
                    color: viewMode === 'grid' ? '#FAF8F2' : '#556E60',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '12px',
                  }}
                >
                  <LayoutGrid size={15} />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  title="Table View"
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: viewMode === 'table' ? '#173D30' : 'transparent',
                    color: viewMode === 'table' ? '#FAF8F2' : '#556E60',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '12px',
                  }}
                >
                  <List size={15} />
                  <span>Table</span>
                </button>
              </div>
            </div>

            <div className="catalog-filter-row">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  className={`catalog-filter ${
                    category === c ? 'selected' : ''
                  }`}
                  onClick={() => setCategory(c)}
                >
                  {c === 'All' ? (t('stock.allCategories') || 'All Categories') : c}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="catalog-empty">Loading your product catalog…</div>
          ) : filtered.length === 0 ? (
            <div className="catalog-empty">
              <Package size={30} />
              <strong>{t('stock.noProducts') || 'No products found'}</strong>
              <span>Try a different search or add a product.</span>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="catalog-grid">
              {filtered.map((product) => {
                const stock = Number(product.currentStock || 0);
                const min = Number(product.minimumStock || 0);
                const low = stock <= min;
                const isExpired =
                  product.trackExpiry &&
                  product.expiryDate &&
                  new Date(product.expiryDate) < new Date().setHours(0, 0, 0, 0);

                return (
                  <article className="catalog-product-card" key={product._id} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    {/* Real Product Photography Container */}
                    <div
                      className="catalog-product-photo"
                      style={{
                        position: 'relative',
                        width: '100%',
                        height: '170px',
                        overflow: 'hidden',
                        background: '#F4EFE6',
                      }}
                    >
                      <img
                        src={getProductImageUrl(product)}
                        alt={product.name}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          transition: 'transform 0.3s ease',
                        }}
                        loading="lazy"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />

                      <span
                        className={`catalog-stock-pill ${
                          low ? 'pill-low' : 'pill-good'
                        }`}
                        style={{
                          position: 'absolute',
                          top: '10px',
                          right: '10px',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                        }}
                      >
                        {stock <= 0
                          ? (t('stock.outOfStockBadge') || 'Out of stock')
                          : low
                          ? (t('stock.lowStockBadge') || 'Low stock')
                          : (t('stock.healthy') || 'In stock')}
                      </span>

                      <span
                        style={{
                          position: 'absolute',
                          bottom: '10px',
                          left: '10px',
                          background: 'rgba(23, 61, 48, 0.88)',
                          color: '#FAF8F2',
                          fontSize: '11px',
                          fontWeight: 650,
                          padding: '3px 8px',
                          borderRadius: '6px',
                          backdropFilter: 'blur(4px)',
                        }}
                      >
                        {product.category || 'Grocery'}
                      </span>
                    </div>

                    <div className="catalog-product-body" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <div className="catalog-product-category">
                        {product.brand ? `${product.brand} · ` : ''}
                        {product.sku}
                      </div>

                      <h3 style={{ fontSize: '15px', fontWeight: 700, margin: '4px 0 8px', color: '#173D30' }}>
                        {product.name}
                      </h3>

                      <div className="catalog-price-row">
                        <strong>
                          ₹{Number(product.sellingPrice || 0).toLocaleString('en-IN')}
                        </strong>
                        <span>
                          per {product.unit || 'piece'} (Cost ₹
                          {Number(product.costPrice || 0).toLocaleString('en-IN')})
                        </span>
                      </div>

                      <div className="catalog-stock-line">
                        <span>{t('stock.inStock') || 'Available stock'}</span>
                        <strong className={low ? 'stock-number-low' : ''}>
                          {stock}
                          <small> {product.unit || 'piece'}</small>
                        </strong>
                      </div>

                      <div className="catalog-stock-track">
                        <span
                          style={{
                            width: `${Math.min(
                              100,
                              min > 0
                                ? (stock / min) * 100
                                : stock > 0
                                ? 100
                                : 0
                            )}%`,
                          }}
                          className={low ? 'track-low' : 'track-good'}
                        />
                      </div>

                      <div className="catalog-minimum-note">
                        Min: {min} {product.unit}
                        {product.supplierId?.name
                          ? ` · ${product.supplierId.name}`
                          : ''}
                        {product.trackExpiry && product.expiryDate && (
                          <span
                            style={{
                              display: 'block',
                              color: isExpired ? '#b74736' : '#8a6b2e',
                              marginTop: '3px',
                              fontWeight: 600,
                            }}
                          >
                            {isExpired ? 'Expired: ' : 'Expires: '}
                            {new Date(product.expiryDate).toLocaleDateString('en-IN')}
                          </span>
                        )}
                      </div>

                      <div className="catalog-card-actions" style={{ marginTop: 'auto', paddingTop: '12px' }}>
                        <button
                          className="catalog-add-stock"
                          onClick={() => openStockModal(product)}
                        >
                          <ArrowDownToLine size={15} />
                          {t('stock.stockIn') || 'Update Stock'}
                        </button>

                        <button
                          className="catalog-action-icon"
                          title="Edit product"
                          onClick={() => startEdit(product)}
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          className="catalog-action-icon danger"
                          title="Archive product"
                          onClick={() => removeProduct(product)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            /* High Density Professional SaaS Data Table */
            <div className="ss-table-container">
              <table className="ss-table">
                <thead>
                  <tr>
                    <th>{t('stock.productName') || 'Product'}</th>
                    <th>SKU / Barcode</th>
                    <th>{t('stock.category') || 'Category'}</th>
                    <th>{t('stock.inStock') || 'Available Stock'}</th>
                    <th>{t('stock.sellingPrice') || 'Selling Price'}</th>
                    <th>{t('stock.costPrice') || 'Cost Price'}</th>
                    <th>Est. Margin</th>
                    <th>{t('stock.status') || 'Status'}</th>
                    <th style={{ textAlign: 'right' }}>{t('stock.actions') || 'Actions'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((product) => {
                    const stock = Number(product.currentStock || 0);
                    const min = Number(product.minimumStock || 0);
                    const low = stock <= min;
                    const marginPct =
                      product.sellingPrice > 0
                        ? (((product.sellingPrice - product.costPrice) / product.sellingPrice) * 100).toFixed(1)
                        : 0;

                    return (
                      <tr key={product._id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <img
                              src={getProductImageUrl(product)}
                              alt={product.name}
                              style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '8px',
                                objectFit: 'cover',
                                border: '1px solid #E5E0D5',
                                flexShrink: 0,
                                background: '#F4EFE6',
                              }}
                              loading="lazy"
                            />
                            <div>
                              <div style={{ fontWeight: 650, color: '#173D30' }}>{product.name}</div>
                              <div style={{ fontSize: '12px', color: '#6A776F' }}>{product.brand || '—'}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 600 }}>
                            {product.sku}
                          </div>
                          <div style={{ fontSize: '11px', color: '#888' }}>{product.barcode || '—'}</div>
                        </td>
                        <td>
                          <span className="pill-badge">{product.category || 'Grocery'}</span>
                        </td>
                        <td>
                          <strong style={{ color: stock <= 0 ? '#B74736' : low ? '#D97706' : '#173D30' }}>
                            {stock} <small>{product.unit}</small>
                          </strong>
                          <div style={{ fontSize: '11px', color: '#777' }}>Min: {min} {product.unit}</div>
                        </td>
                        <td>
                          <strong>₹{Number(product.sellingPrice || 0).toLocaleString('en-IN')}</strong>
                        </td>
                        <td style={{ color: '#6A776F' }}>
                          ₹{Number(product.costPrice || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <span
                            style={{
                              fontWeight: 700,
                              color: marginPct > 15 ? '#15803D' : '#D97706',
                            }}
                          >
                            {marginPct}%
                          </span>
                        </td>
                        <td>
                          <span
                            className={`pill-badge ${
                              stock <= 0 ? 'danger' : low ? 'warning' : 'success'
                            }`}
                          >
                            {stock <= 0 ? 'Out of Stock' : low ? 'Low Stock' : 'In Stock'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                            <button
                              className="catalog-secondary"
                              style={{ padding: '5px 9px', fontSize: '12px' }}
                              onClick={() => openStockModal(product)}
                              title="Update Stock"
                            >
                              <ArrowDownToLine size={13} />
                            </button>
                            <button
                              className="catalog-action-icon"
                              onClick={() => startEdit(product)}
                              title="Edit Product"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              className="catalog-action-icon danger"
                              onClick={() => removeProduct(product)}
                              title="Delete Product"
                            >
                              <Trash2 size={13} />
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

          <div className="catalog-footer">
            <span>
              Showing {filtered.length} of {products.length} products
            </span>

            <span className="catalog-live">
              <i />
              Live inventory · Active
            </span>
          </div>
        </>
      )}
    </section>
  );
}
