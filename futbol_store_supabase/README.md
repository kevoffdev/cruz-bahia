# Fútbol Store — Supabase + administración móvil (PWA)

Esta versión conserva el diseño y las funciones de la tienda original, pero reemplaza el catálogo local por Supabase. Los productos y sus fotografías quedan compartidos entre todos los dispositivos.

## 1. Preparar Supabase

1. Creá un proyecto en [Supabase](https://supabase.com/).
2. Abrí **SQL Editor > New query**.
3. Copiá y ejecutá todo el archivo `supabase-setup.sql`.
4. En **Project Settings > API** copiá el **Project URL** y la clave **publishable** (o `anon` legacy).
5. Pegá ambos valores en `supabase-config.js`. No uses nunca `service_role` ni una secret key en el frontend.

## 2. Crear el administrador

1. En Supabase entrá a **Authentication > Users**.
2. Creá/invitá el usuario administrador con su correo. No habilites el registro público de usuarios.
3. En **SQL Editor**, ejecutá esta consulta reemplazando el correo:

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'admin@tutienda.com';
```

4. Cerrá cualquier sesión anterior e iniciá sesión de nuevo desde la tienda. El panel valida `app_metadata.role = admin`; no alcanza con tener una cuenta común.

Para quitar el permiso:
```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'role'
where email = 'admin@tutienda.com';
```

## 3. Publicar y usar como PWA

La aplicación es estática. Publicá **todos los archivos de esta carpeta** en un hosting con HTTPS (por ejemplo, Netlify, Vercel o Cloudflare Pages). No abras `index.html` directamente con `file://`: los módulos JavaScript, Supabase Auth y el Service Worker requieren un servidor web.

En Supabase > Authentication > URL Configuration, agregá el dominio publicado a **Site URL** y **Redirect URLs**. Aunque el login por contraseña no usa un flujo OAuth, conviene configurar correctamente el dominio.

Abrí el sitio desde Chrome/Android o Safari/iOS y elegí **Instalar aplicación / Agregar a pantalla de inicio**. El Service Worker guarda la estructura básica para que la app se pueda abrir como PWA; las operaciones de catálogo necesitan conexión a internet. No se guardan cambios offline.

## 4. Qué incluye el panel

- Login privado y cierre de sesión.
- Alta, edición y eliminación de productos.
- Campos: nombre, marca, categoría, precio, precio anterior, stock, talles, descripción y destacado.
- Selección de varias fotografías por producto. Se suben al bucket `product-images`.
- Vista previa de fotos existentes y nuevas antes de guardar.
- Inventario y estadísticas.
- Catálogo público con filtros, búsqueda, ofertas, carrito y consulta por WhatsApp.

Las fotos admiten JPEG, PNG, WebP y AVIF, con un máximo de 8 MB por archivo. El bucket es público solamente para lectura porque las fotos del catálogo deben verse en la tienda; subir, modificar y borrar requiere rol de administrador. Las tablas tienen RLS activado.

## 5. Estructura de datos

La tabla `public.products` guarda los datos del producto. La columna `images` contiene un arreglo de rutas de Storage, por ejemplo `["uuid-producto/foto1.webp","uuid-producto/foto2.jpg"]`. Los archivos no se guardan dentro de PostgreSQL.

## 6. Importante antes de producción

- Reemplazá los productos de ejemplo: esta versión no migra automáticamente el contenido de `localStorage` de la maqueta.
- No compartas la clave `service_role` ni la publiques en el frontend.
- No habilites signups públicos si solamente el dueño/equipo debe administrar.
- El carrito sigue siendo local al dispositivo y el botón de WhatsApp prepara una consulta; todavía no registra pedidos ni descuenta stock.
- La PWA no es una app offline completa: necesita internet para consultar o modificar productos.
- Configurá copias de seguridad y verificá permisos antes de cargar el catálogo real.

## Archivos principales

- `index.html`, `styles.css`: interfaz.
- `app.js`: catálogo, autenticación, CRUD y carga de imágenes.
- `supabase-config.js`: URL y clave pública del proyecto.
- `supabase-setup.sql`: esquema, políticas RLS y bucket.
- `manifest.webmanifest`, `sw.js`, `icon.svg`: instalación PWA y shell cache.
