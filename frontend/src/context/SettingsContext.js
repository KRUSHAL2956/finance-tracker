import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../services/api';

const SettingsContext = createContext();

export const useSettings = () => {
	const ctx = useContext(SettingsContext);
	if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
	return ctx;
};

export const SettingsProvider = ({ children }) => {
	const { user, token, isAuthenticated } = useAuth();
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
				setPreferences({
					theme: user.preferences.theme || 'light',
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

	const formatCurrency = useCallback((amount) => {
		const currency = preferences.currency || user?.currency || 'USD';
		const display = preferences.currencyDisplay || 'symbol';
		
		// Debug log for currency formatting
		if (process.env.NODE_ENV === 'development') {
			console.log('formatCurrency:', { amount, currency, display, preferences: preferences.currencyDisplay, userCurrency: user?.currency });
		}
		
		// Use appropriate locale for the currency
		const locale = currency === 'INR' ? 'en-IN' : 
		              currency === 'EUR' ? 'de-DE' : 
		              currency === 'GBP' ? 'en-GB' : 
		              currency === 'CAD' ? 'en-CA' : 
		              currency === 'AUD' ? 'en-AU' : 'en-US';
		
		if (display === 'symbol') {
			return new Intl.NumberFormat(locale, { 
				style: 'currency', 
				currency,
				currencyDisplay: 'symbol'
			}).format(amount);
		} else if (display === 'code') {
			return `${currency} ${new Intl.NumberFormat(locale, { 
				minimumFractionDigits: 2,
				maximumFractionDigits: 2
			}).format(amount)}`;
		} else if (display === 'name') {
			const currencyNames = {
				USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound', 
				INR: 'Indian Rupee', CAD: 'Canadian Dollar', AUD: 'Australian Dollar'
			};
			return `${new Intl.NumberFormat(locale, { 
				minimumFractionDigits: 2,
				maximumFractionDigits: 2
			}).format(amount)} ${currencyNames[currency] || currency}`;
		}
		
		// Fallback to symbol display
		return new Intl.NumberFormat(locale, { 
			style: 'currency', 
			currency,
			currencyDisplay: 'symbol'
		}).format(amount);
	}, [preferences.currency, preferences.currencyDisplay, user?.currency]);
	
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
		setPreferences(p => ({ ...p, ...patch }));
		if (isAuthenticated && token) {
			try {
				await api.updatePreferences(patch, token);
			} catch (err) {
				console.error('Failed to update preferences:', err);
			}
		}
	};

	const updateCategories = async (newCategories) => {
		setCategories(newCategories);
		if (isAuthenticated && token) {
			try {
				await api.updateCategories(newCategories, token);
			} catch (err) {
				console.error('Failed to update categories:', err);
			}
		}
	};

	return (
		<SettingsContext.Provider value={{ preferences, updatePreferences, categories, updateCategories, formatCurrency, formatDate }}>
			{children}
		</SettingsContext.Provider>
	);
};

export default SettingsContext;
