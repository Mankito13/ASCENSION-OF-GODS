# ASCENSION OF GODS

**Ascension of Gods** es un action-RPG roguelike de mazmorras y arenas 3D con vista cenital (*top-down*) y ritmo *bullet hell*, ambientado en un panteón mítico 100% original. Construido con módulos ES nativos, **Three.js** (vía CDN *import map*) y **Web Audio API**, sin imágenes, modelos ni audios externos.

## Características principales

- **Modo Incursión Divina**: 3 biomas míticos (*Ruinas del Olimpo Solar*, *Bosque de Esporas Élficas* y *Forja de Obsidiana Abisal*), múltiples salas procedimentales, coberturas destructibles, cofres y 3 jefes únicos con fases *bullet hell*.
- **5 Dioses jugables únicos**: *Kronar*, *Seleneira*, *Vulkanox*, *Zephyrion* y *Sylvana*, cada uno con arma inicial gratuita en maná, habilidad divina y pasiva.
- **Progresión de 5 niveles + Mejora de arma en Nivel 5**: mejora atributos en el Santuario con Esencia Divina, potencia la habilidad divina al Nivel 4 y forja la evolución especial del arma inicial al Nivel 5.
- **Combate por Hits y 2 espacios de arma**: vida y escudo por impactos discretos (escudo autorregenerable), maná por orbes, golpes críticos, ventana de inspección/comparación de cofres y doble sistema de apuntado (autoapuntado en toque rápido, apuntado manual con previsualización en el suelo al mantener pulsado).
- **Audio procedural y rendimiento a 60 FPS**: síntesis en tiempo real con Web Audio API y *object pooling* para proyectiles, partículas, fragmentos y orbes.

## Estructura del proyecto

```text
ASCENSION-OF-GODS/
├── index.html
├── styles/
│   └── main.css
└── src/
    ├── main.js
    ├── audio/
    │   └── soundEngine.js
    ├── core/
    │   ├── constants.js
    │   ├── game.js
    │   ├── input.js
    │   ├── math.js
    │   ├── pool.js
    │   ├── storage.js
    │   └── textures.js
    ├── data/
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
        └── sanctuary.js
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
- **Q / Tab / Rueda del ratón**: intercambiar entre las 2 armas equipadas.
- **E / F**: abrir cofres o entrar en portales.
- **Esc**: menú de pausa.
- **Táctil**: controles virtuales adaptativos automáticos en pantallas táctiles.