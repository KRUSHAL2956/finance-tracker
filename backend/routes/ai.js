const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');

// Groq API configuration
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// AI Chat endpoint
router.post('/chat', auth, async (req, res) => {
  try {
    const { message, userStats, transactions } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Create financial context for the AI
    const financialContext = {
      totalTransactions: transactions?.length || 0,
      monthlyIncome: userStats?.monthlyIncome || 0,
      monthlyExpenses: userStats?.monthlyExpenses || 0,
      netBalance: userStats?.netBalance || 0,
      savingsRate: userStats?.monthlyIncome > 0 
        ? ((userStats.monthlyIncome - userStats.monthlyExpenses) / userStats.monthlyIncome * 100).toFixed(1)
        : 0
    };

    // Create system prompt for financial advisor
    const systemPrompt = `You are an expert AI Financial Advisor specializing in personal finance management. You have access to the user's financial data and should provide personalized, actionable advice.

User's Financial Overview:
- Total Transactions: ${financialContext.totalTransactions}
- Monthly Income: $${financialContext.monthlyIncome}
- Monthly Expenses: $${financialContext.monthlyExpenses}
- Net Balance: $${financialContext.netBalance}
- Savings Rate: ${financialContext.savingsRate}%

Guidelines for responses:
1. Be professional, helpful, and encouraging
2. Provide specific, actionable financial advice
3. Use relevant emojis sparingly for better engagement
4. Keep responses concise but informative (2-4 sentences)
5. Reference their actual financial data when relevant
6. Focus on practical tips for budgeting, saving, and spending optimization
7. If asked about investments, provide general guidance and suggest consulting professionals for specific advice

Respond to the user's financial question with personalized advice based on their data.`;

    // Prepare Groq API request
    const groqRequest = {
      model: "llama-3.1-8b-instant", // Fast and efficient model
      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: message
        }
      ],
      max_tokens: 300,
      temperature: 0.7,
      top_p: 0.9,
      stream: false
    };

    // Call Groq API
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(groqRequest)
    });

    if (!response.ok) {
      console.error('Groq API error:', response.status, response.statusText);
      throw new Error(`Groq API error: ${response.status}`);
    }

    const groqResponse = await response.json();
    
    // Extract AI response
    const aiMessage = groqResponse.choices?.[0]?.message?.content || 
      "I apologize, but I'm having trouble processing your request right now. Please try asking about your spending patterns, budget planning, or savings strategies.";

    res.json({
      success: true,
      message: aiMessage,
      usage: groqResponse.usage || {}
    });

  } catch (error) {
    console.error('AI Chat error:', error);
    
    // Fallback response
    const fallbackResponse = "I'm experiencing technical difficulties. Here's a general tip: Focus on the 50/30/20 rule - 50% for needs, 30% for wants, and 20% for savings. Would you like to try asking about your specific financial situation again?";
    
    res.json({
      success: true,
      message: fallbackResponse,
      fallback: true
    });
  }
});

// Get financial insights endpoint
router.post('/insights', auth, async (req, res) => {
  try {
    const { userStats, transactions, period = 'month' } = req.body;

    const financialContext = {
      totalTransactions: transactions?.length || 0,
      monthlyIncome: userStats?.monthlyIncome || 0,
      monthlyExpenses: userStats?.monthlyExpenses || 0,
      netBalance: userStats?.netBalance || 0,
      savingsRate: userStats?.monthlyIncome > 0 
        ? ((userStats.monthlyIncome - userStats.monthlyExpenses) / userStats.monthlyIncome * 100).toFixed(1)
        : 0
    };

    // Create insights prompt
    const insightsPrompt = `As an AI Financial Advisor, analyze this user's financial data and provide 3 specific insights with actionable recommendations:

Financial Data:
- Monthly Income: $${financialContext.monthlyIncome}
- Monthly Expenses: $${financialContext.monthlyExpenses}  
- Savings Rate: ${financialContext.savingsRate}%
- Net Balance: $${financialContext.netBalance}

Provide exactly 3 insights in this format:
1. [Insight Title]: [Specific observation and recommendation]
2. [Insight Title]: [Specific observation and recommendation] 
3. [Insight Title]: [Specific observation and recommendation]

Keep each insight to 1-2 sentences. Focus on actionable advice for budgeting, saving, and financial optimization.`;

    const groqRequest = {
      model: "llama-3.1-8b-instant",
      messages: [
        {
          role: "system", 
          content: "You are an expert financial advisor providing concise, actionable insights."
        },
        {
          role: "user",
          content: insightsPrompt
        }
      ],
      max_tokens: 400,
      temperature: 0.6,
      top_p: 0.8
    };

    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(groqRequest)
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`);
    }

    const groqResponse = await response.json();
    const insights = groqResponse.choices?.[0]?.message?.content || "Unable to generate insights at this time.";

    res.json({
      success: true,
      insights: insights,
      usage: groqResponse.usage || {}
    });

  } catch (error) {
    console.error('AI Insights error:', error);
    res.json({
      success: true,
      insights: "Focus on tracking your expenses, building an emergency fund, and maintaining a healthy savings rate of at least 20% of your income.",
      fallback: true
    });
  }
});

module.exports = router;