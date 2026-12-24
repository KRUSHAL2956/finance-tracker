import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const GoalsContext = createContext();

export const useGoals = () => {
	const ctx = useContext(GoalsContext);
	if (!ctx) throw new Error('useGoals must be used within GoalsProvider');
	return ctx;
};

export const GoalsProvider = ({ children }) => {
	const { isAuthenticated } = useAuth();
	const [goals, setGoals] = useState([]);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		const fetchGoals = async () => {
			if (!isAuthenticated) {
				setGoals([]);
				return;
			}
			setLoading(true);
			try {
				const data = await api.getGoals();
				setGoals(data || []);
			} catch (e) {
				console.warn('Failed to fetch goals', e);
			} finally {
				setLoading(false);
			}
		};
		fetchGoals();
	}, [isAuthenticated]);

	const addGoal = async (goal) => {
		try {
			const newGoal = await api.createGoal(goal);
			setGoals(g => [...g, newGoal]);
			return newGoal;
		} catch (e) {
			console.error('Failed to add goal:', e);
			throw e;
		}
	};

	const updateGoal = async (id, patch) => {
		try {
			const updated = await api.updateGoal(id, patch);
			setGoals(g => g.map(goal => goal.id === id ? updated : goal));
			return updated;
		} catch (e) {
			console.error('Failed to update goal:', e);
			throw e;
		}
	};

	const deleteGoal = async (id) => {
		try {
			await api.deleteGoal(id);
			setGoals(g => g.filter(goal => goal.id !== id));
		} catch (e) {
			console.error('Failed to delete goal:', e);
			throw e;
		}
	};

	const incrementProgress = async (id, amount) => {
		const goal = goals.find(g => g.id === id);
		if (!goal) {
			throw new Error('Goal not found');
		}
		const target = Number(goal.target);
		const delta = Number(amount);
		if (!Number.isFinite(target) || target <= 0) {
			throw new Error('Goal target must be greater than 0');
		}
		if (!Number.isFinite(delta) || delta === 0) {
			throw new Error('Progress amount must be a valid non-zero number');
		}
		const currentMinor = Math.round((Number(goal.currentAmount) || 0) * 100);
		const deltaMinor = Math.round(delta * 100);
		const targetMinor = Math.round(target * 100);
		const newMinor = Math.min(targetMinor, Math.max(0, currentMinor + deltaMinor));
		const newAmount = newMinor / 100;
		const progress = Math.round((newMinor / targetMinor) * 100);
		return await updateGoal(id, { currentAmount: newAmount, progress });
	};

	const activeGoals = goals.filter(g => (g.progress || 0) < 100);
	const completedGoals = goals.filter(g => (g.progress || 0) >= 100);

	return (
		<GoalsContext.Provider value={{ goals, activeGoals, completedGoals, loading, addGoal, updateGoal, deleteGoal, incrementProgress }}>
			{children}
		</GoalsContext.Provider>
	);
};

export default GoalsContext;
