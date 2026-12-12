import {Router} from 'express'; import {register,login,profile} from '../controllers/authController.js'; import auth from '../middleware/auth.js'; import {body} from '../middleware/validate.js';
const r=Router();r.post('/register',body(['name','email','password']),register);r.post('/login',body(['email','password']),login);r.get('/profile',auth,profile);export default r;
