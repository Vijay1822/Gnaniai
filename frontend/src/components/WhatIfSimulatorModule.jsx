import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  GitCompare,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Package,
  Sparkles,
  AlertCircle,
  HelpCircle,
  Percent,
  CheckCircle2,
  Sliders,
  RotateCcw,
} from 'lucide-react';
import MetricCard from './ui/MetricCard';
import { getProducts, getCachedProducts } from '../services/api';

export default function WhatIfSimulatorModule() {
  const initialProducts = getCachedProducts() || [];
  const [products, setProducts] = useState(() => initialProducts);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(() => initialProducts[0]?._id || '');
  
  // Interactive Simulation Parameters
  const [simPrice, setSimPrice] = useState(() => Number(initialProducts[0]?.sellingPrice || 100));
  const [volume, setVolume] = useState(100);
  const [costShiftPct, setCostShiftPct] = useState(0); // -20% to +20%

  useEffect(() => {
    getProducts()
      .then((prods) => {
        if (Array.isArray(prods) && prods.length > 0) {
          setProducts(prods);
          setSelectedId(prods[0]._id);
          setSimPrice(prods[0].sellingPrice || 100);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const product = useMemo(() => {
    return products.find((p) => p._id === selectedId);
  }, [products, selectedId]);

  // Handle product change
  const handleProductSelect = (id) => {
    setSelectedId(id);
    const p = products.find((x) => x._id === id);
    if (p) {
      setSimPrice(p.sellingPrice);
      setCostShiftPct(0);
    }
  };

  // Calculations
  const currentCost = product ? Number(product.costPrice || 0) : 0;
  const currentSell = product ? Number(product.sellingPrice || 0) : 0;
  const currentMarginPerUnit = currentSell - currentCost;
  const currentMarginPct = currentSell > 0 ? (currentMarginPerUnit / currentSell) * 100 : 0;
  const currentMonthlyProfit = currentMarginPerUnit * volume;

  // Simulated metrics
  const effectiveCost = currentCost * (1 + costShiftPct / 100);
  const simMarginPerUnit = simPrice - effectiveCost;
  const simMarginPct = simPrice > 0 ? (simMarginPerUnit / simPrice) * 100 : 0;
  const simMonthlyProfit = simMarginPerUnit * volume;
  const monthlyProfitDiff = simMonthlyProfit - currentMonthlyProfit;

  // Breakeven units required to match current monthly profit
  const breakevenUnits = simMarginPerUnit > 0 ? Math.ceil(currentMonthlyProfit / simMarginPerUnit) : 'N/A';

  // Strategic insight determination
  let recommendation = {
    type: 'neutral',
    text: 'Margins are balanced.',
    badgeClass: 'ss-badge-neutral',
  };

  if (simMarginPerUnit <= 0) {
    recommendation = {
      type: 'danger',
      text: 'CRITICAL: Selling price is below wholesale cost! Store will incur a loss on every unit sold.',
      badgeClass: 'ss-badge-danger',
    };
  } else if (monthlyProfitDiff > 0 && simMarginPct >= 20) {
    recommendation = {
      type: 'success',
      text: `Excellent: Scenario projects +₹${Math.round(monthlyProfitDiff).toLocaleString('en-IN')} additional monthly profit with a healthy ${simMarginPct.toFixed(1)}% margin.`,
      badgeClass: 'ss-badge-success',
    };
  } else if (simPrice < currentSell) {
    recommendation = {
      type: 'warning',
      text: `Discount Strategy: To break even with current profit, monthly volume must increase from ${volume} to ${breakevenUnits} ${product?.unit || 'units'}.`,
      badgeClass: 'ss-badge-warning',
    };
  } else {
    recommendation = {
      type: 'success',
      text: `Margin Expansion: Projected monthly gain of +₹${Math.round(monthlyProfitDiff).toLocaleString('en-IN')} if volume holds steady at ${volume} units.`,
      badgeClass: 'ss-badge-success',
    };
  }

  // Preset Scenario Buttons
  const applyPreset = (pctPrice, pctCost = 0) => {
    if (!product) return;
    setSimPrice(Math.round(currentSell * (1 + pctPrice / 100) * 10) / 10);
    setCostShiftPct(pctCost);
  };

  if (loading) {
    return (
      <div className="ss-page-layout">
        <div className="catalog-empty" style={{ padding: '60px 20px', textAlign: 'center' }}>
          <p>Loading catalog pricing models…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ss-page-layout">
      {/* HEADER */}
      <div className="ss-page-header">
        <div className="ss-page-title-wrap">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ss-gold-600)', letterSpacing: '0.5px' }}>
              PROFIT SIMULATION & WHAT-IF MODELING
            </span>
          </div>
          <h1>Business Planner & Margin Simulator</h1>
          <p>
            Simulate price elasticity, wholesale vendor cost shifts, and target margins before changing retail prices in your shop.
          </p>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="ss-card" style={{ padding: '40px', textAlign: 'center' }}>
          <Package size={40} color="var(--ss-cream-600)" style={{ margin: '0 auto 12px' }} />
          <p>No products found in catalog. Add products in Inventory first to model pricing scenarios.</p>
        </div>
      ) : (
        <>
          {/* PRODUCT SELECTOR & QUICK SCENARIO PRESETS */}
          <div className="ss-card" style={{ marginBottom: '24px' }}>
            <div className="ss-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ flex: 1, minWidth: '280px' }}>
                <label className="ss-form-label">Select Product to Model</label>
                <select
                  className="ss-input"
                  value={selectedId}
                  onChange={(e) => handleProductSelect(e.target.value)}
                >
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} (Wholesale Cost: ₹{p.costPrice} · Retail MRP: ₹{p.sellingPrice})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="ss-form-label">Quick Scenario Presets</label>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ss-btn ss-btn-secondary ss-btn-sm"
                    onClick={() => applyPreset(5, 0)}
                  >
                    +5% Price Hike
                  </button>
                  <button
                    type="button"
                    className="ss-btn ss-btn-secondary ss-btn-sm"
                    onClick={() => applyPreset(-10, 0)}
                  >
                    10% Festive Discount
                  </button>
                  <button
                    type="button"
                    className="ss-btn ss-btn-secondary ss-btn-sm"
                    onClick={() => applyPreset(0, 10)}
                  >
                    Wholesale Cost +10%
                  </button>
                  <button
                    type="button"
                    className="ss-btn ss-btn-secondary ss-btn-sm"
                    onClick={() => {
                      if (product) {
                        setSimPrice(product.sellingPrice);
                        setCostShiftPct(0);
                        setVolume(100);
                      }
                    }}
                    title="Reset to current actual prices"
                  >
                    <RotateCcw size={13} /> Reset
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SIMULATION GRID */}
          <div className="ss-grid-2" style={{ marginBottom: '24px' }}>
            {/* LEFT: SLIDERS & CONTROLS */}
            <div className="ss-card">
              <div className="ss-card-header">
                <div className="ss-card-title-group">
                  <h3 className="ss-card-title">Scenario Parameters</h3>
                  <p className="ss-card-subtitle">Adjust retail price, volume, and supplier cost shift.</p>
                </div>
              </div>

              <div className="ss-card-body">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                  {/* Slider 1: Simulated Selling Price */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <label className="ss-form-label" style={{ margin: 0 }}>
                        Simulated Selling Price (₹ / {product?.unit || 'unit'})
                      </label>
                      <strong style={{ fontSize: '16px', color: 'var(--ss-forest-800)' }}>
                        ₹{simPrice}
                      </strong>
                    </div>
                    <input
                      type="range"
                      min={Math.max(1, Math.round(currentCost * 0.5))}
                      max={Math.round(currentSell * 2.5) || 500}
                      step="0.5"
                      value={simPrice}
                      onChange={(e) => setSimPrice(Number(e.target.value))}
                      style={{ width: '100%', accentColor: 'var(--ss-forest-600)', cursor: 'pointer' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--ss-cream-600)', marginTop: '4px' }}>
                      <span>Wholesale Cost: ₹{currentCost}</span>
                      <span>Current Sell: ₹{currentSell}</span>
                    </div>
                  </div>

                  {/* Slider 2: Monthly Volume */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <label className="ss-form-label" style={{ margin: 0 }}>
                        Assumed Monthly Volume ({product?.unit || 'units'})
                      </label>
                      <strong style={{ fontSize: '16px', color: 'var(--ss-forest-800)' }}>
                        {volume} {product?.unit || 'units'}
                      </strong>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="1000"
                      step="10"
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      style={{ width: '100%', accentColor: 'var(--ss-gold-600)', cursor: 'pointer' }}
                    />
                  </div>

                  {/* Slider 3: Wholesale Cost Shift */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <label className="ss-form-label" style={{ margin: 0 }}>
                        Supplier Wholesale Cost Shift (%)
                      </label>
                      <strong style={{ fontSize: '15px', color: costShiftPct > 0 ? '#B91C1C' : costShiftPct < 0 ? '#059669' : 'var(--ss-forest-800)' }}>
                        {costShiftPct > 0 ? `+${costShiftPct}%` : `${costShiftPct}%`} (Effective ₹{effectiveCost.toFixed(1)})
                      </strong>
                    </div>
                    <input
                      type="range"
                      min="-25"
                      max="25"
                      step="5"
                      value={costShiftPct}
                      onChange={(e) => setCostShiftPct(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#D97706', cursor: 'pointer' }}
                    />
                    <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', display: 'block', marginTop: '4px' }}>
                      Simulate distributor price increases or bulk supplier discounts.
                    </span>
                  </div>

                  {/* RECOMMENDATION BANNER */}
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '8px',
                      background: recommendation.type === 'danger' ? '#FEF2F2' : recommendation.type === 'warning' ? '#FFFBEB' : '#ECFDF5',
                      border: `1px solid ${recommendation.type === 'danger' ? '#FECACA' : recommendation.type === 'warning' ? '#FED7AA' : '#A7F3D0'}`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <Sparkles size={16} color={recommendation.type === 'danger' ? '#B91C1C' : '#059669'} />
                      <strong style={{ fontSize: '13px', color: recommendation.type === 'danger' ? '#991B1B' : '#065F46' }}>
                        AI Recommendation
                      </strong>
                    </div>
                    <p style={{ margin: 0, fontSize: '12.5px', lineHeight: 1.5, color: recommendation.type === 'danger' ? '#7F1D1D' : '#047857' }}>
                      {recommendation.text}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: LIVE COMPARISON MATRIX */}
            <div className="ss-card">
              <div className="ss-card-header">
                <div className="ss-card-title-group">
                  <h3 className="ss-card-title">Financial Impact Matrix</h3>
                  <p className="ss-card-subtitle">Real-time delta vs current catalogue pricing.</p>
                </div>
              </div>

              <div className="ss-card-body">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* Current vs Simulated Comparison Table */}
                  <table className="ss-table" style={{ border: '1px solid var(--ss-cream-300)' }}>
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th>Current Actual</th>
                        <th>Simulated</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Retail Price</td>
                        <td>₹{currentSell.toFixed(2)}</td>
                        <td><strong style={{ color: 'var(--ss-forest-800)' }}>₹{simPrice.toFixed(2)}</strong></td>
                      </tr>
                      <tr>
                        <td>Wholesale Cost</td>
                        <td>₹{currentCost.toFixed(2)}</td>
                        <td>₹{effectiveCost.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td>Unit Margin (₹)</td>
                        <td>₹{currentMarginPerUnit.toFixed(2)}</td>
                        <td>
                          <strong style={{ color: simMarginPerUnit >= 0 ? '#059669' : '#B91C1C' }}>
                            ₹{simMarginPerUnit.toFixed(2)}
                          </strong>
                        </td>
                      </tr>
                      <tr>
                        <td>Margin %</td>
                        <td>{currentMarginPct.toFixed(1)}%</td>
                        <td>
                          <span className={`ss-badge ${simMarginPct >= 20 ? 'ss-badge-success' : simMarginPct > 0 ? 'ss-badge-warning' : 'ss-badge-danger'}`}>
                            {simMarginPct.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td>Monthly Gross Profit</td>
                        <td>₹{Math.round(currentMonthlyProfit).toLocaleString('en-IN')}</td>
                        <td>
                          <strong style={{ fontSize: '15px', color: simMonthlyProfit >= currentMonthlyProfit ? '#059669' : '#B91C1C' }}>
                            ₹{Math.round(simMonthlyProfit).toLocaleString('en-IN')}
                          </strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Net Monthly Profit Difference Highlight */}
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '8px',
                      background: monthlyProfitDiff >= 0 ? 'var(--ss-cream-200)' : '#FEF2F2',
                      border: `1px solid ${monthlyProfitDiff >= 0 ? 'var(--ss-cream-400)' : '#FECACA'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '12px', color: 'var(--ss-cream-600)', textTransform: 'uppercase', fontWeight: 600 }}>
                        Projected Monthly Net Difference
                      </span>
                      <strong style={{ display: 'block', fontSize: '20px', color: monthlyProfitDiff >= 0 ? '#059669' : '#B91C1C' }}>
                        {monthlyProfitDiff >= 0 ? '+' : ''}₹{Math.round(monthlyProfitDiff).toLocaleString('en-IN')} / mo
                      </strong>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', display: 'block' }}>
                        Breakeven Volume Target
                      </span>
                      <strong style={{ fontSize: '14px', color: 'var(--ss-forest-800)' }}>
                        {breakevenUnits} {product?.unit || 'units'}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
