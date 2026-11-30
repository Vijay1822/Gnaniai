/**
 * StockSaathi Unified Billing & Calculation Utilities
 * 
 * Provides consistent numerical calculations across:
 * - Sales & POS billing page
 * - Bill preview & checkout validation
 * - Print receipt
 * - Voice AI draft bill calculation
 */

export function calculateLineTotal(quantity, price) {
  const qty = Math.max(0, Number(quantity) || 0);
  const p = Math.max(0, Number(price) || 0);
  return Math.round(qty * p * 100) / 100;
}

export function calculateBillTotals(items = [], discountType = 'none', discountValue = 0) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      subtotal: 0,
      discountAmount: 0,
      totalAmount: 0,
      itemCount: 0,
      lineTotals: [],
    };
  }

  const lineTotals = items.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.price) || 0);
    const lineTotal = calculateLineTotal(qty, price);
    return {
      ...item,
      quantity: qty,
      price,
      subtotal: lineTotal,
      lineTotal,
    };
  });

  const subtotal = Math.round(
    lineTotals.reduce((sum, item) => sum + item.lineTotal, 0) * 100
  ) / 100;

  let discountAmount = 0;
  const numDiscount = Math.max(0, Number(discountValue) || 0);

  if (discountType === 'flat') {
    discountAmount = Math.min(subtotal, Math.round(numDiscount * 100) / 100);
  } else if (discountType === 'percent') {
    const cappedPercent = Math.min(numDiscount, 100);
    discountAmount = Math.round(((subtotal * cappedPercent) / 100) * 100) / 100;
  }

  const totalAmount = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);

  return {
    subtotal,
    discountAmount,
    totalAmount,
    itemCount: lineTotals.length,
    lineTotals,
  };
}
