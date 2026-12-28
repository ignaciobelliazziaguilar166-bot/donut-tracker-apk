# Donut Tracker (APK Android)

App Android (WebView nativa) para ver en vivo los precios de un item de [donut.auction](https://donut.auction) y recibir notificaciones cuando conviene comprar, vender o poner `/order`.

Item preconfigurado:
- https://donut.auction/item/dcfb3245-d126-43df-b62d-6fb7df8515f5

## Qué hace

- Consulta precios en vivo del item (endpoint `__data.json` de donut.auction).
- Muestra: precio stack, precio unidad, best order, lowest listing, cambio 24h, volumen, ventas.
- Señal automática: a qué precio poner `/order`, comprar y vender.
- Notificaciones locales en Android:
  - cuando conviene comprar (precio <= tu objetivo)
  - cuando conviene vender (precio >= tu objetivo)
  - cuando cambia la best order (para ajustar tu `/order`)
  - cuando hay cambio fuerte en 24h
- Revisión en segundo plano cada ~15 min (WorkManager), incluso si la app no está abierta (mientras Android lo permita).

## Descargar APK

1. Ve a la pestaña **Actions** del repo y abre el último run de "Build Android APK".
2. Descarga el artifact `donut-tracker-apk` **o** baja el APK desde **Releases** (tag `latest`).
3. Instala `donut-tracker-debug.apk` en tu celular Android.
4. Activa "Instalar apps desconocidas" si Android lo pide.
5. Abre la app y pulsa **🔔 Notificar** para dar permiso.

## Compilar localmente (opcional)

Requiere Android SDK + JDK 17 + Gradle.

```bash
gradle assembleDebug
```

APK generado en `app/build/outputs/apk/debug/app-debug.apk`.

## Notas

- Los datos vienen de donut.auction.
- Las recomendaciones son una guía automática basada en spread actual, no garantía.
- Android puede limitar trabajos en segundo plano según batería/ahorro de energía.
