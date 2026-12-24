import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';

const SettingsContext = createContext();

export const useSettings = () => {
	const ctx = useContext(SettingsContext);
	if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
	return ctx;
};

function applyThemeToDocument(rawTheme) {
	const validTheme = rawTheme === 'dark' ? 'dark' : 'light';
	if (typeof document !== 'undefined') {
		document.documentElement.setAttribute('data-theme', validTheme);
	}
	try {
		localStorage.setItem('theme', validTheme);
	} catch (_) {
		// ignore storage errors
	}
	if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
		window.dispatchEvent(new CustomEvent('themeChange', { detail: validTheme }));
	}
	return validTheme;
}

export const SettingsProvider = ({ children }) => {
	const { user, isAuthenticated } = useAuth();
	const [preferences, setPreferences] = useState({
		theme: 'light',
		currency: 'USD',
		dateFormat: 'YYYY-MM-DD'
	});
	const [categories, setCategories] = useState({
		income: ['Salary', 'Business', 'Freelance', 'Investment', 'Other Income'],
		expense: ['Food & Dining', 'Transportation', 'Shopping', 'Entertainment', 'Bills & Utilities', 'Healthcare', 'Education', 'Travel', 'Other Expense']
	});

	// Load user preferences and categories from backend
	useEffect(() => {
		if (isAuthenticated && user) {
			// Load preferences from user object
			if (user.preferences) {
				const syncedTheme = applyThemeToDocument(user.preferences.theme);
				setPreferences({
					theme: syncedTheme,
					currency: user.currency || 'USD',
					dateFormat: user.preferences.dateFormat || 'YYYY-MM-DD',
					language: user.preferences.language || 'English',
					currencyDisplay: user.preferences.currencyDisplay || 'symbol',
					defaultTransactionType: user.preferences.defaultTransactionType || 'expense'
				});
			}
			// Load categories from user object
			if (user.categories) {
				setCategories(user.categories);
			}
		}
	}, [user, isAuthenticated]);

	const getCurrencySymbol = useCallback(() => {
		const currency = preferences.currency || user?.currency || 'USD';
		const locale = currency === 'INR' ? 'en-IN' :
		              currency === 'EUR' ? 'de-DE' :
		              currency === 'GBP' ? 'en-GB' :
		              currency === 'CAD' ? 'en-CA' :
		              currency === 'AUD' ? 'en-AU' : 'en-US';
		try {
			return new Intl.NumberFormat(locale, {
				style: 'currency',
				currency,
				currencyDisplay: 'symbol'
			}).format(0).replace(/[\d\s.,-]/g, '') || '$';
		} catch {
			return currency === 'INR' ? '₹' : '$';
		}
	}, [preferences.currency, user?.currency]);

	const formatCurrency = useCallback((rawAmount, options = {}) => {
		const currency = preferences.currency || user?.currency || 'USD';
		const display = preferences.currencyDisplay || 'symbol';
		const { compact = false } = options;
		const numeric = Number(rawAmount);
		const amount = Number.isFinite(numeric) ? numeric : 0;

		const locale = currency === 'INR' ? 'en-IN' :
		              currency === 'EUR' ? 'de-DE' :
		              currency === 'GBP' ? 'en-GB' :
		              currency === 'CAD' ? 'en-CA' :
		              currency === 'AUD' ? 'en-AU' : 'en-US';

		const formatCompactNumber = (value) => {
			const sign = value < 0 ? '-' : '';
			const absValue = Math.abs(value);
			if (currency === 'INR') {
				if (absValue >= 10000000) return `${sign}${(absValue / 10000000).toFixed(1)}Cr`;
				if (absValue >= 100000) return `${sign}${(absValue / 100000).toFixed(1)}L`;
				if (absValue >= 1000) return `${sign}${(absValue / 1000).toFixed(1)}K`;
			} else {
				if (absValue >= 1000000000) return `${sign}${(absValue / 1000000000).toFixed(1)}B`;
				if (absValue >= 1000000) return `${sign}${(absValue / 1000000).toFixed(1)}M`;
				if (absValue >= 1000) return `${sign}${(absValue / 1000).toFixed(1)}K`;
			}
			return `${sign}${absValue.toFixed(2)}`;
		};

		if (compact && Math.abs(amount) >= 1000) {
			const sign = amount < 0 ? '-' : '';
			const compactNumber = formatCompactNumber(Math.abs(amount));
			const symbol = getCurrencySymbol();
			if (display === 'code') return `${sign}${currency} ${compactNumber}`;
			if (display === 'name') {
				const currencyNames = {
					USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound',
					INR: 'Indian Rupee', CAD: 'Canadian Dollar', AUD: 'Australian Dollar'
				};
				return `${sign}${compactNumber} ${currencyNames[currency] || currency}`;
			}
			return `${sign}${symbol}${compactNumber}`;
		}

		if (display === 'code') {
			return `${currency} ${new Intl.NumberFormat(locale, {
				minimumFractionDigits: 2,
				maximumFractionDigits: 2
			}).format(amount)}`;
		}
		if (display === 'name') {
			const currencyNames = {
				USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound',
				INR: 'Indian Rupee', CAD: 'Canadian Dollar', AUD: 'Australian Dollar'
			};
			return `${new Intl.NumberFormat(locale, {
				minimumFractionDigits: 2,
				maximumFractionDigits: 2
			}).format(amount)} ${currencyNames[currency] || currency}`;
		}

		return new Intl.NumberFormat(locale, {
			style: 'currency',
			currency,
			currencyDisplay: 'symbol'
		}).format(amount);
	}, [preferences.currency, preferences.currencyDisplay, user?.currency, getCurrencySymbol]);
	
	const formatDate = (dateString) => {
		if (!dateString || dateString === '' || dateString === 'Not specified') return 'Not specified';
		try {
			let date;
			
			// Handle DD/MM/YYYY format
			if (typeof dateString === 'string' && dateString.includes('/')) {
				const [day, month, year] = dateString.split('/');
				if (year && month && day && year.length === 4) {
					date = new Date(year, month - 1, day);
				}
			}
			// Handle YYYY-MM-DD format
			else if (typeof dateString === 'string' && dateString.includes('-') && dateString.length === 10) {
				date = new Date(dateString);
			}
			// Try to parse as regular date
			else {
				date = new Date(dateString);
			}
			
			if (!date || isNaN(date.getTime())) return 'Not specified';
			return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
		} catch (error) {
			console.warn('Date formatting error:', error);
			return 'Not specified';
		}
	};

	const updatePreferences = async (patch) => {
		const prev = preferences;
		const normalizedPatch = { ...patch };
		if (normalizedPatch.theme !== undefined) {
			normalizedPatch.theme = applyThemeToDocument(normalizedPatch.theme);
		}
		setPreferences(p => ({ ...p, ...normalizedPatch }));
		if (isAuthenticated) {
			try {
				const updated = await api.updatePreferences(normalizedPatch);
				if (updated && typeof updated === 'object') {
					setPreferences(p => ({ ...p, ...updated }));
				}
				return { success: true };
			} catch (err) {
				console.error('Failed to update preferences:', err);
				if (normalizedPatch.theme !== undefined) {
					applyThemeToDocument(prev.theme);
				}
				setPreferences(prev);
				return { success: false, error: err.message };
			}
		}
		return { success: true };
	};

	const updateCategories = async (newCategories) => {
		const prev = categories;
		setCategories(newCategories);
		if (isAuthenticated) {
			try {
				const updated = await api.updateCategories(newCategories);
				if (updated && typeof updated === 'object') {
					setCategories(updated);
				}
				return { success: true };
			} catch (err) {
				console.error('Failed to update categories:', err);
				setCategories(prev);
				return { success: false, error: err.message };
			}
		}
		return { success: true };
	};

	const changePassword = async (currentPassword, newPassword) => {
		if (isAuthenticated) {
			try {
				const response = await api.put('/auth/change-password', { 
					currentPassword, 
					newPassword 
				});
				return { success: true, message: response.message };
			} catch (err) {
				console.error('Failed to change password:', err);
				return { success: false, error: err.message };
			}
		}
		return { success: false, error: 'Not authenticated' };
	};

	const clearData = async (password) => {
		if (isAuthenticated) {
			try {
				const response = await api.del('/auth/clear-data', { 
					body: { password }
				});
				// Reset local state
				setCategories({
					income: ['Salary', 'Business', 'Freelance', 'Investment', 'Other Income'],
					expense: ['Food & Dining', 'Transportation', 'Shopping', 'Entertainment', 'Bills & Utilities', 'Healthcare', 'Education', 'Travel', 'Other Expense']
				});
				return { success: true, message: response.message };
			} catch (err) {
				console.error('Failed to clear data:', err);
				return { success: false, error: err.message };
			}
		}
		return { success: false, error: 'Not authenticated' };
	};

	const deleteAccount = async (password) => {
		if (isAuthenticated) {
			try {
				const response = await api.del('/auth/delete-account', { 
					body: { password }
				});
				// This will be handled by logout after successful deletion
				return { success: true, message: response.message };
			} catch (err) {
				console.error('Failed to delete account:', err);
				return { success: false, error: err.message };
			}
		}
		return { success: false, error: 'Not authenticated' };
	};

	return (
		<SettingsContext.Provider value={{ 
			preferences, 
			updatePreferences, 
			categories, 
			updateCategories, 
			formatCurrency, 
			getCurrencySymbol,
			formatDate,
			changePassword,
			clearData,
			deleteAccount,
			loading: false
		}}>
			{children}
		</SettingsContext.Provider>
	);
};

export default SettingsContext;
