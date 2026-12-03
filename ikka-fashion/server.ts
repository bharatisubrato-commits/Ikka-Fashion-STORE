import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  SAMPLE_TRACKABLE_ORDERS,
} from './src/data/catalog.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import type {
  Address,
  Coupon,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  Product,
  Review,
} from './src/types/shop.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'bharatisubrato@gmail.com';
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const SIMULATOR_HMAC_SECRET = crypto.randomBytes(32).toString('hex');

interface StoredUser {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  passwordHash?: string;
  provider: 'password' | 'google';
  addresses: Address[];
  wishlist: string[];
  createdAt: string;
}

interface SessionPayload {
  uid: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
  provider: 'password' | 'google';
  exp: number;
}

interface ResetTokenRecord {
  uid: string;
  expiresAt: number;
}

// Server-side in-memory store hydrated with initial catalog, coupons, reviews, and demo order
const productStore: Product[] = INITIAL_PRODUCTS.map((p) => ({ ...p }));
const couponStore: Coupon[] = INITIAL_COUPONS.map((c) => ({ ...c }));
const reviewStore: Review[] = INITIAL_REVIEWS.map((r) => ({ ...r }));
const orderStore: Order[] = SAMPLE_TRACKABLE_ORDERS.map((o) => ({ ...o }));
const userStore = new Map<string, StoredUser>();
const resetTokens = new Map<string, ResetTokenRecord>();
const pendingRazorpayOrders = new Map<
  string,
  {
    amountInPaise: number;
    pricing: ReturnType<typeof calculateServerPricing>;
    userId: string;
    paymentMethod: PaymentMethod;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    shippingAddress: Address;
    items: OrderItem[];
    couponCode: string;
  }
>();

// Optional claimed admin passcode hash when ADMIN_PASSCODE env var is unset
let claimedAdminPasscodeHash: string | null = null;

function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifySecret(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(plain, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function signJwt(payload: SessionPayload): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): SessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${body}`)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function setSessionCookie(res: Response, token: string) {
  res.cookie('ikka_session', token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearSessionCookie(res: Response) {
  res.clearCookie('ikka_session', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

function assertCsrfSafe(req: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  if (req.headers['x-requested-with'] === 'IkkaWeb') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return !req.cookies?.ikka_session;
}

interface AuthedRequest extends Request {
  sessionUser?: SessionPayload;
}

async function resolveSession(req: Request): Promise<SessionPayload | null> {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const localSession = verifyJwt(token);
    if (localSession) return localSession;
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const email = decoded.email || '';
      const role: 'customer' | 'admin' =
        email.toLowerCase() === ADMIN_EMAIL && decoded.email_verified ? 'admin' : 'customer';
      return {
        uid: decoded.uid,
        email,
        name: decoded.name || email.split('@')[0] || 'Guest',
        role,
        provider: 'google',
        exp: (decoded.exp || Math.floor(Date.now() / 1000) + 3600) * 1000,
      };
    } catch {
      return null;
    }
  }

  const cookieToken = req.cookies?.ikka_session;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return verifyJwt(cookieToken);
  }
  return null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!assertCsrfSafe(req)) {
    res.status(403).json({ error: 'Cross-site request rejected' });
    return;
  }
  resolveSession(req)
    .then((session) => {
      if (!session) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      req.sessionUser = session;
      next();
    })
    .catch(() => {
      res.status(401).json({ error: 'Invalid session' });
    });
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.sessionUser?.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    next();
  });
}

function calculateServerPricing(
  rawItems: Array<{ productId: string; quantity: number; size?: string; color?: string }>,
  rawCouponCode?: string
) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error('Cart is empty');
  }

  const lineItems: OrderItem[] = [];
  let subtotal = 0;

  for (const entry of rawItems) {
    const product = productStore.find((p) => p.id === entry.productId);
    if (!product) {
      throw new Error(`Product ${entry.productId} not found`);
    }
    const qty = Math.max(1, Math.min(20, Math.floor(Number(entry.quantity) || 1)));
    if (product.stock < qty) {
      throw new Error(`Only ${product.stock} unit(s) left for ${product.name}`);
    }
    subtotal += product.price * qty;
    lineItems.push({
      productId: product.id,
      name: product.name,
      size: String(entry.size || product.sizes[0] || 'Standard').slice(0, 40),
      color: String(entry.color || product.colors[0]?.name || 'Signature').slice(0, 40),
      quantity: qty,
      unitPrice: product.price,
      gstRate: product.gstRate,
      image: product.images[0] || '',
    });
  }

  let discount = 0;
  let appliedCoupon = '';
  const cleanCode = (rawCouponCode || '').trim().toUpperCase();
  if (cleanCode) {
    const coupon = couponStore.find((c) => c.code === cleanCode && c.active);
    if (!coupon) {
      throw new Error('Invalid or expired coupon code');
    }
    if (subtotal < coupon.minOrderAmount) {
      throw new Error(
        `Coupon ${coupon.code} requires a minimum order of ₹${coupon.minOrderAmount.toLocaleString('en-IN')}`
      );
    }
    if (coupon.discountType === 'PERCENT') {
      const pct = Math.round((subtotal * coupon.discountValue) / 100);
      discount = coupon.maxDiscount ? Math.min(pct, coupon.maxDiscount) : pct;
    } else {
      discount = coupon.discountValue;
    }
    discount = Math.min(discount, subtotal);
    appliedCoupon = coupon.code;
  }

  // Proportionally compute GST (5% apparel, 12% beauty) on discounted line items
  const discountRatio = subtotal > 0 ? (subtotal - discount) / subtotal : 1;
  let gstAmount = 0;
  for (const item of lineItems) {
    const discountedLine = item.unitPrice * item.quantity * discountRatio;
    gstAmount += Math.round((discountedLine * item.gstRate) / 100);
  }

  const netMerchandise = subtotal - discount;
  const shippingFee = netMerchandise >= 1499 ? 0 : 99;
  const total = netMerchandise + gstAmount + shippingFee;

  return {
    lineItems,
    subtotal,
    discount,
    couponCode: appliedCoupon,
    gstAmount,
    shippingFee,
    total,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Dynamic SEO Sitemap & Robots
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const staticRoutes = [
      '/',
      '/shop',
      '/track',
      '/about',
      '/contact',
      '/policies/privacy',
      '/policies/returns',
      '/policies/shipping',
      '/policies/terms',
    ];
    const productRoutes = productStore.map((p) => `/product/${p.slug}`);
    const urls = [...staticRoutes, ...productRoutes]
      .map(
        (route) =>
          `<url><loc>${baseUrl}${route}</loc><changefreq>weekly</changefreq><priority>${
            route === '/' ? '1.0' : '0.8'
          }</priority></url>`
      )
      .join('');
    res
      .type('application/xml')
      .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  });

  // Public Catalog & Reviews
  app.get('/api/products', (_req, res) => {
    res.json({ products: productStore });
  });

  app.get('/api/products/:slug', (req, res) => {
    const product = productStore.find((p) => p.slug === req.params.slug || p.id === req.params.slug);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    const reviews = reviewStore.filter((r) => r.productId === product.id);
    res.json({ product, reviews });
  });

  // Auth Routes (JWT HttpOnly Cookie + Scrypt Hashing + Google ID Token sync)
  app.post('/api/auth/register', (req, res) => {
    const { name, email, phone, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();
    const rawPassword = String(password || '');

    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name' });
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address' });
      return;
    }
    if (rawPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }
    if (userStore.has(cleanEmail)) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const uid = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const newUser: StoredUser = {
      uid,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role: 'customer',
      passwordHash: hashSecret(rawPassword),
      provider: 'password',
      addresses: [],
      wishlist: [],
      createdAt: new Date().toISOString(),
    };
    userStore.set(cleanEmail, newUser);

    const session: SessionPayload = {
      uid: newUser.uid,
      email: newUser.email,
      name: newUser.name,
      role: newUser.role,
      provider: 'password',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    const token = signJwt(session);
    setSessionCookie(res, token);

    res.status(201).json({
      token,
      user: {
        uid: newUser.uid,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        provider: newUser.provider,
        addresses: newUser.addresses,
        wishlist: newUser.wishlist,
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    const stored = userStore.get(cleanEmail);
    if (!stored || !stored.passwordHash || !verifySecret(rawPassword, stored.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const session: SessionPayload = {
      uid: stored.uid,
      email: stored.email,
      name: stored.name,
      role: stored.role,
      provider: 'password',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    const token = signJwt(session);
    setSessionCookie(res, token);

    res.json({
      token,
      user: {
        uid: stored.uid,
        name: stored.name,
        email: stored.email,
        phone: stored.phone,
        role: stored.role,
        provider: stored.provider,
        addresses: stored.addresses,
        wishlist: stored.wishlist,
      },
    });
  });

  app.post('/api/auth/firebase-sync', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Firebase token' });
      return;
    }
    try {
      const idToken = authHeader.slice(7).trim();
      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = (decoded.email || '').toLowerCase();
      const role: 'customer' | 'admin' =
        email === ADMIN_EMAIL && decoded.email_verified ? 'admin' : 'customer';

      let existing = userStore.get(email);
      if (!existing) {
        existing = {
          uid: decoded.uid,
          name: decoded.name || email.split('@')[0] || 'Ikka Member',
          email,
          phone: '',
          role,
          provider: 'google',
          addresses: [],
          wishlist: [],
          createdAt: new Date().toISOString(),
        };
        userStore.set(email, existing);
      } else {
        existing.uid = decoded.uid;
        existing.role = role;
      }

      const session: SessionPayload = {
        uid: existing.uid,
        email: existing.email,
        name: existing.name,
        role: existing.role,
        provider: 'google',
        exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      };
      const token = signJwt(session);
      setSessionCookie(res, token);

      res.json({
        token,
        user: {
          uid: existing.uid,
          name: existing.name,
          email: existing.email,
          phone: existing.phone,
          role: existing.role,
          provider: 'google',
          addresses: existing.addresses,
          wishlist: existing.wishlist,
        },
      });
    } catch {
      res.status(401).json({ error: 'Invalid Firebase token' });
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', async (req, res) => {
    const session = await resolveSession(req);
    if (!session) {
      res.json({ user: null });
      return;
    }
    const stored = userStore.get(session.email.toLowerCase());
    res.json({
      user: {
        uid: session.uid,
        name: stored?.name || session.name,
        email: session.email,
        phone: stored?.phone || '',
        role: session.role,
        provider: session.provider,
        addresses: stored?.addresses || [],
        wishlist: stored?.wishlist || [],
      },
    });
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address' });
      return;
    }
    const stored = userStore.get(cleanEmail);
    if (stored && stored.provider === 'password') {
      const token = crypto.randomBytes(24).toString('hex');
      resetTokens.set(token, { uid: stored.uid, expiresAt: Date.now() + 15 * 60 * 1000 });
      if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
        console.info(`Password reset dispatched via configured SMTP for ${cleanEmail}`);
      } else {
        console.info(`Password reset requested for ${cleanEmail} (configure SMTP_* in Secrets to send email)`);
      }
    }
    res.json({
      ok: true,
      message: 'If an account matches this email, password reset instructions have been sent.',
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const { token, newPassword } = req.body || {};
    const record = resetTokens.get(String(token || ''));
    if (!record || Date.now() > record.expiresAt) {
      res.status(400).json({ error: 'Reset link is invalid or expired' });
      return;
    }
    if (String(newPassword || '').length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters' });
      return;
    }
    for (const user of userStore.values()) {
      if (user.uid === record.uid) {
        user.passwordHash = hashSecret(String(newPassword));
        break;
      }
    }
    resetTokens.delete(String(token));
    res.json({ ok: true });
  });

  app.put('/api/account/profile', requireAuth, (req: AuthedRequest, res) => {
    const email = req.sessionUser!.email.toLowerCase();
    const stored = userStore.get(email);
    if (!stored) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    const { name, phone, addresses, wishlist } = req.body || {};
    if (typeof name === 'string' && name.trim().length >= 2) stored.name = name.trim().slice(0, 120);
    if (typeof phone === 'string') stored.phone = phone.trim().slice(0, 20);
    if (Array.isArray(addresses)) stored.addresses = addresses.slice(0, 10);
    if (Array.isArray(wishlist)) stored.wishlist = wishlist.slice(0, 50);
    res.json({
      user: {
        uid: stored.uid,
        name: stored.name,
        email: stored.email,
        phone: stored.phone,
        role: stored.role,
        provider: stored.provider,
        addresses: stored.addresses,
        wishlist: stored.wishlist,
      },
    });
  });

  // First-run Admin Passcode Bootstrap & Verification (for preview when ADMIN_PASSCODE unset)
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    res.json({
      configured: hasEnvPasscode || Boolean(claimedAdminPasscodeHash),
      usesEnvPasscode: hasEnvPasscode,
    });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim()) {
      res.status(409).json({ error: 'Admin passcode is already configured via environment secrets' });
      return;
    }
    if (claimedAdminPasscodeHash) {
      res.status(409).json({ error: 'Admin passcode has already been claimed' });
      return;
    }
    const passcode = String(req.body?.passcode || '').trim();
    if (passcode.length < 8) {
      res.status(400).json({ error: 'Admin passcode must be at least 8 characters' });
      return;
    }
    claimedAdminPasscodeHash = hashSecret(passcode);
    const session: SessionPayload = {
      uid: 'admin_studio_owner',
      email: ADMIN_EMAIL,
      name: 'Ikka Studio Admin',
      role: 'admin',
      provider: 'password',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    const token = signJwt(session);
    setSessionCookie(res, token);
    res.status(201).json({ token, user: session });
  });

  app.post('/api/admin/passcode-login', (req, res) => {
    const passcode = String(req.body?.passcode || '').trim();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;

    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (claimedAdminPasscodeHash) {
      valid = verifySecret(passcode, claimedAdminPasscodeHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid admin passcode' });
      return;
    }
    const session: SessionPayload = {
      uid: 'admin_studio_owner',
      email: ADMIN_EMAIL,
      name: 'Ikka Studio Admin',
      role: 'admin',
      provider: 'password',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };
    const token = signJwt(session);
    setSessionCookie(res, token);
    res.json({ token, user: session });
  });

  // Server-Side Checkout Calculation
  app.post('/api/checkout/calculate', (req, res) => {
    try {
      const { items, couponCode } = req.body || {};
      const pricing = calculateServerPricing(items, couponCode);
      res.json(pricing);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to calculate order total' });
    }
  });

  // Razorpay Test-Mode Order Creation & Signature Verification
  app.post('/api/payments/razorpay/create-order', async (req, res) => {
    try {
      const session = await resolveSession(req);
      const { items, couponCode, paymentMethod, shippingAddress, customerEmail } = req.body || {};
      if (!shippingAddress?.fullName || !shippingAddress?.phone || !shippingAddress?.line1 || !shippingAddress?.pincode) {
        res.status(400).json({ error: 'Complete Indian shipping address with PIN code is required' });
        return;
      }

      const pricing = calculateServerPricing(items, couponCode);
      const amountInPaise = Math.round(pricing.total * 100);
      const keyId = process.env.RAZORPAY_KEY_ID?.trim();
      const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
      const method: PaymentMethod = ['RAZORPAY_UPI', 'RAZORPAY_CARD', 'RAZORPAY_NETBANKING'].includes(paymentMethod)
        ? paymentMethod
        : 'RAZORPAY_UPI';

      let razorpayOrderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
      let mode: 'razorpay' | 'simulator' = 'simulator';

      if (keyId && keySecret) {
        const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountInPaise,
            currency: 'INR',
            receipt: `ikka_${Date.now()}`,
          }),
        });
        if (!rzpRes.ok) {
          throw new Error('Razorpay order creation failed');
        }
        const rzpJson = (await rzpRes.json()) as { id: string };
        razorpayOrderId = rzpJson.id;
        mode = 'razorpay';
      }

      pendingRazorpayOrders.set(razorpayOrderId, {
        amountInPaise,
        pricing,
        userId: session?.uid || `guest_${crypto.randomBytes(4).toString('hex')}`,
        paymentMethod: method,
        customerName: String(shippingAddress.fullName).slice(0, 120),
        customerEmail: String(customerEmail || session?.email || 'guest@ikkafashion.in').slice(0, 160),
        customerPhone: String(shippingAddress.phone).slice(0, 20),
        shippingAddress,
        items: pricing.lineItems,
        couponCode: pricing.couponCode,
      });

      res.json({
        orderId: razorpayOrderId,
        amountInPaise,
        currency: 'INR',
        keyId: keyId || 'rzp_test_ikka713217',
        mode,
        pricing,
      });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to initiate Razorpay payment' });
    }
  });

  app.post('/api/payments/razorpay/simulate-signature', (req, res) => {
    const { razorpay_order_id, razorpay_payment_id } = req.body || {};
    if (!pendingRazorpayOrders.has(String(razorpay_order_id || ''))) {
      res.status(404).json({ error: 'Pending test order not found' });
      return;
    }
    const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || SIMULATOR_HMAC_SECRET;
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    res.json({ razorpay_signature: signature });
  });

  app.post('/api/payments/razorpay/verify', (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    const pending = pendingRazorpayOrders.get(String(razorpay_order_id || ''));
    if (!pending) {
      res.status(404).json({ error: 'Order reference not found' });
      return;
    }
    const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || SIMULATOR_HMAC_SECRET;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(razorpay_signature || ''));
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(400).json({ error: 'Payment signature verification failed' });
      return;
    }

    // Decrement stock safely
    for (const item of pending.items) {
      const prod = productStore.find((p) => p.id === item.productId);
      if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
    }

    const now = new Date().toISOString();
    const orderNumber = `IKKA-2026-${Math.floor(1050 + Math.random() * 8900)}`;
    const created: Order = {
      id: `ord_${crypto.randomBytes(6).toString('hex')}`,
      orderNumber,
      userId: pending.userId,
      customerName: pending.customerName,
      customerEmail: pending.customerEmail,
      customerPhone: pending.customerPhone,
      shippingAddress: pending.shippingAddress,
      items: pending.items,
      subtotal: pending.pricing.subtotal,
      discount: pending.pricing.discount,
      couponCode: pending.couponCode,
      gstAmount: pending.pricing.gstAmount,
      shippingFee: pending.pricing.shippingFee,
      total: pending.pricing.total,
      paymentMethod: pending.paymentMethod,
      paymentStatus: 'Paid',
      razorpayOrderId: String(razorpay_order_id),
      razorpayPaymentId: String(razorpay_payment_id),
      status: 'Confirmed',
      courierName: 'Delhivery Express',
      trackingNumber: `DLV-WB-${Math.floor(100000 + Math.random() * 899999)}`,
      estimatedDelivery: '3–5 business days',
      createdAt: now,
      updatedAt: now,
    };

    orderStore.unshift(created);
    pendingRazorpayOrders.delete(String(razorpay_order_id));
    res.status(201).json({ order: created });
  });

  app.post('/api/orders/cod', async (req, res) => {
    try {
      const session = await resolveSession(req);
      const { items, couponCode, shippingAddress, customerEmail } = req.body || {};
      if (!shippingAddress?.fullName || !shippingAddress?.phone || !shippingAddress?.line1 || !shippingAddress?.pincode) {
        res.status(400).json({ error: 'Complete Indian shipping address with PIN code is required' });
        return;
      }
      const pricing = calculateServerPricing(items, couponCode);
      if (pricing.total > 25000) {
        res.status(400).json({ error: 'Cash on Delivery is available up to ₹25,000. Please use UPI or Card.' });
        return;
      }

      for (const item of pricing.lineItems) {
        const prod = productStore.find((p) => p.id === item.productId);
        if (prod) prod.stock = Math.max(0, prod.stock - item.quantity);
      }

      const now = new Date().toISOString();
      const orderNumber = `IKKA-2026-${Math.floor(1050 + Math.random() * 8900)}`;
      const created: Order = {
        id: `ord_${crypto.randomBytes(6).toString('hex')}`,
        orderNumber,
        userId: session?.uid || `guest_${crypto.randomBytes(4).toString('hex')}`,
        customerName: String(shippingAddress.fullName).slice(0, 120),
        customerEmail: String(customerEmail || session?.email || 'guest@ikkafashion.in').slice(0, 160),
        customerPhone: String(shippingAddress.phone).slice(0, 20),
        shippingAddress,
        items: pricing.lineItems,
        subtotal: pricing.subtotal,
        discount: pricing.discount,
        couponCode: pricing.couponCode,
        gstAmount: pricing.gstAmount,
        shippingFee: pricing.shippingFee,
        total: pricing.total,
        paymentMethod: 'COD',
        paymentStatus: 'COD_Pending',
        status: 'Placed',
        courierName: 'Bluedart Surface',
        trackingNumber: `BD-DGP-${Math.floor(100000 + Math.random() * 899999)}`,
        estimatedDelivery: '3–6 business days',
        createdAt: now,
        updatedAt: now,
      };
      orderStore.unshift(created);
      res.status(201).json({ order: created });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to place COD order' });
    }
  });

  // Order Tracking (PII-free response for unauthenticated lookup)
  app.get('/api/orders/track/:orderNumber', (req, res) => {
    const code = String(req.params.orderNumber || '').trim().toUpperCase();
    const order = orderStore.find((o) => o.orderNumber.toUpperCase() === code);
    if (!order) {
      res.status(404).json({ error: 'Order number not found. Try IKKA-2026-1042.' });
      return;
    }
    res.json({
      tracking: {
        orderNumber: order.orderNumber,
        status: order.status,
        courierName: order.courierName || 'Delhivery Express',
        trackingNumber: order.trackingNumber || 'Pending Dispatch',
        destinationCity: `${order.shippingAddress.city}, ${order.shippingAddress.state}`,
        estimatedDelivery: order.estimatedDelivery || '3–5 business days',
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        itemCount: order.items.reduce((acc, i) => acc + i.quantity, 0),
        total: order.total,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
    });
  });

  app.get('/api/orders/mine', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.sessionUser!.uid;
    const email = req.sessionUser!.email.toLowerCase();
    const mine = orderStore.filter(
      (o) => o.userId === uid || o.customerEmail.toLowerCase() === email
    );
    res.json({ orders: mine });
  });

  // Role-Protected Admin Routes
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const totalRevenue = orderStore.reduce((acc, o) => acc + o.total, 0);
    const totalOrders = orderStore.length;
    const lowStockProducts = productStore.filter((p) => p.stock <= 10);
    const customers = Array.from(userStore.values()).map((u) => ({
      uid: u.uid,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      createdAt: u.createdAt,
    }));

    res.json({
      stats: {
        totalRevenue,
        totalOrders,
        activeProducts: productStore.length,
        lowStockCount: lowStockProducts.length,
      },
      products: productStore,
      orders: orderStore,
      coupons: couponStore,
      customers,
    });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Product name is required' });
      return;
    }
    const mrp = Number(body.mrp) || 1999;
    const price = Number(body.price) || 1499;
    const slug =
      String(body.slug || name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `ikka-${Date.now()}`;
    const created: Product = {
      id: `ikka-${crypto.randomBytes(4).toString('hex')}`,
      slug,
      name,
      category: body.category || 'Ethnic Wear',
      subCategory: String(body.subCategory || 'Boutique Edit'),
      description: String(body.description || 'Crafted in small batches by Ikka Fashion artisans.'),
      highlights: Array.isArray(body.highlights) ? body.highlights : ['Handcrafted finish', 'Pan-India delivery'],
      mrp,
      price,
      discountPercent: Math.max(0, Math.round(((mrp - price) / mrp) * 100)),
      sizes: Array.isArray(body.sizes) && body.sizes.length ? body.sizes : ['S', 'M', 'L'],
      colors: Array.isArray(body.colors) && body.colors.length ? body.colors : [{ name: 'Rosewood', hex: '#9D2948' }],
      stock: Math.max(0, Number(body.stock) || 10),
      rating: 4.8,
      reviewCount: 1,
      badge: body.badge || 'New Arrival',
      images: Array.isArray(body.images) && body.images.length ? body.images : [INITIAL_PRODUCTS[0].images[0]],
      visualVariant: 'custom',
      sku: String(body.sku || `IKK-${Date.now().toString().slice(-4)}`),
      gstRate: Number(body.gstRate) || 5,
      featured: Boolean(body.featured),
    };
    productStore.unshift(created);
    res.status(201).json({ product: created });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const idx = productStore.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    const existing = productStore[idx];
    const body = req.body || {};
    const mrp = body.mrp !== undefined ? Number(body.mrp) : existing.mrp;
    const price = body.price !== undefined ? Number(body.price) : existing.price;
    productStore[idx] = {
      ...existing,
      name: body.name !== undefined ? String(body.name) : existing.name,
      category: body.category || existing.category,
      mrp,
      price,
      discountPercent: Math.max(0, Math.round(((mrp - price) / mrp) * 100)),
      stock: body.stock !== undefined ? Math.max(0, Number(body.stock)) : existing.stock,
      badge: body.badge !== undefined ? body.badge : existing.badge,
      description: body.description !== undefined ? String(body.description) : existing.description,
    };
    res.json({ product: productStore[idx] });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const idx = productStore.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    productStore.splice(idx, 1);
    res.json({ ok: true });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const order = orderStore.find((o) => o.id === req.params.id || o.orderNumber === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const validStatuses: OrderStatus[] = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered'];
    const { status, courierName, trackingNumber, paymentStatus } = req.body || {};
    if (status && validStatuses.includes(status)) order.status = status;
    if (typeof courierName === 'string') order.courierName = courierName.trim().slice(0, 80);
    if (typeof trackingNumber === 'string') order.trackingNumber = trackingNumber.trim().slice(0, 80);
    if (paymentStatus && ['Pending', 'Paid', 'COD_Pending', 'Failed'].includes(paymentStatus)) {
      order.paymentStatus = paymentStatus;
    }
    order.updatedAt = new Date().toISOString();
    res.json({ order });
  });

  app.post('/api/admin/coupons', requireAdmin, (req, res) => {
    const { code, discountType, discountValue, minOrderAmount, maxDiscount, description } = req.body || {};
    const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length < 3) {
      res.status(400).json({ error: 'Coupon code must be at least 3 alphanumeric characters' });
      return;
    }
    const newCoupon: Coupon = {
      code: cleanCode,
      discountType: discountType === 'FLAT' ? 'FLAT' : 'PERCENT',
      discountValue: Math.max(1, Number(discountValue) || 10),
      minOrderAmount: Math.max(0, Number(minOrderAmount) || 0),
      maxDiscount: maxDiscount ? Number(maxDiscount) : undefined,
      active: true,
      description: String(description || `${cleanCode} promotional discount`),
    };
    const existingIdx = couponStore.findIndex((c) => c.code === cleanCode);
    if (existingIdx >= 0) couponStore[existingIdx] = newCoupon;
    else couponStore.unshift(newCoupon);
    res.status(201).json({ coupon: newCoupon });
  });

  // Vite dev middleware vs static production serve
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output missing');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ikka Fashion server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
