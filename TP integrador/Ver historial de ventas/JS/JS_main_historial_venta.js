const API_HISTORIAL_URL = "./api_historial.php";

let historialActual = [];

const formatoMoneda = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
});

// Formatea ganancia con signo + o - sin duplicar el símbolo $
function formatearGanancia(valor) {
    const num = Number(valor) || 0;
    if (num > 0) return `+${formatoMoneda.format(num)}`;
    if (num < 0) return `-${formatoMoneda.format(Math.abs(num))}`;
    return formatoMoneda.format(0);
}

// Renderiza la tabla según la lista recibida (completa o filtrada)
function renderizarTablaHistorial(lista) {
    const tbody = document.getElementById("cuerpoTablaHistorial");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (!Array.isArray(lista) || lista.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="celda texto-centro texto-gris">No se encontraron resultados.</td>
            </tr>
        `;
        return;
    }
    function escaparHTML(texto) {
    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
    lista.forEach(item => {
        const costo = Number(item.Costo) || 0;
        const precioVenta = Number(item.PrecioVenta) || 0;
        const gananciaCalculada = item.Ganancia !== undefined
            ? Number(item.Ganancia) || 0
            : (precioVenta - costo);

        const fila = document.createElement("tr");
        fila.className = "fila-tabla";

        const claseGanancia = gananciaCalculada < 0 ? "texto-rojo" : "texto-azul";

        fila.innerHTML = `
            <td class="celda fuente-media">${escaparHTML(item.Producto ?? "")}</td>
            <td class="celda texto-gris">${escaparHTML(item.Cliente ?? "")}</td>
            <td class="celda texto-centro texto-gris">${formatoMoneda.format(costo)}</td>
            <td class="celda texto-centro">${formatoMoneda.format(precioVenta)}</td>
            <td class="celda texto-centro ${claseGanancia}">${formatearGanancia(gananciaCalculada)}</td>
        `;
        
        tbody.appendChild(fila);
    });
}

function calcularIngresoBruto(lista = historialActual) {
    let total = 0;
    for (let i = 0; i < lista.length; i++) {
        total += Number(lista[i].PrecioVenta) || 0;
    }
    return total;
}

function calcularCostoTotal(lista = historialActual) {
    let total = 0;
    for (let i = 0; i < lista.length; i++) {
        total += Number(lista[i].Costo) || 0;
    }
    return total;
}

function calcularGananciaNeta(lista = historialActual) {
    let total = 0;
    for (let i = 0; i < lista.length; i++) {
        const item = lista[i];
        const ganancia = item.Ganancia !== undefined
            ? Number(item.Ganancia) || 0
            : ((Number(item.PrecioVenta) || 0) - (Number(item.Costo) || 0));
        total += ganancia;
    }
    return total;
}

// Actualiza tarjetas superiores, gráfico circular y leyendas
function actualizarResumenYGrafico(lista = historialActual) {
    const totalIngreso = calcularIngresoBruto(lista);
    const totalCosto = calcularCostoTotal(lista);
    const totalGanancia = calcularGananciaNeta(lista);

    const elIngreso = document.querySelector("#IngresoBrutoTotal");
    const elCosto = document.querySelector("#CostoTotal");
    const elGanancia = document.querySelector("#GananciaTotal");
    const elMontoDes = document.querySelector("#monto-des");

    if (elIngreso) elIngreso.textContent = formatoMoneda.format(totalIngreso);
    if (elCosto) elCosto.textContent = formatoMoneda.format(totalCosto);
    if (elGanancia) elGanancia.textContent = formatoMoneda.format(totalGanancia);
    if (elMontoDes) elMontoDes.textContent = formatoMoneda.format(totalIngreso);

    let porcentajeGanancia = 0;
    let porcentajeCosto = 0;

    if (totalIngreso > 0) {
        porcentajeGanancia = (totalGanancia / totalIngreso) * 100;
        porcentajeCosto = (totalCosto / totalIngreso) * 100;
    }

    const porgGananciaRedondeado = porcentajeGanancia.toFixed(1);
    const porgCostoRedondeado = porcentajeCosto.toFixed(1);

    const elementoGrafico = document.querySelector(".grafico-circular");
    if (elementoGrafico) {
        elementoGrafico.style.setProperty("--porcentaje", `${porgGananciaRedondeado}%`);
    }

    const elPorcentajeCentro = document.querySelector("#textoPorcentajeCentro");
    const elLeyendaGanancia = document.querySelector("#textoLeyendaGanancia");
    const elLeyendaCosto = document.querySelector("#textoLeyendaCosto");

    if (elPorcentajeCentro) elPorcentajeCentro.textContent = `${porgGananciaRedondeado}%`;
    if (elLeyendaGanancia) elLeyendaGanancia.textContent = `Ganancia (${porgGananciaRedondeado}%)`;
    if (elLeyendaCosto) elLeyendaCosto.textContent = `Costo (${porgCostoRedondeado}%)`;
}

// Filtra localmente por producto o cliente sin hacer una petición por cada letra
function filtrarHistorialLocal(texto) {
    const termino = (texto || "").trim().toLowerCase();
    if (!termino) return historialActual;

    return historialActual.filter(item => {
        const producto = String(item.Producto ?? "").toLowerCase();
        const cliente = String(item.Cliente ?? "").toLowerCase();
        return producto.includes(termino) || cliente.includes(termino);
    });
}

async function cargarHistorial(busqueda = "") {
    try {
        const url = busqueda
            ? `${API_HISTORIAL_URL}?q=${encodeURIComponent(busqueda)}`
            : API_HISTORIAL_URL;

        const res = await fetch(url);
        const data = await res.json();

        if (!res.ok || !data.ok || !Array.isArray(data.historial)) {
            throw new Error(data.error || "No se pudo cargar el historial");
        }

        historialActual = data.historial;
        renderizarTablaHistorial(historialActual);
        actualizarResumenYGrafico(historialActual);
    } catch (error) {
        console.error("Error al cargar el historial de ventas:", error);
        const tbody = document.getElementById("cuerpoTablaHistorial");
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="celda texto-centro texto-rojo">Error al cargar el historial desde el servidor.</td>
                </tr>
            `;
        }
    }
}

function inicializarBuscador() {
    // Busca el primer input de texto/búsqueda disponible en la vista
    const inputBuscar =
        document.getElementById("buscarHistorial") ||
        document.getElementById("buscadorHistorial") ||
        document.querySelector('input[type="search"], input[placeholder*="Buscar"], input[placeholder*="buscar"]');

    if (!inputBuscar) return;

    inputBuscar.addEventListener("input", () => {
        const filtrados = filtrarHistorialLocal(inputBuscar.value);
        renderizarTablaHistorial(filtrados);
        actualizarResumenYGrafico(filtrados);
    });
}

document.addEventListener("DOMContentLoaded", async () => {
    inicializarBuscador();
    await cargarHistorial();
});