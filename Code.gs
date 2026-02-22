// ==========================================
// BACKEND (Google Apps Script)
// Archivo: Code.gs
// ==========================================

function doGet(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Voluntarios");
    if (!sheet) throw new Error("Hoja 'Voluntarios' no encontrada.");
    
    const data = sheet.getDataRange().getValues();
    const headers = data.shift(); // Remover la cabecera
    
    const voluntarios = data.map(row => {
      let obj = {};
      headers.forEach((h, i) => obj[h] = row[i]);
      // Formatear si la fecha es un objeto Date
      if (obj['ultimo_servicio_fecha'] instanceof Date) {
        obj['ultimo_servicio_fecha'] = Utilities.formatDate(obj['ultimo_servicio_fecha'], Session.getScriptTimeZone(), "yyyy-MM-dd");
      }
      return obj;
    });
    
    return jsonResponse({ exito: true, voluntarios: voluntarios });
  } catch(error) {
    return jsonResponse({ error: error.message }, 500);
  }
}

function doPost(e) {
  try {
    // Leemos el payload. El frontend manda como string plano para evitar el CORS preflight Options
    const rawData = e.postData.contents;
    const params = JSON.parse(rawData);
    
    const id_voluntario = params.id_voluntario;
    const fecha_servicio = params.fecha_servicio; // Formato esperado: YYYY-MM-DD
    const comentario = params.comentario || "";
    
    if (!id_voluntario || !fecha_servicio) {
       return jsonResponse({error: "Faltan datos obligatorios (id_voluntario, fecha_servicio)"}, 400);
    }
    
    // 1. Validar Día (Jueves, Viernes, Sábado o Domingo)
    // Dividimos manualmente para evitar que JS reste un día por la zona horaria (UTC -> Local)
    const [y, m, d] = fecha_servicio.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dayOfWeek = dateObj.getDay(); // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
    
    if (dayOfWeek >= 1 && dayOfWeek <= 3) {
      return jsonResponse({error: "El servicio solo puede registrarse de Jueves a Domingo."}, 400);
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let asistenciasSheet = ss.getSheetByName("Asistencias");
    const voluntariosSheet = ss.getSheetByName("Voluntarios");
    
    if (!voluntariosSheet) throw new Error("Falta la hoja 'Voluntarios'.");
    
    // Si la hoja Asistencias no existe o está vacía, aseguramos la estructura
    if (!asistenciasSheet) {
      asistenciasSheet = ss.insertSheet("Asistencias");
      asistenciasSheet.appendRow(["timestamp", "id_voluntario", "fecha_servicio", "dia_semana", "registrado_por", "comentario"]);
    } else if (asistenciasSheet.getLastRow() === 0) {
      asistenciasSheet.appendRow(["timestamp", "id_voluntario", "fecha_servicio", "dia_semana", "registrado_por", "comentario"]);
    }
    
    // 2. Verificar duplicados (mismo voluntario, misma fecha)
    const asistData = asistenciasSheet.getDataRange().getValues();
    const asistHeaders = asistData.shift(); // Omitir cabecera
    const idxIdAsist = asistHeaders.indexOf("id_voluntario");
    const idxFechaAsist = asistHeaders.indexOf("fecha_servicio");
    
    if (idxIdAsist !== -1 && idxFechaAsist !== -1) {
      const duplicado = asistData.some(row => row[idxIdAsist] == id_voluntario && row[idxFechaAsist] == fecha_servicio);
      if (duplicado) {
        return jsonResponse({error: "Ya marcaste asistencia para este voluntario en la misma fecha."}, 400);
      }
    }
    
    // 3. Buscar el voluntario en la hoja Voluntarios para actualizar sus datos
    const volData = voluntariosSheet.getDataRange().getValues();
    const volHeaders = volData[0]; // Fila 1 (Índices = columnas)
    
    const vIdxId = volHeaders.indexOf("id");
    const vIdxServicios = volHeaders.indexOf("servicios_hechos");
    const vIdxUltimo = volHeaders.indexOf("ultimo_servicio_fecha");
    
    let foundRow = -1;
    let currentServicios = 0;
    
    for (let i = 1; i < volData.length; i++) {
       if (volData[i][vIdxId] == id_voluntario) {
          foundRow = i + 1; // +1 porque getRange usa base 1 (y la fila 0 de JS es la fila 1 en Sheets)
          currentServicios = Number(volData[i][vIdxServicios]) || 0;
          break;
       }
    }
    
    if (foundRow === -1) {
       return jsonResponse({error: "Voluntario no encontrado en la base de datos."}, 404);
    }
    
    // 4. Registrar Asistencia
    const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const nombreDia = dias[dayOfWeek];
    
    asistenciasSheet.appendRow([
       new Date(),           // timestamp
       id_voluntario,        // id_voluntario
       fecha_servicio,       // fecha_servicio
       nombreDia,            // dia_semana
       "Web App",            // registrado_por
       comentario            // comentario
    ]);
    
    // 5. Actualizar la hoja Voluntarios
    voluntariosSheet.getRange(foundRow, vIdxServicios + 1).setValue(currentServicios + 1);
    voluntariosSheet.getRange(foundRow, vIdxUltimo + 1).setValue(fecha_servicio);
    
    return jsonResponse({exito: true, mensaje: "¡Asistencia registrada exitosamente!"});
    
  } catch(error) {
    return jsonResponse({error: "Error interno: " + error.message}, 500);
  }
}

// Utilidad para construir la respuesta JSON que el Web App requiere
function jsonResponse(data, code = 200) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// Handling CORS Preflight Options
function handleOptions(e) {
  return ContentService.createTextOutput("OK")
    .setMimeType(ContentService.MimeType.TEXT);
}
