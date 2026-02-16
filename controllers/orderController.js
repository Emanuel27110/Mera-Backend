import Order from '../models/Order.js';
import Product from '../models/Product.js';

// @desc    Crear nuevo pedido
// @route   POST /api/orders
// @access  Private
export const createOrder = async (req, res) => {
  try {
    const { productos, direccionEnvio, metodoPago, notas } = req.body;

    if (!productos || productos.length === 0) {
      return res.status(400).json({ message: 'No hay productos en el pedido' });
    }

    // Validar productos y stock (pero NO descontar todavía)
    const productosConDetalles = await Promise.all(
      productos.map(async (item) => {
        const product = await Product.findById(item.producto);
        
        if (!product) {
          throw new Error(`Producto ${item.producto} no encontrado`);
        }

        const talleInfo = product.talles.find(t => t.talle === item.talle);
        
        if (!talleInfo) {
          throw new Error(`Talle ${item.talle} no disponible para ${product.nombre}`);
        }

        if (talleInfo.stock < item.cantidad) {
          throw new Error(`Stock insuficiente para ${product.nombre} - Talle ${item.talle}`);
        }

        return {
          producto: product._id,
          nombre: product.nombre,
          precio: product.precio,
          cantidad: item.cantidad,
          talle: item.talle,
          imagen: product.imagenes && product.imagenes.length > 0 ? product.imagenes[0].url : null
        };
      })
    );

    // Calcular total
    const total = productosConDetalles.reduce(
      (sum, item) => sum + item.precio * item.cantidad,
      0
    );

    // Crear pedido SIN descontar stock
    const order = await Order.create({
      usuario: req.user._id,
      productos: productosConDetalles,
      direccionEnvio,
      metodoPago,
      total,
      notas: notas || '',
      estado: 'pendiente_confirmacion',
      estadoPago: 'pendiente',
      stockReservado: false
    });

    const orderPopulated = await Order.findById(order._id).populate('usuario', 'nombre apellido email telefono');

    res.status(201).json(orderPopulated);
  } catch (error) {
    console.error('Error en createOrder:', error);
    res.status(400).json({ message: error.message });
  }
};

// @desc    Obtener pedidos del usuario logueado
// @route   GET /api/orders/myorders
// @access  Private
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ usuario: req.user._id })
      .sort({ createdAt: -1 })
      .populate('productos.producto', 'nombre');

    res.json(orders);
  } catch (error) {
    console.error('Error en getMyOrders:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Obtener pedido por ID
// @route   GET /api/orders/:id
// @access  Private
export const getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('usuario', 'nombre apellido email telefono')
      .populate('productos.producto', 'nombre');

    if (!order) {
      return res.status(404).json({ message: 'Pedido no encontrado' });
    }

    // Verificar que el pedido pertenece al usuario o es admin
    if (order.usuario._id.toString() !== req.user._id.toString() && !req.user.isAdmin) {
      return res.status(403).json({ message: 'No autorizado para ver este pedido' });
    }

    res.json(order);
  } catch (error) {
    console.error('Error en getOrderById:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Obtener todos los pedidos (ADMIN)
// @route   GET /api/orders
// @access  Private/Admin
export const getAllOrders = async (req, res) => {
  try {
    const { estado } = req.query;
    
    let filter = {};
    if (estado) filter.estado = estado;

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate('usuario', 'nombre apellido email telefono');

    res.json(orders);
  } catch (error) {
    console.error('Error en getAllOrders:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Actualizar estado del pedido (ADMIN)
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
export const updateOrderStatus = async (req, res) => {
  try {
    const { estado } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Pedido no encontrado' });
    }

    const estadosValidos = ['pendiente_confirmacion', 'confirmado', 'en_preparacion', 'enviado', 'entregado', 'cancelado'];
    
    if (!estadosValidos.includes(estado)) {
      return res.status(400).json({ message: 'Estado inválido' });
    }

    order.estado = estado;
    const updatedOrder = await order.save();

    res.json(updatedOrder);
  } catch (error) {
    console.error('Error en updateOrderStatus:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Actualizar estado de pago (ADMIN)
// @route   PUT /api/orders/:id/payment
// @access  Private/Admin
export const updateOrderPaymentStatus = async (req, res) => {
  try {
    const { estadoPago } = req.body;

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Pedido no encontrado' });
    }

    const estadosValidos = ['pendiente', 'pagado', 'rechazado'];
    
    if (!estadosValidos.includes(estadoPago)) {
      return res.status(400).json({ message: 'Estado de pago inválido' });
    }

    order.estadoPago = estadoPago;
    const updatedOrder = await order.save();
    
    const orderPopulated = await Order.findById(updatedOrder._id).populate('usuario', 'nombre apellido email telefono');

    res.json(orderPopulated);
  } catch (error) {
    console.error('Error en updateOrderPaymentStatus:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Cancelar pedido
// @route   PUT /api/orders/:id/cancel
// @access  Private (usuario propio) o Admin
export const cancelOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    
    if (!order) {
      return res.status(404).json({ message: 'Pedido no encontrado' });
    }

    // Verificar que sea el usuario dueño del pedido o un admin
    if (order.usuario.toString() !== req.user._id.toString() && !req.user.isAdmin) {
      return res.status(403).json({ message: 'No autorizado' });
    }

    // Solo se puede cancelar si está pendiente_confirmacion, confirmado o en_preparacion
    if (!['pendiente_confirmacion', 'confirmado', 'en_preparacion'].includes(order.estado)) {
      return res.status(400).json({ message: 'Este pedido no se puede cancelar' });
    }

    // Devolver stock solo si fue confirmado (si el stock ya se descontó)
    if (order.stockReservado) {
      for (const item of order.productos) {
        const product = await Product.findById(item.producto);
        
        if (product) {
          const talleIndex = product.talles.findIndex(t => t.talle === item.talle);
          
          if (talleIndex !== -1) {
            product.talles[talleIndex].stock += item.cantidad;
            await product.save();
          }
        }
      }
    }

    order.estado = 'cancelado';
    await order.save();

    res.json(order);
  } catch (error) {
    console.error('Error en cancelOrder:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Confirmar pedido y descontar stock (ADMIN)
// @route   PUT /api/orders/:id/confirm
// @access  Private/Admin
export const confirmOrder = async (req, res) => {
  try {
    const { notasAdmin } = req.body;
    
    const order = await Order.findById(req.params.id);
    
    if (!order) {
      return res.status(404).json({ message: 'Pedido no encontrado' });
    }

    if (order.estado !== 'pendiente_confirmacion') {
      return res.status(400).json({ message: 'Este pedido ya fue confirmado o cancelado' });
    }

    // Verificar stock nuevamente y descontar
    for (const item of order.productos) {
      const product = await Product.findById(item.producto);
      
      if (!product) {
        return res.status(404).json({ message: `Producto ${item.nombre} no encontrado` });
      }

      const talleIndex = product.talles.findIndex(t => t.talle === item.talle);
      
      if (talleIndex === -1) {
        return res.status(400).json({ message: `Talle ${item.talle} no encontrado` });
      }

      if (product.talles[talleIndex].stock < item.cantidad) {
        return res.status(400).json({ 
          message: `Stock insuficiente para ${product.nombre} - Talle ${item.talle}. Stock actual: ${product.talles[talleIndex].stock}` 
        });
      }

      // Descontar stock
      product.talles[talleIndex].stock -= item.cantidad;
      await product.save();
    }

    // Actualizar orden
    order.estado = 'confirmado';
    order.stockReservado = true;
    order.notasAdmin = notasAdmin || '';
    
    await order.save();

    const orderPopulated = await Order.findById(order._id).populate('usuario', 'nombre apellido email telefono');

    res.json(orderPopulated);
  } catch (error) {
    console.error('Error en confirmOrder:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};