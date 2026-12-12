import jwt from 'jsonwebtoken';
import { findUserById } from '../models/User.js';

export default async function auth(req, res, next) {
  try {
    const value = req.headers.authorization || '';
    const [scheme, token] = value.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await findUserById(payload.sub);

    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}
