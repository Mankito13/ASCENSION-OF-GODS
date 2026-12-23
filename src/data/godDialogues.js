// Interactive Pantheon Lore & God-to-God Conversations (Bilingual ES / EN)
// Triggered when roaming the Great Hall as an active God and inspecting/talking to unlocked Gods (or yourself!).

import { isEnglish } from '../i18n/i18n.js';
import { GODS_DATA } from './gods.js';

// Symmetric pair key helper (order-preserved lookup first, then undirected pair fallback)
function pairKey(a, b) {
  return `${a}__${b}`;
}

/**
 * Curated pairwise exchanges: key = `${targetGodId}__${speakerGodId}` (target speaks TO the roaming player's God!).
 * Each entry is an array of { es, en, replyEs?, replyEn? } so players can click "💬 Hablar" to cycle conversations.
 */
const PAIR_DIALOGUES = {
  // ---- AURELIUS (Starter Hero) <-> ALL 9 GODS ----
  kronar__aurelius: [
    {
      es: '«Tienes buen pulso con esa hoja-bláster, Aurelius. Si alguna vez tiembla el suelo bajo tus pies, mantén la guardia alta y golpea primero.»',
      en: '"Steady hands with that blade-blaster, Aurelius. If the ground ever trembles beneath you, keep your guard high and strike first."',
      replyEs: '«Anotado, Kronar. Prometo no romper tantas columnas como tú.»',
      replyEn: '"Noted, Kronar. I promise not to shatter as many pillars as you do."',
    },
    {
      es: '«Cuando el Olimpo se fracturó, fui yo quien sostuvo las puertas de basalto. Me alegra saber que la nueva guardia no retrocede.»',
      en: '"When Olympus fractured, I held the basalt gates alone. Glad to see the new vanguard never steps back."',
    },
  ],
  aurelius__kronar: [
    {
      es: '«¡Kronar! Los cronistas aún hablan de cómo partiste al primer Titán de un solo salto. Algún día igualaré tu fuerza.»',
      en: '"Kronar! The chronicles still tell of how you split the first Titan in a single leap. Someday I’ll match that might."',
      replyEs: '«Jajaja, sigue entrenando el doble disparo y llegarás antes de lo que crees.»',
      replyEn: '"Hahaha, keep training that dual-wield fury and you’ll get there sooner than you think."',
    },
  ],

  seleneira__aurelius: [
    {
      es: '«La luz del alba y la luz de la luna son hermanas, Aurelius. En la oscuridad de la Necrópolis, nunca dispares sin leer el patrón enemigo.»',
      en: '"Dawnlight and moonlight are kin, Aurelius. In the Necropolis dark, never loose a shot without reading your foe’s rhythm."',
      replyEs: '«Tus flechas nunca fallan, Seleneira. Aprenderé a vigilar las sombras.»',
      replyEn: '"Your arrows never miss, Seleneira. I’ll learn to watch the shadows."',
    },
    {
      es: '«La Estrella Lunar me mostró un presagio sobre ti: cruzarás incluso el Crisol Fracturado si templas tu voluntad.»',
      en: '"The Lunar Star showed me an omen of you: you will cross even the Fractured Crucible if you temper your will."',
    },
  ],
  aurelius__seleneira: [
    {
      es: '«Seleneira, ¿es verdad que puedes acertar a un cristal de maná a ciegas solo por su zumbido?»',
      en: '"Seleneira, is it true you can snipe a Mana Crystal blindfolded just by its hum?"',
      replyEs: '«El silencio dice mucho más que el estruendo, joven heraldo.»',
      replyEn: '"Silence tells far more than thunder, young herald."',
    },
  ],

  vulkanox__aurelius: [
    {
      es: '«¡Ja! ¿Vienes a pedir consejo a la llama viva, novato? Cuando actives tu Furia Dual, no sueltes el gatillo hasta que solo queden cenizas.»',
      en: '"Ha! Seeking counsel from living flame, rookie? When your Dual Fury ignites, never lift your finger until only ash remains."',
      replyEs: '«Con ese entusiasmo tuyo hasta el hielo de Boreas se derrite.»',
      replyEn: '"With your enthusiasm, even Boreas’s permafrost would melt."',
    },
    {
      es: '«El Forjador Supremo templó mi armadura en el corazón del volcán. Lleva tu arma al Nivel 5 y sentirás verdadero fuego divino.»',
      en: '"The Supreme Forger tempered my plate in the volcano’s core. Bring your weapon to Lv.5 and you’ll feel true divine fire."',
    },
  ],
  aurelius__vulkanox: [
    {
      es: '«Vulkanox, siento el calor de tu forja desde el otro extremo del Gran Salón. ¿Nunca descansas?»',
      en: '"Vulkanox, I can feel your forge heat from across the Great Hall. Do you ever rest?"',
      replyEs: '«¡El magma se enfría si se detiene, Aurelius!»',
      replyEn: '"Magma cools the moment it stops moving, Aurelius!"',
    },
  ],

  zephyrion__aurelius: [
    {
      es: '«Vas rápido, Aurelius, ¡pero todavía te falta velocidad para correr a la par del vendaval! Nunca te quedes quieto en una sala cerrada.»',
      en: '"You’re quick, Aurelius, yet still shy of outrunning a gale! Never stand still inside a locked chamber."',
      replyEs: '«¿Carrera hasta el Portal Norte cuando termine la próxima incursión?»',
      replyEn: '"Race to the North Portal after the next expedition?"',
    },
  ],
  aurelius__zephyrion: [
    {
      es: '«¡Zephyrion! Casi no te vi llegar… ¿desde cuándo estás parado ahí?»',
      en: '"Zephyrion! I barely saw you move… how long have you been standing there?"',
      replyEs: '«Desde antes de que terminaras de parpadear, amigo.»',
      replyEn: '"Since before you finished blinking, my friend."',
    },
  ],

  sylvana__aurelius: [
    {
      es: '«El bosque del Panteón percibe un corazón noble en ti, Aurelius. Cuida tus bendiciones: una buena inmunidad salva más vidas que mil espadas.»',
      en: '"The Pantheon grove senses a noble heart in you, Aurelius. Cherish your blessings — a single immunity saves more lives than a thousand blades."',
      replyEs: '«Gracias, Sylvana. Nunca subestimaré el poder de la naturaleza.»',
      replyEn: '"Thank you, Sylvana. I’ll never underestimate nature’s power."',
    },
  ],
  aurelius__sylvana: [
    {
      es: '«Sylvana, las flores alrededor de tu rincón siempre brillan incluso cuando afuera hay tormenta.»',
      en: '"Sylvana, the blossoms around your corner always glow even when storms rage outside."',
      replyEs: '«Las raíces antiguas recuerdan la luz del primer Olimpo.»',
      replyEn: '"Ancient roots remember the sunlight of the first Olympus."',
    },
  ],

  petalia__aurelius: [
    {
      es: '«¡Aurelius! Escuché tus pasos en el Jardín desde que despertaste a la primera mascota. Gracias por traer de vuelta la primavera a mis islas.»',
      en: '"Aurelius! I heard your footsteps in the Garden since you woke the very first pet. Thank you for bringing spring back to my isles."',
      replyEs: '«El Caballero de la Flor Marchita no fue fácil, Petalia, ¡pero valió cada flecha!»',
      replyEn: '"The Knight of the Withered Bloom was no pushover, Petalia, yet worth every shot!"',
    },
    {
      es: '«Si algún día empuñas un Arco, recuerda mantener la cuerda tensa un instante más: la flecha central abre brecha y las secundarias rematan.»',
      en: '"If you ever draw a Bow, hold the string a heartbeat longer: the main arrow pierces through and the side arrows finish the rest."',
    },
  ],
  aurelius__petalia: [
    {
      es: '«Petalia, tus alas y esa gran flor hacen que todo el Jardín brille. ¿De verdad Bichito te sigue hasta la batalla?»',
      en: '"Petalia, your wings and great blossom make the whole Garden glow. Does Bichito really hop into battle after you?"',
      replyEs: '«¡Con sus seis patitas corre más rápido que muchos Titanes, ya lo verás!»',
      replyEn: '"With those six tiny legs he outruns Titans, you’ll see!"',
    },
  ],

  petalia__sylvana: [
    {
      es: '«Hermana del bosque, tus raíces antiguas y mis pétalos celestiales nacieron de la misma semilla.»',
      en: '"Sister of the grove, your ancient roots and my celestial petals sprouted from the very same seed."',
      replyEs: '«Mientras tú guardes los cielos rosados, Petalia, yo protegeré la tierra bajo el Olimpo.»',
      replyEn: '"While you guard the rose skies, Petalia, I shall watch over the earth beneath Olympus."',
    },
  ],
  sylvana__petalia: [
    {
      es: '«El Jardín de Mascotas floreció al doble desde que despertó tu estatua, Petalia. Bichito no deja de perseguir mis luciérnagas.»',
      en: '"The Pet Garden bloomed twice as bright since your statue awakened, Petalia. Bichito won’t stop chasing my fireflies."',
      replyEs: '«Jajaja, ¡solo está practicando sus brinquitos de combate!»',
      replyEn: '"Hahaha, he’s just practicing his battle hops!"',
    },
  ],

  petalia__seleneira: [
    {
      es: '«Maestra de la luna, ¿qué dices de un duelo amistoso de arquería en la Galería de Tiro? Tú con constelaciones, yo con tres flechas florales.»',
      en: '"Mistress of the moon, how about a friendly archery contest in the Shooting Gallery? Your constellations against my triple floral volley."',
      replyEs: '«Acepto, Petalia. Pero no dejes que Bichito distraiga al Gólem de Pruebas.»',
      replyEn: '"Accepted, Petalia. Just don’t let Bichito distract the Training Golem."',
    },
  ],

  petalia__alchemion: [
    {
      es: '«Alchemion, tus runas elementales son fascinantes… ¡pero promete no verter veneno en mis pozos de flores!»',
      en: '"Alchemion, your elemental runes are fascinating… just promise not to pour vials into my flower beds!"',
      replyEs: '«¡Calma, Petalia! Tus honguitos venenosos de Tier 4 ya superan mis fórmulas más salvajes.»',
      replyEn: '"Relax, Petalia! Your Tier 4 poison mushrooms already rival my wildest brews."',
    },
  ],

  aetherion__aurelius: [
    {
      es: '«Aurelius… percibo chispas de ascendencia en tu hoja. Si encadenas tus críticos con relámpagos, ninguna oleada podrá rodearte.»',
      en: '"Aurelius… I sense sparks of ascension in your blade. Chain your criticals with lightning and no wave will ever corner you."',
      replyEs: '«Es un honor oír eso del Señor del Trueno.»',
      replyEn: '"An honor to hear from the Lord of Thunder himself."',
    },
  ],
  aurelius__aetherion: [
    {
      es: '«¿Cuántos cielos has partido ya con tu orbe, Aetherion?»',
      en: '"How many skies have you split with your storm orb, Aetherion?"',
      replyEs: '«Los suficientes para que los Titanes teman el primer relámpago.»',
      replyEn: '"Enough that the Titans flinch at the very first flash."',
    },
  ],

  nyxario__aurelius: [
    {
      es: '«Un heraldo luminoso hablando con las sombras… curioso. Recuerda: en la Torre Infinita, un clon que distrae al jefe vale oro puro.»',
      en: '"A sunlit herald conversing with shadows… intriguing. Remember: in the Infinite Tower, a decoy clone drawing boss fire is pure gold."',
      replyEs: '«Mientras tus sombras estén de nuestro lado, dormiré tranquilo.»',
      replyEn: '"As long as your shadows fight on our side, I’ll sleep easy."',
    },
  ],
  aurelius__nyxario: [
    {
      es: '«Nyxario… ese clon tuyo junto a los libros me acaba de guiñar un ojo o lo imaginé?»',
      en: '"Nyxario… did that clone of yours beside the books just wink at me, or did I imagine it?"',
      replyEs: '«Mis sombras tienen sentido del humor propio.»',
      replyEn: '"My shadows have a sense of humor all their own."',
    },
  ],

  alchemion__aurelius: [
    {
      es: '«¡Ah, el nuevo campeón! Si sobrevives al Crisol Tier 4 con tu Furia Dual, te prepararé una poción que brilla en cuatro colores. ¡No preguntes qué lleva!»',
      en: '"Ah, the new champion! If you survive the Tier 4 Crucible with Dual Fury, I’ll brew you a four-color elixir. Just don’t ask the ingredients!"',
      replyEs: '«Solo si prometes que no explota antes de beberla, Alchemion.»',
      replyEn: '"Only if you promise it won’t detonate before I drink it, Alchemion."',
    },
  ],
  aurelius__alchemion: [
    {
      es: '«Alchemion, ¿cómo lograste escapar del Crisol Fracturado sin perder la sonrisa?»',
      en: '"Alchemion, how did you escape the Fractured Crucible without losing that grin?"',
      replyEs: '«¡Con ciencia audaz y suficientes runas explosivas para volar dos muros!»',
      replyEn: '"Bold science and enough volatile runes to blow open two walls!"',
    },
  ],

  hefaestion__aurelius: [
    {
      es: '«¡Buena calibración en tu Espada-Bláster, muchacho! Cuando quieras cubrir los flancos con torretas celestiales, avísame y te muestro los planos.»',
      en: '"Fine calibration on that Blade-Blaster, kid! Whenever you want celestial turrets watching your flanks, let me show you the blueprints."',
      replyEs: '«¡Trato hecho, Hefaestion! Esa mini-torreta tuya se ve increíble.»',
      replyEn: '"Deal, Hefaestion! That mini-turret beside you looks awesome."',
    },
  ],
  aurelius__hefaestion: [
    {
      es: '«Hefaestion, ¿tú y el Forjador Supremo compiten por ver quién construye el arma más ruidosa?»',
      en: '"Hefaestion, do you and the Supreme Forger compete over who builds the loudest weapon?"',
      replyEs: '«¡Él hace martillos, yo hago ingeniería de precisión… pero sí, vamos empatados!»',
      replyEn: '"He swings hammers, I craft precision engineering… though yes, we are tied!"',
    },
  ],

  // ---- ICONIC GOD-TO-GOD RIVALRIES & LORE EXCHANGES ----
  hefaestion__vulkanox: [
    {
      es: '«Vulkanox, amigo mío: el fuego bruto es hermoso, pero sin engranajes de bronce celestial solo quemas las cejas del enemigo.»',
      en: '"Vulkanox, old friend: raw fire is lovely, yet without celestial brass gears you’re just singeing enemy eyebrows."',
      replyEs: '«¡Díselo a mis lluvias de meteoros cuando reducen un jefe a ceniza, hojalatero!»',
      replyEn: '"Tell that to my meteor barrages reducing bosses to ash, tinkerer!"',
    },
    {
      es: '«Algún día combinaremos tu núcleo de magma con mis torretas autónomas. El Panteón entero temblará.»',
      en: '"One day we’ll fuse your magma core with my autonomous turrets. The entire Pantheon will tremble."',
    },
  ],
  vulkanox__hefaestion: [
    {
      es: '«¡Hefaestion! Tus torretas disparan fino, pero les falta un lanzallamas acoplado. Déjame "mejorar" una hoy.»',
      en: '"Hefaestion! Your turrets shoot clean, yet they’re begging for a mounted flamethrower. Let me ‘upgrade’ one today."',
      replyEs: '«¡Ni se te ocurra acercar tu martillo en llamas a mis circuitos!»',
      replyEn: '"Don’t you dare bring that flaming hammer near my circuits!"',
    },
  ],

  vulkanox__kronar: [
    {
      es: '«Piedra y magma nacieron del mismo volcán, Kronar. Tú aguantas el golpe, yo incinero la sala entera.»',
      en: '"Stone and magma were born of the same volcano, Kronar. You weather the blow, I incinerate the whole room."',
      replyEs: '«La mejor vanguardia del Olimpo, sin discusión.»',
      replyEn: '"Olympus’s finest vanguard, no debate."',
    },
  ],
  kronar__vulkanox: [
    {
      es: '«Procura no fundir el suelo donde aterrizo, Vulkanox. Mi armadura ya pesa suficiente sin lava en las botas.»',
      en: '"Try not to melt the floor where I land, Vulkanox. My armor is heavy enough without lava in my boots."',
    },
  ],

  nyxario__seleneira: [
    {
      es: '«Tu luna proyecta las sombras más nítidas, Seleneira. Sin tu resplandor, mis espectros no tendrían silueta.»',
      en: '"Your moon casts the sharpest shadows, Seleneira. Without your silver glow, my specters would have no silhouette."',
      replyEs: '«Y sin tus sombras, la noche sería demasiado predecible, Nyxario.»',
      replyEn: '"And without your shadows, the night would be far too predictable, Nyxario."',
    },
  ],
  seleneira__nyxario: [
    {
      es: '«Observo tus ilusiones desde lo alto, Nyxario. Incluso bajo la luz lunar cuesta distinguir cuál eres tú en verdad.»',
      en: '"I watch your illusions from above, Nyxario. Even under moonlight it is hard to tell which shadow is truly you."',
    },
  ],

  zephyrion__aetherion: [
    {
      es: '«¿Listo para la revancha, Aetherion? La última vez crucé tres salas antes de que cayera tu primer rayo.»',
      en: '"Ready for a rematch, Aetherion? Last time I cleared three chambers before your first thunderbolt even struck."',
      replyEs: '«La velocidad del viento es admirable… hasta que el trueno llega al mismo instante.»',
      replyEn: '"Wind speed is admirable… until lightning arrives in the very same instant."',
    },
  ],
  aetherion__zephyrion: [
    {
      es: '«Viento y relámpago nacieron para formar la misma tormenta, Zephyrion. Juntos somos imparables.»',
      en: '"Wind and lightning were born to weave the same storm, Zephyrion. Together we are unstoppable."',
    },
  ],

  alchemion__sylvana: [
    {
      es: '«¡Sylvana! ¿Me prestarías dos hojas de tu árbol sagrado? Prometo que esta vez el matraz NO se volverá fluorescente… bueno, quizás un poco.»',
      en: '"Sylvana! Could you lend me two leaves from your sacred tree? I swear the flask won’t glow neon this time… well, maybe a little."',
      replyEs: '«Solo si devuelves la savia que "tomaste prestada" la semana pasada, Alchemion.»',
      replyEn: '"Only if you return the sap you ‘borrowed’ last week, Alchemion."',
    },
  ],
  sylvana__alchemion: [
    {
      es: '«Tus frascos alteran el equilibrio elemental, Alchemion… aunque admito que tus runas de veneno son ingeniosas.»',
      en: '"Your flasks bend the elemental balance, Alchemion… though I admit your venom runes are clever."',
    },
  ],

  sylvana__kronar: [
    {
      es: '«Eres la montaña y yo el bosque que crece sobre tus hombros, Kronar. El tiempo jamás nos doblegó.»',
      en: '"You are the mountain and I am the forest thriving on your shoulders, Kronar. Time has never bent either of us."',
    },
  ],
  kronar__sylvana: [
    {
      es: '«Mientras tus raíces sigan firmes, Sylvana, las piedras del Panteón nunca caerán.»',
      en: '"As long as your roots hold fast, Sylvana, the stones of the Pantheon will never crumble."',
    },
  ],

  alchemion__nyxario: [
    {
      es: '«Fascinante, Nyxario: tus clones se disuelven en éter puro. ¿Me dejarías embotellar una pizca para mi próxima fórmula?»',
      en: '"Fascinating, Nyxario: your clones dissolve into pure aether. Might I bottle a pinch for my next formula?"',
      replyEs: '«Atrapa una sombra si puedes, alquimista.»',
      replyEn: '"Catch a shadow if you can, alchemist."',
    },
  ],
  nyxario__alchemion: [
    {
      es: '«El Crisol te cambió, Alchemion. Incluso las sombras evitan pisar tus runas inestables.»',
      en: '"The Crucible changed you, Alchemion. Even my shadows refuse to step across your unstable runes."',
    },
  ],

  hefaestion__aetherion: [
    {
      es: '«¡Aetherion! Si cargas mis bobinas con un solo arco de tu tormenta, las torretas dispararán al doble de cadencia.»',
      en: '"Aetherion! Charge my coils with a single arc of your storm and the turrets will fire at double cadence."',
      replyEs: '«Trae el conducto de oro y desataremos el trueno mecánico.»',
      replyEn: '"Bring the golden conduit and we’ll unleash clockwork thunder."',
    },
  ],
  aetherion__hefaestion: [
    {
      es: '«Tus autómatas canalizan energía casi tan bien como las nubes del Olimpo, Hefaestion. Gran obra.»',
      en: '"Your automatons channel energy almost as cleanly as Olympus’s stormclouds, Hefaestion. Fine craft."',
    },
  ],
};

/**
 * Fallback rich Pantheon Lore lines spoken by `targetGodId` to ANY other unlocked God `{other}`!
 */
const GENERAL_GREETINGS = {
  aurelius: [
    {
      es: '«¡Qué orgullo compartir el Gran Salón contigo, {other}! Cuando cruces el Portal Norte, el Olimpo entero te respalda.»',
      en: '"What an honor sharing the Great Hall with you, {other}! When you cross the North Portal, all of Olympus stands behind you."',
    },
    {
      es: '«Cada incursión nos acerca a restaurar la gloria del Panteón, {other}. ¡A por todas!»',
      en: '"Every expedition brings us closer to restoring the Pantheon’s glory, {other}. Give them everything!"',
    },
  ],
  kronar: [
    {
      es: '«Buena postura, {other}. En las salas de élite, deja que el enemigo gaste su ráfaga y contragolpea sin piedad.»',
      en: '"Solid stance, {other}. Inside elite chambers, let foes waste their volley then counterstrike without mercy."',
    },
    {
      es: '«He visto caer imperios ante los Titanes, {other}, pero nunca ante un Panteón unido como el nuestro.»',
      en: '"I have watched empires fall to Titans, {other}, yet never a Pantheon united like ours."',
    },
  ],
  seleneira: [
    {
      es: '«La marea lunar augura buena fortuna para tu próxima incursión, {other}. Confía en tu puntería.»',
      en: '"The lunar tide foretells fortune on your next expedition, {other}. Trust your aim."',
    },
    {
      es: '«En las profundidades de Atlántida y la Necrópolis, {other}, la paciencia corta más hondo que la prisa.»',
      en: '"In the depths of Atlantis and the Necropolis, {other}, patience cuts deeper than haste."',
    },
  ],
  vulkanox: [
    {
      es: '«¡Arde con todo en la mazmorra, {other}! Si ves un barril o runa de fuego, hazlo volar en pedazos.»',
      en: '"Burn bright down in the dungeon, {other}! Spot a fire rune? Blow it sky high!"',
    },
    {
      es: '«Nada templa mejor el espíritu de un dios que un jefe en Tormento, ¿verdad, {other}?»',
      en: '"Nothing tempers a god’s spirit quite like a Torment boss, eh {other}?"',
    },
  ],
  zephyrion: [
    {
      es: '«¡Mucha suerte ahí abajo, {other}! Recuerda: proyectil esquivado es escudo ahorrado.»',
      en: '"Good winds down there, {other}! Remember: every dodged bolt is shield saved."',
    },
    {
      es: '«Dicen que en el Santuario Carmesí el Dragón Imperial vuela casi tan rápido como yo… ¡cuidado con sus ráfagas, {other}!»',
      en: '"They say the Imperial Dragon at the Crimson Shrine flies nearly as fast as I do… watch its breath, {other}!"',
    },
  ],
  sylvana: [
    {
      es: '«Que la savia del bosque sane tus heridas, {other}. Si desbloqueas el Jardín, las mascotas te serán fieles hasta el final.»',
      en: '"May the grove’s sap mend your wounds, {other}. Once you open the Garden, the mythic pets will stand loyal to the end."',
    },
    {
      es: '«Escucha el silencio antes de abrir cada puerta, {other}: la mazmorra siempre delata sus trampas.»',
      en: '"Listen to the hush before opening each door, {other}: the dungeon always betrays its traps."',
    },
  ],
  aetherion: [
    {
      es: '«Que el trueno acompañe cada disparo tuyo, {other}. El Panteón aguarda tus victorias.»',
      en: '"May thunder ride every shot you fire, {other}. The Pantheon awaits your triumphs."',
    },
    {
      es: '«Cuando ascender alcances en el Forjador Supremo, {other}, la Torre Infinita revelará tu límite verdadero.»',
      en: '"Once you reach Supreme Ascension at the Forger, {other}, the Infinite Tower will test your true limit."',
    },
  ],
  nyxario: [
    {
      es: '«Camina en silencio, {other}. Los enemigos que no pueden predecir tus pasos ya han perdido el duelo.»',
      en: '"Tread quietly, {other}. Foes who cannot predict your steps have already lost the duel."',
    },
    {
      es: '«He cartografiado las grietas del abismo, {other}… cuanto más profundo bajas, más codiciadas son las reliquias legendarias.»',
      en: '"I have charted the abyssal rifts, {other}… the deeper you descend, the rarer the legendary relics."',
    },
  ],
  alchemion: [
    {
      es: '«¡Oye, {other}! Si ves un Altar de Sangre, piensa bien si vale sacrificar un corazón… ¡aunque yo siempre digo que SÍ!»',
      en: '"Hey, {other}! Spot a Blood Altar? Weigh that heart sacrifice carefully… though I always say YES!"',
    },
    {
      es: '«Mezclar fuego, hielo, veneno y choque en la misma sala es arte puro. ¡Pruébalo algún día, {other}!»',
      en: '"Blending burn, freeze, poison, and shock in one room is pure art. Try it someday, {other}!"',
    },
  ],
  hefaestion: [
    {
      es: '«¿Revisaste el Códice de Armas, {other}? Dominar cada reliquia revela secretos que hasta el Mercader envidia.»',
      en: '"Checked the Weapon Codex lately, {other}? Mastering every relic uncovers secrets even the Merchant envies."',
    },
    {
      es: '«Buena caza, {other}. Si necesitas potencia de fuego extra, la Estatua de la Plegaria nunca decepciona a Nivel 5.»',
      en: '"Good hunting, {other}. Need extra firepower? The Prayer Statue at Lv.5 never disappoints."',
    },
  ],
  petalia: [
    {
      es: '«¡Qué alegría verte por el Jardín, {other}! Si tensas el arco con paciencia, tres flechas florales alcanzan donde una sola no basta.»',
      en: '"So lovely to see you in the Garden, {other}! Draw a bow with patience and three floral arrows reach where one alone never could."',
    },
    {
      es: '«Las Islas de la Flor Celestial parecen un sueño de pétalos, {other}, pero vigila siempre los pozos venenosos y las torres eléctricas.»',
      en: '"The Isles of the Celestial Bloom look like a dream of petals, {other}, yet always watch for the venomous pools and lightning towers."',
    },
    {
      es: '«¿Has visto a Bichito hoy, {other}? Le encanta dar brinquitos entre las flores doradas mientras presume su caparazón arcoíris.»',
      en: '"Have you seen Bichito today, {other}? He loves hopping among the golden blossoms while showing off his iridescent shell."',
    },
  ],
};

/**
 * Self-Lore / Battle Reflection lines when inspecting YOUR OWN controlled God ("Mi Dios") in Roaming mode!
 */
const SELF_LORE = {
  aurelius: [
    {
      es: '«De aprendiz del Olimpo a portador de la Furia Dual. Mi historia apenas está comenzando.»',
      en: '"From Olympus initiate to bearer of Dual Fury. My legend is only just beginning."',
    },
    {
      es: '«Dos armas al unísono, un corazón firme. Ningún Titán detendrá el amanecer.»',
      en: '"Two weapons in unison, one steady heart. No Titan will halt the dawn."',
    },
  ],
  kronar: [
    {
      es: '«Forjado en basalto eterno. Donde otros ven un muro impenetrable, yo veo una puerta.»',
      en: '"Forged from eternal basalt. Where others see an impassable wall, I see a doorway."',
    },
  ],
  seleneira: [
    {
      es: '«Cada flecha lunar lleva el peso de mil constelaciones. Ni las tinieblas escapan a mi vista.»',
      en: '"Every lunar arrow carries the weight of a thousand constellations. Not even darkness escapes my sight."',
    },
  ],
  vulkanox: [
    {
      es: '«El corazón del volcán late bajo mi coraza. ¡Que las mazmorras se preparen para arder!»',
      en: '"The volcano’s heart beats beneath my breastplate. Let the dungeons prepare to burn!"',
    },
  ],
  zephyrion: [
    {
      es: '«Nadie puede encadenar al viento. Entraré, barreré la sala y habré cruzado el portal antes de que caiga el polvo.»',
      en: '"None can chain the wind. I’ll sweep the room and clear the portal before the dust settles."',
    },
  ],
  sylvana: [
    {
      es: '«La armonía del bosque fluye en mi arco. Las espinas protegen a quienes defienden la vida.»',
      en: '"The forest’s harmony flows through my bow. Thorns shield those who defend life."',
    },
  ],
  aetherion: [
    {
      es: '«Soy la calma antes del relámpago… y el estruendo que silencia a los Titanes.»',
      en: '"I am the calm before the lightning… and the thunderclap that silences Titans."',
    },
  ],
  nyxario: [
    {
      es: '«Un solo cuerpo nunca fue suficiente. Mis sombras caminan delante y golpean desde cada ángulo.»',
      en: '"One body was never enough. My shadows walk ahead and strike from every angle."',
    },
  ],
  alchemion: [
    {
      es: '«¿Estabilidad? ¡Aburrido! La verdadera divinidad nace de la reacción elemental perfecta.»',
      en: '"Stability? Boring! True divinity is born from the perfect elemental chain reaction."',
    },
  ],
  hefaestion: [
    {
      es: '«Precisión, acero celestial y torretas listas. Cuando el campo de batalla es mi taller, la victoria es matemática.»',
      en: '"Precision, celestial steel, and turrets primed. When the battlefield is my workshop, victory is mathematical."',
    },
  ],
  petalia: [
    {
      es: '«Guardé silencio entre las flores del Jardín hasta que despertaste a sus guardianes. Ahora mis alas y mi arco florecen de nuevo.»',
      en: '"I slumbered among the Garden blossoms until you awakened its guardians. Now my wings and bow bloom once more."',
    },
    {
      es: '«Una flecha principal abre el camino; dos pétalos perseguidores cierran la historia. ¡A volar, Bichito!»',
      en: '"One great arrow opens the path; two seeking petals seal the tale. Let’s hop to it, Bichito!"',
    },
  ],
};

const ASCENDED_SELF_BONUS = {
  es: '«👑 Mi Forma Suprema resplandece. Los Titanes de Tormento y la Torre Infinita conocerán mi nombre.»',
  en: '"👑 My Supreme Form blazes bright. The Torment Titans and the Infinite Tower shall know my name."',
};

/**
 * Resolves a bilingual lore / conversation exchange for the Lobby God Inspection Panel.
 */
export function getGodLoreInteraction(
  speakerGodId,
  targetGodId,
  { isRoaming = false, isAscended = false, isTargetUnlocked = false, lineIndex = 0 } = {}
) {
  if (!isTargetUnlocked || !targetGodId || !GODS_DATA[targetGodId]) return null;
  const en = isEnglish();
  const targetName = GODS_DATA[targetGodId]?.name || targetGodId;
  const speakerName = GODS_DATA[speakerGodId]?.name || speakerGodId;

  // 1) Inspecting YOUR OWN active God while roaming ("Mi Dios")
  if (isRoaming && speakerGodId && speakerGodId === targetGodId) {
    const pool = [...(SELF_LORE[targetGodId] || [])];
    if (isAscended) {
      pool.push(ASCENDED_SELF_BONUS);
    }
    if (pool.length === 0) return null;
    const idx = ((lineIndex % pool.length) + pool.length) % pool.length;
    const entry = pool[idx];
    return {
      mode: 'self',
      tag: en ? `✨ ${targetName} · PANTHEON LORE` : `✨ ${targetName} · LORE DEL PANTEÓN`,
      speakerName,
      targetName,
      line: en ? entry.en : entry.es,
      reply: null,
      totalLines: pool.length,
      lineIndex: idx,
    };
  }

  // 2) Roaming as `speakerGodId` and conversing with another unlocked `targetGodId`!
  if (isRoaming && speakerGodId && speakerGodId !== targetGodId) {
    const direct = PAIR_DIALOGUES[pairKey(targetGodId, speakerGodId)] || [];
    const general = GENERAL_GREETINGS[targetGodId] || [];
    const pool = [...direct, ...general];
    if (pool.length === 0) return null;
    const idx = ((lineIndex % pool.length) + pool.length) % pool.length;
    const entry = pool[idx];
    const fmt = (s) => (s ? s.replace(/\{other\}/g, speakerName) : null);
    return {
      mode: 'dialogue',
      tag: en ? `💬 ${targetName} → ${speakerName}` : `💬 ${targetName} → ${speakerName}`,
      speakerName,
      targetName,
      line: fmt(en ? entry.en : entry.es),
      reply: fmt(en ? entry.replyEn : entry.replyEs),
      totalLines: pool.length,
      lineIndex: idx,
    };
  }

  // 3) Overview inspection of an unlocked God -> showcase rich personal lore!
  const selfPool = [...(SELF_LORE[targetGodId] || [])];
  if (isAscended) selfPool.push(ASCENDED_SELF_BONUS);
  if (selfPool.length === 0) return null;
  const idx = ((lineIndex % selfPool.length) + selfPool.length) % selfPool.length;
  const entry = selfPool[idx];
  return {
    mode: 'overview_lore',
    tag: en ? `📜 ${targetName} · LORE` : `📜 ${targetName} · CRÓNICA`,
    speakerName: targetName,
    targetName,
    line: en ? entry.en : entry.es,
    reply: null,
    totalLines: selfPool.length,
    lineIndex: idx,
  };
}
