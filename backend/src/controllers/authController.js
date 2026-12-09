import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';

export async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // First registered user can optionally be promoted only via seedAdmin; standard registration is 'user'
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password: String(password),
      phone: phone ? String(phone).trim() : '',
      role: 'user',
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (user.isSuspended) {
      return res.status(403).json({ message: 'Account suspended. Contact an administrator.' });
    }

    const valid = await user.comparePassword(String(password));
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    return res.json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.json({ user: req.user.toSafeJSON() });
}

export async function updateProfile(req, res, next) {
  try {
    const { name, phone, bio, notificationsEnabled, emailNotificationsEnabled } = req.body;
    const updates = {};

    if (typeof name === 'string' && name.trim().length >= 2) updates.name = name.trim();
    if (typeof phone === 'string') updates.phone = phone.trim();
    if (typeof bio === 'string') updates.bio = bio.trim().slice(0, 400);
    if (typeof notificationsEnabled === 'boolean') updates.notificationsEnabled = notificationsEnabled;
    if (typeof emailNotificationsEnabled === 'boolean') {
      updates.emailNotificationsEnabled = emailNotificationsEnabled;
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    return res.json({ user: updated.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
}
