import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing Supabase environment variables. Add SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY to your .env file.');
  process.exit(1);
}

const corsOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error('CORS not allowed for this origin'));
    },
    credentials: true,
  })
);
app.use(express.json());

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

const createAuthClient = (token) =>
  createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

const getBearerToken = (req) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.replace('Bearer ', '').trim();
};

const requireUser = async (req, res, next) => {
  const token = getBearerToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Missing bearer token' });
  }

  try {
    const authClient = createAuthClient(token);
    const { data: { user }, error } = await authClient.auth.getUser();

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Authentication failed' });
  }
};

const getUserProfile = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('role, username, user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'shop-compass-api', timestamp: new Date().toISOString() });
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data?.session || !data.user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const profile = await getUserProfile(data.user.id);

    return res.json({
      user: {
        id: data.user.id,
        email: data.user.email,
        role: profile?.role || 'staff',
        username: profile?.username || null,
      },
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_in: data.session.expires_in,
        expires_at: data.session.expires_at,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: 'Login failed', details: error.message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, username, role = 'staff' } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data, error } = await supabaseAuth.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: username || email.split('@')[0],
          role,
        },
      },
    });

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    if (data.user && !data.session) {
      return res.status(200).json({
        message: 'User registered. Check your email to confirm sign up.',
        user: {
          id: data.user.id,
          email: data.user.email,
        },
      });
    }

    const profile = await getUserProfile(data.user.id);

    return res.status(201).json({
      user: {
        id: data.user.id,
        email: data.user.email,
        role: profile?.role || role,
        username: profile?.username || username || email.split('@')[0],
      },
      session: data.session
        ? {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_in: data.session.expires_in,
            expires_at: data.session.expires_at,
          }
        : null,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Registration failed', details: error.message });
  }
});

app.get('/api/me', requireUser, async (req, res) => {
  try {
    const profile = await getUserProfile(req.user.id);

    res.json({
      id: req.user.id,
      email: req.user.email,
      role: profile?.role || 'staff',
      username: profile?.username || null,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get profile information' });
  }
});

app.get('/api/products', requireUser, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('products')
      .select('*')
      .eq('user_id', req.user.id)
      .order('name', { ascending: true });

    if (error) throw error;
    res.json({ data: data || [] });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch products', details: error.message });
  }
});

app.get('/api/products/:id', requireUser, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('products')
      .select('*')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .single();

    if (error) throw error;
    res.json({ data });
  } catch (error) {
    res.status(404).json({ error: 'Product not found' });
  }
});

app.post('/api/products', requireUser, async (req, res) => {
  try {
    const { name, description = '', price = 0, quantity = 0, sku = '', category = '' } = req.body || {};

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'Product name is required' });
    }

    const { data, error } = await supabaseAdmin
      .from('products')
      .insert({
        user_id: req.user.id,
        name,
        description,
        price: Number(price) || 0,
        quantity: Number(quantity) || 0,
        sku,
        category,
      })
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create product', details: error.message });
  }
});

app.put('/api/products/:id', requireUser, async (req, res) => {
  try {
    const { name, description, price, quantity, sku, category } = req.body || {};

    const payload = {
      ...(name !== undefined && { name }),
      ...(description !== undefined && { description }),
      ...(price !== undefined && { price: Number(price) }),
      ...(quantity !== undefined && { quantity: Number(quantity) }),
      ...(sku !== undefined && { sku }),
      ...(category !== undefined && { category }),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseAdmin
      .from('products')
      .update(payload)
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update product', details: error.message });
  }
});

app.patch('/api/products/:id/quantity', requireUser, async (req, res) => {
  try {
    const { quantity } = req.body || {};
    const parsedQuantity = Number(quantity);

    if (!Number.isFinite(parsedQuantity)) {
      return res.status(400).json({ error: 'A numeric quantity is required' });
    }

    const { data, error } = await supabaseAdmin
      .from('products')
      .update({ quantity: parsedQuantity, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update product quantity', details: error.message });
  }
});

app.delete('/api/products/:id', requireUser, async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('products')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id);

    if (error) throw error;
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete product', details: error.message });
  }
});

app.get('/api/sales', requireUser, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('sales')
      .select('*, products(name, sku)')
      .eq('user_id', req.user.id)
      .order('sale_date', { ascending: false });

    if (error) throw error;
    res.json({ data: data || [] });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sales', details: error.message });
  }
});

app.post('/api/sales', requireUser, async (req, res) => {
  try {
    const { product_id, quantity_sold, unit_price, notes = '' } = req.body || {};

    if (!product_id || !quantity_sold || !unit_price) {
      return res.status(400).json({ error: 'product_id, quantity_sold and unit_price are required' });
    }

    const parsedQuantity = Number(quantity_sold);
    const parsedPrice = Number(unit_price);

    if (!Number.isFinite(parsedQuantity) || !Number.isFinite(parsedPrice) || parsedQuantity <= 0 || parsedPrice <= 0) {
      return res.status(400).json({ error: 'quantity_sold and unit_price must be positive numbers' });
    }

    const { data: product, error: productError } = await supabaseAdmin
      .from('products')
      .select('*')
      .eq('id', product_id)
      .eq('user_id', req.user.id)
      .single();

    if (productError || !product) {
      return res.status(404).json({ error: 'Product not found for this user' });
    }

    if (parsedQuantity > product.quantity) {
      return res.status(400).json({ error: 'Requested quantity exceeds available stock' });
    }

    const totalAmount = parsedQuantity * parsedPrice;
    const saleDate = new Date().toISOString();

    const { data: sale, error: saleError } = await supabaseAdmin
      .from('sales')
      .insert({
        user_id: req.user.id,
        product_id,
        quantity_sold: parsedQuantity,
        unit_price: parsedPrice,
        total_amount: totalAmount,
        notes,
        sale_date: saleDate,
      })
      .select('*, products(name, sku)')
      .single();

    if (saleError) throw saleError;

    const updatedQuantity = product.quantity - parsedQuantity;

    const { error: stockError } = await supabaseAdmin
      .from('products')
      .update({ quantity: updatedQuantity, updated_at: new Date().toISOString() })
      .eq('id', product_id)
      .eq('user_id', req.user.id);

    if (stockError) throw stockError;

    res.status(201).json({ data: sale });
  } catch (error) {
    res.status(500).json({ error: 'Failed to record sale', details: error.message });
  }
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.listen(port, () => {
  console.log(`Shop Compass API running on http://localhost:${port}`);
});
