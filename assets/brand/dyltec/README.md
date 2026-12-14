# DYLTEC Games — Brand Assets & Splash Intro Identity

Carpeta oficial de activos de marca de **DYLTEC Games** incluidos en el repositorio.

## Archivos incluidos

| Archivo | Descripción |
|---|---|
| `dyltec-emblem-color.jpg` | Emblema principal **DT** metálico biselado (Cyber Cyan + Amber Core sobre Deep Void). |
| `dyltec-emblem-dark.jpg` | Emblema monocromático blanco sobre fondo oscuro (`#0B0E14`). |
| `dyltec-emblem-light.jpg` | Emblema monocromático invertido negro sobre fondo claro (`#FFFFFF`). |
| `dyltec-emblem-dark.svg` | Versión vectorial escalable (Dark Theme) del emblema **DT**. |
| `dyltec-emblem-light.svg` | Versión vectorial escalable (Light Theme) del emblema **DT**. |
| `dyltec-lockup-horizontal.jpg` | Lockup horizontal oficial (**DT** + `DYLTEC GAMES`). |
| `dyltec-lockup-vertical.jpg` | Lockup vertical apilado oficial (**DT** + `DYLTEC GAMES`). |
| `dyltec-brand-palette.jpg` | Sistema cromático oficial de marca. |
| `dyltec-brand-typography.jpg` | Especificación tipográfica geométrica con biseles a 45°. |
| `dyltec-brand-sheet.jpg` | Hoja maestra de identidad visual y aplicaciones. |

## Paleta oficial

- **Deep Void**: `#0B0E14` (fondo principal y sombra base)
- **Cyber Cyan**: `#00E5FF` (acento primario / micro-reflejo izquierdo)
- **Amber Core**: `#FF9100` (acento secundario / micro-reflejo derecho)
- **Titanium**: `#A0AAB8` (metal técnico y tonos medios)
- **Pure White**: `#FFFFFF` (tipografía y brillos)

## Anatomía de la Intro Minimalista (2.2s · No saltable)

Implementada en [`src/ui/brandIntro.js`](../../../src/ui/brandIntro.js) y [`SoundEngine.playBrandIntroCue()`](../../../src/audio/soundEngine.js):

1. **`0.0s – 0.6s`**: Aparición fluida del emblema vectorial **DT** mediante trazo luminoso y desvanecimiento sobre `#0B0E14`.
2. **`0.6s – 1.5s`**: Asentamiento del emblema y revelado ascendente de `DYLTEC GAMES` con tracking técnico amplio.
3. **`1.2s – 1.8s`**: Micro-reflejo de luz blanco titanio con un sutilísimo borde biselado cian/ámbar (manteniendo el 95% en blanco/gris titanio sobrio).
4. **`1.8s – 2.2s`**: Disolución rápida hacia negro dando paso inmediato a *Ascension of Gods*.
5. **Variantes soportadas**: `dark` (principal, usada en *Ascension of Gods*) y `light` (monocromática invertida lista para futuros títulos).
