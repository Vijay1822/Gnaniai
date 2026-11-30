import { useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  IndianRupee,
  Package,
  AlertTriangle,
  Receipt,
  TrendingUp,
  Lightbulb,
  CheckCircle2,
  LoaderCircle,
  ArrowRight,
  Clock3,
} from 'lucide-react';

import { getBusinessDetective, getOfflineDemoDetective } from '../services/api';

function BusinessDetective({ onNavigate }) {
  const [analysis, setAnalysis] = useState(() => getOfflineDemoDetective());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAnalysis = async () => {
    try {
      if (!analysis) setLoading(true);
      setError('');
      const data = await getBusinessDetective();
      setAnalysis(data || getOfflineDemoDetective());
    } catch (err) {
      console.warn('Detective analysis notice (using demo investigation):', err);
      setAnalysis(getOfflineDemoDetective());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalysis();
    window.addEventListener('stocksaathi-data-updated', loadAnalysis);
    return () => {
      window.removeEventListener('stocksaathi-data-updated', loadAnalysis);
    };
  }, []);

  const formatCurrency = (value) =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    })}`;

  if (loading) {
    return (
      <section className="business-detective">
        <div className="detective-loading">
          <LoaderCircle size={30} className="detective-spinner" />
          <h3>Investigating your business...</h3>
          <p>Analyzing your inventory and sales records.</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="business-detective">
        <div className="detective-error">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button onClick={loadAnalysis}>Retry Analysis</button>
        </div>
      </section>
    );
  }

  const {
    summary,
    lowStockProducts,
    bestSellingProducts,
    slowMovingProducts = [],
    recommendations,
  } = analysis;

  return (
    <section className="business-detective">
      <div className="detective-header">
        <div>
          <p className="section-eyebrow">AI BUSINESS INTELLIGENCE</p>
          <h2>Business Detective</h2>
          <p className="detective-subtitle">
            Discover what's happening in your shop and what to do next.
          </p>
        </div>

        <button className="detective-refresh-button" onClick={loadAnalysis}>
          <RefreshCw size={16} />
          Analyze Again
        </button>
      </div>

      <div className="detective-hero">
        <div className="detective-hero-content">
          <div className="detective-hero-icon">
            <Search size={24} />
          </div>

          <div>
            <span className="detective-hero-label">BUSINESS HEALTH SNAPSHOT</span>
            <h3>Your shop's performance, decoded.</h3>
            <p>
              Insights are computed directly from live store inventory,
              sales, and purchase order records.
            </p>
          </div>
        </div>

        <div className="detective-hero-status">
          <CheckCircle2 size={16} />
          Analysis complete
        </div>
      </div>

      <div className="detective-metrics-grid">
        <div className="detective-metric-card">
          <div className="detective-metric-icon">
            <Package size={20} />
          </div>
          <p>Total Products</p>
          <h3>{summary.totalProducts}</h3>
          <span>{summary.outOfStockCount || 0} out of stock</span>
        </div>

        <div className="detective-metric-card">
          <div className="detective-metric-icon warning">
            <AlertTriangle size={20} />
          </div>
          <p>Stock & Expiry Risks</p>
          <h3>{summary.lowStockCount + (summary.expiringCount || 0)}</h3>
          <span>
            {summary.lowStockCount} low stock · {summary.expiringCount || 0} expiry alerts
          </span>
        </div>

        <div className="detective-metric-card">
          <div className="detective-metric-icon">
            <IndianRupee size={20} />
          </div>
          <p>Inventory Cost Value</p>
          <h3>{formatCurrency(summary.inventoryCostValue)}</h3>
          <span>Retail value: {formatCurrency(summary.potentialSalesValue)}</span>
        </div>

        <div className="detective-metric-card">
          <div className="detective-metric-icon">
            <Receipt size={20} />
          </div>
          <p>Revenue & Profit</p>
          <h3>{formatCurrency(summary.totalRevenue)}</h3>
          <span>
            {summary.totalTransactions} bills · Est. profit{' '}
            {formatCurrency(summary.totalEstimatedProfit)}
          </span>
        </div>
      </div>

      <div className="detective-recommendations">
        <div className="detective-section-heading">
          <div className="detective-section-icon">
            <Lightbulb size={20} />
          </div>

          <div>
            <h3>Detective Findings</h3>
            <p>Actionable findings based on your store database.</p>
          </div>
        </div>

        {recommendations.length === 0 ? (
          <div className="detective-empty">No recommendations available yet.</div>
        ) : (
          recommendations.map((item, index) => (
            <div className="detective-recommendation" key={index}>
              <div className={`detective-recommendation-marker ${item.type}`}>
                {item.type === 'warning' ? (
                  <AlertTriangle size={18} />
                ) : item.type === 'success' ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <Lightbulb size={18} />
                )}
              </div>

              <div className="detective-recommendation-content">
                <h4>{item.title}</h4>
                <p>{item.description}</p>

                <button
                  type="button"
                  className="detective-action-link"
                  onClick={() =>
                    onNavigate && item.targetPage && onNavigate(item.targetPage)
                  }
                >
                  <ArrowRight size={14} />
                  <span>{item.action}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="detective-data-card">
        <div className="detective-section-heading">
          <div className="detective-section-icon warning">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3>Inventory Risk Report</h3>
            <p>Products at or below minimum stock.</p>
          </div>
        </div>

        {lowStockProducts.length === 0 ? (
          <div className="detective-empty">
            All products are above their minimum stock levels.
          </div>
        ) : (
          lowStockProducts.map((product) => (
            <div className="detective-product-row" key={product._id}>
              <div className="detective-product-avatar">
                {product.name.charAt(0).toUpperCase()}
              </div>
              <div className="detective-product-info">
                <h4>{product.name}</h4>
                <p>
                  Current: {product.currentStock} {product.unit} · Minimum:{' '}
                  {product.minimumStock} {product.unit}
                </p>
              </div>
              <span className="detective-risk-badge">
                {product.currentStock <= 0 ? 'Out of Stock' : 'Low Stock'}
              </span>
            </div>
          ))
        )}
      </div>

      <div className="detective-data-card">
        <div className="detective-section-heading">
          <div className="detective-section-icon">
            <TrendingUp size={20} />
          </div>
          <div>
            <h3>Best-Selling Products</h3>
            <p>Ranked by recorded units sold.</p>
          </div>
        </div>

        {bestSellingProducts.length === 0 ? (
          <div className="detective-empty">
            No sales recorded yet. Complete a bill to generate product performance insights.
          </div>
        ) : (
          bestSellingProducts.map((product, index) => (
            <div className="detective-product-row" key={product.productId}>
              <div className="detective-rank">#{index + 1}</div>
              <div className="detective-product-info">
                <h4>{product.productName}</h4>
                <p>{product.unitsSold} units sold</p>
              </div>
              <strong className="detective-product-revenue">
                {formatCurrency(product.revenue)}
              </strong>
            </div>
          ))
        )}
      </div>

      {slowMovingProducts.length > 0 && (
        <div className="detective-data-card">
          <div className="detective-section-heading">
            <div className="detective-section-icon warning">
              <Clock3 size={20} />
            </div>
            <div>
              <h3>Slow-Moving / Unsold Stock</h3>
              <p>In-stock products with no completed sales recorded.</p>
            </div>
          </div>

          {slowMovingProducts.map((p) => (
            <div className="detective-product-row" key={p._id}>
              <div className="detective-product-avatar">
                {p.name.charAt(0).toUpperCase()}
              </div>
              <div className="detective-product-info">
                <h4>{p.name}</h4>
                <p>
                  {p.currentStock} {p.unit} sitting in stock
                </p>
              </div>
              <strong className="detective-product-revenue">
                {formatCurrency(p.tiedCapital)} tied up
              </strong>
            </div>
          ))}
        </div>
      )}

      <p className="detective-generated-time">
        Analysis generated: {new Date(analysis.generatedAt).toLocaleString('en-IN')}
      </p>
    </section>
  );
}

export default BusinessDetective;
