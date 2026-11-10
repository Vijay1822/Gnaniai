
import { useEffect, useState } from "react";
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
} from "lucide-react";

import { getBusinessDetective } from "../services/api";

function BusinessDetective() {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalysis = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getBusinessDetective();
      setAnalysis(data);
    } catch (err) {
      console.error("Detective analysis error:", err);
      setError(err.message || "Unable to analyze your business.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalysis();
  }, []);

  const formatCurrency = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN", {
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

  const { summary, lowStockProducts, bestSellingProducts, recommendations } =
    analysis;

  return (
    <section className="business-detective">
      {/* Header */}
      <div className="detective-header">
        <div>
          <p className="section-eyebrow">AI BUSINESS INTELLIGENCE</p>
          <h2>Business Detective</h2>
          <p className="detective-subtitle">
            Discover what's happening in your shop and what to do next.
          </p>
        </div>

        <button
          className="detective-refresh-button"
          onClick={loadAnalysis}
        >
          <RefreshCw size={16} />
          Analyze Again
        </button>
      </div>

      {/* Hero */}
      <div className="detective-hero">
        <div className="detective-hero-content">
          <div className="detective-hero-icon">
            <Search size={24} />
          </div>

          <div>
            <span className="detective-hero-label">
              BUSINESS HEALTH SNAPSHOT
            </span>
            <h3>Your shop's performance, decoded.</h3>
            <p>
              Insights are generated from your recorded inventory and
              sales data.
            </p>
          </div>
        </div>

        <div className="detective-hero-status">
          <CheckCircle2 size={16} />
          Analysis complete
        </div>
      </div>

      {/* Summary Cards */}
      <div className="detective-metrics-grid">
        <div className="detective-metric-card">
          <div className="detective-metric-icon">
            <Package size={20} />
          </div>
          <p>Total Products</p>
          <h3>{summary.totalProducts}</h3>
          <span>Products in inventory</span>
        </div>

        <div className="detective-metric-card">
          <div className="detective-metric-icon warning">
            <AlertTriangle size={20} />
          </div>
          <p>Stock Risks</p>
          <h3>{summary.lowStockCount}</h3>
          <span>Products needing attention</span>
        </div>

        <div className="detective-metric-card">
          <div className="detective-metric-icon">
            <IndianRupee size={20} />
          </div>
          <p>Inventory Investment</p>
          <h3>{formatCurrency(summary.inventoryCostValue)}</h3>
          <span>Inventory value at cost</span>
        </div>

        <div className="detective-metric-card">
          <div className="detective-metric-icon">
            <Receipt size={20} />
          </div>
          <p>Total Revenue</p>
          <h3>{formatCurrency(summary.totalRevenue)}</h3>
          <span>{summary.totalTransactions} recorded bills</span>
        </div>
      </div>

      {/* Recommendations */}
      <div className="detective-recommendations">
        <div className="detective-section-heading">
          <div className="detective-section-icon">
            <Lightbulb size={20} />
          </div>

          <div>
            <h3>Detective Findings</h3>
            <p>Actions based on your business records.</p>
          </div>
        </div>

        {recommendations.length === 0 ? (
          <div className="detective-empty">
            No recommendations available yet.
          </div>
        ) : (
          recommendations.map((item, index) => (
            <div className="detective-recommendation" key={index}>
              <div
                className={`detective-recommendation-marker ${item.type}`}
              >
                {item.type === "warning" ? (
                  <AlertTriangle size={18} />
                ) : item.type === "success" ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <Lightbulb size={18} />
                )}
              </div>

              <div className="detective-recommendation-content">
                <h4>{item.title}</h4>
                <p>{item.description}</p>

                <div className="detective-action">
                  <ArrowRight size={14} />
                  <span>{item.action}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Low Stock */}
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
                  Current: {product.currentStock} {product.unit} · Minimum:{" "}
                  {product.minimumStock} {product.unit}
                </p>
              </div>

              <span className="detective-risk-badge">Low Stock</span>
            </div>
          ))
        )}
      </div>

      {/* Best Sellers */}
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
            No sales recorded yet. Complete a bill to generate product
            performance insights.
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

      <p className="detective-generated-time">
        Analysis generated:{" "}
        {new Date(analysis.generatedAt).toLocaleString("en-IN")}
      </p>
    </section>
  );
}

export default BusinessDetective;
