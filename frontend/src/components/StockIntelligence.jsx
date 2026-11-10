
import { useEffect, useState } from 'react';
import { getProducts } from '../services/api';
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
} from 'lucide-react';

function StockIntelligence() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

 
useEffect(() => {
  const loadProducts = async () => {
    try {
      setLoading(true);

      const data = await getProducts();
      setProducts(data);
    } catch (error) {
      console.error("Failed to load stock intelligence:", error);
      setError("Unable to load inventory analytics.");
    } finally {
      setLoading(false);
    }
  };

  // Load data when component first mounts
  loadProducts();

  // Reload whenever inventory changes
  window.addEventListener("inventory-updated", loadProducts);

  // Remove listener when component unmounts
  return () => {
    window.removeEventListener("inventory-updated", loadProducts);
  };
}, []);


  if (loading) return <section className="stock-intelligence">Loading stock intelligence...</section>;
  if (error) return <section className="stock-intelligence">{error}</section>;

  const lowStockItems = getLowStockItems(products);
  const inventoryValue = getInventoryValue(products);
  const potentialRevenue = getPotentialRevenue(products);

  return (
    <section className="stock-intelligence">
      <div className="stock-intelligence-header">
        <div>
          <span className="inventory-eyebrow">SMART INVENTORY ANALYTICS</span>
          <h2>Stock Intelligence</h2>
          <p>Understand what needs attention in your inventory.</p>
        </div>
      </div>

      <div className="stock-intelligence-metrics">
        <div className="stock-intelligence-metric">
          <div className="stock-metric-icon">
            <Package size={18} />
          </div>
          <span>Total Products</span>
          <strong>{products.length}</strong>
        </div>

        <div className="stock-intelligence-metric">
          <div className="stock-metric-icon warning-icon">
            <AlertTriangle size={18} />
          </div>
          <span>Low Stock Items</span>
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
            <h3>Restock Recommendations</h3>
            <p>Products at or below their minimum stock level.</p>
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
                    <strong>{product.name}</strong>
                    <span>
                      Current: {product.currentStock} {product.unit} · Minimum: {product.minimumStock}
                    </span>
                  </div>
                </div>

                <div className="stock-reorder">
                  <span>Suggested reorder</span>
                  <strong>
                    {getReorderQuantity(product)} {product.unit}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default StockIntelligence;
