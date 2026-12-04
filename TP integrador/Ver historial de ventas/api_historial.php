<?php
declare(strict_types=1);

header("Content-Type: application/json; charset=utf-8");
header("X-Content-Type-Options: nosniff");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

$metodo = $_SERVER["REQUEST_METHOD"] ?? "GET";

if ($metodo === "OPTIONS") {
    http_response_code(204);
    exit;
}

function responderApi(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($metodo !== "GET") {
    responderApi(405, ["ok" => false, "error" => "Método no permitido"]);
}

$host = "127.0.0.1";
$db   = "tienda_celulares";
$user = "root";
$pass = "";

try {
    $pdo = new PDO(
        "mysql:host=$host;dbname=$db;charset=utf8mb4",
        $user,
        $pass,
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
    );
} catch (Throwable $e) {
    error_log("Error conexión BD en api_historial.php: " . $e->getMessage());
    responderApi(500, ["ok" => false, "error" => "Error de conexión a la base de datos"]);
}

$busqueda = trim((string)($_GET["q"] ?? ""));

try {
    $sql = "
        SELECT * FROM (
            SELECT
                CONCAT('ACC-', vp.id_venta, '-', dva.id_accesorio) AS id_registro,
                'accesorio' AS tipo,
                vp.id_venta,
                vp.id_cliente,
                vp.fecha,
                vp.medio_pago,
                CASE
                    WHEN dva.cantidad > 1 THEN CONCAT(a.nombre, ' (x', dva.cantidad, ')')
                    ELSE a.nombre
                END AS producto,
                CASE
                    WHEN vp.id_cliente IS NOT NULL THEN CONCAT('Cliente #', vp.id_cliente)
                    ELSE 'Mostrador / Consumidor final'
                END AS cliente,
                COALESCE(a.costo, 0) * dva.cantidad AS costo,
                dva.precio_unitario * dva.cantidad AS precio_venta,
                (dva.precio_unitario * dva.cantidad) - (COALESCE(a.costo, 0) * dva.cantidad) AS ganancia
            FROM detalle_venta_accesorios dva
            INNER JOIN venta_presupuesto vp ON vp.id_venta = dva.id_venta
            INNER JOIN accesorio a ON a.id_accesorio = dva.id_accesorio

            UNION ALL

            SELECT
                CONCAT('SRV-', st.id_servicio) AS id_registro,
                'servicio' AS tipo,
                vp.id_venta,
                vp.id_cliente,
                vp.fecha,
                vp.medio_pago,
                CONCAT(st.equipo_modelo, ' - ', st.tipo_falla) AS producto,
                CASE
                    WHEN vp.id_cliente IS NOT NULL THEN CONCAT('Cliente #', vp.id_cliente)
                    ELSE 'Servicio técnico'
                END AS cliente,
                COALESCE((
                    SELECT SUM(COALESCE(r.costo, 0) * COALESCE(sr.cantidad, 1))
                    FROM detalle_servicio_repuesto sr
                    INNER JOIN repuesto r ON r.id_repuesto = sr.id_repuesto
                    WHERE sr.id_servicio = st.id_servicio
                ), 0) AS costo,
                st.total AS precio_venta,
                st.total - COALESCE((
                    SELECT SUM(COALESCE(r.costo, 0) * COALESCE(sr.cantidad, 1))
                    FROM detalle_servicio_repuesto sr
                    INNER JOIN repuesto r ON r.id_repuesto = sr.id_repuesto
                    WHERE sr.id_servicio = st.id_servicio
                ), 0) AS ganancia
            FROM venta_presupuesto st
            INNER JOIN venta_presupuesto vp ON vp.id_venta = st.id_venta        ) AS historial_unificado
    ";

    $params = [];
    if ($busqueda !== "") {
        $sql .= "
            WHERE LOWER(producto) LIKE :b1
               OR LOWER(cliente) LIKE :b2
               OR LOWER(medio_pago) LIKE :b3
        ";
        $patron = "%" . mb_strtolower($busqueda, "UTF-8") . "%";
        $params[":b1"] = $patron;
        $params[":b2"] = $patron;
        $params[":b3"] = $patron;
    }

    $sql .= " ORDER BY fecha DESC, id_venta DESC";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $filas = $stmt->fetchAll();

    $ingresoBruto = 0.0;
    $costoTotal   = 0.0;
    $gananciaNeta = 0.0;

    $items = array_map(static function (array $fila) use (&$ingresoBruto, &$costoTotal, &$gananciaNeta): array {
        $costo       = (float)($fila["costo"] ?? 0);
        $precioVenta = (float)($fila["precio_venta"] ?? 0);
        $ganancia    = (float)($fila["ganancia"] ?? ($precioVenta - $costo));

        $ingresoBruto += $precioVenta;
        $costoTotal   += $costo;
        $gananciaNeta += $ganancia;

        return [
            "id_registro" => (string)$fila["id_registro"],
            "tipo"        => (string)$fila["tipo"],
            "id_venta"    => (int)$fila["id_venta"],
            "id_cliente"  => isset($fila["id_cliente"]) ? (int)$fila["id_cliente"] : null,
            "fecha"       => (string)$fila["fecha"],
            "medio_pago"  => (string)($fila["medio_pago"] ?? "efectivo"),
            "Producto"    => (string)$fila["producto"],
            "Cliente"     => (string)$fila["cliente"],
            "Costo"       => $costo,
            "PrecioVenta" => $precioVenta,
            "Ganancia"    => $ganancia,
        ];
    }, $filas);

    $porcentajeGanancia = $ingresoBruto > 0 ? round(($gananciaNeta / $ingresoBruto) * 100, 1) : 0.0;
    $porcentajeCosto    = $ingresoBruto > 0 ? round(($costoTotal / $ingresoBruto) * 100, 1) : 0.0;

    responderApi(200, [
        "ok" => true,
        "historial" => $items,
        "resumen" => [
            "ingreso_bruto"       => $ingresoBruto,
            "costo_total"         => $costoTotal,
            "ganancia_neta"       => $gananciaNeta,
            "porcentaje_ganancia" => $porcentajeGanancia,
            "porcentaje_costo"    => $porcentajeCosto,
        ],
    ]);
} catch (Throwable $e) {
    error_log("Error al consultar historial: " . $e->getMessage());
    responderApi(500, [
        "ok" => false,
        "error" => "Error al obtener el historial de ventas",
        "detalle" => $e->getMessage(),
    ]);
}