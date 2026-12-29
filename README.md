# Donut Tracker (APK Android) - DonutSMP

## ⬇️ Descargar APK (botón directo / automático)

**Descarga directa:**  
https://github.com/ignaciobelliazziaguilar166-bot/donut-tracker-apk/raw/main/DonutTracker-DonutSMP.apk

También incluí una página con botón de descarga automática: [`index.html`](./index.html) (al abrirla intenta descargar la APK sola).

**Archivo APK en el repo:** [`DonutTracker-DonutSMP.apk`](./DonutTracker-DonutSMP.apk)

---

App Android para ver en vivo los precios de un item de [donut.auction](https://donut.auction) (estilo parecido a la página) y avisarte con notificaciones claras cuando conviene **comprar**, **vender** o poner **/order**.

Item preconfigurado:
- https://donut.auction/item/dcfb3245-d126-43df-b62d-6fb7df8515f5 (Bottle o' Enchanting)

## Función de la app

- **Precios en vivo** (igual que la web): precio principal, precio por unidad, cambio 24h, best order, lowest listing, listados, volumen/ventas.
- **Señal automática (qué hacer):**
  - **Poner /order en:** `best order + tu delta` (te dice el precio exacto).
  - **Comprar si baja de:** objetivo de compra.
  - **Vender/listar en:** precio sugerido para vender rápido.
- **Notificaciones buenas (Android):**
  - `🟢 COMPRA AHORA` con precio exacto.
  - `💰 VENDE AHORA` con precio exacto.
  - `📦 PON/AJUSTA TU /ORDER` con precio exacto sugerido.
  - `📈/📉` alerta por subida/bajada fuerte.
- **Segundo plano:** revisa cada ~15 min (WorkManager) para avisarte aunque la app esté cerrada (según batería/permisos).

## Cómo se conecta a la web

La app consulta el mismo endpoint público que usa la página de Donut Auction:

`https://donut.auction/item/<ID>/__data.json`

La APK hace la petición HTTPS directa (Kotlin) y la UI (WebView) muestra los datos y calcula alertas. No necesita servidor tuyo.

## Instalar

1. Descarga `DonutTracker-DonutSMP.apk`.
2. Instálala en Android (permitir "Instalar apps desconocidas" si pide).
3. Abre la app y pulsa **🔔 Notificar**.
4. Configura alertas y guarda.

## Sin ofuscación

- `minifyEnabled false`
- `shrinkResources false`
- Código fuente completo en este repo para que cualquiera lo revise.

## Nota

Datos en vivo desde donut.auction. Recomendaciones automáticas (guía), no garantía. Si donut.auction cambia su API/formato, la app puede requerir actualización.
