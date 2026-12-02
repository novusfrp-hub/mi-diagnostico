# Manual General y Atajos — Marshall Diagnostics

Guía rápida de uso, flujo de trabajo y atajos de teclado para todas las secciones de la librería técnica.

---

## 1. Docktest (Multímetro)
- **Uso:** Medición en frío (diodo, voltaje, uA, ohmios) de los pines del puerto de carga (`VBUS`, `DP`, `DM`, `CC1`, `CC2`).
- **Flujo:** Conecta el multímetro USB (UNI-T UT61E+), selecciona el campo y captura el valor. Pulsa **Guardar** para almacenar la referencia de placa buena.

## 2. MC Meter (Power Meter USB)
- **Uso:** Monitoreo en tiempo real de voltaje (`VBUS`), corriente (`IBUS`), potencia (`W`), líneas de datos (`D+/D-`), `CC1/CC2` y oscilograma.
- **Modos:** Puedes desacoplar el instrumento en tarjeta flotante, PiP de escritorio o ventana externa para OBS.

## 3. Planos FPC y FPC Batería
- **Pestaña 1 — Placa Buena:** Defines el número de pines, nombres de línea (`LEDA`, `VBAT`, `GND`, `NC`, etc.) y valores de referencia patrón.
- **Pestaña 2 — Diagnóstico:** La plantilla queda protegida (*Golden Lock*). Las mediciones tomadas de una placa cliente se guardan solo en tu navegador (`localStorage`) sin ensuciar la nube.
- **Atajos:**
  - `Espacio` o `Enter`: Avanzar al siguiente pin tras capturar/confirmar.
  - **Voz:** Puedes activar el micrófono y decir *"ok"*, *"listo"* o *"siguiente"*.

## 4. Planos IC / BGA
- **Uso:** Mapeo matricial por filas (`A, B, C...`) y columnas (`1, 2, 3...`) de pads debajo de circuitos integrados.
- **Flujo:** Define esquina guía (`Top-Left`, `Top-Right`, etc.) y mide pad por pad en la escala activa.

## 5. Módulo RFFE
- **Uso:** Escáner de bus RFFE (RP2040 por WebSerial) para verificar comunicación e IDs de amplificadores de potencia y transceivers RF.

## 6. Boardview Pro (PCB)
Al entrar a la pestaña **Boardview PCB**, eliges el **sector** y el **modo de apertura**:

### Los 3 Modos de Vista
1. **`👁️ Solo Ver` (Visor Limpio estilo Borneo):**
   - Una sola barra superior, placa al 100% de pantalla, sin menús de edición ni panel lateral.
   - Arrastra con clic izquierdo para mover la foto; haz clic en cualquier pad para iluminar su **Hilo Borneo** y ver sus 4 escalas en el tooltip.
2. **`🩺 Diagnóstico` (Mesa de Reparación):**
   - Mantiene visible el **Mini Visor del Multímetro** en la esquina superior izquierda (con botón directo **`Conectar / USB ON`** y **`HOLD`**).
   - Panel derecho simplificado solo para comparar `Valor Sano` (protegido) vs `Medición Actual`.
   - Tus pruebas se guardan solo en `localStorage` (`Limpiar Pruebas` / `Pasar a Placa Buena`).
3. **`🛠️ Estudio` (Creación y Edición):**
   - Herramientas completas: `+ Dibujar SMD`, **`🔌 Peine FPC`** (generador automático de conectores de 1 o 2 filas), **`Ráfaga`** (dibujo continuo), `Matriz`, `Capas / Fotos`, **`Bandeja FPC`** (enlazar o estampar mediciones ya tomadas en FPC sin volver a puntear) y `Guardar Boardview`.

### Atajos de Teclado en Boardview Pro
- **`R`**: Rotar 90° el componente seleccionado (en Modo Estudio).
- **`←` / `→` (Flechas):** Retroceder o avanzar al siguiente pad en **Medición Guiada** (*Medir en Orden*).
- **`Enter` (en Medición Actual):** Confirma el valor (convierte `,` en `.` automáticamente) y avanza al siguiente pad si está activa la medición guiada.
- **`Ctrl + Z` / `Ctrl + Y`**: Deshacer / Rehacer cambios.
- **`Shift` (al dibujar SMD):** Bloquea el eje horizontal/vertical para alinear pines rectos.
- **`Esc`**: Cancela el modo estampado FPC, sale de medición guiada, cierra la bandeja o vuelve al puntero.
