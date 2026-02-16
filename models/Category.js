import mongoose from 'mongoose';

// Categorías fijas del sistema (no se guardan en BD, solo se usan para validación)
export const CATEGORIAS_FIJAS = ['INDUMENTARIA', 'ACCESORIOS', 'SUBLIMACIÓN'];

const categorySchema = new mongoose.Schema({
  nombre: {
    type: String,
    required: [true, 'El nombre de la categoría es obligatorio'],
    unique: true,
    trim: true
  },
  descripcion: {
    type: String,
    trim: true
  },
  // NUEVO: Categoría padre (debe ser una de las 3 fijas)
  categoriaPadre: {
    type: String,
    required: [true, 'La categoría padre es obligatoria'],
    enum: CATEGORIAS_FIJAS,
    uppercase: true
  },
  // NUEVO: Imagen de la subcategoría
  imagen: {
    url: {
      type: String,
      default: ''
    },
    public_id: {
      type: String,
      default: ''
    }
  },
  activa: {
    type: Boolean,
    default: true
  },
  showInNavbar: {
    type: Boolean,
    default: false
  },
  orden: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Índice para búsquedas por categoría padre
categorySchema.index({ categoriaPadre: 1, activa: 1 });

const Category = mongoose.model('Category', categorySchema);

export default Category;