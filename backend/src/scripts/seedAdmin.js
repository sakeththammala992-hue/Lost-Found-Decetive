import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';

async function seedAdmin() {
  await connectDB();
  const email = process.env.ADMIN_EMAIL || 'admin@lostfounddetective.ai';
  const password = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const name = process.env.ADMIN_NAME || 'Detective Chief Admin';

  let user = await User.findOne({ email });
  if (user) {
    user.role = 'admin';
    await user.save();
    console.log(`Updated existing user ${email} to admin role.`);
  } else {
    user = await User.create({
      name,
      email,
      password,
      role: 'admin',
    });
    console.log(`Created admin user: ${email} (password: ${password})`);
  }
  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error('Seed admin failed:', err);
  process.exit(1);
});
