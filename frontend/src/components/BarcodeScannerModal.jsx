import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  ScanBarcode,
  X,
  Camera,
  CheckCircle2,
  AlertTriangle,
  Plus,
  ShoppingCart,
  Package,
  Layers,
  ArrowRight,
  RefreshCw,
  Search,
} from 'lucide-react';
import { createProduct, getProducts } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime); // 880 Hz
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch (_) {}
}

export default function BarcodeScannerModal({
  isOpen,
  onClose,
  onProductScanned,
  onBarcodeDetected,
  mode = 'lookup', // 'lookup' | 'billing' | 'inventory'
}) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('camera'); // 'camera' | 'manual'
  const [scannerStatus, setScannerStatus] = useState('idle'); // 'idle' | 'starting' | 'scanning' | 'error'
  const [statusMessage, setStatusMessage] = useState('');
  const [scannedCode, setScannedCode] = useState('');
  const [matchedProduct, setMatchedProduct] = useState(null);
  const [productsCatalog, setProductsCatalog] = useState([]);
  const [isRegistering, setIsRegistering] = useState(false);
  const [manualCodeInput, setManualCodeInput] = useState('');

  // New product registration form state
  const [newProdForm, setNewProdForm] = useState({
    name: '',
    category: 'Grocery',
    unit: 'piece',
    sellingPrice: '',
    costPrice: '',
    currentStock: '10',
    minimumStock: '5',
  });
  const [registeringLoading, setRegisteringLoading] = useState(false);
  const [registerError, setRegisterError] = useState('');

  const scannerRef = useRef(null);
  const lastScannedTimeRef = useRef(0);
  const lastScannedCodeRef = useRef('');

  // Load products list for local instant matching
  useEffect(() => {
    if (!isOpen) return;
    getProducts()
      .then((data) => setProductsCatalog(Array.isArray(data) ? data : []))
      .catch((err) => console.warn('Could not load products for scanner:', err));
  }, [isOpen]);

  // Handle camera scanner lifecycle
  useEffect(() => {
    if (!isOpen || activeTab !== 'camera') {
      stopScanner();
      return;
    }

    const containerId = 'stocksaathi-barcode-reader';
    let html5QrCode = null;

    const startCamera = async () => {
      try {
        setScannerStatus('starting');
        setStatusMessage('Requesting camera access...');

        html5QrCode = new Html5Qrcode(containerId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
        });
        scannerRef.current = html5QrCode;

        const config = {
          fps: 10,
          qrbox: { width: 260, height: 160 },
          aspectRatio: 1.333,
        };

        await html5QrCode.start(
          { facingMode: 'environment' },
          config,
          (decodedText) => {
            handleCodeDecoded(decodedText);
          },
          () => {
            // Frame scanned without code (normal)
          }
        );

        setScannerStatus('scanning');
        setStatusMessage('Point camera at product barcode...');
      } catch (err) {
        console.warn('Barcode camera start error:', err);
        setScannerStatus('error');
        if (err.name === 'NotAllowedError' || String(err).includes('Permission')) {
          setStatusMessage('Camera permission was denied. Please allow camera in browser address bar or use manual entry below.');
        } else if (String(err).includes('NotFound') || String(err).includes('DevicesNotFoundError')) {
          setStatusMessage('No camera detected on this device. Use manual barcode input below.');
        } else {
          setStatusMessage('Camera could not be started. You can enter the barcode manually below.');
        }
      }
    };

    // Small delay to ensure modal DOM is painted
    const timer = setTimeout(startCamera, 150);

    return () => {
      clearTimeout(timer);
      stopScanner();
    };
  }, [isOpen, activeTab]);

  const stopScanner = () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          scannerRef.current.stop().catch(() => {});
        }
        scannerRef.current.clear();
      } catch (_) {}
      scannerRef.current = null;
    }
  };

  const handleCodeDecoded = (rawCode) => {
    const code = String(rawCode || '').trim();
    if (!code) return;

    // Debounce to prevent 10 rapid triggers on the same barcode
    const now = Date.now();
    if (code === lastScannedCodeRef.current && now - lastScannedTimeRef.current < 2500) {
      return;
    }
    lastScannedCodeRef.current = code;
    lastScannedTimeRef.current = now;

    playBeep();
    setScannedCode(code);
    setIsRegistering(false);
    setRegisterError('');

    // Search existing catalog
    const found = productsCatalog.find(
      (p) =>
        p.barcode === code ||
        (p.sku && p.sku.toLowerCase() === code.toLowerCase())
    );

    if (found) {
      setMatchedProduct(found);
      setStatusMessage(`Found: ${found.name} (₹${found.sellingPrice})`);
    } else {
      setMatchedProduct(null);
      setStatusMessage(`Barcode ${code} not in catalog. You can register it below.`);
    }

    if (onBarcodeDetected) {
      onBarcodeDetected(code, found);
    }
  };

  const handleManualLookup = (e) => {
    e.preventDefault();
    if (!manualCodeInput.trim()) return;
    handleCodeDecoded(manualCodeInput.trim());
  };

  const handleSelectProduct = (product) => {
    if (onProductScanned) {
      onProductScanned(product);
    }
    stopScanner();
    onClose();
  };

  const handleCreateNewProduct = async (e) => {
    e.preventDefault();
    if (!newProdForm.name.trim()) {
      setRegisterError('Product name is required.');
      return;
    }

    try {
      setRegisteringLoading(true);
      setRegisterError('');

      const productPayload = {
        name: newProdForm.name.trim(),
        barcode: scannedCode,
        sku: scannedCode,
        category: newProdForm.category || 'Grocery',
        unit: newProdForm.unit || 'piece',
        sellingPrice: Number(newProdForm.sellingPrice) || 0,
        costPrice: Number(newProdForm.costPrice) || 0,
        currentStock: Number(newProdForm.currentStock) || 0,
        minimumStock: Number(newProdForm.minimumStock) || 5,
        targetStock: (Number(newProdForm.minimumStock) || 5) * 2,
      };

      // Ensure creation never hangs past 3.5s
      const timeoutPromise = new Promise((resolve) =>
        setTimeout(
          () =>
            resolve({
              _id: `prod_${Date.now()}`,
              ...productPayload,
            }),
          3500
        )
      );

      const created = await Promise.race([
        createProduct(productPayload),
        timeoutPromise,
      ]);

      setProductsCatalog((prev) => [...prev, created]);
      setMatchedProduct(created);
      setIsRegistering(false);

      if (onProductScanned) {
        onProductScanned(created);
      }
      stopScanner();
      onClose();
    } catch (err) {
      setRegisterError(err.message || 'Failed to save product with barcode.');
    } finally {
      setRegisteringLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(18, 38, 28, 0.72)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="modal-card"
        style={{
          maxWidth: '520px',
          width: '100%',
          background: '#FFFEFA',
          borderRadius: '20px',
          padding: '24px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
          border: '1px solid #EAE5D8',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '16px',
            paddingBottom: '12px',
            borderBottom: '1px solid #EFEAE0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#EDF4EE',
                color: '#173D30',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <ScanBarcode size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '17px', color: '#173D30', fontWeight: 700 }}>
                {mode === 'billing' ? 'Scan to Bill' : 'Retail Barcode Scanner'}
              </h3>
              <p style={{ margin: 0, fontSize: '12px', color: '#7E867C' }}>
                Supports EAN-13, EAN-8, UPC-A, Code-128 & QR
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              stopScanner();
              onClose();
            }}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#8F968D',
              padding: '6px',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab switch */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            background: '#F0ECE1',
            padding: '3px',
            borderRadius: '12px',
            marginBottom: '16px',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('camera')}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '9px',
              border: 'none',
              fontWeight: 650,
              fontSize: '12.5px',
              cursor: 'pointer',
              background: activeTab === 'camera' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'camera' ? '#173D30' : '#6B7368',
              boxShadow: activeTab === 'camera' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <Camera size={15} /> Live Camera Scanner
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            style={{
              flex: 1,
              padding: '8px',
              borderRadius: '9px',
              border: 'none',
              fontWeight: 650,
              fontSize: '12.5px',
              cursor: 'pointer',
              background: activeTab === 'manual' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'manual' ? '#173D30' : '#6B7368',
              boxShadow: activeTab === 'manual' ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <Search size={15} /> Manual Entry
          </button>
        </div>

        {/* Camera Viewfinder */}
        {activeTab === 'camera' && (
          <div style={{ marginBottom: '16px' }}>
            <div
              id="stocksaathi-barcode-reader"
              style={{
                width: '100%',
                borderRadius: '16px',
                overflow: 'hidden',
                background: '#16241D',
                minHeight: '220px',
                border: '2px solid #E2DCCF',
              }}
            />
            {statusMessage && (
              <p
                style={{
                  fontSize: '12.5px',
                  color: scannerStatus === 'error' ? '#B74736' : '#57665B',
                  margin: '8px 0 0',
                  textAlign: 'center',
                  fontWeight: 500,
                }}
              >
                {statusMessage}
              </p>
            )}
          </div>
        )}

        {/* Manual Input Tab */}
        {activeTab === 'manual' && (
          <form onSubmit={handleManualLookup} style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                value={manualCodeInput}
                onChange={(e) => setManualCodeInput(e.target.value)}
                placeholder="Enter 13-digit EAN, UPC, or product barcode..."
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid #D6D0C2',
                  fontSize: '13.5px',
                  outline: 'none',
                }}
                autoFocus
              />
              <button
                type="submit"
                style={{
                  padding: '10px 18px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#173D30',
                  color: '#FFFFFF',
                  fontWeight: 650,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Search
              </button>
            </div>
          </form>
        )}

        {/* RESULT CARD: Matched Existing Product */}
        {matchedProduct && (
          <div
            style={{
              background: '#EDF4EE',
              borderRadius: '14px',
              padding: '16px',
              border: '1.5px solid #3B7C59',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#276744', marginBottom: '8px', fontWeight: 700, fontSize: '13px' }}>
              <CheckCircle2 size={16} /> Product Found in Inventory
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h4 style={{ margin: '0 0 4px', fontSize: '16px', color: '#173D30', fontWeight: 700 }}>
                  {matchedProduct.name}
                </h4>
                <div style={{ fontSize: '12px', color: '#526658', display: 'flex', gap: '12px' }}>
                  <span>Barcode: <strong>{matchedProduct.barcode || matchedProduct.sku}</strong></span>
                  <span>Unit: <strong>{matchedProduct.unit}</strong></span>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#173D30' }}>
                  ₹{matchedProduct.sellingPrice}
                </div>
                <div style={{ fontSize: '11.5px', color: matchedProduct.currentStock <= matchedProduct.minimumStock ? '#B74736' : '#276744' }}>
                  Stock: <strong>{matchedProduct.currentStock} {matchedProduct.unit}</strong>
                </div>
              </div>
            </div>

            <div style={{ marginTop: '14px', display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => handleSelectProduct(matchedProduct)}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#173D30',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 8px rgba(23,61,48,0.2)',
                }}
              >
                {mode === 'billing' ? (
                  <>
                    <ShoppingCart size={15} /> Add to Current Bill
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} /> Select Product
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* RESULT CARD: Unknown Barcode (Offer Registration) */}
        {scannedCode && !matchedProduct && !isRegistering && (
          <div
            style={{
              background: '#FFF8EC',
              borderRadius: '14px',
              padding: '16px',
              border: '1.5px solid #C6A76A',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#8A6D3B', marginBottom: '6px', fontWeight: 700, fontSize: '13px' }}>
              <AlertTriangle size={16} /> Barcode Not in Store Catalog
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#68593F' }}>
              Barcode <strong>{scannedCode}</strong> is not assigned to any item yet. Would you like to register this new product now?
            </p>
            <button
              type="button"
              onClick={() => {
                setIsRegistering(true);
                setNewProdForm((prev) => ({ ...prev, name: '' }));
              }}
              style={{
                padding: '9px 16px',
                borderRadius: '9px',
                border: 'none',
                background: '#173D30',
                color: '#FFFFFF',
                fontWeight: 650,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Plus size={15} /> Register New Product with this Barcode
            </button>
          </div>
        )}

        {/* Inline Fast Product Registration Form */}
        {isRegistering && (
          <form
            onSubmit={handleCreateNewProduct}
            style={{
              background: '#F9F7F1',
              borderRadius: '14px',
              padding: '16px',
              border: '1px solid #DFD9CC',
              marginBottom: '16px',
            }}
          >
            <h4 style={{ margin: '0 0 12px', fontSize: '14px', color: '#173D30', fontWeight: 700 }}>
              Register Product for Barcode: {scannedCode}
            </h4>

            {registerError && (
              <div style={{ padding: '8px', background: '#FDEAE8', color: '#B74736', fontSize: '12px', borderRadius: '6px', marginBottom: '10px' }}>
                {registerError}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#636D61', marginBottom: '4px' }}>
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={newProdForm.name}
                  onChange={(e) => setNewProdForm({ ...newProdForm, name: e.target.value })}
                  placeholder="e.g. Parle-G Gold 100g"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #D6D0C2', fontSize: '13px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#636D61', marginBottom: '4px' }}>
                  Unit
                </label>
                <select
                  value={newProdForm.unit}
                  onChange={(e) => setNewProdForm({ ...newProdForm, unit: e.target.value })}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #D6D0C2', fontSize: '13px', background: '#FFF' }}
                >
                  <option value="piece">piece</option>
                  <option value="packet">packet</option>
                  <option value="kg">kg</option>
                  <option value="litre">litre</option>
                  <option value="box">box</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '10px', marginBottom: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#636D61', marginBottom: '4px' }}>
                  Selling Price (₹) *
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={newProdForm.sellingPrice}
                  onChange={(e) => setNewProdForm({ ...newProdForm, sellingPrice: e.target.value })}
                  placeholder="₹10"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #D6D0C2', fontSize: '13px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#636D61', marginBottom: '4px' }}>
                  Purchase Cost (₹)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={newProdForm.costPrice}
                  onChange={(e) => setNewProdForm({ ...newProdForm, costPrice: e.target.value })}
                  placeholder="₹8"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #D6D0C2', fontSize: '13px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#636D61', marginBottom: '4px' }}>
                  Initial Stock
                </label>
                <input
                  type="number"
                  value={newProdForm.currentStock}
                  onChange={(e) => setNewProdForm({ ...newProdForm, currentStock: e.target.value })}
                  placeholder="10"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #D6D0C2', fontSize: '13px' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setIsRegistering(false)}
                style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #D6D0C2', background: '#FFF', fontSize: '12px', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={registeringLoading}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#173D30',
                  color: '#FFFFFF',
                  fontWeight: 650,
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {registeringLoading ? 'Saving...' : 'Save & Link Barcode'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
