import ProductInventory from './components/ProductInventory';
import { useState } from 'react';
import { motion } from 'framer-motion'
import StockIntelligence from './components/StockIntelligence';
import SalesPOS from "./components/SalesPOS";
import SalesHistory from "./components/SalesHistory";
import BusinessDetective from "./components/BusinessDetective";
import AIVoiceWorkspace from './components/AIVoiceWorkspace';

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
  MoreHorizontal,
  TrendingUp,
  AlertTriangle,
  Clock3,
  CheckCircle2,
  Command,
  Leaf,
  Plus,
  ArrowRight,
  Boxes,
  CalendarDays,
  Activity,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import './App.css'

const navigation = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Business Detective', icon: ScanSearch, badge: '3' },
  { label: 'AI Voice Workspace', icon: Mic },
  { label: 'Inventory Intelligence', icon: Package },
  { label: 'Sales & POS', icon: ShoppingCart },
  { label: 'Suppliers & Procurement', icon: Truck },
  { label: 'Demand Radar', icon: ChartNoAxesCombined },
  { label: 'What-If Simulator', icon: GitCompare },
  { label: 'Khata & Finance', icon: Wallet },
  { label: 'Branch Operations', icon: Building2 },
]

const salesData = [
  { day: 'Mon', sales: 12400 },
  { day: 'Tue', sales: 15800 },
  { day: 'Wed', sales: 13200 },
  { day: 'Thu', sales: 18400 },
  { day: 'Fri', sales: 16900 },
  { day: 'Sat', sales: 22400 },
  { day: 'Sun', sales: 19800 },
]

const activities = [
  {
    title: 'Stock received',
    detail: 'Basmati Rice · 20 bags',
    time: '10:42 AM',
    icon: Boxes,
    color: 'green',
  },
  {
    title: 'Sales transaction',
    detail: 'Retail counter · ₹4,850',
    time: '10:18 AM',
    icon: ShoppingCart,
    color: 'gold',
  },
  {
    title: 'AI insight generated',
    detail: '3 products need attention',
    time: '09:56 AM',
    icon: Sparkles,
    color: 'purple',
  },
  {
    title: 'Supplier payment',
    detail: 'Srinivas Traders · ₹12,000',
    time: '09:30 AM',
    icon: Wallet,
    color: 'blue',
  },
]

const inventoryHealth = [
  { label: 'Healthy stock', count: 248, percent: 72, color: '#426B52' },
  { label: 'Low stock', count: 42, percent: 18, color: '#C6A76A' },
  { label: 'Out of stock', count: 12, percent: 10, color: '#C77A69' },
]

function Sidebar({ activePage, setActivePage }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <Leaf size={22} strokeWidth={2.2} />
        </div>
        <div>
          <div className="brand-name">StockSaathi</div>
          <div className="brand-subtitle">BUSINESS INTELLIGENCE</div>
        </div>
      </div>

      <div className="workspace-label">WORKSPACE</div>

      <nav className="navigation">
        {navigation.map((item) => {
          const Icon = item.icon
          const active = activePage === item.label

          return (
            <button
              key={item.label}
              className={`nav-item ${active ? 'active' : ''}`}
              onClick={() => setActivePage(item.label)}
            >
              <Icon size={18} strokeWidth={active ? 2.1 : 1.8} />
              <span>{item.label}</span>
              {item.badge && <span className="nav-badge">{item.badge}</span>}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-bottom">
        <div className="upgrade-card">
          <div className="upgrade-icon">
            <Sparkles size={17} />
          </div>
          <div className="upgrade-title">Intelligence, elevated.</div>
          <p>Your business insights are ready for you.</p>
          <button className="upgrade-button" onClick={() => setActivePage('Business Detective')}>
            Explore insights <ArrowRight size={14} />
          </button>
        </div>

        <button className="nav-item settings-item" onClick={() => setActivePage('Settings')}>
          <Settings size={18} />
          <span>Settings</span>
        </button>

        <div className="profile">
          <div className="avatar">RK</div>
          <div className="profile-info">
            <div className="profile-name">Business Owner</div>
            <div className="profile-role">Administrator</div>
          </div>
          <ChevronDown size={16} className="profile-chevron" />
        </div>
      </div>
    </aside>
  )
}

function MetricCard({ title, value, change, positive, icon: Icon, note, delay }) {
  return (
    <motion.div
      className="metric-card"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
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
          {change}
        </span>
        <span className="metric-note">{note}</span>
      </div>
    </motion.div>
  )
}


function Dashboard({ command, setCommand, activePage }) {
  const [period, setPeriod] = useState('This week')
  const [copilotAnswer, setCopilotAnswer] = useState('')
  const [copilotLoading, setCopilotLoading] = useState(false)
  const [copilotError, setCopilotError] = useState('')

  const sendCommand = async (query = command) => {
    if (!query.trim()) return

    setCopilotAnswer('')
    setCopilotError('')
    setCopilotLoading(true)

    try {
      const businessId = localStorage.getItem('businessId')

      if (!businessId) {
        throw new Error('Business ID not found. Please log in again.')
      }

      const response = await fetch(
        'http://localhost:5000/api/copilot/chat',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-business-id': businessId,
          },
          body: JSON.stringify({
            message: query,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'Failed to get a response from the AI.'
        )
      }

      setCopilotAnswer(data.answer || 'No response received.')
    } catch (error) {
      setCopilotError(error.message || 'Unable to connect to the AI.')
    } finally {
      setCopilotLoading(false)
    }
  }


  return (
    <main className="main-content">
      <header className="topbar">
        <div className="breadcrumb">
          <span>Workspace</span>
          <span className="breadcrumb-separator">/</span>
          <strong>{activePage}</strong>
        </div>

        <div className="topbar-actions">
          <button className="help-button">
            <CircleHelp size={17} />
            <span>Help center</span>
          </button>
          <button className="notification-button">
            <Bell size={18} />
            <span className="notification-dot" />
          </button>
          <div className="topbar-avatar">RK</div>
        </div>
      </header>

      <div className="dashboard-content">
        {activePage === 'Overview' ? (
          <>
        <section className="welcome-section">
          <div>
            <div className="welcome-eyebrow">
              <span className="status-dot" />
              YOUR BUSINESS AT A GLANCE
            </div>
            <h1>Good evening, <span>Business Owner.</span></h1>
            <p className="welcome-description">
              Here's what's happening with your business today.
            </p>
          </div>

          <div className="welcome-actions">
            <button className="date-button">
              <CalendarDays size={16} />
              November 7, 2026
              <ChevronDown size={15} />
            </button>
            <button className="add-button">
              <Plus size={17} />
              Quick action
            </button>
          </div>
        </section>

        <section className="command-section">
          <div className="command-glow" />
          <div className="command-content">
            <div className="command-heading">
              <div className="command-sparkle">
                <Sparkles size={18} />
              </div>
              <div>
                <div className="command-title">Your business co-pilot</div>
                <div className="command-subtitle">
                  Ask anything about your business. In your language.
                </div>
              </div>
            </div>

            <div className="command-input-wrapper">
              <Search size={18} className="command-search-icon" />
              <input
  value={command}
  onChange={(e) => {
    setCommand(e.target.value)
    setCopilotAnswer('')
    setCopilotError('')
  }}
  onKeyDown={(e) => {
    if (e.key === 'Enter' && !copilotLoading && command.trim()) {
      sendCommand()
    }
  }}
  placeholder="Ask: Why is my profit decreasing?..."
/>
              <div className="command-shortcut">
                <Command size={12} /> K
              </div>
              <button
                className="voice-button"
                title="Voice workspace"
                onClick={() => {
                  setCommand('Open AI Voice Workspace')
                  setShowCommandResult(true)
                }}
              >
                <Mic size={18} />
              </button>
              
<button
  className="command-submit"
  onClick={() => sendCommand()}
  disabled={copilotLoading || !command.trim()}
>
  {copilotLoading ? (
    <span>...</span>
  ) : (
    <ArrowRight size={18} />
  )}
</button>

            </div>

            
{copilotLoading && (
  <div className="command-result">
    <Sparkles size={15} />
    <span>Analyzing your business data...</span>
  </div>
)}

{copilotAnswer && (
  <div className="command-result">
    <Sparkles size={15} />
    <span style={{ whiteSpace: 'pre-line' }}>
      {copilotAnswer}
    </span>
  </div>
)}

{copilotError && (
  <div className="command-result">
    <AlertTriangle size={15} />
    <span>{copilotError}</span>
  </div>
)}


            <div className="command-suggestions">
              <span>Try asking</span>
              {[
                'What needs attention?',
                'Predict stockouts',
                'Analyze my profit',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => {
  setCommand(suggestion);
  setCopilotAnswer("");
  setCopilotError("");
  sendCommand(suggestion);
}}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="metrics-grid">
          <MetricCard
            title="Total Revenue"
            value="₹2,84,650"
            change="+12.8%"
            positive
            icon={TrendingUp}
            note="vs. last week"
            delay={0.05}
          />
          <MetricCard
            title="Estimated Gross Profit"
            value="₹48,290"
            change="+8.2%"
            positive
            icon={ChartNoAxesCombined}
            note="vs. last week"
            delay={0.1}
          />
          <MetricCard
            title="Inventory Value"
            value="₹8,42,000"
            change="−2.4%"
            positive={false}
            icon={Package}
            note="vs. last week"
            delay={0.15}
          />
          <MetricCard
            title="Total Transactions"
            value="1,248"
            change="+16.5%"
            positive
            icon={Activity}
            note="vs. last week"
            delay={0.2}
          />
        </section>

        <section className="dashboard-grid">
          <motion.div
            className="panel sales-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <div className="panel-header">
              <div>
                <div className="panel-title">Revenue overview</div>
                <div className="panel-description">Track your business performance</div>
              </div>
              <select
                className="period-select"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              >
                <option>This week</option>
                <option>This month</option>
                <option>This year</option>
              </select>
            </div>

            <div className="chart-summary">
              <div className="chart-total">₹1,23,400</div>
              <div className="chart-growth">
                <ArrowUpRight size={14} /> 12.8%
              </div>
              <span className="chart-summary-note">compared to previous period</span>
            </div>

            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesData} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#426B52" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#426B52" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#EAE7DF" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#98988F', fontSize: 12 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#98988F', fontSize: 11 }}
                    tickFormatter={(value) => `₹${value / 1000}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#FFFFFF',
                      border: '1px solid #EAE7DF',
                      borderRadius: '12px',
                      boxShadow: '0 8px 24px rgba(30,40,30,0.08)',
                    }}
                    formatter={(value) => [`₹${value.toLocaleString('en-IN')}`, 'Revenue']}
                  />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="#426B52"
                    strokeWidth={2.5}
                    fill="url(#revenueGradient)"
                    activeDot={{ r: 5, fill: '#426B52', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          <motion.div
            className="panel detective-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="panel-header">
              <div className="detective-heading">
                <div className="detective-icon">
                  <ScanSearch size={18} />
                </div>
                <div>
                  <div className="panel-title">Business Detective</div>
                  <div className="panel-description">Your AI has found something</div>
                </div>
              </div>
              <button className="icon-button"><MoreHorizontal size={19} /></button>
            </div>

            <div className="insight-card">
              <div className="insight-top">
                <div className="insight-tag">
                  <AlertTriangle size={12} /> MARGIN ALERT
                </div>
                <span className="insight-priority">High priority</span>
              </div>

              <h3>Profit margins need attention</h3>
              <p>
                3 products have experienced a margin decline. Supplier costs
                and recent discounts may be contributing.
              </p>

              <div className="insight-impact">
                <div>
                  <span className="impact-label">Estimated impact</span>
                  <strong>₹2,400</strong>
                </div>
                <div className="impact-trend">
                  <ArrowDownRight size={16} /> 11%
                </div>
              </div>

              <button className="insight-action">
                Investigate insight <ArrowRight size={15} />
              </button>
            </div>

            <div className="detective-footer">
              <Sparkles size={14} />
              <span>3 more insights available</span>
              <button>View all</button>
            </div>
          </motion.div>
        </section>

        <section className="dashboard-grid lower-grid">
          <motion.div
            className="panel inventory-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
          >
            <div className="panel-header">
              <div>
                <div className="panel-title">Inventory health</div>
                <div className="panel-description">Current stock availability</div>
              </div>
              <button className="text-action">View inventory <ArrowRight size={14} /></button>
            </div>

            <div className="inventory-total">
              <strong>302</strong>
              <span>total products</span>
            </div>

            <div className="inventory-bar">
              {inventoryHealth.map((item) => (
                <div
                  key={item.label}
                  style={{ width: `${item.percent}%`, background: item.color }}
                  title={item.label}
                />
              ))}
            </div>

            <div className="inventory-legend">
              {inventoryHealth.map((item) => (
                <div className="legend-row" key={item.label}>
                  <span className="legend-left">
                    <span className="legend-dot" style={{ background: item.color }} />
                    {item.label}
                  </span>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            className="panel activity-panel"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <div className="panel-header">
              <div>
                <div className="panel-title">Recent activity</div>
                <div className="panel-description">Latest business updates</div>
              </div>
              <button className="text-action">View all <ArrowRight size={14} /></button>
            </div>

            <div className="activity-list">
              {activities.map((activity) => {
                const Icon = activity.icon
                return (
                  <div className="activity-item" key={activity.title}>
                    <div className={`activity-icon ${activity.color}`}>
                      <Icon size={16} />
                    </div>
                    <div className="activity-info">
                      <div className="activity-title">{activity.title}</div>
                      <div className="activity-detail">{activity.detail}</div>
                    </div>
                    <div className="activity-time">
                      <Clock3 size={12} />
                      {activity.time}
                    </div>
                  </div>
                )
              })}
            </div>
          </motion.div>
        </section>

        <footer className="dashboard-footer">
          <div>
            <Leaf size={14} />
            <span>StockSaathi AI</span>
            <span className="footer-divider">·</span>
            <span>Intelligent business, beautifully simple.</span>
          </div>
          <span>Preview dashboard · Demo data</span>
        </footer>
          </>
        ) : (
          <div className="workspace-page">
            {activePage === 'Business Detective' && <BusinessDetective />}
            {activePage === 'Inventory Intelligence' && (
              <>
                <ProductInventory />
                <StockIntelligence />
              </>
            )}
            {activePage === 'Sales & POS' && (
              <>
                <SalesPOS />
                <SalesHistory />
              </>
            )}
            {activePage === 'AI Voice Workspace' && (
              <AIVoiceWorkspace />
            )}
            {activePage === 'Suppliers & Procurement' && (
              <FeaturePlaceholder title="Suppliers & Procurement" description="Prepare supplier orders and track stock procurement." items={['Supplier directory', 'Purchase orders', 'Order and delivery tracking']} />
            )}
            {activePage === 'Demand Radar' && (
              <FeaturePlaceholder title="Demand Radar" description="Understand upcoming demand and identify products at risk of running out." items={['Demand forecasts', 'Stockout warnings', 'Suggested replenishment']} />
            )}
            {activePage === 'What-If Simulator' && (
              <FeaturePlaceholder title="What-If Simulator" description="Explore possible business decisions before applying them." items={['Price change scenarios', 'Stock quantity scenarios', 'Estimated profit impact']} />
            )}
            {activePage === 'Khata & Finance' && (
              <FeaturePlaceholder title="Khata & Finance" description="Keep customer credit and business finances organized." items={['Customer credit ledger', 'Payments due', 'Expense tracking']} />
            )}
            {activePage === 'Branch Operations' && (
              <FeaturePlaceholder title="Branch Operations" description="A central view for stores operating across multiple branches." items={['Branch-wise inventory', 'Stock transfers', 'Consolidated performance']} />
            )}
            {activePage === 'Settings' && (
              <FeaturePlaceholder title="Settings" description="Configure your store profile and preferences." items={['Store details', 'User access', 'Notification preferences']} />
            )}
          </div>
        )}
      </div>
    </main>
  )
}



function FeaturePlaceholder({ title, description, items }) {
  return (
    <section className="feature-placeholder">
      <div className="feature-placeholder-eyebrow">STOCKSAATHI WORKSPACE</div>
      <h1>{title}</h1>
      <p>{description}</p>
      <div className="feature-placeholder-grid">
        {items.map((item, index) => (
          <div className="feature-placeholder-card" key={item}>
            <span className="feature-placeholder-number">0{index + 1}</span>
            <strong>{item}</strong>
            <span className="feature-placeholder-status">Planned workspace module</span>
          </div>
        ))}
      </div>
    </section>
  );
}





function LandingPage({ onGetStarted }) {
  return (
    <div className="ss-landing">
      <nav className="ss-nav">
        <div className="ss-logo">
          <div className="ss-logo-mark">
            <Leaf size={22} />
          </div>
          <span>StockSaathi<span className="ss-logo-ai">.ai</span></span>
        </div>

        <button className="ss-nav-cta" onClick={onGetStarted}>
          Get Started <ArrowRight size={16} />
        </button>
      </nav>

      <main className="ss-hero">
        <div className="ss-hero-copy">
          <div className="ss-eyebrow">
            <span className="ss-eyebrow-dot" />
            INTELLIGENCE FOR EVERY BUSINESS
          </div>

          <h1>
            Business is complex.
            <br />
            <span>We make it</span>
            <br />
            <span className="ss-serif">beautifully simple.</span>
          </h1>

          <p className="ss-hero-description">
            Meet your intelligent business companion.
            Understand your inventory, uncover opportunities,
            and make every decision with confidence.
          </p>

          <div className="ss-hero-actions">
            <button className="ss-primary-cta" onClick={onGetStarted}>
              Get Started
              <ArrowRight size={18} />
            </button>

            <span className="ss-caption">
              Your business deserves a smarter way.
            </span>
          </div>
        </div>

        <div className="ss-visual">
          <div className="ss-visual-orbit ss-orbit-one" />
          <div className="ss-visual-orbit ss-orbit-two" />

          <div className="ss-visual-glow" />

          <div className="ss-floating-label ss-label-top">
            <Sparkles size={15} />
            <span>AI Intelligence</span>
          </div>

          <div className="ss-center-symbol">
            <div className="ss-center-inner">
              <Leaf size={48} strokeWidth={1.4} />
            </div>
          </div>

          <div className="ss-floating-label ss-label-bottom">
            <TrendingUp size={16} />
            <span>Growth, guided.</span>
          </div>

          <div className="ss-visual-caption">
            <span>01 — YOUR BUSINESS CO-PILOT</span>
            <span>BUILT FOR WHAT'S NEXT</span>
          </div>
        </div>
      </main>

      <footer className="ss-footer">
        <div className="ss-footer-brand">
          <span className="ss-footer-dot" />
          STOCKSAATHI AI
        </div>

        <p>Intelligent business. Beautifully simple.</p>

        <span className="ss-footer-year">© 2026</span>
      </footer>
    </div>
  );
}

function App() {
  const [activePage, setActivePage] = useState('Overview');
  const [command, setCommand] = useState('');
  const [showLanding, setShowLanding] = useState(true);

  if (showLanding) {
    return (
      <LandingPage
        onGetStarted={() => setShowLanding(false)}
      />
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
      />

      <Dashboard
        command={command}
        setCommand={setCommand}
        activePage={activePage}
      />
    </div>
  );
}

export default App;
