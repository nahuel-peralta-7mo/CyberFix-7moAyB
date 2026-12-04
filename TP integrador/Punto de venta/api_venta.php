<?php
header("Content-Type: application/json; charset=utf-8");

$dbHost = "localhost";
$dbName = "tienda_celulares";
$dbUser = "root";
$dbPass = "";

try {
    $pdo = new PDO(
        "mysql:host={$dbHost};dbname={$dbName};charset=utf8mb4",
        $dbUser,
        $dbPass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
        ]
    );
} catch (PDOException $e) {
    error_log("Error de conexión PDO: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["ok" => false, "error" => "Error de conexión a la base de datos"]);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$accion = $_GET['accion'] ?? '';

if ($method === 'GET') {
    if ($accion === 'accesorios' || $accion === '') {
        // Si tu tabla `accesorio` no tiene `categoria`, cambiá `categoria` por `'' AS categoria`
        $stmt = $pdo->query(
            "SELECT id, nombre, categoria, precio, stock
             FROM accesorio
             WHERE stock > 0
             ORDER BY nombre ASC"
        );
        echo json_encode([
            "ok" => true,
            "accesorios" => $stmt->fetchAll()
        ]);
        exit;
    }

    if ($accion === 'servicios') {
        $stmt = $pdo->query(
            "SELECT id, id_venta, equipo_modelo, tipo_falla, costo_mano_obra, estado_dispositivo
             FROM servicio
             WHERE id_venta IS NULL
             ORDER BY id DESC"
        );
        echo json_encode([
            "ok" => true,
            "servicios" => $stmt->fetchAll()
        ]);
        exit;
    }

    http_response_code(400);
    echo json_encode(["ok" => false, "error" => "Acción GET no válida"]);
    exit;
}

if ($method === 'POST') {
    $rawInput = file_get_contents("php://input");
    $data = json_decode($rawInput, true);

    if (!is_array($data)) {
        http_response_code(400);
        echo json_encode(["ok" => false, "error" => "JSON inválido en la petición"]);
        exit;
    }

    $accesoriosVendidos = is_array($data['accesorios'] ?? null) ? $data['accesorios'] : [];
    $serviciosVendidos   = is_array($data['servicios'] ?? null) ? $data['servicios'] : [];
    $idCliente           = isset($data['id_cliente']) && is_numeric($data['id_cliente']) ? (int)$data['id_cliente'] : null;
    $clienteTexto        = isset($data['cliente_texto']) && trim((string)$data['cliente_texto']) !== ''
        ? mb_substr(trim((string)$data['cliente_texto']), 0, 120)
        : null;

    $medioPagoRaw = strtolower(trim((string)($data['medio_pago'] ?? 'efectivo')));
    $mediosPermitidos = ['efectivo', 'transferencia', 'debito', 'credito'];
    $medioPago = in_array($medioPagoRaw, $mediosPermitidos, true) ? $medioPagoRaw : 'efectivo';

    if (empty($accesoriosVendidos) && empty($serviciosVendidos)) {
        http_response_code(400);
        echo json_encode(["ok" => false, "error" => "No hay ítems para registrar en la venta"]);
        exit;
    }

    try {
        $pdo->beginTransaction();

        $totalCalculado = 0.0;
        $itemsDetalle = [];

        // 1. Validar stock con bloqueo de fila y calcular subtotal por accesorio
        $stmtBuscarAcc = $pdo->prepare(
            "SELECT id, nombre, precio, stock FROM accesorio WHERE id = ? FOR UPDATE"
        );
        $stmtDescontar = $pdo->prepare(
            "UPDATE accesorio SET stock = stock - ? WHERE id = ?"
        );

        foreach ($accesoriosVendidos as $item) {
            $idAcc    = isset($item['id_accesorio']) ? (int)$item['id_accesorio'] : (int)($item['id'] ?? 0);
            $cantidad = max(1, (int)($item['cantidad'] ?? 1));

            if ($idAcc <= 0) {
                throw new RuntimeException("Accesorio sin ID válido para descontar stock.");
            }

            $stmtBuscarAcc->execute([$idAcc]);
            $accDb = $stmtBuscarAcc->fetch();

            if (!$accDb) {
                throw new RuntimeException("El accesorio #{$idAcc} no existe.");
            }

            if ((int)$accDb['stock'] < $cantidad) {
                throw new RuntimeException("Stock insuficiente para \"{$accDb['nombre']}\".");
            }

            $stmtDescontar->execute([$cantidad, $idAcc]);

            $precioUnitario = isset($item['precio']) && is_numeric($item['precio']) && (float)$item['precio'] >= 0
                ? (float)$item['precio']
                : (float)$accDb['precio'];

            $subtotal = $precioUnitario * $cantidad;
            $totalCalculado += $subtotal;

            $itemsDetalle[] = [
                'id_accesorio' => $idAcc,
                'cantidad' => $cantidad,
                'precio_unitario' => $precioUnitario,
                'subtotal' => $subtotal
            ];
        }

        // 2. Sumar servicios al total
        foreach ($serviciosVendidos as $srv) {
            $precioSrv   = isset($srv['precio']) && is_numeric($srv['precio']) ? max(0.0, (float)$srv['precio']) : 0.0;
            $cantidadSrv = max(1, (int)($srv['cantidad'] ?? 1));
            $totalCalculado += $precioSrv * $cantidadSrv;
        }

        // 3. Registrar cabecera de venta
        $stmtVenta = $pdo->prepare(
            "INSERT INTO venta (id_cliente, cliente_texto, medio_pago, total, fecha)
             VALUES (?, ?, ?, ?, NOW())"
        );
        $stmtVenta->execute([$idCliente, $clienteTexto, $medioPago, $totalCalculado]);
        $idVenta = (int)$pdo->lastInsertId();

        // 4. Registrar detalle de accesorios vendidos (opcional: si tenés tabla `detalle_venta`)
        if (!empty($itemsDetalle)) {
            $stmtDetalle = $pdo->prepare(
                "INSERT INTO detalle_venta (id_venta, id_accesorio, cantidad, precio_unitario, subtotal)
                 VALUES (?, ?, ?, ?, ?)"
            );
            foreach ($itemsDetalle as $det) {
                $stmtDetalle->execute([
                    $idVenta,
                    $det['id_accesorio'],
                    $det['cantidad'],
                    $det['precio_unitario'],
                    $det['subtotal']
                ]);
            }
        }

        // 5. Vincular servicios registrados a la venta si tienen id_servicio
        $stmtVincularSrv = $pdo->prepare("UPDATE servicio SET id_venta = ? WHERE id = ?");
        foreach ($serviciosVendidos as $srv) {
            $idSrv = isset($srv['id_servicio']) && is_numeric($srv['id_servicio']) ? (int)$srv['id_servicio'] : null;
            if ($idSrv) {
                $stmtVincularSrv->execute([$idVenta, $idSrv]);
            }
        }

        $pdo->commit();

        echo json_encode([
            "ok" => true,
            "id_venta" => $idVenta,
            "total" => $totalCalculado,
            "mensaje" => "Venta registrada y stock actualizado"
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