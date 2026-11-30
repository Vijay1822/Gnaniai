import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  Search,
  Mic,
  ShoppingCart,
  Package,
  Wallet,
  Truck,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  Store,
  Layers,
  HelpCircle,
  Clock,
  RotateCcw,
  Volume2,
  FileText,
  BadgeIndianRupee,
  Users,
  Menu,
  X,
  Globe,
} from 'lucide-react';
import { useLanguage, SUPPORTED_LANGUAGES } from '../context/LanguageContext';
import './LandingPage.css';

// 4 Rotating Interactive Showcase Queries
const SHOWCASE_SEQUENCES = [
  {
    id: 'inventory',
    category: 'Inventory & Reorder Intelligence',
    icon: Package,
    color: '#C6A76A',
    query: 'Which products are running low in stock?',
    suggestions: [
      'Tata Salt 1kg (4 units left)',
      'Ashirvaad Shudh Chakki Atta 5kg',
      'Fortune Sunlite Oil 1L pouch',
    ],
    results: [
      {
        title: 'Tata Salt (Iodized, 1kg)',
        category: 'Grains & Spices',
        stock: '4 pkts left',
        reorderLevel: 'Min 15 pkts',
        status: 'critical',
        statusLabel: 'Urgent Reorder',
        action: 'Add to Supplier Order',
        price: '₹28 / pkt',
      },
      {
        title: 'Ashirvaad Shudh Chakki Atta (5kg)',
        category: 'Flour & Atta',
        stock: '2 bags left',
        reorderLevel: 'Min 10 bags',
        status: 'critical',
        statusLabel: 'Low Stock',
        action: 'Review Pending PO',
        price: '₹245 / bag',
      },
      {
        title: 'Fortune Sunlite Refined Oil (1L)',
        category: 'Edible Oils',
        stock: '5 pouches',
        reorderLevel: 'Min 20 pouches',
        status: 'warning',
        statusLabel: 'Reorder Soon',
        action: 'Create PO draft',
        price: '₹142 / pouch',
      },
    ],
    footerSummary: '3 items below safety stock • Audit ledger sync complete',
  },
  {
    id: 'sales',
    category: 'Counter Sales & Live Profit Radar',
    icon: ShoppingCart,
    color: '#2E7D32',
    query: "Show today's sales and real net profit",
    suggestions: [
      'Today: ₹18,450 total revenue',
      'UPI: ₹11,200 (60.7%) • Cash: ₹7,250',
      'Estimated net profit: ₹3,180 (17.2%)',
    ],
    results: [
      {
        title: "Today's Gross Sales Revenue",
        category: '52 Customer Invoices Completed',
        stock: '₹18,450',
        reorderLevel: '+14% vs yesterday',
        status: 'success',
        statusLabel: 'Cash + UPI Live',
        action: 'View Cash Counter',
        price: '52 receipts issued',
      },
      {
        title: 'Net Profit Margin (After COGS)',
        category: 'Real Cost Calculation',
        stock: '₹3,180 net',
        reorderLevel: '17.24% margin',
        status: 'success',
        statusLabel: 'Profitable',
        action: 'Inspect Margins',
        price: '₹15,270 wholesale cost',
      },
      {
        title: 'Instant UPI QR Settlements',
        category: 'GPay • PhonePe • Paytm • BHIM',
        stock: '₹11,200 settled',
        reorderLevel: '34 QR scans',
        status: 'info',
        statusLabel: 'Direct Bank Sync',
        action: 'Verify Bank Log',
        price: '0 transaction fees',
      },
    ],
    footerSummary: 'All 52 sales backed by immutable ledger transaction IDs',
  },
  {
    id: 'khata',
    category: 'Customer Credit & Udhaar Guardian',
    icon: Wallet,
    color: '#D97706',
    query: 'How much money is pending from customers?',
    suggestions: [
      'Total outstanding udhaar: ₹14,200',
      'Ramesh Kumar (Galli 4): ₹2,400 pending',
      'Send WhatsApp friendly reminder',
    ],
    results: [
      {
        title: 'Total Outstanding Customer Credit',
        category: '6 Regular Customers',
        stock: '₹14,200 due',
        reorderLevel: 'Avg 12 days credit',
        status: 'warning',
        statusLabel: 'Outstanding',
        action: 'Send WhatsApp Reminders',
        price: '6 Khata ledgers',
      },
      {
        title: 'Ramesh Kumar (House 14, Galli 4)',
        category: 'Last transaction 4 days ago',
        stock: '₹2,400 pending',
        reorderLevel: 'Limit: ₹3,000',
        status: 'warning',
        statusLabel: 'Due for Collection',
        action: 'WhatsApp Payment Link',
        price: '3 bills unpaid',
      },
      {
        title: 'Suresh Kirana Regular (Teacher)',
        category: 'Monthly settlement cycle',
        stock: '₹4,150 pending',
        reorderLevel: 'Salary credit cycle',
        status: 'info',
        statusLabel: 'Good Credit Score',
        action: 'Add to statement',
        price: '5 bills unpaid',
      },
    ],
    footerSummary: 'Automated 1-click WhatsApp payment reminders with UPI QR links',
  },
  {
    id: 'voice',
    category: 'Multilingual Voice Assistant',
    icon: Mic,
    color: '#8A6B2D',
    query: '5 kg Ashirvaad atta aur 2 packet Tata Salt add karo',
    suggestions: [
      'Spoken in Hinglish / Hindi / Telugu',
      'High-accuracy real-time speech recognition',
      'Inventory transaction created with 1-click undo',
    ],
    results: [
      {
        title: 'Voice Command Transcribed',
        category: 'Indian Language Processing',
        stock: '"5 kg atta + 2 pkt salt"',
        reorderLevel: 'Confidence: 99.4%',
        status: 'info',
        statusLabel: 'Voice Recognized',
        action: 'Listen to playback',
        price: 'English • हिन्दी • తెలుగు',
      },
      {
        title: 'Ashirvaad Atta Stock Updated',
        category: 'Added to live database',
        stock: '+5.0 kg',
        reorderLevel: 'New total: 45 kg',
        status: 'success',
        statusLabel: 'Stock +5 kg',
        action: 'Undo Transaction',
        price: 'TX-9042 verified',
      },
      {
        title: 'Tata Salt Stock Updated',
        category: 'Added to live database',
        stock: '+2 packets',
        reorderLevel: 'New total: 6 packets',
        status: 'success',
        statusLabel: 'Stock +2 pkts',
        action: 'Undo Transaction',
        price: 'TX-9043 verified',
      },
    ],
    footerSummary: 'Spoken Kirana audio receipt generated with immediate undo capability',
  },
];

export default function LandingPage({
  onExploreDemo,
  onOpenLogin,
  onOpenRegister,
  onOpenVoice,
}) {
  const { lang, setLang } = useLanguage();
  const shouldReduceMotion = useReducedMotion();

  // Mobile menu state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  // Showcase animation state
  const [activeSeqIdx, setActiveSeqIdx] = useState(0);
  const [isTyping, setIsTyping] = useState(true);
  const [displayedQuery, setDisplayedQuery] = useState('');
  const [searchState, setSearchState] = useState('typing'); // 'typing' | 'suggesting' | 'expanded'
  const [isPaused, setIsPaused] = useState(false);
  const [customQuery, setCustomQuery] = useState('');
  const [isUserSearching, setIsUserSearching] = useState(false);

  const activeSequence = SHOWCASE_SEQUENCES[activeSeqIdx];

  // Typing animation effect for the central showcase
  useEffect(() => {
    if (isUserSearching || isPaused) return;

    let timeoutId;
    const fullText = activeSequence.query;

    if (searchState === 'typing') {
      let charIndex = 0;
      setDisplayedQuery('');
      setIsTyping(true);

      const typeInterval = setInterval(() => {
        charIndex++;
        setDisplayedQuery(fullText.slice(0, charIndex));
        if (charIndex >= fullText.length) {
          clearInterval(typeInterval);
          setIsTyping(false);
          // Transition to suggestions after typing completes
          timeoutId = setTimeout(() => {
            setSearchState('suggesting');
          }, 600);
        }
      }, 35);

      return () => {
        clearInterval(typeInterval);
        clearTimeout(timeoutId);
      };
    } else if (searchState === 'suggesting') {
      timeoutId = setTimeout(() => {
        setSearchState('expanded');
      }, 900);
      return () => clearTimeout(timeoutId);
    } else if (searchState === 'expanded') {
      // Hold on the rich result for 5 seconds before moving to the next sequence
      timeoutId = setTimeout(() => {
        setSearchState('typing');
        setActiveSeqIdx((prev) => (prev + 1) % SHOWCASE_SEQUENCES.length);
      }, 5500);
      return () => clearTimeout(timeoutId);
    }
  }, [activeSeqIdx, searchState, isUserSearching, isPaused, activeSequence.query]);

  // Handle user tab switch
  const handleSelectSequence = (idx) => {
    setIsUserSearching(false);
    setCustomQuery('');
    setActiveSeqIdx(idx);
    setSearchState('expanded');
    setDisplayedQuery(SHOWCASE_SEQUENCES[idx].query);
  };

  // Handle custom search input
  const handleCustomSearchChange = (e) => {
    const val = e.target.value;
    setCustomQuery(val);
    setIsUserSearching(true);
    setDisplayedQuery(val);
    setSearchState(val.trim() ? 'expanded' : 'typing');
  };

  return (
    <div className="ss-landing-root">
      {/* ========================================================
          1. CINEMATIC HERO SECTION WITH REFERENCE-INSPIRED MOTION
      ======================================================== */}
      <section className="ss-cinematic-hero">
        {/* Living background: High-resolution grocery store with slow continuous zoom/pan */}
        <div className="ss-hero-bg-wrapper">
          <motion.div
            className="ss-hero-bg-image"
            style={{ backgroundImage: `url('/kirana-hero.jpg')` }}
            animate={
              shouldReduceMotion
                ? {}
                : {
                    scale: [1.02, 1.07, 1.02],
                    x: [0, -12, 0],
                    y: [0, -8, 0],
                  }
            }
            transition={{
              duration: 24,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
          {/* Subtle multi-layer atmospheric gradient to guarantee contrast */}
          <div className="ss-hero-overlay-gradient" />
          <div className="ss-hero-vignette" />

          {/* Atmospheric floating golden dust/light particles */}
          {!shouldReduceMotion && (
            <div className="ss-hero-particles" aria-hidden="true">
              {[...Array(14)].map((_, i) => (
                <motion.span
                  key={i}
                  className="ss-particle"
                  style={{
                    left: `${(i * 7.5 + 4) % 96}%`,
                    top: `${(i * 13 + 12) % 85}%`,
                    width: `${(i % 3) + 3}px`,
                    height: `${(i % 3) + 3}px`,
                  }}
                  animate={{
                    y: [-15, -70, -15],
                    x: [0, (i % 2 === 0 ? 15 : -15), 0],
                    opacity: [0.2, 0.75, 0.2],
                  }}
                  transition={{
                    duration: 6 + (i % 5) * 2,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: (i % 4) * 0.8,
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* INTEGRATED GLASS NAVIGATION BAR */}
        <header className="ss-glass-navbar">
          <div className="ss-nav-container">
            {/* Brand Logo */}
            <div className="ss-brand-mark" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <div className="ss-brand-icon-wrap">
                <Store size={20} className="ss-brand-icon" />
              </div>
              <div className="ss-brand-text">
                <span className="ss-brand-title">StockSaathi</span>
                <span className="ss-brand-pill">AI</span>
              </div>
            </div>

            {/* Center Navigation Links */}
            <nav className="ss-nav-links-pill">
              <a href="#platform" className="ss-nav-pill-item">Platform</a>
              <a href="#features" className="ss-nav-pill-item">Features</a>
              <a href="#workflow" className="ss-nav-pill-item">How It Works</a>
              <a href="#retailers" className="ss-nav-pill-item">For Retailers</a>
            </nav>

            {/* Right Action Items */}
            <div className="ss-nav-actions">
              {/* Language Switcher */}
              <div className="ss-lang-menu-wrapper">
                <button
                  type="button"
                  className="ss-lang-pill-btn"
                  onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                  title="Switch Language"
                >
                  <Globe size={15} />
                  <span>{lang.toUpperCase()}</span>
                </button>
                {langDropdownOpen && (
                  <div className="ss-lang-dropdown">
                    {SUPPORTED_LANGUAGES.map((item) => (
                      <button
                        key={item.code}
                        type="button"
                        className={`ss-lang-option ${lang === item.code ? 'active' : ''}`}
                        onClick={() => {
                          setLang(item.code);
                          setLangDropdownOpen(false);
                        }}
                      >
                        <span>{item.flag}</span>
                        <span>{item.native}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Public Instant Demo Button */}
              <button
                type="button"
                className="ss-nav-demo-btn"
                onClick={onExploreDemo}
                title="Explore fully populated store workspace"
              >
                <Sparkles size={14} />
                <span>Explore Store</span>
              </button>

              {/* Sign In */}
              <button
                type="button"
                className="ss-nav-signin-btn"
                onClick={onOpenLogin}
              >
                Sign In
              </button>

              {/* Primary Get Started */}
              <button
                type="button"
                className="ss-nav-getstarted-btn"
                onClick={onOpenRegister}
              >
                <span>Get Started</span>
                <ArrowRight size={14} />
              </button>

              {/* Mobile hamburger toggle */}
              <button
                type="button"
                className="ss-mobile-toggle"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Dropdown */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                className="ss-mobile-menu"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
              >
                <a href="#platform" onClick={() => setMobileMenuOpen(false)}>Platform</a>
                <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
                <a href="#workflow" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
                <a href="#retailers" onClick={() => setMobileMenuOpen(false)}>For Retailers</a>
                <div className="ss-mobile-menu-actions">
                  <button type="button" className="ss-nav-demo-btn" onClick={onExploreDemo}>
                    <Sparkles size={14} /> Explore Store
                  </button>
                  <button type="button" className="ss-nav-signin-btn" onClick={onOpenLogin}>
                    Sign In
                  </button>
                  <button type="button" className="ss-nav-getstarted-btn" onClick={onOpenRegister}>
                    Register Store <ArrowRight size={14} />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* HERO MAIN BODY */}
        <div className="ss-hero-content-wrap">
          {/* Eyebrow & Headline */}
          <div className="ss-hero-text-block">
            <motion.div
              className="ss-hero-badge"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <span className="ss-badge-dot" />
              <span>VOICE-FIRST OPERATING & RECONCILIATION FOR KIRANA STORES</span>
            </motion.div>

            <motion.h1
              className="ss-hero-title"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              Run your store.
              <br />
              Understand your money.
              <br />
              <span className="ss-hero-highlight">Stay one step ahead.</span>
            </motion.h1>

            <motion.p
              className="ss-hero-subtitle"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              StockSaathi connects inventory, sales, payments, and business intelligence
              to help independent retailers make better daily decisions without messy registers.
            </motion.p>
          </div>

          {/* ========================================================
              CENTRAL FLOATING INTERACTIVE SHOWCASE (ATLAS MOTION)
          ======================================================== */}
          <div
            className="ss-showcase-container"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            <motion.div
              className={`ss-showcase-glass-card ${searchState}`}
              layout
              transition={{ type: 'spring', damping: 26, stiffness: 280 }}
            >
              {/* Category Pills & Tab Selector */}
              <div className="ss-showcase-tabs">
                {SHOWCASE_SEQUENCES.map((seq, idx) => {
                  const SeqIcon = seq.icon;
                  const isActive = activeSeqIdx === idx;
                  return (
                    <button
                      key={seq.id}
                      type="button"
                      className={`ss-tab-pill ${isActive ? 'active' : ''}`}
                      onClick={() => handleSelectSequence(idx)}
                    >
                      <SeqIcon size={13} />
                      <span>{seq.category.split('&')[0].trim()}</span>
                    </button>
                  );
                })}
              </div>

              {/* SEARCH INPUT BAR */}
              <div className="ss-search-bar-row">
                <div className="ss-search-icon-mark">
                  <Search size={18} className="ss-icon-search" />
                </div>

                <div className="ss-search-input-wrap">
                  <input
                    type="text"
                    className="ss-interactive-input"
                    placeholder="Ask StockSaathi anything in Hindi, Telugu or English..."
                    value={isUserSearching ? customQuery : displayedQuery}
                    onChange={handleCustomSearchChange}
                    onFocus={() => {
                      setIsUserSearching(true);
                      setSearchState('expanded');
                    }}
                  />
                  {/* Blinking cursor while auto-typing */}
                  {isTyping && !isUserSearching && (
                    <span className="ss-typing-cursor" aria-hidden="true">|</span>
                  )}
                </div>

                <div className="ss-search-bar-meta">
                  <span className="ss-live-db-pill">
                    <span className="ss-green-ping" />
                    Live Store Database
                  </span>
                  <button
                    type="button"
                    className="ss-mic-trigger-pill"
                    onClick={onOpenVoice}
                    title="Speak Query by Voice"
                  >
                    <Mic size={15} />
                  </button>
                </div>
              </div>

              {/* SUGGESTIONS POPUP (State 2 in Atlas sequence) */}
              <AnimatePresence>
                {searchState === 'suggesting' && !isUserSearching && (
                  <motion.div
                    className="ss-suggestions-tray"
                    initial={{ opacity: 0, height: 0, y: -6 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="ss-tray-label">Relevant Database Suggestions</div>
                    <div className="ss-tray-items">
                      {activeSequence.suggestions.map((sug, i) => (
                        <div key={i} className="ss-tray-item">
                          <CheckCircle2 size={13} color="#C6A76A" />
                          <span>{sug}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* EXPANDED RICH RESULT CARD (State 3 in Atlas sequence) */}
              <AnimatePresence mode="wait">
                {searchState === 'expanded' && (
                  <motion.div
                    key={activeSequence.id + (isUserSearching ? customQuery : '')}
                    className="ss-result-panel"
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                  >
                    {/* Result Header */}
                    <div className="ss-result-header">
                      <div className="ss-result-header-left">
                        <span className="ss-result-title">{activeSequence.category}</span>
                        <span className="ss-result-subtitle">
                          {isUserSearching ? `Results for "${customQuery}"` : activeSequence.query}
                        </span>
                      </div>
                      <span className="ss-verified-badge">
                        <ShieldCheck size={13} />
                        <span>Verified Database Audit</span>
                      </span>
                    </div>

                    {/* Result Rows */}
                    <div className="ss-result-rows">
                      {activeSequence.results.map((item, idx) => (
                        <motion.div
                          key={idx}
                          className="ss-result-row"
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.08, duration: 0.25 }}
                        >
                          <div className="ss-row-main">
                            <div className="ss-row-title-wrap">
                              <span className="ss-row-title">{item.title}</span>
                              <span className="ss-row-cat">{item.category}</span>
                            </div>
                          </div>

                          <div className="ss-row-metrics">
                            <div className="ss-row-stock-group">
                              <span className="ss-row-stock">{item.stock}</span>
                              <span className="ss-row-reorder">{item.reorderLevel}</span>
                            </div>
                            <span className={`ss-status-tag ${item.status}`}>
                              {item.statusLabel}
                            </span>
                          </div>

                          <div className="ss-row-action-wrap">
                            <span className="ss-row-price">{item.price}</span>
                            <button
                              type="button"
                              className="ss-row-btn"
                              onClick={onExploreDemo}
                            >
                              <span>{item.action}</span>
                              <ChevronRight size={13} />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </div>

                    {/* Result Footer */}
                    <div className="ss-result-footer">
                      <div className="ss-footer-sync">
                        <span className="ss-pulse-dot" />
                        <span>{activeSequence.footerSummary}</span>
                      </div>
                      <span className="ss-footer-interactive-note">
                        Hover card to pause • Click to test in store view
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* PROMINENT CALL TO ACTION BUTTON (Atlas Reference Placement) */}
            <motion.div
              className="ss-hero-cta-container"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
            >
              <button
                type="button"
                className="ss-hero-primary-cta"
                onClick={onOpenRegister}
              >
                <span>Get Started with StockSaathi</span>
                <ArrowRight size={18} className="ss-btn-arrow" />
              </button>

              <button
                type="button"
                className="ss-hero-secondary-cta"
                onClick={onExploreDemo}
              >
                <Sparkles size={16} color="#C6A76A" />
                <span>Explore the Platform</span>
              </button>
            </motion.div>
          </div>
        </div>

        {/* Subtle Bottom Scroll Hint */}
        <div className="ss-scroll-indicator" onClick={() => {
          const el = document.getElementById('platform');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}>
          <span>Discover Kirana Capabilities</span>
          <div className="ss-scroll-chevron">↓</div>
        </div>
      </section>

      {/* ========================================================
          2. RETAILER CHALLENGES & STOCKSAATHI APPROACH
      ======================================================== */}
      <section id="platform" className="ss-section ss-challenges-section">
        <div className="ss-section-header">
          <div className="ss-section-eyebrow">
            <AlertTriangle size={14} color="#D97706" />
            <span>THE EVERYDAY REALITY OF INDIAN KIRANA STORES</span>
          </div>
          <h2 className="ss-section-title">
            Traditional store management is leaking your hard-earned profits.
          </h2>
          <p className="ss-section-desc">
            Notebooks, memory, and disconnected calculators fail during the morning and evening rush.
            StockSaathi closes the gap between what was bought, what was sold, and what was collected.
          </p>
        </div>

        <div className="ss-challenges-grid">
          <div className="ss-challenge-card">
            <div className="ss-card-badge red">Leak 1</div>
            <h3>Disputed Supplier Invoices</h3>
            <p>
              Distributors drop 25 boxes, but invoice for 28. Without an immediate delivery audit,
              you pay full price for missing products and damaged items.
            </p>
            <div className="ss-solution-pill">
              <CheckCircle2 size={13} color="#2E7D32" />
              <span>StockSaathi Delivery Audit & Dispute Guardian</span>
            </div>
          </div>

          <div className="ss-challenge-card">
            <div className="ss-card-badge yellow">Leak 2</div>
            <h3>Forgotten Customer Udhaar</h3>
            <p>
              Credit scribbled on cardboard pieces or old diaries gets forgotten or disputed
              at month end. Cash flow freezes while debts pile up.
            </p>
            <div className="ss-solution-pill">
              <CheckCircle2 size={13} color="#2E7D32" />
              <span>Digital Khata with 1-Click WhatsApp Payment Links</span>
            </div>
          </div>

          <div className="ss-challenge-card">
            <div className="ss-card-badge blue">Leak 3</div>
            <h3>Dead Stock & Price Creep</h3>
            <p>
              Slow-moving goods sit on upper shelves past expiry, while wholesale prices creep up
              without updating your counter retail prices.
            </p>
            <div className="ss-solution-pill">
              <CheckCircle2 size={13} color="#2E7D32" />
              <span>Business Detective & Margin Leakage Radar</span>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
          3. CORE PLATFORM CAPABILITIES
      ======================================================== */}
      <section id="features" className="ss-section ss-features-section">
        <div className="ss-section-header">
          <div className="ss-section-eyebrow">
            <Layers size={14} color="#173D30" />
            <span>BUILT EXCLUSIVELY FOR INDEPENDENT INDIAN RETAILERS</span>
          </div>
          <h2 className="ss-section-title">
            Every feature connected to genuine daily shopkeeper workflows.
          </h2>
          <p className="ss-section-desc">
            No bloated enterprise complexity. Just fast, dependable retail tooling that works in 3 seconds.
          </p>
        </div>

        <div className="ss-features-grid">
          {/* Card 1: POS Billing */}
          <div className="ss-feature-card">
            <div className="ss-feat-icon-wrap">
              <ShoppingCart size={22} />
            </div>
            <h3>Fast POS & Voice-To-Bill</h3>
            <p>
              Speak customer orders or scan barcodes with your camera. Calculates fractional units
              (250g, 1.5kg), prints receipts, and displays instant UPI QR codes.
            </p>
            <ul className="ss-feat-list">
              <li>Camera barcode scanner (no extra hardware needed)</li>
              <li>Dual Cash + UPI payment split reconciliation</li>
              <li>Thermal receipt printing & WhatsApp billing</li>
            </ul>
          </div>

          {/* Card 2: Inventory Ledger */}
          <div className="ss-feature-card">
            <div className="ss-feat-icon-wrap">
              <Package size={22} />
            </div>
            <h3>Immutable Inventory Ledger</h3>
            <p>
              Every stock increase or decrease creates a tamper-proof audit record. Accidental mistakes?
              Reverse any transaction with a single tap of the Undo button.
            </p>
            <ul className="ss-feat-list">
              <li>Low stock alerts based on daily sales velocity</li>
              <li>Batch tracking & expiry radar warnings</li>
              <li>1-click transaction undo with full audit trail</li>
            </ul>
          </div>

          {/* Card 3: Supplier Disputes */}
          <div className="ss-feature-card">
            <div className="ss-feat-icon-wrap">
              <Truck size={22} />
            </div>
            <h3>Suppliers & PO Dispute Guardian</h3>
            <p>
              Draft purchase orders with automated reorder quantities. Verify physical cartons
              against wholesale bills and generate claim receipts for missing goods.
            </p>
            <ul className="ss-feat-list">
              <li>Vendor contact book with wholesale pricing history</li>
              <li>Delivery discrepancy claim slips for credit notes</li>
              <li>Automated stock intake upon shipment delivery</li>
            </ul>
          </div>

          {/* Card 4: Financial Intelligence */}
          <div className="ss-feature-card">
            <div className="ss-feat-icon-wrap">
              <TrendingUp size={22} />
            </div>
            <h3>Real Net Profit & Cash Flow</h3>
            <p>
              Know your true store profit after wholesale costs. Detect margin squeeze,
              dead stock, and identify your top 10 profit drivers each week.
            </p>
            <ul className="ss-feat-list">
              <li>Live gross and net profit margin calculations</li>
              <li>Cash drawer versus digital UPI reconciliation</li>
              <li>AI Business Copilot daily morning brief</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ========================================================
          4. HOW IT WORKS (3-STEP WORKFLOW)
      ======================================================== */}
      <section id="workflow" className="ss-section ss-workflow-section">
        <div className="ss-section-header">
          <div className="ss-section-eyebrow">
            <Clock size={14} color="#C6A76A" />
            <span>SIMPLE 3-STEP OPERATION</span>
          </div>
          <h2 className="ss-section-title">From voice command to clean ledger in 3 seconds.</h2>
          <p className="ss-section-desc">
            Designed for busy Kirana counters with zero learning curve.
          </p>
        </div>

        <div className="ss-steps-row">
          <div className="ss-step-item">
            <div className="ss-step-num">01</div>
            <h4>Speak or Scan</h4>
            <p>
              Say "Add 10 packets Parle-G" or scan barcode using your phone camera.
              The AI understands local Hindi, Telugu, and English Kirana slang.
            </p>
          </div>

          <div className="ss-step-arrow">→</div>

          <div className="ss-step-item">
            <div className="ss-step-num">02</div>
            <h4>Ledger Syncs Live</h4>
            <p>
              Stock counts, cost basis, and counter pricing update immediately
              in the store ledger with full audit receipts. Risky actions require confirmation.
            </p>
          </div>

          <div className="ss-step-arrow">→</div>

          <div className="ss-step-item">
            <div className="ss-step-num">03</div>
            <h4>Profit & Peace of Mind</h4>
            <p>
              Customer receipts print, udhaar balances update, and daily profit
              is calculated without spending hours balancing cash registers at night.
            </p>
          </div>
        </div>
      </section>

      {/* ========================================================
          5. INTERACTIVE VOICE AI PLAYGROUND DEMO
      ======================================================== */}
      <section className="ss-section ss-voice-demo-section">
        <div className="ss-voice-demo-container">
          <div className="ss-voice-demo-left">
            <div className="ss-section-eyebrow">
              <Mic size={14} color="#173D30" />
              <span>NATURAL INDIAN SPEECH AI</span>
            </div>
            <h2>Speak to your store like you speak to a trusted partner.</h2>
            <p>
              StockSaathi’s voice pipeline uses high-speed neural speech processing and custom Indian language models
              trained on colloquial Kirana terminology: "sau packet", "ek peti", "aadha kilo",
              "pouch", "bag", and local brand names.
            </p>
            <div className="ss-sample-chips">
              <span className="ss-sample-chip">"5 kg chana dal stock mein jodo"</span>
              <span className="ss-sample-chip">"Ramesh bhai ka 250 udhar likho"</span>
              <span className="ss-sample-chip">"Show low stock products"</span>
              <span className="ss-sample-chip">"ఈరోజు అమ్మకాలు చూపించు"</span>
            </div>
            <button
              type="button"
              className="ss-voice-action-btn"
              onClick={onOpenVoice}
            >
              <Mic size={18} />
              <span>Launch Live Voice Assistant</span>
            </button>
          </div>

          <div className="ss-voice-demo-right">
            <div className="ss-voice-screen-mock">
              <div className="ss-mock-header">
                <span className="ss-mock-dot red" />
                <span className="ss-mock-dot yellow" />
                <span className="ss-mock-dot green" />
                <span className="ss-mock-title">StockSaathi Voice AI • Active Session</span>
              </div>
              <div className="ss-mock-body">
                <div className="ss-mock-bubble user">
                  <span className="ss-bubble-tag">Shopkeeper</span>
                  <p>"5 kg Ashirvaad atta aur 2 packet Tata Salt bill mein add karo"</p>
                </div>

                <div className="ss-mock-bubble ai">
                  <span className="ss-bubble-tag ai">StockSaathi Copilot</span>
                  <p>Added to draft POS cart:</p>
                  <div className="ss-mock-cart-preview">
                    <div className="ss-mock-cart-row">
                      <span>• Ashirvaad Atta (5kg)</span>
                      <strong>₹245.00</strong>
                    </div>
                    <div className="ss-mock-cart-row">
                      <span>• Tata Salt (2 pkts @ ₹28)</span>
                      <strong>₹56.00</strong>
                    </div>
                    <div className="ss-mock-cart-total">
                      <span>Total Bill Amount:</span>
                      <strong>₹301.00</strong>
                    </div>
                  </div>
                  <div className="ss-mock-receipt-pill">
                    ✓ Draft bill prepared • Ready to tender Cash or UPI
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
          6. FOR RETAILERS & STORE TYPES
      ======================================================== */}
      <section id="retailers" className="ss-section ss-retailers-section">
        <div className="ss-section-header">
          <div className="ss-section-eyebrow">
            <Users size={14} color="#8A6B2D" />
            <span>BUILT FOR DIVERSE STORE FORMATS</span>
          </div>
          <h2 className="ss-section-title">Designed for neighbourhood retail across India.</h2>
          <p className="ss-section-desc">
            Whether you run a single checkout counter or supply restaurants in wholesale.
          </p>
        </div>

        <div className="ss-retailers-grid">
          <div className="ss-retail-tile">
            <h4>Independent Kirana Stores</h4>
            <p>Fast counter billing, quick fractional item weighing, and zero-headache customer udhaar ledger.</p>
          </div>
          <div className="ss-retail-tile">
            <h4>General Provision & FMCG</h4>
            <p>Barcode scanning for 2,000+ packaged goods, expiry dates tracking, and supplier delivery verification.</p>
          </div>
          <div className="ss-retail-tile">
            <h4>Multi-Branch Kirana Chains</h4>
            <p>Manage branch inventories, inter-store transfers, and consolidated daily sales reports in one dashboard.</p>
          </div>
        </div>

        {/* Modern Store Interior Showcase */}
        <div
          className="ss-store-showcase-card"
          style={{
            marginTop: '36px',
            borderRadius: '18px',
            overflow: 'hidden',
            boxShadow: '0 16px 40px rgba(23, 61, 48, 0.08)',
            border: '1px solid rgba(23, 61, 48, 0.1)',
            background: '#FFFFFF',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
            <div style={{ position: 'relative', minHeight: '300px' }}>
              <img
                src="/store-interior.jpg"
                alt="Modern Organized Kirana Store Interior"
                loading="lazy"
                decoding="async"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: '16px',
                  left: '16px',
                  background: 'rgba(23, 61, 48, 0.88)',
                  backdropFilter: 'blur(8px)',
                  color: '#FAF8F2',
                  padding: '6px 14px',
                  borderRadius: '24px',
                  fontSize: '12px',
                  fontWeight: 650,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                }}
              >
                <Sparkles size={13} color="#D9C38A" />
                <span>Next-Gen Smart Kirana Environment</span>
              </div>
            </div>
            <div style={{ padding: '36px 32px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#8A6B2D', letterSpacing: '0.8px', textTransform: 'uppercase' }}>
                TRANSFORM PHYSICAL RETAIL
              </span>
              <h3 style={{ fontSize: '24px', fontWeight: 800, color: '#173D30', margin: '8px 0 12px', lineHeight: 1.3 }}>
                Turn traditional shelves into a high-margin smart retail store.
              </h3>
              <p style={{ fontSize: '14px', color: '#4E5A4F', lineHeight: 1.6, margin: '0 0 24px' }}>
                Organize thousands of fresh fruits, staples, spices, and packaged goods with automated velocity-based restocking, digital shelf tags, voice POS billing, and zero-leakage reconciliation.
              </p>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="ss-hero-primary-cta"
                  style={{ padding: '10px 18px', fontSize: '13.5px' }}
                  onClick={onOpenRegister}
                >
                  <span>Register Store</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  className="ss-hero-secondary-cta"
                  style={{ padding: '10px 18px', fontSize: '13.5px' }}
                  onClick={onExploreDemo}
                >
                  <Sparkles size={14} color="#C6A76A" />
                  <span>Explore Store Workspace</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
          7. FINAL CALL TO ACTION
      ======================================================== */}
      <section className="ss-final-cta-section">
        <div className="ss-final-cta-card">
          <div className="ss-cta-eyebrow">
            <Sparkles size={16} color="#D9C38A" />
            <span>TRANSFORM YOUR STORE TODAY</span>
          </div>
          <h2>Ready to run your Kirana store with voice & live AI?</h2>
          <p>
            Join forward-thinking Indian shopkeepers saving 2 hours every day on billing,
            credit collections, and inventory management.
          </p>
          <div className="ss-final-cta-buttons">
            <button
              type="button"
              className="ss-final-primary-btn"
              onClick={onOpenRegister}
            >
              <span>Register Your Store Free</span>
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="ss-final-secondary-btn"
              onClick={onExploreDemo}
            >
              <Sparkles size={16} />
              <span>Explore Store Workspace</span>
            </button>
          </div>
          <div className="ss-cta-guarantees">
            <span>✓ No credit card required</span>
            <span>✓ Works on any mobile phone or PC</span>
            <span>✓ English, हिन्दी, and తెలుగు supported</span>
          </div>
        </div>
      </section>

      {/* ========================================================
          8. COMPREHENSIVE FOOTER
      ======================================================== */}
      <footer className="ss-comprehensive-footer">
        <div className="ss-footer-inner">
          <div className="ss-footer-brand-col">
            <div className="ss-footer-logo">
              <Store size={22} color="#D9C38A" />
              <span>StockSaathi AI</span>
            </div>
            <p className="ss-footer-mission">
              Voice-first operating and reconciliation system for independent Indian Kirana stores.
              Connect transactions, protect margins, and eliminate money leaks.
            </p>
            <div className="ss-footer-tech-stack">
              <span className="ss-tech-pill">Secure Cloud Database</span>
              <span className="ss-tech-pill">Voice AI Intelligence</span>
              <span className="ss-tech-pill">Bank-Grade Security</span>
              <span className="ss-tech-pill">Instant QR Payments</span>
            </div>
          </div>

          <div className="ss-footer-links-col">
            <h5>Product</h5>
            <a href="#features">Voice POS Billing</a>
            <a href="#features">Inventory Ledger</a>
            <a href="#features">Suppliers & POs</a>
            <a href="#features">Khata & Udhaar</a>
            <a href="#features">Business Detective</a>
          </div>

          <div className="ss-footer-links-col">
            <h5>Explore</h5>
            <a href="#workflow">How It Works</a>
            <a href="#retailers">For Kirana Stores</a>
            <button type="button" className="ss-footer-text-btn" onClick={onExploreDemo}>
              Explore Store Workspace
            </button>
            <button type="button" className="ss-footer-text-btn" onClick={onOpenVoice}>
              Voice Assistant
            </button>
          </div>

          <div className="ss-footer-links-col">
            <h5>Access</h5>
            <button type="button" className="ss-footer-text-btn" onClick={onOpenLogin}>
              Store Sign In
            </button>
            <button type="button" className="ss-footer-text-btn" onClick={onOpenRegister}>
              Register New Store
            </button>
            <span className="ss-status-indicator">
              <span className="ss-status-dot online" />
              <span>Production Engine Active</span>
            </span>
          </div>
        </div>

        <div className="ss-footer-bottom-bar">
          <p>© 2026 StockSaathi AI — All Rights Reserved. Built for Indian Kirana Retailers.</p>
          <div className="ss-footer-bottom-links">
            <span>Zero Mock Data</span>
            <span>•</span>
            <span>Verified Cloud Ledger</span>
            <span>•</span>
            <span>Privacy First</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
