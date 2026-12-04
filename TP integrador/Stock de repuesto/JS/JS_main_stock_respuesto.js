const API_URL = "./api_respuestos.php";
let respuestos = [];

document.addEventListener("DOMContentLoaded", () => {
    const modal = document.getElementById("agregarRespuesto");
    const btnAbrir = document.querySelector(".agregarRespuesto");
    const formulario = document.getElementById("formularioRespuesto");

    cargarRespuestos();

    if (!modal || !btnAbrir || !formulario) return;

    btnAbrir.addEventListener("click", () => {
        formulario.reset();
        document.getElementById("idRespuesto").value = "";
        document.querySelector(".modal-titulo").textContent = "Nuevo Respuesto";
        abrirModal();
    });

    window.addEventListener("click", (event) => {
        if (event.target === modal) cerrarModal();

        if (!event.target.closest(".menu-acciones")) {
            document.querySelectorAll(".menu-desplegable").forEach(m => m.classList.add("oculto"));
        }
    });

    window.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !modal.classList.contains("oculto")) {
            cerrarModal();
        }
    });
});

async function cargarRespuestos() {
    try {
        const res = await fetch(`${API_URL}?accion=listar`);
        const data = await res.json();

        if (!res.ok || !data.ok) {
            console.error(data.error || "Error al obtener respuestos");
            renderizarTabla([]);
            return;
        }

        const listaRaw = Array.isArray(data.respuestos) ? data.respuestos : [];
        respuestos = listaRaw.map(item => ({
            id: Number(item.id ?? item.id_repuesto),
            nombre: item.nombre ?? "",
            categoria: item.categoria ?? "",
            costo: Number(item.costo ?? 0),
            precio: Number(item.precio ?? 0),
            stock: Number(item.stock ?? 0)
        }));

        filtrarRespuestos();
    } catch (error) {
        console.error("Error de conexión al listar respuestos:", error);
    }
}

function abrirModal() {
    const modal = document.getElementById("agregarRespuesto");
    modal.classList.remove("oculto");
    modal.setAttribute("aria-hidden", "false");
}

function cerrarModal() {
    const modal = document.getElementById("agregarRespuesto");
    modal.classList.add("oculto");
    modal.setAttribute("aria-hidden", "true");
}

function renderizarTabla(lista) {
    const tbody = document.getElementById("cuerpoTablaRespuestos");
    tbody.innerHTML = "";

    if (lista.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="celda texto-centro texto-gris">No se encontraron resultados.</td></tr>`;
        return;
    }

    lista.forEach(item => {
        const claseStock = item.stock <= 3 ? "texto-rojo" : "texto-verde";
        const precioFormateado = new Intl.NumberFormat("es-AR", {
            style: "currency",
            currency: "ARS",
            maximumFractionDigits: 0
        }).format(item.precio);

        const fila = document.createElement("tr");
        fila.className = "fila-tabla";
        fila.innerHTML = `
            <td class="celda fuente-media">${item.nombre}</td>
            <td class="celda texto-gris">${item.categoria}</td>
            <td class="celda ${claseStock}">${item.stock}</td>
            <td class="celda">${precioFormateado}</td>
            <td class="celda texto-centro">
                <div class="menu-acciones">
                    <button type="button" class="btn-tres-puntos" onclick="toggleMenu(event)">⋮</button>
                    <div class="menu-desplegable oculto">
                        <button type="button" class="opcion-menu" onclick="editarRespuesto(${item.id})">Editar</button>
                        <button type="button" class="opcion-menu eliminar" onclick="eliminarRespuesto(${item.id})">Eliminar</button>
                    </div>
                </div>
            </td>
        `;
        tbody.appendChild(fila);
    });
}

async function guardarRespuesto(event) {
    event.preventDefault();

    const idValor = document.getElementById("idRespuesto").value.trim();
    const inputCosto = document.getElementById("costo");

    const datos = {
        nombre: document.getElementById("nombre").value.trim(),
        categoria: document.getElementById("categoria").value.trim(),
        costo: inputCosto ? (parseFloat(inputCosto.value) || 0) : 0,
        precio: parseFloat(document.getElementById("precio").value) || 0,
        stock: parseInt(document.getElementById("stock").value, 10) || 0
    };

    const esEdicion = idValor !== "";
    const accion = esEdicion ? "editar" : "crear";
    const payload = esEdicion ? { id: Number(idValor), ...datos } : datos;

    try {
        const res = await fetch(`${API_URL}?accion=${accion}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
            alert(data.error || "No se pudo guardar el respuesto");
            return;
        }

        await cargarRespuestos();
        cerrarModal();
    } catch (error) {
        console.error("Error al guardar respuesto:", error);
        alert("Error de conexión al guardar");
    }
}

function editarRespuesto(id) {
    const item = respuestos.find(a => a.id === id);
    if (!item) return;

    document.getElementById("idRespuesto").value = item.id;
    document.getElementById("nombre").value = item.nombre;
    document.getElementById("categoria").value = item.categoria;
    document.getElementById("stock").value = item.stock;
    document.getElementById("precio").value = item.precio;

    const inputCosto = document.getElementById("costo");
    if (inputCosto) inputCosto.value = item.costo ?? 0;

    document.querySelector(".modal-titulo").textContent = "Editar Respuesto";
    abrirModal();
}

async function eliminarRespuesto(id) {
    const item = respuestos.find(a => a.id === id);
    if (!item) return;

    if (!confirm(`¿Seguro que deseas eliminar "${item.nombre}"?`)) return;

    try {
        const res = await fetch(`${API_URL}?accion=eliminar`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id })
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
            alert(data.error || "No se pudo eliminar el respuesto");
            return;
        }

        await cargarRespuestos();
    } catch (error) {
        console.error("Error al eliminar respuesto:", error);
        alert("Error de conexión al eliminar");
    }
}

function filtrarRespuestos() {
    const inputBusqueda = document.getElementById("entradaBusqueda");
    const termino = inputBusqueda ? inputBusqueda.value.toLowerCase().trim() : "";

    if (!termino) {
        renderizarTabla(respuestos);
        return;
    }

    const filtrados = respuestos.filter(item =>
        item.nombre.toLowerCase().includes(termino) ||
        item.categoria.toLowerCase().includes(termino)
    );
    renderizarTabla(filtrados);
}

function toggleMenu(event) {
    event.stopPropagation();
    const menuActual = event.currentTarget.nextElementSibling;

    document.querySelectorAll(".menu-desplegable").forEach(menu => {
        if (menu !== menuActual) menu.classList.add("oculto");
    });

    menuActual.classList.toggle("oculto");
}