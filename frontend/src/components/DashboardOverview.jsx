import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  TrendingUp,
  ShoppingCart,
  Package,
  Wallet,
  Truck,
  AlertTriangle,
  Clock,
  ArrowRight,
  Plus,
  RefreshCw,
  Search,
  ScanBarcode,
  Mic,
  Calendar,
  CheckCircle2,
  Banknote,
  QrCode,
  Users,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import MetricCard from './ui/MetricCard';
import { useLanguage } from '../context/LanguageContext';

export default function DashboardOverview({
  business,
  dashboardData,
  dashLoading,
  period,
  setPeriod,
  onRefresh,
  onNavigate,
  onOpenVoice,
}) {
  const { t } = useLanguage();
  const [copilotSearch, setCopilotSearch] = useState('');

  const rawAnalytics = dashboardData?.analytics || {};
  const analytics = {
    totalSalesRevenue:
      rawAnalytics.totalSalesRevenue ??
      rawAnalytics.periodRevenueTotal ??
      rawAnalytics.totalRevenue ??
      0,
    totalTransactionsCount:
      rawAnalytics.totalTransactionsCount ??
      rawAnalytics.totalTransactions ??
      0,
    totalProfitEstimate:
      rawAnalytics.totalProfitEstimate ??
      rawAnalytics.totalProfit ??
      rawAnalytics.periodProfit ??
      0,
    cashCollections:
      rawAnalytics.cashCollections ??
      rawAnalytics.allTimeCashCollections ??
      0,
    upiCollections:
      rawAnalytics.upiCollections ??
      rawAnalytics.allTimeUpiCollections ??
      0,
    creditSalesTotal:
      rawAnalytics.creditSalesTotal ??
      rawAnalytics.allTimeCreditSalesTotal ??
      0,
    totalProducts: rawAnalytics.totalProducts ?? 0,
    totalInventoryCostValue:
      rawAnalytics.totalInventoryCostValue ??
      rawAnalytics.inventoryValue ??
      0,
    totalInventorySalesValue: rawAnalytics.totalInventorySalesValue ?? 0,
    lowStockCount: rawAnalytics.lowStockCount ?? 0,
    outOfStockCount: rawAnalytics.outOfStockCount ?? 0,
    pendingPurchaseOrdersCount: rawAnalytics.pendingPurchaseOrdersCount ?? 0,
    allTimeRevenue: rawAnalytics.allTimeRevenue ?? rawAnalytics.totalRevenue ?? 0,
    allTimeTransactions: rawAnalytics.allTimeTransactions ?? rawAnalytics.totalTransactions ?? 0,
  };

  const revenueSeries = (dashboardData?.revenueSeries || []).map((pt) => ({
    ...pt,
    label: pt.label || pt.day || '',
    revenue: pt.revenue ?? pt.sales ?? 0,
    sales: pt.sales ?? pt.revenue ?? 0,
  }));
  const recentTransactions =
    dashboardData?.recentTransactions ||
    dashboardData?.recentSales ||
    [];
  const lowStockProducts = dashboardData?.lowStockProducts || [];
  const nearExpiryProducts =
    dashboardData?.nearExpiryProducts ||
    dashboardData?.expiringProducts ||
    [];
  const topInsight = dashboardData?.topInsight;

  // Payment Breakdown data for PieChart
  const paymentData = [
    { name: 'Cash', value: analytics.cashCollections || 0, color: '#173D30' },
    { name: 'UPI QR', value: analytics.upiCollections || 0, color: '#C6A76A' },
    { name: 'Khata Credit', value: analytics.creditSalesTotal || 0, color: '#D97706' },
  ].filter((p) => p.value > 0);

  // Time & Greeting
  const hr = new Date().getHours();
  const greeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="ss-page-layout">
      {/* SECTION A: WELCOME, DATE FILTER & QUICK ACTIONS */}
      <div className="ss-page-header">
        <div className="ss-page-title-wrap">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ss-gold-600)', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
              {todayStr}
            </span>
            <span style={{ color: 'var(--ss-cream-400)' }}>•</span>
            <span className="ss-badge ss-badge-success" style={{ fontSize: '11px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--ss-success)' }} />
              Live Store Database
            </span>
          </div>

          <h1>
            {greeting}, {business?.ownerName || 'Store Owner'}!
          </h1>
          <p>
            {t('dashboard.storeSnapshot') || 'Here is your live Kirana store snapshot for'} <strong>{business?.businessName || 'StockSaathi Store'}</strong>.
          </p>
        </div>

        {/* Header Right Actions */}
        <div className="ss-page-actions">
          {/* Period selector */}
          <div className="ss-tabs-nav" style={{ margin: 0 }}>
            {[
              { id: 'Today', label: t('dashboard.periodToday') || 'Today' },
              { id: 'This week', label: t('dashboard.periodLast7Days') || 'Last 7 Days' },
              { id: 'This month', label: t('dashboard.periodThisMonth') || 'This Month' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                className={`ss-tab-btn ${period === p.id ? 'active' : ''}`}
                onClick={() => setPeriod(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="ss-btn ss-btn-secondary"
            onClick={onRefresh}
            disabled={dashLoading}
            title="Refresh database analytics"
          >
            <RefreshCw size={15} className={dashLoading ? 'animate-spin' : ''} />
            <span>{t('dashboard.refresh') || 'Refresh'}</span>
          </button>

          <button
            type="button"
            className="ss-btn ss-btn-primary"
            onClick={() => onNavigate('Sales & POS')}
          >
            <ShoppingCart size={15} />
            <span>{t('dashboard.newSalePOS') || 'New Sale POS'}</span>
          </button>
        </div>
      </div>

      {/* QUICK ACTIONS BANNER */}
      <div
        className="ss-card"
        style={{
          padding: '12px 18px',
          marginBottom: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          background: 'var(--ss-cream-100)',
          border: '1px solid var(--ss-cream-300)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={16} color="var(--ss-gold-600)" />
          <strong style={{ fontSize: '13px', color: 'var(--ss-forest-700)' }}>{t('dashboard.quickShortcuts') || 'Quick Store Shortcuts:'}</strong>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ss-btn ss-btn-secondary ss-btn-sm"
            onClick={() => onNavigate('Sales & POS')}
          >
            <ScanBarcode size={13} />
            <span>{t('dashboard.scanBarcode') || 'Scan Barcode'}</span>
          </button>
          <button
            type="button"
            className="ss-btn ss-btn-secondary ss-btn-sm"
            onClick={() => onNavigate('Inventory Intelligence')}
          >
            <Plus size={13} />
            <span>{t('dashboard.addStockBtn') || 'Add Stock'}</span>
          </button>
          <button
            type="button"
            className="ss-btn ss-btn-secondary ss-btn-sm"
            onClick={() => onNavigate('Suppliers & Procurement')}
          >
            <Truck size={13} />
            <span>{t('dashboard.createPO') || 'Create PO'}</span>
          </button>
          <button
            type="button"
            className="ss-btn ss-btn-gold ss-btn-sm"
            onClick={onOpenVoice}
          >
            <Mic size={13} />
            <span>{t('dashboard.speakCommand') || 'Speak Command'}</span>
          </button>
        </div>
      </div>

      {/* SECTION B: CORE BUSINESS METRICS */}
      <div className="ss-metrics-grid" data-tour="overview-metrics">
        <MetricCard
          title={t('dashboard.grossSales') || 'Gross Sales Revenue'}
          value={`₹${(analytics.totalSalesRevenue || 0).toLocaleString('en-IN')}`}
          subtitle={`${analytics.totalTransactionsCount || 0} ${t('dashboard.billsCompleted') || 'bills completed'}`}
          icon={ShoppingCart}
          color="forest"
          onClick={() => onNavigate('Sales & POS')}
        />

        <MetricCard
          title={t('dashboard.netProfit') || 'Net Profit (Estimated)'}
          value={`₹${(analytics.totalProfitEstimate || 0).toLocaleString('en-IN')}`}
          subtitle={t('dashboard.afterCOGS') || 'After wholesale COGS'}
          icon={TrendingUp}
          color="emerald"
          trend={`${analytics.totalSalesRevenue > 0 ? ((analytics.totalProfitEstimate / analytics.totalSalesRevenue) * 100).toFixed(1) : '0'}%`}
          trendDirection="up"
          trendLabel={t('dashboard.margin') || 'margin'}
          onClick={() => onNavigate('Khata & Finance')}
        />

        <MetricCard
          title={t('dashboard.customerUdhaar') || 'Customer Udhaar (Credit)'}
          value={`₹${(analytics.creditSalesTotal || 0).toLocaleString('en-IN')}`}
          subtitle={t('dashboard.pendingCollection') || 'Pending collection'}
          icon={Wallet}
          color="amber"
          badge={t('dashboard.khataDue') || 'Khata Due'}
          onClick={() => onNavigate('Khata & Finance')}
        />

        <MetricCard
          title={t('dashboard.inventoryCost') || 'Inventory Cost Value'}
          value={`₹${(analytics.totalInventoryCostValue || 0).toLocaleString('en-IN')}`}
          subtitle={`${analytics.totalProducts || 0} ${t('dashboard.activeCatalog') || 'active catalog items'}`}
          icon={Package}
          color="gold"
          onClick={() => onNavigate('Inventory Intelligence')}
        />
      </div>

      {/* SECTION C: REVENUE TRENDS & PAYMENT DISTRIBUTION */}
      <div className="ss-charts-grid" style={{ marginBottom: '24px' }}>
        {/* Sales Trend Chart */}
        <div className="ss-card" style={{ padding: '22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 750, color: 'var(--ss-text-primary)' }}>
                {t('dashboard.salesActivity') || 'Sales Revenue Activity'}
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: 'var(--ss-text-secondary)' }}>
                Recorded transactions across {period?.toLowerCase().includes('today') ? 'today' : period?.toLowerCase().includes('week') ? 'the past 7 days' : 'this month'}
              </p>
            </div>
            <span className="ss-badge ss-badge-neutral">
              ₹{(analytics.totalSalesRevenue || 0).toLocaleString('en-IN')} Total
            </span>
          </div>

          <div style={{ width: '100%', height: '240px' }}>
            {revenueSeries.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueSeries} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#173D30" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#173D30" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EAE4D6" />
                  <XAxis dataKey="label" stroke="#88988E" fontSize={11} tickLine={false} />
                  <YAxis stroke="#88988E" fontSize={11} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip
                    formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Sales']}
                    contentStyle={{
                      background: '#FFFFFF',
                      borderRadius: '8px',
                      border: '1px solid #DDD5C2',
                      boxShadow: 'var(--ss-shadow-md)',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#173D30" strokeWidth={2.5} fillOpacity={1} fill="url(#revenueGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="ss-empty-state" style={{ padding: '40px 0' }}>
                <div className="ss-empty-desc">No sales recorded yet for this timeframe. Complete a sale in POS to see live graphs.</div>
              </div>
            )}
          </div>
        </div>

        {/* Payment Tender Distribution */}
        <div className="ss-card" style={{ padding: '22px' }}>
          <div style={{ marginBottom: '14px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 750, color: 'var(--ss-text-primary)' }}>
              {t('dashboard.paymentSplit') || 'Payment Methods'}
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: 'var(--ss-text-secondary)' }}>
              Cash vs UPI QR vs Khata breakdown
            </p>
          </div>

          <div style={{ width: '100%', height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {paymentData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={68}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {paymentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ fontSize: '12.5px', color: 'var(--ss-text-muted)', textAlign: 'center' }}>
                No tender data available.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#173D30' }} />
                Cash
              </span>
              <strong>₹{(analytics.cashCollections || 0).toLocaleString('en-IN')}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#C6A76A' }} />
                UPI QR
              </span>
              <strong>₹{(analytics.upiCollections || 0).toLocaleString('en-IN')}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#D97706' }} />
                Khata Credit
              </span>
              <strong>₹{(analytics.creditSalesTotal || 0).toLocaleString('en-IN')}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION D: ATTENTION RADAR (LOW STOCK & NEAR EXPIRY) */}
      <div className="ss-radar-grid" style={{ marginBottom: '24px' }}>
        {/* Low Stock Watchlist */}
        <div className="ss-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--ss-danger-bg)', color: 'var(--ss-danger)', display: 'grid', placeItems: 'center' }}>
                <AlertTriangle size={16} />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 750, color: 'var(--ss-text-primary)' }}>
                  Low Stock & Out of Stock ({lowStockProducts.length})
                </h4>
                <span style={{ fontSize: '11.5px', color: 'var(--ss-text-secondary)' }}>Items needing immediate replenishment</span>
              </div>
            </div>

            <button
              type="button"
              className="ss-btn ss-btn-secondary ss-btn-sm"
              onClick={() => onNavigate('Inventory Intelligence')}
            >
              Manage Stock
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {lowStockProducts.length > 0 ? (
              lowStockProducts.slice(0, 4).map((p) => (
                <div
                  key={p._id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: 'var(--ss-cream-100)',
                    border: '1px solid var(--ss-cream-200)',
                    fontSize: '12.5px',
                  }}
                >
                  <div>
                    <strong style={{ color: 'var(--ss-text-primary)' }}>{p.name}</strong>
                    <div style={{ fontSize: '11px', color: 'var(--ss-text-muted)' }}>Min: {p.minimumStock} {p.unit}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className={`ss-badge ${p.currentStock <= 0 ? 'ss-badge-danger' : 'ss-badge-warning'}`}>
                      {p.currentStock <= 0 ? 'Out of Stock' : `${p.currentStock} ${p.unit} left`}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--ss-text-muted)', fontSize: '13px' }}>
                ✓ All inventory items are above their safety thresholds.
              </div>
            )}
          </div>
        </div>

        {/* Expiry Watchlist */}
        <div className="ss-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--ss-warning-bg)', color: 'var(--ss-warning)', display: 'grid', placeItems: 'center' }}>
                <Clock size={16} />
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 750, color: 'var(--ss-text-primary)' }}>
                  Expiry Radar ({nearExpiryProducts.length})
                </h4>
                <span style={{ fontSize: '11.5px', color: 'var(--ss-text-secondary)' }}>Items nearing expiry date</span>
              </div>
            </div>

            <button
              type="button"
              className="ss-btn ss-btn-secondary ss-btn-sm"
              onClick={() => onNavigate('Demand Radar')}
            >
              View Radar
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {nearExpiryProducts.length > 0 ? (
              nearExpiryProducts.slice(0, 4).map((p) => (
                <div
                  key={p._id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: 'var(--ss-cream-100)',
                    border: '1px solid var(--ss-cream-200)',
                    fontSize: '12.5px',
                  }}
                >
                  <div>
                    <strong style={{ color: 'var(--ss-text-primary)' }}>{p.name}</strong>
                    <div style={{ fontSize: '11px', color: 'var(--ss-text-muted)' }}>Stock: {p.currentStock} {p.unit}</div>
                  </div>
                  <span className="ss-badge ss-badge-danger">
                    Expires {p.expiryDate ? new Date(p.expiryDate).toLocaleDateString('en-IN') : 'Soon'}
                  </span>
                </div>
              ))
            ) : (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--ss-text-muted)', fontSize: '13px' }}>
                ✓ No perishable items expiring in the next 30 days.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION E: RECENT ACTIVITY & RECENT BILLS */}
      <div className="ss-card" style={{ padding: '22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 750, color: 'var(--ss-text-primary)' }}>
              Recent Sales & Cashier Bills
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: 'var(--ss-text-secondary)' }}>
              Latest customer checkout transactions from store register
            </p>
          </div>

          <button
            type="button"
            className="ss-btn ss-btn-secondary ss-btn-sm"
            onClick={() => onNavigate('Sales & POS')}
          >
            <span>Open POS Terminal</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {recentTransactions.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'var(--ss-cream-100)', borderBottom: '1px solid var(--ss-cream-300)' }}>
                  <th style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--ss-text-secondary)' }}>Invoice #</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--ss-text-secondary)' }}>Time</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--ss-text-secondary)' }}>Customer</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--ss-text-secondary)' }}>Items</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--ss-text-secondary)' }}>Tender</th>
                  <th style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--ss-text-secondary)', textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {recentTransactions.slice(0, 6).map((tx) => (
                  <tr key={tx._id} style={{ borderBottom: '1px solid var(--ss-cream-200)' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--ss-forest-700)' }}>
                      {tx.invoiceNumber || tx._id.slice(-6)}
                    </td>
                    <td style={{ padding: '12px 14px', color: 'var(--ss-text-muted)' }}>
                      {new Date(tx.saleDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td style={{ padding: '12px 14px', color: 'var(--ss-text-primary)' }}>
                      {tx.customerName || 'Walk-in Counter'}
                    </td>
                    <td style={{ padding: '12px 14px', color: 'var(--ss-text-secondary)' }}>
                      {tx.items?.length || 0} items
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <span className={`ss-badge ${tx.paymentMethod === 'Cash' ? 'ss-badge-neutral' : tx.paymentMethod === 'UPI' ? 'ss-badge-info' : 'ss-badge-warning'}`}>
                        {tx.paymentMethod}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: 800, color: 'var(--ss-text-primary)' }}>
                      ₹{tx.totalAmount?.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ss-empty-state">
            <div className="ss-empty-desc">No sales recorded yet. Process your first sale in the POS billing terminal.</div>
          </div>
        )}
      </div>
    </div>
  );
}
