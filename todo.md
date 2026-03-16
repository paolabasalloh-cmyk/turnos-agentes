# Gestión de Turnos - Agentes TODO

## Base de Datos
- [x] Tabla `shifts` (turnos): id, fecha, hora inicio, hora fin, correo agente, cede_turno, correo_cedido_a, estado
- [x] Tabla `shift_records` (registros de turno): id, shift_id, marcado_en_turno_at, encontro_limpio, tickets_pendientes (JSON array), completado_at
- [x] Generar migración y aplicar SQL

## Backend (tRPC)
- [x] Helper getShifts (filtrar por fecha, correo)
- [x] Helper createShift / updateShift / deleteShift
- [x] Helper getShiftRecord / upsertShiftRecord
- [x] Procedimiento: shifts.list (admin)
- [x] Procedimiento: shifts.create (admin)
- [x] Procedimiento: shifts.update (admin)
- [x] Procedimiento: shifts.delete (admin)
- [x] Procedimiento: shifts.byAgent (buscar por correo)
- [x] Procedimiento: shifts.markActive (agente marca inicio de turno)
- [x] Procedimiento: shifts.submitRecord (agente envía si encontró limpio + tickets pendientes)
- [x] Tests vitest para procedimientos principales (9 tests pasando)

## Frontend - Panel Administrador
- [x] Ruta /admin con acceso por PIN simple (sin login OAuth)
- [x] Tabla de turnos del día con filtro por fecha
- [x] Formulario para crear turno (fecha, hora inicio/fin, correo agente, cede turno, correo cedido)
- [x] Editar y eliminar turno
- [x] Indicador visual de estado de cada turno (pendiente / activo / completado)

## Frontend - Vista Agente
- [x] Ruta / (home) con campo para ingresar correo
- [x] Lista de turnos del agente filtrados por correo
- [x] Botón "Marcar que estoy en turno" (activa el turno)
- [x] Formulario post-activación: ¿Encontraste todo limpio? (Sí/No)
- [x] Si No: campo para agregar números de tickets pendientes del agente anterior
- [x] Visualización de estado del turno (pendiente / activo / completado)
- [x] Mostrar si el turno fue cedido y a quién

## Estilo Visual
- [x] Paleta elegante: fondo oscuro azul marino / navy, acentos dorados
- [x] Tipografía: Inter para UI, fuente serif (Playfair Display) para títulos
- [x] Tarjetas con sombra suave y bordes redondeados
- [x] Badges de estado con colores semánticos
- [x] Animaciones suaves en transiciones (fadeInUp)
- [x] Diseño responsive (mobile-first)


## Integración Google Sheets
- [x] Helper para leer y parsear datos de Google Sheets
- [x] Procedimiento tRPC para sincronizar turnos desde Google Sheets
- [x] Botón en panel admin para disparar sincronización manual
- [x] Validación de datos y manejo de errores
