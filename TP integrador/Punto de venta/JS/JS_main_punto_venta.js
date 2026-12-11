const API_PV_URL = "./api_venta.php";

let accesoriosDisponibles = [];
let serviciosDisponibles = [];
let sugerenciasActivas = [];
let indiceAutocompletado = -1;
let guardandoVenta = false;
let ultimoElementoFoco = null;

const ticket = {
    accesorio: [],
    servicio: []
};

function escaparHTML(texto) {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function calcularMontoCobrar(datosTicket) {
    const listaAccesorios = Array.isArray(datosTicket?.accesorio) ? datosTicket.accesorio : [];
    const listaServicios = Array.isArray(datosTicket?.servicio) ? datosTicket.servicio : [];

    const totalAccesorios = listaAccesorios.reduce((acc, item) => {
        const precio = Number(item.precio) || 0;
        const cantidad = Number(item.cantidad) || 1;
        return acc + precio * cantidad;
    }, 0);

    const totalServicio = listaServicios.reduce((acc, item) => {
        const precio = Number(item.precio) || 0;
        const cantidad = Number(item.cantidad) || 1;
        return acc + precio * cantidad;
    }, 0);

    return {
        totalAccesorios,
        totalServicio,
        TotalCobrar: totalAccesorios + totalServicio
    };
}

function formatearPesos(valor) {
    return "$" + (Number(valor) || 0).toLocaleString("es-AR");
}

async function parsearRespuestaJSON(res) {
    const texto = await res.text();
    try {
        return JSON.parse(texto);
    } catch {
        throw new Error(`Respuesta inválida del servidor (HTTP ${res.status})`);
    }
}

function poblarSugerenciasAccesorios() {
    const datalist = document.getElementById("listaAccesoriosSugeridos");
    if (!datalist) return;

    datalist.innerHTML = accesoriosDisponibles
        .filter(acc => acc.stock > 0)
        .map(acc => `<option value="${escaparHTML(acc.nombre)}"></option>`)
        .join("");
}

function poblarSelectServicios() {
    const select = document.getElementById("selectServicioVenta");
    if (!select) return;

    const idsYaCargados = new Set(
        ticket.servicio
            .map(item => Number(item.id_servicio))
            .filter(id => Number.isInteger(id) && id > 0)
    );

    select.innerHTML =
        `<option value="">-- Servicio rápido / manual --</option>` +
        serviciosDisponibles
            .map(srv => {
                const modelo = (srv.equipo_modelo || "").trim();
                const falla = (srv.tipo_falla || "").trim();
                const yaAgregado = idsYaCargados.has(srv.id);
                const sufijo = yaAgregado ? " [Ya cargado]" : "";
                const texto = `${modelo} - ${falla} (${formatearPesos(srv.costo_mano_obra)})${sufijo}`;
                return `<option value="${srv.id}" ${yaAgregado ? "disabled" : ""}>${escaparHTML(texto)}</option>`;
            })
            .join("");
}

async function cargarAccesoriosDisponibles() {
    try {
        const res = await fetch(`${API_PV_URL}?accion=accesorios`);
        const data = await parsearRespuestaJSON(res);

        if (res.ok && data.ok && Array.isArray(data.accesorios)) {
            accesoriosDisponibles = data.accesorios.map(acc => ({
                id: Number(acc.id ?? acc.id_accesorio),
                nombre: acc.nombre ?? "",
                categoria: acc.categoria ?? "",
                precio: Number(acc.precio) || 0,
                stock: Number(acc.stock) || 0
            }));
            poblarSugerenciasAccesorios();
        }
    } catch (error) {
        console.error("No se pudieron cargar los accesorios disponibles:", error);
    }
}

async function cargarServiciosDisponibles() {
    try {
        const res = await fetch(`${API_PV_URL}?accion=servicios`);
        const data = await parsearRespuestaJSON(res);

        if (res.ok && data.ok && Array.isArray(data.servicios)) {
            serviciosDisponibles = data.servicios.map(srv => ({
                id: Number(srv.id ?? srv.id_servicio),
                id_venta: srv.id_venta ? Number(srv.id_venta) : null,
                equipo_modelo: srv.equipo_modelo ?? "",
                tipo_falla: srv.tipo_falla ?? "",
                costo_mano_obra: Number(srv.costo_mano_obra) || 0,
                estado_dispositivo: srv.estado_dispositivo ?? ""
            }));
            poblarSelectServicios();
        }
    } catch (error) {
        console.error("No se pudieron cargar los servicios técnicos:", error);
    }
}

function estaAutocompletadoVisible() {
    const lista = document.getElementById("autocompleteAccesorios");
    return Boolean(lista && !lista.classList.contains("oculto") && sugerenciasActivas.length > 0);
}

function ocultarAutocompletadoProducto() {
    const lista = document.getElementById("autocompleteAccesorios");
    sugerenciasActivas = [];
    indiceAutocompletado = -1;
    if (lista) {
        lista.innerHTML = "";
        lista.classList.add("oculto");
    }
}

function aplicarDatosAccesorioAFormulario(acc) {
    const inputPrecio = document.getElementById("precioProductoVenta");
    const inputCantidad = document.getElementById("cantidadProductoVenta");

    if (inputPrecio) inputPrecio.value = acc.precio;
    if (inputCantidad) {
        if (acc.stock > 0) {
            inputCantidad.max = String(acc.stock);
            if (Number(inputCantidad.value) > acc.stock) {
                inputCantidad.value = String(acc.stock);
            }
        } else {
            inputCantidad.removeAttribute("max");
        }
    }
}

function seleccionarAccesorioAutocompletado(acc) {
    const inputNombre = document.getElementById("nombreProductoVenta");
    const inputCantidad = document.getElementById("cantidadProductoVenta");

    if (inputNombre) inputNombre.value = acc.nombre;
    aplicarDatosAccesorioAFormulario(acc);

    ocultarAutocompletadoProducto();
    inputCantidad?.focus();
}

function resaltarItemAutocompletado() {
    const lista = document.getElementById("autocompleteAccesorios");
    if (!lista) return;

    const items = lista.querySelectorAll(".autocomplete-item[data-index]");
    items.forEach((el, idx) => {
        const activo = idx === indiceAutocompletado;
        el.classList.toggle("activo", activo);
        if (activo) {
            el.scrollIntoView({ block: "nearest" });
        }
    });
}

function renderizarAutocompletadoProducto(termino = "") {
    const lista = document.getElementById("autocompleteAccesorios");
    if (!lista) return;

    const consulta = termino.trim().toLowerCase();
    sugerenciasActivas = accesoriosDisponibles
        .filter(acc => acc.stock > 0)
        .filter(acc =>
            !consulta ||
            acc.nombre.toLowerCase().includes(consulta) ||
            acc.categoria.toLowerCase().includes(consulta)
        )
        .slice(0, 8);

    indiceAutocompletado = -1;

    if (sugerenciasActivas.length === 0) {
        lista.innerHTML = `<div class="autocomplete-item"><span>Sin coincidencias con stock</span></div>`;
        lista.classList.remove("oculto");
        return;
    }

    lista.innerHTML = sugerenciasActivas
        .map((acc, idx) => `
            <div class="autocomplete-item" role="option" data-index="${idx}">
                <span>${escaparHTML(acc.nombre)}</span>
                <span class="autocomplete-meta">${formatearPesos(acc.precio)} · Stock: ${acc.stock}</span>
            </div>
        `)
        .join("");

    lista.querySelectorAll(".autocomplete-item[data-index]").forEach(el => {
        el.addEventListener("mousedown", (e) => {
            e.preventDefault();
            const idx = Number(el.getAttribute("data-index"));
            if (sugerenciasActivas[idx]) {
                seleccionarAccesorioAutocompletado(sugerenciasActivas[idx]);
            }
        });
    });

    lista.classList.remove("oculto");
}

function renderizarFilas(tbody, items, tipo) {
    if (!tbody) return;

    if (items.length === 0) {
        const labelVacio = tipo === "accesorio" ? "Sin accesorios cargados" : "Sin servicios cargados";
        tbody.innerHTML = `<tr><td colspan="3" class="celda texto-centro">${labelVacio}</td></tr>`;
        return;
    }

    tbody.innerHTML = items
        .map((item, index) => {
            const cant = Number(item.cantidad) || 1;
            const subtotal = (Number(item.precio) || 0) * cant;
            const etiquetaCant = cant > 1 ? ` (x${cant})` : "";

            return `
                <tr class="fila-tabla">
                    <td class="celda fuente-media">${escaparHTML(item.producto)}${etiquetaCant}</td>
                    <td class="celda texto-centro">${formatearPesos(subtotal)}</td>
                    <td class="celda texto-centro">
                        <button type="button" onclick="quitarItem('${tipo}', ${index})" class="btn-eliminar-simple" title="Borrar" aria-label="Borrar ${escaparHTML(item.producto)}">✕</button>
                    </td>
                </tr>
            `;
        })
        .join("");
}

function renderizarPuntoVenta() {
    const tbodyProductos = document.getElementById("tablaProductosVenta");
    const tbodyServicios = document.getElementById("tablaServiciosVenta");
    const mostrarPantalla = document.getElementById("montoTotalVenta");

    renderizarFilas(tbodyProductos, ticket.accesorio, "accesorio");
    renderizarFilas(tbodyServicios, ticket.servicio, "servicio");
    poblarSelectServicios();

    if (mostrarPantalla) {
        const { TotalCobrar } = calcularMontoCobrar(ticket);
        mostrarPantalla.textContent = formatearPesos(TotalCobrar);
    }
}

function abrirModalProducto() {
    ultimoElementoFoco = document.activeElement;
    const form = document.getElementById("formProductoVenta");
    const inputCantidad = document.getElementById("cantidadProductoVenta");
    if (form) form.reset();
    inputCantidad?.removeAttribute("max");
    ocultarAutocompletadoProducto();
    document.getElementById("modalProducto")?.classList.remove("oculto");
    const inputNombre = document.getElementById("nombreProductoVenta");
    inputNombre?.focus();
    renderizarAutocompletadoProducto("");
}

function cerrarModalProducto() {
    ocultarAutocompletadoProducto();
    const modal = document.getElementById("modalProducto");
    if (modal && !modal.classList.contains("oculto")) {
        modal.classList.add("oculto");
        ultimoElementoFoco?.focus?.();
    }
}

function abrirModalServicio() {
    ultimoElementoFoco = document.activeElement;
    const form = document.getElementById("formServicioVenta");
    if (form) form.reset();
    poblarSelectServicios();
    document.getElementById("modalServicio")?.classList.remove("oculto");
    document.getElementById("nombreServicioVenta")?.focus();
}

function cerrarModalServicio() {
    const modal = document.getElementById("modalServicio");
    if (modal && !modal.classList.contains("oculto")) {
        modal.classList.add("oculto");
        ultimoElementoFoco?.focus?.();
    }
}

function agregarProductoVenta(event) {
    event.preventDefault();
    const inputNombre = document.getElementById("nombreProductoVenta");
    const inputPrecio = document.getElementById("precioProductoVenta");
    const inputCantidad = document.getElementById("cantidadProductoVenta");

    const textoBuscado = inputNombre ? inputNombre.value.trim() : "";
    const precioIngresado = inputPrecio && inputPrecio.value !== "" ? parseFloat(inputPrecio.value) : NaN;
    const cantidadSolicitada = Math.max(1, parseInt(inputCantidad?.value, 10) || 1);

    if (!textoBuscado) return;

    const coincidencia = accesoriosDisponibles.find(
        acc => acc.nombre.toLowerCase() === textoBuscado.toLowerCase()
    );

    if (coincidencia && coincidencia.stock <= 0) {
        alert(`No hay stock disponible para "${coincidencia.nombre}".`);
        return;
    }

    const precioFinal = !Number.isNaN(precioIngresado) && precioIngresado >= 0
        ? precioIngresado
        : (coincidencia ? coincidencia.precio : 0);

    const existente = ticket.accesorio.find(item =>
        coincidencia
            ? item.id_accesorio === coincidencia.id
            : !item.id_accesorio && item.producto.toLowerCase() === textoBuscado.toLowerCase()
    );

    const nuevaCantidad = (existente ? existente.cantidad : 0) + cantidadSolicitada;

    if (coincidencia && nuevaCantidad > coincidencia.stock) {
        alert(`Solo hay ${coincidencia.stock} unidades en stock de "${coincidencia.nombre}".`);
        return;
    }

    if (existente) {
        existente.cantidad = nuevaCantidad;
        existente.precio = precioFinal;
    } else {
        ticket.accesorio.push({
            id_accesorio: coincidencia ? coincidencia.id : null,
            producto: coincidencia ? coincidencia.nombre : textoBuscado,
            precio: precioFinal,
            cantidad: cantidadSolicitada
        });
    }

    renderizarPuntoVenta();
    cerrarModalProducto();
}

function agregarServicioVenta(event) {
    event.preventDefault();
    const selectSrv = document.getElementById("selectServicioVenta");
    const inputDesc = document.getElementById("nombreServicioVenta");
    const inputMonto = document.getElementById("precioServicioVenta");

    const idSrv = selectSrv && selectSrv.value ? Number(selectSrv.value) : null;
    const srvDb = idSrv ? serviciosDisponibles.find(s => s.id === idSrv) : null;

    if (idSrv && ticket.servicio.some(item => item.id_servicio === idSrv)) {
        alert("Este servicio registrado ya está cargado en la venta.");
        return;
    }

    const producto = inputDesc ? inputDesc.value.trim() : "";
    const precio = inputMonto ? parseFloat(inputMonto.value) : NaN;

    if (!producto || Number.isNaN(precio) || precio < 0) return;

    ticket.servicio.push({
        id_servicio: srvDb ? srvDb.id : null,
        equipo_modelo: srvDb ? srvDb.equipo_modelo : producto,
        tipo_falla: srvDb ? srvDb.tipo_falla : producto,
        producto,
        precio,
        cantidad: 1
    });

    renderizarPuntoVenta();
    cerrarModalServicio();
}

function quitarItem(tipo, index) {
    if (!Array.isArray(ticket[tipo]) || index < 0 || index >= ticket[tipo].length) return;
    ticket[tipo].splice(index, 1);
    renderizarPuntoVenta();
}

function descargarComprobanteTxt({
    idVenta,
    fechaHora = new Date(),
    clienteTexto = "Mostrador / Consumidor final",
    medioPago = "efectivo",
    accesorios = [],
    servicios = [],
    totalAccesorios = 0,
    totalServicios = 0,
    total = 0
}) {
    const separador = "=".repeat(44);
    const linea = "-".repeat(44);
    const fechaFormateada = fechaHora.toLocaleString("es-AR", {
        dateStyle: "short",
        timeStyle: "medium"
    });

    const lineas = [
        separador,
        "         COMPROBANTE DE VENTA - TALLER",
        separador,
        `Comprobante N° : #${String(idVenta).padStart(6, "0")}`,
        `Fecha y hora   : ${fechaFormateada}`,
        `Cliente        : ${clienteTexto || "Mostrador / Consumidor final"}`,
        `Medio de pago  : ${String(medioPago).toUpperCase()}`,
        linea
    ];

    if (accesorios.length > 0) {
        lineas.push("ACCESORIOS:");
        accesorios.forEach(item => {
            const cant = Number(item.cantidad) || 1;
            const precioUnit = Number(item.precio) || 0;
            const subtotal = precioUnit * cant;
            lineas.push(`- ${item.producto} (x${cant}) @ ${formatearPesos(precioUnit)} = ${formatearPesos(subtotal)}`);
        });
        lineas.push(`Subtotal accesorios: ${formatearPesos(totalAccesorios)}`);
        lineas.push(linea);
    }

    if (servicios.length > 0) {
        lineas.push("SERVICIOS TECNICOS:");
        servicios.forEach(item => {
            const cant = Number(item.cantidad) || 1;
            const precio = Number(item.precio) || 0;
            const subtotal = precio * cant;
            const refSrv = item.id_servicio ? ` [Srv #${item.id_servicio}]` : "";
            lineas.push(`- ${item.producto}${refSrv}: ${formatearPesos(subtotal)}`);
        });
        lineas.push(`Subtotal servicios : ${formatearPesos(totalServicios)}`);
        lineas.push(linea);
    }

    lineas.push(`TOTAL A PAGAR  : ${formatearPesos(total)}`);
    lineas.push(separador);
    lineas.push("      Gracias por su compra / consulta");
    lineas.push(separador);

    // \r\n ayuda a que se vea bien alineado en el Bloc de notas de Windows
    const contenido = lineas.join("\r\n");
    const blob = new Blob([contenido], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `comprobante_venta_${idVenta}.txt`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function finalizarVenta() {
    if (guardandoVenta) return;

    const metodoPago = document.getElementById("metodoPagoVenta")?.value || "efectivo";
    const clienteRaw = document.getElementById("clienteVenta")?.value?.trim() || "";
    const idCliente = /^\d+$/.test(clienteRaw) ? Number(clienteRaw) : null;
    const btnFinalizar = document.getElementById("btnFinalizarVenta");

    const { TotalCobrar } = calcularMontoCobrar(ticket);

    if (ticket.accesorio.length === 0 && ticket.servicio.length === 0) {
        alert("Agregá al menos un accesorio o servicio antes de finalizar la venta.");
        return;
    }

    const accesoriosSinId = ticket.accesorio.filter(item => !Number(item.id_accesorio));
    if (accesoriosSinId.length > 0) {
        alert("Seleccioná accesorios existentes del listado para descontar stock correctamente.");
        return;
    }

    const payload = {
        id_cliente: idCliente,
        medio_pago: metodoPago,
        accesorios: ticket.accesorio.map(item => ({
            id_accesorio: Number(item.id_accesorio),
            cantidad: Number(item.cantidad) || 1,
            precio: Number(item.precio) || 0
        })),
        servicios: ticket.servicio.map(item => ({
            id_servicio: item.id_servicio ? Number(item.id_servicio) : null,
            precio: Number(item.precio) || 0,
            cantidad: Number(item.cantidad) || 1
        }))
    };

    guardandoVenta = true;
    if (btnFinalizar) btnFinalizar.disabled = true;

    try {
        const res = await fetch(`${API_PV_URL}?accion=registrar_venta`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await parsearRespuestaJSON(res);

        if (!res.ok || !data.ok) {
            alert(data.error || "No se pudo registrar la venta");
            return;
        }

        const montoFinal = data.total ?? TotalCobrar;
        const { totalAccesorios, totalServicio } = calcularMontoCobrar(ticket);

        descargarComprobanteTxt({
            idVenta: data.id_venta,
            clienteTexto: clienteRaw || (idCliente ? `Cliente #${idCliente}` : "Mostrador / Consumidor final"),
            medioPago: metodoPago,
            accesorios: [...ticket.accesorio],
            servicios: [...ticket.servicio],
            totalAccesorios: data.total_accesorios ?? totalAccesorios,
            totalServicios: data.total_servicios ?? totalServicio,
            total: montoFinal
        });

        alert(`Venta #${data.id_venta} registrada por ${formatearPesos(montoFinal)}.`);

        ticket.accesorio = [];
        ticket.servicio = [];
        const inputCliente = document.getElementById("clienteVenta");
        if (inputCliente) inputCliente.value = "";

        renderizarPuntoVenta();
        await Promise.all([
            cargarAccesoriosDisponibles(),
            cargarServiciosDisponibles()
        ]);
    } catch (error) {
        console.error("Error al finalizar la venta:", error);
        alert("Error de conexión o respuesta inesperada del servidor al registrar la venta.");
    } finally {
        guardandoVenta = false;
        if (btnFinalizar) btnFinalizar.disabled = false;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const inputNombreAcc = document.getElementById("nombreProductoVenta");
    const inputCantidadAcc = document.getElementById("cantidadProductoVenta");
    const selectSrv = document.getElementById("selectServicioVenta");
    const inputDescSrv = document.getElementById("nombreServicioVenta");
    const inputMontoSrv = document.getElementById("precioServicioVenta");
    const modalProducto = document.getElementById("modalProducto");
    const modalServicio = document.getElementById("modalServicio");

    inputNombreAcc?.addEventListener("focus", () => {
        renderizarAutocompletadoProducto(inputNombreAcc.value);
    });

    inputNombreAcc?.addEventListener("input", () => {
        const encontrada = accesoriosDisponibles.find(
            acc => acc.nombre.toLowerCase() === inputNombreAcc.value.trim().toLowerCase()
        );
        if (encontrada) {
            aplicarDatosAccesorioAFormulario(encontrada);
        } else {
            inputCantidadAcc?.removeAttribute("max");
        }
        renderizarAutocompletadoProducto(inputNombreAcc.value);
    });

    inputNombreAcc?.addEventListener("keydown", (e) => {
        const visible = estaAutocompletadoVisible();

        if (e.key === "ArrowDown" && visible) {
            e.preventDefault();
            indiceAutocompletado = (indiceAutocompletado + 1) % sugerenciasActivas.length;
            resaltarItemAutocompletado();
        } else if (e.key === "ArrowUp" && visible) {
            e.preventDefault();
            indiceAutocompletado = (indiceAutocompletado - 1 + sugerenciasActivas.length) % sugerenciasActivas.length;
            resaltarItemAutocompletado();
        } else if (e.key === "Enter" && visible && indiceAutocompletado >= 0) {
            e.preventDefault();
            seleccionarAccesorioAutocompletado(sugerenciasActivas[indiceAutocompletado]);
        } else if (e.key === "Escape" && visible) {
            e.preventDefault();
            e.stopPropagation();
            ocultarAutocompletadoProducto();
        }
    });

    selectSrv?.addEventListener("change", () => {
        const srv = serviciosDisponibles.find(s => s.id === Number(selectSrv.value));
        if (srv) {
            if (inputDescSrv) inputDescSrv.value = `${srv.equipo_modelo} - ${srv.tipo_falla}`;
            if (inputMontoSrv) inputMontoSrv.value = srv.costo_mano_obra;
        } else {
            if (inputDescSrv) inputDescSrv.value = "";
            if (inputMontoSrv) inputMontoSrv.value = "";
        }
    });

    modalProducto?.addEventListener("click", (e) => {
        if (e.target === modalProducto) cerrarModalProducto();
    });

    modalServicio?.addEventListener("click", (e) => {
        if (e.target === modalServicio) cerrarModalServicio();
    });

    document.addEventListener("click", (e) => {
        if (!e.target.closest(".autocompletar-wrapper")) {
            ocultarAutocompletadoProducto();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            if (estaAutocompletadoVisible()) {
                ocultarAutocompletadoProducto();
                return;
            }
            cerrarModalProducto();
            cerrarModalServicio();
        }
    });

    renderizarPuntoVenta();
    cargarAccesoriosDisponibles();
    cargarServiciosDisponibles();
});