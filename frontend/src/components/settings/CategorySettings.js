import React, { useState } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';

const PREDEFINED_INCOME = ['Salary', 'Business', 'Freelance', 'Investment', 'Rental Income', 'Bonus', 'Commission', 'Dividend', 'Interest', 'Gift', 'Other Income'];
const PREDEFINED_EXPENSE = ['Food & Dining', 'Transportation', 'Shopping', 'Entertainment', 'Bills & Utilities', 'Healthcare', 'Education', 'Travel', 'Insurance', 'Rent', 'Groceries', 'Gas', 'Other Expense'];

function CategoryColumn({ title, type, colorVar, activeBg, items, predefined, inputValue, setInputValue, onAdd, onRemove }) {
  return (
    <div>
      <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem', color: colorVar }}>{title}</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {items.map((category, index) => (
          <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', background: 'var(--gray-200)', borderRadius: '6px', border: '1px solid var(--gray-300)' }}>
            <span>{category}</span>
            <button onClick={() => onRemove(type, category)} style={{ background: 'none', border: 'none', color: 'var(--danger-red)', cursor: 'pointer', fontSize: '1rem' }}>
              Delete
            </button>
          </div>
        ))}

        <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <h4 style={{ fontSize: '0.875rem', fontWeight: '600', marginBottom: '0.75rem', color: colorVar }}>
            Add New {type === 'income' ? 'Income' : 'Expense'} Category
          </h4>
          <input
            type="text"
            placeholder="Enter custom category name"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && onAdd(inputValue)}
            className="form-input"
            style={{ width: '100%', fontSize: '0.875rem', marginBottom: '0.75rem' }}
          />
          <div style={{ marginBottom: '0.75rem' }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginBottom: '0.5rem' }}>Or select from predefined:</p>
            <div className="grid-two-tight">
              {predefined.filter((cat) => !items.includes(cat)).map((category) => (
                <button
                  key={category}
                  onClick={() => onAdd(category)}
                  style={{ padding: '0.5rem', border: `1px solid ${colorVar}`, background: 'var(--bg-primary)', borderRadius: '4px', fontSize: '0.75rem', cursor: 'pointer', color: colorVar, transition: 'all 0.2s' }}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={() => onAdd(inputValue)}
            disabled={!inputValue}
            style={{ padding: '0.5rem 1rem', background: inputValue ? activeBg : '#d4d4d4', color: inputValue ? '#ffffff' : '#333333', border: 'none', borderRadius: '4px', cursor: inputValue ? 'pointer' : 'not-allowed', fontSize: '0.75rem', fontWeight: '500' }}
          >
            Add Custom Category
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CategorySettings() {
  const { categories, updateCategories } = useSettings();
  const toast = useToast();
  const [newIncomeCategory, setNewIncomeCategory] = useState('');
  const [newExpenseCategory, setNewExpenseCategory] = useState('');

  const addCategory = async (type, category) => {
    const trimmed = category?.trim();
    if (!trimmed || categories[type].includes(trimmed)) return;
    const updated = { ...categories, [type]: [...categories[type], trimmed] };
    try {
      const result = await updateCategories(updated);
      if (result?.success) {
        if (type === 'income') setNewIncomeCategory('');
        else setNewExpenseCategory('');
      } else {
        toast.error(result?.error || 'Failed to add category');
      }
    } catch {
      toast.error('Failed to add category');
    }
  };

  const removeCategory = async (type, categoryToRemove) => {
    const updated = { ...categories, [type]: categories[type].filter((cat) => cat !== categoryToRemove) };
    try {
      const result = await updateCategories(updated);
      if (!result?.success) {
        toast.error(result?.error || 'Failed to remove category');
      }
    } catch {
      toast.error('Failed to remove category');
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '2rem', color: 'var(--gray-900)' }}>Categories Management</h2>
      <div className="categories-grid">
        <CategoryColumn
          title="Income Categories"
          type="income"
          colorVar="var(--success-green)"
          activeBg="#22c55e"
          items={categories.income}
          predefined={PREDEFINED_INCOME}
          inputValue={newIncomeCategory}
          setInputValue={setNewIncomeCategory}
          onAdd={(cat) => addCategory('income', cat)}
          onRemove={removeCategory}
        />
        <CategoryColumn
          title="Expense Categories"
          type="expense"
          colorVar="var(--danger-red)"
          activeBg="#ef4444"
          items={categories.expense}
          predefined={PREDEFINED_EXPENSE}
          inputValue={newExpenseCategory}
          setInputValue={setNewExpenseCategory}
          onAdd={(cat) => addCategory('expense', cat)}
          onRemove={removeCategory}
        />
      </div>
    </div>
  );
}

