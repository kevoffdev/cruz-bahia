# Actualización de inventario por talle

## Antes de actualizar

1. Hacé una copia de seguridad de la base de datos desde Supabase.
2. Conservá tu `supabase-config.js` actual (este paquete ya incluye la configuración que venía en el ZIP recibido).
3. En Supabase > SQL Editor, ejecutá el archivo `supabase-migration-inventory.sql` completo.

La migración crea:
- `product_variants`: una fila por talle de cada producto, con su stock independiente.
- `stock_movements`: historial automático de altas, reposiciones, ajustes y eliminación de talles.

No elimina `products.stock` ni `products.sizes`. `products.stock` queda sincronizado como suma de las variantes para mantener compatibilidad.

## Importante: asignar el stock que ya existe

La migración NO reparte el stock antiguo entre talles porque no conoce las cantidades físicas reales. Después de ejecutar el SQL:

1. Entrá al administrador de Fútbol Store.
2. Editá cada producto.
3. Cargá cada talle y su cantidad real.
4. Guardá el producto.

A partir de ahí, el total se calcula desde las variantes y se registra cada movimiento en el historial. Si un producto no tiene talles cargados, el público no podrá agregarlo al carrito.

## Cambios incluidos

- Stock independiente por producto y talle.
- Talles agotados en gris y deshabilitados en la ficha pública.
- Selección obligatoria de talle antes de agregar al carrito.
- Carrito diferenciado por producto + talle.
- Historial de movimientos en el administrador.
- Imágenes de catálogo, detalle y previsualización con `object-fit: contain` para mostrar el botín completo.

## Despliegue

Subí los archivos actualizados al hosting. El Service Worker usa una nueva versión de caché (`v3`) para que el navegador descargue los archivos nuevos. Si la PWA tarda en actualizar, cerrala completamente y volvé a abrirla.

## Seguridad

No desactives RLS. La lectura pública de variantes solo permite talles de productos activos; las modificaciones requieren el rol `admin` en `app_metadata`.
