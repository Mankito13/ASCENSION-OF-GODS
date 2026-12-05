# Documentación de ASCENSION OF GODS

Esta carpeta registra la especificación técnica y de diseño de todos los sistemas, entidades, biomas, armas, economía, salas especiales, endgame, trampas y arquitectura del proyecto **Ascension of Gods**.

> **Nota de mantenimiento**: Esta documentación se mantiene bajo demanda y solo se actualiza cuando el propietario del proyecto lo solicita explícitamente.

## Índice de documentos

| Documento | Contenido |
|---|---|
| [`lore.md`](./lore.md) | **Crónicas del Panteón (Lore Oficial)**: cosmología de la Fractura y las *Bifurcaciones del Destino*, historia de los **7 Dioses jugables**, los **6 Biomas**, sus **24 enemigos**, los **6 Jefes Titanes**, las cámaras secretas y la **Torre Infinita**. |
| [`dioses.md`](./dioses.md) | Definición completa de los **7 dioses jugables** (*Kronar*, *Seleneira*, *Vulkanox*, *Zephyrion*, *Sylvana*, *Aetherion* y **Nyxario**), curvas de niveles 1–5, habilidades, pasivas, clones autónomos, **Ascensión Suprema (Forma Divina)** y constitución 3D de sus modelos. |
| [`biomas-y-enemigos.md`](./biomas-y-enemigos.md) | Definición de los **6 biomas míticos y cósmicos (2 alternos por estrato, 8 rutas dinámicas por incursión)**, generación procedural de pisos y salas probabilísticas (`TREASURE`, `SHOP`, `ALTAR`, `CHALLENGE`, `ELITE_TRAP`, `MANA_ROOM`, `GOLD_ROOM`), **sistema progresivo de 1–4 oleadas por sala**, minimapa, **24 enemigos**, dificultades y **6 Jefes Titanes**. |
| [`armas-y-botin.md`](./armas-y-botin.md) | **Economía de doble moneda (`🪙 ORO` exclusivo de incursión vs. `◈ ESENCIA` calculada por desempeño al final de la partida)**, **ficha resumida comparativa inferior con Tipo de arma** y toma directa con `[E]`, catálogo de armas iniciales (base y forjadas Nv. 5) y **32 armas divinas de cofre/mercader (8 tipos × 4 rarezas)**, sistema de críticos, tablas exigentes de drops (estructuras de Maná/Oro, cajas con vacío, enemigos `0–4`, élites `0–7`, jefes `80–120 ✦` y `25–45 🪙`), cofres y fuentes. |
| [`bendiciones-y-salas-especiales.md`](./bendiciones-y-salas-especiales.md) | Catálogo de las 12 **Bendiciones Divinas por Incursión** (**exactamente 5 Altares de fin de nivel por incursión en `1-2`, `1-3`, `2-2`, `2-3` y `3-2`**), el **Mercader del Olimpo (`SHOP`)**, el **Altar de Riesgo (`ALTAR`)** (`-1 ♥` Vida Máxima permanente), la **Sala del Desafío de Sangre (`CHALLENGE`)**, la **Cámara de Élites (`ELITE_TRAP`)** (100% Élites + alta densidad de trampas) y las **Cámaras de Maná (`MANA_ROOM`) y Oro (`GOLD_ROOM`)**. |
| [`endgame-y-game-feel.md`](./endgame-y-game-feel.md) | Modo **Endgame** para Dioses Ascendidos (**Torre Infinita** con ciclos infinitos y **re-sorteo dinámico de biomas cada 9 pisos** + **Niveles de Tormento I–V**) y mejoras de **Game Feel y legibilidad en combate** (halos hostiles, telegraphs de embestida, hit-stop, muzzle flash, ruptura de escudo, pulso de vida crítica y rachas). |
| [`trampas.md`](./trampas.md) | Especificación de las **15 trampas (3 generales y 2 exclusivas por cada uno de los 6 biomas)**, sus estados, telegraphs, daño a enemigos, destructibilidad, **alta densidad en Cámaras de Élites** y **aparición aleatoria de trampas destructibles al iniciar nuevas oleadas**, persistencia tras limpiar la sala y colocación segura. |
| [`arquitectura-y-estilo.md`](./arquitectura-y-estilo.md) | Constitución técnica del proyecto: estructura de módulos, bucle de paso fijo, *object pooling*, pipeline de arte low-poly facetado con contornos oscuros, Santuario del Olimpo, motor de audio Web Audio y guardado en `localStorage`. |
