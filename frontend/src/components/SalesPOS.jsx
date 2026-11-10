
import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";

import { getProducts, createSale } from "../services/api";

function SalesPOS() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [customerName, setCustomerName] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const loadProducts = async () => {
    try {
      setLoading(true);
      const data = await getProducts();
      setProducts(data);
    } catch (error) {
      console.error("Failed to load products:", error);
      setMessage("Unable to load products from inventory.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const filteredProducts = products.filter((product) => {
    const searchText = search.toLowerCase();

    return (
      product.name?.toLowerCase().includes(searchText) ||
      product.sku?.toLowerCase().includes(searchText)
    );
  });

  const addToCart = (product) => {
    setMessage("");
    setCart((currentCart) => {
      const existingItem = currentCart.find(
        (item) => item.productId === product._id
      );

      if (existingItem) {
        if (existingItem.quantity >= product.currentStock) {
          setMessage(`Only ${product.currentStock} ${product.unit} available.`);
          setMessageType("error");
          return currentCart;
        }

        return currentCart.map((item) =>
          item.productId === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      if (product.currentStock <= 0) {
        setMessage(`${product.name} is out of stock.`);
        setMessageType("error");
        return currentCart;
      }

      return [
        ...currentCart,
        {
          productId: product._id,
          name: product.name,
          price: product.sellingPrice,
          unit: product.unit,
          availableStock: product.currentStock,
          quantity: 1,
        },
      ];
    });
  };

  const updateQuantity = (productId, change) => {
    setCart((currentCart) =>
      currentCart
        .map((item) => {
          if (item.productId !== productId) return item;

          const newQuantity = item.quantity + change;

          if (newQuantity > item.availableStock) {
            setMessage(
              `Only ${item.availableStock} ${item.unit} available for ${item.name}.`
            );
            setMessageType("error");
            return item;
          }

          return { ...item, quantity: newQuantity };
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

  const totalAmount = useMemo(
    () =>
      cart.reduce(
        (total, item) => total + item.quantity * item.price,
        0
      ),
    [cart]
  );

  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      setMessage("Please add products to the cart first.");
      setMessageType("error");
      return;
    }

    setProcessing(true);
    setMessage("");

    try {
      const saleData = {
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        paymentMethod,
        customerName: customerName.trim() || "Walk-in Customer",
      };

      const result = await createSale(saleData);

      setMessage(
        `Sale completed successfully! Bill total: ₹${Number(
          result.sale.totalAmount
        ).toLocaleString("en-IN")}`
      );
      setMessageType("success");

      setCart([]);
      setCustomerName("");

      await loadProducts();

      window.dispatchEvent(new Event("inventory-updated"));
    } catch (error) {
      setMessage(error.message || "Unable to complete sale.");
      setMessageType("error");

      // Refresh inventory in case stock changed on the server
      await loadProducts();
    } finally {
      setProcessing(false);
    }
  };

  return (
    <section className="sales-pos">
      <div className="sales-pos-header">
        <div>
          <p className="section-eyebrow">POINT OF SALE</p>
          <h2>Sales & Billing</h2>
          <p className="sales-pos-subtitle">
            Create bills and record customer purchases.
          </p>
        </div>

        <div className="pos-cart-count">
          <ShoppingCart size={18} />
          <span>{totalItems} items</span>
        </div>
      </div>

      {message && (
        <div className={`pos-message ${messageType}`}>
          {messageType === "success" ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          <span>{message}</span>
        </div>
      )}

      <div className="pos-layout">
        {/* Product Selection */}
        <div className="pos-products-panel">
          <div className="pos-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search products by name or SKU..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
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
                    <div className="pos-product-avatar">
                      {product.name?.charAt(0).toUpperCase()}
                    </div>
                    <span
                      className={`pos-stock-badge ${
                        product.currentStock <= product.minimumStock
                          ? "low"
                          : "available"
                      }`}
                    >
                      {product.currentStock <= product.minimumStock
                        ? "Low Stock"
                        : "Available"}
                    </span>
                  </div>

                  <div className="pos-product-info">
                    <h3>{product.name}</h3>
                    <p>{product.sku}</p>
                  </div>

                  <div className="pos-product-bottom">
                    <strong>
                      ₹{Number(product.sellingPrice).toLocaleString("en-IN")}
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

        {/* Cart and Bill */}
        <div className="pos-cart-panel">
          <div className="pos-cart-heading">
            <div>
              <h3>
                <ShoppingCart size={19} />
                Current Bill
              </h3>
              <p>Review items before checkout</p>
            </div>
            <span className="pos-cart-number">{cart.length}</span>
          </div>

          <div className="pos-customer-field">
            <label>Customer Name</label>
            <input
              type="text"
              placeholder="Walk-in Customer"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
            />
          </div>

          <div className="pos-cart-items">
            {cart.length === 0 ? (
              <div className="pos-empty-cart">
                <ShoppingCart size={34} />
                <h4>Your bill is empty</h4>
                <p>Select products to add them here.</p>
              </div>
            ) : (
              cart.map((item) => (
                <div className="pos-cart-item" key={item.productId}>
                  <div className="pos-cart-item-info">
                    <h4>{item.name}</h4>
                    <p>
                      ₹{Number(item.price).toLocaleString("en-IN")} /{" "}
                      {item.unit}
                    </p>
                  </div>

                  <div className="pos-cart-item-controls">
                    <div className="pos-quantity-control">
                      <button
                        onClick={() => updateQuantity(item.productId, -1)}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={13} />
                      </button>

                      <span>{item.quantity}</span>

                      <button
                        onClick={() => updateQuantity(item.productId, 1)}
                        aria-label="Increase quantity"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <strong>
                      ₹
                      {(
                        item.price * item.quantity
                      ).toLocaleString("en-IN")}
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
              ))
            )}
          </div>

          <div className="pos-payment-section">
            <label>Payment Method</label>

            <div className="pos-payment-options">
              {["Cash", "UPI", "Card", "Credit"].map((method) => (
                <button
                  key={method}
                  className={
                    paymentMethod === method ? "selected" : ""
                  }
                  onClick={() => setPaymentMethod(method)}
                >
                  {method === "Cash" ? (
                    <Banknote size={16} />
                  ) : (
                    <CreditCard size={16} />
                  )}
                  {method}
                </button>
              ))}
            </div>
          </div>

          <div className="pos-bill-summary">
            <div>
              <span>Items</span>
              <span>{totalItems}</span>
            </div>
            <div>
              <span>Subtotal</span>
              <span>₹{totalAmount.toLocaleString("en-IN")}</span>
            </div>
            <div className="pos-total-row">
              <strong>Total Amount</strong>
              <strong>₹{totalAmount.toLocaleString("en-IN")}</strong>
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
                Processing Sale...
              </>
            ) : (
              <>
                <CheckCircle2 size={18} />
                Complete Sale · ₹{totalAmount.toLocaleString("en-IN")}
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}

export default SalesPOS;
