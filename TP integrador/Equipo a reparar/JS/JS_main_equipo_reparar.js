const API_URL = "./api_equipos.php";
let equipos = [];

function actualizarContadores(contadoresDesdeApi = null) {
    let enProceso = 0;
    let esperando = 0;
    let listos = 0;
    let total = 0;

    if (contadoresDesdeApi) {
        enProceso = contadoresDesdeApi.enProceso ?? 0;
        esperando = contadoresDesdeApi.esperando ?? 0;
        listos    = contadoresDesdeApi.listos ?? 0;
        total     = contadoresDesdeApi.total ?? 0;
    } else {
        enProceso = equipos.filter(e => e.estado === "En Proceso").length;
        esperando = equipos.filter(e => e.estado === "Esperando Repuesto").length;
        listos    = equipos.filter(e => e.estado === "Listo para entregar").length;
        total     = enProceso + esperando + listos;
    }

    const elProceso   = document.getElementById("count-proceso");
    const elEsperando = document.getElementById("count-esperando");
    const elListos    = document.getElementById("count-listos");
    const elTotal     = document.getElementById("count-total");

    if (elProceso)   elProceso.textContent = enProceso;
    if (elEsperando) elEsperando.textContent = esperando;
    if (elListos)    elListos.textContent = listos;
    if (elTotal)     elTotal.textContent = total;
}

function renderizarTabla() {
    const tbody = document.getElementById("cuerpoTablaEquipos");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (equipos.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="celda texto-centro texto-gris">
                    No hay equipos activos en taller.
                </td>
            </tr>
        `;
        return;
    }

    equipos.forEach(eq => {
        let claseBadge = "";
        if (eq.estado === "En Proceso") claseBadge = "badge-proceso";
        else if (eq.estado === "Esperando Repuesto") claseBadge = "badge-repuesto";
        else if (eq.estado === "Listo para entregar") claseBadge = "badge-listo";

        const fila = document.createElement("tr");
        fila.className = "fila-tabla";
        fila.innerHTML = `
            <td class="celda">${eq.id}</td>
            <td class="celda fuente-media">${eq.equipo_modelo}</td>
            <td class="celda">${eq.cliente}</td>
            <td class="celda"><span class="badge ${claseBadge}">${eq.estado}</span></td>
            <td class="celda">${eq.problema}</td>
            <td class="celda texto-centro">
                <div class="menu-acciones">
                    <button type="button" class="btn-acciones" onclick="toggleMenu(event)">⋮</button>
                    <div class="menu-desplegable oculto">
                        <button type="button" class="opcion-menu" onclick="cambiarEstado(${eq.id}, 'En Proceso')">En Proceso</button>
                        <button type="button" class="opcion-menu" onclick="cambiarEstado(${eq.id}, 'Esperando Repuesto')">Esperando Repuesto</button>
                        <button type="button" class="opcion-menu" onclick="cambiarEstado(${eq.id}, 'Listo para entregar')">Listo para entregar</button>
                        <button type="button" class="opcion-menu eliminar" onclick="eliminarEquipo(${eq.id})">Eliminar</button>
                    </div>
                </div>
            </td>
        `;
        tbody.appendChild(fila);
    });
}

async function cargarEquipos() {
    try {
        const res = await fetch(`${API_URL}?accion=listar`);
        const data = await res.json();

        if (!data.ok) {
            console.error(data.error);
            return;
        }

        equipos = data.equipos;
        actualizarContadores(data.contadores);
        renderizarTabla();
    } catch (error) {
        console.error("Error al cargar equipos:", error);
    }
}

async function guardarEquipo(event) {
    event.preventDefault();

    const payload = {
        equipo: document.getElementById("equipo").value.trim(),
        cliente: document.getElementById("cliente").value.trim(),
        estado: document.getElementById("estado").value,
        problema: document.getElementById("problema").value.trim()
    };

    try {
        const res = await fetch(`${API_URL}?accion=crear`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!data.ok) {
            alert(data.error || "No se pudo guardar el equipo");
            return;
        }

        cerrarModal();
        await cargarEquipos();
    } catch (error) {
        console.error("Error al guardar equipo:", error);
    }
}

async function cambiarEstado(id, nuevoEstado) {
    try {
        const res = await fetch(`${API_URL}?accion=estado`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, estado: nuevoEstado })
        });
        const data = await res.json();

        if (!data.ok) {
            alert(data.error || "No se pudo cambiar el estado");
            return;
        }

        await cargarEquipos();
    } catch (error) {
        console.error("Error al cambiar estado:", error);
    }
}

async function eliminarEquipo(id) {
    if (!confirm("¿Seguro que querés eliminar este equipo?")) return;

    try {
        const res = await fetch(`${API_URL}?accion=eliminar`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id })
        });
        const data = await res.json();

        if (!data.ok) {
            alert(data.error || "No se pudo eliminar el equipo");
            return;
        }

        await cargarEquipos();
    } catch (error) {
        console.error("Error al eliminar equipo:", error);
    }
}

function toggleMenu(event) {
    event.stopPropagation();

    const boton = event.currentTarget;
    const menuActual = boton.nextElementSibling;

    document.querySelectorAll(".menu-desplegable").forEach(menu => {
        if (menu !== menuActual) {
            menu.classList.add("oculto");
        }
    });

    menuActual.classList.toggle("oculto");
}

window.addEventListener("click", () => {
    document.querySelectorAll(".menu-desplegable").forEach(menu => {
        menu.classList.add("oculto");
    });
});

document.addEventListener("DOMContentLoaded", () => {
    cargarEquipos();

    const modal = document.getElementById("agregarEquipo");
    const btnAbrir = document.querySelector(".agregarEquipo");
    const formulario = document.getElementById("formularioEquipo");

    if (!modal || !btnAbrir || !formulario) return;

    btnAbrir.addEventListener("click", () => {
        formulario.reset();
        modal.classList.remove("oculto");
    });

    window.cerrarModal = function () {
        modal.classList.add("oculto");
    };

    window.addEventListener("click", (event) => {
        if (event.target === modal) {
            cerrarModal();
        }
    });

    window.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !modal.classList.contains("oculto")) {
            cerrarModal();
        }
    });
});