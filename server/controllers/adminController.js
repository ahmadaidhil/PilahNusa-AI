import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import HistoryModel from '../models/HistoryModel.js';
import {
  getWasteDataMap,
  getWasteDataMapAsync,
  reloadWasteDataMap,
} from './classificationController.js';
import {
  isSupabaseAdminConfigured,
  updateWasteClassInSupabase,
  fetchAllScanHistoryFromSupabase,
  deleteScanHistoryFromSupabase,
  fetchAllFeedbackFromSupabase,
} from '../services/supabaseAdmin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WASTE_DATA_PATH = path.join(__dirname, '../data/waste_data.json');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_pilahnusa_ai_2026';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin_pilahnusa2026';

/**
 * Helper to fetch scan history from Supabase when configured, else local HistoryModel.
 */
async function getHistoryRecords() {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabaseHistory = await fetchAllScanHistoryFromSupabase();
      if (supabaseHistory !== null) {
        return supabaseHistory;
      }
    } catch (err) {
      console.error('[Admin] Supabase history fetch failed, falling back to local JSON:', err.message);
    }
  }
  return HistoryModel.getAll() || [];
}

/**
 * Admin Login
 * POST /api/admin/login
 */
export const loginAdmin = (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi.' });
  }

  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Username atau password admin salah.' });
  }

  // Generate JWT token valid for 24 hours
  const token = jwt.sign(
    { username, role: 'admin' },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  return res.status(200).json({
    message: 'Login admin berhasil.',
    token,
    user: {
      username,
      role: 'admin',
    },
  });
};

/**
 * Get all waste classes and their metadata
 * GET /api/admin/waste-data
 */
export const getWasteClasses = async (req, res) => {
  try {
    const dataMap = await getWasteDataMapAsync();
    return res.status(200).json(dataMap);
  } catch (error) {
    console.error('[Admin] Error reading waste data:', error);
    return res.status(500).json({ error: 'Gagal membaca data kelas sampah.' });
  }
};

/**
 * Update a waste class metadata (Economic value, tips, guides, tutorials)
 * PUT /api/admin/waste-data/:name
 */
export const updateWasteClass = async (req, res) => {
  const className = req.params.name;
  const updates = req.body || {};

  if (!className) {
    return res.status(400).json({ error: 'Nama kelas sampah wajib dicantumkan.' });
  }

  try {
    const currentMap = await getWasteDataMapAsync();
    if (!currentMap[className]) {
      return res.status(404).json({ error: `Kelas sampah "${className}" tidak ditemukan.` });
    }

    const mergedData = {
      ...currentMap[className],
      ...updates,
      category: updates.category || currentMap[className].category,
      economicValue: updates.economicValue || currentMap[className].economicValue,
    };

    const supabaseEnabled = isSupabaseAdminConfigured();
    let savedToSupabase = false;
    let savedToLocal = false;

    if (supabaseEnabled) {
      await updateWasteClassInSupabase(className, mergedData);
      savedToSupabase = true;
    }

    // Also update local JSON when running on a writable filesystem (non-Vercel)
    if (!process.env.VERCEL) {
      try {
        let localMap = getWasteDataMap();
        if (fs.existsSync(WASTE_DATA_PATH)) {
          localMap = JSON.parse(fs.readFileSync(WASTE_DATA_PATH, 'utf8'));
        }
        localMap[className] = mergedData;
        fs.writeFileSync(WASTE_DATA_PATH, JSON.stringify(localMap, null, 2), 'utf8');
        savedToLocal = true;
      } catch (fsErr) {
        if (!savedToSupabase) {
          throw fsErr;
        }
        console.warn('[Admin] Skipped local waste_data.json write:', fsErr.message);
      }
    }

    if (!savedToSupabase && !savedToLocal) {
      return res.status(500).json({
        error: 'Penyimpanan cloud Supabase belum dikonfigurasi untuk environment serverless.',
      });
    }

    // Invalidate in-memory cache
    reloadWasteDataMap();

    console.log(`[Admin] Waste class "${className}" updated (supabase=${savedToSupabase}, local=${savedToLocal}).`);
    return res.status(200).json({
      message: `Kelas sampah "${className}" berhasil diperbarui.`,
      data: mergedData,
    });
  } catch (error) {
    console.error('[Admin] Error updating waste data:', error);
    return res.status(500).json({ error: 'Gagal memperbarui data kelas sampah.' });
  }
};

/**
 * Get Admin Dashboard Overview Statistics
 * GET /api/admin/stats
 */
export const getAdminStats = async (req, res) => {
  try {
    const history = await getHistoryRecords();

    const totalScans = history.length;
    const categoryCounts = { organik: 0, anorganik: 0, B3: 0, unknown: 0 };
    const classDistribution = {};
    let totalConfidence = 0;

    history.forEach((item) => {
      const cat = (item.result?.category || 'unknown').toLowerCase();
      if (categoryCounts[cat] !== undefined) {
        categoryCounts[cat]++;
      } else if (cat === 'b3') {
        categoryCounts.B3++;
      } else {
        categoryCounts.unknown++;
      }

      const name = item.result?.name || 'Unknown';
      classDistribution[name] = (classDistribution[name] || 0) + 1;

      if (typeof item.result?.confidence === 'number') {
        totalConfidence += item.result.confidence;
      }
    });

    const avgConfidence = totalScans > 0 ? parseFloat((totalConfidence / totalScans).toFixed(2)) : 0;

    return res.status(200).json({
      totalScans,
      categoryCounts,
      classDistribution,
      avgConfidence,
      recentScans: history.slice(0, 10),
    });
  } catch (error) {
    console.error('[Admin] Error generating stats:', error);
    return res.status(500).json({ error: 'Gagal mengambil data statistik.' });
  }
};

/**
 * Get all scan history for Admin Audit tab
 * GET /api/admin/history
 */
export const getAdminHistory = async (req, res) => {
  try {
    const history = await getHistoryRecords();
    return res.status(200).json(history);
  } catch (error) {
    console.error('[Admin] Error fetching audit history:', error);
    return res.status(500).json({ error: 'Gagal mengambil data riwayat scan.' });
  }
};

/**
 * Delete a scan history item for data audit/moderation
 * DELETE /api/admin/history/:id
 */
export const deleteScanAudit = async (req, res) => {
  const { id } = req.params;

  if (!id) {
    return res.status(400).json({ error: 'ID riwayat wajib disertakan.' });
  }

  try {
    let deletedFromSupabase = false;
    let deletedFromLocal = false;

    if (isSupabaseAdminConfigured()) {
      deletedFromSupabase = Boolean(await deleteScanHistoryFromSupabase(id));
    }

    if (!process.env.VERCEL) {
      try {
        deletedFromLocal = HistoryModel.delete(id);
      } catch (localErr) {
        console.warn('[Admin] Skipped local history delete:', localErr.message);
      }
    }

    if (!deletedFromSupabase && !deletedFromLocal) {
      return res.status(404).json({ error: 'Riwayat scan tidak ditemukan atau sudah dihapus.' });
    }

    console.log(`[Admin] Scan item ${id} deleted (supabase=${deletedFromSupabase}, local=${deletedFromLocal}).`);
    return res.status(200).json({ message: 'Riwayat scan berhasil dihapus oleh admin.' });
  } catch (error) {
    console.error('[Admin] Error deleting scan item:', error);
    return res.status(500).json({ error: 'Gagal menghapus riwayat scan.' });
  }
};

/**
 * Get all user feedback from Supabase
 * GET /api/admin/feedback
 */
export const getAdminFeedback = async (req, res) => {
  try {
    if (!isSupabaseAdminConfigured()) {
      return res.status(200).json({
        configured: false,
        items: [],
      });
    }

    const items = await fetchAllFeedbackFromSupabase();
    return res.status(200).json({
      configured: true,
      items: items || [],
    });
  } catch (error) {
    console.error('[Admin] Error fetching feedback:', error);
    return res.status(500).json({ error: 'Gagal mengambil ulasan pengguna dari Supabase.' });
  }
};
