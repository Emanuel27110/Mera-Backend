import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  nombre: {
    type: String,
    required: [true, 'El nombre del producto es obligatorio'],
    trim: true
  },
  descripcion: {
    type: String,
    required: [true, 'La descripción es obligatoria']
  },
  precio: {
    type: Number,
    required: [true, 'El precio es obligatorio'],
    min: 0
  },
  // CAMBIO IMPORTANTE: Ahora es una referencia a Category (subcategoría)
  categoria: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'La categoría es obligatoria']
  },
  // ELIMINADO: Ya no necesitamos subcategoria porque categoria ya ES la subcategoría
  talles: [{
    talle: {
      type: String,
      required: true,
      enum: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Único']
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    }
  }],
  imagenes: [{
    url: String,
    public_id: String
  }],
  destacado: {
    type: Boolean,
    default: false
  },
  activo: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Índice para búsquedas por categoría
productSchema.index({ categoria: 1, activo: 1 });

const Product = mongoose.model('Product', productSchema);

export default Product;