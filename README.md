# Donut Tracker (APK Android) - DonutSMP

APK lista para instalar: **[`DonutTracker-DonutSMP.apk`](./DonutTracker-DonutSMP.apk)**

App Android para ver en vivo los precios de un item de [donut.auction](https://donut.auction) y recibir notificaciones cuando conviene comprar, vender o poner `/order`.

Item preconfigurado:
- https://donut.auction/item/dcfb3245-d126-43df-b62d-6fb7df8515f5 (Bottle o' Enchanting)

## Descargar / instalar (fácil)

1. Descarga este archivo desde GitHub: **`DonutTracker-DonutSMP.apk`**  
   (en el repo: https://github.com/ignaciobelliazziaguilar166-bot/donut-tracker-apk/blob/main/DonutTracker-DonutSMP.apk -> botón "Download raw file")
2. Pásalo a tu celular Android e instálalo.
3. Si Android lo pide, permite **Instalar apps desconocidas**.
4. Abre la app y pulsa **🔔 Notificar** para dar permiso de notificaciones.
5. Ajusta tus alertas y pulsa **Guardar alertas**.

## Función de la app (qué hace)

- **Muestra finanzas en vivo del item** (se actualiza cada X segundos, configurable):
  - Precio por unidad y por stack (64)
  - Mejor **order** (compradores) y su precio
  - Listing más barato (vendedores) y su precio
  - Cambio 24h, ventas/día, volumen/día, unidades listadas
- **Te dice qué hacer (señal automática):**
  - **Poner /order en:** precio sugerido = *best order + tu delta* (para quedar arriba en la cola de compra)
  - **Comprar si baja de:** precio sugerido para comprar listings baratos con margen
  - **Vender/listar en:** precio sugerido para vender rápido (ligeramente debajo del lowest listing)
- **Notificaciones/alertas en tu celular:**
  - Aviso para **comprar** cuando el precio de lista baja de tu objetivo
  - Aviso para **vender** cuando el precio sube a tu objetivo
  - Aviso para **poner/ajustar /order** cuando cambia la best order o llega a tu objetivo
  - Aviso por **subida/bajada fuerte** (% 24h)
- **Segundo plano:** revisa precios cada ~15 minutos (WorkManager) y puede avisarte aunque la app esté cerrada (según batería/permisos de Android).

## Cómo se conecta la web a la app (técnico)

- La página donut.auction carga sus datos desde el endpoint público:
  - `https://donut.auction/item/<ID>/__data.json`
- La app Android (Kotlin + WebView) hace la petición directa a ese endpoint con `AndroidBridge.fetchItem(id)`.
- El JavaScript de la app decodifica la respuesta (formato SvelteKit/devalue), calcula el spread y muestra la señal.
- Para notificaciones usa el canal nativo de Android (`NotificationManager`) y un `WorkManager` para chequeos en segundo plano.

## Nota importante

- Los datos vienen de donut.auction (en vivo). Si donut.auction cambia su endpoint/formato, habrá que actualizar la app.
- Las recomendaciones son una guía automática basada en spread actual, no garantía de ganancia.
- Para mejor confiabilidad en segundo plano: desactiva restricción de batería para la app.
