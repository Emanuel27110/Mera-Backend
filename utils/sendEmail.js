import nodemailer from 'nodemailer';

const sendEmail = async (options) => {
  // Crear transporter
  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  // Definir opciones del email
  const mailOptions = {
    from: `Tienda Agus <${process.env.EMAIL_USER}>`,
    to: options.email,
    subject: options.subject,
    html: options.message
  };

  // Enviar email
  await transporter.sendMail(mailOptions);
};

export default sendEmail;