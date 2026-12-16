-- SKUs are unique regardless of letter case, matching the service-level rule.
CREATE UNIQUE INDEX ux_products_sku_lower ON products (LOWER(sku));
