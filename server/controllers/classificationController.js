import { tfHelper } from '../utils/tfHelper.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import HistoryModel from '../models/HistoryModel.js';
import { localFileHandler } from '../localFileHandler.js';
import sharp from 'sharp';
import {
  isSupabaseAdminConfigured,
  fetchWasteClassesFromSupabase,
} from '../services/supabaseAdmin.js';

// Set to 'graph' for tfjs_graph_model or 'layers' for layers-model

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Class labels
const CLASS_LABELS = {
  0: 'Botol Plastik',
  1: 'Kaca',
  2: 'Kardus dan Kertas',
  3: 'Makanan Sisa',
  4: 'Metal',
  5: 'Pakaian',
  6: 'Plastik',
  7: 'Sisa Buah dan Sayur',
  8: 'Tumbuhan',
  9: 'battery'
};

// Dynamic waste data path
const WASTE_DATA_PATH = path.join(__dirname, '../data/waste_data.json');
let cachedWasteDataMap = null;

export const getWasteDataMap = () => {
  if (cachedWasteDataMap) return cachedWasteDataMap;
  try {
    if (fs.existsSync(WASTE_DATA_PATH)) {
      cachedWasteDataMap = JSON.parse(fs.readFileSync(WASTE_DATA_PATH, 'utf8'));
      return cachedWasteDataMap;
    }
  } catch (err) {
    console.error('[WasteData] Failed to load waste_data.json:', err);
  }
  return {};
};

export const reloadWasteDataMap = () => {
  cachedWasteDataMap = null;
  return getWasteDataMap();
};

/**
 * Loads waste class metadata from Supabase when configured (ensuring fresh data across
 * serverless instances), falling back to local waste_data.json otherwise.
 */
export const getWasteDataMapAsync = async () => {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabaseMap = await fetchWasteClassesFromSupabase();
      if (supabaseMap && Object.keys(supabaseMap).length > 0) {
        cachedWasteDataMap = supabaseMap;
        return supabaseMap;
      }
    } catch (err) {
      console.error('[WasteData] Supabase fetch failed, falling back to local JSON:', err.message);
    }
  }
  return getWasteDataMap();
};

// --- Model Loading (Singleton) ---
let model = null;

async function loadModel() {
  if (model) return model;
  const modelPath = path.join(__dirname, '../data/tfjs_model/model.json');
  console.log('[AI] Loading TensorFlow.js model from:', modelPath);
  // Use localFileHandler for both graph and layers models from filesystem
  model = await tfHelper.loadGraphModel(localFileHandler(modelPath));
  console.log('[AI] Model loaded and ready.');
  return model;
}

export const __resetModelForTesting = () => {
  model = null;
};

// Pre-load waste data & AI model when server starts
getWasteDataMap();
loadModel().catch(err => console.error('[AI] Failed to pre-load model:', err));


// --- Image Preprocessing ---
async function preprocessImage(imagePath) {
  // Read file to buffer first to avoid file locking on Windows
  const imageBuffer = fs.readFileSync(imagePath);

  // Use sharp to resize and get raw pixel data (RGB, 224x224)
  const { data, info } = await sharp(imageBuffer)
    .resize(224, 224)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Convert to Float32Array and normalize to [0, 1]
  const float32Data = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    float32Data[i] = data[i] / 255.0;
  }

  // Create tensor with shape [1, 224, 224, 3]
  return tfHelper.tensor4d(float32Data, [1, info.height, info.width, info.channels]);
}


// --- Controller ---
export const classifyWaste = async (req, res, next) => {
  const imagePath = req.file?.path;

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided for classification' });
    }

    // Create small thumbnail from the uploaded image for storage efficiency
    let thumbnailBase64 = null;
    try {
      const thumbnailBuffer = await sharp(imagePath)
        .resize(200, 200, { fit: 'inside' })
        .jpeg({ quality: 70 })
        .toBuffer();
      thumbnailBase64 = 'data:image/jpeg;base64,' + thumbnailBuffer.toString('base64');
    } catch (err) {
      console.error('[Thumbnail] Failed to create thumbnail:', err);
      // Fallback: we could still proceed without thumbnail or try a simpler way
    }

    // Load model and preprocess image
    const aiModel = await loadModel();
    
    let inputTensor = null;
    let outputTensor = null;
    let probabilities = null;

    try {
      inputTensor = await preprocessImage(imagePath);

      // Run inference - graph models use execute() with named inputs
      // Input name comes from model.json signature: 'input_layer_2'
      const outputMap = aiModel.execute({ 'input_layer_2': inputTensor });
      // Output can be a tensor or named map, handle both cases
      outputTensor = Array.isArray(outputMap) ? outputMap[0] : outputMap;
      probabilities = await outputTensor.data();
    } finally {
      // Guaranteed cleanup of tensors to prevent server memory leaks
      if (inputTensor) inputTensor.dispose();
      if (outputTensor) outputTensor.dispose();
    }

    // Find class with highest probability
    let maxProb = -1;
    let classIndex = -1;
    for (let i = 0; i < probabilities.length; i++) {
      if (probabilities[i] > maxProb) {
        maxProb = probabilities[i];
        classIndex = i;
      }
    }

    const predictedLabelName = CLASS_LABELS[classIndex] || 'Unknown';
    const wasteDataMap = await getWasteDataMapAsync();
    const richData = wasteDataMap[predictedLabelName] || {};
    const confidence = parseFloat((maxProb * 100).toFixed(2));

    console.log(`[AI] Predicted: ${predictedLabelName} (${confidence}%)`);

    const finalResult = {
      name: predictedLabelName,
      category: richData.category || 'unknown',
      confidence,
      description: richData.description || 'Tidak ada deskripsi',
      recyclingTips: richData.recyclingTips || [],
      recyclingPotential: richData.recyclingPotential || [],
      disposalGuide: richData.disposalGuide || '-',
      environmentalImpact: richData.environmentalImpact || null,
      decompositionTime: richData.decompositionTime || '-',
      economicValue: richData.economicValue || null,
      youtubeTutorials: richData.youtubeTutorials || [],
    };

    // Save to history
    const historyItem = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      imageBase64: thumbnailBase64,
      result: finalResult
    };

    try {
      HistoryModel.add(historyItem);
    } catch (historyErr) {
      console.warn('[History] Skipped local JSON write:', historyErr.message);
    }

    // Cleanup uploaded image
    fs.unlink(imagePath, (err) => {
      if (err) console.error('[Cleanup] Error deleting uploaded file:', err);
    });

    return res.status(200).json(historyItem);

  } catch (error) {
    // Cleanup on error
    if (imagePath) {
      fs.unlink(imagePath, () => {});
    }
    next(error);
  }
};
