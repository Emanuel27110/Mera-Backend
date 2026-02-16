import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import cloudinary from '../config/cloudinary.js';

// @desc    Obtener todos los productos
// @route   GET /api/products
// @access  Public
export const getProducts = async (req, res) => {
  try {
    const { categoria, categoriaPadre, destacado, admin, search } = req.query;
    
    let filter = {};
    
    // Si no es una petición de admin, solo mostrar productos activos
    if (admin !== 'true') {
      filter.activo = true;
    }
    
    // Filtrar por subcategoría específica (ObjectId)
    if (categoria) {
      // Validar que sea un ObjectId válido
      if (mongoose.Types.ObjectId.isValid(categoria)) {
        filter.categoria = categoria;
      } else {
        // Si no es un ObjectId válido, ignorar el filtro
        console.warn(`Filtro de categoría inválido ignorado: ${categoria}`);
      }
    }
    
    // Filtrar por categoría padre (INDUMENTARIA, ACCESORIOS, SUBLIMACIÓN)
    if (categoriaPadre) {
      // Buscar todas las subcategorías de esa categoría padre
      const subcategorias = await Category.find({ 
        categoriaPadre: categoriaPadre.toUpperCase(),
        activa: true 
      });
      const subcategoriaIds = subcategorias.map(sub => sub._id);
      filter.categoria = { $in: subcategoriaIds };
    }
    
    if (destacado) filter.destacado = destacado === 'true';
    
    // Búsqueda por texto
    if (search) {
      filter.$or = [
        { nombre: { $regex: search, $options: 'i' } },
        { descripcion: { $regex: search, $options: 'i' } }
      ];
    }
    
    const products = await Product.find(filter)
      .populate('categoria', 'nombre categoriaPadre imagen') // Traer info de la subcategoría
      .sort({ createdAt: -1 });
    
    res.json(products);
  } catch (error) {
    console.error('Error en getProducts:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Obtener un producto por ID
// @route   GET /api/products/:id
// @access  Public
export const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('categoria', 'nombre categoriaPadre descripcion imagen');
    
    if (product) {
      res.json(product);
    } else {
      res.status(404).json({ message: 'Producto no encontrado' });
    }
  } catch (error) {
    console.error('Error en getProductById:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Crear producto (ADMIN)
// @route   POST /api/products
// @access  Private/Admin
export const createProduct = async (req, res) => {
  try {
    const { nombre, descripcion, precio, categoria, talles, destacado } = req.body;
    
    // Validar que la categoría existe
    const categoryExists = await Category.findById(categoria);
    if (!categoryExists) {
      return res.status(400).json({ message: 'La subcategoría seleccionada no existe' });
    }
    
    const product = await Product.create({
      nombre,
      descripcion,
      precio,
      categoria, // Ahora es un ObjectId
      talles: talles || [],
      destacado: destacado || false,
      imagenes: []
    });
    
    // Devolver con populate
    const populatedProduct = await Product.findById(product._id)
      .populate('categoria', 'nombre categoriaPadre imagen');
    
    res.status(201).json(populatedProduct);
  } catch (error) {
    console.error('Error en createProduct:', error);
    res.status(500).json({ message: 'Error del servidor', error: error.message });
  }
};

// @desc    Subir imágenes a producto (ADMIN)
// @route   POST /api/products/:id/images
// @access  Private/Admin
export const uploadProductImages = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }
    
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No se enviaron imágenes' });
    }
     
    // Función helper para subir usando buffer
    const uploadFromBuffer = (buffer) => {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: 'tienda-agus/productos',
            transformation: [
              { width: 800, height: 800, crop: 'limit' },
              { quality: 'auto' }
            ]
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        
        stream.end(buffer);
      });
    };
    
    // Subir cada imagen a Cloudinary usando buffer
    const uploadPromises = req.files.map(file => uploadFromBuffer(file.buffer));
    
    const results = await Promise.all(uploadPromises);
    
    // Agregar URLs de imágenes al producto
    const newImages = results.map(result => ({
      url: result.secure_url,
      public_id: result.public_id
    }));
    
    product.imagenes.push(...newImages);
    await product.save();
    
    // Devolver con populate
    const populatedProduct = await Product.findById(product._id)
      .populate('categoria', 'nombre categoriaPadre imagen');
    
    res.json(populatedProduct);
  } catch (error) {
    console.error('Error en uploadProductImages:', error);
    res.status(500).json({ message: 'Error al subir imágenes', error: error.message });
  }
};
// @desc    Actualizar producto (ADMIN)
// @route   PUT /api/products/:id
// @access  Private/Admin
export const updateProduct = async (req, res) => {
  try {
    const { nombre, descripcion, precio, categoria, talles, destacado, activo } = req.body;
    
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }
    
    // Validar categoría si se está actualizando
    if (categoria) {
      const categoryExists = await Category.findById(categoria);
      if (!categoryExists) {
        return res.status(400).json({ message: 'La subcategoría seleccionada no existe' });
      }
      product.categoria = categoria;
    }
    
    product.nombre = nombre || product.nombre;
    product.descripcion = descripcion || product.descripcion;
    product.precio = precio || product.precio;
    product.talles = talles || product.talles;
    product.destacado = destacado !== undefined ? destacado : product.destacado;
    product.activo = activo !== undefined ? activo : product.activo;
    
    await product.save();
    
    // Devolver con populate
    const updatedProduct = await Product.findById(product._id)
      .populate('categoria', 'nombre categoriaPadre imagen');
    
    res.json(updatedProduct);
  } catch (error) {
    console.error('Error en updateProduct:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Eliminar producto (ADMIN)
// @route   DELETE /api/products/:id
// @access  Private/Admin
export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }
    
    // Eliminar imágenes de Cloudinary
    if (product.imagenes && product.imagenes.length > 0) {
      const deletePromises = product.imagenes.map(img => 
        cloudinary.uploader.destroy(img.public_id)
      );
      await Promise.all(deletePromises);
    }
    
    await Product.findByIdAndDelete(req.params.id);
    
    res.json({ message: 'Producto eliminado' });
  } catch (error) {
    console.error('Error en deleteProduct:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Eliminar imagen de producto (ADMIN)
// @route   DELETE /api/products/:id/images/:imageId
// @access  Private/Admin
export const deleteProductImage = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' });
    }
    
    const imageToDelete = product.imagenes.find(
      img => img._id.toString() === req.params.imageId
    );
    
    if (!imageToDelete) {
      return res.status(404).json({ message: 'Imagen no encontrada' });
    }
    
    // Eliminar de Cloudinary
    await cloudinary.uploader.destroy(imageToDelete.public_id);
    
    // Eliminar del array
    product.imagenes = product.imagenes.filter(
      img => img._id.toString() !== req.params.imageId
    );
    
    await product.save();
    
    // Devolver con populate
    const updatedProduct = await Product.findById(product._id)
      .populate('categoria', 'nombre categoriaPadre imagen');
    
    res.json(updatedProduct);
  } catch (error) {
    console.error('Error en deleteProductImage:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Subir diseño personalizado
// @route   POST /api/products/upload-custom-design
// @access  Public
export const uploadCustomDesign = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No se envió ninguna imagen' });
    }

    const file = req.files[0];

    // Función helper para subir usando buffer
    const uploadFromBuffer = (buffer) => {
      return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: 'tienda-agus/disenos-custom',
            transformation: [
              { width: 800, height: 800, crop: 'limit' },
              { quality: 'auto' }
            ]
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
        
        stream.end(buffer);
      });
    };

    const result = await uploadFromBuffer(file.buffer);

    res.json({
      url: result.secure_url,
      public_id: result.public_id
    });
  } catch (error) {
    console.error('Error al subir diseño custom:', error);
    res.status(500).json({ message: 'Error al subir el diseño' });
  }
};