import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Lock, User, ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';

const AdminLoginPage = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated } = useAdminAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already logged in, redirect to dashboard
  if (isAuthenticated) {
    navigate('/admin', { replace: true });
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !password.trim()) {
      setError('Username dan password wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    const result = await login(username.trim(), password.trim());
    setIsSubmitting(false);

    if (result.success) {
      navigate('/admin', { replace: true });
    } else {
      setError(result.error || 'Autentikasi gagal. Silakan coba lagi.');
    }
  };

  return (
    <div className="admin-login-page">
      <div className="admin-login-card animate-slide-up">
        {/* Header */}
        <div className="admin-login-card__header">
          <div className="admin-login-card__icon-wrap">
            <ShieldCheck size={36} color="var(--color-primary)" />
          </div>
          <h1 className="admin-login-card__title">Portal Admin</h1>
          <p className="admin-login-card__subtitle">PilahNusa AI Management Console</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="admin-login-alert animate-fade-in" role="alert">
            <AlertCircle size={18} color="#EF4444" className="admin-login-alert__icon" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="admin-login-form">
          <div className="admin-form-group">
            <label htmlFor="admin-username">Username Admin</label>
            <div className="admin-input-wrapper">
              <User size={18} className="admin-input-icon" />
              <input
                id="admin-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username admin"
                autoComplete="username"
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="admin-form-group">
            <label htmlFor="admin-password">Password Admin</label>
            <div className="admin-input-wrapper">
              <Lock size={18} className="admin-input-icon" />
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password admin"
                autoComplete="current-password"
                required
                disabled={isSubmitting}
              />
            </div>
          </div>

          <button
            type="submit"
            className="admin-login-btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Memverifikasi...</span>
              </>
            ) : (
              <span>Masuk ke Dashboard</span>
            )}
          </button>
        </form>

        {/* Footer Back Link */}
        <div className="admin-login-card__footer">
          <Link to="/" className="admin-back-link">
            <ArrowLeft size={16} />
            <span>Kembali ke Beranda Aplikasi</span>
          </Link>
        </div>
      </div>

      <style>{`
        .admin-login-page {
          min-height: 100vh;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #F0FDF4 0%, #E0F2FE 100%);
          padding: 20px;
          font-family: var(--font-body);
        }

        .admin-login-card {
          width: 100%;
          max-width: 420px;
          background: var(--color-white);
          border-radius: var(--radius-xl);
          box-shadow: 0 12px 36px rgba(0, 0, 0, 0.08);
          border: 1px solid var(--color-border);
          padding: 36px 32px;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .admin-login-card__header {
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }

        .admin-login-card__icon-wrap {
          width: 64px;
          height: 64px;
          border-radius: var(--radius-xl);
          background: var(--color-primary-bg);
          border: 1px solid var(--color-primary-bg-md);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 4px;
        }

        .admin-login-card__title {
          font-family: var(--font-heading);
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--color-text-primary);
          margin: 0;
        }

        .admin-login-card__subtitle {
          font-size: 0.875rem;
          color: var(--color-text-secondary);
          margin: 0;
        }

        .admin-login-alert {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 14px;
          background: #FEF2F2;
          border: 1px solid #FCA5A5;
          border-radius: var(--radius-md);
          color: #B91C1C;
          font-size: 0.85rem;
          font-weight: 500;
        }

        .admin-login-alert__icon {
          flex-shrink: 0;
        }

        .admin-login-form {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .admin-form-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .admin-form-group label {
          font-size: 0.8125rem;
          font-weight: 600;
          color: var(--color-text-primary);
        }

        .admin-input-wrapper {
          position: relative;
          display: flex;
          align-items: center;
        }

        .admin-input-icon {
          position: absolute;
          left: 14px;
          color: var(--color-text-tertiary);
          pointer-events: none;
        }

        .admin-input-wrapper input {
          width: 100%;
          padding: 12px 14px 12px 42px;
          border: 1.5px solid var(--color-border);
          border-radius: var(--radius-lg);
          font-size: 0.9rem;
          font-family: inherit;
          color: var(--color-text-primary);
          background: var(--color-white);
          transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
        }

        .admin-input-wrapper input:focus {
          outline: none;
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.15);
        }

        .admin-login-btn {
          margin-top: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 13px;
          background: linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-dark) 100%);
          color: white;
          border: none;
          border-radius: var(--radius-lg);
          font-size: 0.9375rem;
          font-weight: 700;
          cursor: pointer;
          transition: transform var(--transition-fast), box-shadow var(--transition-fast);
          box-shadow: 0 4px 14px rgba(34, 197, 94, 0.25);
        }

        .admin-login-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 6px 18px rgba(34, 197, 94, 0.35);
        }

        .admin-login-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .admin-login-card__footer {
          padding-top: 14px;
          border-top: 1px solid var(--color-border-light);
          text-align: center;
        }

        .admin-back-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: var(--color-text-secondary);
          text-decoration: none;
          font-size: 0.85rem;
          font-weight: 500;
          transition: color var(--transition-fast);
        }

        .admin-back-link:hover {
          color: var(--color-primary);
        }
      `}</style>
    </div>
  );
};

export default AdminLoginPage;

