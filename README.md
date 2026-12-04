# ASCENSION OF GODS

**Ascension of Gods** es un action-RPG roguelike de mazmorras y arenas 3D con vista cenital (*top-down*) y combate *bullet hell*, ambientado en un panteón mítico 100% original con estilo visual **low-poly cartoon facetado** y contornos oscuros uniformes. Está construido con módulos ES nativos, **Three.js** (vía CDN *import map*) y **Web Audio API**, sin imágenes, modelos ni archivos de audio externos.

## Características principales

- **5 Dioses jugables únicos**: *Kronar*, *Seleneira*, *Vulkanox*, *Zephyrion* y *Sylvana*, cada uno con arma inicial gratuita en maná, habilidad divina y pasiva propia, exhibidos en un **Santuario del Olimpo flotante** interactivo (arrastrable para rotar en 3D).
- **Progresión completa: Niveles 1–5 + Forja de Arma Nv. 5 + Ascensión Suprema**:
  - Sube de nivel con **Esencia Divina** (el Nivel 4 potencia la Habilidad Divina).
  - En Nivel 5 puedes **Forjar el Arma Especial**, evolucionando su rendimiento y su modelo 3D exclusivo.
  - Al tener el Arma Nv. 5 forjada se desbloquea la **Ascensión Suprema (Forma Divina)** (`520 ◈`), que transforma el aspecto 3D del dios con corona/halo giratorio acorde a su arma, aumenta sus estadísticas y mejora el aspecto visual de sus disparos y habilidades.
- **Mapas procedurales por secciones y 3 Biomas Míticos**:
  - *Ruinas del Olimpo Solar*, *Bosque de Esporas Élficas* y *Forja de Obsidiana Abisal*, cada uno dividido en 3 pisos (`X-1`, `X-2` con sala de portal y `X-3` con jefe titán).
  - Generación aleatoria de grafos conectados de salas con minimapa con niebla de guerra, cierre de puertas en combate hasta despejar la sala y persistencia del estado de cada sala visitada.
- **Bendiciones Divinas por Incursión y Salas Especiales**:
  - **12 Bendiciones por incursión** elegidas 1 entre 3 en Altares de Bendiciones (al despejar salas de Portal y derrotar Jefes), en el Mercader o en el Altar de Riesgo, visibles en una barra compacta del HUD.
  - **Mercader del Olimpo (`SHOP`)**: sala lateral segura con 3 pedestales comprables con Esencia de Incursión (Elíxir, Arma Divina 3D y Orbe de Bendición).
  - **Altar de Riesgo (`ALTAR`)**: ofrece *Pacto de Sangre* (`-1 ♥` directo) o *Desafío de Sangre* (emboscada de Élite y guardias) con grandes recompensas... o la posibilidad real de **no recibir nada**.
- **9 Trampas interactivas (generales y por bioma)**:
  - **Generales**: *Baldosas de Pinchos*, *Tótem Lanzadardos* y *Runa Explosiva*.
  - **Exclusivas por bioma**: *Obelisco Solar Giratorio* y *Sello de Rayo Celestial* (Olimpo), *Vaina de Esporas Tóxicas* y *Raíces Espinosas* (Bosque), *Géiser de Magma* y *Sierra de Obsidiana en Riel* (Forja).
  - Dañan y afectan tanto al jugador como a enemigos; varias son destructibles y las trampas ambientales/mecánicas persisten activas tras limpiar la sala.
- **Combate por Hits, 2 espacios de arma y botín dinámico**:
  - Vida y escudo por impactos discretos (escudo autorregenerable), maná por orbes y golpes críticos con efectos preparados por tipo de enemigo.
  - Los cofres normales ofrecen botín aleatorio (armas, pociones de vida/maná o lluvia de maná y esencia), mientras que los **Cofres de Jefe garantizan siempre un arma de mayor nivel**.
  - Al cambiar o descartar un arma, el arma reemplazada cae al suelo y permanece utilizable e inspeccionable.
- **Audio procedural y rendimiento a 60 FPS**: síntesis de música y efectos en tiempo real con Web Audio API y *object pooling* para proyectiles, partículas, ondas de choque y recogibles.

## Documentación técnica y de diseño

Toda la especificación detallada del juego (constitución de dioses, curvas de estadísticas, biomas, enemigos, jefes, catálogo de armas, bendiciones, salas especiales, trampas y arquitectura técnica) está registrada en la carpeta [`docs/`](./docs/README.md):

- [Índice de documentación (`docs/README.md`)](./docs/README.md)
- [Dioses, progresión y Ascensión Suprema (`docs/dioses.md`)](./docs/dioses.md)
- [Biomas, generación de pisos, enemigos y jefes (`docs/biomas-y-enemigos.md`)](./docs/biomas-y-enemigos.md)
- [Catálogo de armas, cofres y botín (`docs/armas-y-botin.md`)](./docs/armas-y-botin.md)
- [Bendiciones por incursión y Salas Especiales (`docs/bendiciones-y-salas-especiales.md`)](./docs/bendiciones-y-salas-especiales.md)
- [Sistema de trampas generales y por bioma (`docs/trampas.md`)](./docs/trampas.md)
- [Arquitectura, arte procedural, audio y persistencia (`docs/arquitectura-y-estilo.md`)](./docs/arquitectura-y-estilo.md)

## Estructura del proyecto

```text
ASCENSION-OF-GODS/
├── index.html
├── README.md
├── docs/
│   ├── README.md
│   ├── arquitectura-y-estilo.md
│   ├── armas-y-botin.md
│   ├── bendiciones-y-salas-especiales.md
│   ├── biomas-y-enemigos.md
│   ├── dioses.md
│   └── trampas.md
├── styles/
│   └── main.css
└── src/
    ├── main.js
    ├── audio/
    │   └── soundEngine.js
    ├── core/
    │   ├── constants.js
    │   ├── game.js
    │   ├── geometry.js
    │   ├── input.js
    │   ├── math.js
    │   ├── pool.js
    │   ├── storage.js
    │   └── textures.js
    ├── data/
    │   ├── blessings.js
    │   ├── enemies.js
    │   ├── gods.js
    │   └── weapons.js
    ├── entities/
    │   ├── bossAI.js
    │   ├── combat.js
    │   ├── enemiesAI.js
    │   ├── models.js
    │   └── player.js
    ├── ui/
    │   ├── hud.js
    │   ├── screens.js
    │   └── touchControls.js
    └── world/
        ├── biomes.js
        ├── dungeon.js
        ├── floorMap.js
        ├── sanctuary.js
        └── traps.js
```

## Cómo ejecutarlo en local

Debido al uso de módulos ES nativos (`<script type="module">`), el juego debe servirse desde un servidor HTTP local (no abriendo `file://` directamente).

### Opción 1: Python 3
```bash
python3 -m http.server 8080
```

### Opción 2: Node.js (`npx serve`)
```bash
npx serve -l 8080
```

Luego abre en Chrome o cualquier navegador moderno:
```text
http://localhost:8080
```

## Controles

- **WASD / Flechas**: mover al dios.
- **Ratón + Clic Izquierdo**: clic rápido para disparo con autoapuntado; mantener pulsado para apuntado manual con previsualización en el suelo.
- **Clic Derecho / Espacio**: activar Habilidad Divina.
- **Q / Tab / Rueda del ratón / 1-2**: intercambiar entre las 2 armas equipadas.
- **1 / 2 / 3** *(en Altar de Bendiciones)*: seleccionar rápidamente una de las 3 bendiciones.
- **E / F**: abrir cofres, comprar en el Mercader del Olimpo, activar Altares de Bendiciones y de Riesgo, beber pociones del suelo, inspeccionar armas caídas, activar fuentes sagradas o entrar en portales.
- **Esc**: menú de pausa / cerrar modal.
- **Táctil**: controles virtuales adaptativos automáticos en pantallas táctiles.