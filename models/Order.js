import mongoose from 'mongoose';
import Product from './Product.js';

const orderSchema = new mongoose.Schema({
  usuario: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  productos: [
    {
      producto: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true
      },
      nombre: { type: String, required: true },
      precio: { type: Number, required: true },
      cantidad: { type: Number, required: true },
      talle: { type: String, required: true },
      imagen: { type: String }
    }
  ],
  direccionEnvio: {
    calle: { type: String, required: true },
    ciudad: { type: String, required: true },
    provincia: { type: String, required: true },
    codigoPostal: { type: String, required: true }
  },
  metodoPago: {
    type: String,
    enum: ['efectivo', 'transferencia', 'mercadopago'],
    required: true
  },
  estado: {
    type: String,
    enum: ['pendiente_confirmacion', 'confirmado', 'en_preparacion', 'enviado', 'entregado', 'cancelado'],
    default: 'pendiente_confirmacion'
  },
  estadoPago: {
    type: String,
    enum: ['pendiente', 'pagado', 'rechazado'],
    default: 'pendiente'
  },
  total: {
    type: Number,
    required: true
  },
  notas: {
    type: String
  },
  notasAdmin: {
    type: String
  },
  stockReservado: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

const Order = mongoose.model('Order', orderSchema);

export default Order;