# Donut Tracker (APK Android)

App Android (WebView nativa) para ver en vivo los precios de un item de [donut.auction](https://donut.auction) y recibir notificaciones cuando conviene comprar, vender o poner `/order`.

Item preconfigurado:
- https://donut.auction/item/dcfb3245-d126-43df-b62d-6fb7df8515f5

## Qué hace

- Consulta precios en vivo del item (endpoint `__data.json` de donut.auction) directamente desde la app (sin servidor local).
- Muestra: precio stack, precio unidad, best order, lowest listing, cambio 24h, volumen, ventas.
- Señal automática: a qué precio poner `/order`, comprar y vender.
- Notificaciones locales en Android:
  - cuando conviene comprar (precio <= tu objetivo)
  - cuando conviene vender (precio >= tu objetivo)
  - cuando cambia la best order (para ajustar tu `/order`)
  - cuando hay cambio fuerte en 24h
- Revisión en segundo plano cada ~15 min (WorkManager), incluso si la app no está abierta (según permisos/batería de Android).

## Cómo obtener el APK (GitHub Actions)

El repo ya incluye el archivo `build-apk-workflow.yml` (workflow de compilación), pero hay que colocarlo en la ruta de Actions (el token usado para subir el código no tenía permiso `workflow`).

### Opción A (desde la web de GitHub, rápida)
1. Abre el repo en GitHub.
2. Ve a **Add file -> Create new file**.
3. Nombra el archivo exactamente: `.github/workflows/build-apk.yml`
4. Copia y pega el contenido del archivo `build-apk-workflow.yml` que ya está en el repo.
5. Guarda (Commit).
6. Ve a la pestaña **Actions** y espera a que termine "Build Android APK".
7. Descarga el APK desde **Artifacts** o desde **Releases** (tag `latest`): `donut-tracker-debug.apk`.

### Opción B (compilar localmente)
Requiere Android SDK + JDK 17 + Gradle.

```bash
gradle assembleDebug
```

APK generado en: `app/build/outputs/apk/debug/app-debug.apk`

## Instalar en el celular

1. Pasa el `donut-tracker-debug.apk` a tu Android e instálalo.
2. Si Android lo pide, permite **Instalar apps desconocidas**.
3. Abre la app y pulsa **🔔 Notificar** para dar permiso de notificaciones.
4. Ajusta tus alertas (comprar / vender / /order) y pulsa **Guardar alertas**.

## Notas importantes

- Los datos vienen de donut.auction.
- Las recomendaciones son una guía automática basada en spread actual, no garantía.
- Android puede limitar trabajos en segundo plano según batería/ahorro de energía (recomendado: quitar restricción de batería para la app).
- Para que las alertas en segundo plano funcionen, deja las notificaciones permitidas y la app instalada.
