import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  ChevronRight,
  ChevronLeft,
  X,
  Compass,
  CheckCircle2,
  Mic,
  ScanBarcode,
  Package,
  ShoppingCart,
  Wallet,
  LayoutDashboard,
  Store,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const TOUR_CONTENT = {
  en: [
    {
      target: '[data-tour="brand-logo"]',
      title: 'Welcome to StockSaathi AI',
      desc: 'Voice-first operating & intelligence system tailored specifically for Indian Kirana stores. Manage inventory, quick POS billing, suppliers, and customer udhaar with natural speech.',
      route: 'Overview',
      badge: 'Step 1 of 8',
      icon: Store,
    },
    {
      target: '[data-tour="overview-metrics"]',
      title: 'Store Overview & Live Profits',
      desc: 'Your central command deck. Real-time stock valuation, daily cash/UPI sales, live net profit margins, and critical reorder alerts calculated directly from your database.',
      route: 'Overview',
      badge: 'Step 2 of 8',
      icon: LayoutDashboard,
    },
    {
      target: '[data-tour="catalog-stats"]',
      title: 'My Stock & Reorder Intelligence',
      desc: 'Never run out of essential grains or oils. Track exact quantities, batches, expiry alerts, and immutable inventory transaction ledgers with zero guesswork.',
      route: 'Inventory Intelligence',
      badge: 'Step 3 of 8',
      icon: Package,
    },
    {
      target: '[data-tour="pos-cart-panel"]',
      title: 'Fast POS & Customer Billing',
      desc: 'Serve counter customers in seconds! Build draft carts via voice or barcode, apply discounts, generate branded receipts, and accept seamless UPI QR or cash payments.',
      route: 'Sales & POS',
      badge: 'Step 4 of 8',
      icon: ShoppingCart,
    },
    {
      target: '[data-tour="btn-barcode-scan"]',
      title: 'Universal Barcode Scanner',
      desc: 'Instant camera scanning for all packaged products (Parle-G, Maggi, Tata Salt). Compatible with any device camera or hand scanner without extra browser plugins.',
      route: 'Sales & POS',
      badge: 'Step 5 of 8',
      icon: ScanBarcode,
    },
    {
      target: '[data-tour="voice-fab"]',
      title: 'Hands-Free AI Voice Assistant',
      desc: 'Tap this mic or speak naturally in Hindi, Telugu, or English. Try saying "Open inventory", "Show today\'s sales", or "Add 5 packets surf excel".',
      route: 'AI Voice Workspace',
      badge: 'Step 6 of 8',
      icon: Mic,
    },
    {
      target: '[data-tour="khata-metrics"]',
      title: 'Khata, Udhaar & Profit Guardian',
      desc: 'Record customer credit, track pending supplier payments, and let the AI detective catch price leaks or slow-moving dead stock before it hurts your cash flow.',
      route: 'Khata & Finance',
      badge: 'Step 7 of 8',
      icon: Wallet,
    },
    {
      target: null, // Center modal
      title: 'You are Ready to Run Your Store!',
      desc: 'StockSaathi is configured for your kirana shop. You can restart this tour anytime from the top bar or by asking the AI Voice Assistant "Help me explore".',
      route: 'Overview',
      badge: 'Step 8 of 8',
      icon: Sparkles,
      isFinish: true,
    },
  ],
  hi: [
    {
      target: '[data-tour="brand-logo"]',
      title: 'स्टॉकसाथी AI में आपका स्वागत है',
      desc: 'भारतीय किराना दुकानों के लिए विशेष रूप से निर्मित वॉइस-फर्स्ट ऑपरेटिंग सिस्टम। बोलकर स्टॉक, बिलिंग, सप्लायर और उधार खाता संभालें।',
      route: 'Overview',
      badge: 'चरण 1 / 8',
      icon: Store,
    },
    {
      target: '[data-tour="overview-metrics"]',
      title: 'दुकान डैशबोर्ड और लाइव मुनाफा',
      desc: 'आपकी दुकान का मुख्य कंट्रोल। कुल स्टॉक मूल्य, आज की बिक्री, वास्तविक मुनाफा और कम स्टॉक की सूचनाएं रीयल-टाइम में देखें।',
      route: 'Overview',
      badge: 'चरण 2 / 8',
      icon: LayoutDashboard,
    },
    {
      target: '[data-tour="catalog-stats"]',
      title: 'स्टॉक और रीऑर्डर जानकारी',
      desc: 'दाल, तेल या साबुन कभी खत्म न हो। सटीक मात्रा, एक्सपायरी अलर्ट और स्टॉक में बदलाव का पूरा रिकॉर्ड रखें।',
      route: 'Inventory Intelligence',
      badge: 'चरण 3 / 8',
      icon: Package,
    },
    {
      target: '[data-tour="pos-cart-panel"]',
      title: 'तेज़ बिलिंग और काउंटर बिक्री',
      desc: 'ग्राहकों को तुरंत बिल दें! बोलकर सामान जोड़ें या बारकोड स्कैन करें, नकद या UPI QR से तुरंत भुगतान स्वीकार करें।',
      route: 'Sales & POS',
      badge: 'चरण 4 / 8',
      icon: ShoppingCart,
    },
    {
      target: '[data-tour="btn-barcode-scan"]',
      title: 'कैमरा बारकोड स्कैनर',
      desc: 'पारले-जी, मैगी, टाटा नमक जैसे पैकेट तुरंत स्कैन करें। किसी भी मोबाइल या कंप्यूटर कैमरे पर तुरंत काम करता है।',
      route: 'Sales & POS',
      badge: 'चरण 5 / 8',
      icon: ScanBarcode,
    },
    {
      target: '[data-tour="voice-fab"]',
      title: 'बोलकर काम करने वाला वॉइस AI',
      desc: 'माइक पर टैप करें और हिंदी में कहें: "इन्वेंट्री खोलो", "आज की बिक्री बताओ", या "5 पैकेट सर्फ एक्सेल जोड़ो"।',
      route: 'AI Voice Workspace',
      badge: 'चरण 6 / 8',
      icon: Mic,
    },
    {
      target: '[data-tour="khata-metrics"]',
      title: 'खाता, उधारी और मुनाफा सुरक्षा',
      desc: 'ग्राहकों का उधार, सप्लायर के बकाये और नुकसान कराने वाले धीमे बिकने वाले सामान की तुरंत पहचान करें।',
      route: 'Khata & Finance',
      badge: 'चरण 7 / 8',
      icon: Wallet,
    },
    {
      target: null,
      title: 'आपकी किराना दुकान पूरी तरह तैयार है!',
      desc: 'स्टॉकसाथी आपकी दुकान संभालने के लिए तैयार है। आप ऊपर मेन्यू से या वॉइस असिस्टेंट से कभी भी यह टूर दोबारा देख सकते हैं।',
      route: 'Overview',
      badge: 'चरण 8 / 8',
      icon: Sparkles,
      isFinish: true,
    },
  ],
  te: [
    {
      target: '[data-tour="brand-logo"]',
      title: 'స్టాక్‌సాథీ AI కి స్వాగతం',
      desc: 'భారతీయ కిరాణా దుకాణాల కోసం ప్రత్యేకంగా రూపొందించిన వాయిస్-ఫస్ట్ బిజినెస్ సిస్టమ్. మాటలతోనే సరుకుల నిల్వ, బిల్లింగ్, ఉధార ఖాతా నిర్వహించండి.',
      route: 'Overview',
      badge: 'దశ 1 / 8',
      icon: Store,
    },
    {
      target: '[data-tour="overview-metrics"]',
      title: 'షాప్ డ్యాష్‌బోర్డ్ & లాభాల వివరాలు',
      desc: 'మీ దుకాణం ప్రధాన సమాచారం. మొత్తం సరుకు విలువ, నేటి నగదు/UPI అమ్మకాలు, నికర లాభం మరియు రీ-ఆర్డర్ హెచ్చరికలు ఇక్కడే చూడండి.',
      route: 'Overview',
      badge: 'దశ 2 / 8',
      icon: LayoutDashboard,
    },
    {
      target: '[data-tour="catalog-stats"]',
      title: 'నా సరుకులు (ఇన్వెంటరీ)',
      desc: 'బియ్యం, పప్పు, నూనె సరుకులు అయిపోకముందే హెచ్చరికలు పొందండి. ప్రతి వస్తువు కచ్చితమైన నిల్వ మరియు లావాదేవీల రికార్డు.',
      route: 'Inventory Intelligence',
      badge: 'దశ 3 / 8',
      icon: Package,
    },
    {
      target: '[data-tour="pos-cart-panel"]',
      title: 'వేగవంతమైన కౌంటర్ బిల్లింగ్',
      desc: 'సెకన్లలో కస్టమర్ రసీదులు తయారు చేయండి. మాటలతోనే వస్తువులు చేర్చి, నగదు లేదా UPI QR ద్వారా చెల్లింపులు పొందండి.',
      route: 'Sales & POS',
      badge: 'దశ 4 / 8',
      icon: ShoppingCart,
    },
    {
      target: '[data-tour="btn-barcode-scan"]',
      title: 'లైవ్ కెమెరా బార్‌కోడ్ స్కానర్',
      desc: 'ప్యాక్ చేసిన వస్తువులను కెమెరాతో నేరుగా స్కాన్ చేయండి. ప్రత్యేక సాఫ్ట్‌వేర్ లేకుండా అన్ని పరికరాల్లో పని చేస్తుంది.',
      route: 'Sales & POS',
      badge: 'దశ 5 / 8',
      icon: ScanBarcode,
    },
    {
      target: '[data-tour="voice-fab"]',
      title: 'వాయిస్ AI అసిస్టెంట్',
      desc: 'ఈ మైక్ పై నొక్కి తెలుగులో మాట్లాడండి: "ఇన్వెంటరీ ఓపెన్ చెయ్యి", "ఈరోజు అమ్మకాలు చూపించు", లేదా "5 ప్యాకెట్ల సబ్బు జోడించు".',
      route: 'AI Voice Workspace',
      badge: 'దశ 6 / 8',
      icon: Mic,
    },
    {
      target: '[data-tour="khata-metrics"]',
      title: 'ఖాతా, ఉధార & లాభాల రక్షణ',
      desc: 'కస్టమర్ల బాకీలు, సప్లయర్స్ పేమెంట్స్ మరియు అమ్ముడుపోని సరుకులను పసిగట్టి మీ వ్యాపార లాభాలను పెంచుకోండి.',
      route: 'Khata & Finance',
      badge: 'దశ 7 / 8',
      icon: Wallet,
    },
    {
      target: null,
      title: 'మీ కిరాణా షాప్ సిద్ధంగా ఉంది!',
      desc: 'స్టాక్‌సాథీ మీ దుకాణ నిర్వహణకు సిద్ధంగా ఉంది. ఎప్పుడైనా ఈ గైడ్ మళ్ళీ చూడడానికి పైభాగంలోని టూర్ బటన్ నొక్కండి.',
      route: 'Overview',
      badge: 'దశ 8 / 8',
      icon: Sparkles,
      isFinish: true,
    },
  ],
};

export default function WebsiteTour({ isOpen, onClose, onNavigate }) {
  const { lang } = useLanguage();
  const [currentStep, setCurrentStep] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [cardCoords, setCardCoords] = useState({ top: null, left: null, bottom: null, right: null });

  const activeLang = ['en', 'hi', 'te'].includes(lang) ? lang : 'en';
  const steps = TOUR_CONTENT[activeLang] || TOUR_CONTENT.en;
  const current = steps[currentStep] || steps[0];
  const isLast = currentStep === steps.length - 1;

  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(0);
      setTargetRect(null);
      return;
    }

    // Auto-navigate to step's workspace route
    if (current?.route && onNavigate) {
      onNavigate(current.route);
    }

    let active = true;
    let pollCount = 0;
    let pollInterval = null;

    const calculatePlacement = () => {
      if (!active) return;

      if (!current?.target) {
        // Centered modal for finish step
        setTargetRect(null);
        setCardCoords({ isCenter: true });
        return;
      }

      if (current.target === '[data-tour="brand-logo"]') {
        const sb = document.querySelector('.sidebar');
        if (sb && sb.scrollTop > 0) sb.scrollTop = 0;
      }

      const el = document.querySelector(current.target);
      if (!el) {
        pollCount++;
        if (pollCount >= 10) {
          setTargetRect(null);
          setCardCoords({ isCenter: true });
        }
        return;
      }

      // Check if element is in view; if partially hidden, scroll it into view
      const initialRect = el.getBoundingClientRect();
      const winWidth = window.innerWidth;
      const winHeight = window.innerHeight;

      if (
        initialRect.top < 0 ||
        initialRect.bottom > winHeight ||
        initialRect.left < 0 ||
        initialRect.right > winWidth
      ) {
        try {
          el.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
        } catch (_) {}
      }

      const rect = el.getBoundingClientRect();

      // Ensure rect is valid and visible on screen
      if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < winHeight) {
        const pad = 8;
        const top = Math.max(6, rect.top - pad);
        const left = Math.max(6, rect.left - pad);
        const width = Math.min(winWidth - left - 6, rect.width + pad * 2);
        const height = Math.min(winHeight - top - 6, rect.height + pad * 2);

        setTargetRect({ top, left, width, height });

        const cardWidth = Math.min(440, winWidth - 32);
        let cTop = null;
        let cLeft = null;
        let cBottom = null;
        let cRight = null;

        // Special case: Floating Voice Action Button
        if (current.target.includes('voice-fab')) {
          cBottom = 96;
          cRight = 24;
        } else if (rect.left < 280 && winWidth > 860) {
          // Sidebar element on desktop: place card to right of sidebar
          cLeft = Math.min(rect.right + 20, winWidth - cardWidth - 20);
          cTop = Math.max(20, Math.min(rect.top - 20, winHeight - 360));
        } else if (rect.bottom + 340 < winHeight) {
          // Target in upper part of screen: place card below target
          cTop = rect.bottom + 16;
          cLeft = Math.max(16, Math.min(rect.left, winWidth - cardWidth - 16));
        } else if (rect.top > 340) {
          // Target in lower part of screen: place card above target
          cBottom = winHeight - rect.top + 16;
          cLeft = Math.max(16, Math.min(rect.left, winWidth - cardWidth - 16));
        } else if (winWidth - rect.right > cardWidth + 24) {
          // Place to right of target
          cLeft = rect.right + 16;
          cTop = Math.max(20, Math.min(rect.top, winHeight - 340));
        } else if (rect.left > cardWidth + 24) {
          // Place to left of target
          cRight = winWidth - rect.left + 16;
          cTop = Math.max(20, Math.min(rect.top, winHeight - 340));
        } else {
          // Fallback centered
          setCardCoords({ isCenter: true });
          return;
        }

        setCardCoords({ top: cTop, left: cLeft, bottom: cBottom, right: cRight, isCenter: false });
      } else {
        setTargetRect(null);
        setCardCoords({ isCenter: true });
      }
    };

    // Calculate immediately and also poll every 200ms to handle route changes & async loads
    calculatePlacement();
    pollInterval = setInterval(calculatePlacement, 250);

    window.addEventListener('resize', calculatePlacement);
    window.addEventListener('scroll', calculatePlacement, true);

    return () => {
      active = false;
      if (pollInterval) clearInterval(pollInterval);
      window.removeEventListener('resize', calculatePlacement);
      window.removeEventListener('scroll', calculatePlacement, true);
    };
  }, [isOpen, currentStep, current, onNavigate]);

  if (!isOpen) return null;

  const handleNext = () => {
    if (isLast) {
      try {
        localStorage.setItem('stocksaathi_tour_completed', 'true');
      } catch (_) {}
      onClose();
    } else {
      setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => Math.max(prev - 1, 0));
    }
  };

  const StepIcon = current.icon || Compass;

  return (
    <AnimatePresence>
      <div
        className="website-tour-overlay"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          pointerEvents: 'auto',
        }}
      >
        {/* Gentle Translucent Backdrop */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(15, 34, 26, 0.42)',
            transition: 'background-color 0.2s',
          }}
          onClick={onClose}
        />

        {/* Illuminated Spotlight Cutout */}
        {targetRect && (
          <div
            style={{
              position: 'fixed',
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
              borderRadius: '12px',
              border: '2.5px solid #C6A76A',
              boxShadow: '0 0 0 9999px rgba(15, 34, 26, 0.42), 0 0 24px rgba(198, 167, 106, 0.55)',
              pointerEvents: 'none',
              transition: 'all 0.24s cubic-bezier(0.2, 0, 0, 1)',
              zIndex: 10000,
            }}
          />
        )}

        {/* Tour Information Card */}
        <div
          style={
            cardCoords.isCenter
              ? {
                  position: 'fixed',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  maxWidth: '460px',
                  width: 'calc(100% - 32px)',
                  zIndex: 10001,
                }
              : {
                  position: 'fixed',
                  top: cardCoords.top !== null ? `${cardCoords.top}px` : undefined,
                  bottom: cardCoords.bottom !== null ? `${cardCoords.bottom}px` : undefined,
                  left: cardCoords.left !== null ? `${cardCoords.left}px` : undefined,
                  right: cardCoords.right !== null ? `${cardCoords.right}px` : undefined,
                  maxWidth: '420px',
                  width: 'calc(100% - 32px)',
                  zIndex: 10001,
                  transition: 'top 0.24s ease-out, left 0.24s ease-out, bottom 0.24s ease-out, right 0.24s ease-out',
                }
          }
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.18 }}
            style={{
              background: '#FFFFFF',
              borderRadius: '18px',
              padding: '24px',
              boxShadow: '0 24px 50px rgba(12, 28, 20, 0.28), 0 0 0 1px rgba(23, 61, 48, 0.1)',
              border: '1px solid #EAE7DF',
            }}
          >
            {/* Header: Badge & Close */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '14px',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  borderRadius: '20px',
                  background: '#F4EFE6',
                  color: '#173D30',
                  fontSize: '12px',
                  fontWeight: 700,
                  border: '1px solid #E2D9C8',
                }}
              >
                <StepIcon size={14} color="#8A6B2D" />
                <span>{current.badge}</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#71786E',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                }}
                title="Close Tour"
              >
                <X size={18} />
              </button>
            </div>

            {/* Title & Description */}
            <h3
              style={{
                fontSize: '18px',
                fontWeight: 750,
                color: '#142E24',
                margin: '0 0 8px 0',
                lineHeight: 1.3,
              }}
            >
              {current.title}
            </h3>

            <p
              style={{
                fontSize: '13.5px',
                lineHeight: 1.55,
                color: '#4A574F',
                margin: '0 0 20px 0',
              }}
            >
              {current.desc}
            </p>

            {/* Bottom Progress & Action Buttons */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '14px',
                borderTop: '1px solid #F0ECE1',
              }}
            >
              {/* Progress Dots */}
              <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                {steps.map((_, idx) => (
                  <div
                    key={idx}
                    style={{
                      width: idx === currentStep ? '22px' : '6px',
                      height: '6px',
                      borderRadius: '3px',
                      backgroundColor: idx === currentStep ? '#173D30' : '#DCE3DC',
                      transition: 'all 0.2s',
                    }}
                  />
                ))}
              </div>

              {/* Navigation Buttons */}
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {currentStep > 0 && (
                  <button
                    type="button"
                    onClick={handlePrev}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #D5DDD5',
                      background: '#FFFFFF',
                      color: '#34453A',
                      fontSize: '12.5px',
                      fontWeight: 650,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <ChevronLeft size={14} /> Back
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#173D30',
                    color: '#FFFFFF',
                    fontSize: '12.5px',
                    fontWeight: 650,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 2px 10px rgba(23, 61, 48, 0.28)',
                  }}
                >
                  {isLast ? (
                    <>
                      <CheckCircle2 size={15} /> Explore Store
                    </>
                  ) : (
                    <>
                      Next <ChevronRight size={14} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </AnimatePresence>
  );
}
