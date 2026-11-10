
import { useEffect, useMemo, useState } from "react";
import {
  Receipt,
  IndianRupee,
  TrendingUp,
  CreditCard,
  Search,
  RefreshCw,
  CalendarDays,
  Banknote,
  LoaderCircle,
} from "lucide-react";

import { getSales } from "../services/api";

function SalesHistory() {
  const [sales, setSales] = useState([]);
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSales = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getSales({
        paymentMethod: paymentFilter,
        startDate,
        endDate,
      });

      setSales(data);
    } catch (err) {
      console.error("Sales history error:", err);
      setError(err.message || "Unable to load sales history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSales();
  }, [paymentFilter, startDate, endDate]);

  const totalRevenue = useMemo(
    () => sales.reduce((total, sale) => total + sale.totalAmount, 0),
    [sales]
  );

  const transactionCount = sales.length;

  const averageBill = transactionCount
    ? totalRevenue / transactionCount
    : 0;

  const filteredSales = sales.filter((sale) => {
    const query = search.toLowerCase();

    const customerMatches = sale.customerName
      ?.toLowerCase()
      .includes(query);

    const paymentMatches = sale.paymentMethod
      ?.toLowerCase()
      .includes(query);

    const itemMatches = sale.items?.some((item) =>
      item.productName?.toLowerCase().includes(query)
    );

    return customerMatches || paymentMatches || itemMatches;
  });

  const paymentTotals = useMemo(() => {
    return sales.reduce((totals, sale) => {
      const method = sale.paymentMethod || "Cash";

      totals[method] = (totals[method] || 0) + sale.totalAmount;

      return totals;
    }, {});
  }, [sales]);

  const revenueByDay = useMemo(() => {
    const dailyTotals = {};

    sales.forEach((sale) => {
      const day = new Date(sale.saleDate).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
      });

      dailyTotals[day] = (dailyTotals[day] || 0) + sale.totalAmount;
    });

    return Object.entries(dailyTotals)
      .map(([date, revenue]) => ({ date, revenue }))
      .reverse()
      .slice(-7);
  }, [sales]);

  const formatCurrency = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;

  return (
    <section className="sales-history">
      <div className="sales-history-header">
        <div>
          <p className="section-eyebrow">BUSINESS PERFORMANCE</p>
          <h2>Sales History & Analytics</h2>
          <p className="sales-history-subtitle">
            Understand revenue, payments, and customer transactions.
          </p>
        </div>

        <button className="sales-refresh-button" onClick={loadSales}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Metrics */}
      <div className="sales-metrics-grid">
        <div className="sales-metric-card">
          <div className="sales-metric-icon">
            <IndianRupee size={20} />
          </div>
          <p>Total Revenue</p>
          <h3>{formatCurrency(totalRevenue)}</h3>
          <span>Revenue from filtered transactions</span>
        </div>

        <div className="sales-metric-card">
          <div className="sales-metric-icon">
            <Receipt size={20} />
          </div>
          <p>Total Transactions</p>
          <h3>{transactionCount}</h3>
          <span>Completed bills</span>
        </div>

        <div className="sales-metric-card">
          <div className="sales-metric-icon">
            <TrendingUp size={20} />
          </div>
          <p>Average Bill Value</p>
          <h3>{formatCurrency(averageBill)}</h3>
          <span>Revenue per transaction</span>
        </div>

        <div className="sales-metric-card">
          <div className="sales-metric-icon">
            <CreditCard size={20} />
          </div>
          <p>UPI Revenue</p>
          <h3>{formatCurrency(paymentTotals.UPI || 0)}</h3>
          <span>Revenue paid through UPI</span>
        </div>
      </div>

      {/* Revenue Trend */}
      <div className="sales-revenue-chart-card">
        <div className="sales-chart-heading">
          <div>
            <h3>Revenue Trend</h3>
            <p>Daily revenue based on selected date range</p>
          </div>
          <TrendingUp size={20} />
        </div>

        {revenueByDay.length === 0 ? (
          <div className="sales-chart-empty">
            <TrendingUp size={28} />
            <p>No revenue data available yet.</p>
          </div>
        ) : (
          <div className="sales-revenue-bars">
            {revenueByDay.map((entry) => {
              const maxRevenue = Math.max(
                ...revenueByDay.map((day) => day.revenue),
                1
              );

              const height = Math.max(
                (entry.revenue / maxRevenue) * 100,
                5
              );

              return (
                <div className="sales-revenue-bar-column" key={entry.date}>
                  <span className="sales-revenue-bar-value">
                    {formatCurrency(entry.revenue)}
                  </span>

                  <div className="sales-revenue-bar-track">
                    <div
                      className="sales-revenue-bar"
                      style={{ height: `${height}%` }}
                      title={formatCurrency(entry.revenue)}
                    />
                  </div>

                  <span className="sales-revenue-bar-date">
                    {entry.date}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payment Breakdown */}
      <div className="sales-payment-breakdown">
        <div className="sales-payment-breakdown-heading">
          <h3>Payment Breakdown</h3>
          <p>Revenue grouped by payment method</p>
        </div>

        <div className="sales-payment-method-grid">
          {["Cash", "UPI", "Card", "Credit"].map((method) => (
            <div className="sales-payment-method-card" key={method}>
              <div className="sales-payment-method-icon">
                <Banknote size={18} />
              </div>
              <span>{method}</span>
              <strong>{formatCurrency(paymentTotals[method] || 0)}</strong>
            </div>
          ))}
        </div>
      </div>

      {/* Transaction History */}
      <div className="sales-transactions-card">
        <div className="sales-transactions-heading">
          <div>
            <h3>Transaction History</h3>
            <p>Review all completed bills.</p>
          </div>
        </div>

        <div className="sales-filters">
          <div className="sales-history-search">
            <Search size={17} />
            <input
              placeholder="Search customer, product, or payment..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={paymentFilter}
            onChange={(event) => setPaymentFilter(event.target.value)}
          >
            <option value="All">All Payments</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Card">Card</option>
            <option value="Credit">Credit</option>
          </select>

          <div className="sales-date-filter">
            <CalendarDays size={16} />
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              aria-label="Start date"
            />
          </div>

          <div className="sales-date-filter">
            <CalendarDays size={16} />
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              aria-label="End date"
            />
          </div>
        </div>

        {loading ? (
          <div className="sales-history-loading">
            <LoaderCircle size={24} className="sales-history-spinner" />
            <p>Loading transactions...</p>
          </div>
        ) : error ? (
          <div className="sales-history-error">{error}</div>
        ) : filteredSales.length === 0 ? (
          <div className="sales-history-empty">
            <Receipt size={30} />
            <h4>No transactions found</h4>
            <p>Completed sales will appear here.</p>
          </div>
        ) : (
          <div className="sales-table-wrapper">
            <table className="sales-history-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Date & Time</th>
                  <th>Items</th>
                  <th>Payment</th>
                  <th>Total</th>
                </tr>
              </thead>

              <tbody>
                {filteredSales.map((sale) => (
                  <tr key={sale._id}>
                    <td>
                      <strong>
                        {sale.customerName || "Walk-in Customer"}
                      </strong>
                    </td>

                    <td>
                      {new Date(sale.saleDate).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </td>

                    <td>
                      {sale.items?.reduce(
                        (total, item) => total + item.quantity,
                        0
                      )}
                    </td>

                    <td>
                      <span className="sales-payment-badge">
                        {sale.paymentMethod}
                      </span>
                    </td>

                    <td>
                      <strong>{formatCurrency(sale.totalAmount)}</strong>
                    </td>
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

export default SalesHistory;
