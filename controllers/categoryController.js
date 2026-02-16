import Category, { CATEGORIAS_FIJAS } from '../models/Category.js';
import cloudinary from '../config/cloudinary.js';

// @desc    Obtener categorías fijas del sistema
// @route   GET /api/categories/fixed
// @access  Public
export const getFixedCategories = async (req, res) => {
  try {
    res.json(CATEGORIAS_FIJAS);
  } catch (error) {
    console.error('Error en getFixedCategories:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Obtener todas las subcategorías (agrupadas por categoría padre)
// @route   GET /api/categories
// @access  Public
export const getCategories = async (req, res) => {
  try {
    const { admin, categoriaPadre } = req.query;
    
    let filter = {};
    
    // Si no es admin, solo mostrar activas
    if (admin !== 'true') {
      filter.activa = true;
    }
    
    // Filtrar por categoría padre si se especifica
    if (categoriaPadre) {
      filter.categoriaPadre = categoriaPadre.toUpperCase();
    }
    
    const categories = await Category.find(filter).sort({ categoriaPadre: 1, orden: 1, nombre: 1 });
    
    res.json(categories);
  } catch (error) {
    console.error('Error en getCategories:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Obtener subcategorías agrupadas por categoría padre
// @route   GET /api/categories/grouped
// @access  Public
export const getCategoriesGrouped = async (req, res) => {
  try {
    const { admin } = req.query;
    
    let filter = {};
    if (admin !== 'true') {
      filter.activa = true;
    }
    
    const categories = await Category.find(filter).sort({ orden: 1, nombre: 1 });
    
    // Agrupar por categoría padre
    const grouped = CATEGORIAS_FIJAS.reduce((acc, categoriaPadre) => {
      acc[categoriaPadre] = categories.filter(cat => cat.categoriaPadre === categoriaPadre);
      return acc;
    }, {});
    
    res.json(grouped);
  } catch (error) {
    console.error('Error en getCategoriesGrouped:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Crear subcategoría (ADMIN)
// @route   POST /api/categories
// @access  Private/Admin
export const createCategory = async (req, res) => {
  try {
    const { nombre, descripcion, categoriaPadre, orden, showInNavbar } = req.body;
    
    // Validar que la categoría padre sea válida
    if (!CATEGORIAS_FIJAS.includes(categoriaPadre?.toUpperCase())) {
      return res.status(400).json({ 
        message: `La categoría padre debe ser una de: ${CATEGORIAS_FIJAS.join(', ')}` 
      });
    }
    
    const category = await Category.create({
      nombre,
      descripcion,
      categoriaPadre: categoriaPadre.toUpperCase(),
      showInNavbar: showInNavbar || false,
      orden: orden || 0,
      imagen: { url: '', public_id: '' }
    });
    
    res.status(201).json(category);
  } catch (error) {
    console.error('Error en createCategory:', error);
    res.status(400).json({ 
      message: error.code === 11000 ? 'La subcategoría ya existe' : 'Error al crear subcategoría',
      error: error.message 
    });
  }
};

// @desc    Subir imagen a subcategoría (ADMIN)
// @route   POST /api/categories/:id/image
// @access  Private/Admin
export const uploadCategoryImage = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    
    if (!category) {
      return res.status(404).json({ message: 'Subcategoría no encontrada' });
    }
    
    if (!req.file) {
      return res.status(400).json({ message: 'No se envió ninguna imagen' });
    }
    
    // Si ya tiene imagen, eliminar la anterior de Cloudinary
    if (category.imagen?.public_id) {
      await cloudinary.uploader.destroy(category.imagen.public_id);
    }
    
    // Subir nueva imagen a Cloudinary usando BUFFER (no path)
    const uploadStream = () => {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: 'tienda-agus/categorias',
            transformation: [
              { width: 600, height: 400, crop: 'fill' },
              { quality: 'auto' }
            ]
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        
        // Usar buffer en lugar de path
        stream.end(req.file.buffer);
      });
    };
    
    const result = await uploadStream();
    
    category.imagen = {
      url: result.secure_url,
      public_id: result.public_id
    };
    
    await category.save();
    
    res.json(category);
  } catch (error) {
    console.error('Error en uploadCategoryImage:', error);
    res.status(500).json({ message: 'Error al subir imagen', error: error.message });
  }
};

// @desc    Actualizar subcategoría (ADMIN)
// @route   PUT /api/categories/:id
// @access  Private/Admin
export const updateCategory = async (req, res) => {
  try {
    const { nombre, descripcion, categoriaPadre, activa, orden, showInNavbar } = req.body;
    
    const category = await Category.findById(req.params.id);
    
    if (!category) {
      return res.status(404).json({ message: 'Subcategoría no encontrada' });
    }
    
    // Validar categoría padre si se está actualizando
    if (categoriaPadre && !CATEGORIAS_FIJAS.includes(categoriaPadre.toUpperCase())) {
      return res.status(400).json({ 
        message: `La categoría padre debe ser una de: ${CATEGORIAS_FIJAS.join(', ')}` 
      });
    }
    
    category.nombre = nombre || category.nombre;
    category.descripcion = descripcion !== undefined ? descripcion : category.descripcion;
    category.categoriaPadre = categoriaPadre ? categoriaPadre.toUpperCase() : category.categoriaPadre;
    category.activa = activa !== undefined ? activa : category.activa;
    category.showInNavbar = showInNavbar !== undefined ? showInNavbar : category.showInNavbar;
    category.orden = orden !== undefined ? orden : category.orden;
    
    const updatedCategory = await category.save();
    
    res.json(updatedCategory);
  } catch (error) {
    console.error('Error en updateCategory:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Eliminar imagen de subcategoría (ADMIN)
// @route   DELETE /api/categories/:id/image
// @access  Private/Admin
export const deleteCategoryImage = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    
    if (!category) {
      return res.status(404).json({ message: 'Subcategoría no encontrada' });
    }
    
    if (category.imagen?.public_id) {
      await cloudinary.uploader.destroy(category.imagen.public_id);
    }
    
    category.imagen = { url: '', public_id: '' };
    await category.save();
    
    res.json(category);
  } catch (error) {
    console.error('Error en deleteCategoryImage:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Eliminar subcategoría (ADMIN)
// @route   DELETE /api/categories/:id
// @access  Private/Admin
export const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    
    if (!category) {
      return res.status(404).json({ message: 'Subcategoría no encontrada' });
    }
    
    // Eliminar imagen de Cloudinary si existe
    if (category.imagen?.public_id) {
      await cloudinary.uploader.destroy(category.imagen.public_id);
    }
    
    await Category.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Subcategoría eliminada' });
  } catch (error) {
    console.error('Error en deleteCategory:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};