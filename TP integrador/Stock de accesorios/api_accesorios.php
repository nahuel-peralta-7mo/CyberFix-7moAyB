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
    PDO::ATTR_EMULATE_PREPARES   => false,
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
                id_accesorio AS id,
                nombre,
                categoria,
                costo,
                precio,
                stock
            FROM Accesorio
            ORDER BY id_accesorio DESC
        ";
        $accesorios = $pdo->query($sql)->fetchAll();

        echo json_encode([
            "ok"         => true,
            "accesorios" => $accesorios
        ]);
        exit;
    }

    $input = json_decode(file_get_contents("php://input"), true) ?? [];

    if ($metodo === "POST" && $accion === "crear") {
        $nombre    = trim($input["nombre"] ?? "");
        $categoria = trim($input["categoria"] ?? "");
        $costo     = (float)($input["costo"] ?? 0);
        $precio    = (float)($input["precio"] ?? 0);
        $stock     = (int)($input["stock"] ?? 0);

        if ($nombre === "" || $categoria === "" || $precio < 0 || $stock < 0) {
            http_response_code(400);
            echo json_encode(["ok" => false, "error" => "Datos inválidos o incompletos"]);
            exit;
        }

        $sql = "
            INSERT INTO Accesorio (nombre, categoria, costo, precio, stock)
            VALUES (:nombre, :categoria, :costo, :precio, :stock)
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ":nombre"    => $nombre,
            ":categoria" => $categoria,
            ":costo"     => $costo,
            ":precio"    => $precio,
            ":stock"     => $stock
        ]);

        echo json_encode([
            "ok" => true,
            "id" => (int)$pdo->lastInsertId()
        ]);
        exit;
    }

    if ($metodo === "POST" && $accion === "editar") {
        $id        = (int)($input["id"] ?? 0);
        $nombre    = trim($input["nombre"] ?? "");
        $categoria = trim($input["categoria"] ?? "");
        $costo     = (float)($input["costo"] ?? 0);
        $precio    = (float)($input["precio"] ?? 0);
        $stock     = (int)($input["stock"] ?? 0);

        if ($id <= 0 || $nombre === "" || $categoria === "" || $precio < 0 || $stock < 0) {
            http_response_code(400);
            echo json_encode(["ok" => false, "error" => "Datos inválidos para editar"]);
            exit;
        }

        $sql = "
            UPDATE Accesorio
            SET nombre = :nombre,
                categoria = :categoria,
                costo = :costo,
                precio = :precio,
                stock = :stock
            WHERE id_accesorio = :id
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
            ":id"        => $id,
            ":nombre"    => $nombre,
            ":categoria" => $categoria,
            ":costo"     => $costo,
            ":precio"    => $precio,
            ":stock"     => $stock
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

        $stmt = $pdo->prepare("DELETE FROM Accesorio WHERE id_accesorio = :id");
        $stmt->execute([":id" => $id]);

        echo json_encode(["ok" => true]);
        exit;
    }

    http_response_code(400);
    echo json_encode(["ok" => false, "error" => "Acción no válida"]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(["ok" => false, "error" => "Error en el servidor"]);
}