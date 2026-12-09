<?php
declare(strict_types=1);

header("Content-Type: application/json; charset=utf-8");

$dbHost = "localhost";
$dbName = "tienda_celulares";
$dbUser = "root";
$dbPass = "";

function recortarTexto(string $texto, int $maxLen): string
{
    if (function_exists("mb_substr")) {
        return mb_substr($texto, 0, $maxLen, "UTF-8");
    }
    return substr($texto, 0, $maxLen);
}

try {
    $pdo = new PDO(
        "mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4",
        $dbUser,
        $dbPass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    error_log("Error de conexión PDO: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["ok" => false, "error" => "Error de conexión a la base de datos"]);
    exit;
}

$method = $_SERVER["REQUEST_METHOD"] ?? "GET";
$accion = $_GET["accion"] ?? "";

if ($method === "GET") {
    if ($accion === "accesorios" || $accion === "") {
        // Si tu tabla `accesorio` no tiene `categoria`, cambiá `categoria` por `'' AS categoria`
        $stmt = $pdo->query(
            "SELECT id_accesorio AS id, nombre, categoria, precio, stock
             FROM accesorio
             WHERE stock > 0
             ORDER BY nombre ASC"
        );
        echo json_encode([
            "ok" => true,
            "accesorios" => $stmt->fetchAll(),
        ]);
        exit;
    }

    if ($accion === "servicios") {
        $stmt = $pdo->query(
            "SELECT id_servicio AS id, id_venta, equipo_modelo, tipo_falla, costo_mano_obra, estado_dispositivo
             FROM servicio_tecnico
             WHERE id_venta IS NULL
             ORDER BY id_servicio DESC"
        );
        echo json_encode([
            "ok" => true,
            "servicios" => $stmt->fetchAll(),
        ]);
        exit;
    }

    http_response_code(400);
    echo json_encode(["ok" => false, "error" => "Acción GET no válida"]);
    exit;
}

if ($method === "POST") {
    $rawInput = file_get_contents("php://input");
    $data = json_decode($rawInput ?: "", true);

    if (!is_array($data)) {
        http_response_code(400);
        echo json_encode(["ok" => false, "error" => "JSON inválido en la petición"]);
        exit;
    }

    $accesoriosVendidos = is_array($data["accesorios"] ?? null) ? $data["accesorios"] : [];
    $serviciosVendidos   = is_array($data["servicios"] ?? null) ? $data["servicios"] : [];

    $idClienteRaw = $data["id_cliente"] ?? null;
    $idCliente = (is_int($idClienteRaw) || (is_string($idClienteRaw) && ctype_digit($idClienteRaw))) && (int)$idClienteRaw > 0
        ? (int)$idClienteRaw
        : null;

    $medioPagoRaw = strtolower(trim((string)($data["medio_pago"] ?? "efectivo")));
    $mediosPermitidos = ["efectivo", "transferencia", "debito", "credito"];
    $medioPago = in_array($medioPagoRaw, $mediosPermitidos, true) ? $medioPagoRaw : "efectivo";

    if (empty($accesoriosVendidos) && empty($serviciosVendidos)) {
        http_response_code(400);
        echo json_encode(["ok" => false, "error" => "No hay ítems para registrar en la venta"]);
        exit;
    }

    try {
        $pdo->beginTransaction();

        // Validar cliente si se envió un ID numérico y existe en `cliente`
        if ($idCliente !== null) {
            $stmtCliente = $pdo->prepare("SELECT id_cliente FROM cliente WHERE id_cliente = ?");
            $stmtCliente->execute([$idCliente]);
            if (!$stmtCliente->fetch()) {
                $idCliente = null;
            }
        }

        $totalAccesorios = 0.0;
        $totalServicios  = 0.0;
        $itemsDetalle    = [];

        // 1. Validar stock con bloqueo de fila y descontar
        $stmtBuscarAcc = $pdo->prepare(
            "SELECT id_accesorio, nombre, precio, stock FROM accesorio WHERE id_accesorio = ? FOR UPDATE"
        );
        $stmtDescontar = $pdo->prepare(
            "UPDATE accesorio
             SET stock = stock - ?
             WHERE id_accesorio = ? AND stock >= ?"
        );

        foreach ($accesoriosVendidos as $item) {
            if (!is_array($item)) {
                throw new RuntimeException("Formato de accesorio inválido.");
            }

            $idAcc    = isset($item["id_accesorio"]) ? (int)$item["id_accesorio"] : (int)($item["id"] ?? 0);
            $cantidad = max(1, (int)($item["cantidad"] ?? 1));

            if ($idAcc <= 0) {
                throw new RuntimeException("Accesorio sin ID válido para descontar stock.");
            }

            $stmtBuscarAcc->execute([$idAcc]);
            $accDb = $stmtBuscarAcc->fetch();

            if (!$accDb) {
                throw new RuntimeException("El accesorio #{$idAcc} no existe.");
            }

            if ((int)$accDb["stock"] < $cantidad) {
                throw new RuntimeException("Stock insuficiente para \"{$accDb["nombre"]}\".");
            }

            $stmtDescontar->execute([$cantidad, $idAcc, $cantidad]);
            if ($stmtDescontar->rowCount() !== 1) {
                throw new RuntimeException("No se pudo descontar stock para \"{$accDb["nombre"]}\".");
            }

            $precioUnitario = (isset($item["precio"]) && is_numeric($item["precio"]) && (float)$item["precio"] >= 0)
                ? (float)$item["precio"]
                : (float)$accDb["precio"];

            $subtotal = $precioUnitario * $cantidad;
            $totalAccesorios += $subtotal;

            $itemsDetalle[] = [
                "id_accesorio"    => $idAcc,
                "cantidad"        => $cantidad,
                "precio_unitario" => $precioUnitario,
                "subtotal"        => $subtotal,
            ];
        }

        // 2. Validar y sumar servicios
        $stmtBuscarSrv = $pdo->prepare(
            "SELECT id_servicio, id_venta, costo_mano_obra FROM servicio_tecnico WHERE id_servicio = ? FOR UPDATE"
        );
        $idsServiciosVistos = [];

        foreach ($serviciosVendidos as $srv) {
            if (!is_array($srv)) {
                throw new RuntimeException("Formato de servicio inválido.");
            }

            $idSrv = (isset($srv["id_servicio"]) && is_numeric($srv["id_servicio"]) && (int)$srv["id_servicio"] > 0)
                ? (int)$srv["id_servicio"]
                : null;

            if ($idSrv !== null) {
                if (isset($idsServiciosVistos[$idSrv])) {
                    throw new RuntimeException("El servicio #{$idSrv} está duplicado en la misma venta.");
                }
                $idsServiciosVistos[$idSrv] = true;

                $stmtBuscarSrv->execute([$idSrv]);
                $srvDb = $stmtBuscarSrv->fetch();

                if (!$srvDb) {
                    throw new RuntimeException("El servicio #{$idSrv} no existe.");
                }
                if ($srvDb["id_venta"] !== null) {
                    throw new RuntimeException("El servicio #{$idSrv} ya fue facturado anteriormente.");
                }
            }

            $precioSrv   = (isset($srv["precio"]) && is_numeric($srv["precio"]) && (float)$srv["precio"] >= 0)
                ? (float)$srv["precio"]
                : 0.0;
            $cantidadSrv = max(1, (int)($srv["cantidad"] ?? 1));
            $totalServicios += $precioSrv * $cantidadSrv;
        }

        $totalCalculado = $totalAccesorios + $totalServicios;

        // 3. Registrar cabecera de venta
        $stmtVenta = $pdo->prepare(
            "INSERT INTO venta_presupuesto (id_cliente, fecha, estado, medio_pago, total)
             VALUES (?, NOW(), 'pagada', ?, ?)"
        );
        $stmtVenta->execute([$idCliente, $medioPago, $totalCalculado]);
        $idVenta = (int)$pdo->lastInsertId();

       // 4. Registrar detalle de accesorios vendidos
        if (!empty($itemsDetalle)) {
                $stmtDetalle = $pdo->prepare(
                    "INSERT INTO detalle_venta_accesorios (id_venta, id_accesorio, cantidad, precio_unitario)
                    VALUES (?, ?, ?, ?)"
                );
            foreach ($itemsDetalle as $det) {
                $stmtDetalle->execute([
                    $idVenta,
                    $det["id_accesorio"],
                    $det["cantidad"],
                    $det["precio_unitario"],
                ]);
            }
        }

        // 5. Vincular servicios registrados disponibles a la venta
        if (!empty($idsServiciosVistos)) {
            $stmtVincularSrv = $pdo->prepare(
                "UPDATE servicio_tecnico
                 SET id_venta = ?
                 WHERE id_servicio = ? AND id_venta IS NULL"
            );
            foreach (array_keys($idsServiciosVistos) as $idSrv) {
                $stmtVincularSrv->execute([$idVenta, $idSrv]);
                if ($stmtVincularSrv->rowCount() !== 1) {
                    throw new RuntimeException("No se pudo vincular el servicio #{$idSrv} a la venta.");
                }
            }
        }

        $pdo->commit();

        echo json_encode([
            "ok"               => true,
            "id_venta"         => $idVenta,
            "total"            => $totalCalculado,
            "total_accesorios" => $totalAccesorios,
            "total_servicios"  => $totalServicios,
            "mensaje"          => "Venta registrada y stock actualizado",
        ]);
        exit;
    } catch (RuntimeException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(400);
        echo json_encode(["ok" => false, "error" => $e->getMessage()]);
        exit;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log("Error al registrar venta: " . $e->getMessage());
        http_response_code(500);
        echo json_encode(["ok" => false, "error" => "Error interno al registrar la venta"]);
        exit;
    }
}

http_response_code(405);
echo json_encode(["ok" => false, "error" => "Método no permitido"]);