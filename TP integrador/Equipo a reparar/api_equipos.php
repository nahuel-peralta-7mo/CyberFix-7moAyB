<?php
header("Content-Type: application/json; charset=utf-8");

$host = "127.0.0.1";
$db   = "tienda_celulares";
$user = "root";
$pass = "";

$dsn = "mysql:host=$host;dbname=$db;charset=utf8mb4";
$opciones = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
];

try {
    $pdo = new PDO($dsn, $user, $pass, $opciones);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["ok" => false, "error" => "Error de conexión a la BD"]);
    exit;
}

$metodo = $_SERVER["REQUEST_METHOD"];
$accion = $_GET["accion"] ?? "listar";

try {
    if ($metodo === "GET" && $accion === "listar") {
        $sql = "
            SELECT
                s.id_servicio AS id,
                s.equipo_modelo AS equipo,
                COALESCE(NULLIF(TRIM(c.nombre), ''), c.telefono, 'Sin dato') AS cliente,
                s.estado_dispositivo AS estado,
                s.tipo_falla AS problema
            FROM servicio_tecnico s
            INNER JOIN venta_presupuesto v ON s.id_venta = v.id_venta
            INNER JOIN cliente c ON v.id_cliente = c.id_cliente
            ORDER BY s.id_servicio DESC
        ";
        $equipos = $pdo->query($sql)->fetchAll();

        $contadores = [
            "enProceso" => 0,
            "esperando" => 0,
            "listos"    => 0,
            "total"     => 0
        ];

        foreach ($equipos as $eq) {
            if ($eq["estado"] === "En Proceso") $contadores["enProceso"]++;
            elseif ($eq["estado"] === "Esperando Repuesto") $contadores["esperando"]++;
            elseif ($eq["estado"] === "Listo para entregar") $contadores["listos"]++;
        }
        $contadores["total"] = $contadores["enProceso"] + $contadores["esperando"] + $contadores["listos"];

        echo json_encode(["ok" => true, "equipos" => $equipos, "contadores" => $contadores]);
        exit;
    }

    $input = json_decode(file_get_contents("php://input"), true) ?? [];

    if ($metodo === "POST" && $accion === "crear") {
        $equipo   = trim($input["equipo"] ?? "");
        $cliente  = trim($input["cliente"] ?? "");
        $estado   = trim($input["estado"] ?? "En Proceso");
        $problema = trim($input["problema"] ?? "");

        if ($equipo === "" || $cliente === "" || $problema === "") {
            http_response_code(400);
            echo json_encode(["ok" => false, "error" => "Faltan datos obligatorios"]);
            exit;
        }

        $pdo->beginTransaction();

        // Si parece teléfono (solo dígitos/espacios/guiones/más y al menos 6 caracteres), lo guardamos en telefono
        $esTelefono = preg_match('/^[0-9+\-\s]{6,25}$/', $cliente);
        $nombreCli  = $esTelefono ? null : $cliente;
        $telCli     = $esTelefono ? $cliente : null;

        $stmtCli = $pdo->prepare("INSERT INTO cliente (nombre, telefono) VALUES (:nombre, :telefono)");
        $stmtCli->execute([
            ":nombre"   => $nombreCli,
            ":telefono" => $telCli
        ]);
        $idCliente = (int)$pdo->lastInsertId();

        $stmtVenta = $pdo->prepare("
            INSERT INTO venta_presupuesto (id_cliente, estado, total)
            VALUES (:id_cliente, 'presupuesto', 0.00)
        ");
        $stmtVenta->execute([":id_cliente" => $idCliente]);
        $idVenta = (int)$pdo->lastInsertId();

        $stmtServ = $pdo->prepare("
            INSERT INTO servicio_tecnico (id_venta, equipo_modelo, tipo_falla, costo_mano_obra, estado_dispositivo)
            VALUES (:id_venta, :equipo, :problema, 0.00, :estado)
        ");
        $stmtServ->execute([
            ":id_venta" => $idVenta,
            ":equipo"   => $equipo,
            ":problema" => $problema,
            ":estado"   => $estado
        ]);

        $pdo->commit();
        echo json_encode(["ok" => true, "id" => (int)$pdo->lastInsertId()]);
        exit;
    }

    if ($metodo === "POST" && $accion === "estado") {
        $id          = (int)($input["id"] ?? 0);
        $nuevoEstado = trim($input["estado"] ?? "");

        if ($id <= 0 || $nuevoEstado === "") {
            http_response_code(400);
            echo json_encode(["ok" => false, "error" => "Datos inválidos"]);
            exit;
        }

        $stmt = $pdo->prepare("
            UPDATE servicio_tecnico
            SET estado_dispositivo = :estado
            WHERE id_servicio = :id
        ");
        $stmt->execute([
            ":estado" => $nuevoEstado,
            ":id"     => $id
        ]);

        echo json_encode(["ok" => true]);
        exit;
    }

    if ($metodo === "POST" && $accion === "eliminar") {
        $id = (int)($input["id"] ?? 0);
        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(["ok" => false, "error" => "ID inválido"]);
            exit;
        }

        $stmt = $pdo->prepare("DELETE FROM servicio_tecnico WHERE id_servicio = :id");
        $stmt->execute([":id" => $id]);

        echo json_encode(["ok" => true]);
        exit;
    }

    http_response_code(400);
    echo json_encode(["ok" => false, "error" => "Acción no válida"]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(500);
    echo json_encode(["ok" => false, "error" => "Error en el servidor"]);
}