# Documentación de ASCENSION OF GODS

Esta carpeta registra la especificación técnica y de diseño de todos los sistemas, entidades, biomas, armas, trampas y arquitectura del proyecto **Ascension of Gods**.

> **Nota de mantenimiento**: Esta documentación se mantiene bajo demanda y solo se actualiza cuando el propietario del proyecto lo solicita explícitamente.

## Índice de documentos

| Documento | Contenido |
|---|---|
| [`dioses.md`](./dioses.md) | Definición completa de los 5 dioses jugables, curvas de niveles 1–5, habilidades, pasivas, **Ascensión Suprema (Forma Divina)** y constitución 3D de sus modelos. |
| [`biomas-y-enemigos.md`](./biomas-y-enemigos.md) | Definición de los 3 biomas míticos, generación procedural de pisos y salas conectadas, minimapa, arquetipos de enemigos (normales y élites), dificultades y los 3 jefes titanes con fases. |
| [`armas-y-botin.md`](./armas-y-botin.md) | Catálogo completo de armas iniciales (base y forjadas Nv. 5), las 10 armas divinas de cofre, sistema de críticos, cambio/caída de armas en el suelo, probabilidades de cofres, pociones, fuentes y cajas destructibles. |
| [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md) | Catálogo de las 12 **Bendiciones Divinas por Incursión**, el **Mercader del Olimpo (`SHOP`)** y el **Altar de Riesgo (`ALTAR`)** con sus pactos, emboscadas y probabilidades de no recibir nada. |
| [`trampas.md`](./trampas.md) | Especificación de las 9 trampas (3 generales y 2 exclusivas por bioma), sus estados, telegraphs, daño a enemigos, destructibilidad, reglas de persistencia tras limpiar la sala y algoritmo de colocación segura. |
| [`arquitectura-y-estilo.md`](./arquitectura-y-estilo.md) | Constitución técnica del proyecto: estructura de módulos, bucle de paso fijo, *object pooling*, pipeline de arte low-poly facetado con contornos oscuros, Santuario del Olimpo, motor de audio Web Audio y guardado en `localStorage`. |
