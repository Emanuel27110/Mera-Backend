import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Obtener directorio actual en ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Cargar .env desde la raíz del backend
dotenv.config({ path: join(__dirname, '.env') });

// Importar modelos después de cargar .env
const Category = (await import('./models/Category.js')).default;
const Product = (await import('./models/Product.js')).default;

/**
 * SCRIPT DE MIGRACIÓN - SISTEMA DE CATEGORÍAS
 * 
 * Este script hace lo siguiente:
 * 1. Convierte categorías existentes en subcategorías
 * 2. Asigna categoría padre a cada una
 * 3. Actualiza productos para usar ObjectId en vez de String
 * 
 * IMPORTANTE: Hacer backup de la base de datos antes de ejecutar
 */

const migrarCategorias = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
    
    if (!mongoUri) {
      throw new Error('No se encontró MONGODB_URI ni MONGO_URI en el .env');
    }
    
    await mongoose.connect(mongoUri);
    console.log('✅ Conectado a MongoDB');

    // PASO 1: Mapeo manual de categorías existentes a categorías padre
    // AJUSTÁ ESTO SEGÚN TUS CATEGORÍAS ACTUALES
    const categoriaMapping = {
      // Mayúsculas
      'Buzos': 'INDUMENTARIA',
      'Remeras': 'INDUMENTARIA',
      'Pantalones': 'INDUMENTARIA',
      'Camperas': 'INDUMENTARIA',
      'Gorras': 'ACCESORIOS',
      'Bolsos': 'ACCESORIOS',
      'Mochilas': 'ACCESORIOS',
      'Tazas': 'SUBLIMACIÓN',
      'Mouse Pads': 'SUBLIMACIÓN',
      'Azulejos': 'SUBLIMACIÓN',
      // Minúsculas
      'buzos': 'INDUMENTARIA',
      'remeras': 'INDUMENTARIA',
      'pantalones': 'INDUMENTARIA',
      'camperas': 'INDUMENTARIA',
      'gorras': 'ACCESORIOS',
      'bolsos': 'ACCESORIOS',
      'mochilas': 'ACCESORIOS',
      'tazas': 'SUBLIMACIÓN',
      'mouse pads': 'SUBLIMACIÓN',
      'azulejos': 'SUBLIMACIÓN',
      // Otros (ajustar según necesites)
      'Cine': 'SUBLIMACIÓN'  // Asumiendo que es para estampados de películas
    };

    // PASO 2: Actualizar categorías existentes
    console.log('\n📝 Actualizando categorías existentes...');
    
    const categoriasExistentes = await Category.find({});
    
    for (const cat of categoriasExistentes) {
      const categoriaPadre = categoriaMapping[cat.nombre];
      
      if (!categoriaPadre) {
        console.warn(`⚠️  No se encontró categoría padre para: ${cat.nombre}`);
        console.warn('   Por favor, actualízala manualmente o agrégala al mapping');
        continue;
      }
      
      cat.categoriaPadre = categoriaPadre;
      
      // Agregar estructura de imagen vacía si no existe
      if (!cat.imagen) {
        cat.imagen = { url: '', public_id: '' };
      }
      
      await cat.save();
      console.log(`✅ ${cat.nombre} → ${categoriaPadre}`);
    }

    // PASO 3: Actualizar productos
    console.log('\n📝 Actualizando productos...');
    
    const productosAntiguos = await Product.find({});
    let productosActualizados = 0;
    let productosConError = 0;
    
    for (const producto of productosAntiguos) {
      try {
        // Si categoria ya es un ObjectId, skip
        if (mongoose.Types.ObjectId.isValid(producto.categoria) && 
            typeof producto.categoria === 'object') {
          console.log(`⏭️  ${producto.nombre} - Ya tiene ObjectId`);
          continue;
        }
        
        // Buscar la categoría por nombre (ignorando mayúsculas/minúsculas)
        const nombreCategoria = typeof producto.categoria === 'string' 
          ? producto.categoria 
          : producto.subcategoria;
        
        const categoria = await Category.findOne({ 
          nombre: { $regex: new RegExp(`^${nombreCategoria}$`, 'i') }
        });
        
        if (!categoria) {
          console.error(`❌ No se encontró categoría para: ${producto.nombre} (buscaba: ${nombreCategoria})`);
          productosConError++;
          continue;
        }
        
        // Actualizar directamente en la BD
        await Product.updateOne(
          { _id: producto._id },
          { 
            $set: { categoria: categoria._id },
            $unset: { subcategoria: "" } // Eliminar campo subcategoria
          }
        );
        
        productosActualizados++;
        console.log(`✅ ${producto.nombre} → ${categoria.nombre} (${categoria.categoriaPadre})`);
        
      } catch (error) {
        console.error(`❌ Error con producto ${producto.nombre}:`, error.message);
        productosConError++;
      }
    }

    // RESUMEN
    console.log('\n' + '='.repeat(50));
    console.log('📊 RESUMEN DE MIGRACIÓN');
    console.log('='.repeat(50));
    console.log(`✅ Categorías actualizadas: ${categoriasExistentes.length}`);
    console.log(`✅ Productos actualizados: ${productosActualizados}`);
    console.log(`❌ Productos con error: ${productosConError}`);
    console.log('='.repeat(50));
    
    if (productosConError > 0) {
      console.log('\n⚠️  Algunos productos no se pudieron migrar.');
      console.log('   Revísalos manualmente en el panel de admin.');
    } else {
      console.log('\n🎉 ¡Migración completada exitosamente!');
    }

  } catch (error) {
    console.error('❌ Error en la migración:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n👋 Desconectado de MongoDB');
  }
};

// Ejecutar migración
console.log('🚀 Iniciando migración del sistema de categorías...\n');
migrarCategorias();