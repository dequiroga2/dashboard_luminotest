-- Ejecutar en la base de datos del dashboard (DigitalOcean MySQL)
-- Crea la tabla de usuarios del dashboard con roles y permisos por seccion.

CREATE TABLE IF NOT EXISTS dashboard_users (
  id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'developer', 'operator', 'viewer') NOT NULL DEFAULT 'viewer',
  permissions JSON NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_dashboard_users_email (email),
  KEY idx_dashboard_users_role_active (role, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Opcional: usuario inicial recomendado (editar email/password hash segun tu caso)
-- El usuario inicial real se crea por API /api/auth/setup cuando la tabla este vacia.
