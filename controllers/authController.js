import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { sendVerificationEmail } from '../config/emailConfig.js';

// Generar JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d'
  });
};

// @desc    Registrar nuevo usuario
// @route   POST /api/auth/register
// @access  Public
export const register = async (req, res) => {
  try {
    const { nombre, apellido, email, password, telefono } = req.body;

    // Verificar si el usuario ya existe
    const userExists = await User.findOne({ email });

    if (userExists) {
      return res.status(400).json({ message: 'El usuario ya existe' });
    }

    // Generar token de verificación
    const verificationToken = crypto.randomBytes(32).toString('hex');

    // Crear usuario (NO verificado por defecto)
    const user = await User.create({
      nombre,
      apellido,
      email,
      password,
      telefono,
      isVerified: false, // Usuario NO verificado hasta que confirme email
      verificationToken
    });

    if (user) {
      // Enviar email de verificación
      const emailResult = await sendVerificationEmail(email, nombre, verificationToken);

      if (!emailResult.success) {
        console.error('Error enviando email de verificación:', emailResult.error);
        // Aún así permitimos el registro, pero avisamos
      }

      // NO generamos token JWT hasta que verifique el email
      res.status(201).json({
        message: 'Usuario registrado exitosamente. Por favor verificá tu email para activar tu cuenta.',
        emailSent: emailResult.success,
        email: user.email
      });
    } else {
      res.status(400).json({ message: 'Datos de usuario inválidos' });
    }
  } catch (error) {
    console.error('Error en register:', error);
    res.status(500).json({ message: 'Error del servidor', error: error.message });
  }
};

// @desc    Verificar email
// @route   GET /api/auth/verify-email/:token
// @access  Public
export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;

    const user = await User.findOne({ verificationToken: token });

    if (!user) {
      return res.status(400).json({ 
        success: false,
        message: 'Token inválido o expirado' 
      });
    }

    // Verificar usuario
    user.isVerified = true;
    user.verificationToken = undefined;
    await user.save();

    res.status(200).json({ 
      success: true,
      message: 'Email verificado exitosamente. Ya podés iniciar sesión.',
      user: {
        nombre: user.nombre,
        email: user.email
      }
    });
  } catch (error) {
    console.error('Error en verifyEmail:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error del servidor' 
    });
  }
};

// @desc    Reenviar email de verificación
// @route   POST /api/auth/resend-verification
// @access  Public
export const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Este usuario ya está verificado' });
    }

    // Generar nuevo token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    user.verificationToken = verificationToken;
    await user.save();

    // Reenviar email
    const emailResult = await sendVerificationEmail(email, user.nombre, verificationToken);

    if (emailResult.success) {
      res.status(200).json({ 
        message: 'Email de verificación reenviado. Revisá tu bandeja de entrada.' 
      });
    } else {
      res.status(500).json({ 
        message: 'Error al enviar el email. Intentá de nuevo más tarde.' 
      });
    }
  } catch (error) {
    console.error('Error en resendVerification:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Login de usuario
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Verificar si el usuario existe
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(401).json({ message: 'Email o contraseña incorrectos' });
    }

    // Verificar password
    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({ message: 'Email o contraseña incorrectos' });
    }

    // Verificar si el usuario verificó su email
    if (!user.isVerified) {
      return res.status(403).json({ 
        message: 'Por favor verificá tu email antes de iniciar sesión',
        needsVerification: true,
        email: user.email
      });
    }

    // Generar token
    const token = generateToken(user._id);

    res.json({
      _id: user._id,
      nombre: user.nombre,
      apellido: user.apellido,
      email: user.email,
      isAdmin: user.isAdmin,
      token
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Obtener perfil del usuario
// @route   GET /api/auth/profile
// @access  Private
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');

    if (user) {
      res.json(user);
    } else {
      res.status(404).json({ message: 'Usuario no encontrado' });
    }
  } catch (error) {
    console.error('Error en getProfile:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};

// @desc    Actualizar perfil del usuario
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.nombre = req.body.nombre || user.nombre;
      user.apellido = req.body.apellido || user.apellido;
      user.telefono = req.body.telefono || user.telefono;
      user.direccion = req.body.direccion || user.direccion;

      if (req.body.password) {
        user.password = req.body.password;
      }

      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        nombre: updatedUser.nombre,
        apellido: updatedUser.apellido,
        email: updatedUser.email,
        telefono: updatedUser.telefono,
        direccion: updatedUser.direccion,
        isAdmin: updatedUser.isAdmin,
        token: generateToken(updatedUser._id)
      });
    } else {
      res.status(404).json({ message: 'Usuario no encontrado' });
    }
  } catch (error) {
    console.error('Error en updateProfile:', error);
    res.status(500).json({ message: 'Error del servidor' });
  }
};