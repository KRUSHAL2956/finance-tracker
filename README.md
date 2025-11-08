# Finance Tracker

**Krushal Hirpara**

🌐 **Live Demo**: [https://krushal-finance-tracker.vercel.app](https://krushal-finance-tracker.vercel.app)

A comprehensive personal finance management application built with modern web technologies. This project helps users track their income and expenses, set financial goals, and get insights into their spending patterns through an AI-powered assistant.


## Key Features

**Transaction Management**
- Full CRUD operations for income and expenses
- Custom categorization system
- Real-time balance calculations
- Mobile-friendly interface

**Financial Goals**
- Set and track savings goals
- Progress visualization
- Goal completion insights

**AI Assistant**
- Financial advice using Groq LLM integration
- Spending pattern analysis
- Personalized recommendations
- Automated insights that update daily

**Analytics and Reporting**
- Interactive charts for expense tracking
- Date range filtering
- Trend analysis
- Export functionality for reports

**Security**
- JWT-based user authentication
- Password encryption with bcrypt
- Secure API endpoints
- Environment variable configuration

## Technology Stack

**Frontend**
- React 19 with modern hooks and context
- React Router DOM for navigation
- Tailwind CSS for styling
- Responsive design principles

**Backend**
- Node.js runtime with Express framework
- MongoDB Atlas for cloud database storage
- Mongoose ODM for data modeling
- JWT for secure authentication

**Additional Services**
- Groq API for AI-powered financial insights
- Chart.js for data visualization
- CORS middleware for security

## Project Structure

```
finance-tracker/
├── backend/                     # Node.js API server
│   ├── server.js               # Main server configuration
│   ├── package.json            # Backend dependencies
│   ├── .env                    # Environment variables
│   ├── middleware/             # Custom middleware
│   │   ├── auth.js             # JWT authentication
│   │   ├── errorHandler.js     # Error handling
│   │   └── requestLogger.js    # Request logging
│   ├── models/                 # Database schemas
│   │   ├── Transaction.js      # Transaction data model
│   │   └── User.js             # User data model
│   └── routes/                 # API endpoints
│       ├── auth.js             # User authentication
│       ├── ai.js               # AI assistant endpoints
│       ├── goals.js            # Financial goals CRUD
│       └── transactions.js     # Transaction CRUD
├── frontend/                   # React client application
│   ├── package.json           # Frontend dependencies
│   ├── .env                   # Client environment config
│   ├── public/                # Static assets
│   └── src/
│       ├── App.js             # Main application component
│       ├── components/        # Reusable UI components
│       │   ├── Charts.js      # Data visualization
│       │   ├── ErrorBoundary.js
│       │   ├── Header.js      # Navigation header
│       │   ├── MobileNav.js   # Mobile navigation
│       │   ├── Sidebar.js     # App sidebar
│       │   └── SkeletonLoader.js
│       ├── context/           # React context providers
│       │   ├── AuthContext.js
│       │   ├── GoalsContext.js
│       │   ├── SettingsContext.js
│       │   ├── ToastContext.js
│       │   └── TransactionContext.js
│       ├── hooks/             # Custom React hooks
│       │   ├── useContainerSize.js
│       │   └── useInfiniteScroll.js
│       ├── pages/             # Main application pages
│       │   ├── AIAssistant.js # AI financial advisor
│       │   ├── Dashboard.js   # Main dashboard view
│       │   ├── Goals.js       # Goals management
│       │   ├── Login.js       # User authentication
│       │   ├── Reports.js     # Analytics and reports
│       │   ├── Settings.js    # User preferences
│       │   └── Transactions.js # Transaction management
│       ├── services/          # API communication
│       │   └── api.js         # HTTP client setup
│       ├── styles/            # Styling files
│       │   └── index.css      # Global styles
│       └── utils/             # Helper functions
│           ├── dateFilters.js
│           └── exportUtils.js
└── README.md                  # Project documentation
```


## Deployment

This application can be deployed using various hosting services:

**Frontend Options:**
- Vercel (recommended for React apps)
- Netlify
- AWS S3 with CloudFront

**Backend Options:**
- Railway
- Heroku
- DigitalOcean App Platform

**Database:**
- MongoDB Atlas provides free tier hosting


## Contact

**Krushal Hirpara**
- GitHub: [@KRUSHAL2956](https://github.com/KRUSHAL2956)

Built with React, Node.js, MongoDB, and integrated with Groq AI for intelligent financial insights.
