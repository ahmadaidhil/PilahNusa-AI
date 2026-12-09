import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import {
  BarChart3,
  Layers,
  Database,
  MessageSquare,
  LogOut,
  ExternalLink,
  Trash2,
  Edit3,
  Check,
  X,
  TrendingUp,
  Clock,
  ShieldCheck,
  RefreshCw,
  Search,
  Eye,
  AlertTriangle,
  PlayCircle,
  Plus
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../components/ui/Toast';

const ECONOMIC_BADGES = {
  'Rendah': { bg: '#F3F4F6', color: '#4B5563', border: '#D1D5DB' },
  'Sedang': { bg: '#FFFBEB', color: '#D97706', border: '#FCD34D' },
  'Tinggi': { bg: '#F0FDF4', color: '#16A34A', border: '#86EFAC' },
  'Sangat Tinggi': { bg: '#EFF6FF', color: '#2563EB', border: '#93C5FD' },
};

const CATEGORY_COLORS = {
  'organik': { bg: '#DCFCE7', text: '#15803D' },
  'anorganik': { bg: '#DBEAFE', text: '#1D4ED8' },
  'B3': { bg: '#FEE2E2', text: '#B91C1C' },
  'b3': { bg: '#FEE2E2', text: '#B91C1C' },
};

const AdminDashboardPage = () => {
  const navigate = useNavigate();
  const { logout, getAuthHeaders, user } = useAdminAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('analytics'); // analytics | cms | audit | feedback

  // State
  const [stats, setStats] = useState(null);
  const [wasteClasses, setWasteClasses] = useState({});
  const [scanHistory, setScanHistory] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [feedbackConfigured, setFeedbackConfigured] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Edit Modal State
  const [editingClass, setEditingClass] = useState(null); // { name, ...data }
  const [editFormData, setEditFormData] = useState({});
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Delete Confirm Modal
  const [deletingId, setDeletingId] = useState(null);

  /**
   * Fetch all data
   */
  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const headers = getAuthHeaders();

      // Parallel requests
      const [statsRes, wasteRes, historyRes, feedbackRes] = await Promise.all([
        axios.get('/api/admin/stats', { headers }),
        axios.get('/api/admin/waste-data', { headers }),
        axios.get('/api/admin/history', { headers }),
        axios.get('/api/admin/feedback', { headers }).catch(() => ({ data: { configured: false, items: [] } })),
      ]);

      setStats(statsRes.data);
      setWasteClasses(wasteRes.data);
      setScanHistory(historyRes.data || []);
      setFeedbackConfigured(Boolean(feedbackRes.data?.configured));
      setFeedbackList(feedbackRes.data?.items || []);
    } catch (error) {
      console.error('[Admin] Fetch error:', error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        toast.error('Sesi telah berakhir. Silakan login kembali.');
        logout();
        navigate('/admin/login');
      } else {
        toast.error('Gagal mengambil data dari server.');
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [getAuthHeaders, logout, navigate, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /**
   * Open Edit Modal
   */
  const handleOpenEdit = (className, classData) => {
    setEditingClass(className);
    setEditFormData({
      category: classData.category || 'anorganik',
      economicValue: classData.economicValue || 'Sedang',
      decompositionTime: classData.decompositionTime || '',
      description: classData.description || '',
      disposalGuide: classData.disposalGuide || '',
      environmentalImpact: classData.environmentalImpact || '',
      recyclingTips: Array.isArray(classData.recyclingTips) ? classData.recyclingTips.join('\n') : '',
      youtubeTutorials: Array.isArray(classData.youtubeTutorials) ? [...classData.youtubeTutorials] : [],
    });
  };

  /**
   * Save Edit Waste Class
   */
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingClass) return;

    setIsSavingEdit(true);
    try {
      const headers = getAuthHeaders();
      const payload = {
        ...editFormData,
        recyclingTips: editFormData.recyclingTips
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const res = await axios.put(`/api/admin/waste-data/${encodeURIComponent(editingClass)}`, payload, { headers });
      toast.success(res.data?.message || 'Data kelas sampah berhasil diperbarui!');

      // Update local state
      setWasteClasses((prev) => ({
        ...prev,
        [editingClass]: {
          ...prev[editingClass],
          ...payload,
        },
      }));

      setEditingClass(null);
    } catch (error) {
      console.error('[Admin] Update error:', error);
      toast.error(error.response?.data?.error || 'Gagal menyimpan perubahan.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  /**
   * Add YouTube Tutorial field in Modal
   */
  const handleAddTutorial = () => {
    setEditFormData((prev) => ({
      ...prev,
      youtubeTutorials: [...prev.youtubeTutorials, { label: '', url: '' }],
    }));
  };

  const handleUpdateTutorial = (index, field, value) => {
    setEditFormData((prev) => {
      const copy = [...prev.youtubeTutorials];
      copy[index][field] = value;
      return { ...prev, youtubeTutorials: copy };
    });
  };

  const handleRemoveTutorial = (index) => {
    setEditFormData((prev) => {
      const copy = prev.youtubeTutorials.filter((_, i) => i !== index);
      return { ...prev, youtubeTutorials: copy };
    });
  };

  /**
   * Delete Scan Audit Item
   */
  const handleDeleteScan = async () => {
    if (!deletingId) return;
    try {
      const headers = getAuthHeaders();
      await axios.delete(`/api/admin/history/${deletingId}`, { headers });
      toast.success('Riwayat scan berhasil dihapus.');

      setScanHistory((prev) => prev.filter((item) => item.id !== deletingId));
      setDeletingId(null);
      // Refresh stats
      const statsRes = await axios.get('/api/admin/stats', { headers });
      setStats(statsRes.data);
    } catch (error) {
      toast.error('Gagal menghapus riwayat scan.');
    }
  };

  // Filtered Waste Classes
  const filteredWasteClasses = Object.entries(wasteClasses).filter(([name, data]) => {
    const matchesSearch = name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (data.description && data.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCat = categoryFilter === 'all' || data.category?.toLowerCase() === categoryFilter.toLowerCase();
    return matchesSearch && matchesCat;
  });

  return (
    <div className="admin-container">
      {/* Top Navbar */}
      <header className="admin-navbar">
        <div className="admin-navbar__left">
          <div className="admin-navbar__logo-badge">
            <ShieldCheck size={20} color="var(--color-primary)" />
          </div>
          <div className="admin-navbar__title-block">
            <div className="admin-navbar__title-row">
              <h1 className="admin-navbar__title">PilahNusa AI</h1>
              <span className="admin-navbar__badge">Admin</span>
            </div>
            <span className="admin-navbar__sub hide-on-mobile">Management Console</span>
          </div>
        </div>

        <div className="admin-navbar__right">
          <button
            onClick={fetchData}
            className="admin-btn-action"
            title="Muat Ulang Data"
            disabled={isRefreshing}
            aria-label="Segarkan data"
          >
            <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
            <span className="hide-on-mobile">Segarkan</span>
          </button>

          <Link to="/" target="_blank" className="admin-btn-action" title="Buka Aplikasi Web" aria-label="Lihat Web">
            <ExternalLink size={15} />
            <span className="hide-on-mobile">Lihat Web</span>
          </Link>

          <div className="admin-user-pill hide-on-mobile">
            <span className="admin-user-dot"></span>
            <span>{user?.username || 'Admin'}</span>
          </div>

          <button onClick={logout} className="admin-btn-action admin-btn-action--logout" title="Keluar" aria-label="Logout">
            <LogOut size={15} />
            <span className="hide-on-mobile">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Body */}
      <div className="admin-content">
        {/* Navigation Tabs */}
        <nav className="admin-tabs" role="tablist">
          <button
            className={`admin-tab-btn ${activeTab === 'analytics' ? 'admin-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('analytics')}
            role="tab"
          >
            <BarChart3 size={18} />
            <span>Ringkasan & Analitik</span>
          </button>

          <button
            className={`admin-tab-btn ${activeTab === 'cms' ? 'admin-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('cms')}
            role="tab"
          >
            <Layers size={18} />
            <span>CMS Panduan & Nilai Ekonomi</span>
          </button>

          <button
            className={`admin-tab-btn ${activeTab === 'audit' ? 'admin-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('audit')}
            role="tab"
          >
            <Database size={18} />
            <span>Audit Riwayat Scan ({scanHistory.length})</span>
          </button>

          <button
            className={`admin-tab-btn ${activeTab === 'feedback' ? 'admin-tab-btn--active' : ''}`}
            onClick={() => setActiveTab('feedback')}
            role="tab"
          >
            <MessageSquare size={18} />
            <span>Ulasan & Masukan</span>
          </button>
        </nav>

        {/* TAB 1: ANALYTICS & STATS */}
        {activeTab === 'analytics' && (
          <div className="admin-tab-content animate-fade-in">
            {/* Metric Cards */}
            <div className="admin-metrics-grid">
              <div className="admin-metric-card">
                <div className="admin-metric-icon" style={{ background: '#F0FDF4', color: '#16A34A' }}>
                  <TrendingUp size={24} />
                </div>
                <div>
                  <span className="admin-metric-label">Total Pemindaian</span>
                  <h3 className="admin-metric-value">{stats?.totalScans ?? 0}</h3>
                  <span className="admin-metric-hint">Data riwayat tercatat</span>
                </div>
              </div>

              <div className="admin-metric-card">
                <div className="admin-metric-icon" style={{ background: '#EFF6FF', color: '#2563EB' }}>
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <span className="admin-metric-label">Rata-Rata Akurasi AI</span>
                  <h3 className="admin-metric-value">{stats?.avgConfidence ?? 0}%</h3>
                  <span className="admin-metric-hint">Tingkat keyakinan model</span>
                </div>
              </div>

              <div className="admin-metric-card">
                <div className="admin-metric-icon" style={{ background: '#FEF3C7', color: '#D97706' }}>
                  <Layers size={24} />
                </div>
                <div>
                  <span className="admin-metric-label">Kelas Sampah Aktif</span>
                  <h3 className="admin-metric-value">{Object.keys(wasteClasses).length}</h3>
                  <span className="admin-metric-hint">Model Computer Vision</span>
                </div>
              </div>

              <div className="admin-metric-card">
                <div className="admin-metric-icon" style={{ background: '#F3E8FF', color: '#9333EA' }}>
                  <Clock size={24} />
                </div>
                <div>
                  <span className="admin-metric-label">Sampah Terbanyak</span>
                  <h3 className="admin-metric-value" style={{ fontSize: '1.25rem' }}>
                    {stats?.classDistribution
                      ? Object.entries(stats.classDistribution).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Belum Ada'
                      : '-'}
                  </h3>
                  <span className="admin-metric-hint">Paling sering dipindai</span>
                </div>
              </div>
            </div>

            {/* Category Breakdown & Distribution */}
            <div className="admin-charts-grid">
              <div className="admin-panel">
                <h3 className="admin-panel__title">Distribusi Kategori Sampah</h3>
                <div className="admin-category-bars">
                  {['organik', 'anorganik', 'B3'].map((cat) => {
                    const count = stats?.categoryCounts?.[cat] || 0;
                    const total = stats?.totalScans || 1;
                    const pct = Math.round((count / total) * 100);
                    const color = cat === 'organik' ? '#22C55E' : cat === 'anorganik' ? '#3B82F6' : '#EF4444';

                    return (
                      <div key={cat} className="admin-cat-bar-item">
                        <div className="admin-cat-bar-header">
                          <span className="capitalize" style={{ fontWeight: 600 }}>{cat}</span>
                          <span>{count} scan ({pct}%)</span>
                        </div>
                        <div className="admin-cat-bar-track">
                          <div
                            className="admin-cat-bar-fill"
                            style={{ width: `${pct}%`, background: color }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="admin-panel">
                <h3 className="admin-panel__title">Sebaran 10 Objek Deteksi AI</h3>
                <div className="admin-distribution-list">
                  {stats?.classDistribution && Object.keys(stats.classDistribution).length > 0 ? (
                    Object.entries(stats.classDistribution)
                      .sort((a, b) => b[1] - a[1])
                      .map(([name, count]) => (
                        <div key={name} className="admin-dist-row">
                          <span className="admin-dist-name">{name}</span>
                          <span className="admin-dist-count">{count} kali</span>
                        </div>
                      ))
                  ) : (
                    <p className="admin-empty-text">Belum ada data scan yang tercatat.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CMS WASTE DATA & ECONOMIC VALUE */}
        {activeTab === 'cms' && (
          <div className="admin-tab-content animate-fade-in">
            {/* Search and Filters */}
            <div className="admin-toolbar">
              <div className="admin-search-box">
                <Search size={16} color="var(--color-text-tertiary)" />
                <input
                  type="text"
                  placeholder="Cari kelas sampah..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="admin-filter-group">
                <label>Filter Kategori:</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">Semua Kategori</option>
                  <option value="organik">Organik</option>
                  <option value="anorganik">Anorganik</option>
                  <option value="B3">B3</option>
                </select>
              </div>
            </div>

            {/* Table */}
            <div className="admin-mobile-swipe-hint">
              <span>⇄ Geser tabel ke samping untuk melihat rincian & aksi</span>
            </div>
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kelas Sampah</th>
                    <th>Kategori</th>
                    <th>Nilai Ekonomi</th>
                    <th>Waktu Terurai</th>
                    <th>Potensi Daur Ulang</th>
                    <th>Tutorial YouTube</th>
                    <th style={{ textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredWasteClasses.map(([name, data]) => {
                    const badge = ECONOMIC_BADGES[data.economicValue] || ECONOMIC_BADGES['Sedang'];
                    const catStyle = CATEGORY_COLORS[data.category] || CATEGORY_COLORS['anorganik'];

                    return (
                      <tr key={name}>
                        <td>
                          <strong>{name}</strong>
                          <p className="admin-table-desc">{data.description}</p>
                        </td>
                        <td>
                          <span
                            className="admin-cat-pill"
                            style={{ background: catStyle.bg, color: catStyle.text }}
                          >
                            {data.category}
                          </span>
                        </td>
                        <td>
                          <span
                            className="admin-economic-badge"
                            style={{ background: badge.bg, color: badge.color, borderColor: badge.border }}
                          >
                            {data.economicValue || 'Sedang'}
                          </span>
                        </td>
                        <td>{data.decompositionTime || '-'}</td>
                        <td>
                          <div className="admin-tags-wrap">
                            {data.recyclingPotential?.slice(0, 3).map((item, idx) => (
                              <span key={idx} className="admin-mini-tag">{item}</span>
                            ))}
                            {(data.recyclingPotential?.length || 0) > 3 && (
                              <span className="admin-mini-tag">+{data.recyclingPotential.length - 3}</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="admin-yt-count">
                            <PlayCircle size={14} color="#EF4444" />
                            {data.youtubeTutorials?.length || 0} Video
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            onClick={() => handleOpenEdit(name, data)}
                            className="admin-btn-edit"
                            title="Edit Nilai Ekonomi & Panduan"
                          >
                            <Edit3 size={16} />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: AUDIT RIWAYAT SCAN */}
        {activeTab === 'audit' && (
          <div className="admin-tab-content animate-fade-in">
            <div className="admin-panel">
              <div className="admin-panel__header-row">
                <div>
                  <h3 className="admin-panel__title" style={{ margin: 0 }}>Data Pemindaian Pengguna</h3>
                  <p className="admin-panel__subtitle">Daftar foto dan hasil klasifikasi yang tersimpan di server.</p>
                </div>
                <span className="admin-count-badge">{scanHistory.length} Total Riwayat</span>
              </div>

              {scanHistory.length === 0 ? (
                <p className="admin-empty-text">Belum ada riwayat scan yang tercatat.</p>
              ) : (
                <>
                  <div className="admin-mobile-swipe-hint">
                    <span>⇄ Geser tabel ke samping untuk melihat rincian & aksi</span>
                  </div>
                  <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Foto</th>
                        <th>Waktu Scan</th>
                        <th>Hasil AI</th>
                        <th>Kategori</th>
                        <th>Akurasi (Confidence)</th>
                        <th>ID Scan</th>
                        <th style={{ textAlign: 'center' }}>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scanHistory.map((item) => {
                        const cat = item.result?.category || 'unknown';
                        const catStyle = CATEGORY_COLORS[cat] || { bg: '#F3F4F6', text: '#374151' };

                        return (
                          <tr key={item.id}>
                            <td>
                              {item.imageBase64 ? (
                                <img
                                  src={item.imageBase64}
                                  alt="Thumbnail"
                                  className="admin-thumb-img"
                                />
                              ) : (
                                <div className="admin-thumb-placeholder">No Img</div>
                              )}
                            </td>
                            <td>
                              {new Date(item.timestamp).toLocaleString('id-ID', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </td>
                            <td>
                              <strong>{item.result?.name || 'Unknown'}</strong>
                            </td>
                            <td>
                              <span
                                className="admin-cat-pill"
                                style={{ background: catStyle.bg, color: catStyle.text }}
                              >
                                {cat}
                              </span>
                            </td>
                            <td>
                              <strong>{item.result?.confidence}%</strong>
                            </td>
                            <td>
                              <code className="admin-id-code">{item.id.substring(0, 8)}...</code>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <button
                                onClick={() => setDeletingId(item.id)}
                                className="admin-btn-delete"
                                title="Hapus Riwayat Ini"
                              >
                                <Trash2 size={16} />
                                <span>Hapus</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            </div>
          </div>
        )}

        {/* TAB 4: REVIEW FEEDBACK */}
        {activeTab === 'feedback' && (
          <div className="admin-tab-content animate-fade-in">
            <div className="admin-panel">
              <div className="admin-panel__header-row">
                <div>
                  <h3 className="admin-panel__title" style={{ margin: 0 }}>Masukan & Rating Pengguna</h3>
                  <p className="admin-panel__subtitle" style={{ marginBottom: 0 }}>Ulasan bintang (1-5) dan saran yang dikirimkan oleh pengguna aplikasi.</p>
                </div>
                <span className="admin-count-badge">{feedbackList.length} Ulasan</span>
              </div>

              {!feedbackConfigured ? (
                <>
                  <div className="admin-feedback-info-box">
                    <p style={{ margin: 0 }}>
                      Tambahkan <code>SUPABASE_URL</code> dan <code>SUPABASE_SERVICE_ROLE_KEY</code> di environment server (<code>.env</code> / Vercel) untuk menampilkan ulasan dari tabel <code>user_feedback</code> secara langsung di sini.
                    </p>
                  </div>

                  <div className="admin-feedback-cards">
                    <div className="admin-feedback-empty">
                      <MessageSquare size={36} color="var(--color-primary)" />
                      <h4>Menunggu Koneksi Supabase Server</h4>
                      <p>Setelah kredensial Supabase aktif, seluruh masukan pengguna akan dimuat otomatis di tab ini.</p>
                    </div>
                  </div>
                </>
              ) : feedbackList.length === 0 ? (
                <div className="admin-feedback-cards">
                  <div className="admin-feedback-empty">
                    <MessageSquare size={36} color="var(--color-primary)" />
                    <h4>Belum Ada Ulasan</h4>
                    <p>Tabel <code>user_feedback</code> di Supabase sudah terhubung, namun belum ada ulasan dari pengguna.</p>
                  </div>
                </div>
              ) : (
                <div className="admin-feedback-list">
                  {feedbackList.map((fb, idx) => (
                    <div key={fb.userId || idx} className="admin-feedback-item">
                      <div className="admin-feedback-item__top">
                        <span className="admin-feedback-stars" aria-label={`Rating ${fb.rating} dari 5`}>
                          {'★'.repeat(Math.max(1, Math.min(5, fb.rating || 0)))}
                          {'☆'.repeat(Math.max(0, 5 - (fb.rating || 0)))}
                          <span className="admin-feedback-score">({fb.rating}/5)</span>
                        </span>
                        <span className="admin-feedback-date">
                          {fb.createdAt
                            ? new Date(fb.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
                            : '-'}
                        </span>
                      </div>
                      <p className="admin-feedback-msg">
                        {fb.feedbackMessage || <em style={{ color: 'var(--color-text-tertiary)' }}>Tanpa komentar teks</em>}
                      </p>
                      <code className="admin-id-code">User: {String(fb.userId || '').substring(0, 10)}...</code>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* EDIT MODAL */}
      {editingClass && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card animate-scale-up">
            <div className="admin-modal-header">
              <div>
                <h3 className="admin-modal-title">Edit Data: {editingClass}</h3>
                <span className="admin-modal-subtitle">Perbarui nilai ekonomi dan konten edukasi</span>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                onClick={() => setEditingClass(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="admin-modal-form">
              <div className="admin-modal-grid">
                <div className="admin-form-group">
                  <label>Kategori Sampah</label>
                  <select
                    value={editFormData.category}
                    onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                  >
                    <option value="organik">Organik</option>
                    <option value="anorganik">Anorganik</option>
                    <option value="B3">B3</option>
                  </select>
                </div>

                <div className="admin-form-group">
                  <label>Nilai Ekonomi</label>
                  <select
                    value={editFormData.economicValue}
                    onChange={(e) => setEditFormData({ ...editFormData, economicValue: e.target.value })}
                  >
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                    <option value="Sangat Tinggi">Sangat Tinggi</option>
                  </select>
                </div>
              </div>

              <div className="admin-form-group">
                <label>Estimasi Waktu Terurai</label>
                <input
                  type="text"
                  value={editFormData.decompositionTime}
                  onChange={(e) => setEditFormData({ ...editFormData, decompositionTime: e.target.value })}
                  placeholder="Contoh: 450 Tahun, 2-5 Bulan"
                />
              </div>

              <div className="admin-form-group">
                <label>Deskripsi Materi</label>
                <textarea
                  rows={2}
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                />
              </div>

              <div className="admin-form-group">
                <label>Panduan Pembuangan</label>
                <textarea
                  rows={2}
                  value={editFormData.disposalGuide}
                  onChange={(e) => setEditFormData({ ...editFormData, disposalGuide: e.target.value })}
                />
              </div>

              <div className="admin-form-group">
                <label>Tips Pemilahan & Daur Ulang (Satu baris per tips)</label>
                <textarea
                  rows={3}
                  value={editFormData.recyclingTips}
                  onChange={(e) => setEditFormData({ ...editFormData, recyclingTips: e.target.value })}
                  placeholder="Kosongkan dan bilas&#10;Remas botol untuk hemat ruang"
                />
              </div>

              {/* YouTube Tutorials Section */}
              <div className="admin-form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ margin: 0 }}>Tautan Video Tutorial YouTube</label>
                  <button
                    type="button"
                    onClick={handleAddTutorial}
                    className="admin-btn-add-mini"
                  >
                    <Plus size={14} /> Tambah Video
                  </button>
                </div>

                <div className="admin-yt-list">
                  {editFormData.youtubeTutorials?.map((yt, idx) => (
                    <div key={idx} className="admin-yt-row">
                      <input
                        type="text"
                        placeholder="Label (Contoh: Pot Tanaman)"
                        value={yt.label}
                        onChange={(e) => handleUpdateTutorial(idx, 'label', e.target.value)}
                        style={{ flex: 1 }}
                      />
                      <input
                        type="url"
                        placeholder="URL Video (https://youtu.be/...)"
                        value={yt.url}
                        onChange={(e) => handleUpdateTutorial(idx, 'url', e.target.value)}
                        style={{ flex: 2 }}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveTutorial(idx)}
                        className="admin-btn-del-mini"
                        title="Hapus Link"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                  {(!editFormData.youtubeTutorials || editFormData.youtubeTutorials.length === 0) && (
                    <p style={{ fontSize: '0.8rem', color: '#9CA3AF', margin: '4px 0' }}>
                      Belum ada tautan tutorial.
                    </p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="admin-btn-cancel"
                  onClick={() => setEditingClass(null)}
                  disabled={isSavingEdit}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="admin-btn-save"
                  disabled={isSavingEdit}
                >
                  {isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingId && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card admin-modal-card--sm animate-scale-up">
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#FEE2E2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <AlertTriangle size={28} color="#EF4444" />
              </div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700 }}>Hapus Riwayat Scan?</h3>
              <p style={{ margin: 0, fontSize: '0.875rem', color: '#6B7280', lineHeight: 1.5 }}>
                Tindakan ini akan menghapus data riwayat scan ini secara permanen dari server. Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>

            <div className="admin-modal-actions" style={{ marginTop: 24 }}>
              <button
                type="button"
                className="admin-btn-cancel"
                onClick={() => setDeletingId(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="admin-btn-save"
                style={{ background: '#EF4444' }}
                onClick={handleDeleteScan}
              >
                Ya, Hapus Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STYLES */}
      <style>{`
        .admin-container {
          min-height: 100vh;
          background: #F8FAFC;
          font-family: var(--font-body);
          display: flex;
          flex-direction: column;
        }

        /* Top Navbar */
        .admin-navbar {
          min-height: 58px;
          height: auto;
          background: #FFFFFF;
          border-bottom: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 24px;
          position: sticky;
          top: 0;
          z-index: 100;
          box-shadow: 0 2px 8px rgba(0,0,0,0.03);
          gap: 12px;
        }

        .admin-navbar__left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex-shrink: 1;
        }

        .admin-navbar__logo-badge {
          width: 36px;
          height: 36px;
          border-radius: var(--radius-md);
          background: var(--color-primary-bg);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .admin-navbar__title-block {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .admin-navbar__title-row {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .admin-navbar__title {
          font-family: var(--font-heading);
          font-size: 1rem;
          font-weight: 800;
          color: var(--color-text-primary);
          margin: 0;
          line-height: 1.2;
          white-space: nowrap;
        }

        .admin-navbar__badge {
          font-size: 0.65rem;
          background: var(--color-primary-bg);
          color: var(--color-primary-dark);
          padding: 2px 6px;
          border-radius: 4px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          line-height: 1;
        }

        .admin-navbar__sub {
          font-size: 0.725rem;
          color: var(--color-text-tertiary);
          margin-top: 2px;
        }

        .admin-navbar__right {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }

        .admin-btn-action {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 7px 12px;
          border-radius: var(--radius-md);
          border: 1px solid var(--color-border);
          background: white;
          color: var(--color-text-secondary);
          font-size: 0.8125rem;
          font-weight: 600;
          cursor: pointer;
          text-decoration: none;
          transition: all var(--transition-fast);
        }

        .admin-btn-action:hover {
          background: var(--color-bg);
          color: var(--color-text-primary);
        }

        .admin-btn-action--logout {
          color: #EF4444;
          border-color: #FECACA;
          background: #FEF2F2;
        }

        .admin-btn-action--logout:hover {
          background: #FEE2E2;
          color: #DC2626;
        }

        .admin-user-pill {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          background: #F1F5F9;
          border-radius: var(--radius-full);
          font-size: 0.8rem;
          font-weight: 600;
          color: var(--color-text-primary);
        }

        .admin-user-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--color-primary);
        }

        /* Content Area */
        .admin-content {
          flex: 1;
          max-width: 1280px;
          width: 100%;
          margin: 0 auto;
          padding: 24px;
        }

        /* Tabs */
        .admin-tabs {
          display: flex;
          gap: 8px;
          border-bottom: 2px solid var(--color-border-light);
          margin-bottom: 24px;
          overflow-x: auto;
          padding-bottom: 4px;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }

        .admin-tabs::-webkit-scrollbar {
          display: none;
        }

        .admin-tab-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 16px;
          border-radius: var(--radius-full);
          background: transparent;
          border: 1px solid transparent;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--color-text-secondary);
          cursor: pointer;
          transition: all var(--transition-fast);
          white-space: nowrap;
          flex-shrink: 0;
        }

        .admin-tab-btn:hover {
          background: #F1F5F9;
          color: var(--color-text-primary);
        }

        .admin-tab-btn--active {
          background: var(--color-primary);
          color: white;
          font-weight: 700;
          box-shadow: 0 2px 6px rgba(16, 185, 129, 0.25);
        }

        .admin-tab-btn--active:hover {
          background: var(--color-primary-dark);
          color: white;
        }

        /* Metrics */
        .admin-metrics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 16px;
          margin-bottom: 24px;
        }

        .admin-metric-card {
          background: white;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-xl);
          padding: 20px;
          display: flex;
          align-items: center;
          gap: 16px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.02);
        }

        .admin-metric-icon {
          width: 48px;
          height: 48px;
          border-radius: var(--radius-lg);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .admin-metric-label {
          font-size: 0.8rem;
          color: var(--color-text-tertiary);
          font-weight: 600;
          display: block;
        }

        .admin-metric-value {
          font-size: 1.6rem;
          font-weight: 800;
          color: var(--color-text-primary);
          margin: 2px 0;
          line-height: 1.1;
        }

        .admin-metric-hint {
          font-size: 0.75rem;
          color: var(--color-text-secondary);
        }

        /* Charts / Panels */
        .admin-charts-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }

        .admin-panel {
          background: white;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-xl);
          padding: 24px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.02);
        }

        .admin-panel__title {
          font-size: 1.05rem;
          font-weight: 700;
          margin: 0 0 16px;
          color: var(--color-text-primary);
        }

        .admin-panel__subtitle {
          font-size: 0.8125rem;
          color: var(--color-text-secondary);
          margin: 4px 0 16px;
        }

        .admin-panel__header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 16px;
        }

        .admin-count-badge {
          font-size: 0.8rem;
          padding: 4px 10px;
          background: var(--color-primary-bg);
          color: var(--color-primary-dark);
          border-radius: var(--radius-full);
          font-weight: 700;
        }

        /* Progress bars */
        .admin-category-bars {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .admin-cat-bar-header {
          display: flex;
          justify-content: space-between;
          font-size: 0.875rem;
          margin-bottom: 6px;
        }

        .admin-cat-bar-track {
          width: 100%;
          height: 10px;
          background: #F1F5F9;
          border-radius: var(--radius-full);
          overflow: hidden;
        }

        .admin-cat-bar-fill {
          height: 100%;
          border-radius: var(--radius-full);
          transition: width 0.5s ease;
        }

        .admin-distribution-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          max-height: 220px;
          overflow-y: auto;
        }

        .admin-dist-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 12px;
          background: #F8FAFC;
          border-radius: var(--radius-md);
          font-size: 0.85rem;
        }

        .admin-dist-name {
          font-weight: 600;
          color: var(--color-text-primary);
        }

        .admin-dist-count {
          color: var(--color-text-secondary);
          font-weight: 500;
        }

        /* Toolbar */
        .admin-toolbar {
          display: flex;
          gap: 16px;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 16px;
          flex-wrap: wrap;
        }

        .admin-search-box {
          position: relative;
          display: flex;
          align-items: center;
          background: white;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          padding: 8px 12px;
          width: 280px;
          gap: 8px;
        }

        .admin-search-box input {
          border: none;
          outline: none;
          width: 100%;
          font-size: 0.875rem;
        }

        .admin-filter-group {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.85rem;
          font-weight: 600;
        }

        .admin-filter-group select {
          padding: 8px 12px;
          border-radius: var(--radius-md);
          border: 1px solid var(--color-border);
          background: white;
          font-size: 0.85rem;
          outline: none;
        }

        /* Tables */
        .admin-mobile-swipe-hint {
          display: none;
          align-items: center;
          gap: 6px;
          font-size: 0.75rem;
          color: var(--color-text-tertiary);
          margin-bottom: 8px;
          padding: 6px 12px;
          background: #F1F5F9;
          border-radius: var(--radius-md);
        }

        .admin-table-container {
          background: white;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-xl);
          overflow-x: auto;
          box-shadow: 0 2px 8px rgba(0,0,0,0.02);
        }

        .admin-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 0.875rem;
        }

        .admin-table th {
          padding: 14px 16px;
          background: #F8FAFC;
          border-bottom: 1px solid var(--color-border);
          color: var(--color-text-secondary);
          font-weight: 700;
          font-size: 0.8rem;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .admin-table td {
          padding: 14px 16px;
          border-bottom: 1px solid var(--color-border-light);
          vertical-align: middle;
        }

        .admin-table tbody tr:hover {
          background: #F8FAFC;
        }

        .admin-table-desc {
          margin: 4px 0 0;
          font-size: 0.775rem;
          color: var(--color-text-tertiary);
          max-width: 320px;
          line-height: 1.4;
        }

        .admin-cat-pill {
          display: inline-block;
          padding: 4px 10px;
          border-radius: var(--radius-full);
          font-size: 0.75rem;
          font-weight: 700;
          text-transform: uppercase;
        }

        .admin-economic-badge {
          display: inline-block;
          padding: 4px 10px;
          border-radius: var(--radius-full);
          font-size: 0.75rem;
          font-weight: 700;
          border: 1px solid transparent;
        }

        .admin-tags-wrap {
          display: flex;
          gap: 4px;
          flex-wrap: wrap;
          max-width: 220px;
        }

        .admin-mini-tag {
          font-size: 0.7rem;
          background: #F1F5F9;
          padding: 2px 6px;
          border-radius: var(--radius-sm);
          color: #475569;
        }

        .admin-yt-count {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.8rem;
          font-weight: 600;
          color: var(--color-text-secondary);
        }

        .admin-btn-edit {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 6px 12px;
          background: var(--color-primary-bg);
          color: var(--color-primary-dark);
          border: 1px solid var(--color-primary-bg-md);
          border-radius: var(--radius-md);
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          transition: all var(--transition-fast);
        }

        .admin-btn-edit:hover {
          background: var(--color-primary-bg-md);
        }

        .admin-btn-delete {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 6px 10px;
          background: #FEF2F2;
          color: #DC2626;
          border: 1px solid #FECACA;
          border-radius: var(--radius-md);
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
        }

        .admin-btn-delete:hover {
          background: #FEE2E2;
        }

        .admin-thumb-img {
          width: 44px;
          height: 44px;
          border-radius: var(--radius-md);
          object-fit: cover;
          border: 1px solid var(--color-border);
        }

        .admin-thumb-placeholder {
          width: 44px;
          height: 44px;
          border-radius: var(--radius-md);
          background: #E2E8F0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.65rem;
          color: #64748B;
        }

        .admin-id-code {
          font-size: 0.75rem;
          background: #F1F5F9;
          padding: 2px 6px;
          border-radius: 4px;
          color: #475569;
        }

        /* Modals */
        .admin-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.45);
          backdrop-filter: blur(3px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          z-index: 1000;
        }

        .admin-modal-card {
          width: 100%;
          max-width: 600px;
          background: white;
          border-radius: var(--radius-xl);
          padding: 28px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 20px 40px rgba(0,0,0,0.15);
        }

        .admin-modal-card--sm {
          max-width: 420px;
          padding: 24px;
        }

        .admin-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
          padding-bottom: 12px;
          border-bottom: 1px solid var(--color-border-light);
        }

        .admin-modal-title {
          font-family: var(--font-heading);
          font-size: 1.25rem;
          font-weight: 800;
          margin: 0;
          color: var(--color-text-primary);
        }

        .admin-modal-subtitle {
          font-size: 0.8rem;
          color: var(--color-text-tertiary);
        }

        .admin-modal-close {
          background: transparent;
          border: none;
          color: var(--color-text-tertiary);
          cursor: pointer;
        }

        .admin-modal-form {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .admin-modal-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .admin-modal-form label {
          font-size: 0.8rem;
          font-weight: 700;
          color: var(--color-text-primary);
          display: block;
          margin-bottom: 4px;
        }

        .admin-modal-form input,
        .admin-modal-form select,
        .admin-modal-form textarea {
          width: 100%;
          padding: 8px 12px;
          border-radius: var(--radius-md);
          border: 1px solid var(--color-border);
          font-family: inherit;
          font-size: 0.875rem;
          color: var(--color-text-primary);
          outline: none;
        }

        .admin-modal-form input:focus,
        .admin-modal-form select:focus,
        .admin-modal-form textarea:focus {
          border-color: var(--color-primary);
        }

        .admin-btn-add-mini {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--color-primary);
          background: var(--color-primary-bg);
          border: none;
          padding: 4px 8px;
          border-radius: var(--radius-sm);
          cursor: pointer;
        }

        .admin-yt-list {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .admin-yt-row {
          display: flex;
          gap: 6px;
          align-items: center;
        }

        .admin-btn-del-mini {
          background: #FEF2F2;
          color: #DC2626;
          border: 1px solid #FECACA;
          border-radius: var(--radius-sm);
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .admin-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 16px;
          padding-top: 14px;
          border-top: 1px solid var(--color-border-light);
        }

        .admin-btn-cancel {
          padding: 10px 16px;
          border-radius: var(--radius-lg);
          border: 1px solid var(--color-border);
          background: white;
          color: var(--color-text-secondary);
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
        }

        .admin-btn-save {
          padding: 10px 20px;
          border-radius: var(--radius-lg);
          border: none;
          background: var(--color-primary);
          color: white;
          font-size: 0.875rem;
          font-weight: 700;
          cursor: pointer;
        }

        .admin-feedback-info-box {
          background: #EFF6FF;
          border: 1px solid #BFDBFE;
          border-radius: var(--radius-lg);
          padding: 14px 18px;
          font-size: 0.85rem;
          color: #1E40AF;
          margin-bottom: 20px;
          line-height: 1.5;
        }

        .admin-feedback-cards {
          display: flex;
          justify-content: center;
          padding: 40px 0;
        }

        .admin-feedback-empty {
          text-align: center;
          max-width: 360px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }

        .admin-feedback-empty h4 {
          margin: 0;
          font-size: 1.1rem;
          color: var(--color-text-primary);
        }

        .admin-feedback-empty p {
          margin: 0;
          font-size: 0.85rem;
          color: var(--color-text-secondary);
          line-height: 1.5;
        }

        .admin-feedback-list {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 14px;
          margin-top: 12px;
        }

        .admin-feedback-item {
          background: #F8FAFC;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          padding: 14px 16px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .admin-feedback-item__top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
        }

        .admin-feedback-stars {
          color: #F59E0B;
          font-size: 0.95rem;
          letter-spacing: 1px;
          font-weight: 700;
        }

        .admin-feedback-score {
          margin-left: 6px;
          font-size: 0.78rem;
          color: var(--color-text-secondary);
          letter-spacing: 0;
        }

        .admin-feedback-date {
          font-size: 0.75rem;
          color: var(--color-text-tertiary);
        }

        .admin-feedback-msg {
          margin: 0;
          font-size: 0.875rem;
          color: var(--color-text-primary);
          line-height: 1.45;
        }

        .admin-empty-text {
          color: var(--color-text-tertiary);
          font-size: 0.875rem;
          padding: 20px 0;
          text-align: center;
        }

        @media (max-width: 768px) {
          .hide-on-mobile {
            display: none !important;
          }
          .admin-mobile-swipe-hint {
            display: flex;
          }
          .admin-charts-grid {
            grid-template-columns: 1fr;
          }
          .admin-navbar {
            padding: 8px 14px;
          }
          .admin-content {
            padding: 16px 12px;
          }
          .admin-modal-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 640px) {
          .admin-navbar {
            padding: 6px 12px;
            min-height: 52px;
          }
          .admin-navbar__logo-badge {
            width: 32px;
            height: 32px;
          }
          .admin-navbar__title {
            font-size: 0.95rem;
          }
          .admin-navbar__badge {
            font-size: 0.6rem;
            padding: 2px 5px;
          }
          .admin-navbar__right {
            gap: 6px;
          }
          .admin-btn-action {
            padding: 6px;
            min-width: 32px;
            height: 32px;
            border-radius: var(--radius-md);
          }
          .admin-tabs {
            margin-bottom: 16px;
            gap: 6px;
          }
          .admin-tab-btn {
            padding: 7px 12px;
            font-size: 0.8rem;
            gap: 6px;
          }
          .admin-metrics-grid {
            grid-template-columns: 1fr 1fr;
            gap: 10px;
            margin-bottom: 16px;
          }
          .admin-metric-card {
            padding: 12px;
            gap: 8px;
            flex-direction: column;
            align-items: flex-start;
          }
          .admin-metric-icon {
            width: 34px;
            height: 34px;
          }
          .admin-metric-value {
            font-size: 1.25rem;
          }
          .admin-metric-label {
            font-size: 0.7rem;
          }
          .admin-metric-hint {
            font-size: 0.675rem;
            line-height: 1.2;
          }
          .admin-toolbar {
            flex-direction: column;
            align-items: stretch;
            gap: 10px;
          }
          .admin-search-box {
            width: 100%;
          }
          .admin-filter-group {
            width: 100%;
            justify-content: space-between;
          }
          .admin-filter-group select {
            flex: 1;
          }
          .admin-panel {
            padding: 16px;
            border-radius: var(--radius-lg);
          }
          .admin-panel__header-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
          }
          .admin-modal-overlay {
            padding: 0;
            align-items: flex-end;
          }
          .admin-modal-card {
            border-radius: 20px 20px 0 0;
            max-height: 88vh;
            padding: 20px 16px;
          }
          .admin-modal-card--sm {
            padding: 20px 16px;
          }
        }
      `}</style>
    </div>
  );
};

export default AdminDashboardPage;

