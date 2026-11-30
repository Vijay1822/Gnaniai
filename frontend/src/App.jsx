import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  ScanSearch,
  Mic,
  Package,
  ShoppingCart,
  Truck,
  ChartNoAxesCombined,
  GitCompare,
  Wallet,
  Building2,
  Settings,
  Bell,
  Search,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  CircleHelp,
  TrendingUp,
  AlertTriangle,
  Clock3,
  Command,
  Leaf,
  Plus,
  ArrowRight,
  Boxes,
  CalendarDays,
  Activity,
  Menu,
  X,
  RefreshCw,
  Undo2,
  LogOut,
  ShieldCheck,
  Check,
} from 'lucide-react';
import LandingPage from './components/LandingPage';

// Lazy-load all workspace modules so initial landing page download is tiny and loads instantly
const DashboardOverview = lazy(() => import('./components/DashboardOverview'));
const GlobalVoiceAssistant = lazy(() => import('./components/GlobalVoiceAssistant'));
const ProductInventory = lazy(() => import('./components/ProductInventory'));
const StockIntelligence = lazy(() => import('./components/StockIntelligence'));
const SalesPOS = lazy(() => import('./components/SalesPOS'));
const SalesHistory = lazy(() => import('./components/SalesHistory'));
const BusinessDetective = lazy(() => import('./components/BusinessDetective'));
const AIVoiceWorkspace = lazy(() => import('./components/AIVoiceWorkspace'));
const SuppliersProcurement = lazy(() => import('./components/SuppliersProcurement'));
const DemandRadarModule = lazy(() => import('./components/DemandRadarModule'));
const WhatIfSimulatorModule = lazy(() => import('./components/WhatIfSimulatorModule'));
const KhataFinanceModule = lazy(() => import('./components/KhataFinanceModule'));
const StoreSettingsModule = lazy(() => import('./components/StoreSettingsModule'));
const BranchOperationsModule = lazy(() => import('./components/BranchOperationsModule'));
const Login = lazy(() => import('./Login'));
const Register = lazy(() => import('./Register'));
const WebsiteTour = lazy(() => import('./components/WebsiteTour'));

import {
  ensureBusinessInitialized,
  getDashboardAnalytics,
  getOfflineDemoAnalytics,
  FALLBACK_DEMO_BUSINESS,
  askBusinessCopilot,
  undoInventoryTransaction,
} from './services/api';
import { useAuth } from './context/AuthContext';
import { useLanguage } from './context/LanguageContext';
import './App.css';

export const ROUTE_ALIASES = {
  Home: 'Overview',
  Overview: 'Overview',
  'Speak to StockSaathi': 'AI Voice Workspace',
  'AI Voice Workspace': 'AI Voice Workspace',
  'My Stock': 'Inventory Intelligence',
  'Inventory Intelligence': 'Inventory Intelligence',
  Billing: 'Sales & POS',
  'Sales & POS': 'Sales & POS',
  'Suppliers & Orders': 'Suppliers & Procurement',
  'Suppliers & Procurement': 'Suppliers & Procurement',
  'Money & Khata': 'Khata & Finance',
  'Khata & Finance': 'Khata & Finance',
  'My Shops': 'Branch Operations',
  'Branch Operations': 'Branch Operations',
  'Business Check': 'Business Detective',
  'Business Detective': 'Business Detective',
  'Sales Trends': 'Demand Radar',
  'Demand Radar': 'Demand Radar',
  'Business Planner': 'What-If Simulator',
  'What-If Simulator': 'What-If Simulator',
  Settings: 'Settings',
};

const navigationSections = [
  {
    titleKey: 'nav.main',
    defaultTitle: 'MAIN',
    items: [
      { key: 'Overview', labelKey: 'nav.home', defaultLabel: 'Home', icon: LayoutDashboard, tour: 'nav-home' },
      { key: 'AI Voice Workspace', labelKey: 'nav.speak', defaultLabel: 'Speak to StockSaathi', icon: Mic, tour: 'nav-voice' },
      { key: 'Inventory Intelligence', labelKey: 'nav.stock', defaultLabel: 'My Stock', icon: Package, tour: 'nav-stock' },
      { key: 'Sales & POS', labelKey: 'nav.billing', defaultLabel: 'Billing', icon: ShoppingCart, tour: 'nav-billing' },
    ],
  },
  {
    titleKey: 'nav.manage',
    defaultTitle: 'MANAGE',
    items: [
      { key: 'Suppliers & Procurement', labelKey: 'nav.suppliers', defaultLabel: 'Suppliers & Orders', icon: Truck, tour: 'nav-suppliers', badgeKey: 'pos' },
      { key: 'Khata & Finance', labelKey: 'nav.moneyKhata', defaultLabel: 'Money & Khata', icon: Wallet, tour: 'nav-khata' },
      { key: 'Branch Operations', labelKey: 'nav.myShops', defaultLabel: 'My Shops', icon: Building2, tour: 'nav-shops' },
    ],
  },
  {
    titleKey: 'nav.insights',
    defaultTitle: 'INSIGHTS',
    items: [
      { key: 'Business Detective', labelKey: 'nav.businessCheck', defaultLabel: 'Business Check', icon: ScanSearch, tour: 'nav-check', badgeKey: 'alerts' },
      { key: 'Demand Radar', labelKey: 'nav.trends', defaultLabel: 'Sales Trends', icon: ChartNoAxesCombined, tour: 'nav-trends' },
      { key: 'What-If Simulator', labelKey: 'nav.planner', defaultLabel: 'Business Planner', icon: GitCompare, tour: 'nav-planner' },
    ],
  },
];

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name = 'BO') {
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('') || 'SS';
}

function Sidebar({
  activePage,
  setActivePage,
  business,
  analytics,
  mobileOpen,
  setMobileOpen,
  onLogout,
  onStartTour,
}) {
  const { t } = useLanguage();
  const currentKey = ROUTE_ALIASES[activePage] || activePage;

  const handleSelect = (key) => {
    setActivePage(key);
    setMobileOpen(false);
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="mobile-nav-backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="brand" data-tour="brand-logo">
          <div className="brand-mark">
            <Leaf size={22} strokeWidth={2.2} />
          </div>
          <div>
            <div className="brand-name">StockSaathi</div>
            <div className="brand-subtitle">BUSINESS INTELLIGENCE</div>
          </div>
          <button
            className="mobile-close-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="navigation">
          {navigationSections.map((sec) => (
            <div key={sec.titleKey} className="nav-section-group" style={{ marginBottom: '14px' }}>
              <div
                className="workspace-label"
                style={{ padding: '4px 12px', fontSize: '11px', letterSpacing: '0.08em', color: '#97A299' }}
              >
                {t(sec.titleKey) || sec.defaultTitle}
              </div>
              {sec.items.map((item) => {
                const Icon = item.icon;
                const active = currentKey === item.key;
                let badgeVal = null;
                if (item.badgeKey === 'alerts' && analytics?.totalAlertsCount > 0) {
                  badgeVal = analytics.totalAlertsCount;
                }
                if (
                  item.badgeKey === 'pos' &&
                  analytics?.pendingPurchaseOrdersCount > 0
                ) {
                  badgeVal = analytics.pendingPurchaseOrdersCount;
                }

                return (
                  <button
                    key={item.key}
                    data-tour={item.tour}
                    className={`nav-item ${active ? 'active' : ''}`}
                    onClick={() => handleSelect(item.key)}
                  >
                    <Icon size={18} strokeWidth={active ? 2.1 : 1.8} />
                    <span>{t(item.labelKey) || item.defaultLabel}</span>
                    {badgeVal !== null && (
                      <span className="nav-badge">{badgeVal}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="upgrade-card" style={{ padding: '14px', borderRadius: '12px' }}>
            <div className="upgrade-icon" style={{ width: '28px', height: '28px' }}>
              <Mic size={15} />
            </div>
            <div className="upgrade-title" style={{ fontSize: '13px' }}>Voice-first Kirana</div>
            <p style={{ fontSize: '11px', margin: '4px 0 8px' }}>Speak in English, Hindi, or Telugu to run stock & billing.</p>
            <button
              className="upgrade-button"
              style={{ padding: '6px 10px', fontSize: '11.5px' }}
              onClick={() => handleSelect('AI Voice Workspace')}
            >
              Open Voice AI <ArrowRight size={12} />
            </button>
          </div>

          {onStartTour && (
            <button
              className="nav-item tour-item"
              onClick={() => {
                setMobileOpen(false);
                onStartTour();
              }}
              style={{
                marginTop: '6px',
                border: '1px dashed rgba(198, 167, 106, 0.45)',
                color: '#8A6D3B',
                background: 'rgba(198, 167, 106, 0.08)',
              }}
            >
              <Sparkles size={16} />
              <span>{t('nav.exploreTour') || 'Explore Tour'}</span>
            </button>
          )}

          <button
            className={`nav-item settings-item ${
              currentKey === 'Settings' ? 'active' : ''
            }`}
            onClick={() => handleSelect('Settings')}
          >
            <Settings size={18} />
            <span>{t('nav.settings') || 'Settings'}</span>
          </button>

          <button
            className="profile profile-btn"
            onClick={() => handleSelect('Settings')}
            title="Store Profile & Settings"
          >
            <div className="avatar">{getInitials(business?.ownerName)}</div>
            <div className="profile-info">
              <div className="profile-name">
                {business?.ownerName || 'Store Owner'}
              </div>
              <div className="profile-role">
                {business?.businessName || 'StockSaathi Store'}
              </div>
            </div>
            <ChevronDown size={16} className="profile-chevron" />
          </button>

          {onLogout && (
            <button
              className="nav-item"
              style={{ marginTop: '6px', color: '#E29587' }}
              onClick={onLogout}
              title="Sign Out / Switch Account"
            >
              <LogOut size={16} />
              <span>{t('nav.signOut') || 'Sign Out'}</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

function MetricCard({ title, value, subtitle, positive, icon: Icon, note, delay, onClick }) {
  return (
    <motion.div
      className="metric-card"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      onClick={onClick}
      style={onClick ? { cursor: 'pointer' } : undefined}
    >
      <div className="metric-top">
        <div className="metric-label">{title}</div>
        <div className="metric-icon">
          <Icon size={18} />
        </div>
      </div>

      <div className="metric-value">{value}</div>

      <div className="metric-bottom">
        <span className={`metric-change ${positive ? 'positive' : 'negative'}`}>
          {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {subtitle}
        </span>
        <span className="metric-note">{note}</span>
      </div>
    </motion.div>
  );
}

function Dashboard({
  command,
  setCommand,
  activePage,
  setActivePage,
  business,
  onBusinessUpdated,
  dashboardData,
  dashLoading,
  period,
  setPeriod,
  refreshDashboard,
  setMobileOpen,
  onStartTour,
}) {
  const { lang, setLang, t, supportedLanguages } = useLanguage();
  const resolvedPage = ROUTE_ALIASES[activePage] || activePage;

  const [copilotAnswer, setCopilotAnswer] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotError, setCopilotError] = useState('');

  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [undoBanner, setUndoBanner] = useState('');

  const commandInputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      // Ctrl + Shift + H or Cmd + Shift + H jumps directly to Home Dashboard
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setActivePage('Overview');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActivePage]);

  const sendCommand = async (query = command) => {
    if (!query.trim()) return;
    setCopilotAnswer('');
    setCopilotError('');
    setCopilotLoading(true);
    try {
      const data = await askBusinessCopilot(query);
      setCopilotAnswer(data.answer || 'No response received.');
    } catch (error) {
      setCopilotError(error.message || 'Unable to connect to the AI.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleQuickUndo = async () => {
    setShowQuickMenu(false);
    try {
      const res = await undoInventoryTransaction(null, 'Quick action undo');
      setUndoBanner(res.message);
      setTimeout(() => setUndoBanner(''), 5000);
    } catch (err) {
      setUndoBanner(err.message);
      setTimeout(() => setUndoBanner(''), 5000);
    }
  };

  const analytics = dashboardData?.analytics || {
    totalProducts: 0,
    totalStockQuantity: 0,
    totalInventoryCostValue: 0,
    totalInventorySalesValue: 0,
    healthyStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    expiredCount: 0,
    expiringCount: 0,
    totalAlertsCount: 0,
    todaySalesCount: 0,
    todayRevenue: 0,
    todayProfit: 0,
    todayProfitHasCostData: false,
    monthRevenue: 0,
    totalRevenue: 0,
    totalTransactions: 0,
    pendingPurchaseOrdersCount: 0,
    periodRevenueTotal: 0,
  };

  const totalProductsSafe = Math.max(analytics.totalProducts, 1);
  const inventoryHealth = [
    {
      label: 'Healthy stock',
      count: analytics.healthyStockCount,
      percent: Math.round((analytics.healthyStockCount / totalProductsSafe) * 100),
      color: '#426B52',
    },
    {
      label: 'Low stock',
      count: analytics.lowStockCount,
      percent: Math.round((analytics.lowStockCount / totalProductsSafe) * 100),
      color: '#C6A76A',
    },
    {
      label: 'Out of stock',
      count: analytics.outOfStockCount,
      percent: Math.round((analytics.outOfStockCount / totalProductsSafe) * 100),
      color: '#C77A69',
    },
  ];

  // Merge real recent sales + real inventory transactions for Recent Activity
  const recentActivities = [
    ...(dashboardData?.recentSales || []).map((s) => ({
      id: `sale-${s._id}`,
      title: `Sale · ${s.invoiceNumber || 'POS Bill'}`,
      detail: `${s.customerName || 'Walk-in'} · ₹${Number(
        s.totalAmount || 0
      ).toLocaleString('en-IN')} (${s.paymentMethod})`,
      time: new Date(s.saleDate).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      ts: new Date(s.saleDate).getTime(),
      icon: ShoppingCart,
      color: 'gold',
    })),
    ...(dashboardData?.recentInventoryChanges || []).map((tx) => ({
      id: `tx-${tx._id}`,
      title: `${tx.operationType.replace('_', ' ')} · ${tx.productName}`,
      detail: `${tx.quantityChange >= 0 ? '+' : ''}${tx.quantityChange} ${
        tx.unit
      } (Now ${tx.updatedStock} ${tx.unit})`,
      time: new Date(tx.createdAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      ts: new Date(tx.createdAt).getTime(),
      icon: Boxes,
      color: tx.quantityChange >= 0 ? 'green' : 'purple',
    })),
  ]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 6);

  const topInsight = dashboardData?.topInsight;
  const revenueSeries = dashboardData?.revenueSeries || [];
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <main className="main-content">
      <header className="topbar">
        <div className="topbar-left">
          <button
            className="mobile-menu-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb">
            <span>{business?.businessName || 'Workspace'}</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{activePage}</strong>
          </div>
        </div>

        <div className="topbar-actions">
          {/* Global Co-Pilot Shortcut Pill */}
          <button
            type="button"
            className="copilot-pill-btn"
            onClick={() => setActivePage('AI Voice Workspace')}
            title="Open AI Co-Pilot"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '20px',
              background: 'linear-gradient(135deg, rgba(23, 61, 48, 0.08), rgba(198, 167, 106, 0.15))',
              border: '1px solid rgba(198, 167, 106, 0.4)',
              color: 'var(--ss-forest-800)',
              fontSize: '12px',
              fontWeight: 650,
              cursor: 'pointer',
              marginRight: '6px',
            }}
          >
            <Sparkles size={14} color="#C6A76A" />
            <span>AI Co-Pilot</span>
          </button>

          {/* Multilingual Selector Pill */}
          <div
            className="language-selector-pill"
            style={{
              display: 'flex',
              alignItems: 'center',
              background: '#F0ECE1',
              borderRadius: '20px',
              padding: '2px 4px',
              border: '1px solid #DFD9CC',
              marginRight: '6px',
            }}
          >
            {supportedLanguages.map((l) => (
              <button
                key={l.code}
                onClick={() => setLang(l.code)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '16px',
                  fontSize: '12px',
                  fontWeight: 650,
                  border: 'none',
                  cursor: 'pointer',
                  background: lang === l.code ? '#173D30' : 'transparent',
                  color: lang === l.code ? '#FFFFFF' : '#4E5A4F',
                  transition: 'all 0.15s ease',
                }}
              >
                {l.native}
              </button>
            ))}
          </div>

          {/* Guided Tour Replay Button */}
          {onStartTour && (
            <button
              className="help-button tour-pill-btn"
              onClick={onStartTour}
              title={t('nav.exploreTour') || 'Explore Website Tour'}
              style={{
                background: '#FAF8F2',
                border: '1px solid #C6A76A',
                color: '#173D30',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Sparkles size={15} color="#C6A76A" />
              <span>{t('nav.exploreTour') || 'Explore Tour'}</span>
            </button>
          )}

          <button
            className="help-button"
            onClick={() => setShowHelpModal(true)}
          >
            <CircleHelp size={17} />
            <span>{t('common.help') || 'Help'}</span>
          </button>

          <div style={{ position: 'relative' }}>
            <button
              className="notification-button"
              onClick={() => setShowNotifMenu((prev) => !prev)}
              aria-label="Store alerts"
            >
              <Bell size={18} />
              {analytics.totalAlertsCount > 0 && (
                <span className="notification-dot" />
              )}
            </button>

            {showNotifMenu && (
              <div className="topbar-popover">
                <div className="popover-head">
                  <strong>Store Alerts ({analytics.totalAlertsCount})</strong>
                  <button onClick={() => setShowNotifMenu(false)}>
                    <X size={14} />
                  </button>
                </div>
                {analytics.totalAlertsCount === 0 ? (
                  <p className="popover-empty">All stock & expiry metrics look healthy.</p>
                ) : (
                  <div className="popover-list">
                    {(dashboardData?.lowStockProducts || []).map((p) => (
                      <button
                        key={p._id}
                        className="popover-item"
                        onClick={() => {
                          setShowNotifMenu(false);
                          setActivePage('Inventory Intelligence');
                        }}
                      >
                        <AlertTriangle size={14} color="#c77a69" />
                        <span>
                          <strong>{p.name}</strong>: {p.currentStock} {p.unit}{' '}
                          (Min {p.minimumStock})
                        </span>
                      </button>
                    ))}
                    {(dashboardData?.expiringProducts || []).map((p) => (
                      <button
                        key={`exp-${p._id}`}
                        className="popover-item"
                        onClick={() => {
                          setShowNotifMenu(false);
                          setActivePage('Demand Radar');
                        }}
                      >
                        <Clock3 size={14} color="#c6a76a" />
                        <span>
                          <strong>{p.name}</strong> expires{' '}
                          {new Date(p.expiryDate).toLocaleDateString('en-IN')}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            className="topbar-avatar"
            onClick={() => setActivePage('Settings')}
            title="Store Settings"
          >
            {getInitials(business?.ownerName)}
          </button>
        </div>
      </header>

      {/* Help Center Modal */}
      {showHelpModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>StockSaathi AI — Quick Guide</h3>
              <button
                className="catalog-icon-button"
                onClick={() => setShowHelpModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: '13px', lineHeight: 1.6, color: '#454c46' }}>
              <p>
                <strong>Voice Commands (English / Hindi / Telugu):</strong>
              </p>
              <ul>
                <li>"Add 5 kg of Ashirvaad atta"</li>
                <li>"We sold 2 packets of Parle-G biscuits"</li>
                <li>"Create a bill for 2 kg rice and 1 litre oil"</li>
                <li>"Remove 5 kg of atta from inventory"</li>
                <li>"Set the stock of atta to 20 kg"</li>
                <li>"Create a purchase order for 20 kg of sugar"</li>
                <li>"Undo my last stock update"</li>
              </ul>
              <p style={{ marginTop: '10px' }}>
                <strong>Shortcuts:</strong> Press <code>Ctrl + Shift + H</code> (or{' '}
                <code>Cmd + Shift + H</code>) anytime to jump to the Home Dashboard.
              </p>
            </div>
            <div className="catalog-form-actions">
              <button
                className="catalog-primary"
                onClick={() => {
                  setShowHelpModal(false);
                  setActivePage('AI Voice Workspace');
                }}
              >
                Try Voice Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="dashboard-content">
        {undoBanner && (
          <div className="pos-message success" style={{ marginBottom: '16px' }}>
            <span>{undoBanner}</span>
          </div>
        )}

        {resolvedPage === 'Overview' ? (
          <Suspense
            fallback={
              <div
                className="ss-card"
                style={{
                  padding: '48px',
                  textAlign: 'center',
                  background: 'var(--ss-cream-100)',
                  border: '1px solid var(--ss-cream-300)',
                  margin: '24px',
                }}
              >
                <RefreshCw
                  size={24}
                  className="animate-spin"
                  style={{ margin: '0 auto 12px', color: 'var(--ss-forest-600)' }}
                />
                <div style={{ color: 'var(--ss-text-secondary)', fontSize: '13.5px' }}>
                  Loading store dashboard...
                </div>
              </div>
            }
          >
            <DashboardOverview
              business={business}
              dashboardData={dashboardData}
              dashLoading={dashLoading}
              period={period}
              setPeriod={setPeriod}
              onRefresh={refreshDashboard}
              onNavigate={setActivePage}
              onAskCopilot={(q) => sendCommand(q)}
              onOpenVoice={() => setActivePage('AI Voice Workspace')}
            />
          </Suspense>
        ) : (
          <div className="workspace-page">
            <Suspense
              fallback={
                <div
                  className="ss-card"
                  style={{
                    padding: '48px',
                    textAlign: 'center',
                    background: 'var(--ss-cream-100)',
                    border: '1px solid var(--ss-cream-300)',
                    margin: '24px',
                  }}
                >
                  <RefreshCw
                    size={24}
                    className="animate-spin"
                    style={{ margin: '0 auto 12px', color: 'var(--ss-forest-600)' }}
                  />
                  <div style={{ color: 'var(--ss-text-secondary)', fontSize: '13.5px' }}>
                    Loading workspace section...
                  </div>
                </div>
              }
            >
              {resolvedPage === 'AI Voice Workspace' && (
                <AIVoiceWorkspace onNavigate={setActivePage} />
              )}
              {resolvedPage === 'Business Detective' && (
                <BusinessDetective onNavigate={setActivePage} />
              )}
              {resolvedPage === 'Inventory Intelligence' && (
                <>
                  <ProductInventory />
                  <StockIntelligence onNavigate={setActivePage} />
                </>
              )}
              {resolvedPage === 'Sales & POS' && (
                <>
                  <SalesPOS business={business} />
                  <SalesHistory />
                </>
              )}
              {resolvedPage === 'Suppliers & Procurement' && (
                <SuppliersProcurement />
              )}
              {resolvedPage === 'Demand Radar' && (
                <DemandRadarModule onNavigate={setActivePage} />
              )}
              {resolvedPage === 'What-If Simulator' && <WhatIfSimulatorModule />}
              {resolvedPage === 'Khata & Finance' && (
                <KhataFinanceModule business={business} onNavigate={setActivePage} />
              )}
              {resolvedPage === 'Branch Operations' && <BranchOperationsModule />}
              {resolvedPage === 'Settings' && (
                <StoreSettingsModule
                  business={business}
                  onBusinessUpdated={onBusinessUpdated}
                />
              )}
            </Suspense>
          </div>
        )}
      </div>
    </main>
  );
}

// LandingPage is imported from ./components/LandingPage

function App() {
  const { currentUser, business: authBusiness, logout, startDemoSession } = useAuth();

  const [view, setView] = useState('landing'); // 'landing' | 'login' | 'register' | 'workspace'
  const [activePage, setActivePage] = useState('Overview');
  const [command, setCommand] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showTour, setShowTour] = useState(false);

  const [business, setBusiness] = useState(() => FALLBACK_DEMO_BUSINESS);
  const [initError, setInitError] = useState('');
  const [dashboardData, setDashboardData] = useState(() => getOfflineDemoAnalytics('This week'));
  const [dashLoading, setDashLoading] = useState(false);
  const [period, setPeriod] = useState('This week');

  const refreshDashboard = useCallback(async () => {
    try {
      setDashLoading(true);
      const data = await getDashboardAnalytics(period);
      setDashboardData(data);
      if (data.business) {
        setBusiness((prev) => ({ ...(prev || {}), ...data.business }));
      }
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setDashLoading(false);
    }
  }, [period]);

  // Sync authBusiness into local business state
  useEffect(() => {
    if (authBusiness) {
      setBusiness(authBusiness);
    }
  }, [authBusiness]);

  // Pre-load all lazy section chunks in idle time for zero switching latency
  useEffect(() => {
    const warmCache = () => {
      import('./components/SalesPOS');
      import('./components/ProductInventory');
      import('./components/SuppliersProcurement');
      import('./components/KhataFinanceModule');
      import('./components/SalesHistory');
      import('./components/StockIntelligence');
      import('./components/BusinessDetective');
      import('./components/DemandRadarModule');
      import('./components/WhatIfSimulatorModule');
      import('./components/StoreSettingsModule');
      import('./components/AIVoiceWorkspace');
      import('./components/BranchOperationsModule');
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      window.requestIdleCallback(warmCache);
    } else {
      setTimeout(warmCache, 200);
    }
  }, []);

  // When user logs in or is already authenticated, go to workspace
  useEffect(() => {
    if (currentUser && view !== 'workspace') {
      setView('workspace');
    }
  }, [currentUser]);

  // First-time signup auto-tour trigger & voice/button trigger listener
  useEffect(() => {
    if (currentUser && !localStorage.getItem('stocksaathi_tour_seen')) {
      setShowTour(true);
      localStorage.setItem('stocksaathi_tour_seen', 'true');
    }

    const handleOpenTourEvent = () => {
      setShowTour(true);
    };

    window.addEventListener('stocksaathi-start-tour', handleOpenTourEvent);
    return () => {
      window.removeEventListener('stocksaathi-start-tour', handleOpenTourEvent);
    };
  }, [currentUser]);

  useEffect(() => {
    let mounted = true;
    ensureBusinessInitialized()
      .then((biz) => {
        if (!mounted) return;
        setBusiness(biz);
        return refreshDashboard();
      })
      .catch((err) => {
        console.warn('Initial business load note (demo fallback active):', err);
      });

    return () => {
      mounted = false;
    };
  }, [refreshDashboard]);

  useEffect(() => {
    const onUpdate = () => {
      refreshDashboard();
    };
    window.addEventListener('stocksaathi-data-updated', onUpdate);
    window.addEventListener('inventory-updated', onUpdate);
    return () => {
      window.removeEventListener('stocksaathi-data-updated', onUpdate);
      window.removeEventListener('inventory-updated', onUpdate);
    };
  }, [refreshDashboard]);

  const handleExploreDemo = async () => {
    try {
      await startDemoSession();
      setView('workspace');
      refreshDashboard();
    } catch (e) {
      setView('workspace');
    }
  };

  const handleLogout = async () => {
    await logout();
    setActivePage('Overview');
    setView('landing');
  };


  if (view === 'login') {
    return (
      <Suspense fallback={<div className="ss-empty-state" style={{ padding: '60px' }}><div className="animate-spin ss-empty-desc">Loading...</div></div>}>
        <Login
          onNavigateRegister={() => setView('register')}
          onLoginSuccess={() => {
            setView('workspace');
            refreshDashboard();
          }}
          onExploreDemo={handleExploreDemo}
        />
      </Suspense>
    );
  }

  if (view === 'register') {
    return (
      <Suspense fallback={<div className="ss-empty-state" style={{ padding: '60px' }}><div className="animate-spin ss-empty-desc">Loading...</div></div>}>
        <Register
          onNavigateLogin={() => setView('login')}
          onRegisterSuccess={() => {
            setView('workspace');
            refreshDashboard();
          }}
          onExploreDemo={handleExploreDemo}
        />
      </Suspense>
    );
  }

  if (view === 'landing') {
    return (
      <LandingPage
        onExploreDemo={handleExploreDemo}
        onOpenLogin={() => setView('login')}
        onOpenRegister={() => setView('register')}
        onOpenVoice={() => {
          if (currentUser) {
            setActivePage('AI Voice Workspace');
            setView('workspace');
          } else {
            setView('login');
          }
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        business={business}
        analytics={dashboardData?.analytics}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        onLogout={handleLogout}
        onStartTour={() => setShowTour(true)}
      />

      <Dashboard
        command={command}
        setCommand={setCommand}
        activePage={activePage}
        setActivePage={setActivePage}
        business={business}
        onBusinessUpdated={setBusiness}
        dashboardData={dashboardData}
        dashLoading={dashLoading}
        period={period}
        setPeriod={setPeriod}
        refreshDashboard={refreshDashboard}
        setMobileOpen={setMobileOpen}
        onStartTour={() => setShowTour(true)}
      />

      {/* GUIDED WEBSITE TOUR */}
      <Suspense fallback={null}>
        <WebsiteTour
          isOpen={showTour}
          onClose={() => setShowTour(false)}
          onNavigate={(page) => setActivePage(page)}
        />
      </Suspense>

      {/* GLOBAL FLOATING AI VOICE ASSISTANT */}
      <Suspense fallback={null}>
        <GlobalVoiceAssistant
          activePage={activePage}
          setActivePage={setActivePage}
          onNavigate={(page) => setActivePage(page)}
          onDataUpdated={refreshDashboard}
        />
      </Suspense>
    </div>
  );
}

export default App;
