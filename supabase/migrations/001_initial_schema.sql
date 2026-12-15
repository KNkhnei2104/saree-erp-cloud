CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL DEFAULT 'Vishwas Prints',
  shop_name TEXT DEFAULT 'Vishwas Prints Studio',
  brand_name TEXT DEFAULT 'Vishwas Prints',
  logo_url TEXT,
  address TEXT,
  mobile TEXT,
  email TEXT,
  gst_number TEXT,
  invoice_template JSONB DEFAULT '{"headerColor":"#0b3d4f","accentColor":"#e8a33d","terms":"Thank you for your business."}'::jsonb,
  target_margin NUMERIC(6,2) DEFAULT 25,
  low_stock_threshold INT DEFAULT 5,
  rates JSONB DEFAULT '{"USD":84,"GBP":106,"AED":23,"CAD":61,"AUD":55}'::jsonb,
  rates_date DATE,
  country_cfg JSONB DEFAULT '{
    "US":{"m":"DAP","ref":17,"fee":4,"shD":1800,"shO":1500,"cr":300,"du":12,"fx":3.5,"ad":150,"mo":0},
    "UK":{"m":"DAP","ref":17,"fee":4,"shD":1800,"shO":1500,"cr":300,"du":12,"fx":3.5,"ad":150,"mo":0},
    "AE":{"m":"DAP","ref":17,"fee":4,"shD":1800,"shO":1500,"cr":300,"du":5,"fx":3.5,"ad":150,"mo":0},
    "CA":{"m":"DAP","ref":17,"fee":4,"shD":1800,"shO":1500,"cr":300,"du":18,"fx":3.5,"ad":150,"mo":0},
    "AU":{"m":"DAP","ref":17,"fee":4,"shD":1800,"shO":1500,"cr":300,"du":10,"fx":3.5,"ad":150,"mo":0}
  }'::jsonb,
  opening_balances JSONB DEFAULT '{"ALL":0,"US":0,"UK":0,"AE":0,"CA":0,"AU":0}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Owner', 'Manager', 'Staff')) DEFAULT 'Owner',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE grey_purchases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  lot_number TEXT UNIQUE NOT NULL,
  stock_code TEXT UNIQUE NOT NULL,
  qr_code TEXT UNIQUE NOT NULL,
  purchase_date DATE NOT NULL,
  supplier_name TEXT NOT NULL,
  invoice_number TEXT NOT NULL,
  fabric_name TEXT NOT NULL,
  fabric_type TEXT NOT NULL,
  category TEXT,
  total_qty INT NOT NULL CHECK (total_qty > 0),
  available_grey_qty INT NOT NULL CHECK (available_grey_qty >= 0),
  issued_printing_qty INT NOT NULL DEFAULT 0 CHECK (issued_printing_qty >= 0),
  rate_per_saree NUMERIC(12,2) NOT NULL,
  total_amount NUMERIC(14,2) NOT NULL,
  fabric_meters NUMERIC(10,2) NOT NULL,
  notes TEXT,
  photo_urls TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES user_profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  legacy_id TEXT,
  name TEXT NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  design_number TEXT NOT NULL,
  qr_code TEXT UNIQUE NOT NULL,
  barcode TEXT UNIQUE NOT NULL,
  fabric_name TEXT,
  colour TEXT,
  digital_print_design TEXT,
  images TEXT[] DEFAULT '{}',
  fabric_rate_per_m NUMERIC(10,2) DEFAULT 0,
  fabric_meters NUMERIC(10,2) DEFAULT 6.3,
  print_rate_per_m NUMERIC(10,2) DEFAULT 0,
  blouse_cost NUMERIC(10,2) DEFAULT 0,
  stitching_cost NUMERIC(10,2) DEFAULT 0,
  packaging_cost NUMERIC(10,2) DEFAULT 0,
  labour_cost NUMERIC(10,2) DEFAULT 0,
  other_cost NUMERIC(10,2) DEFAULT 0,
  ad_budget_override NUMERIC(10,2) DEFAULT 0,
  target_margin NUMERIC(6,2) DEFAULT 25,
  launch_qty INT DEFAULT 50,
  prices JSONB DEFAULT '{"US":0,"UK":0,"AE":0,"CA":0,"AU":0}'::jsonb,
  ready_qty INT NOT NULL DEFAULT 0 CHECK (ready_qty >= 0),
  reserved_qty INT NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  dispatched_qty INT NOT NULL DEFAULT 0 CHECK (dispatched_qty >= 0),
  damaged_qty INT NOT NULL DEFAULT 0 CHECK (damaged_qty >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE printing_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  challan_number TEXT UNIQUE NOT NULL,
  issue_date DATE NOT NULL,
  vendor_name TEXT NOT NULL,
  grey_purchase_id UUID REFERENCES grey_purchases(id) ON DELETE RESTRICT,
  product_id UUID REFERENCES products(id) ON DELETE RESTRICT,
  linked_amazon_order_id TEXT,
  design_number TEXT NOT NULL,
  fabric_type TEXT NOT NULL,
  print_design TEXT NOT NULL,
  colour TEXT,
  qty_issued INT NOT NULL CHECK (qty_issued > 0),
  qty_received INT NOT NULL DEFAULT 0 CHECK (qty_received >= 0),
  qty_rejected INT NOT NULL DEFAULT 0 CHECK (qty_rejected >= 0),
  qty_pending INT GENERATED ALWAYS AS (qty_issued - qty_received - qty_rejected) STORED,
  printing_charge_per_saree NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_printing_charge NUMERIC(12,2) GENERATED ALWAYS AS (qty_issued * printing_charge_per_saree) STORED,
  expected_delivery_date DATE,
  actual_return_date DATE,
  status TEXT NOT NULL DEFAULT 'Issued' CHECK (status IN ('Issued', 'Partial Return', 'Completed')),
  notes TEXT,
  photo_urls TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES user_profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_return_totals CHECK (qty_received + qty_rejected <= qty_issued)
);

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  amazon_order_id TEXT NOT NULL,
  order_date DATE NOT NULL,
  product_id UUID REFERENCES products(id) ON DELETE RESTRICT,
  amazon_sku TEXT NOT NULL,
  design_number TEXT,
  country TEXT NOT NULL CHECK (country IN ('US','UK','AE','CA','AU')),
  qty INT NOT NULL DEFAULT 1 CHECK (qty > 0),
  selling_price_local NUMERIC(12,2) NOT NULL,
  taxes_local NUMERIC(12,2) DEFAULT 0,
  received_local NUMERIC(12,2) DEFAULT 0,
  order_status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    order_status IN ('Pending','Printing Required','Shipped','Delivered','Returned','Cancelled')
  ),
  stock_reserved BOOLEAN NOT NULL DEFAULT FALSE,
  payment_status TEXT NOT NULL DEFAULT 'No' CHECK (payment_status IN ('Yes','No')),
  cost_snapshot JSONB NOT NULL,
  created_by UUID REFERENCES user_profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(company_id, amazon_order_id, product_id)
);

CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  amount_inr NUMERIC(14,2) NOT NULL,
  payment_status TEXT NOT NULL CHECK (payment_status IN ('Paid','Outstanding')),
  created_by UUID REFERENCES user_profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ledger_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  ledger_scope TEXT NOT NULL DEFAULT 'ALL',
  category TEXT NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('Cr','Dr')),
  description TEXT,
  amount_inr NUMERIC(14,2) NOT NULL,
  created_by UUID REFERENCES user_profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE settlements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  settlement_id TEXT UNIQUE NOT NULL,
  settlement_date DATE NOT NULL,
  country TEXT NOT NULL CHECK (country IN ('US','UK','AE','CA','AU')),
  sales_local NUMERIC(12,2) DEFAULT 0,
  fees_local NUMERIC(12,2) DEFAULT 0,
  ads_local NUMERIC(12,2) DEFAULT 0,
  refunds_local NUMERIC(12,2) DEFAULT 0,
  adjustments_local NUMERIC(12,2) DEFAULT 0,
  bank_credited_inr NUMERIC(14,2) DEFAULT 0,
  bank_credit_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ad_campaigns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  campaign_name TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  product_id UUID REFERENCES products(id),
  country TEXT NOT NULL CHECK (country IN ('US','UK','AE','CA','AU')),
  spend_date DATE NOT NULL,
  daily_budget_local NUMERIC(12,2) DEFAULT 0,
  actual_spend_local NUMERIC(12,2) NOT NULL,
  orders_count INT DEFAULT 0,
  ad_sales_local NUMERIC(12,2) DEFAULT 0,
  UNIQUE(company_id, campaign_id, spend_date)
);

CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  movement_date TIMESTAMPTZ DEFAULT NOW(),
  grey_purchase_id UUID REFERENCES grey_purchases(id),
  product_id UUID REFERENCES products(id),
  printing_job_id UUID REFERENCES printing_jobs(id),
  order_id UUID REFERENCES orders(id),
  movement_type TEXT NOT NULL,
  qty INT NOT NULL,
  note TEXT,
  performed_by UUID REFERENCES user_profiles(id)
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  actor_name TEXT,
  action TEXT NOT NULL
);

-- ATOMIC RPC FUNCTIONS
CREATE OR REPLACE FUNCTION issue_printing_job(
  p_company_id UUID, p_challan_number TEXT, p_issue_date DATE, p_vendor_name TEXT,
  p_grey_purchase_id UUID, p_product_id UUID, p_design_number TEXT, p_fabric_type TEXT,
  p_print_design TEXT, p_colour TEXT, p_qty_issued INT, p_charge_per_saree NUMERIC,
  p_expected_date DATE, p_linked_order_id TEXT, p_notes TEXT, p_user_id UUID
) RETURNS UUID AS $$
DECLARE
  v_avail INT;
  v_job_id UUID;
BEGIN
  SELECT available_grey_qty INTO v_avail FROM grey_purchases WHERE id = p_grey_purchase_id FOR UPDATE;
  IF v_avail IS NULL OR v_avail < p_qty_issued THEN
    RAISE EXCEPTION 'Insufficient grey stock. Available: %, Requested: %', COALESCE(v_avail, 0), p_qty_issued;
  END IF;

  UPDATE grey_purchases
  SET available_grey_qty = available_grey_qty - p_qty_issued,
      issued_printing_qty = issued_printing_qty + p_qty_issued
  WHERE id = p_grey_purchase_id;

  INSERT INTO printing_jobs (
    company_id, challan_number, issue_date, vendor_name, grey_purchase_id,
    product_id, linked_amazon_order_id, design_number, fabric_type,
    print_design, colour, qty_issued, printing_charge_per_saree,
    expected_delivery_date, notes, created_by
  ) VALUES (
    p_company_id, p_challan_number, p_issue_date, p_vendor_name, p_grey_purchase_id,
    p_product_id, p_linked_order_id, p_design_number, p_fabric_type,
    p_print_design, p_colour, p_qty_issued, p_charge_per_saree,
    p_expected_date, p_notes, p_user_id
  ) RETURNING id INTO v_job_id;

  INSERT INTO stock_movements (company_id, grey_purchase_id, product_id, printing_job_id, movement_type, qty, note, performed_by)
  VALUES (p_company_id, p_grey_purchase_id, p_product_id, v_job_id, 'ISSUED_TO_PRINTER', p_qty_issued, 'Challan ' || p_challan_number, p_user_id);

  RETURN v_job_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION receive_printing_job(
  p_job_id UUID, p_good_qty INT, p_rejected_qty INT, p_return_date DATE, p_user_id UUID
) RETURNS VOID AS $$
DECLARE
  v_job printing_jobs%ROWTYPE;
  v_new_received INT;
  v_new_rejected INT;
  v_new_status TEXT;
BEGIN
  SELECT * INTO v_job FROM printing_jobs WHERE id = p_job_id FOR UPDATE;
  IF (p_good_qty + p_rejected_qty) <= 0 OR (p_good_qty + p_rejected_qty) > v_job.qty_pending THEN
    RAISE EXCEPTION 'Invalid return quantity';
  END IF;

  v_new_received := v_job.qty_received + p_good_qty;
  v_new_rejected := v_job.qty_rejected + p_rejected_qty;
  v_new_status := CASE WHEN (v_new_received + v_new_rejected) = v_job.qty_issued THEN 'Completed' ELSE 'Partial Return' END;

  UPDATE printing_jobs
  SET qty_received = v_new_received, qty_rejected = v_new_rejected, actual_return_date = p_return_date, status = v_new_status
  WHERE id = p_job_id;

  UPDATE products
  SET ready_qty = ready_qty + p_good_qty, damaged_qty = damaged_qty + p_rejected_qty
  WHERE id = v_job.product_id;

  IF p_good_qty > 0 THEN
    INSERT INTO stock_movements (company_id, grey_purchase_id, product_id, printing_job_id, movement_type, qty, note, performed_by)
    VALUES (v_job.company_id, v_job.grey_purchase_id, v_job.product_id, p_job_id, 'PRINTED_RECEIVED_READY', p_good_qty, 'Received from ' || v_job.vendor_name, p_user_id);
  END IF;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION create_amazon_order(
  p_company_id UUID, p_amazon_order_id TEXT, p_order_date DATE, p_product_id UUID,
  p_country TEXT, p_qty INT, p_selling_price_local NUMERIC, p_taxes_local NUMERIC,
  p_received_local NUMERIC, p_payment_status TEXT, p_cost_snapshot JSONB, p_user_id UUID
) RETURNS UUID AS $$
DECLARE
  v_prod products%ROWTYPE;
  v_order_id UUID;
  v_reserved BOOLEAN := FALSE;
  v_status TEXT := 'Printing Required';
BEGIN
  SELECT * INTO v_prod FROM products WHERE id = p_product_id FOR UPDATE;
  IF v_prod.ready_qty >= p_qty THEN
    UPDATE products SET ready_qty = ready_qty - p_qty, reserved_qty = reserved_qty + p_qty WHERE id = p_product_id;
    v_reserved := TRUE;
    v_status := 'Pending';
  END IF;

  INSERT INTO orders (
    company_id, amazon_order_id, order_date, product_id, amazon_sku, design_number,
    country, qty, selling_price_local, taxes_local, received_local,
    order_status, stock_reserved, payment_status, cost_snapshot, created_by
  ) VALUES (
    p_company_id, p_amazon_order_id, p_order_date, p_product_id, v_prod.sku, v_prod.design_number,
    p_country, p_qty, p_selling_price_local, p_taxes_local, p_received_local,
    v_status, v_reserved, p_payment_status, p_cost_snapshot, p_user_id
  ) RETURNING id INTO v_order_id;

  RETURN v_order_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_amazon_order_status(
  p_order_id UUID, p_new_status TEXT, p_user_id UUID
) RETURNS VOID AS $$
DECLARE
  v_ord orders%ROWTYPE;
BEGIN
  SELECT * INTO v_ord FROM orders WHERE id = p_order_id FOR UPDATE;
  IF v_ord.order_status = p_new_status THEN RETURN; END IF;

  IF p_new_status IN ('Shipped', 'Delivered') AND v_ord.order_status NOT IN ('Shipped', 'Delivered') THEN
    IF v_ord.stock_reserved THEN
      UPDATE products SET reserved_qty = reserved_qty - v_ord.qty, dispatched_qty = dispatched_qty + v_ord.qty WHERE id = v_ord.product_id;
    ELSE
      UPDATE products SET ready_qty = ready_qty - v_ord.qty, dispatched_qty = dispatched_qty + v_ord.qty WHERE id = v_ord.product_id;
    END IF;
    UPDATE orders SET order_status = p_new_status, stock_reserved = FALSE WHERE id = p_order_id;
  ELSIF p_new_status = 'Cancelled' AND v_ord.stock_reserved THEN
    UPDATE products SET reserved_qty = reserved_qty - v_ord.qty, ready_qty = ready_qty + v_ord.qty WHERE id = v_ord.product_id;
    UPDATE orders SET order_status = p_new_status, stock_reserved = FALSE WHERE id = p_order_id;
  ELSIF p_new_status = 'Returned' AND v_ord.order_status IN ('Shipped', 'Delivered') THEN
    UPDATE products SET dispatched_qty = dispatched_qty - v_ord.qty, ready_qty = ready_qty + v_ord.qty WHERE id = v_ord.product_id;
    UPDATE orders SET order_status = p_new_status WHERE id = p_order_id;
  ELSE
    UPDATE orders SET order_status = p_new_status WHERE id = p_order_id;
  END IF;
END;
$$ LANGUAGE plpgsql;
