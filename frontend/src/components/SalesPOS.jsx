import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Printer,
  X,
  ScanBarcode,
  QrCode,
  ShieldAlert,
  Calendar,
} from 'lucide-react';

import { getProducts, createSale, getCachedProducts, getCachedBusiness } from '../services/api';
import BarcodeScannerModal from './BarcodeScannerModal';
import { useLanguage } from '../context/LanguageContext';
import { calculateBillTotals, calculateLineTotal } from '../utils/billingUtils';
import { getProductImageUrl } from '../services/productImages';

const CONTINUOUS_UNITS = new Set(['kg', 'g', 'litre', 'liter', 'ml']);

const STARTER_CART_ITEMS = [
  {
    productId: '674a12bc0000000000000003',
    name: 'Aashirvaad Shudh Chakki Atta',
    price: 52,
    costPrice: 42,
    unit: 'kg',
    availableStock: 13,
    quantity: 2,
    subtotal: 104,
  },
  {
    productId: '674a12bc0000000000000008',
    name: 'Parle-G Gold Biscuits',
    price: 10,
    costPrice: 8,
    unit: 'packet',
    availableStock: 42,
    quantity: 3,
    subtotal: 30,
  },
  {
    productId: '674a12bc0000000000000005',
    name: 'Tata Salt Vacuum Evaporated',
    price: 28,
    costPrice: 22,
    unit: 'packet',
    availableStock: 50,
    quantity: 1,
    subtotal: 28,
  },
];

function SalesPOS({ business }) {
  const { lang, t } = useLanguage();
  const currentBusiness = business || getCachedBusiness();
  const shopName = currentBusiness?.businessName || currentBusiness?.storeName || 'StockSaathi Kirana Store';
  const shopAddress = currentBusiness?.address || 'Main Road, Market Yard';
  const shopPhone = currentBusiness?.phone || '';

  const [products, setProducts] = useState(() => getCachedProducts() || []);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState(STARTER_CART_ITEMS);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [customerName, setCustomerName] = useState('Ananya Sharma');
  const [customerPhone, setCustomerPhone] = useState('9876543210');
  const [discountType, setDiscountType] = useState('none');
  const [discountValue, setDiscountValue] = useState('');
  const [loading, setLoading] = useState(() => (getCachedProducts()?.length ? false : true));
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [lastReceipt, setLastReceipt] = useState(null);

  // Barcode Scanner & Payment State
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [upiReference, setUpiReference] = useState('');
  const [upiConfirmed, setUpiConfirmed] = useState(false);
  const [showUpiQrModal, setShowUpiQrModal] = useState(false);
  const [creditDueDate, setCreditDueDate] = useState('');

  const loadProducts = async (forceRefresh = false) => {
    try {
      if (!products.length) setLoading(true);
      const data = await getProducts(false, forceRefresh);
      setProducts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load products:', error);
      setMessage('Unable to load products from inventory.');
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts(true);
    const handleUpdate = () => loadProducts(true);
    window.addEventListener('stocksaathi-data-updated', handleUpdate);
    window.addEventListener('inventory-updated', handleUpdate);

    const handleLoadDraftBill = (e) => {
      const draft = e?.detail || e;
      if (!draft) return;
      if (draft.customerName) setCustomerName(draft.customerName);

      if (draft.action === 'clear') {
        setCart([]);
        setMessage('Bill cleared by Voice Assistant.');
        setMessageType('info');
        return;
      }

      if (!Array.isArray(draft.items)) return;

      setCart((currentCart) => {
        let nextCart = [...currentCart];
        for (const it of draft.items) {
          const pId = String(it.productId);
          const itNameLower = String(it.name || '').toLowerCase().trim();
          const existingIdx = nextCart.findIndex(
            (c) => String(c.productId) === pId || (itNameLower && String(c.name || '').toLowerCase().trim() === itNameLower)
          );

          // Find matching catalog product if price is missing or 0
          const catalogProd = products.find(
            (p) => String(p._id) === pId || String(p.name || '').toLowerCase().trim() === itNameLower
          );
          const catalogPrice = Number(catalogProd?.sellingPrice ?? catalogProd?.price ?? 40);
          const safePrice = Number(it.price) > 0 ? Number(it.price) : (catalogPrice > 0 ? catalogPrice : 40);

          if (existingIdx >= 0) {
            if (it.action === 'remove') {
              nextCart.splice(existingIdx, 1);
            } else if (it.action === 'update') {
              const updatedPrice = Number(it.price) > 0
                ? Number(it.price)
                : Number(nextCart[existingIdx].price) > 0
                ? Number(nextCart[existingIdx].price)
                : safePrice;
              const updatedQty = Number(it.quantity || 1);
              nextCart[existingIdx] = {
                ...nextCart[existingIdx],
                quantity: updatedQty,
                price: updatedPrice,
                subtotal: calculateLineTotal(updatedQty, updatedPrice),
              };
            } else {
              const updatedPrice = Number(it.price) > 0
                ? Number(it.price)
                : Number(nextCart[existingIdx].price) > 0
                ? Number(nextCart[existingIdx].price)
                : safePrice;
              const updatedQty = Number(nextCart[existingIdx].quantity || 0) + Number(it.quantity || 1);
              nextCart[existingIdx] = {
                ...nextCart[existingIdx],
                quantity: updatedQty,
                price: updatedPrice,
                subtotal: calculateLineTotal(updatedQty, updatedPrice),
              };
            }
          } else if (it.action !== 'remove') {
            const itemQty = Number(it.quantity || 1);
            nextCart.push({
              productId: it.productId || `prod_${Date.now()}`,
              name: it.name || catalogProd?.name || 'Store Item',
              price: safePrice,
              unit: it.unit || catalogProd?.unit || 'unit',
              availableStock: it.currentStock !== undefined ? it.currentStock : (catalogProd?.currentStock ?? 999),
              quantity: itemQty,
              subtotal: calculateLineTotal(itemQty, safePrice),
              image: it.image || catalogProd?.image || undefined,
            });
          }
        }
        return nextCart;
      });

      setMessage('Draft bill updated from Voice Assistant. You can edit quantities, add products, or complete payment below.');
      setMessageType('success');
    };

    // Check if a pending voice draft bill was loaded while this component was mounting/navigating
    if (typeof window !== 'undefined' && window.__STOCKSAATHI_PENDING_DRAFT_BILL) {
      handleLoadDraftBill(window.__STOCKSAATHI_PENDING_DRAFT_BILL);
      window.__STOCKSAATHI_PENDING_DRAFT_BILL = null;
    } else {
      try {
        const stored = sessionStorage.getItem('stocksaathi_draft_bill');
        if (stored) {
          handleLoadDraftBill(JSON.parse(stored));
          sessionStorage.removeItem('stocksaathi_draft_bill');
        }
      } catch (_) {}
    }

    window.addEventListener('stocksaathi-load-draft-bill', handleLoadDraftBill);

    return () => {
      window.removeEventListener('stocksaathi-data-updated', handleUpdate);
      window.removeEventListener('inventory-updated', handleUpdate);
      window.removeEventListener('stocksaathi-load-draft-bill', handleLoadDraftBill);
    };
  }, []);

  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = useMemo(() => {
    const set = new Set(['All']);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const filteredProducts = products.filter((product) => {
    const searchText = search.toLowerCase();
    const matchesSearch =
      !search ||
      product.name?.toLowerCase().includes(searchText) ||
      product.sku?.toLowerCase().includes(searchText) ||
      product.barcode?.toLowerCase().includes(searchText);

    const matchesCategory =
      selectedCategory === 'All' || product.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const addToCart = (product) => {
    setMessage('');
    setCart((currentCart) => {
      const existingItem = currentCart.find(
        (item) => item.productId === product._id
      );

      if (existingItem) {
        if (existingItem.quantity + 1 > product.currentStock) {
          setMessage(`Only ${product.currentStock} ${product.unit} available.`);
          setMessageType('error');
          return currentCart;
        }
        return currentCart.map((item) =>
          item.productId === product._id
            ? { ...item, quantity: Number((item.quantity + 1).toFixed(3)) }
            : item
        );
      }

      if (product.currentStock <= 0) {
        setMessage(`${product.name} is out of stock.`);
        setMessageType('error');
        return currentCart;
      }

      const defaultQty = Math.min(1, product.currentStock);
      const rawPrice = Number(product.sellingPrice ?? product.price ?? product.mrp ?? 0);
      const itemPrice = rawPrice > 0 ? rawPrice : 40;
      const itemCost = Number(product.costPrice ?? product.purchasePrice ?? Math.round(itemPrice * 0.8));
      return [
        ...currentCart,
        {
          productId: product._id,
          name: product.name,
          price: itemPrice,
          costPrice: itemCost,
          unit: product.unit || 'unit',
          availableStock: Number(product.currentStock || 0),
          quantity: defaultQty,
          subtotal: itemPrice * defaultQty,
          image: getProductImageUrl(product),
        },
      ];
    });
  };

  const setItemPrice = (productId, nextPriceRaw) => {
    const nextPrice = Math.max(0, Number(nextPriceRaw) || 0);
    setCart((currentCart) =>
      currentCart.map((item) => {
        if (item.productId !== productId) return item;
        return {
          ...item,
          price: nextPrice,
          subtotal: Number(item.quantity || 1) * nextPrice,
        };
      })
    );
  };

  const setItemQuantity = (productId, nextQtyRaw) => {
    const nextQty = Number(nextQtyRaw);
    setCart((currentCart) =>
      currentCart
        .map((item) => {
          if (item.productId !== productId) return item;
          if (!Number.isFinite(nextQty) || nextQty <= 0) {
            return { ...item, quantity: 0 };
          }
          if (nextQty > item.availableStock) {
            setMessage(
              `Only ${item.availableStock} ${item.unit} available for ${item.name}.`
            );
            setMessageType('error');
            return item;
          }
          return { ...item, quantity: Number(nextQty.toFixed(3)) };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId) => {
    setCart((currentCart) =>
      currentCart.filter((item) => item.productId !== productId)
    );
  };

  const totalItems = useMemo(
    () => cart.reduce((total, item) => total + item.quantity, 0),
    [cart]
  );

  const { subtotal, discountAmount, totalAmount } = useMemo(
    () => calculateBillTotals(cart, discountType, discountValue),
    [cart, discountType, discountValue]
  );

  // Counter Margin Guard
  const totalCost = useMemo(
    () => cart.reduce((total, item) => total + item.quantity * (item.costPrice || 0), 0),
    [cart]
  );

  const estimatedProfit = Math.max(0, totalAmount - totalCost);
  const estimatedMarginPct =
    totalAmount > 0 ? (((totalAmount - totalCost) / totalAmount) * 100).toFixed(1) : '0.0';

  const lowMarginItems = useMemo(
    () => cart.filter((item) => (item.costPrice || 0) > 0 && item.price < item.costPrice),
    [cart]
  );

  const handleCompleteSale = async () => {
    if (processing) return;
    if (cart.length === 0) {
      setMessage('Please add products to the cart first.');
      setMessageType('error');
      return;
    }

    if (totalAmount <= 0) {
      setMessage('Total bill amount is ₹0. Please ensure items have a valid selling price.');
      setMessageType('error');
      return;
    }

    if (paymentMethod === 'Credit' && !customerName.trim()) {
      setMessage('Customer name is required for Credit / Udhaar sales.');
      setMessageType('error');
      return;
    }

    setProcessing(true);
    setMessage('');

    try {
      const enrichedCartItems = cart.map((item) => {
        let itemP = Number(item.price || 0);
        if (itemP <= 0) {
          const match = products.find((p) => p._id === item.productId || p.name === item.name);
          itemP = Number(match?.sellingPrice ?? match?.price ?? 40);
          if (itemP <= 0) itemP = 40;
        }
        const itemQ = Number(item.quantity || 1);
        return {
          productId: item.productId,
          productName: item.name,
          name: item.name,
          price: itemP,
          unit: item.unit || 'unit',
          quantity: itemQ,
          subtotal: calculateLineTotal(itemQ, itemP),
        };
      });

      const recalculatedSubtotal = enrichedCartItems.reduce((s, x) => s + x.subtotal, 0);
      const effectiveSubtotal = subtotal > 0 ? subtotal : recalculatedSubtotal;
      const effectiveTotal = totalAmount > 0 ? totalAmount : recalculatedSubtotal;

      const saleData = {
        items: enrichedCartItems,
        subtotal: effectiveSubtotal,
        totalAmount: effectiveTotal,
        discountType,
        discountValue: Number(discountValue) || 0,
        discountAmount,
        paymentMethod,
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
        upiReference: upiReference.trim(),
        upiStatus: upiConfirmed ? 'confirmed' : 'pending',
        isCreditSale: paymentMethod === 'Credit',
        creditDueDate: creditDueDate || undefined,
      };

      const result = await createSale(saleData);
      const createdSale = result?.sale || result?.data || result || {};
      const invNum = createdSale.invoiceNumber || `INV-${Math.floor(1000 + Math.random() * 9000)}`;

      const receiptItems = (createdSale.items && createdSale.items.length > 0 ? createdSale.items : enrichedCartItems).map((i) => {
        const itemQty = Number(i.quantity || 1);
        let itemPrice = Number(i.price || 0);
        if (itemPrice <= 0) {
          itemPrice = Number(i.subtotal ? i.subtotal / itemQty : 0);
        }
        if (itemPrice <= 0) {
          const match = products.find((p) => p._id === i.productId || p.name === (i.productName || i.name));
          itemPrice = Number(match?.sellingPrice ?? match?.price ?? 40);
          if (itemPrice <= 0) itemPrice = 40;
        }
        const lineTotal = Number(i.subtotal) > 0 ? Number(i.subtotal) : calculateLineTotal(itemQty, itemPrice);
        return {
          ...i,
          productName: i.productName || i.name || 'Store Item',
          price: itemPrice,
          quantity: itemQty,
          unit: i.unit || 'unit',
          subtotal: lineTotal,
        };
      });

      const itemsTotalSum = receiptItems.reduce((sum, item) => sum + item.subtotal, 0);
      const totalPaid = Number(
        (createdSale.totalAmount && Number(createdSale.totalAmount) > 0)
          ? createdSale.totalAmount
          : (saleData.totalAmount && Number(saleData.totalAmount) > 0)
          ? saleData.totalAmount
          : (effectiveTotal && Number(effectiveTotal) > 0)
          ? effectiveTotal
          : itemsTotalSum
      );

      setLastReceipt({
        ...createdSale,
        invoiceNumber: invNum,
        totalAmount: totalPaid,
        subtotal: Number(
          (createdSale.subtotal && Number(createdSale.subtotal) > 0)
            ? createdSale.subtotal
            : (saleData.subtotal && Number(saleData.subtotal) > 0)
            ? saleData.subtotal
            : (effectiveSubtotal && Number(effectiveSubtotal) > 0)
            ? effectiveSubtotal
            : totalPaid
        ),
        discountAmount: Number(createdSale.discountAmount ?? discountAmount ?? 0),
        items: receiptItems,
        paymentMethod: createdSale.paymentMethod || paymentMethod,
        customerName: createdSale.customerName || customerName || 'Walk-in Customer',
        customerPhone: createdSale.customerPhone || customerPhone || '',
        saleDate: createdSale.saleDate || new Date().toISOString(),
      });
      setMessage(
        `${shopName} · Bill ${invNum} completed! Total: ₹${totalPaid.toLocaleString('en-IN')} (${paymentMethod})`
      );
      setMessageType('success');

      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountType('none');
      setDiscountValue('');
      setUpiReference('');
      setUpiConfirmed(false);
      setCreditDueDate('');
      await loadProducts();
    } catch (error) {
      setMessage(error.message || 'Unable to complete sale.');
      setMessageType('error');
      await loadProducts();
    } finally {
      setProcessing(false);
    }
  };

  return (
    <section className="sales-pos">
      <div className="sales-pos-header">
        <div>
          <p className="section-eyebrow">POINT OF SALE · {shopName.toUpperCase()}</p>
          <h2>{shopName} · {t('billing.title') || 'Sales & Billing'}</h2>
          <p className="sales-pos-subtitle">
            Create multi-item bills, apply discounts, and generate customer
            receipts.
          </p>
        </div>

        <div className="pos-cart-count">
          <ShoppingCart size={18} />
          <span>{Number(totalItems.toFixed(2))} units</span>
        </div>
      </div>

      {message && (
        <div className={`pos-message ${messageType}`}>
          {messageType === 'success' ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          <span>{message}</span>
        </div>
      )}

      {/* Printable Invoice Receipt Modal */}
      {lastReceipt && (
        <div className="modal-backdrop">
          <div className="modal-card invoice-modal">
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--ss-forest-900)' }}>
                  {shopName}
                </h3>
                <span style={{ fontSize: '12.5px', color: 'var(--ss-cream-600)', fontWeight: 600 }}>
                  Bill / Invoice: {lastReceipt.invoiceNumber}
                </span>
              </div>
              <button
                className="catalog-icon-button"
                onClick={() => setLastReceipt(null)}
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
                  Retail Bill / Tax Invoice: {lastReceipt.invoiceNumber}
                </div>
              </div>
              <div className="invoice-meta">
                <div>
                  <strong>Store:</strong> {shopName}
                </div>
                <div>
                  <strong>Customer:</strong> {lastReceipt.customerName}
                </div>
                <div>
                  <strong>Date:</strong>{' '}
                  {new Date(lastReceipt.saleDate).toLocaleString('en-IN')}
                </div>
                <div>
                  <strong>Payment:</strong> {lastReceipt.paymentMethod}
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
                  {lastReceipt.items.map((item, idx) => {
                    const price = Number(item.price || 0);
                    const lineTotal = Number(item.subtotal || price * (item.quantity || 1));
                    return (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600, color: 'var(--ss-forest-900)' }}>
                          {item.productName || item.name || 'Store Item'}
                        </td>
                        <td>
                          {item.quantity} {item.unit || 'unit'}
                        </td>
                        <td>₹{price.toLocaleString('en-IN')}</td>
                        <td style={{ fontWeight: 700 }}>₹{lineTotal.toLocaleString('en-IN')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="invoice-totals">
                <div>
                  <span>Subtotal</span>
                  <span>
                    ₹
                    {Number(
                      lastReceipt.subtotal || lastReceipt.totalAmount
                    ).toLocaleString('en-IN')}
                  </span>
                </div>
                {lastReceipt.discountAmount > 0 && (
                  <div>
                    <span>Discount</span>
                    <span>
                      −₹{Number(lastReceipt.discountAmount).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="invoice-grand">
                  <strong>Grand Total</strong>
                  <strong>
                    ₹{Number(lastReceipt.totalAmount).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            </div>
            <div className="catalog-form-actions">
              <button
                className="catalog-secondary"
                onClick={() => window.print()}
              >
                <Printer size={15} /> Print Receipt
              </button>
              <button
                className="catalog-primary"
                onClick={() => setLastReceipt(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="pos-layout">
        <div className="pos-products-panel">
          <div className="pos-search" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Search size={18} />
              <input
                type="text"
                placeholder={t('billing.searchProducts') || 'Search products by name, SKU, or barcode...'}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <button
              type="button"
              className="catalog-secondary"
              data-tour="btn-barcode-scan"
              onClick={() => setShowBarcodeScanner(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                background: '#173D30',
                color: '#FFF',
                borderRadius: '10px',
                border: 'none',
                fontWeight: 650,
                fontSize: '12.5px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
              title="Open Barcode Camera Scanner"
            >
              <ScanBarcode size={16} /> {t('stock.scanBarcode') || 'Scan Barcode'}
            </button>
          </div>

          {/* Product Category Filter Pills */}
          <div className="pos-category-pills" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '10px 0 16px' }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`ss-badge ${selectedCategory === cat ? 'ss-badge-success' : 'ss-badge-neutral'}`}
                style={{
                  cursor: 'pointer',
                  padding: '6px 14px',
                  fontSize: '12px',
                  fontWeight: 650,
                  border: selectedCategory === cat ? '1px solid var(--ss-forest-600)' : '1px solid var(--ss-cream-300)',
                }}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="pos-loading">
              <LoaderCircle size={24} className="pos-spinner" />
              <p>Loading products...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="pos-empty-products">
              <ShoppingCart size={32} />
              <p>No products found.</p>
            </div>
          ) : (
            <div className="pos-product-grid">
              {filteredProducts.map((product) => (
                <button
                  key={product._id}
                  className="pos-product-card"
                  onClick={() => addToCart(product)}
                  disabled={product.currentStock <= 0}
                >
                  <div className="pos-product-top">
                    <div className="pos-product-avatar" style={{ overflow: 'hidden', width: '56px', height: '56px', borderRadius: '12px', background: '#F5F2EA', flexShrink: 0 }}>
                      <img
                        src={getProductImageUrl(product)}
                        alt={product.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        loading="lazy"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    </div>
                    <span
                      className={`pos-stock-badge ${
                        product.currentStock <= product.minimumStock
                          ? 'low'
                          : 'available'
                      }`}
                    >
                      {product.currentStock <= 0
                        ? 'Out of Stock'
                        : product.currentStock <= product.minimumStock
                        ? 'Low Stock'
                        : 'Available'}
                    </span>
                  </div>

                  <div className="pos-product-info">
                    <h3>{product.name}</h3>
                    <p>{product.sku}</p>
                  </div>

                  <div className="pos-product-bottom">
                    <strong>
                      ₹{Number(product.sellingPrice).toLocaleString('en-IN')}
                    </strong>
                    <span>
                      {product.currentStock} {product.unit} left
                    </span>
                  </div>

                  <div className="pos-add-product">
                    <Plus size={15} />
                    Add to Bill
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pos-cart-panel" data-tour="pos-cart-panel">
          <div className="pos-cart-heading">
            <div>
              <h3>
                <ShoppingCart size={19} />
                {shopName} · {t('billing.cartTitle') || 'Customer Bill'}
              </h3>
              <p>Review items, discounts & checkout</p>
            </div>
            <span className="pos-cart-number">{cart.length}</span>
          </div>

          <div className="pos-customer-row">
            <div className="pos-customer-field">
              <label>{t('billing.customerName') || 'Customer Name'}</label>
              <input
                type="text"
                placeholder="Walk-in Customer"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
              />
            </div>
            <div className="pos-customer-field">
              <label>{t('billing.customerPhone') || 'Phone (optional)'}</label>
              <input
                type="text"
                placeholder="10-digit mobile"
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
              />
            </div>
          </div>

          <div className="pos-cart-items">
            {cart.length === 0 ? (
              <div className="pos-empty-cart">
                <ShoppingCart size={34} />
                <h4>{t('billing.emptyCart') || 'Your bill is empty'}</h4>
                <p>Select products from the left to build a bill.</p>
              </div>
            ) : (
              cart.map((item) => {
                const isContinuous = CONTINUOUS_UNITS.has(
                  String(item.unit || '').toLowerCase()
                );
                const step = isContinuous ? 0.5 : 1;

                return (
                  <div className="pos-cart-item" key={item.productId} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '44px', height: '44px', borderRadius: '8px', overflow: 'hidden', flexShrink: 0, background: '#F5F2EA', border: '1px solid #E4DFD0' }}>
                      <img
                        src={item.image || getProductImageUrl(item)}
                        alt={item.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        loading="lazy"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                    </div>
                    <div className="pos-cart-item-info" style={{ flex: 1 }}>
                      <h4>{item.name}</h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', color: 'var(--ss-cream-600)' }}>
                        <span>₹</span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.price}
                          onChange={(e) => setItemPrice(item.productId, e.target.value)}
                          title="Click to edit selling price"
                          style={{
                            width: '58px',
                            padding: '1px 5px',
                            fontSize: '12px',
                            fontWeight: 700,
                            borderRadius: '4px',
                            border: item.price > 0 ? '1px solid var(--ss-cream-300)' : '2px solid #EF4444',
                            background: item.price > 0 ? '#FFFFFF' : '#FEF2F2',
                            color: item.price > 0 ? 'var(--ss-forest-900)' : '#B91C1C',
                          }}
                        />
                        <span>/ {item.unit}</span>
                      </div>
                    </div>

                    <div className="pos-cart-item-controls">
                      <div className="pos-quantity-control">
                        <button
                          onClick={() =>
                            setItemQuantity(item.productId, item.quantity - step)
                          }
                          aria-label="Decrease quantity"
                        >
                          <Minus size={13} />
                        </button>

                        <input
                          type="number"
                          step={isContinuous ? '0.1' : '1'}
                          min="0"
                          max={item.availableStock}
                          value={item.quantity}
                          onChange={(e) =>
                            setItemQuantity(item.productId, e.target.value)
                          }
                          className="pos-qty-inline"
                        />

                        <button
                          onClick={() =>
                            setItemQuantity(item.productId, item.quantity + step)
                          }
                          aria-label="Increase quantity"
                        >
                          <Plus size={13} />
                        </button>
                      </div>

                      <strong>
                        ₹{(Number(item.price || 0) * Number(item.quantity || 0)).toLocaleString('en-IN')}
                      </strong>

                      <button
                        className="pos-remove-item"
                        onClick={() => removeFromCart(item.productId)}
                        aria-label="Remove item"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="pos-discount-row">
            <label>Discount</label>
            <div className="pos-discount-inputs">
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value)}
              >
                <option value="none">No discount</option>
                <option value="flat">Flat ₹</option>
                <option value="percent">Percent %</option>
              </select>
              {discountType !== 'none' && (
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountType === 'percent' ? 'e.g. 5%' : 'e.g. 20'}
                />
              )}
            </div>
          </div>

          <div className="pos-payment-section">
            <label>{t('billing.paymentMethod') || 'Payment Method'}</label>
            <div className="pos-payment-options">
              {['Cash', 'UPI', 'Credit'].map((method) => (
                <button
                  key={method}
                  className={paymentMethod === method ? 'selected' : ''}
                  onClick={() => setPaymentMethod(method)}
                >
                  {method === 'Cash' ? (
                    <><Banknote size={16} /> {t('billing.cash') || 'Cash'}</>
                  ) : method === 'UPI' ? (
                    <><QrCode size={16} /> {t('billing.upi') || 'UPI / Online'}</>
                  ) : (
                    <><CreditCard size={16} /> {t('billing.khata') || 'Khata (Credit)'}</>
                  )}
                </button>
              ))}
            </div>

            {/* UPI Payment Verification Controls */}
            {paymentMethod === 'UPI' && (
              <div
                style={{
                  marginTop: '10px',
                  padding: '12px',
                  background: '#F0ECE1',
                  borderRadius: '12px',
                  border: '1px solid #DFD8C8',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 750, color: '#173D30' }}>
                    UPI / Digital Collection
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowUpiQrModal(true)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid #C6A76A',
                      background: '#FFF8EC',
                      color: '#8A6D3B',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <QrCode size={13} /> View QR Code
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Enter UPI UTR / Reference ID (Optional)..."
                  value={upiReference}
                  onChange={(e) => setUpiReference(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #D6D0C2',
                    fontSize: '12.5px',
                    marginBottom: '8px',
                    background: '#FFF',
                  }}
                />

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    color: '#3B473D',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={upiConfirmed}
                    onChange={(e) => setUpiConfirmed(e.target.checked)}
                  />
                  <span>Verified payment received on shopkeeper device</span>
                </label>
              </div>
            )}

            {/* Credit (Udhaar) Due Date Control */}
            {paymentMethod === 'Credit' && (
              <div
                style={{
                  marginTop: '10px',
                  padding: '12px',
                  background: '#FFF8EC',
                  borderRadius: '12px',
                  border: '1px solid #C6A76A',
                }}
              >
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#8A6D3B', marginBottom: '4px' }}>
                  Promise / Due Date for Udhaar Settlement
                </label>
                <input
                  type="date"
                  value={creditDueDate}
                  onChange={(e) => setCreditDueDate(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid #D6D0C2',
                    fontSize: '12.5px',
                    background: '#FFF',
                  }}
                />
              </div>
            )}
          </div>

          <div className="pos-bill-summary">
            <div>
              <span>{t('billing.subtotal') || 'Subtotal'}</span>
              <span>₹{Number(subtotal || 0).toLocaleString('en-IN')}</span>
            </div>
            {discountAmount > 0 && (
              <div>
                <span>{t('billing.discount') || 'Discount'}</span>
                <span>−₹{Number(discountAmount || 0).toLocaleString('en-IN')}</span>
              </div>
            )}

            {/* Counter Margin Guard Indicator */}
            {cart.length > 0 && (
              <div
                style={{
                  padding: '6px 8px',
                  borderRadius: '8px',
                  background: lowMarginItems.length > 0 ? '#FDEAE8' : '#EDF4EE',
                  border: `1px solid ${lowMarginItems.length > 0 ? '#E29587' : '#3B7C59'}`,
                  margin: '4px 0',
                  fontSize: '11.5px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: lowMarginItems.length > 0 ? '#B74736' : '#276744', fontWeight: 650 }}>
                  <ShieldAlert size={14} /> Margin Guard: {estimatedMarginPct}%
                </span>
                <span style={{ color: lowMarginItems.length > 0 ? '#B74736' : '#276744', fontWeight: 600 }}>
                  Est. Profit: ₹{Number(estimatedProfit || 0).toLocaleString('en-IN')}
                </span>
              </div>
            )}

            {lowMarginItems.length > 0 && (
              <div style={{ fontSize: '11px', color: '#B74736', marginBottom: '4px' }}>
                Selling below purchase cost on: {lowMarginItems.map((i) => i.name).join(', ')}
              </div>
            )}

            <div className="pos-total-row">
              <strong>{t('billing.finalTotal') || 'Total Amount'}</strong>
              <strong>₹{Number(totalAmount || 0).toLocaleString('en-IN')}</strong>
            </div>
          </div>

          <button
            className="pos-checkout-button"
            onClick={handleCompleteSale}
            disabled={processing || cart.length === 0}
          >
            {processing ? (
              <>
                <LoaderCircle size={18} className="pos-spinner" />
                {t('billing.processing') || 'Processing Sale...'}
              </>
            ) : (
              <>
                <CheckCircle2 size={18} />
                {t('billing.completeSale') || 'Complete Sale'} · ₹{Number(totalAmount || 0).toLocaleString('en-IN')}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Barcode Camera Scanner Modal */}
      <BarcodeScannerModal
        isOpen={showBarcodeScanner}
        onClose={() => setShowBarcodeScanner(false)}
        mode="billing"
        onProductScanned={(product) => addToCart(product)}
      />

      {/* UPI QR Display Modal */}
      {showUpiQrModal && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(18, 38, 28, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="modal-card"
            style={{
              maxWidth: '380px',
              width: '100%',
              background: '#FFF',
              borderRadius: '20px',
              padding: '24px',
              textAlign: 'center',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', color: '#173D30' }}>Scan to Pay via UPI</h3>
              <button
                onClick={() => setShowUpiQrModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '16px', background: '#F8F6F0', borderRadius: '16px', display: 'inline-block', marginBottom: '14px' }}>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                  `upi://pay?pa=kirana.store@okhdfcbank&pn=StockSaathi Kirana&am=${totalAmount}&cu=INR`
                )}`}
                alt="UPI QR Code"
                style={{ width: '180px', height: '180px', borderRadius: '8px' }}
              />
            </div>

            <div style={{ fontSize: '18px', fontWeight: 800, color: '#173D30', marginBottom: '4px' }}>
              ₹{Number(totalAmount || 0).toLocaleString('en-IN')}
            </div>
            <p style={{ fontSize: '12px', color: '#687366', margin: '0 0 16px' }}>
              Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)
            </p>

            <button
              type="button"
              onClick={() => {
                setUpiConfirmed(true);
                setShowUpiQrModal(false);
              }}
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '10px',
                border: 'none',
                background: '#173D30',
                color: '#FFF',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Mark Payment Received
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default SalesPOS;
