import express from 'express';
import { 
  getFixedCategories,
  getCategories, 
  getCategoriesGrouped,
  createCategory, 
  updateCategory, 
  deleteCategory,
  uploadCategoryImage,
  deleteCategoryImage
} from '../controllers/categoryController.js';
import { protect, admin } from '../middleware/auth.js';
import upload from '../middleware/upload.js';

const router = express.Router();

// Rutas públicas
router.get('/fixed', getFixedCategories);              // Obtener categorías fijas
router.get('/grouped', getCategoriesGrouped);          // Obtener agrupadas
router.get('/', getCategories);                        // Obtener todas

// Rutas admin
router.post('/', protect, admin, createCategory);
router.put('/:id', protect, admin, updateCategory);
router.delete('/:id', protect, admin, deleteCategory);

// Rutas de imagen (admin)
router.post('/:id/image', protect, admin, upload.single('imagen'), uploadCategoryImage);
router.delete('/:id/image', protect, admin, deleteCategoryImage);

export default router;