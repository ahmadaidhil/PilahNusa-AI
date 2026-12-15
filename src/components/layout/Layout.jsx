import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';

/**
 * Root layout wrapper — sidebar on desktop, bottom nav on mobile
 */
const Layout = ({ children }) => {
  const location = useLocation();
  const { isAuthenticated } = useAdminAuth();
  const isHomePage = location.pathname === '/';
  const isAdminRoute = location.pathname.startsWith('/admin');

  // If on admin route, render full-width admin layout without public sidebar/bottom nav
  if (isAdminRoute) {
    return <main id="main-content" tabIndex={-1} style={{ width: '100%', minHeight: '100vh' }}>{children}</main>;
  }

  return (
    <div className="layout">
      {/* Desktop Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <main className="layout__main" id="main-content" tabIndex={-1}>
        {children}
      </main>

      {/* Mobile Admin Login Button on Home */}
      {isHomePage && (
        <Link
          to={isAuthenticated ? '/admin' : '/admin/login'}
          className="mobile-admin-btn animate-fade-in"
          aria-label={isAuthenticated ? 'Console Admin' : 'Login Admin'}
          id="btn-mobile-admin-login"
        >
          <ShieldCheck size={16} color="var(--color-primary-dark)" aria-hidden="true" />
          <span>{isAuthenticated ? 'Admin' : 'Login Admin'}</span>
        </Link>
      )}

      {/* Mobile Bottom Nav */}
      <BottomNav />

      <style>{`
        .layout {
          display: flex;
          min-height: 100vh;
          background: var(--color-bg);
          position: relative;
        }

        .layout__main {
          flex: 1;
          min-width: 0;
          overflow-x: hidden;
        }

        /* Mobile Admin Login Button */
        .mobile-admin-btn {
          position: absolute;
          top: 16px;
          right: 16px;
          height: 36px;
          padding: 0 12px;
          background: var(--color-primary-bg);
          border: 1px solid var(--color-primary-bg-md);
          border-radius: var(--radius-full);
          display: inline-flex;
          align-items: center;
          gap: 6px;
          box-shadow: 0 2px 8px rgba(34, 197, 94, 0.12);
          color: var(--color-primary-dark);
          font-size: 0.78rem;
          font-weight: 700;
          text-decoration: none;
          z-index: 99;
          transition: transform var(--transition-fast), background var(--transition-fast);
        }

        .mobile-admin-btn:active {
          transform: scale(0.95);
          background: var(--color-primary-bg-md);
        }

        /* Mobile & Tablet: sidebar hidden, bottom nav shown, add bottom padding */
        @media (max-width: 1023px) {
          .layout {
            flex-direction: column;
          }

          .layout__main {
            padding-bottom: 90px;
          }
        }

        /* Hide mobile admin button on desktop screen sizes */
        @media (min-width: 1024px) {
          .mobile-admin-btn {
            display: none;
          }
        }
      `}</style>
    </div>
  );
};

export default Layout;
