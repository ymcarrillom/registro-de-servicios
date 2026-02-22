// ==========================================
// FRONTEND LOGICA (JavaScript Vanilla)
// ==========================================

// ⚠️ IMPORTANTE: PEGA AQUÍ LA URL DE TU WEB APP DE GOOGLE APPS SCRIPT
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyzhVMpG-uXbaktMlOdBhvHhrVLwJpt-c4JWPAqBQmnwEf4HBGWYhz7tO-0jW1-qfs/exec";
const META_SERVICIOS = 51;

// === Estado Global ===
let voluntariosData = [];
let autoRefreshTimer = null;

// === Selectores DOM ===
const DOM = {
    tableBody: document.getElementById('table-body'),
    searchInput: document.getElementById('search-input'),
    filterEquipo: document.getElementById('filter-equipo'),
    btnRefresh: document.getElementById('btn-refresh'),
    btnExport: document.getElementById('btn-export-pdf'),
    lastUpdateSpan: document.getElementById('last-update'),
    mainLoader: document.getElementById('main-loader'),
    emptyState: document.getElementById('empty-state'),
    volTable: document.getElementById('volunteers-table'),
    toast: document.getElementById('toast'),

    // Modal Selectors
    modal: document.getElementById('modal-asistencia'),
    btnClose: document.getElementById('btn-close-modal'),
    btnCancel: document.getElementById('btn-cancel'),
    btnSubmit: document.getElementById('btn-submit'),
    form: document.getElementById('form-asistencia'),
    inputFecha: document.getElementById('fecha-servicio'),
    inputComentario: document.getElementById('comentario'),
    inputVolId: document.getElementById('modal-vol-id'),
    fechaError: document.getElementById('fecha-error'),
    modalVolName: document.getElementById('modal-vol-name')
};

// === Inicialización ===
window.addEventListener('DOMContentLoaded', () => {
    establecerFechaMaximaLocal();
    configurarEventos();
    cargarDatos();

    // Auto refrescar cada 60 segundos
    autoRefreshTimer = setInterval(cargarDatos, 60000);
});

function establecerFechaMaximaLocal() {
    // Calculamos la fecha actual en la zona local del usuario
    const hoy = new Date();
    // Offset en milisegundos
    const local = new Date(hoy.getTime() - (hoy.getTimezoneOffset() * 60000));
    const isoLocal = local.toISOString().split('T')[0];

    DOM.inputFecha.value = isoLocal;
    DOM.inputFecha.max = isoLocal; // Prevenir registros en el futuro
}

function configurarEventos() {
    DOM.btnRefresh.addEventListener('click', cargarDatos);
    DOM.btnExport.addEventListener('click', exportarPDF);
    DOM.searchInput.addEventListener('input', renderizarTabla);
    DOM.filterEquipo.addEventListener('change', renderizarTabla);

    DOM.btnClose.addEventListener('click', cerrarModal);
    DOM.btnCancel.addEventListener('click', cerrarModal);
    DOM.form.addEventListener('submit', registrarAsistencia);
    DOM.inputFecha.addEventListener('change', validarDiaSemana);
}

// === Lógica de Red ===
async function cargarDatos() {
    if (!SCRIPT_URL.startsWith('http')) {
        mostrarToast("⚠️ Advertencia: Reemplaza SCRIPT_URL en app.js con la ruta de tu API", "error");
        DOM.lastUpdateSpan.innerText = "Error de config.";
        return;
    }

    try {
        DOM.mainLoader.classList.remove('hidden');
        DOM.btnRefresh.disabled = true;

        // Fetch mediante GET simple (No necesita CORS Options en Google si el script acepta anónimos)
        const response = await fetch(SCRIPT_URL);
        const data = await response.json();

        if (data.exito) {
            voluntariosData = data.voluntarios;
            actualizarHoraRefresco();
            actualizarFiltroMinisterios();
            actualizarMetricas();
            renderizarTabla();
        } else {
            mostrarToast(data.error || "Error al leer los datos de la hoja", "error");
        }
    } catch (error) {
        mostrarToast("Error de red. Verifica tu conexión o revisa la consola.", "error");
        console.error("Fetch API GET Error:", error);
    } finally {
        DOM.mainLoader.classList.add('hidden');
        DOM.btnRefresh.disabled = false;
    }
}

// === Renderizado Ui ===
function actualizarMetricas() {
    const totalVols = voluntariosData.length;
    let totalServicios = 0;

    voluntariosData.forEach(v => {
        totalServicios += (Number(v.servicios_hechos) || 0);
    });

    let progresoGlobal = 0;
    if (totalVols > 0) {
        progresoGlobal = (totalServicios / (totalVols * META_SERVICIOS)) * 100;
        progresoGlobal = Math.max(0, Math.min(progresoGlobal, 100)); // clamp between 0-100
    }

    document.getElementById('metric-voluntarios').innerText = totalVols;
    document.getElementById('metric-servicios').innerText = totalServicios;
    document.getElementById('metric-progreso').innerText = `${Math.round(progresoGlobal)}%`;
    document.getElementById('progreso-global-fill').style.width = `${progresoGlobal}%`;
}

function actualizarFiltroMinisterios() {
    // Extraer valores únicos ignorando vacíos
    const ministerios = [...new Set(voluntariosData.map(v => v.ministerio).filter(Boolean))];
    const actualSeleccionado = DOM.filterEquipo.value;

    DOM.filterEquipo.innerHTML = '<option value="">Todos los ministerios</option>';
    ministerios.sort().forEach(m => {
        const op = document.createElement('option');
        op.value = m;
        op.textContent = m;
        DOM.filterEquipo.appendChild(op);
    });

    // Restaurar si aún existe
    if (ministerios.includes(actualSeleccionado)) {
        DOM.filterEquipo.value = actualSeleccionado;
    }
}

function renderizarTabla() {
    const buscarTexto = DOM.searchInput.value.toLowerCase().trim();
    const filtrarMins = DOM.filterEquipo.value;

    const filtrados = voluntariosData.filter(vol => {
        const nombreValido = (vol.nombre || "").toLowerCase().includes(buscarTexto);
        const ministerioValido = filtrarMins === "" || vol.ministerio === filtrarMins;
        return nombreValido && ministerioValido;
    });

    DOM.tableBody.innerHTML = '';

    if (filtrados.length === 0) {
        DOM.emptyState.classList.remove('hidden');
        DOM.volTable.style.display = 'none';
        return;
    } else {
        DOM.emptyState.classList.add('hidden');
        DOM.volTable.style.display = 'table';
    }

    filtrados.forEach(vol => {
        const tr = document.createElement('tr');

        const hechos = Number(vol.servicios_hechos) || 0;
        const metaLocal = Number(vol.meta) || META_SERVICIOS;  // Permitir meta individual o global 51
        const maxProgreso = Math.min((hechos / metaLocal) * 100, 100);

        let fechaUltima = vol.ultimo_servicio_fecha ? vol.ultimo_servicio_fecha : "Sin registros";
        // Limpiamos timestamp feo si llegó desde Sheets
        if (fechaUltima.length > 10 && fechaUltima.includes('T')) {
            fechaUltima = fechaUltima.split('T')[0];
        }

        // Color según progreso local
        let barColor = "linear-gradient(90deg, #3b82f6, #60a5fa)"; // Azúl base
        if (maxProgreso >= 100) barColor = "linear-gradient(90deg, #10b981, #34d399)"; // Verde completado
        else if (maxProgreso >= 50) barColor = "linear-gradient(90deg, #8b5cf6, #a78bfa)"; // Morado medio 

        tr.innerHTML = `
            <td><strong style="color: #fff; font-weight: 500;">${vol.nombre}</strong></td>
            <td><span class="badge">${vol.ministerio || 'Sin asignar'}</span></td>
            <td><strong style="color: #fff;">${hechos}</strong> / ${metaLocal}</td>
            <td style="min-width: 140px;">
                <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.3rem;">
                    <span>Avance</span>
                    <span style="font-weight:600; color: #fff;">${Math.round(maxProgreso)}%</span>
                </div>
                <div class="progress-bar-container">
                    <div class="progress-bar-fill" style="width: ${maxProgreso}%; background: ${barColor}"></div>
                </div>
            </td>
            <td><span style="font-family: monospace; font-size:0.9rem">${fechaUltima}</span></td>
            <td>
                <button class="btn btn-glass" onclick="abrirModal('${vol.id}', '${vol.nombre.replace(/'/g, "\\'")}')" aria-label="Marcar asistencia">
                    ✚ Registrar
                </button>
            </td>
        `;
        DOM.tableBody.appendChild(tr);
    });
}

function actualizarHoraRefresco() {
    const ahora = new Date();
    const horaStr = ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    DOM.lastUpdateSpan.innerText = `Actualizado: ${horaStr}`;
}

// === Lógica del Modal ===
window.abrirModal = function (id, nombre) {
    DOM.modalVolName.innerText = nombre;
    DOM.inputVolId.value = id;

    // Limpiar campos y establecer fecha local hoy por defecto
    DOM.form.reset();
    establecerFechaMaximaLocal();
    DOM.fechaError.innerText = "";

    // Validar visualmente la fecha cargada
    validarDiaSemana();

    DOM.modal.classList.remove('hidden');
    DOM.inputFecha.focus();
}

function cerrarModal() {
    DOM.modal.classList.add('hidden');
}

function validarDiaSemana() {
    const fechaText = DOM.inputFecha.value;
    if (!fechaText) return false;

    const [y, m, d] = fechaText.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const day = dateObj.getDay(); // 0(Dom) a 6(Sab)

    // Solo permitimos Jueves (4), Viernes (5), Sábado (6) y Domingo (0)
    // Es decir, prohibimos Lunes (1), Martes (2), Miércoles (3)
    if (day >= 1 && day <= 3) {
        DOM.fechaError.innerText = "Error: El servicio solo se puede marcar de Jueves a Domingo.";
        DOM.btnSubmit.disabled = true;
        return false;
    } else {
        DOM.fechaError.innerText = "";
        DOM.btnSubmit.disabled = false;
        return true;
    }
}

async function registrarAsistencia(e) {
    e.preventDefault();
    if (!validarDiaSemana()) return;

    const params = {
        id_voluntario: DOM.inputVolId.value,
        fecha_servicio: DOM.inputFecha.value,
        comentario: DOM.inputComentario.value.trim()
    };

    DOM.btnSubmit.disabled = true;
    DOM.btnSubmit.innerHTML = `<div class="loader" style="width: 16px; height: 16px; border-width: 2px;"></div> Guardando...`;

    try {
        // Hacemos el request posteando el payload puro como texto
        // Esto evita que el navegador lance la comprobación de Options (CORS Preflight)
        // que Google Apps Script bloquea muchas veces.
        const response = await fetch(SCRIPT_URL, {
            method: 'POST',
            body: JSON.stringify(params),
            headers: {
                // IMPORTANT: NOT 'application/json' to satisfy GAS restrictions
                "Content-Type": "text/plain;charset=utf-8"
            }
        });

        const data = await response.json();

        if (data.exito) {
            mostrarToast("✔️ " + data.mensaje, "success");
            cerrarModal();
            cargarDatos(); // Actualizar interfaz automáticamente
        } else {
            mostrarToast("❌ " + data.error, "error");
        }
    } catch (err) {
        mostrarToast("❌ Hubo un error de conexión al tratar de enviar.", "error");
        console.error("Fetch API POST Error:", err);
    } finally {
        DOM.btnSubmit.disabled = false;
        DOM.btnSubmit.innerText = "Guardar Registro";
    }
}

// === Utilidades ===
function mostrarToast(mensaje, tipo = "success") {
    DOM.toast.innerText = mensaje;
    DOM.toast.className = `toast ${tipo}`;

    setTimeout(() => {
        DOM.toast.className = 'toast hidden';
    }, 5000);
}

// === Exportación PDF ===
function exportarPDF() {
    if (voluntariosData.length === 0) {
        mostrarToast("No hay datos para exportar", "error");
        return;
    }

    // Configurar jsPDF
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('landscape'); // Horizontal para que quepan bien las columnas

    // Obtener fecha y métricas actuales
    const fechaText = new Date().toLocaleDateString();
    const titulo = "Reporte de Desempeño de Voluntarios";
    const totalServicios = document.getElementById('metric-servicios').innerText;
    const progresoText = document.getElementById('metric-progreso').innerText;

    // Diseño del Encabezado
    doc.setFillColor(59, 130, 246); // Azul acento de nuestra paleta
    doc.rect(0, 0, 297, 35, 'F');

    // Textos y Logo del Encabezado
    doc.setTextColor(255, 255, 255);

    // Si tenemos la imagen Base64 (logoBase64 definido en el HTML), la metemos al PDF
    if (typeof logoBase64 !== 'undefined') {
        // imgData, formato, X, Y, Ancho, Alto
        // Ajustamos Ancho x Alto según las proporciones de tu logo
        doc.addImage(logoBase64, 'PNG', 14, 8, 45, 18);
        doc.setFontSize(22);
        doc.text(titulo, 65, 20); // Movemos el título más a la derecha para dar espacio al logo
        doc.setFontSize(10);
        doc.text(`Iglesia Conexión con el Cielo  |  Hacia la meta de 51`, 65, 28);
    } else {
        // Fallback si no hay logo
        doc.setFontSize(22);
        doc.text(titulo, 14, 20);
        doc.setFontSize(10);
        doc.text(`Iglesia Conexión con el Cielo  |  Hacia la meta de 51`, 14, 28);
    }

    // Métricas flotantes en el header
    doc.setFont("helvetica", "bold");
    doc.text(`Total Voluntarios: ${voluntariosData.length}`, 220, 16);
    doc.text(`Servicios Totales: ${totalServicios}`, 220, 22);
    doc.text(`Progreso Global: ${progresoText}`, 220, 28);

    // Preparar Datos para la Tabla
    // Usamos los datos actualmente filtrados si hay un filtro aplicado, 
    // o todos los datos si no hay filtro.
    const buscarTexto = DOM.searchInput.value.toLowerCase().trim();
    const filtrarMins = DOM.filterEquipo.value;

    const filtrados = voluntariosData.filter(vol => {
        const nombreValido = (vol.nombre || "").toLowerCase().includes(buscarTexto);
        const ministerioValido = filtrarMins === "" || vol.ministerio === filtrarMins;
        return nombreValido && ministerioValido;
    });

    const tableData = filtrados.map(vol => {
        const hechos = Number(vol.servicios_hechos) || 0;
        const meta = Number(vol.meta) || META_SERVICIOS;
        const porcentaje = Math.round((hechos / meta) * 100);

        let fechaUltima = vol.ultimo_servicio_fecha ? vol.ultimo_servicio_fecha : "Sin registros";
        if (fechaUltima.length > 10 && fechaUltima.includes('T')) {
            fechaUltima = fechaUltima.split('T')[0];
        }

        return [
            vol.id,
            vol.nombre,
            vol.ministerio || "Sin asignar",
            vol.telefono || "N/A",
            `${hechos} / ${meta}`,
            `${porcentaje}%`,
            fechaUltima
        ];
    });

    // Generar Tabla
    doc.autoTable({
        startY: 42,
        head: [['ID', 'Nombre', 'Ministerio/Equipo', 'Teléfono', 'Servicios', 'Avance', 'Últ. Asistencia']],
        body: tableData,
        theme: 'grid',
        headStyles: {
            fillColor: [59, 130, 246], // Azul acento
            textColor: 255,
            fontStyle: 'bold'
        },
        alternateRowStyles: {
            fillColor: [245, 247, 250]
        },
        styles: {
            font: 'helvetica',
            fontSize: 9,
            cellPadding: 4,
            lineColor: [220, 220, 220],
            lineWidth: 0.1
        },
        columnStyles: {
            0: { fontStyle: 'bold', textColor: [100, 100, 100] }, // ID
            4: { halign: 'center' }, // Servicios
            5: { halign: 'center', fontStyle: 'bold', textColor: [16, 185, 129] }, // %, Color verde base
            6: { fontStyle: 'italic' } // Fecha
        }
    });

    // Footer con número de página
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Página ${i} de ${pageCount} - Generado vía Web App`, 14, doc.internal.pageSize.height - 10);
    }

    // Descargar el archivo
    doc.save(`Reporte_Voluntarios_${fechaText.replace(/\//g, '-')}.pdf`);
    mostrarToast("¡Reporte PDF generado exitosamente!", "success");
}
