import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Settings,
  Store,
  User,
  ShieldCheck,
  Languages,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Save,
  Phone,
  MapPin,
  FileText,
  Clock,
  Sparkles,
  Download,
} from 'lucide-react';
import {
  updateBusinessSettings,
  resetDemoData,
  getProducts,
  getSales,
  getSuppliers,
} from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import Modal from './ui/Modal';

export default function StoreSettingsModule({ business, onBusinessUpdated }) {
  const { lang, setLang, supportedLanguages } = useLanguage();
  const [activeSection, setActiveSection] = useState('profile'); // 'profile' | 'preferences' | 'security' | 'data'

  const [form, setForm] = useState({
    businessName: business?.businessName || '',
    ownerName: business?.ownerName || '',
    businessType: business?.businessType || 'Kirana Store',
    phone: business?.phone || '',
    address: business?.address || '',
    gstNumber: business?.gstNumber || '',
    preferredLanguage: business?.preferredLanguage || 'English',
    confirmationMode: business?.confirmationMode || 'risky_only',
    allowNegativeStock: Boolean(business?.allowNegativeStock),
    expiryAlertDays: business?.expiryAlertDays || 30,
  });

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (business) {
      setForm({
        businessName: business.businessName || '',
        ownerName: business.ownerName || '',
        businessType: business.businessType || 'Kirana Store',
        phone: business.phone || '',
        address: business.address || '',
        gstNumber: business.gstNumber || '',
        preferredLanguage: business.preferredLanguage || 'English',
        confirmationMode: business.confirmationMode || 'risky_only',
        allowNegativeStock: Boolean(business.allowNegativeStock),
        expiryAlertDays: business.expiryAlertDays || 30,
      });
    }
  }, [business]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await updateBusinessSettings({
        ...form,
        expiryAlertDays: Number(form.expiryAlertDays) || 30,
      });
      if (onBusinessUpdated) onBusinessUpdated(updated);
      setNotice('Store settings saved successfully.');
      setTimeout(() => setNotice(''), 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmResetDemo = async () => {
    try {
      setResetting(true);
      setError('');
      await resetDemoData();
      setShowResetModal(false);
      setNotice('Demo dataset (products, suppliers, sales, and purchase orders) restored to default starter inventory.');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err) {
      setError(err.message);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="ss-page-layout">
      {/* HEADER */}
      <div className="ss-page-header">
        <div className="ss-page-title-wrap">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ss-gold-600)', letterSpacing: '0.5px' }}>
              CONFIGURATION & POLICIES
            </span>
            <span style={{ color: 'var(--ss-cream-400)' }}>•</span>
            <span className="ss-badge ss-badge-neutral" style={{ fontSize: '11px' }}>
              ID: {business?._id ? business._id.slice(-8) : 'Active'}
            </span>
          </div>
          <h1>Store Settings & AI Safety</h1>
          <p>
            Manage Kirana identity, AI voice confirmation policies, inventory guards, and dataset management.
          </p>
        </div>

        <div className="ss-page-actions">
          <button
            type="button"
            className="ss-btn ss-btn-secondary"
            onClick={() => setShowResetModal(true)}
            style={{ color: '#B91C1C', borderColor: '#FECACA', background: '#FEF2F2' }}
          >
            <RotateCcw size={15} />
            <span>Reset Store Data</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="ss-badge ss-badge-success" style={{ marginBottom: '16px', padding: '10px 16px', fontSize: '13px' }}>
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="ss-badge ss-badge-danger" style={{ marginBottom: '16px', padding: '10px 16px', fontSize: '13px' }}>
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* SETTINGS LAYOUT: SIDEBAR TABS + CONTENT FORM */}
      <div className="ss-grid-2" style={{ gridTemplateColumns: '240px 1fr', alignItems: 'start' }}>
        {/* TABS SIDEBAR */}
        <div className="ss-card" style={{ padding: '8px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <button
              type="button"
              className={`ss-tab-btn ${activeSection === 'profile' ? 'active' : ''}`}
              style={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
              onClick={() => setActiveSection('profile')}
            >
              <Store size={15} style={{ marginRight: '8px' }} />
              <span>Business Profile</span>
            </button>

            <button
              type="button"
              className={`ss-tab-btn ${activeSection === 'preferences' ? 'active' : ''}`}
              style={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
              onClick={() => setActiveSection('preferences')}
            >
              <Sparkles size={15} style={{ marginRight: '8px' }} />
              <span>AI Safety & Policies</span>
            </button>

            <button
              type="button"
              className={`ss-tab-btn ${activeSection === 'language' ? 'active' : ''}`}
              style={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
              onClick={() => setActiveSection('language')}
            >
              <Languages size={15} style={{ marginRight: '8px' }} />
              <span>Language & Region</span>
            </button>

            <button
              type="button"
              className={`ss-tab-btn ${activeSection === 'notifications' ? 'active' : ''}`}
              style={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
              onClick={() => setActiveSection('notifications')}
            >
              <Clock size={15} style={{ marginRight: '8px' }} />
              <span>Notifications & Alerts</span>
            </button>

            <button
              type="button"
              className={`ss-tab-btn ${activeSection === 'integrations' ? 'active' : ''}`}
              style={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
              onClick={() => setActiveSection('integrations')}
            >
              <Store size={15} style={{ marginRight: '8px' }} />
              <span>UPI & Integrations</span>
            </button>

            <button
              type="button"
              className={`ss-tab-btn ${activeSection === 'data' ? 'active' : ''}`}
              style={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
              onClick={() => setActiveSection('data')}
            >
              <RotateCcw size={15} style={{ marginRight: '8px' }} />
              <span>Data & Backup</span>
            </button>
          </div>
        </div>

        {/* SETTINGS CONTENT FORM */}
        <div className="ss-card">
          <form onSubmit={handleSave}>
            {activeSection === 'profile' && (
              <>
                <div className="ss-card-header">
                  <div className="ss-card-title-group">
                    <h3 className="ss-card-title">Kirana Business Profile</h3>
                    <p className="ss-card-subtitle">General store identity appearing on printed POS receipts and invoices.</p>
                  </div>
                </div>

                <div className="ss-card-body">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="ss-grid-2">
                      <div>
                        <label className="ss-form-label">Store / Business Name *</label>
                        <input
                          type="text"
                          required
                          className="ss-input"
                          value={form.businessName}
                          onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                          placeholder="e.g. Krishna Kirana General Store"
                        />
                      </div>

                      <div>
                        <label className="ss-form-label">Proprietor / Owner Name *</label>
                        <input
                          type="text"
                          required
                          className="ss-input"
                          value={form.ownerName}
                          onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                          placeholder="e.g. Ramesh Kumar"
                        />
                      </div>
                    </div>

                    <div className="ss-grid-2">
                      <div>
                        <label className="ss-form-label">Business Type</label>
                        <select
                          className="ss-input"
                          value={form.businessType}
                          onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                        >
                          {['Kirana Store', 'Supermarket', 'Wholesale', 'Warehouse', 'Retail', 'Other'].map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="ss-form-label">Contact Phone / WhatsApp</label>
                        <input
                          type="text"
                          className="ss-input"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          placeholder="e.g. 9876543210"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="ss-form-label">Store Address</label>
                      <input
                        type="text"
                        className="ss-input"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        placeholder="e.g. Shop #4, Market Road, Hyderabad"
                      />
                    </div>

                    <div>
                      <label className="ss-form-label">GSTIN / Tax ID (Optional)</label>
                      <input
                        type="text"
                        className="ss-input"
                        value={form.gstNumber}
                        onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                        placeholder="e.g. 36AABCU9603R1ZM"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeSection === 'preferences' && (
              <>
                <div className="ss-card-header">
                  <div className="ss-card-title-group">
                    <h3 className="ss-card-title">AI Confirmation & Safety Rules</h3>
                    <p className="ss-card-subtitle">Define safety guardrails for voice updates and inventory accuracy.</p>
                  </div>
                </div>

                <div className="ss-card-body">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div>
                      <label className="ss-form-label">AI Voice Action Confirmation Mode</label>
                      <select
                        className="ss-input"
                        value={form.confirmationMode}
                        onChange={(e) => setForm({ ...form, confirmationMode: e.target.value })}
                      >
                        <option value="risky_only">
                          Balanced (Auto-execute additions, prompt confirmation on large bulk deletions or stock reductions)
                        </option>
                        <option value="always">
                          Strict Safety (Always ask explicit confirmation before applying any transaction to database)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="ss-form-label">Perishable Expiry Alert Window (Days)</label>
                      <input
                        type="number"
                        min="1"
                        max="365"
                        className="ss-input"
                        value={form.expiryAlertDays}
                        onChange={(e) => setForm({ ...form, expiryAlertDays: e.target.value })}
                      />
                      <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', marginTop: '4px', display: 'block' }}>
                        Products expiring within this number of days will appear on your Demand Radar.
                      </span>
                    </div>

                    <div
                      style={{
                        padding: '14px',
                        borderRadius: '8px',
                        background: 'var(--ss-cream-100)',
                        border: '1px solid var(--ss-cream-300)',
                      }}
                    >
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={form.allowNegativeStock}
                          onChange={(e) => setForm({ ...form, allowNegativeStock: e.target.checked })}
                          style={{ accentColor: 'var(--ss-forest-600)', width: '16px', height: '16px' }}
                        />
                        <div>
                          <strong style={{ fontSize: '13.5px', color: 'var(--ss-forest-800)' }}>
                            Allow Negative Inventory / Backorders
                          </strong>
                          <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', display: 'block' }}>
                            Disabled by default. When disabled, sales transactions cannot deplete stock below zero.
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeSection === 'language' && (
              <>
                <div className="ss-card-header">
                  <div className="ss-card-title-group">
                    <h3 className="ss-card-title">Language & Regional Preferences</h3>
                    <p className="ss-card-subtitle">Set UI and voice assistant primary language.</p>
                  </div>
                </div>

                <div className="ss-card-body">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                      <label className="ss-form-label">Preferred Voice Assistant Language</label>
                      <select
                        className="ss-input"
                        value={form.preferredLanguage}
                        onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
                      >
                        <option value="English">English</option>
                        <option value="Hindi">हिंदी (Hindi)</option>
                        <option value="Telugu">తెలుగు (Telugu)</option>
                      </select>
                    </div>

                    <div>
                      <label className="ss-form-label">Active UI Language</label>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        {supportedLanguages.map((l) => (
                          <button
                            key={l.code}
                            type="button"
                            className={`ss-btn ${lang === l.code ? 'ss-btn-primary' : 'ss-btn-secondary'}`}
                            onClick={() => setLang(l.code)}
                          >
                            <span>{l.native}</span>
                            <span style={{ fontSize: '11px', opacity: 0.7 }}>({l.label})</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="ss-grid-2">
                      <div>
                        <label className="ss-form-label">Currency Symbol</label>
                        <input type="text" disabled className="ss-input" value="₹ (INR - Indian Rupee)" style={{ background: 'var(--ss-cream-200)' }} />
                      </div>
                      <div>
                        <label className="ss-form-label">Standard Timezone</label>
                        <input type="text" disabled className="ss-input" value="Asia/Kolkata (IST +5:30)" style={{ background: 'var(--ss-cream-200)' }} />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeSection === 'notifications' && (
              <>
                <div className="ss-card-header">
                  <div className="ss-card-title-group">
                    <h3 className="ss-card-title">Notifications & Daily Alerts</h3>
                    <p className="ss-card-subtitle">Configure alerts for inventory thresholds and day-end registers.</p>
                  </div>
                </div>

                <div className="ss-card-body">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ padding: '14px', borderRadius: '8px', background: 'var(--ss-cream-100)', border: '1px solid var(--ss-cream-300)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                        <input type="checkbox" defaultChecked style={{ accentColor: 'var(--ss-forest-600)', width: '16px', height: '16px' }} />
                        <div>
                          <strong style={{ fontSize: '13.5px', color: 'var(--ss-forest-800)' }}>Low Stock & Expiry Critical Alerts</strong>
                          <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', display: 'block' }}>
                            Display notifications in the top bar whenever products drop below minimum safety threshold.
                          </span>
                        </div>
                      </label>
                    </div>

                    <div style={{ padding: '14px', borderRadius: '8px', background: 'var(--ss-cream-100)', border: '1px solid var(--ss-cream-300)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                        <input type="checkbox" defaultChecked style={{ accentColor: 'var(--ss-forest-600)', width: '16px', height: '16px' }} />
                        <div>
                          <strong style={{ fontSize: '13.5px', color: 'var(--ss-forest-800)' }}>End-of-Day Register Tally Reminder</strong>
                          <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', display: 'block' }}>
                            Remind cashier to close and verify daily physical cash vs recorded sales at 9:30 PM.
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeSection === 'integrations' && (
              <>
                <div className="ss-card-header">
                  <div className="ss-card-title-group">
                    <h3 className="ss-card-title">UPI & Hardware Integrations</h3>
                    <p className="ss-card-subtitle">Connect UPI payments, WhatsApp API, and thermal POS receipt printer.</p>
                  </div>
                </div>

                <div className="ss-card-body">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                      <label className="ss-form-label">Store UPI Virtual Payment Address (VPA)</label>
                      <input
                        type="text"
                        className="ss-input"
                        defaultValue={form.phone ? `${form.phone}@upi` : 'kirana@upi'}
                        placeholder="e.g. 9876543210@upi or store@okhdfcbank"
                      />
                      <span style={{ fontSize: '11.5px', color: 'var(--ss-cream-600)', marginTop: '4px', display: 'block' }}>
                        Used for generating dynamic instant payment QR codes on POS billing and customer receipts.
                      </span>
                    </div>

                    <div>
                      <label className="ss-form-label">Thermal POS Receipt Printer Width</label>
                      <select className="ss-input" defaultValue="58mm">
                        <option value="58mm">58mm (Standard Compact Kirana Roll)</option>
                        <option value="80mm">80mm (Supermarket Wide Roll)</option>
                        <option value="A4">A4 Full Page Invoice</option>
                      </select>
                    </div>

                    <div style={{ padding: '14px', borderRadius: '8px', background: 'var(--ss-cream-100)', border: '1px solid var(--ss-cream-300)' }}>
                      <strong style={{ fontSize: '13.5px', color: 'var(--ss-forest-800)', display: 'block', marginBottom: '4px' }}>
                        WhatsApp Business Khata Reminders
                      </strong>
                      <span style={{ fontSize: '12px', color: 'var(--ss-cream-600)', display: 'block' }}>
                        Enabled. Direct wa.me deep-links generate formatted Hindi/Telugu/English payment links to customers.
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeSection === 'data' && (
              <>
                <div className="ss-card-header">
                  <div className="ss-card-title-group">
                    <h3 className="ss-card-title">Data Backup & Reset</h3>
                    <p className="ss-card-subtitle">Safely export your store database or restore starter catalog.</p>
                  </div>
                </div>

                <div className="ss-card-body">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div
                      style={{
                        padding: '16px',
                        borderRadius: '8px',
                        border: '1px solid var(--ss-cream-400)',
                        background: 'var(--ss-cream-100)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                        <Download size={16} color="var(--ss-forest-700)" />
                        <strong style={{ color: 'var(--ss-forest-800)' }}>Export Full Store Backup (JSON)</strong>
                      </div>
                      <p style={{ fontSize: '12.5px', color: 'var(--ss-cream-600)', margin: '0 0 12px', lineHeight: 1.5 }}>
                        Download a complete snapshot of all products, live inventory levels, sales history, customer khata bills, and suppliers.
                      </p>
                      <button
                        type="button"
                        className="ss-btn ss-btn-secondary ss-btn-sm"
                        onClick={async () => {
                          try {
                            const [prods, sales, sups] = await Promise.all([
                              getProducts(),
                              getSales(),
                              getSuppliers(),
                            ]);
                            const backup = {
                              business,
                              exportTimestamp: new Date().toISOString(),
                              products,
                              sales,
                              suppliers: sups,
                            };
                            const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `StockSaathi_Backup_${new Date().toISOString().slice(0, 10)}.json`;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                            setNotice('Full store backup downloaded successfully.');
                          } catch (err) {
                            setError('Backup failed: ' + err.message);
                          }
                        }}
                      >
                        <Download size={14} /> Download Full JSON Backup
                      </button>
                    </div>

                    <div
                      style={{
                        padding: '16px',
                        borderRadius: '8px',
                        border: '1px solid #FED7AA',
                        background: '#FFFBEB',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                        <RotateCcw size={16} color="#D97706" />
                        <strong style={{ color: '#92400E' }}>Reset Store Starter Dataset</strong>
                      </div>
                      <p style={{ fontSize: '12.5px', color: '#B45309', margin: '0 0 12px', lineHeight: 1.5 }}>
                        Resetting restores the sample Kirana product catalog, suppliers, and transaction records to standard defaults.
                      </p>
                      <button
                        type="button"
                        className="ss-btn ss-btn-secondary ss-btn-sm"
                        onClick={() => setShowResetModal(true)}
                        style={{ color: '#B91C1C', borderColor: '#FECACA', background: '#FFFFFF' }}
                      >
                        Reset Store Data to Factory Starter State
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeSection !== 'data' && (
              <div className="ss-card-footer" style={{ justifyContent: 'flex-end', display: 'flex' }}>
                <button
                  type="submit"
                  className="ss-btn ss-btn-primary"
                  disabled={saving}
                >
                  <Save size={15} />
                  <span>{saving ? 'Saving to Database…' : 'Save Changes'}</span>
                </button>
              </div>
            )}
          </form>
        </div>
      </div>

      {/* CONFIRM RESET MODAL */}
      <Modal
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        title="Reset Store Starter Dataset?"
        size="sm"
        footer={
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', width: '100%' }}>
            <button
              type="button"
              className="ss-btn ss-btn-secondary"
              onClick={() => setShowResetModal(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="ss-btn ss-btn-primary"
              style={{ background: '#B91C1C', borderColor: '#B91C1C', color: '#FFF' }}
              onClick={handleConfirmResetDemo}
              disabled={resetting}
            >
              <RotateCcw size={15} />
              <span>{resetting ? 'Resetting…' : 'Yes, Reset Dataset'}</span>
            </button>
          </div>
        }
      >
        <p style={{ fontSize: '13.5px', color: 'var(--ss-forest-800)', lineHeight: 1.5 }}>
          Are you sure you want to restore the starter dataset? All temporary bills, stock updates, and purchase orders will be re-initialized to standard Kirana starter products.
        </p>
      </Modal>
    </div>
  );
}
