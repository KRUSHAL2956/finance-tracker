import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';

const CURRENCY_NAMES = {
  USD: 'US Dollar',
  EUR: 'Euro',
  GBP: 'British Pound',
  INR: 'Indian Rupee',
  CAD: 'Canadian Dollar',
  AUD: 'Australian Dollar'
};

export default function PreferencesSettings() {
  const { user } = useAuth();
  const { preferences, updatePreferences, getCurrencySymbol } = useSettings();
  const toast = useToast();

  const handlePreferenceChange = async (key, value) => {
    try {
      const result = await updatePreferences({ [key]: value });
      if (result?.success) {
        toast.success('Settings saved successfully!');
      } else {
        toast.error(result?.error || 'Failed to save settings');
      }
    } catch (error) {
      console.error('Failed to update preference:', error);
      toast.error('Failed to save settings');
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '2rem', color: 'var(--gray-900)' }}>Preferences</h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: '500', marginBottom: '0.25rem' }}>Theme</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--gray-500)' }}>Choose your preferred theme</p>
          </div>
          <select
            value={preferences.theme}
            onChange={(e) => handlePreferenceChange('theme', e.target.value)}
            className="form-input"
            style={{ padding: '0.5rem', borderRadius: '6px', width: 'auto' }}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: '500', marginBottom: '0.25rem' }}>Date Format</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--gray-500)' }}>Choose date display format</p>
          </div>
          <select
            value={preferences.dateFormat}
            onChange={(e) => handlePreferenceChange('dateFormat', e.target.value)}
            className="form-input"
            style={{ padding: '0.5rem', borderRadius: '6px', width: 'auto' }}
          >
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
          </select>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: '500', marginBottom: '0.25rem' }}>Currency Display</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--gray-500)' }}>How to display currency amounts</p>
          </div>
          <select
            value={preferences.currencyDisplay}
            onChange={(e) => handlePreferenceChange('currencyDisplay', e.target.value)}
            className="form-input"
            style={{ padding: '0.5rem', borderRadius: '6px', width: 'auto' }}
          >
            <option value="symbol">{`${getCurrencySymbol()}1,234.56`}</option>
            <option value="code">{`${user?.currency || 'USD'} 1,234.56`}</option>
            <option value="name">{`1,234.56 ${CURRENCY_NAMES[user?.currency] || user?.currency || 'US Dollar'}`}</option>
          </select>
        </div>
      </div>
    </div>
  );
}

