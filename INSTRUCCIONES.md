# Dashboard de Voluntarios - Instrucciones de Despliegue

Sigue estos pasos precisos para poner en funcionamiento tu web app utilizando Google Sheets y Google Apps Script. 

Esta solución es 100% gratuita y no expone claves API en el frontend.

---

## 🏗️ Fase 1: Configurar la Base de Datos (Google Sheets)
1. Crea un nuevo Google Sheet en tu cuenta de Google (sheet.new).
2. Renombra la "Hoja 1" predeterminada cambiándole el nombre a **`Voluntarios`** (respetando mayúsculas).
3. En la fila 1 de la hoja `Voluntarios`, crea los siguientes encabezados de columnas exactamente con estos nombres de la A a la H:
   - `id` (A)
   - `nombre` (B)
   - `telefono` (C)
   - `ministerio` (D)
   - `servicios_hechos` (E)
   - `meta` (F)
   - `ultimo_servicio_fecha` (G)
   - `notas` (H)
4. Llena la hoja con algunos voluntarios de prueba bajo esos encabezados. 
   > **Nota:** Asegúrate de que `id` sea único (ej: V001, V002), `servicios_hechos` inicie en `0` o algún número, y la `meta` sea `51`.

## ⚙️ Fase 2: Configurar el Backend (Google Apps Script)
1. En el mismo Google Sheet que acabas de crear, ve en el menú superior a **Extensiones > Apps Script**.
2. Se abrirá una nueva pestaña técnica. Borra cualquier código que aparezca (probablemente `function myFunction() {}`).
3. Abre el archivo **`Code.gs`** que recibiste y pega todo su contenido ahí.
4. Presiona el ícono de **Guardar** 💾 (o `Ctrl + S` / `Cmd + S`).

## 🚀 Fase 3: Publicar como Web App 
*(Esto es lo que conectará la base de datos a internet de forma segura)*
1. En la esquina superior derecha del editor de Apps Script, presiona el botón azul **Implementar** (Deploy) y luego selecciona **Nueva implementación** (New deployment).
2. Presiona el ícono del engranaje ⚙️ junto a *Seleccionar tipo* y elige **Aplicación web**.
3. Rellena los datos de la siguiente manera:
   - **Descripción**: `Dashboard Voluntarios API` (u opcional).
   - **Ejecutar como**: Selecciona **`Yo`** (tu correo).
   - **Quién tiene acceso**: OBLIGATORIO elegir **`Cualquier persona`** (Anyone). *Si no haces esto, el sitio web fallará porque no podrá acceder a la base de datos.*
4. Haz clic en el botón azul **Implementar**.
5. Te saldrá un aviso de "Autorización necesaria". Haz clic en **Autorizar accesos** y selecciona tu cuenta de Google.
   > ⚠️ **Advertencia de Google:** Te aparecerá una alerta de "Google no verificó esta app" (porque la acabas de crear). Haz clic en la opción de abajo que dice **Configuración Avanzada** y luego en el enlace oculto **"Ir a [Nombre del Proyecto] (inseguro)"**.
6. En la siguiente pantalla, confirma los permisos usando el botón **Permitir**.
7. Al finalizar, aparecerá una pantalla verde. Copia la URL larguísima que aparece bajo **URL de la aplicación web** (terminada en `/exec`) y pulsa en *Hecho*.

## 🔗 Fase 4: Conectar tu Frontend a la base de datos
1. Abre el archivo **`app.js`** en tu editor de código.
2. Ve a la línea 6, donde dice:
   ```javascript
   const SCRIPT_URL = "LA_URL_DE_TU_GOOGLE_WEB_APP_ACA";
   ```
3. Reemplaza el texto `"LA_URL_DE_TU_GOOGLE_WEB_APP_ACA"` por la URL que copiaste en el paso anterior. ¡Ojo! Asegúrate de que las comillas queden ahí.
4. Guarda el archivo `app.js`.

---

## 🎉 ¡Listo para Usar!
Simplemente abre el archivo **`index.html`** dándole doble clic en tu computadora (se abrirá en tu navegador Chrome, Edge o Safari). 

Verás el dashboard cargando los datos reales desde tu Google Sheet. Cada vez que marques una asistencia:
- El sistema **validará que el día sea Jueves, Viernes, Sábado o Domingo**.
- Creará una nueva fila en una hoja automática llamada `Asistencias` dentro de tu Documento como historial.
- Aumentará el conteo de tu tabla `Voluntarios` automáticamente y recalculará la barra de progreso al 51%.

> **Si quieres alojarlo en la nube gratis (Opcional):**
> Arrastra la carpeta completa (con tus archivos HTML, CSS y JS) a plataformas gratuitas como [Vercel](https://vercel.com/) o [Netlify](https://netlify.com/) para que el Dashboard tenga un link público real (ej: mis-voluntarios.netlify.app) y lo puedas ver desde tu celular sin necesidad de tener tu PC encendida.
