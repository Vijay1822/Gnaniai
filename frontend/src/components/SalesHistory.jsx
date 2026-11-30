import { useEffect, useMemo, useState } from 'react';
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
  Eye,
  RotateCcw,
  Download,
  Printer,
  X,
} from 'lucide-react';

import {
  getSales,
  getSalesSummary,
  returnOrCancelSale,
  getSalesReportCsvUrl,
  getCachedSales,
  getCachedBusiness,
} from '../services/api';

function SalesHistory({ business }) {
  const currentBusiness = business || getCachedBusiness();
  const shopName = currentBusiness?.businessName || currentBusiness?.storeName || 'StockSaathi Kirana Store';
  const shopAddress = currentBusiness?.address || '';
  const shopPhone = currentBusiness?.phone || '';

  const [sales, setSales] = useState(() => getCachedSales() || []);
  const [summary, setSummary] = useState(null);
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedSale, setSelectedSale] = useState(null);

  const loadSales = async () => {
    try {
      if (!sales.length) setLoading(true);
      setError('');

      const [salesData, summaryData] = await Promise.all([
        getSales({
          paymentMethod: paymentFilter,
          startDate,
          endDate,
        }),
        getSalesSummary().catch(() => null),
      ]);

      setSales(Array.isArray(salesData) ? salesData : []);
      setSummary(summaryData);
    } catch (err) {
      console.error('Sales history error:', err);
      setError(err.message || 'Unable to load sales history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSales();
    window.addEventListener('stocksaathi-data-updated', loadSales);
    return () => {
      window.removeEventListener('stocksaathi-data-updated', loadSales);
    };
  }, [paymentFilter, startDate, endDate]);

  const completedSales = useMemo(
    () => sales.filter((s) => (s.status || 'completed') === 'completed'),
    [sales]
  );

  const totalRevenue = useMemo(
    () => completedSales.reduce((total, sale) => total + sale.totalAmount, 0),
    [completedSales]
  );

  const transactionCount = completedSales.length;
  const averageBill = transactionCount ? totalRevenue / transactionCount : 0;

  const filteredSales = sales.filter((sale) => {
    const query = search.toLowerCase();
    const invoiceMatches = sale.invoiceNumber?.toLowerCase().includes(query);
    const customerMatches = sale.customerName?.toLowerCase().includes(query);
    const paymentMatches = sale.paymentMethod?.toLowerCase().includes(query);
    const itemMatches = sale.items?.some((item) =>
      item.productName?.toLowerCase().includes(query)
    );
    return invoiceMatches || customerMatches || paymentMatches || itemMatches;
  });

  const paymentTotals = useMemo(() => {
    return completedSales.reduce((totals, sale) => {
      const method = sale.paymentMethod || 'Cash';
      totals[method] = (totals[method] || 0) + sale.totalAmount;
      return totals;
    }, {});
  }, [completedSales]);

  const revenueByDay = useMemo(() => {
    const dailyTotals = {};
    completedSales.forEach((sale) => {
      const day = new Date(sale.saleDate).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
      });
      dailyTotals[day] = (dailyTotals[day] || 0) + sale.totalAmount;
    });
    return Object.entries(dailyTotals)
      .map(([date, revenue]) => ({ date, revenue }))
      .reverse()
      .slice(-7);
  }, [completedSales]);

  const formatCurrency = (value) =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    })}`;

  const handleReturnSale = async (sale) => {
    const ok = window.confirm(
      `Return / cancel bill ${sale.invoiceNumber || sale._id} (${formatCurrency(
        sale.totalAmount
      )}) and restore stock to inventory?`
    );
    if (!ok) return;

    try {
      setError('');
      setNotice('');
      const res = await returnOrCancelSale(
        sale._id,
        'returned',
        'Returned from Sales History'
      );
      setNotice(res.message);
      setSelectedSale(null);
      await loadSales();
    } catch (err) {
      setError(err.message || 'Could not process sale return.');
    }
  };

  const handleDownloadCsv = async () => {
    const url = await getSalesReportCsvUrl({ startDate, endDate });
    window.open(url, '_blank');
  };

  return (
    <section className="sales-history">
      <div className="sales-history-header">
        <div>
          <p className="section-eyebrow">BUSINESS PERFORMANCE</p>
          <h2>Sales History & Analytics</h2>
          <p className="sales-history-subtitle">
            Daily & monthly revenue, real profit, invoices, and safe returns.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button className="catalog-secondary" onClick={handleDownloadCsv}>
            <Download size={15} />
            Export CSV
          </button>
          <button className="sales-refresh-button" onClick={loadSales}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div className="pos-message success" style={{ marginBottom: '14px' }}>
          <span>{notice}</span>
        </div>
      )}

      {/* Selected Sale Detail Modal */}
      {selectedSale && (
        <div className="modal-backdrop">
          <div className="modal-card invoice-modal">
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--ss-forest-900)' }}>
                  {shopName}
                </h3>
                <span style={{ fontSize: '12.5px', color: 'var(--ss-cream-600)', fontWeight: 600 }}>
                  Bill / Invoice: {selectedSale.invoiceNumber || selectedSale._id.slice(-6)}
                </span>
              </div>
              <button
                className="catalog-icon-button"
                onClick={() => setSelectedSale(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="invoice-body">
              <div style={{ textAlign: 'center', paddingBottom: '12px', borderBottom: '1px dashed var(--ss-cream-300)', marginBottom: '12px' }}>
                <h2 style={{ margin: '0 0 2px', fontSize: '20px', fontWeight: 800, color: 'var(--ss-forest-900)' }}>{shopName}</h2>
                {shopAddress && <div style={{ fontSize: '12px', color: 'var(--ss-cream-600)' }}>{shopAddress}</div>}
                {shopPhone && <div style={{ fontSize: '12px', color: 'var(--ss-cream-600)' }}>Ph: {shopPhone}</div>}
                <div style={{ marginTop: '6px', display: 'inline-block', padding: '3px 10px', borderRadius: '6px', background: 'var(--ss-cream-200)', fontSize: '12px', fontWeight: 700, color: 'var(--ss-forest-800)' }}>
                  Retail Bill / Tax Invoice: {selectedSale.invoiceNumber || selectedSale._id.slice(-6)}
                </div>
              </div>
              <div className="invoice-meta">
                <div>
                  <strong>Customer:</strong> {selectedSale.customerName}
                </div>
                <div>
                  <strong>Status:</strong>{' '}
                  {(selectedSale.status || 'completed').toUpperCase()}
                </div>
                <div>
                  <strong>Date:</strong>{' '}
                  {new Date(selectedSale.saleDate).toLocaleString('en-IN')}
                </div>
                <div>
                  <strong>Payment:</strong> {selectedSale.paymentMethod}
                </div>
              </div>
              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Price</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedSale.items?.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.productName}</td>
                      <td>
                        {item.quantity} {item.unit || ''}
                      </td>
                      <td>₹{item.price}</td>
                      <td>{formatCurrency(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="invoice-totals">
                {selectedSale.discountAmount > 0 && (
                  <div>
                    <span>Discount</span>
                    <span>−{formatCurrency(selectedSale.discountAmount)}</span>
                  </div>
                )}
                <div className="invoice-grand">
                  <strong>Total</strong>
                  <strong>{formatCurrency(selectedSale.totalAmount)}</strong>
                </div>
              </div>
            </div>
            <div className="catalog-form-actions">
              {(selectedSale.status || 'completed') === 'completed' && (
                <button
                  className="catalog-secondary danger-text"
                  onClick={() => handleReturnSale(selectedSale)}
                >
                  <RotateCcw size={15} /> Return & Restore Stock
                </button>
              )}
              <button
                className="catalog-secondary"
                onClick={() => window.print()}
              >
                <Printer size={15} /> Print
              </button>
              <button
                className="catalog-primary"
                onClick={() => setSelectedSale(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Metrics */}
      <div className="sales-metrics-grid">
        <div className="sales-metric-card">
          <div className="sales-metric-icon">
            <IndianRupee size={20} />
          </div>
          <p>Today's Revenue</p>
          <h3>{formatCurrency(summary?.todayRevenue ?? totalRevenue)}</h3>
          <span>{summary?.todayBills ?? 0} bills today</span>
        </div>

        <div className="sales-metric-card">
          <div className="sales-metric-icon">
            <TrendingUp size={20} />
          </div>
          <p>Monthly Revenue & Profit</p>
          <h3>{formatCurrency(summary?.monthRevenue ?? totalRevenue)}</h3>
          <span>
            {summary?.monthProfitHasCostData
              ? `Est. profit: ${formatCurrency(summary.monthProfit)}`
              : 'Cost data unavailable for some bills'}
          </span>
        </div>

        <div className="sales-metric-card">
          <div className="sales-metric-icon">
            <Receipt size={20} />
          </div>
          <p>Average Bill Value</p>
          <h3>{formatCurrency(averageBill)}</h3>
          <span>Across {transactionCount} completed bills</span>
        </div>

        <div className="sales-metric-card">
          <div className="sales-metric-icon">
            <CreditCard size={20} />
          </div>
          <p>UPI Revenue</p>
          <h3>{formatCurrency(paymentTotals.UPI || 0)}</h3>
          <span>Digital collections</span>
        </div>
      </div>

      {/* Revenue Trend */}
      <div className="sales-revenue-chart-card">
        <div className="sales-chart-heading">
          <div>
            <h3>Revenue Trend</h3>
            <p>Daily completed sales revenue</p>
          </div>
          <TrendingUp size={20} />
        </div>

        {revenueByDay.length === 0 ? (
          <div className="sales-chart-empty">
            <TrendingUp size={28} />
            <p>No completed sales data available yet.</p>
          </div>
        ) : (
          <div className="sales-revenue-bars">
            {revenueByDay.map((entry) => {
              const maxRevenue = Math.max(
                ...revenueByDay.map((day) => day.revenue),
                1
              );
              const height = Math.max((entry.revenue / maxRevenue) * 100, 5);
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
                  <span className="sales-revenue-bar-date">{entry.date}</span>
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
          <p>Completed revenue grouped by payment method</p>
        </div>

        <div className="sales-payment-method-grid">
          {['Cash', 'UPI', 'Card', 'Credit'].map((method) => (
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
            <p>Inspect bills, print receipts, or process returns.</p>
          </div>
        </div>

        <div className="sales-filters">
          <div className="sales-history-search">
            <Search size={17} />
            <input
              placeholder="Search invoice, customer, product..."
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
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Date & Time</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredSales.map((sale) => {
                  const status = sale.status || 'completed';
                  return (
                    <tr key={sale._id}>
                      <td>
                        <strong>
                          {sale.invoiceNumber || sale._id.slice(-6)}
                        </strong>
                      </td>
                      <td>{sale.customerName || 'Walk-in Customer'}</td>
                      <td>
                        {new Date(sale.saleDate).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td>
                        <span className="sales-payment-badge">
                          {sale.paymentMethod}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`pill-badge ${
                            status === 'completed' ? 'good' : 'danger'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td>
                        <strong>{formatCurrency(sale.totalAmount)}</strong>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            className="catalog-secondary"
                            style={{ padding: '5px 10px', fontSize: '11px' }}
                            onClick={() => setSelectedSale(sale)}
                          >
                            <Eye size={13} /> View
                          </button>
                          {status === 'completed' && (
                            <button
                              className="catalog-secondary"
                              style={{ padding: '5px 10px', fontSize: '11px' }}
                              onClick={() => handleReturnSale(sale)}
                            >
                              <RotateCcw size={13} /> Return
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default SalesHistory;
