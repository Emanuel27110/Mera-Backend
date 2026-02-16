import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

// Forzar carga del .env (por si no se cargó en server.js)
dotenv.config();

// 🔍 DEBUG: Ver qué valores está leyendo
console.log('\n📧 ===== EMAIL CONFIG DEBUG =====');
console.log('HOST:', process.env.EMAIL_HOST);
console.log('PORT:', process.env.EMAIL_PORT);
console.log('USER:', process.env.EMAIL_USER);
console.log('PASS:', process.env.EMAIL_PASS ? '✅ Configurado (' + process.env.EMAIL_PASS.substring(0, 4) + '...)' : '❌ NO configurado');
console.log('FRONTEND_URL:', process.env.FRONTEND_URL);
console.log('================================\n');

// Configurar transporter de Nodemailer
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT),
  secure: false, // true para 465, false para 587
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  tls: {
    rejectUnauthorized: false // Para evitar problemas de certificados
  }
});

// Verificar conexión al iniciar
transporter.verify(function(error, success) {
  if (error) {
    console.log('❌ Error conectando a Gmail:', error.message);
  } else {
    console.log('✅ Servidor de email listo para enviar mensajes');
  }
});

// Función para enviar email de verificación
export const sendVerificationEmail = async (email, nombre, verificationToken) => {
  const verificationUrl = `${process.env.FRONTEND_URL}/verify-email/${verificationToken}`;

  const mailOptions = {
    from: `"MERA'S" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: '✅ Verificá tu cuenta en MERA\'S',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body {
            font-family: 'Arial', sans-serif;
            background-color: #f5f7fa;
            margin: 0;
            padding: 0;
          }
          .container {
            max-width: 600px;
            margin: 40px auto;
            background-color: white;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
          }
          .header {
            background-color: #000000;
            color: white;
            padding: 30px;
            text-align: center;
          }
          .header h1 {
            margin: 0;
            font-size: 32px;
            font-style: italic;
            letter-spacing: 2px;
          }
          .content {
            padding: 40px 30px;
            color: #333;
          }
          .content h2 {
            color: #000;
            margin-top: 0;
          }
          .button {
            display: inline-block;
            background-color: #e74c3c;
            color: white;
            text-decoration: none;
            padding: 15px 40px;
            border-radius: 5px;
            margin: 20px 0;
            font-weight: bold;
            transition: background-color 0.3s;
          }
          .button:hover {
            background-color: #c0392b;
          }
          .footer {
            background-color: #f5f7fa;
            padding: 20px;
            text-align: center;
            color: #666;
            font-size: 14px;
          }
          .divider {
            border-top: 2px solid #e74c3c;
            margin: 30px 0;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>MERA'S</h1>
          </div>
          <div class="content">
            <h2>¡Hola ${nombre}! 👋</h2>
            <p>¡Bienvenido/a a MERA'S! Estamos emocionados de tenerte con nosotros.</p>
            <p>Para comenzar a disfrutar de nuestros productos y diseños personalizados, necesitamos que verifiques tu dirección de email.</p>
            
            <div style="text-align: center;">
              <a href="${verificationUrl}" class="button">VERIFICAR MI CUENTA</a>
            </div>

            <div class="divider"></div>

            <p style="font-size: 14px; color: #666;">
              Si no creaste una cuenta en MERA'S, podés ignorar este email.
            </p>
            
            <p style="font-size: 12px; color: #999;">
              Si el botón no funciona, copiá y pegá este link en tu navegador:<br>
              <a href="${verificationUrl}" style="color: #3498db;">${verificationUrl}</a>
            </p>
          </div>
          <div class="footer">
            <p>Este email fue enviado por MERA'S</p>
            <p>© ${new Date().getFullYear()} MERA'S - Todos los derechos reservados</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  try {
    console.log(`📧 Intentando enviar email a ${email}...`);
    await transporter.sendMail(mailOptions);
    console.log(`✅ Email de verificación enviado a ${email}`);
    return { success: true };
  } catch (error) {
    console.error('❌ Error enviando email:', error);
    return { success: false, error: error.message };
  }
};

// Función para enviar email de confirmación de pedido (para futuro)
export const sendOrderConfirmationEmail = async (email, nombre, orderNumber, total) => {
  const mailOptions = {
    from: `"MERA'S" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: `🛍️ Pedido Confirmado #${orderNumber} - MERA'S`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; background-color: #f5f7fa; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 40px auto; background-color: white; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
          .header { background-color: #000000; color: white; padding: 30px; text-align: center; }
          .header h1 { margin: 0; font-size: 32px; font-style: italic; letter-spacing: 2px; }
          .content { padding: 40px 30px; color: #333; }
          .footer { background-color: #f5f7fa; padding: 20px; text-align: center; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>MERA'S</h1>
          </div>
          <div class="content">
            <h2>¡Gracias por tu compra, ${nombre}! 🎉</h2>
            <p>Tu pedido <strong>#${orderNumber}</strong> ha sido confirmado.</p>
            <p><strong>Total:</strong> $${total.toLocaleString('es-AR')}</p>
            <p>Te notificaremos cuando tu pedido sea despachado.</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} MERA'S - Todos los derechos reservados</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Email de confirmación enviado a ${email}`);
  } catch (error) {
    console.error('❌ Error enviando email:', error);
  }
};

export default transporter;