import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Package,
  Pencil,
  Trash2,
  Boxes,
  X,
  ArrowDownToLine,
} from 'lucide-react';

import {
  getProducts,
  addProduct,
  updateProduct,
  deleteProduct,
} from '../services/api';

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

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Grocery',
  unit: 'Piece',
  costPrice: '',
  sellingPrice: '',
  currentStock: '',
  minimumStock: '5',
};

export default function ProductInventory() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [stockTarget, setStockTarget] = useState(null);
  const [stockAmount, setStockAmount] = useState('');

  async function loadProducts() {
    try {
      setError('');

      const result = await getProducts();

      setProducts(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(
        err.message ||
          'Unable to load products. Check that the backend is running.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  const filtered = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        category === 'All' ||
        (product.category || 'Other') === category;

      const term = search.trim().toLowerCase();

      const matchesSearch =
        !term ||
        `${product.name} ${product.sku} ${product.category}`
          .toLowerCase()
          .includes(term);

      return matchesCategory && matchesSearch;
    });
  }, [products, category, search]);

  const lowCount = products.filter(
    (product) =>
      Number(product.currentStock) <=
      Number(product.minimumStock)
  ).length;

  function startEdit(product) {
    setEditingId(product._id);

    setForm({
      name: product.name || '',
      sku: product.sku || '',
      category: product.category || 'Grocery',
      unit: product.unit || 'Piece',
      costPrice: String(product.costPrice ?? ''),
      sellingPrice: String(product.sellingPrice ?? ''),
      currentStock: String(product.currentStock ?? ''),
      minimumStock: String(product.minimumStock ?? '5'),
    });

    setShowForm(true);
    setStockTarget(null);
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

    const payload = {
      ...form,
      costPrice: Number(form.costPrice),
      sellingPrice: Number(form.sellingPrice),
      currentStock: Number(form.currentStock),
      minimumStock: Number(form.minimumStock),
    };

    try {
      if (editingId) {
        await updateProduct(editingId, payload);
      } else {
        await addProduct(payload);
      }

      await loadProducts();
      closeForm();

      window.dispatchEvent(new Event('inventory-updated'));
    } catch (err) {
      setError(err.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  }

  async function addStock(product) {
    const amount = Number(stockAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a stock quantity greater than zero.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await updateProduct(product._id, {
        ...product,
        currentStock:
          Number(product.currentStock || 0) + amount,
      });

      await loadProducts();

      setStockTarget(null);
      setStockAmount('');

      window.dispatchEvent(new Event('inventory-updated'));
    } catch (err) {
      setError(err.message || 'Unable to update stock.');
    } finally {
      setSaving(false);
    }
  }

  async function removeProduct(product) {
    const confirmed = window.confirm(
      `Delete ${product.name} from your catalog?`
    );

    if (!confirmed) return;

    try {
      await deleteProduct(product._id);
      await loadProducts();

      window.dispatchEvent(new Event('inventory-updated'));
    } catch (err) {
      setError(err.message || 'Unable to delete product.');
    }
  }

  return (
    <section className="catalog-section">
      <div className="catalog-heading-row">
        <div>
          <span className="catalog-eyebrow">
            STOCK MANAGEMENT
          </span>

          <h1>Product Catalog</h1>

          <p>
            Manage your store products, availability and
            replenishment.
          </p>
        </div>

        <button
          className="catalog-primary"
          onClick={() => {
            closeForm();
            setShowForm(true);
          }}
        >
          <Plus size={17} />
          Add Product
        </button>
      </div>

      <div className="catalog-stats">
        <div className="catalog-stat">
          <span>Total products</span>
          <strong>{products.length}</strong>
          <Package size={19} />
        </div>

        <div className="catalog-stat">
          <span>Low stock items</span>
          <strong>{lowCount}</strong>
          <span className="catalog-stat-alert">
            Needs attention
          </span>
        </div>

        <div className="catalog-stat">
          <span>Categories</span>
          <strong>
            {
              new Set(
                products.map(
                  (product) => product.category || 'Other'
                )
              ).size
            }
          </strong>
          <Boxes size={19} />
        </div>
      </div>

      {showForm && (
        <form
          className="catalog-form"
          onSubmit={submitProduct}
        >
          <div className="catalog-form-title">
            <div>
              <h3>
                {editingId
                  ? 'Edit product details'
                  : 'Add a product'}
              </h3>

              <p>
                These details will be saved to your business
                inventory.
              </p>
            </div>

            <button
              type="button"
              className="catalog-icon-button"
              onClick={closeForm}
            >
              <X size={18} />
            </button>
          </div>

          <div className="catalog-form-grid">
            <label>
              Product name *
              <input
                required
                value={form.name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    name: e.target.value,
                  })
                }
                placeholder="e.g. Tata Salt"
              />
            </label>

            <label>
              SKU *
              <input
                required
                value={form.sku}
                onChange={(e) =>
                  setForm({
                    ...form,
                    sku: e.target.value,
                  })
                }
                placeholder="e.g. SALT001"
              />
            </label>

            <label>
              Category
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value,
                  })
                }
              >
                {CATEGORIES.filter(
                  (c) => c !== 'All'
                ).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>

            <label>
              Unit
              <select
                value={form.unit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    unit: e.target.value,
                  })
                }
              >
                {[
                  'Piece',
                  'Box',
                  'Carton',
                  'Bag',
                  'Kg',
                  'Gram',
                  'Liter',
                  'Pack',
                  'Bottle',
                ].map((unit) => (
                  <option key={unit}>{unit}</option>
                ))}
              </select>
            </label>

            <label>
              Cost price (₹) *
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.costPrice}
                onChange={(e) =>
                  setForm({
                    ...form,
                    costPrice: e.target.value,
                  })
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
                  setForm({
                    ...form,
                    sellingPrice: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Current stock *
              <input
                type="number"
                min="0"
                required
                value={form.currentStock}
                onChange={(e) =>
                  setForm({
                    ...form,
                    currentStock: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Minimum stock alert *
              <input
                type="number"
                min="0"
                required
                value={form.minimumStock}
                onChange={(e) =>
                  setForm({
                    ...form,
                    minimumStock: e.target.value,
                  })
                }
              />
            </label>
          </div>

          <div className="catalog-form-actions">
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
      )}

      {error && (
        <div className="catalog-error">
          {error}

          <button
            onClick={() => setError('')}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      <div className="catalog-toolbar">
        <div className="catalog-search">
          <Search size={17} />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product name or SKU…"
          />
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
              {c}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="catalog-empty">
          Loading your product catalog…
        </div>
      ) : filtered.length === 0 ? (
        <div className="catalog-empty">
          <Package size={30} />
          <strong>No products found</strong>
          <span>
            Try a different search or add a product.
          </span>
        </div>
      ) : (
        <div className="catalog-grid">
          {filtered.map((product) => {
            const stock = Number(
              product.currentStock || 0
            );

            const min = Number(
              product.minimumStock || 0
            );

            const low = stock <= min;

            return (
              <article
                className="catalog-product-card"
                key={product._id}
              >
                <div
                  className={`catalog-product-visual ${
                    low ? 'visual-low' : ''
                  }`}
                >
                  <span className="catalog-product-emoji">
                    {CATEGORY_VISUALS[
                      product.category
                    ] || '📦'}
                  </span>

                  <span
                    className={`catalog-stock-pill ${
                      low ? 'pill-low' : 'pill-good'
                    }`}
                  >
                    {stock === 0
                      ? 'Out of stock'
                      : low
                      ? 'Low stock'
                      : 'In stock'}
                  </span>
                </div>

                <div className="catalog-product-body">
                  <div className="catalog-product-category">
                    {product.category || 'Other'}
                    <span> · </span>
                    {product.sku}
                  </div>

                  <h3>{product.name}</h3>

                  <div className="catalog-price-row">
                    <strong>
                      ₹
                      {Number(
                        product.sellingPrice || 0
                      ).toLocaleString('en-IN')}
                    </strong>

                    <span>
                      per {product.unit || 'Piece'}
                    </span>
                  </div>

                  <div className="catalog-stock-line">
                    <span>Available stock</span>

                    <strong
                      className={
                        low ? 'stock-number-low' : ''
                      }
                    >
                      {stock}
                      <small>
                        {' '}
                        {product.unit || 'Piece'}
                      </small>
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
                      className={
                        low ? 'track-low' : 'track-good'
                      }
                    />
                  </div>

                  <div className="catalog-minimum-note">
                    Minimum alert: {min}{' '}
                    {product.unit || 'Piece'}
                  </div>

                  {stockTarget === product._id ? (
                    <div className="catalog-add-stock-box">
                      <input
                        type="number"
                        min="1"
                        autoFocus
                        value={stockAmount}
                        onChange={(e) =>
                          setStockAmount(e.target.value)
                        }
                        placeholder="Qty to add"
                      />

                      <button
                        disabled={saving}
                        onClick={() => addStock(product)}
                      >
                        Confirm
                      </button>

                      <button
                        className="catalog-stock-cancel"
                        onClick={() => {
                          setStockTarget(null);
                          setStockAmount('');
                        }}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ) : (
                    <div className="catalog-card-actions">
                      <button
                        className="catalog-add-stock"
                        onClick={() => {
                          setStockTarget(product._id);
                          setStockAmount('');
                          setShowForm(false);
                        }}
                      >
                        <ArrowDownToLine size={15} />
                        Add stock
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
                        title="Delete product"
                        onClick={() =>
                          removeProduct(product)
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="catalog-footer">
        <span>
          Showing {filtered.length} of {products.length}{' '}
          products
        </span>

        <span className="catalog-live">
          <i />
          Live inventory · MongoDB
        </span>
      </div>
    </section>
  );
}