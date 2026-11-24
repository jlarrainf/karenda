# Borrador De Corte: InsForge A Supabase

Estado: propuesta operativa para validar durante staging. No ejecutar sobre
producción hasta tener el respaldo completo, todas las pruebas de `specs/009`
y aprobación explícita del usuario. Este borrador no cambia DNS ni tráfico.

## Preparación

1. Confirmar el inventario live de producción y staging, incluidos esquema,
   historial aplicado, funciones, secretos (nombres), buckets, objetos y todos
   los schedulers. Resolver antes la migración OAuth MCP duplicada en Git.
2. Confirmar el dump íntegro restaurable, el respaldo de Storage separado si
   existe y el manifiesto privado con recuentos por tabla, checksums y mapeo de
   Auth. Mantener una copia externa privada adicional del dump final.
3. Restaurar el dump en el proyecto Supabase exclusivo `karenda`. Comparar
   cuentas/UUID, recuentos, claves foráneas, propietarios, relaciones, índices,
   grants y políticas. Ejecutar pruebas RLS con cuentas A y B y anon.
4. Configurar funciones Edge y secretos directamente en el gestor de secretos
   del destino. Comprobar que la URL y clave de servicio nunca aparezcan en el
   bundle web, APK, logs ni Git.
5. Publicar la web en un preview `*.pages.dev`. Probar login, calendario,
   eventos, notas, hábitos e historial; Canvas manual y revisión; borradores
   IA; OAuth propio de Karenda hasta una consulta MCP autenticada; Android
   actualizado sobre instalación existente; KOReader actualizado con URL nueva
   y caché anterior intacta.

## Corte Final Propuesto

1. Elegir una ventana breve y anunciar que durante la conciliación habrá pausa
   de escritura. Confirmar que el snapshot y el acceso a InsForge siguen
   disponibles.
2. Bloquear temporalmente nuevas mutaciones en InsForge y drenar operaciones
   en curso. Detener el scheduler de Canvas de InsForge; esperar ejecuciones en
   curso y confirmar que ya no hay leases activos.
3. Tomar el backup completo final y exportar el delta desde el último snapshot.
   Congelar el manifest de recuentos y hashes. No habilitar escrituras destino
   antes de terminar la importación del delta.
4. Importar el delta en Supabase manteniendo los UUID/mapeos y relaciones.
   Confirmar recuentos, constraints, RLS y prueba de usuario A/B. Si hay una
   discrepancia, mantener escritura congelada y corregir desde el backup; no
   avanzar por aproximación.
5. Configurar exactamente un scheduler de Canvas en Supabase. Comprobar que
   ninguna ejecución anterior vive en InsForge y que locks/leases impiden
   concurrencia por conexión. Activar el scheduler destino una vez, no antes.
6. Con aprobación explícita, desplegar la build aprobada en Pages como
   producción y cambiar solo las referencias de endpoints necesarias. El
   cambio DNS se realiza como paso separado, con su propio inventario y
   aprobación; este agente no lo ejecuta en esta tarea.
7. Verificar desde producción web, Android, KOReader y Codex MCP. Observar
   errores de Auth, recuentos, ejecuciones Canvas y límites Free. Registrar
   qué usuarios deben iniciar sesión, reautorizar Canvas o volver a autorizar
   MCP; no presentar estos pasos como pérdida de datos.

## Reversa Sin Perder Escrituras Nuevas

1. Nombrar una única base autora de escrituras durante todo el proceso. No
   permitir dual-write ni reactivar un scheduler en InsForge mientras corra el
   de Supabase.
2. Si falla la web pero los datos Supabase están sanos, volver a la última
   build de Pages que use el adaptador Supabase y mantener Supabase como base
   autora. No volver a un bundle que escriba al InsForge antiguo.
3. Si es necesario volver a InsForge, congelar escrituras en Supabase, detener
   su scheduler y exportar todos los cambios nuevos (filas y Auth) desde el
   último delta. Aplicarlos a InsForge mediante mapeo idempotente y comparar
   recuentos, IDs, relaciones y propietarios antes de restaurar clientes o
   scheduler antiguos.
4. Si la importación inversa de Auth o de nuevas filas no se ha probado, no
   conmutar la base autora: dejar Supabase activo y revertir solo la capa de
   aplicación. No hay rollback seguro a una base que no contiene las escrituras
   recientes.
5. Antes de reanudar, comprobar que existe exactamente un scheduler activo,
   leases antiguos expiraron y no hay operaciones MCP idempotentes en vuelo.
   Ejecutar el smoke autenticado y comparar el delta reconciliado.

## Requisitos Pendientes Antes De Convertirlo En Runbook Aprobado

- Exportación y restauración real de producción y Auth.
- Inventario de Storage y scheduler ejecutado en la consola/API fuente.
- Prueba de importación inversa de Auth/filas o aprobación del rollback solo
  en Supabase.
- Verificación de cuotas observadas y método de backup periódico fuera de
  Supabase Free.
- Pruebas de dispositivo Android/KOReader y OAuth MCP real en staging.
- Aprobación del usuario para ventana, cambios de producción y DNS cuando
  corresponda.
