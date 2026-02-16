import express from 'express';
import {
  getProducts,
  getProductById,
  createProduct,
  uploadProductImages,
  updateProduct,
  deleteProduct,
  deleteProductImage,
  uploadCustomDesign
} from '../controllers/productController.js';
import { protect, admin } from '../middleware/auth.js';
import upload from '../middleware/upload.js';

const router = express.Router();

// Rutas públicas
router.get('/', getProducts);
router.post('/upload-custom-design', upload.array('images', 1), uploadCustomDesign);
router.get('/:id', getProductById);

// Rutas admin
router.post('/', protect, admin, createProduct);
router.post('/:id/images', protect, admin, upload.array('images', 5), uploadProductImages);
router.put('/:id', protect, admin, updateProduct);
router.delete('/:id', protect, admin, deleteProduct);
router.delete('/:id/images/:imageId', protect, admin, deleteProductImage);

export default router;