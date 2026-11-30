import { useEffect, useState } from 'react';
import {
  getProducts,
  getInventoryAlerts,
  createPurchaseOrder,
  getCachedProducts,
} from '../services/api';
import {
  getLowStockItems,
  getInventoryValue,
  getPotentialRevenue,
  getReorderQuantity,
} from '../services/inventoryUtils';
import {
  AlertTriangle,
  Package,
  IndianRupee,
  ShoppingCart,
  Clock,
  CheckCircle2,
  Truck,
} from 'lucide-react';

function StockIntelligence({ onNavigate }) {
  const [products, setProducts] = useState(() => getCachedProducts() || []);
  const [alerts, setAlerts] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [creatingPoFor, setCreatingPoFor] = useState(null);

  const loadData = async () => {
    try {
      if (!products.length) setLoading(true);
      const [prodsRes, alertsRes] = await Promise.allSettled([
        getProducts(),
        getInventoryAlerts(),
      ]);
      setProducts(prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value) ? prodsRes.value : []);
      setAlerts(alertsRes.status === 'fulfilled' ? alertsRes.value : null);
    } catch (err) {
      console.warn('Failed to load stock intelligence:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    window.addEventListener('inventory-updated', loadData);
    window.addEventListener('stocksaathi-data-updated', loadData);
    return () => {
      window.removeEventListener('inventory-updated', loadData);
      window.removeEventListener('stocksaathi-data-updated', loadData);
    };
  }, []);

  const handleQuickCreatePO = async (product) => {
    const qty = getReorderQuantity(product);
    if (qty <= 0) return;

    try {
      setCreatingPoFor(product._id);
      setStatusMsg('');
      setError('');
      const po = await createPurchaseOrder({
        supplierId: product.supplierId?._id || product.supplierId || null,
        items: [
          {
            productId: product._id,
            orderedQty: qty,
            unit: product.unit,
          },
        ],
        status: 'Ordered',
        notes: 'Created from Stock Intelligence reorder alert',
        source: 'reorder_suggestion',
      });
      setStatusMsg(
        `Created ${po.orderNumber} for ${qty} ${product.unit} of ${product.name} (${po.supplierName}).`
      );
    } catch (err) {
      setError(err.message || 'Could not create purchase order.');
    } finally {
      setCreatingPoFor(null);
    }
  };

  if (loading) {
    return (
      <section className="stock-intelligence">Loading stock intelligence...</section>
    );
  }
  if (error && !products.length) {
    return <section className="stock-intelligence">{error}</section>;
  }

  const lowStockItems = getLowStockItems(products);
  const inventoryValue = getInventoryValue(products);
  const potentialRevenue = getPotentialRevenue(products);
  const expired = alerts?.expired || [];
  const nearExpiry = alerts?.nearExpiry || [];

  return (
    <section className="stock-intelligence">
      <div className="stock-intelligence-header">
        <div>
          <span className="inventory-eyebrow">SMART INVENTORY ANALYTICS</span>
          <h2>Stock & Expiry Intelligence</h2>
          <p>
            Low stock, out-of-stock, expiry alerts, and 1-click replenishment
            orders.
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="pos-message success" style={{ marginBottom: '16px' }}>
          <CheckCircle2 size={18} />
          <span>{statusMsg}</span>
          {onNavigate && (
            <button
              className="text-action"
              style={{ marginLeft: 'auto' }}
              onClick={() => onNavigate('Suppliers & Procurement')}
            >
              View PO →
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="pos-message error" style={{ marginBottom: '16px' }}>
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="stock-intelligence-metrics">
        <div className="stock-intelligence-metric">
          <div className="stock-metric-icon">
            <Package size={18} />
          </div>
          <span>Total Active Products</span>
          <strong>{products.length}</strong>
        </div>

        <div className="stock-intelligence-metric">
          <div className="stock-metric-icon warning-icon">
            <AlertTriangle size={18} />
          </div>
          <span>Low / Out of Stock</span>
          <strong>{lowStockItems.length}</strong>
        </div>

        <div className="stock-intelligence-metric">
          <div className="stock-metric-icon">
            <IndianRupee size={18} />
          </div>
          <span>Inventory Cost Value</span>
          <strong>₹{inventoryValue.toLocaleString('en-IN')}</strong>
        </div>

        <div className="stock-intelligence-metric">
          <div className="stock-metric-icon">
            <ShoppingCart size={18} />
          </div>
          <span>Potential Sales Value</span>
          <strong>₹{potentialRevenue.toLocaleString('en-IN')}</strong>
        </div>
      </div>

      <div className="stock-alert-card">
        <div className="stock-alert-heading">
          <AlertTriangle size={18} />
          <div>
            <h3>Reorder Recommendations</h3>
            <p>
              Products at or below minimum stock. Raise a purchase order in one
              click.
            </p>
          </div>
        </div>

        {lowStockItems.length === 0 ? (
          <div className="stock-empty">
            All products are above their minimum stock levels.
          </div>
        ) : (
          <div className="stock-recommendation-list">
            {lowStockItems.map((product) => (
              <div className="stock-recommendation" key={product._id}>
                <div className="stock-recommendation-product">
                  <div className="inventory-product-icon">
                    {product.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <strong>
                      {product.name}{' '}
                      {product.currentStock <= 0 && (
                        <span className="pill-badge danger">OUT OF STOCK</span>
                      )}
                    </strong>
                    <span>
                      Current: {product.currentStock} {product.unit} · Minimum:{' '}
                      {product.minimumStock} {product.unit}
                    </span>
                  </div>
                </div>

                <div className="stock-reorder-actions">
                  <div className="stock-reorder">
                    <span>Suggested reorder</span>
                    <strong>
                      {getReorderQuantity(product)} {product.unit}
                    </strong>
                  </div>
                  <button
                    className="catalog-add-stock"
                    disabled={creatingPoFor === product._id}
                    onClick={() => handleQuickCreatePO(product)}
                  >
                    <Truck size={14} />
                    {creatingPoFor === product._id ? 'Ordering…' : 'Create PO'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {(expired.length > 0 || nearExpiry.length > 0) && (
        <div className="stock-alert-card" style={{ marginTop: '18px' }}>
          <div className="stock-alert-heading">
            <Clock size={18} />
            <div>
              <h3>Expiry & Near-Expiry Alerts</h3>
              <p>
                Expired products and items expiring within{' '}
                {alerts?.expiryAlertDays || 30} days.
              </p>
            </div>
          </div>

          <div className="stock-recommendation-list">
            {[...expired, ...nearExpiry].map((product) => {
              const isExp = new Date(product.expiryDate) < new Date().setHours(0, 0, 0, 0);
              return (
                <div className="stock-recommendation" key={product._id}>
                  <div className="stock-recommendation-product">
                    <div className="inventory-product-icon">
                      {product.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <strong>
                        {product.name}{' '}
                        <span
                          className={`pill-badge ${isExp ? 'danger' : 'warning'}`}
                        >
                          {isExp ? 'EXPIRED' : 'EXPIRING SOON'}
                        </span>
                      </strong>
                      <span>
                        Stock: {product.currentStock} {product.unit} · Expiry:{' '}
                        {new Date(product.expiryDate).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export default StockIntelligence;
