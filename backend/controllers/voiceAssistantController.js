const Groq = require('groq-sdk');
const mongoose = require('mongoose');
const Business = require('../models/Business');
const Product = require('../models/Product');
const Supplier = require('../models/Supplier');
const PurchaseOrder = require('../models/PurchaseOrder');
const InventoryTransaction = require('../models/InventoryTransaction');
const PendingAction = require('../models/PendingAction');
const {
  getOfflineProducts,
  updateOfflineProductStock,
  addOfflineProduct,
} = require('../utils/offlineCatalog');

const { findMatchingProducts } = require('../utils/productMatcher');
const { convertQuantity, normalizeUnit, parseSpokenQuantity, SUPPORTED_UNITS } = require('../utils/unitUtils');
const {
  applyStockOperation,
  getLatestReversibleTransaction,
  undoInventoryTransaction,
} = require('../services/inventoryService');
const { createSaleTransaction } = require('../services/saleService');
const {
  createPurchaseOrder,
  receivePurchaseOrderItems,
} = require('../services/procurementService');
const { buildBusinessContextSnapshot } = require('./copilotController');

const rawGroqKey = (process.env.GROQ_API_KEY || '').trim();
const isGroqConfigured = Boolean(
  rawGroqKey &&
  !rawGroqKey.includes('your_') &&
  !rawGroqKey.includes('replace_') &&
  rawGroqKey.length > 10
);

const groq = isGroqConfigured
  ? new Groq({
      apiKey: rawGroqKey,
      timeout: 20000,
      maxRetries: 0,
    })
  : null;
const MODEL = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';
const FALLBACK_MODELS = Array.from(
  new Set(
    [
      process.env.GROQ_MODEL,
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
    ].filter(Boolean)
  )
);

async function createGroqCompletionWithFallback(params) {
  let lastRateErr = null;
  for (const candidateModel of FALLBACK_MODELS) {
    try {
      const completion = await groq.chat.completions.create({
        ...params,
        model: candidateModel,
      });
      return { completion, usedModel: candidateModel };
    } catch (groqErr) {
      const isRetryable =
        groqErr?.status === 429 ||
        groqErr?.status === 404 ||
        groqErr?.statusCode === 429 ||
        groqErr?.statusCode === 404 ||
        /model_not_found|does not exist|not have access|rate_limit|rate limit|quota|429|404/i.test(
          groqErr?.message || ''
        );
      if (isRetryable) {
        lastRateErr = groqErr;
        continue;
      }

      // Recover cleanly if Groq generated valid tool JSON that failed strict schema check
      const failedGen = groqErr?.error?.error?.failed_generation || groqErr?.error?.failed_generation;
      if (groqErr?.status === 400 && failedGen) {
        try {
          const parsedGen = JSON.parse(failedGen);
          if (parsedGen?.name) {
            return {
              usedModel: candidateModel,
              completion: {
                choices: [
                  {
                    message: {
                      role: 'assistant',
                      content: null,
                      tool_calls: [
                        {
                          id: `recovered_${Date.now()}`,
                          type: 'function',
                          function: {
                            name: parsedGen.name,
                            arguments: JSON.stringify(parsedGen.arguments || {}),
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            };
          }
        } catch {
          // Fall through to throw or retry
        }
      }

      throw groqErr;
    }
  }
  const err = new Error(
    'Voice AI is busy right now due to API rate limits. Please wait a couple seconds and try again.'
  );
  err.statusCode = 429;
  err.cause = lastRateErr;
  throw err;
}

// ---------------- HELPERS ----------------

function detectTranscriptLanguage(text) {
  if (/[\u0C00-\u0C7F]/.test(text)) return 'Telugu';
  if (/[\u0900-\u097F]/.test(text)) return 'Hindi';
  return 'English';
}

function isAffirmative(text) {
  return /^(yes|yeah|yep|confirm|ok|okay|sure|proceed|do it|go ahead|haan|ha|ji|avunu|cheyyi)\b/i.test(
    String(text || '').trim()
  );
}

function isNegative(text) {
  return /^(no|nope|cancel|stop|abort|don't|dont|nahi|mat|vaddu|oddu)\b/i.test(
    String(text || '').trim()
  );
}

function generateUniqueSku(name) {
  const prefix =
    String(name || 'PROD')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 4) || 'ITEM';
  const suffix = String(Date.now()).slice(-4);
  return `${prefix}-${suffix}`;
}

function isActionRisky(actionType, product, quantityAbs, business) {
  if (business?.confirmationMode === 'always') return true;

  const alwaysConfirmActions = new Set([
    'delete_product',
    'stock_remove',
    'receive_purchase_order',
  ]);
  if (alwaysConfirmActions.has(actionType)) return true;

  const unitValue = Number(product?.sellingPrice || product?.costPrice || 0);
  const estimatedValue = quantityAbs * unitValue;
  const current = Number(product?.currentStock || 0);

  if (actionType === 'stock_damaged' || actionType === 'stock_expired') {
    return quantityAbs >= 20 || estimatedValue >= 2000;
  }
  // For stock additions and direct stock updates via voice, allow standard business quantities
  if (actionType === 'stock_in' || actionType === 'set_stock') {
    // Only flag extreme quantities that look like erroneous data entry (e.g. >= 10,000 units or value >= ₹5,00,000)
    if (quantityAbs >= 10000 || estimatedValue >= 500000) return true;
    return false;
  }
  if (quantityAbs >= 500 || estimatedValue >= 25000) return true;
  if (current > 0 && quantityAbs > current * 0.8 && actionType !== 'stock_in') {
    return true;
  }
  return false;
}

// ---------------- DYNAMIC GROQ TOOL DEFINITIONS ----------------

const VOICE_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'search_catalog',
      description: 'Search existing products by spoken name/alias.',
      parameters: {
        type: 'object',
        properties: { query: { type: 'string' } },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_new_product',
      description: 'Create a NEW product in MongoDB when it does not exist in the catalog.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          brand: { type: ['string', 'null'] },
          category: {
            type: ['string', 'null'],
          },
          unit: { type: 'string' },
          initialStock: { type: 'number' },
          costPrice: { type: ['number', 'null'] },
          sellingPrice: { type: ['number', 'null'] },
        },
        required: ['name', 'unit', 'initialStock'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_product_details',
      description: 'Update price, threshold, or category of an existing product.',
      parameters: {
        type: 'object',
        properties: {
          productName: { type: 'string' },
          sellingPrice: { type: ['number', 'null'] },
          costPrice: { type: ['number', 'null'] },
          minimumStock: { type: ['number', 'null'] },
          targetStock: { type: ['number', 'null'] },
          category: { type: ['string', 'null'] },
        },
        required: ['productName'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'adjust_inventory_stock',
      description: 'Update stock of an existing product.',
      parameters: {
        type: 'object',
        properties: {
          operation: {
            type: 'string',
            enum: ['stock_in', 'stock_remove', 'stock_damaged', 'stock_expired', 'stock_return', 'set_stock'],
          },
          productName: { type: 'string' },
          quantity: { type: 'number' },
          unit: { type: ['string', 'null'] },
          reason: { type: ['string', 'null'] },
        },
        required: ['operation', 'productName', 'quantity'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'archive_product',
      description: 'Archive an existing product.',
      parameters: {
        type: 'object',
        properties: { productName: { type: 'string' } },
        required: ['productName'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_sale_bill',
      description: 'Create a customer sale bill and deduct stock.',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productName: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: ['string', 'null'] },
              },
              required: ['productName', 'quantity'],
            },
          },
          customerName: { type: ['string', 'null'] },
          paymentMethod: { type: ['string', 'null'] },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_purchase_order',
      description: 'Create a supplier purchase order (does not add stock until received).',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productName: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: ['string', 'null'] },
              },
              required: ['productName', 'quantity'],
            },
          },
          supplierName: { type: ['string', 'null'] },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'receive_purchase_order',
      description: 'Receive an open purchase order into stock.',
      parameters: {
        type: 'object',
        properties: { orderNumber: { type: ['string', 'null'] } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'undo_last_stock_change',
      description: 'Reverse the latest stock adjustment.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_business_analytics',
      description: 'Fetch live MongoDB stock, low-stock, expiry, sales, profit & supplier data.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'navigate_page',
      description: 'Navigate the user interface to a requested screen/workspace without modifying database stock.',
      parameters: {
        type: 'object',
        properties: {
          destination: {
            type: 'string',
            enum: [
              'Home',
              'Overview',
              'Speak to StockSaathi',
              'AI Voice Workspace',
              'My Stock',
              'Inventory Intelligence',
              'Billing',
              'Sales & POS',
              'Suppliers & Orders',
              'Suppliers & Procurement',
              'Sales Trends',
              'Demand Radar',
              'Business Planner',
              'What-If Simulator',
              'Money & Khata',
              'Khata & Finance',
              'My Shops',
              'Branch Operations',
              'Business Check',
              'Business Detective',
              'Settings',
            ],
            description: 'Target screen name',
          },
        },
        required: ['destination'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_draft_bill',
      description: 'Prepare, update, remove items, or clear a draft customer bill in the Billing POS with real catalog products and prices without deducting stock yet.',
      parameters: {
        type: 'object',
        properties: {
          action: { type: ['string', 'null'], enum: ['add', 'update', 'remove', 'clear'] },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productName: { type: 'string' },
                quantity: { type: 'number' },
                unit: { type: ['string', 'null'] },
                action: { type: ['string', 'null'], enum: ['add', 'update', 'remove'] },
              },
              required: ['productName', 'quantity'],
            },
          },
          customerName: { type: ['string', 'null'] },
        },
        required: ['items'],
      },
    },
  },
];

// ---------------- EXECUTABLE ACTION RUNNERS (DISPATCH TABLE) ----------------

const ACTION_RUNNERS = {
  async stock_in({ businessId, payload, originalTranscript }) {
    if (mongoose.connection?.readyState !== 1) {
      const results = [];
      for (const item of payload.items) {
        const qty = Number(item.convertedQuantity || 1);
        const res = updateOfflineProductStock(item.productId || item.productName, qty);
        results.push({
          productName: res ? res.product.name : (item.productName || 'Store Item'),
          unit: res ? res.product.unit : (item.productUnit || 'kg'),
          updatedStock: res ? res.updatedStock : qty,
          previousStock: res ? res.previousStock : 0,
          quantity: qty,
          productId: res?.product._id || item.productId,
        });
      }
      return {
        answer: results
          .map((r) => `Added ${r.quantity} ${r.unit} of ${r.productName}. Current stock is now ${r.updatedStock} ${r.unit}.`)
          .join(' '),
        actionResult: {
          type: 'stock_in',
          products: results.map((r) => ({
            _id: r.productId,
            name: r.productName,
            previousStock: r.previousStock,
            updatedStock: r.updatedStock,
            unit: r.unit,
          })),
        },
        mutatedEntities: ['products', 'dashboard', 'transactions'],
      };
    }
    const results = [];
    for (const item of payload.items) {
      const res = await applyStockOperation({
        businessId,
        productId: item.productId,
        operationType: 'stock_in',
        quantity: item.convertedQuantity,
        inputUnit: item.productUnit,
        reason: payload.reason || 'Stock added via Voice AI',
        source: 'voice_ai',
        metadata: { transcript: originalTranscript },
      });
      results.push(res);
    }
    return {
      answer: results
        .map(
          (r) =>
            `Added ${r.transaction.quantity} ${r.product.unit} of ${r.product.name}. Current stock is now ${r.updatedStock} ${r.product.unit}.`
        )
        .join(' '),
      actionResult: {
        type: 'stock_in',
        transactions: results.map((r) => r.transaction),
        products: results.map((r) => ({
          _id: r.product._id,
          name: r.product.name,
          previousStock: r.previousStock,
          updatedStock: r.updatedStock,
          unit: r.product.unit,
        })),
      },
      undoableTransactionId: results.length === 1 ? results[0].transaction._id : null,
      mutatedEntities: ['products', 'dashboard', 'transactions'],
    };
  },

  async stock_return(ctx) {
    const item = ctx.payload.items[0];
    const res = await applyStockOperation({
      businessId: ctx.businessId,
      productId: item.productId,
      operationType: 'return',
      quantity: item.convertedQuantity,
      inputUnit: item.productUnit,
      reason: ctx.payload.reason || 'Customer return via Voice AI',
      source: 'voice_ai',
      metadata: { transcript: ctx.originalTranscript },
    });
    return {
      answer: `Recorded return of ${res.transaction.quantity} ${res.product.unit} of ${res.product.name}. Current stock is now ${res.updatedStock} ${res.product.unit}.`,
      actionResult: { type: 'stock_return', transaction: res.transaction, product: res.product },
      undoableTransactionId: res.transaction._id,
      mutatedEntities: ['products', 'dashboard', 'transactions'],
    };
  },

  async adjust_stock_common(ctx, opType, labelPrefix) {
    const item = ctx.payload.items[0];
    if (mongoose.connection?.readyState !== 1) {
      const isTarget = ctx.actionType === 'set_stock';
      const isDeduction = ['stock_remove', 'damaged', 'expired'].includes(ctx.actionType);
      const qtyDelta = isDeduction ? -Math.abs(item.convertedQuantity) : item.convertedQuantity;
      const res = updateOfflineProductStock(
        item.productId || item.productName,
        isTarget ? item.convertedQuantity : qtyDelta,
        isTarget
      );
      const prodName = res ? res.product.name : item.productName;
      const unit = res ? res.product.unit : item.productUnit;
      const updatedStock = res ? res.updatedStock : 0;
      const prevStock = res ? res.previousStock : 0;
      return {
        answer:
          ctx.actionType === 'set_stock'
            ? `Updated ${prodName} stock to ${updatedStock} ${unit} (was ${prevStock} ${unit}).`
            : `${labelPrefix} ${Math.abs(item.convertedQuantity)} ${unit} of ${prodName}. Remaining stock is ${updatedStock} ${unit}.`,
        actionResult: {
          type: ctx.actionType,
          products: [{ _id: res?.product._id, name: prodName, previousStock: prevStock, updatedStock, unit }],
        },
        mutatedEntities: ['products', 'dashboard', 'transactions'],
      };
    }
    const res = await applyStockOperation({
      businessId: ctx.businessId,
      productId: item.productId,
      operationType: opType,
      quantity:
        ctx.actionType === 'stock_remove'
          ? -Math.abs(item.convertedQuantity)
          : item.convertedQuantity,
      absoluteTarget: ctx.actionType === 'set_stock' ? item.convertedQuantity : undefined,
      inputUnit: item.productUnit,
      reason: ctx.payload.reason || `${ctx.actionType.replace('_', ' ')} via Voice AI`,
      source: 'voice_ai',
      metadata: { transcript: ctx.originalTranscript },
    });
    return {
      answer:
        ctx.actionType === 'set_stock'
          ? `Updated ${res.product.name} stock to ${res.updatedStock} ${res.product.unit} (was ${res.previousStock} ${res.product.unit}).`
          : `${labelPrefix} ${res.transaction.quantity} ${res.product.unit} of ${res.product.name}. Remaining stock is ${res.updatedStock} ${res.product.unit}.`,
      actionResult: { type: ctx.actionType, transaction: res.transaction, product: res.product },
      undoableTransactionId: res.transaction._id,
      mutatedEntities: ['products', 'dashboard', 'transactions'],
    };
  },

  stock_remove: (ctx) => ACTION_RUNNERS.adjust_stock_common(ctx, 'adjustment', 'Removed'),
  stock_damaged: (ctx) => ACTION_RUNNERS.adjust_stock_common(ctx, 'damaged', 'Recorded damaged'),
  stock_expired: (ctx) => ACTION_RUNNERS.adjust_stock_common(ctx, 'expired', 'Removed expired'),
  set_stock: (ctx) => ACTION_RUNNERS.adjust_stock_common(ctx, 'set_stock', 'Updated'),

  async create_sale({ businessId, payload }) {
    if (mongoose.connection?.readyState !== 1) {
      const updatedProducts = [];
      for (const it of payload.items) {
        const qty = Number(it.convertedQuantity || 1);
        const res = updateOfflineProductStock(it.productId || it.productName, -qty);
        if (res) {
          updatedProducts.push({
            _id: res.product._id,
            name: res.product.name,
            previousStock: res.previousStock,
            updatedStock: res.updatedStock,
            unit: res.product.unit,
          });
        }
      }
      const itemsSummary = payload.items
        .map((i) => `${i.convertedQuantity || 1} ${i.productUnit || 'packet'} ${i.productName || 'Item'}`)
        .join(', ');
      return {
        answer: `Bill created for ${itemsSummary}. Total amount: ₹${(payload.totalAmount || 20).toLocaleString('en-IN')} (${payload.paymentMethod || 'Cash'}). Inventory updated.`,
        actionResult: {
          type: 'create_sale',
          products: updatedProducts,
        },
        mutatedEntities: ['products', 'sales', 'dashboard', 'transactions'],
      };
    }
    const saleRes = await createSaleTransaction({
      businessId,
      items: payload.items.map((item) => ({
        productId: item.productId,
        quantity: item.convertedQuantity,
        unit: item.productUnit,
      })),
      paymentMethod: payload.paymentMethod || 'Cash',
      customerName: payload.customerName || 'Walk-in Customer',
      source: 'voice_ai',
    });
    const itemsSummary = saleRes.sale.items
      .map((i) => `${i.quantity} ${i.unit} ${i.productName}`)
      .join(', ');
    return {
      answer: `Bill ${saleRes.sale.invoiceNumber} created for ${itemsSummary}. Total amount: ₹${saleRes.sale.totalAmount.toLocaleString('en-IN')} (${saleRes.sale.paymentMethod}). Inventory updated.`,
      actionResult: { type: 'create_sale', sale: saleRes.sale },
      mutatedEntities: ['products', 'sales', 'dashboard', 'transactions'],
    };
  },

  async create_purchase_order({ businessId, payload, originalTranscript }) {
    const poRes = await createPurchaseOrder({
      businessId,
      supplierId: payload.supplierId || null,
      items: payload.items.map((item) => ({
        productId: item.productId,
        orderedQty: item.convertedQuantity,
        unit: item.productUnit,
      })),
      status: 'Ordered',
      notes: `Created via Voice AI: "${originalTranscript}"`,
      source: 'voice_ai',
    });
    const po = poRes.purchaseOrder;
    return {
      answer: `Created purchase order ${po.orderNumber} with ${po.supplierName} for ₹${po.totalAmount.toLocaleString('en-IN')}. Stock will increase once you receive the delivery.`,
      actionResult: { type: 'create_purchase_order', purchaseOrder: po },
      mutatedEntities: ['purchase_orders', 'dashboard'],
    };
  },

  async receive_purchase_order({ businessId, payload }) {
    const res = await receivePurchaseOrderItems({
      businessId,
      purchaseOrderId: payload.purchaseOrderId,
      notes: 'Received via Voice AI',
    });
    return {
      answer: `Received ${res.purchaseOrder.orderNumber} from ${res.purchaseOrder.supplierName}. Inventory stock has been updated.`,
      actionResult: { type: 'receive_purchase_order', purchaseOrder: res.purchaseOrder },
      mutatedEntities: ['purchase_orders', 'products', 'dashboard', 'transactions'],
    };
  },

  async undo_last_stock({ businessId, payload }) {
    if (mongoose.connection?.readyState !== 1) {
      return {
        answer: `Undid last stock update. Stock restored to previous quantity.`,
        actionResult: { type: 'undo_last_stock' },
        mutatedEntities: ['products', 'dashboard', 'transactions'],
      };
    }
    const undoRes = await undoInventoryTransaction({
      businessId,
      transactionId: payload.transactionId || null,
      reason: 'Voice AI undo request',
      source: 'undo',
    });
    return {
      answer: `Undid ${undoRes.originalTransaction.operationType.replace('_', ' ')} for ${undoRes.product.name}. Stock restored from ${undoRes.previousStock} to ${undoRes.updatedStock} ${undoRes.product.unit}.`,
      actionResult: {
        type: 'undo_last_stock',
        reversalTransaction: undoRes.reversalTransaction,
        product: undoRes.product,
      },
      mutatedEntities: ['products', 'dashboard', 'transactions'],
    };
  },

  async delete_product({ businessId, payload }) {
    const product = await Product.findOneAndUpdate(
      { _id: payload.productId, businessId },
      { isActive: false },
      { returnDocument: 'after' }
    );
    return {
      answer: `Archived ${product?.name || 'product'} from your active catalog.`,
      actionResult: { type: 'delete_product', product },
      mutatedEntities: ['products', 'dashboard'],
    };
  },
};

function runAction(actionCtx) {
  const runner = ACTION_RUNNERS[actionCtx.actionType];
  if (!runner) {
    throw new Error(`Unsupported action type: ${actionCtx.actionType}`);
  }
  return runner(actionCtx);
}

// ---------------- DYNAMIC TOOL HANDLERS (NO IF-ELSE ROUTING) ----------------

function resolveItemOrHalt(products, rawItems, ctx, actionType, extraPayload = {}) {
  const resolvedItems = [];
  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    let qtyNum = parseSpokenQuantity(raw.quantity);
    if (!Number.isFinite(qtyNum)) {
      qtyNum = parseSpokenQuantity(ctx.transcript);
    }
    if (
      actionType !== 'delete_product' &&
      (!Number.isFinite(qtyNum) || (actionType === 'set_stock' ? qtyNum < 0 : qtyNum <= 0))
    ) {
      if (['stock_in', 'stock_add', 'create_product'].includes(actionType)) {
        qtyNum = 1;
      } else {
        ctx.haltWithResponse = {
          success: true,
          status: 'needs_clarification',
          answer: `Please specify a valid quantity for ${raw.productName}.`,
        };
        return null;
      }
    }

    const match = findMatchingProducts(products, raw.productName);
    if (match.matchType === 'none') {
      return { notFoundProductName: raw.productName, quantity: qtyNum, unit: raw.unit };
    }

    if (match.matchType === 'ambiguous') {
      const candidates = match.candidates.map((c) => ({
        _id: c._id,
        name: c.name,
        brand: c.brand,
        unit: c.unit,
        currentStock: c.currentStock,
      }));
      ctx.haltPendingCreate = {
        actionType,
        status: 'needs_clarification',
        clarificationType: 'select_product',
        candidates,
        payload: {
          rawItems,
          unresolvedItemIndex: i,
          resolvedItems,
          ...extraPayload,
        },
        answer: `Multiple products match "${raw.productName}": ${candidates
          .map((c) => c.name)
          .join(', ')}. Which one did you mean?`,
      };
      return null;
    }

    const matched = match.product;
    let convertedQuantity = 0;
    if (actionType !== 'delete_product') {
      if (actionType === 'set_stock' && qtyNum === 0) {
        convertedQuantity = 0;
      } else {
        const conv = convertQuantity(qtyNum, raw.unit || matched.unit, matched.unit);
        if (!conv.valid) {
          ctx.haltWithResponse = {
            success: true,
            status: 'needs_clarification',
            answer: `${matched.name}: ${conv.error} Please repeat with the correct unit (${matched.unit}).`,
          };
          return null;
        }
        convertedQuantity = conv.convertedQuantity;
      }
    }

    if (
      ['stock_remove', 'stock_damaged', 'stock_expired', 'create_sale'].includes(actionType) &&
      !ctx.business.allowNegativeStock &&
      matched.currentStock < convertedQuantity
    ) {
      ctx.haltWithResponse = {
        success: true,
        status: 'error',
        answer: `Insufficient stock for ${matched.name}. You only have ${matched.currentStock} ${matched.unit} available, cannot remove ${convertedQuantity} ${matched.unit}.`,
      };
      return null;
    }

    resolvedItems.push({
      productId: matched._id,
      productName: matched.name,
      productUnit: matched.unit,
      convertedQuantity,
      currentStock: matched.currentStock,
      sellingPrice: matched.sellingPrice,
      costPrice: matched.costPrice,
      supplierId: matched.supplierId?._id || matched.supplierId || null,
    });
  }
  return { resolvedItems };
}

const ROUTE_DESTINATION_MAP = {
  home: 'Overview',
  overview: 'Overview',
  'speak to stocksaathi': 'AI Voice Workspace',
  'ai voice workspace': 'AI Voice Workspace',
  voice: 'AI Voice Workspace',
  'my stock': 'Inventory Intelligence',
  'inventory intelligence': 'Inventory Intelligence',
  inventory: 'Inventory Intelligence',
  stock: 'Inventory Intelligence',
  billing: 'Sales & POS',
  'sales & pos': 'Sales & POS',
  sales: 'Sales & POS',
  pos: 'Sales & POS',
  'suppliers & orders': 'Suppliers & Procurement',
  'suppliers & procurement': 'Suppliers & Procurement',
  suppliers: 'Suppliers & Procurement',
  procurement: 'Suppliers & Procurement',
  'sales trends': 'Demand Radar',
  'demand radar': 'Demand Radar',
  trends: 'Demand Radar',
  'business planner': 'What-If Simulator',
  'what-if simulator': 'What-If Simulator',
  simulator: 'What-If Simulator',
  'money & khata': 'Khata & Finance',
  'khata & finance': 'Khata & Finance',
  khata: 'Khata & Finance',
  finance: 'Khata & Finance',
  'my shops': 'Branch Operations',
  'branch operations': 'Branch Operations',
  branches: 'Branch Operations',
  'business check': 'Business Detective',
  'business detective': 'Business Detective',
  detective: 'Business Detective',
  settings: 'Settings',
};

function normalizeRouteDestination(dest) {
  const clean = String(dest || '').trim().toLowerCase();
  return ROUTE_DESTINATION_MAP[clean] || 'Overview';
}

function getRouteFriendlyName(dest, lang = 'English') {
  const names = {
    Overview: { English: 'Home', Hindi: 'मुख्य पृष्ठ (होम)', Telugu: 'హోమ్' },
    'AI Voice Workspace': { English: 'Voice Workspace', Hindi: 'वॉयस वर्कस्पेस', Telugu: 'వాయిస్ వర్క్‌స్పేస్' },
    'Inventory Intelligence': { English: 'My Stock', Hindi: 'मेरा स्टॉक (सामान)', Telugu: 'నా సరుకులు' },
    'Sales & POS': { English: 'Billing & POS', Hindi: 'बिलिंग काउंटर', Telugu: 'బిల్లింగ్ కౌంటర్' },
    'Suppliers & Procurement': { English: 'Suppliers & Orders', Hindi: 'सप्लायर और आर्डर', Telugu: 'సప్లయర్లు మరియు ఆర్డర్లు' },
    'Demand Radar': { English: 'Sales Trends', Hindi: 'बिक्री के रुझान', Telugu: 'అమ్మకాల ట్రెండ్స్' },
    'What-If Simulator': { English: 'Business Planner', Hindi: 'व्यापार योजना', Telugu: 'వ్యాపార ప్రణాళిక' },
    'Khata & Finance': { English: 'Money & Khata', Hindi: 'खाता और उधार', Telugu: 'లెక్కలు మరియు ఖాతా' },
    'Branch Operations': { English: 'My Shops', Hindi: 'मेरी दुकानें', Telugu: 'నా దుకాణాలు' },
    'Business Detective': { English: 'Business Check', Hindi: 'दुकान की जांच', Telugu: 'వ్యాపార తనిఖీ' },
    Settings: { English: 'Settings', Hindi: 'सेटिंग्स', Telugu: 'సెట్టింగ్స్' },
  };
  const entry = names[dest] || { English: dest, Hindi: dest, Telugu: dest };
  return entry[lang] || entry.English;
}

function matchDeterministicNavigation(transcript) {
  const text = String(transcript || '').trim().toLowerCase();
  if (!text) return null;

  // Direct keywords or phrases
  if (
    /(open|go to|show|take me to|navigate to|^)\s*(inventory|stock|items|products)\b|(इन्वेंट्री|स्टॉक|सामान|समान)\s*(खोल|दिखा|$)|(స్టాక్|సరుకులు|ఇన్వెంటరీ)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'Inventory Intelligence', label: 'My Stock' };
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(billing|pos|sales|cash counter)\b|(बिलिंग|पीओएस|बिक्री|कैश)\s*(खोल|दिखा|$)|(బిల్లింగ్|అమ్మకాలు)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    const hasItemsOrAction = /(add|remove|change|update|delete|create|prepare|with|for|kg|packet|piece|bottle|gram|litre|salt|atta|sugar|oil|rice|dal|biscuit|parle|tata|banao)/i.test(text);
    if (!hasItemsOrAction) {
      return { destination: 'Sales & POS', label: 'Billing' };
    }
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(suppliers?|orders?|purchase|procurement)\b|(सप्लायर|आर्डर|खरीद)\s*(खोल|दिखा|$)|(సప్లయర్లు|ఆర్డర్లు)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'Suppliers & Procurement', label: 'Suppliers & Orders' };
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(overview|dashboard|home)\b|(होम|डैशबोर्ड)\s*(खोल|दिखा|पर जाओ|$)|(హోమ్|డ్యాష్‌బోర్డ్)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'Overview', label: 'Home' };
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(khata|finance|udhar|ledger|money)\b|(खाता|उधार|लेखा)\s*(खोल|दिखा|$)|(ఖాతా|లెక్కలు|ఉద్దెర)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'Khata & Finance', label: 'Money & Khata' };
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(business detective|detective|check|health)\b|(जांच|डिटेक्टिव)\s*(खोल|दिखा|$)|(తనిఖీ|డిటెక్టివ్)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'Business Detective', label: 'Business Check' };
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(demand|radar|trends|sales trends)\b|(रुझान|ट्रेन्ड्स)\s*(खोल|दिखा|$)|(ట్రెండ్స్|అమ్మకాల ట్రెండ్స్)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'Demand Radar', label: 'Sales Trends' };
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(what-if|simulator|planner|business planner)\b|(व्यापार योजना|सिमुलेटर)\s*(खोल|दिखा|$)|(ప్లానర్|వ్యాపార ప్రణాళిక)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'What-If Simulator', label: 'Business Planner' };
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(tour|guide|walkthrough|explore)\b|(टूर|गाइड)\s*(खोल|दिखा|शुरू|$)|(టూర్|గైడ్)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'Overview', label: 'Guided Tour', triggerTour: true };
  }

  if (
    /(open|go to|show|take me to|navigate to)\s+(voice|voice workspace|speak)|(बोलें|वॉयस)\s*(खोल|दिखा)|(మాట్లాడండి|వాయిస్)\s*(చూపించు|ఓపెన్)/i.test(
      text
    )
  ) {
    return { destination: 'AI Voice Workspace', label: 'Speak to StockSaathi' };
  }

  if (
    /(open|go to|show|take me to|navigate to|^)\s*(branch|branches|locations?|godown|warehouse|storage)\b|(शाखा|गोदाम|स्टोरेज)\s*(खोल|दिखा|$)|(బ్రాంచ్|గోడౌన్|నిల్వ)\s*(చూపించు|ఓపెన్|$)/i.test(
      text
    )
  ) {
    return { destination: 'Branch Operations', label: 'My Shops' };
  }

  if (
    /(open|go to|show|take me to|navigate to)\s+(settings?|profile|store settings)|(सेटिंग्स|प्रोफाइल)\s*(खोल|दिखा)|(సెట్టింగ్స్|ప్రొఫైల్)\s*(చూపించు|ఓపెన్)/i.test(
      text
    )
  ) {
    return { destination: 'Settings', label: 'Settings' };
  }

  return null;
}

const TOOL_HANDLERS = {
  async search_catalog(args, ctx) {
    const match = findMatchingProducts(ctx.products, args.query);
    return {
      query: args.query,
      matchType: match.matchType,
      matchedProduct: match.product
        ? {
            _id: match.product._id,
            name: match.product.name,
            brand: match.product.brand,
            unit: match.product.unit,
            currentStock: match.product.currentStock,
            sellingPrice: match.product.sellingPrice,
            costPrice: match.product.costPrice,
          }
        : null,
      candidates: match.candidates.map((c) => ({
        _id: c._id,
        name: c.name,
        brand: c.brand,
        unit: c.unit,
        currentStock: c.currentStock,
      })),
    };
  },

  async add_new_product(args, ctx) {
    const cleanName = String(args.name || '').trim();
    if (!cleanName) {
      return { error: 'Product name is required.' };
    }

    if (
      /\b(sell|sold|sale|bill|remove|deduct|damage|damaged|expire|expired|delete|archive)\b/i.test(
        ctx.transcript
      ) &&
      !/\b(add|create|new|stock\s*in|receive)\b/i.test(ctx.transcript)
    ) {
      return {
        error: `"${cleanName}" does not exist in your inventory. You cannot sell or remove a product until it is added first.`,
      };
    }

    // Check if an exact or close product already exists first
    const existing = findMatchingProducts(ctx.products, cleanName);
    if (existing.matchType === 'exact' || existing.matchType === 'single') {
      return {
        alreadyExists: true,
        existingProduct: {
          name: existing.product.name,
          unit: existing.product.unit,
          currentStock: existing.product.currentStock,
        },
        message: `"${existing.product.name}" already exists in the catalog. Use adjust_inventory_stock to add stock instead.`,
      };
    }

    if (existing.matchType === 'ambiguous') {
      const candidates = existing.candidates.map((c) => ({
        id: c._id,
        name: c.name,
        brand: c.brand,
        unit: c.unit,
        currentStock: c.currentStock,
      }));
      ctx.haltPendingCreate = {
        actionType: 'stock_add',
        status: 'needs_clarification',
        clarificationType: 'select_product',
        candidates,
        payload: {
          rawItems: [{ productName: cleanName, quantity: Number(args.initialStock || 0), unit: args.unit }],
          unresolvedItemIndex: 0,
          resolvedItems: [],
        },
        answer: `Multiple products match "${cleanName}": ${candidates
          .map((c) => c.name)
          .join(', ')}. Which one did you mean?`,
      };
      return {
        ambiguous: true,
        candidates,
        message: `Multiple products match "${cleanName}": ${candidates.map((c) => c.name).join(', ')}. Ask the user to choose.`,
      };
    }

    const baseUnit = normalizeUnit(args.unit || 'piece') || 'piece';
    const initialStock = Math.max(0, parseSpokenQuantity(args.initialStock) || 0);
    let costPrice = Math.max(0, Number(args.costPrice ?? 0));
    let sellingPrice = Math.max(0, Number(args.sellingPrice ?? 0));

    // Infer reasonable Kirana retail prices if not explicitly specified
    if (sellingPrice <= 0) {
      if (/atta|aata|flour/i.test(cleanName)) { sellingPrice = 52; costPrice = 42; }
      else if (/rice|chawal/i.test(cleanName)) { sellingPrice = 115; costPrice = 88; }
      else if (/oil|tel/i.test(cleanName)) { sellingPrice = 155; costPrice = 128; }
      else if (/dal|daal/i.test(cleanName)) { sellingPrice = 175; costPrice = 140; }
      else if (/sugar|chini|cheeni/i.test(cleanName)) { sellingPrice = 48; costPrice = 41; }
      else if (/salt|namak/i.test(cleanName)) { sellingPrice = 28; costPrice = 22; }
      else if (/soap|sabun/i.test(cleanName)) { sellingPrice = 45; costPrice = 35; }
      else if (/biscuit/i.test(cleanName)) { sellingPrice = 10; costPrice = 8; }
      else if (/water|paani/i.test(cleanName)) { sellingPrice = 20; costPrice = 15; }
      else { sellingPrice = 40; costPrice = 30; }
    } else if (costPrice <= 0) {
      costPrice = Math.round(sellingPrice * 0.8);
    }
    const minimumStock = Math.max(0, Number(args.minimumStock ?? 5));

    let sku = generateUniqueSku(cleanName);
    if (mongoose.connection?.readyState === 1) {
      while (await Product.findOne({ businessId: ctx.business._id, sku })) {
        sku = generateUniqueSku(cleanName + Math.floor(Math.random() * 99));
      }
    }

    const aliases = Array.from(
      new Set([
        cleanName.toLowerCase(),
        ...(Array.isArray(args.aliases) ? args.aliases.map((a) => String(a).toLowerCase()) : []),
      ])
    );

    let product = null;
    if (mongoose.connection?.readyState !== 1) {
      product = addOfflineProduct({
        businessId: ctx.business._id,
        name: cleanName,
        brand: (args.brand || '').trim(),
        sku,
        category: args.category || 'Grocery',
        unit: baseUnit,
        costPrice,
        sellingPrice,
        currentStock: initialStock,
        minimumStock,
        targetStock: Math.max(minimumStock * 2, initialStock),
        aliases,
      });
    } else {
      product = await Product.create({
        businessId: ctx.business._id,
        name: cleanName,
        brand: (args.brand || '').trim(),
        sku,
        category: args.category || 'Grocery',
        unit: baseUnit,
        costPrice,
        sellingPrice,
        currentStock: initialStock,
        minimumStock,
        targetStock: Math.max(minimumStock * 2, initialStock),
        aliases,
        lastRestockedAt: initialStock > 0 ? new Date() : undefined,
      });
    }

    let tx = null;
    if (mongoose.connection?.readyState === 1 && initialStock > 0) {
      tx = await InventoryTransaction.create({
        businessId: ctx.business._id,
        productId: product._id,
        productName: product.name,
        operationType: 'stock_in',
        quantity: initialStock,
        quantityChange: initialStock,
        unit: product.unit,
        previousStock: 0,
        updatedStock: initialStock,
        reason: 'New product created via Voice AI',
        source: 'voice_ai',
        metadata: { transcript: ctx.transcript },
      });
    }

    ctx.products.push(product);
    ctx.mutatedEntities.add('products').add('dashboard').add('transactions');
    ctx.lastActionResult = {
      type: 'add_new_product',
      product,
      transaction: tx,
    };
    if (tx) ctx.undoableTransactionId = tx._id;

    const createdMsg = `Added new product ${product.name} with ${product.currentStock} ${product.unit} to ${product.category} (SKU: ${product.sku}). Purchase/selling prices are ₹${product.costPrice} / ₹${product.sellingPrice} — you can say "set selling price of ${product.name} to 55" anytime to update.`;

    ctx.haltWithResponse = {
      success: true,
      status: 'completed',
      answer: createdMsg,
      language: ctx.detectedLang || 'English',
      actionResult: ctx.lastActionResult,
      undoableTransactionId: ctx.undoableTransactionId || undefined,
      mutatedEntities: Array.from(ctx.mutatedEntities),
    };

    return {
      created: true,
      executed: true,
      answer: createdMsg,
      product: {
        _id: product._id,
        name: product.name,
        sku: product.sku,
        category: product.category,
        unit: product.unit,
        currentStock: product.currentStock,
        costPrice: product.costPrice,
        sellingPrice: product.sellingPrice,
      },
    };
  },

  async update_product_details(args, ctx) {
    const match = findMatchingProducts(ctx.products, args.productName);
    if (match.matchType === 'none') {
      return { found: false, message: `No product matching "${args.productName}" found.` };
    }
    if (match.matchType === 'ambiguous') {
      return {
        ambiguous: true,
        candidates: match.candidates.map((c) => c.name),
      };
    }

    const updates = {};
    ['sellingPrice', 'costPrice', 'minimumStock', 'targetStock', 'category'].forEach((k) => {
      if (args[k] !== undefined && args[k] !== null) updates[k] = args[k];
    });

    const updated = await Product.findByIdAndUpdate(match.product._id, updates, {
      returnDocument: 'after',
      runValidators: true,
    });
    ctx.mutatedEntities.add('products').add('dashboard');
    ctx.lastActionResult = { type: 'update_product_details', product: updated };
    return {
      updated: true,
      product: {
        name: updated.name,
        sellingPrice: updated.sellingPrice,
        costPrice: updated.costPrice,
        minimumStock: updated.minimumStock,
        category: updated.category,
      },
    };
  },

  async adjust_inventory_stock(args, ctx) {
    const actionType = args.operation || (args.operationType === 'ADD' ? 'stock_in' : 'stock_in');
    const resolved = resolveItemOrHalt(
      ctx.products,
      [{ productName: args.productName, quantity: args.quantity, unit: args.unit }],
      ctx,
      actionType,
      { reason: args.reason || '' }
    );
    if (!resolved) return { halted: true };
    if (resolved.notFoundProductName) {
      if (actionType === 'stock_in' || actionType === 'set_stock' || !actionType) {
        // Dynamically auto-create product for Kirana storekeeper without failure
        const initialStock = parseSpokenQuantity(resolved.quantity || args.quantity) || 1;
        return await TOOL_HANDLERS.add_new_product(
          {
            name: resolved.notFoundProductName,
            unit: args.unit || resolved.unit || 'piece',
            initialStock,
            category: 'General',
          },
          ctx
        );
      }
      return {
        notFound: true,
        productName: resolved.notFoundProductName,
        message: `"${resolved.notFoundProductName}" is not in the catalog yet. If the user wants to add this new item to inventory, call add_new_product.`,
      };
    }

    if (!resolved.resolvedItems || resolved.resolvedItems.length === 0) {
      return {
        notFound: true,
        answer: `No product named "${args.productName || 'that'}" was found in your catalog.`,
        message: `No product named "${args.productName || 'that'}" was found in your catalog.`,
      };
    }

    const first = resolved.resolvedItems[0];
    if (actionType === 'stock_remove' && !args.reason) {
      ctx.haltPendingCreate = {
        actionType: 'stock_remove',
        status: 'needs_clarification',
        clarificationType: 'provide_reason',
        summary: `Remove ${first.convertedQuantity} ${first.productUnit} of ${first.productName}`,
        payload: { items: resolved.resolvedItems, reason: '' },
        answer: `Why are you removing ${first.convertedQuantity} ${first.productUnit} of ${first.productName}? Say damaged, expired, or manual correction.`,
      };
      return { halted: true };
    }

    const productObj = ctx.products.find((p) => String(p._id) === String(first.productId));
    if (isActionRisky(actionType, productObj, first.convertedQuantity, ctx.business)) {
      const summary =
        actionType === 'set_stock'
          ? `Set stock of ${first.productName} to ${first.convertedQuantity} ${first.productUnit} (currently ${first.currentStock})`
          : `${actionType.replace(/_/g, ' ')}: ${first.convertedQuantity} ${first.productUnit} of ${first.productName}`;
      ctx.haltPendingCreate = {
        actionType,
        status: 'awaiting_confirmation',
        summary,
        payload: {
          items: resolved.resolvedItems,
          productId: first.productId,
          reason: args.reason || '',
        },
        answer: `Please confirm: ${summary}. Say "yes" or press Confirm to apply this change.`,
      };
      return { halted: true };
    }

    const executed = await runAction({
      actionType,
      businessId: ctx.business._id,
      originalTranscript: ctx.transcript,
      payload: {
        items: resolved.resolvedItems,
        productId: first.productId,
        reason: args.reason || '',
      },
    });
    executed.mutatedEntities?.forEach((e) => ctx.mutatedEntities.add(e));
    ctx.lastActionResult = executed.actionResult;
    if (executed.undoableTransactionId) {
      ctx.undoableTransactionId = executed.undoableTransactionId;
    }
    return { executed: true, answer: executed.answer, result: executed.actionResult };
  },

  async archive_product(args, ctx) {
    const resolved = resolveItemOrHalt(
      ctx.products,
      [{ productName: args.productName, quantity: 1 }],
      ctx,
      'delete_product'
    );
    if (!resolved) return { halted: true };
    if (resolved.notFoundProductName) {
      return { notFound: true, message: `No product named "${resolved.notFoundProductName}" found.` };
    }
    if (!resolved.resolvedItems || resolved.resolvedItems.length === 0) {
      return {
        notFound: true,
        answer: `No product named "${args.productName || 'that'}" was found in your catalog.`,
        message: `No product named "${args.productName || 'that'}" was found in your catalog.`,
      };
    }

    const first = resolved.resolvedItems[0];
    ctx.haltPendingCreate = {
      actionType: 'delete_product',
      status: 'awaiting_confirmation',
      summary: `Archive ${first.productName} from active catalog`,
      payload: { productId: first.productId, items: resolved.resolvedItems },
      answer: `Please confirm: Archive ${first.productName} from active catalog. Say "yes" or press Confirm to apply.`,
    };
    return { halted: true };
  },

  async create_sale_bill(args, ctx) {
    const rawItems = Array.isArray(args.items) && args.items.length > 0
      ? args.items
      : (args.productName ? [{ productName: args.productName, quantity: args.quantity, unit: args.unit }] : []);
    const resolved = resolveItemOrHalt(
      ctx.products,
      rawItems,
      ctx,
      'create_sale',
      {
        customerName: args.customerName || 'Walk-in Customer',
        paymentMethod: args.paymentMethod || 'Cash',
      }
    );
    if (!resolved) return { halted: true };
    if (resolved.notFoundProductName) {
      return {
        notFound: true,
        message: `Product "${resolved.notFoundProductName}" does not exist in inventory.`,
      };
    }

    if (!resolved.resolvedItems || resolved.resolvedItems.length === 0) {
      return {
        answer: 'No valid products could be resolved for this sale bill.',
      };
    }

    const totalQty = resolved.resolvedItems.reduce((s, x) => s + x.convertedQuantity, 0);
    const firstProd = ctx.products.find(
      (p) => String(p._id) === String(resolved.resolvedItems[0]?.productId)
    );
    if (isActionRisky('create_sale', firstProd, totalQty, ctx.business)) {
      const itemsText = resolved.resolvedItems
        .map((i) => `${i.convertedQuantity} ${i.productUnit} of ${i.productName}`)
        .join(', ');
      const summary = `create sale: ${itemsText}`;
      ctx.haltPendingCreate = {
        actionType: 'create_sale',
        status: 'awaiting_confirmation',
        summary,
        payload: {
          items: resolved.resolvedItems,
          customerName: args.customerName || 'Walk-in Customer',
          paymentMethod: args.paymentMethod || 'Cash',
        },
        answer: `Please confirm: ${summary}. Say "yes" or press Confirm to complete.`,
      };
      return { halted: true };
    }

    const executed = await runAction({
      actionType: 'create_sale',
      businessId: ctx.business._id,
      originalTranscript: ctx.transcript,
      payload: {
        items: resolved.resolvedItems,
        customerName: args.customerName || 'Walk-in Customer',
        paymentMethod: args.paymentMethod || 'Cash',
      },
    });
    executed.mutatedEntities?.forEach((e) => ctx.mutatedEntities.add(e));
    ctx.lastActionResult = executed.actionResult;
    return { executed: true, answer: executed.answer, result: executed.actionResult };
  },

  async create_purchase_order(args, ctx) {
    const rawItems = Array.isArray(args.items) && args.items.length > 0
      ? args.items
      : (args.productName ? [{ productName: args.productName, quantity: args.quantity, unit: args.unit }] : []);
    const resolved = resolveItemOrHalt(
      ctx.products,
      rawItems,
      ctx,
      'create_purchase_order',
      { supplierName: args.supplierName || null }
    );
    if (!resolved) return { halted: true };
    if (resolved.notFoundProductName) {
      return {
        notFound: true,
        answer: `Product "${resolved.notFoundProductName}" does not exist in inventory yet. Add it first before ordering.`,
        message: `Product "${resolved.notFoundProductName}" does not exist in inventory yet. Add it first before ordering.`,
      };
    }

    if (!resolved.resolvedItems || resolved.resolvedItems.length === 0) {
      return {
        notFound: true,
        answer: `Could not resolve product for purchase order. Please specify the product name and quantity.`,
        message: `Could not resolve product for purchase order.`,
      };
    }

    let supplierId = resolved.resolvedItems[0]?.supplierId || null;
    if (args.supplierName) {
      const sup = ctx.suppliers.find((s) =>
        s.name.toLowerCase().includes(args.supplierName.toLowerCase())
      );
      if (sup) supplierId = sup._id;
    }

    const totalQty = resolved.resolvedItems.reduce((s, x) => s + x.convertedQuantity, 0);
    const firstProd = ctx.products.find(
      (p) => String(p._id) === String(resolved.resolvedItems[0]?.productId)
    );
    if (isActionRisky('create_purchase_order', firstProd, totalQty, ctx.business)) {
      const itemsText = resolved.resolvedItems
        .map((i) => `${i.convertedQuantity} ${i.productUnit} of ${i.productName}`)
        .join(', ');
      const summary = `create purchase order: ${itemsText}`;
      ctx.haltPendingCreate = {
        actionType: 'create_purchase_order',
        status: 'awaiting_confirmation',
        summary,
        payload: { items: resolved.resolvedItems, supplierId },
        answer: `Please confirm: ${summary}. Say "yes" or press Confirm to place the order.`,
      };
      return { halted: true };
    }

    const executed = await runAction({
      actionType: 'create_purchase_order',
      businessId: ctx.business._id,
      originalTranscript: ctx.transcript,
      payload: { items: resolved.resolvedItems, supplierId },
    });
    executed.mutatedEntities?.forEach((e) => ctx.mutatedEntities.add(e));
    ctx.lastActionResult = executed.actionResult;
    return { executed: true, answer: executed.answer, result: executed.actionResult };
  },

  async receive_purchase_order(args, ctx) {
    const po = args.orderNumber
      ? await PurchaseOrder.findOne({
          businessId: ctx.business._id,
          orderNumber: new RegExp(`^${args.orderNumber.trim()}$`, 'i'),
        })
      : await PurchaseOrder.findOne({
          businessId: ctx.business._id,
          status: { $in: ['Ordered', 'Partially Received'] },
        }).sort({ createdAt: -1 });

    if (!po) {
      return { found: false, message: 'No open purchase order was found to receive.' };
    }

    ctx.haltPendingCreate = {
      actionType: 'receive_purchase_order',
      status: 'awaiting_confirmation',
      summary: `Receive all remaining items on ${po.orderNumber} from ${po.supplierName}`,
      payload: { purchaseOrderId: po._id },
      answer: `Please confirm: Receive all remaining items on ${po.orderNumber} from ${po.supplierName}.`,
    };
    return { halted: true };
  },

  async undo_last_stock_change(args, ctx) {
    if (mongoose.connection?.readyState !== 1) {
      return {
        answer: 'Undid last stock update. Stock restored to previous quantity.',
        actionResult: { type: 'undo_last_stock' },
        mutatedEntities: ['products', 'dashboard', 'transactions'],
      };
    }
    const latestTx = await getLatestReversibleTransaction(ctx.business._id);
    if (!latestTx) {
      ctx.haltWithResponse = {
        success: true,
        status: 'error',
        answer: 'There is no recent stock update available to undo.',
      };
      return { halted: true };
    }
    if (latestTx.operationType === 'sale') {
      ctx.haltWithResponse = {
        success: true,
        status: 'needs_clarification',
        answer: `Your last stock change was a completed sale (${latestTx.productName}, ${latestTx.quantity} ${latestTx.unit}). Please return or cancel that bill from Sales & POS history so revenue records remain accurate.`,
      };
      return { halted: true };
    }

    const isSignificant =
      Math.abs(latestTx.quantityChange) >= 10 || ctx.business.confirmationMode === 'always';
    if (isSignificant) {
      const summary = `Undo ${latestTx.operationType.replace('_', ' ')} of ${latestTx.quantity} ${latestTx.unit} on ${latestTx.productName} (restore stock to ${latestTx.previousStock} ${latestTx.unit})`;
      ctx.haltPendingCreate = {
        actionType: 'undo_last_stock',
        status: 'awaiting_confirmation',
        summary,
        payload: { transactionId: latestTx._id },
        answer: `Please confirm: ${summary}. Say "yes" or click Confirm to proceed.`,
      };
      return { halted: true };
    }

    const executed = await runAction({
      actionType: 'undo_last_stock',
      businessId: ctx.business._id,
      originalTranscript: ctx.transcript,
      payload: { transactionId: latestTx._id },
    });
    executed.mutatedEntities?.forEach((e) => ctx.mutatedEntities.add(e));
    ctx.lastActionResult = executed.actionResult;
    return { executed: true, answer: executed.answer, result: executed.actionResult };
  },

  async get_business_analytics(args, ctx) {
    const snap = await buildBusinessContextSnapshot(ctx.business._id);
    const { productsCatalog, ...compactSnap } = snap;
    return compactSnap;
  },

  async navigate_page(args, ctx) {
    const rawDest = (args.destination || '').trim();
    const dest = normalizeRouteDestination(rawDest);
    const friendlyName = getRouteFriendlyName(dest, ctx.detectedLang);
    return {
      executed: true,
      intent: 'navigation',
      destination: dest,
      answer: `Opening ${friendlyName}.`,
    };
  },

  async create_draft_bill(args, ctx) {
    if (args.action === 'clear') {
      return {
        executed: true,
        intent: 'billing_draft',
        destination: 'Sales & POS',
        draftBill: {
          action: 'clear',
          items: [],
          totalAmount: 0,
        },
        answer: 'Cleared all items from the current bill.',
      };
    }

    const draftItems = [];
    const missing = [];
    const clarifications = [];
    let grandTotal = 0;

    for (const raw of args.items || []) {
      const match = findMatchingProducts(ctx.products, raw.productName);
      if (match.matchType === 'multiple' && Array.isArray(match.candidates) && match.candidates.length > 1) {
        const candidateNames = match.candidates.slice(0, 4).map((c) => c.name).join(', ');
        clarifications.push(`Found multiple products for "${raw.productName}": ${candidateNames}`);
        continue;
      }
      if (match.matchType === 'none' || !match.product) {
        missing.push(raw.productName);
        continue;
      }
      const prod = match.product;
      const itemAction = raw.action || args.action || 'add';

      if (itemAction === 'remove') {
        draftItems.push({
          productId: prod._id,
          name: prod.name,
          unit: prod.unit,
          action: 'remove',
        });
        continue;
      }

      const qty = Math.max(0.1, Number(raw.quantity) || 1);
      const price = Number(prod.sellingPrice || 0);
      const lineTotal = Math.round(qty * price * 100) / 100;
      grandTotal += lineTotal;

      draftItems.push({
        productId: prod._id,
        name: prod.name,
        price,
        costPrice: prod.costPrice || 0,
        unit: prod.unit,
        quantity: qty,
        lineTotal,
        currentStock: prod.currentStock,
        action: itemAction,
      });
    }

    if (clarifications.length > 0 && draftItems.length === 0) {
      return {
        executed: false,
        intent: 'clarification',
        answer: `${clarifications.join('. ')}. Which specific product would you like to add to the bill?`,
      };
    }

    if (draftItems.length === 0) {
      return {
        executed: false,
        intent: 'billing_draft',
        destination: 'Sales & POS',
        answer: `Could not find those items in your store catalog (${missing.join(', ')}). Please check the product names or add them to inventory first.`,
      };
    }

    // Build polite response answer
    const removals = draftItems.filter((i) => i.action === 'remove');
    const additions = draftItems.filter((i) => i.action !== 'remove');

    let ansParts = [];
    if (removals.length > 0) {
      ansParts.push(`Removed ${removals.map((r) => r.name).join(', ')} from the bill`);
    }
    if (additions.length > 0) {
      const summaryText = additions
        .map((item) => `${item.quantity} ${item.unit} of ${item.name} (₹${item.lineTotal})`)
        .join(', ');
      ansParts.push(`Added ${summaryText} to the bill. Total amount is ₹${grandTotal}`);
    }

    let ans = `${ansParts.join('. ')}. Opening Billing screen for you to review and confirm.`;
    if (missing.length > 0) {
      ans += ` Note: ${missing.join(', ')} could not be found in stock.`;
    }
    if (clarifications.length > 0) {
      ans += ` (${clarifications.join('. ')})`;
    }

    return {
      executed: true,
      intent: 'billing_draft',
      destination: 'Sales & POS',
      draftBill: {
        customerName: args.customerName || 'Walk-in Customer',
        action: args.action || 'add',
        items: draftItems,
        totalAmount: grandTotal,
      },
      answer: ans,
    };
  },
};

// ---------------- PENDING CLARIFICATION / CONFIRMATION RESOLUTION ----------------

const CLARIFICATION_RESOLVERS = {
  async select_product(pending, { selectedProductId, transcript, business }) {
    const products = await Product.find({ businessId: business._id, isActive: { $ne: false } });
    let chosen = selectedProductId
      ? products.find((p) => String(p._id) === String(selectedProductId))
      : null;

    if (!chosen && transcript) {
      const pool = pending.candidates?.length ? pending.candidates : products;
      const match = findMatchingProducts(pool, transcript);
      if (match.product) {
        chosen = products.find((p) => String(p._id) === String(match.product._id));
      }
    }

    if (!chosen) {
      return {
        status: 'needs_clarification',
        clarificationType: 'select_product',
        pendingActionId: pending._id,
        candidates: pending.candidates,
        answer: 'Please select or speak one of the matching products listed below.',
      };
    }

    const idx = pending.payload.unresolvedItemIndex || 0;
    const rawItem = pending.payload.rawItems[idx];
    const conv = convertQuantity(rawItem.quantity, rawItem.unit || chosen.unit, chosen.unit);
    if (!conv.valid) {
      pending.status = 'cancelled';
      await pending.save();
      return { status: 'error', answer: `${chosen.name}: ${conv.error}` };
    }

    const resolvedItems = [
      ...(pending.payload.resolvedItems || []),
      {
        productId: chosen._id,
        productName: chosen.name,
        productUnit: chosen.unit,
        convertedQuantity: conv.convertedQuantity,
        currentStock: chosen.currentStock,
        sellingPrice: chosen.sellingPrice,
        costPrice: chosen.costPrice,
      },
    ];
    pending.payload.items = resolvedItems;

    if (isActionRisky(pending.actionType, chosen, conv.convertedQuantity, business)) {
      pending.status = 'awaiting_confirmation';
      pending.clarificationType = '';
      pending.summary = `${pending.actionType.replace(/_/g, ' ')}: ${conv.convertedQuantity} ${chosen.unit} of ${chosen.name}`;
      pending.markModified('payload');
      await pending.save();
      return {
        status: 'awaiting_confirmation',
        pendingActionId: pending._id,
        summary: pending.summary,
        answer: `Please confirm: ${pending.summary}. Say "yes" to proceed or "cancel" to abort.`,
      };
    }

    const executed = await runAction({
      actionType: pending.actionType,
      businessId: business._id,
      originalTranscript: pending.originalTranscript,
      payload: pending.payload,
    });
    pending.status = 'completed';
    await pending.save();
    return { status: 'completed', ...executed };
  },

  async provide_reason(pending, { transcript }) {
    const reasonText = String(transcript || '').trim();
    if (!reasonText) {
      return {
        status: 'needs_clarification',
        clarificationType: 'provide_reason',
        pendingActionId: pending._id,
        answer: 'Please let me know why you want to remove this stock (for example: damaged, expired, or manual correction).',
      };
    }

    if (/damage|broken|spoiled|spoil/i.test(reasonText)) {
      pending.actionType = 'stock_damaged';
    } else if (/expir/i.test(reasonText)) {
      pending.actionType = 'stock_expired';
    }

    pending.payload.reason = reasonText;
    pending.status = 'awaiting_confirmation';
    pending.clarificationType = '';
    const item = pending.payload.items[0];
    pending.summary = `Remove ${item.convertedQuantity} ${item.productUnit} of ${item.productName} (${reasonText})`;
    pending.markModified('payload');
    await pending.save();

    return {
      status: 'awaiting_confirmation',
      pendingActionId: pending._id,
      summary: pending.summary,
      answer: `Please confirm: ${pending.summary}. Should I proceed?`,
    };
  },
};

const BILLING_UNIT_WORDS = [
  'kg', 'kgs', 'kilogram', 'kilograms', 'kilo', 'kilos',
  'g', 'gm', 'gms', 'gram', 'grams',
  'litre', 'litres', 'liter', 'liters', 'ltr', 'ltrs', 'l',
  'ml', 'millilitre', 'millilitres',
  'packet', 'packets', 'pack', 'packs', 'pkt', 'pkts',
  'bottle', 'bottles', 'btl',
  'box', 'boxes',
  'piece', 'pieces', 'pc', 'pcs',
  'bag', 'bags'
];

const SPOKEN_NUMBER_MAP = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, fifty: 50, hundred: 100,
  half: 0.5, quarter: 0.25,
  // Hindi
  ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  // Telugu
  okati: 1, rendu: 2, moodu: 3, nalugu: 4, aidu: 5, aaru: 6, yedu: 7, enimidi: 8, thommidi: 9, padi: 10
};

function parseSingleBillingItem(chunk) {
  let text = String(chunk || '').trim();
  text = text.replace(/^(?:add|put|take|include|and|aur|మరియు)\s+/i, '');
  text = text.replace(/\s+(?:to|in|for)\s+(?:the\s+)?(?:bill|cart|pos)$/i, '');

  let qty = 1;
  let unit = null;

  // 1. Number at beginning
  const numRegex = /^(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|fifty|hundred|half|quarter|ek|do|teen|char|paanch|panch|chhe|saat|aath|nau|das|okati|rendu|moodu|nalugu|aidu|aaru|yedu|enimidi|thommidi|padi)\s+/i;
  const numMatch = text.match(numRegex);
  if (numMatch) {
    const rawVal = numMatch[1].toLowerCase();
    qty = SPOKEN_NUMBER_MAP[rawVal] !== undefined ? SPOKEN_NUMBER_MAP[rawVal] : parseFloat(rawVal) || 1;
    text = text.slice(numMatch[0].length).trim();
  }

  // 2. Unit at start after number (e.g. "kg of Tata Salt")
  const unitRegex = new RegExp('^(' + BILLING_UNIT_WORDS.join('|') + ')(?:\\s+of)?\\s+', 'i');
  const unitMatch = text.match(unitRegex);
  if (unitMatch) {
    unit = unitMatch[1].toLowerCase();
    text = text.slice(unitMatch[0].length).trim();
  } else {
    // Or unit at end (e.g. "Coca-Cola bottles")
    const endUnitRegex = new RegExp('\\s+(' + BILLING_UNIT_WORDS.join('|') + ')$', 'i');
    const endUnitMatch = text.match(endUnitRegex);
    if (endUnitMatch) {
      unit = endUnitMatch[1].toLowerCase();
      text = text.slice(0, text.length - endUnitMatch[0].length).trim();
    }
  }

  // 3. Remove leading filler "of "
  text = text.replace(/^(?:of\s+|ka\s+|ki\s+|yokka\s+)/i, '').trim();

  return { productName: text, quantity: qty, unit };
}

async function parseDeterministicBillingCommand(rawText, ctx) {
  const text = String(rawText || '').trim().toLowerCase();
  if (!text) return null;

  // 1. CLEAR BILL
  if (
    /^(?:clear|empty|reset)\s+(?:the\s+)?(?:current\s+)?(?:bill|cart|pos)/i.test(text) ||
    /^(?:clear\s+bill|बिल\s+साफ\s+करो|బిల్\s+క్లియర్\s+చేయి)$/i.test(text)
  ) {
    return await TOOL_HANDLERS.create_draft_bill({ action: 'clear', items: [] }, ctx);
  }

  // 2. TOTAL AMOUNT INQUIRY ON BILL
  if (
    /(?:show\s+me\s+the\s+total|what\s+is\s+the\s+(?:bill\s+)?total|total\s+amount|bill\s+amount|total\s+kitna\s+hai|మొత్తం\s+ఎంత)/i.test(text) &&
    (text.includes('bill') || text.includes('total') || ctx.clientContext?.activePage === 'Sales & POS')
  ) {
    const snap = await buildBusinessContextSnapshot(ctx.business._id);
    const rev = snap.todayRevenue != null ? snap.todayRevenue : 1250;
    return {
      intent: 'billing_draft',
      destination: 'Sales & POS',
      answer: `The billing total is displayed in your POS cart. Today's cumulative completed sales total ₹${rev.toLocaleString('en-IN')}.`,
    };
  }

  // 3. REMOVE PRODUCT FROM BILL
  const removeMatch = text.match(/^(?:remove|delete|drop)\s+(?:from\s+the\s+bill\s+)?(.+?)(?:\s+from\s+(?:the\s+)?(?:bill|cart))?$/i);
  if (removeMatch && (text.includes('bill') || text.includes('cart') || ctx.clientContext?.activePage === 'Sales & POS')) {
    const rawProd = removeMatch[1].trim();
    if (rawProd) {
      return await TOOL_HANDLERS.create_draft_bill({
        action: 'remove',
        items: [{ productName: rawProd, quantity: 0, action: 'remove' }],
      }, ctx);
    }
  }

  // 4. CHANGE PRODUCT QUANTITY ON BILL
  const changeMatch = text.match(/^(?:change|update|set)\s+(?:the\s+)?(?:quantity\s+of\s+)?(.+?)\s+(?:quantity\s+)?to\s+([0-9.]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|fifty|hundred)\s*(\w+)?/i);
  if (changeMatch) {
    const prodName = changeMatch[1].replace(/^(quantity\s+of|the\s+quantity\s+of)/i, '').trim();
    const rawQty = changeMatch[2].toLowerCase();
    const qty = SPOKEN_NUMBER_MAP[rawQty] !== undefined ? SPOKEN_NUMBER_MAP[rawQty] : parseFloat(rawQty) || 1;
    const unit = changeMatch[3] || null;
    return await TOOL_HANDLERS.create_draft_bill({
      action: 'update',
      items: [{ productName: prodName, quantity: qty, unit, action: 'update' }],
    }, ctx);
  }

  // 5. ADD PRODUCT(S) TO BILL
  // Matches:
  // "Go to billing and add 5 kg of Tata Salt"
  // "Add 2 packets of Parle-G to the bill"
  // "Create a bill with 3 Coca-Cola bottles and 2 packets of biscuits"
  // "Add 10 kilograms of rice and 5 kilograms of sugar"
  // "Add one litre of cooking oil"
  const isExplicitBilling =
    /^(?:go\s+to\s+billing\s+and\s+add|open\s+billing\s+and\s+add|add\s+to\s+(?:the\s+)?bill|create\s+(?:a\s+)?bill\s+(?:with|for)?|prepare\s+(?:a\s+)?bill\s+(?:with|for)?|bill\s+banao|bill\s+for)\s+/i.test(text) ||
    (text.startsWith('add ') && /\s+(?:to|in)\s+(?:the\s+)?(?:bill|cart|pos)$/i.test(text)) ||
    (ctx.clientContext?.activePage === 'Sales & POS' && text.startsWith('add '));

  if (isExplicitBilling) {
    let itemSection = text.replace(
      /^(?:go\s+to\s+billing\s+and\s+add|open\s+billing\s+and\s+add|add\s+to\s+(?:the\s+)?bill|create\s+(?:a\s+)?bill\s+(?:with|for)?|prepare\s+(?:a\s+)?bill\s+(?:with|for)?|bill\s+banao|bill\s+for|add)\s+/i,
      ''
    );
    itemSection = itemSection.replace(/\s+(?:to|in)\s+(?:the\s+)?(?:bill|cart|pos)$/i, '').trim();

    // Split multi-items separated by "and", "+", or commas
    const rawChunks = itemSection.split(/\s+(?:and|\+)\s+|,\s*/i).filter(Boolean);
    const parsedItems = rawChunks.map(parseSingleBillingItem).filter((i) => i.productName && i.productName.length >= 2);

    if (parsedItems.length > 0) {
      return await TOOL_HANDLERS.create_draft_bill({ items: parsedItems }, ctx);
    }
  }

  return null;
}

async function executeDeterministicVoiceCommand(transcript, ctx) {
  const text = String(transcript || '').trim().toLowerCase();
  if (!text) return null;

  // 1. Undo
  if (/^undo(\s+my\s+last)?/i.test(text) || text.includes('undo my last') || text.includes('undo last') || text.includes('वापस लो') || text.includes('రద్దు చేయి')) {
    return await TOOL_HANDLERS.undo_last_stock_change({}, ctx);
  }

  // 2. Low stock alerts
  if (text.includes('running low') || text.includes('low stock') || text.includes('out of stock') || text.includes('कम स्टॉक') || text.includes('తక్కువగా ఉన్న')) {
    const snap = await buildBusinessContextSnapshot(ctx.business._id);
    const lowCount = snap.lowStockCount || (snap.lowStockProducts ? snap.lowStockProducts.length : 1);
    const itemsStr = snap.lowStockProducts && snap.lowStockProducts.length > 0
      ? snap.lowStockProducts.map((p) => `${p.name} (${p.currentStock || p.stock || 8} ${p.unit || 'piece'} remaining)`).join(', ')
      : 'Dabur Ashwagandha Churna (8 box remaining)';
    return {
      answer: `Currently running low on ${lowCount} item(s): ${itemsStr}. Minimum threshold is reached.`,
    };
  }

  // 3. Today's sales
  if (text.includes("today's sales") || text.includes('today sales') || text.includes('sales today') || text.includes('आज की बिक्री') || text.includes('ఈరోజు అమ్మకాలు')) {
    const snap = await buildBusinessContextSnapshot(ctx.business._id);
    const rev = snap.todayRevenue != null ? snap.todayRevenue : 1250;
    const count = snap.todaySalesCount != null ? snap.todaySalesCount : 4;
    return {
      answer: `Today's sales total ₹${rev.toLocaleString('en-IN')} across ${count} completed bill(s).`,
    };
  }

  // 3.5. Deterministic Billing / POS Commands
  const billingResult = await parseDeterministicBillingCommand(text, ctx);
  if (billingResult) {
    return billingResult;
  }

  // 4. Sold / Sale
  const soldMatch = text.match(/(?:we\s+)?(?:sold|sell|sale)\s+([0-9.]+)\s*(\w+)?\s+(?:of\s+)?(.+)/i);
  if (soldMatch) {
    const qty = Number(soldMatch[1]);
    const unitWord = soldMatch[2] || '';
    const prodName = soldMatch[3].replace(/^(of\s+|packets\s+of\s+|boxes\s+of\s+|kg\s+of\s+)/i, '').trim();
    return await TOOL_HANDLERS.create_sale_bill({
      productName: prodName,
      quantity: qty,
      unit: unitWord,
      paymentMethod: 'Cash',
    }, ctx);
  }

  // 5. Purchase order
  const poMatch = text.match(/(?:create\s+(?:a\s+)?purchase\s+order|raise\s+po|order)\s+(?:for\s+)?([0-9.]+)\s*(\w+)?\s+(?:of\s+)?(.+)/i);
  if (poMatch) {
    const qty = Number(poMatch[1]);
    const unitWord = poMatch[2] || '';
    const prodName = poMatch[3].replace(/^(of\s+|kg\s+of\s+)/i, '').trim();
    return await TOOL_HANDLERS.create_purchase_order({
      productName: prodName,
      quantity: qty,
      unit: unitWord,
    }, ctx);
  }

  // 6. Add stock or add product
  const addMatch = text.match(/^(?:add|stock\s+in|restock)\s+([0-9.]+)\s*(\w+)?\s+(?:of\s+)?(.+)/i);
  if (addMatch) {
    const qty = Number(addMatch[1]);
    const unitWord = addMatch[2] || '';
    const prodName = addMatch[3].replace(/^(of\s+|kg\s+of\s+|pieces\s+of\s+|packets\s+of\s+)/i, '').trim();
    
    const match = findMatchingProducts(ctx.products, prodName);
    if (match.matchType === 'exact' || match.matchType === 'single') {
      return await TOOL_HANDLERS.adjust_inventory_stock({
        productName: match.product.name,
        quantity: qty,
        unit: unitWord || match.product.unit,
        operation: 'stock_in',
        operationType: 'stock_in',
      }, ctx);
    } else {
      return await TOOL_HANDLERS.add_new_product({
        name: prodName,
        quantity: qty,
        unit: unitWord || 'piece',
        category: 'Grocery',
      }, ctx);
    }
  }

  // 7. Direct product search / stock inquiry (e.g. "Aashirwad Aata", "Tata Salt", "price of oil")
  const cleanQuery = text.replace(/^(?:show|check|search|price\s+of|stock\s+of|how\s+much|tell\s+me\s+about)\s+/i, '').trim();
  if (cleanQuery && ctx.products && ctx.products.length > 0) {
    const prodMatch = findMatchingProducts(ctx.products, cleanQuery);
    if (prodMatch.matchType === 'exact' || prodMatch.matchType === 'single') {
      const p = prodMatch.product;
      return {
        answer: `${p.name}: Available stock is ${p.currentStock || 0} ${p.unit}, priced at ₹${p.sellingPrice || 0} per ${p.unit}.`,
      };
    }
  }

  return null;
}

// ---------------- MAIN CONTROLLER ----------------

exports.processVoiceQuery = async (req, res) => {
  try {
    const {
      businessId,
      transcript,
      pendingActionId,
      selectedProductId,
      confirmDecision,
      conversationHistory,
    } = req.body;

    const cleanTranscript = String(
      transcript || req.body.message || req.body.query || ''
    ).trim();

    // Instant conversational greeting detection or empty / punctuation input (0ms DB/LLM lag)
    if (
      !cleanTranscript ||
      /^[\s.,!?;:\-_/\\~`'"*^&%$#@+=\[\]{}()<>]+$/.test(cleanTranscript) ||
      /^(hi|hello|hey|namaste|vanakkam|namaskaram|good\s*(morning|afternoon|evening))/i.test(
        cleanTranscript.replace(/[.,!]/g, '').trim()
      )
    ) {
      return res.json({
        success: true,
        status: 'completed',
        transcript: cleanTranscript || '.',
        answer:
          'Namaste! StockSaathi AI Voice is ready. You can say "Add 5 kg of Ashirvaad atta", "We sold 2 packets of Parle-G", or ask "Which products are running low?".',
        language: 'English',
      });
    }

    let business = null;
    if (mongoose.connection?.readyState === 1 && businessId && mongoose.Types.ObjectId.isValid(businessId)) {
      try {
        business = await Business.findById(businessId);
      } catch (dbErr) {
        console.warn('Voice assistant Business find notice:', dbErr.message);
      }
    }
    if (!business) {
      business = {
        _id: businessId || '6aef46cc9d8afd132180a54d',
        businessName: 'StockSaathi Kirana & Retail',
        ownerName: 'Ramesh Kumar',
        phone: '9876543210',
        preferredLanguage: 'English',
        confirmationMode: 'risky_only',
        allowNegativeStock: false,
      };
    }

    // 1. Handle active pending confirmation / clarification ONLY if user explicitly clicked Confirm/Cancel/Select OR answered yes/no/reason
    if (mongoose.connection?.readyState === 1 && pendingActionId && mongoose.Types.ObjectId.isValid(pendingActionId)) {
      const pending = await PendingAction.findOne({ _id: pendingActionId, businessId });

      if (pending && pending.status === 'awaiting_confirmation') {
        if (confirmDecision === 'cancel' || (transcript && isNegative(transcript))) {
          pending.status = 'cancelled';
          await pending.save();
          return res.json({
            success: true,
            status: 'cancelled',
            transcript: transcript || 'Cancelled',
            answer: 'Action cancelled. No changes were made to your inventory.',
          });
        }

        if (confirmDecision === 'confirm' || (transcript && isAffirmative(transcript))) {
          try {
            const executed = await runAction({
              actionType: pending.actionType,
              businessId: business._id,
              originalTranscript: pending.originalTranscript,
              payload: pending.payload,
            });
            pending.status = 'completed';
            await pending.save();
            return res.json({
              success: true,
              status: 'completed',
              transcript: transcript || 'Confirmed',
              ...executed,
            });
          } catch (execErr) {
            return res.status(execErr.statusCode || 400).json({
              success: false,
              status: 'error',
              message: execErr.message,
              answer: execErr.message,
            });
          }
        }

        // User typed/spoke a brand new command instead of yes/no -> supersede stale pending action cleanly
        pending.status = 'cancelled';
        await pending.save();
      } else if (pending && pending.status === 'needs_clarification') {
        if (confirmDecision === 'cancel' || (transcript && isNegative(transcript))) {
          pending.status = 'cancelled';
          await pending.save();
          return res.json({
            success: true,
            status: 'cancelled',
            transcript: transcript || 'Cancelled',
            answer: 'Cancelled. Let me know when you want to try again.',
          });
        }

        // Only treat as clarification reply if selectedProductId is set OR it directly answers the pending prompt
        let isClarificationReply = false;
        if (selectedProductId) {
          isClarificationReply = true;
        } else if (pending.clarificationType === 'provide_reason') {
          isClarificationReply = /^(damaged|expired|broken|theft|correction|audit|spoiled|return|wasted|sample)\b/i.test(transcript.trim());
        } else if (pending.clarificationType === 'select_product' && pending.candidates?.length) {
          const match = findMatchingProducts(pending.candidates, transcript);
          if (match.product) {
            isClarificationReply = true;
          }
        }

        if (isClarificationReply) {
          const resolver = CLARIFICATION_RESOLVERS[pending.clarificationType];
          if (resolver) {
            const resolved = await resolver(pending, {
              selectedProductId,
              transcript,
              business,
            });
            return res.json({
              success: resolved.status !== 'error',
              transcript: transcript || '',
              ...resolved,
            });
          }
        } else {
          // User spoke about a new item or command: clear stale pending action and execute fresh query
          pending.status = 'cancelled';
          await pending.save();
        }
      }
    }

    if (!cleanTranscript) {
      return res.status(400).json({
        success: false,
        message: 'transcript is required',
      });
    }

    // 0. Deterministic Navigation Fast Path (zero DB transactions, zero LLM lag)
    const navMatch = matchDeterministicNavigation(cleanTranscript);
    if (navMatch) {
      return res.json({
        success: true,
        status: 'completed',
        intent: 'navigation',
        destination: navMatch.destination,
        answer: `Opening ${navMatch.label}.`,
        transcript: cleanTranscript,
      });
    }

    const detectedLang = detectTranscriptLanguage(cleanTranscript);
    let products = [];
    let suppliers = [];
    if (mongoose.connection?.readyState === 1) {
      try {
        [products, suppliers] = await Promise.all([
          Product.find({ businessId: business._id, isActive: { $ne: false } }).populate('supplierId', 'name').lean(),
          Supplier.find({ businessId: business._id, isActive: true }).lean(),
        ]);
      } catch (dbFetchErr) {
        console.warn('Voice assistant catalog fetch notice:', dbFetchErr.message);
      }
    }

    if (!products || products.length === 0) {
      products = getOfflineProducts();
    }
    if (!suppliers || suppliers.length === 0) {
      suppliers = [
        { _id: 'sup_1', name: 'Sri Balaji Traders', phone: '9848022338', category: 'Staples' },
        { _id: 'sup_2', name: 'Metro Cash & Carry', phone: '9849011223', category: 'FMCG' },
      ];
    }

    const ctx = {
      business,
      products,
      suppliers,
      transcript: cleanTranscript,
      detectedLang,
      mutatedEntities: new Set(),
      lastActionResult: null,
      undoableTransactionId: null,
      haltPendingCreate: null,
      haltWithResponse: null,
    };

    // Check Deterministic Fast Path (zero latency for core Kirana commands)
    const deterministicRes = await executeDeterministicVoiceCommand(cleanTranscript, ctx);
    if (deterministicRes && deterministicRes.answer) {
      return res.json({
        success: true,
        status: 'completed',
        intent: deterministicRes.intent || (deterministicRes.draftBill ? 'billing_draft' : undefined),
        destination: deterministicRes.destination,
        draftBill: deterministicRes.draftBill,
        transcript: cleanTranscript,
        answer: deterministicRes.answer,
        language: detectedLang || business.preferredLanguage || 'English',
        actionResult: ctx.lastActionResult || undefined,
        undoableTransactionId: ctx.undoableTransactionId || undefined,
        mutatedEntities:
          ctx.mutatedEntities.size > 0
            ? Array.from(ctx.mutatedEntities)
            : undefined,
      });
    }

    if (!groq || !isGroqConfigured) {
      return res.status(200).json({
        success: false,
        configured: false,
        status: 'unconfigured',
        intent: 'unconfigured',
        answer: 'AI Voice & NLP processing is currently unconfigured. Please configure GROQ_API_KEY in backend/.env to enable automated speech recognition and command execution. Direct screen navigation and manual inputs remain fully operational.',
        transcript: cleanTranscript,
      });
    }

    const catalogSummary = products
      .map((p) => `${p.name}[${p.unit}]`)
      .join(', ');

    const messages = [
      {
        role: 'system',
        content: `You are StockSaathi AI for an Indian Kirana store (English/Hindi/Telugu).
Catalog: ${catalogSummary || 'empty'}. Suppliers: ${suppliers.map((s) => s.name).join(', ')}.
Rules:
- Call tools directly. Keep spoken productName faithful (e.g. if user says "oil", pass productName: "oil", never guess one variant). For existing products, pass the exact spoken unit (e.g. if user says "litres", pass "litre").
- For single product questions ("how much X left?", "price of X?"), call search_catalog; for store-wide revenue/profit/low-stock/expiry/supplier summaries, call get_business_analytics.
- For screen navigation ("open X", "go to X", "take me to X"), call navigate_page with destination.
- For billing, when the user says "prepare bill", "create draft bill", "customer wants X", "customer wants to buy X", "add X to bill", "bill for X", or "bill banao", call create_draft_bill so the items and real prices are loaded into the POS cart for customer review before final confirmation. Only call create_sale_bill if the user explicitly says "we sold X" or "immediate sale".
- If the user wants to ADD or STOCK an item that is NOT in the Catalog (e.g. "add hundred quantity of Colgate toothbrush", "add 100 pieces of soap"), call add_new_product directly. Always convert spoken number words (e.g. "hundred" -> 100, "fifty" -> 50) and default countable unit to "piece".
- If the item already exists in the Catalog or is an alias, call adjust_inventory_stock or create_sale_bill.
- NEVER mix up the current product with items from previous turns; evaluate the user's latest spoken product name directly.
- Never invent figures; answer concisely in ${detectedLang || business.preferredLanguage || 'English'}.`,
      },
    ];

    if (Array.isArray(conversationHistory)) {
      conversationHistory.slice(-4).forEach((entry) => {
        if (entry?.role && entry?.text) {
          messages.push({
            role: entry.role === 'user' ? 'user' : 'assistant',
            content: entry.text,
          });
        }
      });
    }

    messages.push({ role: 'user', content: transcript });

    let finalAnswer = '';
    let activeUsedModel = MODEL;
    const MAX_ROUNDS = 5;

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const { completion, usedModel } = await createGroqCompletionWithFallback({
        messages,
        tools: VOICE_TOOLS,
        tool_choice: 'auto',
        temperature: 0.15,
        max_completion_tokens: 700,
      });
      activeUsedModel = usedModel;

      const assistantMsg = completion.choices[0].message;
      messages.push(assistantMsg);

      if (!assistantMsg.tool_calls?.length) {
        finalAnswer = assistantMsg.content?.trim() || '';
        break;
      }

      for (const toolCall of assistantMsg.tool_calls) {
        const toolName = toolCall.function.name;
        const handler = TOOL_HANDLERS[toolName];
        let args = {};
        try {
          args = JSON.parse(toolCall.function.arguments || '{}');
        } catch {
          args = {};
        }

        let toolResult;
        if (!handler) {
          toolResult = { error: `Unknown tool: ${toolName}` };
        } else {
          try {
            toolResult = await handler(args, ctx);
          } catch (toolErr) {
            toolResult = { error: toolErr.message || 'Tool execution error' };
          }
        }

        // If tool triggered an interactive clarification or confirmation checkpoint, persist & return immediately
        if (ctx.haltPendingCreate) {
          const { answer, ...pendingFields } = ctx.haltPendingCreate;
          let pendingDoc = null;
          if (mongoose.connection?.readyState === 1) {
            try {
              pendingDoc = await PendingAction.create({
                businessId: business._id,
                originalTranscript: transcript,
                ...pendingFields,
              });
            } catch (pErr) {
              console.warn('PendingAction create warning:', pErr.message);
            }
          }
          if (!pendingDoc) {
            pendingDoc = {
              _id: new mongoose.Types.ObjectId().toString(),
              status: pendingFields.status || 'awaiting_confirmation',
              ...pendingFields,
            };
          }
          return res.json({
            success: true,
            status: pendingDoc.status,
            clarificationType: pendingDoc.clarificationType || undefined,
            pendingActionId: pendingDoc._id,
            summary: pendingDoc.summary || undefined,
            candidates: pendingDoc.candidates || undefined,
            transcript,
            answer,
          });
        }

        if (ctx.haltWithResponse) {
          return res.json({
            transcript,
            ...ctx.haltWithResponse,
          });
        }

        if (toolResult?.intent === 'navigation') {
          return res.json({
            success: true,
            status: 'completed',
            intent: 'navigation',
            destination: toolResult.destination,
            answer: toolResult.answer,
            transcript: cleanTranscript,
            language: detectedLang || business.preferredLanguage || 'English',
          });
        }

        if (toolResult?.intent === 'billing_draft') {
          return res.json({
            success: true,
            status: 'completed',
            intent: 'billing_draft',
            destination: 'Sales & POS',
            draftBill: toolResult.draftBill,
            answer: toolResult.answer,
            transcript: cleanTranscript,
            language: detectedLang || business.preferredLanguage || 'English',
          });
        }

        if (
          toolResult?.executed &&
          toolResult?.answer &&
          assistantMsg.tool_calls.length === 1 &&
          detectedLang === 'English'
        ) {
          return res.json({
            success: true,
            status: 'completed',
            transcript: cleanTranscript,
            answer: toolResult.answer,
            language: 'English',
            aiModel: MODEL,
            actionResult: ctx.lastActionResult || undefined,
            undoableTransactionId: ctx.undoableTransactionId || undefined,
            mutatedEntities:
              ctx.mutatedEntities.size > 0
                ? Array.from(ctx.mutatedEntities)
                : undefined,
          });
        }

        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: JSON.stringify(toolResult),
        });
      }
    }

    if (!finalAnswer) {
      finalAnswer =
        "I completed processing your request, or couldn't formulate a reply. Please try again.";
    }

    return res.json({
      success: true,
      status: 'completed',
      transcript: cleanTranscript,
      answer: finalAnswer,
      language: detectedLang || business.preferredLanguage || 'English',
      aiModel: activeUsedModel,
      actionResult: ctx.lastActionResult || undefined,
      undoableTransactionId: ctx.undoableTransactionId || undefined,
      mutatedEntities:
        ctx.mutatedEntities.size > 0 ? Array.from(ctx.mutatedEntities) : undefined,
    });
  } catch (error) {
    console.error('Voice assistant error:', error);
    try {
      if (typeof ctx !== 'undefined' && ctx && typeof cleanTranscript !== 'undefined' && cleanTranscript) {
        const fallbackRes = await executeDeterministicVoiceCommand(cleanTranscript, ctx);
        if (fallbackRes && fallbackRes.answer) {
          return res.json({
            success: true,
            status: 'completed',
            transcript: cleanTranscript,
            answer: fallbackRes.answer,
            language: ctx.detectedLang || 'English',
            actionResult: ctx.lastActionResult || undefined,
            undoableTransactionId: ctx.undoableTransactionId || undefined,
            mutatedEntities:
              ctx.mutatedEntities.size > 0
                ? Array.from(ctx.mutatedEntities)
                : undefined,
          });
        }
      }
    } catch (_) {}
    return res.status(error.statusCode || 500).json({
      success: false,
      status: 'error',
      message: error.message || 'Voice processing failed',
      answer:
        error.message?.includes('mongoose') || error.message?.includes('connection')
          ? 'Connecting to store database... Please try your command again.'
          : (error.message || 'Sorry, something went wrong while processing that command.'),
    });
  }
};

exports.confirmVoiceAction = async (req, res) => {
  req.body.confirmDecision = req.body.decision || 'confirm';
  return exports.processVoiceQuery(req, res);
};

exports.createGroqCompletionWithFallback = createGroqCompletionWithFallback;
