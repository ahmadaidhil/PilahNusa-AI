import express from 'express';
import upload from '../middleware/upload.js';
import { classifyWaste } from '../controllers/classificationController.js';
import { getHistory, addHistoryItem, deleteHistoryItem } from '../controllers/historyController.js';
import { chatWithWasteAssistant } from '../controllers/chatbotController.js';
import { verifyAdminToken } from '../middleware/authMiddleware.js';
import {
  loginAdmin,
  getWasteClasses,
  updateWasteClass,
  getAdminStats,
  getAdminHistory,
  deleteScanAudit,
  getAdminFeedback,
} from '../controllers/adminController.js';

const router = express.Router();

// Classification route
router.post('/classifications', upload.single('image'), classifyWaste);

// Chatbot route
router.post('/chatbot', chatWithWasteAssistant);

// History routes
router.get('/history', getHistory);
router.post('/history', addHistoryItem);
router.delete('/history/:id', deleteHistoryItem);

// --- Admin Routes ---
// Public Admin Login
router.post('/admin/login', loginAdmin);

// Protected Admin Endpoints
router.get('/admin/stats', verifyAdminToken, getAdminStats);
router.get('/admin/waste-data', verifyAdminToken, getWasteClasses);
router.put('/admin/waste-data/:name', verifyAdminToken, updateWasteClass);
router.get('/admin/history', verifyAdminToken, getAdminHistory);
router.delete('/admin/history/:id', verifyAdminToken, deleteScanAudit);
router.get('/admin/feedback', verifyAdminToken, getAdminFeedback);

export default router;
