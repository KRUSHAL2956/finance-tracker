import React from 'react';
import { Link, useLocation } from 'react-router-dom';

function MobileNav() {
  const location = useLocation();

  const navItems = [
    { path: '/', label: 'Home', icon: 'dashboard' },
    { path: '/transactions', label: 'Trans', icon: 'credit_card' },
    { path: '/reports', label: 'Reports', icon: 'bar_chart' },
    { path: '/goals', label: 'Goals', icon: 'track_changes' },
    { path: '/ai-assistant', label: 'AI', icon: 'psychology' },
    { path: '/settings', label: 'Settings', icon: 'settings' }
  ];

  return (
    <nav className="mobile-nav">
      <ul className="mobile-nav-list">
        {navItems.map((item) => (
          <li key={item.path}>
            <Link
              to={item.path}
              className={`mobile-nav-link ${location.pathname === item.path ? 'active' : ''}`}
            >
              <span className="mobile-nav-icon material-icons">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default MobileNav;
