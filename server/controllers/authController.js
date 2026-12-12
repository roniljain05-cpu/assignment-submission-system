import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createUser, findUserByEmail } from '../models/User.js';

const tokenFor = u => jwt.sign(
  { sub: u.id, role: u.role },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

const safe = u => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  createdAt: u.createdAt
});

export async function register(req, res, next) {
  try {
    const { name, email, password, role = 'student', inviteCode } = req.body;

    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      typeof email !== 'string' ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== 'string' ||
      password.length < 8
    ) {
      return res.status(400).json({
        message: 'Provide a name, valid email, and password of at least 8 characters'
      });
    }

    if (!['student', 'faculty'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    if (
      role === 'faculty' &&
      (!process.env.FACULTY_INVITE_CODE || inviteCode !== process.env.FACULTY_INVITE_CODE)
    ) {
      return res.status(403).json({ message: 'A valid faculty invite code is required' });
    }

    const user = await createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: await bcrypt.hash(password, 12),
      role
    });

    res.status(201).json({
      message: 'User registered',
      token: tokenFor(user),
      user: safe(user)
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    const user = await findUserByEmail(String(email || ''));

    if (!user || !await bcrypt.compare(password || '', user.password)) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({
      message: 'Login successful',
      token: tokenFor(user),
      user: safe(user)
    });
  } catch (error) {
    next(error);
  }
}

export async function profile(req, res) {
  res.json({ user: safe(req.user) });
}
