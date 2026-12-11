-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 11-12-2026 a las 12:20:51
-- Versión del servidor: 10.4.32-MariaDB
-- Versión de PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `tienda_celulares`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `accesorio`
--

CREATE TABLE `accesorio` (
  `id_accesorio` int(11) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `categoria` varchar(50) NOT NULL,
  `costo` decimal(10,2) NOT NULL DEFAULT 0.00,
  `precio` decimal(10,2) NOT NULL DEFAULT 0.00,
  `stock` int(11) NOT NULL DEFAULT 0,
  `stock_minimo` int(11) NOT NULL DEFAULT 5
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `accesorio`
--

INSERT INTO `accesorio` (`id_accesorio`, `nombre`, `categoria`, `costo`, `precio`, `stock`, `stock_minimo`) VALUES
(8, 'Cargador Tipo C 25W', 'Cargadores', 4500.00, 9500.00, 7, 3),
(9, 'Cable USB-C a USB-C 1m', 'Cables', 1800.00, 4200.00, 7, 5),
(10, 'Vidrio Templado iPhone 13', 'Protección', 1200.00, 3500.00, 25, 5),
(11, 'Funda Silicona Samsung A54', 'Fundas', 2200.00, 5500.00, 3, 3),
(12, 'Cargador Tipo C 25W', 'Cargadores', 4500.00, 9500.00, 15, 3),
(13, 'Cable USB-C a USB-C 1m', 'Cables', 1800.00, 4200.00, 20, 5),
(14, 'Vidrio Templado iPhone 13', 'Protección', 1200.00, 3500.00, 25, 5),
(15, 'Funda Silicona Samsung A54', 'Fundas', 2200.00, 5500.00, 10, 3),
(16, 'test', 'test', 3000.00, 9000.00, 19, 5);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cliente`
--

CREATE TABLE `cliente` (
  `id_cliente` int(11) NOT NULL,
  `nombre` varchar(100) DEFAULT NULL,
  `telefono` varchar(25) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cliente`
--

INSERT INTO `cliente` (`id_cliente`, `nombre`, `telefono`) VALUES
(12, 'Juan Pérez', '2914551101'),
(13, 'Lucía Gómez', '2914551102'),
(14, 'Mostrador / Consumidor Final', '0000000000'),
(15, 'Juan Pérez', '2914551101'),
(16, 'Lucía Gómez', '2914551102'),
(17, 'Mostrador / Consumidor Final', '0000000000'),
(18, NULL, '2919094321'),
(19, NULL, '29189321029'),
(20, 'xxxxxxxx', NULL),
(21, NULL, '21212121212'),
(22, 'test1', NULL),
(23, 'test2', NULL),
(24, NULL, '29189321029');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `detalle_servicio_repuesto`
--

CREATE TABLE `detalle_servicio_repuesto` (
  `id_servicio` int(11) NOT NULL,
  `id_repuesto` int(11) NOT NULL,
  `cantidad` int(11) NOT NULL,
  `precio_unitario` decimal(10,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `detalle_venta_accesorios`
--

CREATE TABLE `detalle_venta_accesorios` (
  `id_venta` int(11) NOT NULL,
  `id_accesorio` int(11) NOT NULL,
  `cantidad` int(11) NOT NULL,
  `precio_unitario` decimal(10,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `detalle_venta_accesorios`
--

INSERT INTO `detalle_venta_accesorios` (`id_venta`, `id_accesorio`, `cantidad`, `precio_unitario`) VALUES
(19, 9, 10, 4200.00),
(20, 9, 3, 4200.00),
(21, 8, 4, 9500.00),
(22, 8, 2, 9500.00),
(25, 8, 2, 9500.00),
(25, 11, 4, 5500.00),
(32, 11, 3, 9000.00);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `repuesto`
--

CREATE TABLE `repuesto` (
  `id_repuesto` int(11) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `categoria` varchar(50) NOT NULL,
  `costo` decimal(10,2) NOT NULL DEFAULT 0.00,
  `precio` decimal(10,2) NOT NULL DEFAULT 0.00,
  `stock` int(11) NOT NULL DEFAULT 0,
  `stock_minimo` int(11) NOT NULL DEFAULT 3
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `repuesto`
--

INSERT INTO `repuesto` (`id_repuesto`, `nombre`, `categoria`, `costo`, `precio`, `stock`, `stock_minimo`) VALUES
(7, 'Módulo Pantalla Samsung A54', 'Pantallas', 28000.00, 45000.00, 4, 1),
(8, 'Pin de Carga USB-C Genérico', 'Carga', 2500.00, 6500.00, 12, 3),
(9, 'Batería Interna Moto G24', 'Baterías', 9500.00, 18000.00, 6, 2),
(10, 'Módulo Pantalla Samsung A54', 'Pantallas', 28000.00, 45000.00, 4, 1),
(11, 'Pin de Carga USB-C Genérico', 'Carga', 2500.00, 6500.00, 12, 3),
(12, 'Batería Interna Moto G24', 'Baterías', 9500.00, 18000.00, 6, 2);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `servicio_tecnico`
--

CREATE TABLE `servicio_tecnico` (
  `id_servicio` int(11) NOT NULL,
  `id_venta` int(11) DEFAULT NULL,
  `equipo_modelo` varchar(100) NOT NULL,
  `tipo_falla` varchar(150) NOT NULL,
  `costo_mano_obra` decimal(10,2) NOT NULL DEFAULT 0.00,
  `estado_dispositivo` varchar(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `servicio_tecnico`
--

INSERT INTO `servicio_tecnico` (`id_servicio`, `id_venta`, `equipo_modelo`, `tipo_falla`, `costo_mano_obra`, `estado_dispositivo`) VALUES
(10, 19, 'Samsung Galaxy A54', 'Cambio de módulo y limpieza interna', 18000.00, 'Listo'),
(11, 17, 'Motorola Moto G24', 'Limpieza / reparación pin de carga', 9000.00, 'Reparado'),
(12, 25, 'iPhone 12', 'Cambio de batería', 15000.00, 'Pendiente'),
(16, 27, 'test', 'test', 0.00, 'En Proceso'),
(17, 28, 'test1', 'test1', 0.00, 'En Proceso'),
(18, 30, 'test2', 'test2', 20000.00, 'En Proceso'),
(19, 32, 'motorola 24 power', 'pin de carga', 10000.00, 'Listo para entregar');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `venta_presupuesto`
--

CREATE TABLE `venta_presupuesto` (
  `id_venta` int(11) NOT NULL,
  `id_cliente` int(11) DEFAULT NULL,
  `fecha` datetime NOT NULL DEFAULT current_timestamp(),
  `estado` varchar(30) NOT NULL,
  `medio_pago` varchar(30) DEFAULT NULL,
  `total` decimal(10,2) NOT NULL DEFAULT 0.00
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `venta_presupuesto`
--

INSERT INTO `venta_presupuesto` (`id_venta`, `id_cliente`, `fecha`, `estado`, `medio_pago`, `total`) VALUES
(16, 12, '2026-12-09 09:11:15', 'pagada', 'efectivo', 13700.00),
(17, NULL, '2026-12-09 09:36:06', 'pagada', 'efectivo', 9000.00),
(19, NULL, '2026-12-09 10:10:13', 'pagada', 'efectivo', 60000.00),
(20, NULL, '2026-12-09 11:07:30', 'pagada', 'efectivo', 12600.00),
(21, NULL, '2026-12-09 11:08:06', 'pagada', 'efectivo', 38000.00),
(22, NULL, '2026-12-09 11:16:51', 'pagada', 'efectivo', 19000.00),
(23, 18, '2026-12-09 11:24:24', 'presupuesto', NULL, 0.00),
(24, 19, '2026-12-09 11:25:34', 'presupuesto', NULL, 0.00),
(25, NULL, '2026-12-09 11:27:08', 'pagada', 'efectivo', 56000.00),
(26, 20, '2026-12-09 11:36:39', 'presupuesto', NULL, 0.00),
(27, 21, '2026-12-09 11:41:32', 'presupuesto', NULL, 0.00),
(28, 22, '2026-12-10 12:37:54', 'presupuesto', NULL, 0.00),
(30, NULL, '2026-12-10 12:51:47', 'pagada', 'efectivo', 20000.00),
(32, NULL, '2026-12-10 12:54:50', 'pagada', 'efectivo', 37000.00);

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `accesorio`
--
ALTER TABLE `accesorio`
  ADD PRIMARY KEY (`id_accesorio`);

--
-- Indices de la tabla `cliente`
--
ALTER TABLE `cliente`
  ADD PRIMARY KEY (`id_cliente`),
  ADD KEY `idx_cliente_nombre` (`nombre`),
  ADD KEY `idx_cliente_telefono` (`telefono`);

--
-- Indices de la tabla `detalle_servicio_repuesto`
--
ALTER TABLE `detalle_servicio_repuesto`
  ADD PRIMARY KEY (`id_servicio`,`id_repuesto`),
  ADD KEY `idx_dsr_repuesto` (`id_repuesto`);

--
-- Indices de la tabla `detalle_venta_accesorios`
--
ALTER TABLE `detalle_venta_accesorios`
  ADD PRIMARY KEY (`id_venta`,`id_accesorio`),
  ADD KEY `idx_dva_accesorio` (`id_accesorio`);

--
-- Indices de la tabla `repuesto`
--
ALTER TABLE `repuesto`
  ADD PRIMARY KEY (`id_repuesto`);

--
-- Indices de la tabla `servicio_tecnico`
--
ALTER TABLE `servicio_tecnico`
  ADD PRIMARY KEY (`id_servicio`),
  ADD KEY `idx_servicio_venta` (`id_venta`),
  ADD KEY `idx_servicio_tecnico_id_venta` (`id_venta`);

--
-- Indices de la tabla `venta_presupuesto`
--
ALTER TABLE `venta_presupuesto`
  ADD PRIMARY KEY (`id_venta`),
  ADD KEY `idx_venta_cliente` (`id_cliente`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `accesorio`
--
ALTER TABLE `accesorio`
  MODIFY `id_accesorio` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

--
-- AUTO_INCREMENT de la tabla `cliente`
--
ALTER TABLE `cliente`
  MODIFY `id_cliente` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=25;

--
-- AUTO_INCREMENT de la tabla `repuesto`
--
ALTER TABLE `repuesto`
  MODIFY `id_repuesto` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- AUTO_INCREMENT de la tabla `servicio_tecnico`
--
ALTER TABLE `servicio_tecnico`
  MODIFY `id_servicio` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=20;

--
-- AUTO_INCREMENT de la tabla `venta_presupuesto`
--
ALTER TABLE `venta_presupuesto`
  MODIFY `id_venta` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=33;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `detalle_servicio_repuesto`
--
ALTER TABLE `detalle_servicio_repuesto`
  ADD CONSTRAINT `fk_dsr_repuesto` FOREIGN KEY (`id_repuesto`) REFERENCES `repuesto` (`id_repuesto`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_dsr_servicio` FOREIGN KEY (`id_servicio`) REFERENCES `servicio_tecnico` (`id_servicio`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `detalle_venta_accesorios`
--
ALTER TABLE `detalle_venta_accesorios`
  ADD CONSTRAINT `fk_dva_accesorio` FOREIGN KEY (`id_accesorio`) REFERENCES `accesorio` (`id_accesorio`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_dva_venta` FOREIGN KEY (`id_venta`) REFERENCES `venta_presupuesto` (`id_venta`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `servicio_tecnico`
--
ALTER TABLE `servicio_tecnico`
  ADD CONSTRAINT `fk_servicio_venta` FOREIGN KEY (`id_venta`) REFERENCES `venta_presupuesto` (`id_venta`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `venta_presupuesto`
--
ALTER TABLE `venta_presupuesto`
  ADD CONSTRAINT `fk_venta_cliente` FOREIGN KEY (`id_cliente`) REFERENCES `cliente` (`id_cliente`) ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
