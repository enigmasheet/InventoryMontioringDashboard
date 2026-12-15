-- Runs only when the PostgreSQL data directory is initialized for the first
-- time. The integration tests use a separate database so they never modify
-- development data.
CREATE DATABASE imd_test OWNER imd;
