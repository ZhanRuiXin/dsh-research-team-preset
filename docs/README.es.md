# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.4.x](https://img.shields.io/badge/DSH-0.4.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**Un preset de agente de DSH que convierte una sesión en un pequeño equipo de investigación coordinado.**

**Versión 0.6.3** · **Actualizado 2026-12-30**

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <strong>Español</strong> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## Descripción general

Research Team Mode es un preset de agente de DSH para llevar a cabo investigación de extremo a extremo en equipo en lugar de en un solo chat. El Lead planifica el trabajo, mantiene el worklog (un almacén JSON bajo `.research/worklog/` con un elemento por pieza de trabajo, con puerta o interno), reparte el trabajo, integra los resultados y se comunica con el usuario. Ocho especialistas predeterminados cubren la revisión de asesoramiento, la literatura y la evidencia, la obtención de datos, el diseño de experimentos, el código, las ejecuciones, la revisión independiente y la redacción del artículo.

El modo está pensado para investigaciones que abarcan días o semanas, que necesitan evidencia trazable y que se benefician de límites de rol claros. No es un modo de preguntas y respuestas de una sola vez: el Lead crea solo los roles que una tarea necesita realmente.

El preset tiene un núcleo compartido para todo el equipo. `prompt/core.md` contiene la disciplina compartida y lo monta `plugin/prompt.js`; la misma fila añade el brief del rol de cada agente desde `prompt/roles/`, de modo que el Lead recibe el brief del Lead y un compañero de equipo recibe el brief registrado por `spawn_teammate_with_model`. Los briefs siguen disponibles como skills `research-role-<role>` a través de `plugin/roles.js` para una recarga manual. Todos los miembros ejecutan el mismo preset con el mismo prefijo compartido cacheable y solo llevan las reglas que necesitan.

**Research Mode (`research-lite`).** El mismo paquete también declara un preajuste para realizar investigación de extremo a extremo de forma independiente. El agente principal conserva la pestaña Research, el worklog, la evidencia, el diseño, las tarjetas de arquitectura, la admisión de experimentos y las herramientas de literatura; cubre directamente la revisión de literatura, la obtención de datos, el diseño, la implementación, los experimentos, la verificación y la redacción del artículo, y puede iniciar subagentes temporales para tareas bien delimitadas. Selecciona **Research Mode** al crear una sesión.

## De un vistazo

| | |
| --- | --- |
| **Roles predeterminados** | 8: advisor, designer, researcher, data, builder, runner, reviewer, writer |
| **Flujo de trabajo** | Por puertas: cada pieza de trabajo es un elemento de trabajo; el registro JSON es el único estado, con un registro de progreso en inglés al que solo se añade; crear, reclamar, ejecutar, informar, revisar, aceptación del usuario |
| **Finalización** | Un elemento con puerta se detiene en `in_review` y solo el usuario lo cierra; un paso interno lo cierra su responsable |
| **Enrutamiento de modelos** | Proveedor, modelo y esfuerzo de razonamiento por rol desde un formulario de ajustes de la página de Plugins |
| **Git** | El agente lo inicializa cuando empieza el trabajo sustantivo; ramas para cambios destructivos; fusión solo tras la aceptación |
| **Worklog** | Almacén JSON en `.research/worklog/` más un `PROGRESS.md` que solo se añade; sin vistas Markdown generadas; al reanudar se lee primero `research_state`; cada turno abre además con un breve recordatorio del worklog sobre elementos abiertos, tarjetas activas y ejecuciones sin terminar |
| **Runtime** | PTC (`run_code` + SDK generado), una capa de subagente por miembro |

## Para quién es

- Proyectos de investigación que combinan revisión de literatura, implementación, experimentos y producción del artículo.
- Equipos que necesitan un rastro de evidencia desde la afirmación hasta la fuente, el registro de ejecución o el log.
- Usuarios que quieren un asesor y un revisor independiente en lugar de un único agente de propósito general.
- Trabajos en los que el usuario debe tomar la decisión final de aceptación, no el agente.

**No es para:** preguntas factuales rápidas, ediciones de un solo archivo o tareas en las que basta una respuesta puntual. El modo indica al Lead que responda directamente las preguntas simples y que movilice al equipo solo para investigación sustantiva.

## Cómo te habla el Lead

Las respuestas del Lead son comunicación científica, no un feed de estado: primero la afirmación o el resultado, con la evidencia que lo respalda (run id, conjunto de datos, métrica con incertidumbre y tamaño de muestra, fuente), después lo que sigue siendo incierto y, por último, lo que tú tienes que decidir. Cada afirmación se etiqueta como hecho observado, inferencia, hipótesis o pregunta abierta, y el método se explica hasta donde haga falta para que puedas seguir el razonamiento y seguir aprendiendo.

La mecánica interna se queda dentro. Los traspasos entre agentes, los reintentos, los errores de herramientas, la contabilidad del worklog y lo que el equipo aprendió mientras trabajaba no se reenvían salvo que cambien la lectura de un resultado o bloqueen una decisión. Los informes de los miembros se traducen en una afirmación, su evidencia y sus límites, no se pegan.

La división del trabajo es explícita: tú marcas la dirección científica y juzgas la evidencia, y el equipo asume la carga de búsqueda, implementación, experimentación y verificación.

Tus preguntas son el contrato de este turno. Si pides un panorama, una lista de extensiones o una decisión, la respuesta entrega eso; un programa de investigación, una puerta o un criterio de parada es adicional y nunca lo sustituye. La respuesta recorre tus preguntas en orden, contesta cada una con su evidencia y el archivo donde está el detalle completo, y dice con claridad si alguna todavía no puede responderse.

Un turno largo no es un turno silencioso. Si el equipo lleva más de unos diez minutos trabajando, el Lead envía una respuesta intermedia breve: qué está resuelto, qué se sigue reuniendo y cuándo llegará la siguiente respuesta, para que puedas redirigir antes de gastar el cómputo.

Un resultado negativo previo limita el método, los datos y el presupuesto que lo produjeron, no la idea. Antes de cerrar una dirección se formula su versión más fuerte y se muestra que falla; cada «no se puede afirmar» viene con la versión que sí podría afirmarse y la evidencia que la respaldaría.

## Requisitos

Research Team Mode es un **bundle DSH a nivel de perfil**. El bundle no instala ni habilita los bundles de perfil que usa; el instalador de paquetes de DSH gestiona dependencias npm, no bundles de funcionalidades. Habilita primero las dependencias en el mismo perfil.

| Capacidad | Proveedor | Notas |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.4.x` | Desarrollado contra `0.4.1-alpha.1`; otras versiones pueden funcionar, pero no están garantizadas |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | Comparte el DAG de tareas y las esperas de cambios entre un árbol de subagentes; los compañeros de equipo son hijos de subagente continuables, y el preset registra el trabajo en su propio worklog. Las sesiones del Research Team Mode habilitan la colaboración de equipo, incluidas las áreas de trabajo antiguas, así que el conmutador `Colaboración entre agentes` no hay que activarlo a mano; el Research Mode no la habilita ni necesita este paquete. |
| Runtime PTC | [`@deepseek-ai/dsh-tool-registry-ptc`](https://github.com/deepseek-ai/deepseek-harness) y [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | Forma parte de la base de DSH; habilita `run_code` |
| Paridad con Agent Mode | [`@deepseek-ai/dsh-tool-cua`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-cordis`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-document`](https://github.com/deepseek-ai/deepseek-harness) | Tanto Research Mode como Research Team Mode montan las herramientas oficiales de Agent Mode: `cua` (`tools.cua` en PTC), `cordis_inspect`, las herramientas de Office `document_render`, `document_convert` y `document_recalculate`, el directorio integrado de skills de DSH mediante `skill-filesystem` y el descubrimiento de modelos del subagente. CUA requiere la capacidad nativa de Computer Use del host; sin ella, la fila oficial retira la herramienta y su skill. DSH 0.4.1 mantiene Agent Mode como único modo nativo visible, mientras que Research Mode y Research Team Mode siguen siendo presets de bundle separados. |

**Integraciones opcionales.** Estos plugins son de otros autores. El preset funciona sin ellos y no instala ninguno; añade uno solo para enlazar el equipo con él:

- **Zotero** (`dsh-zotero`) — las herramientas de la biblioteca compartida (`zotero_*`) y la ruta de importación de paper-fetch. Sin él, el trabajo bibliográfico usa Semantic Scholar, arXiv y la web, y la tabla de evidencia sigue registrando afirmación, fuente y ubicación.
- **Mnemon** (`dsh-mnemon`) — notas duraderas entre sesiones (`mnemon_*`). Sin él, el worklog y `CHANGELOG.md` aportan continuidad.

Si falta una dependencia, el modo aún puede cargarse parcialmente, pero las herramientas de equipo, el worklog o la página de ajustes no estarán disponibles. El gestor de plugins no solicita estos bundles ni los vincula automáticamente.

## Instalación

Este preset se distribuye como bundle DSH y se publica en npm como `dsh-research-team-preset`.

### Instalar desde la página de Plugins de DSH

1. **Habilita los bundles necesarios** en el perfil de destino: Agent Teams [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness). Las integraciones opcionales de arriba se pueden añadir ahora o más tarde.
2. Abre **Ajustes → Plugins** y haz clic en **Añadir**.
3. Pega el origen de instalación: `dsh-research-team-preset@0.6.3` para el paquete npm, `github:ZhanRuiXin/dsh-research-team-preset#v0.6.3` para fijar el código fuente, o `link:/absolute/path/to/dsh-research-team-preset` para un checkout local.
4. **Reinicia DSH.** Las filas del preset y la mitad cliente del bundle se cargan al iniciar.
5. **Comprueba que el bundle está habilitado** en el mismo perfil, luego **abre una sesión nueva** y elige **Research Mode** o **Research Team Mode** en el selector de modo.

### Instalar desde la línea de comandos

```text
dsh plugin add dsh-research-team-preset@0.6.3
```

Para fijar el código fuente en lugar del registro:

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.6.3
```

> El modo es un bundle a nivel de perfil: instalarlo en un perfil no lo habilita en otro. Repite la instalación y los prerrequisitos en cada perfil.

## Primera ejecución

Pide al Lead que compruebe el entorno y el worklog antes de empezar el trabajo real:

```text
list_agents                    # create only the roles the task needs
research_project               # resolve the current project root
research_workspace_init        # seed .research/worklog/ JSON, no views
```

Una primera tarea típica:

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_worklog (gated item at a user gate, internal item otherwise) -> send_message
Members: research_worklog op=claim -> work -> op=gate with checklist evidence and base..head -> send_message
Reviewer: independent PASS/FAIL with evidence through research_worklog op=update
Lead: summarize -> a gated item goes to user acceptance (done, set by the user); internal steps close on their own
```

## Equipo predeterminado

| Rol | Responsabilidad |
| --- | --- |
| `advisor` | Evaluación independiente de la dirección, el enfoque, las afirmaciones centrales, la suficiencia de la evidencia y la estrategia del artículo, además de un portafolio clasificado de ideas candidatas y enfoques de innovación cuando el Lead pide uno. La revisión es constructiva por defecto: qué se sostiene, los pocos problemas que amenazan el resultado, la reparación mínima o una alternativa concreta para cada uno y, después, proceed / revise / stop. Solo asesoramiento, no es una puerta |
| `researcher` | Búsqueda de literatura, adquisición, lectura atenta, extracción de evidencia y una tabla de evidencia afirmación → fuente → ubicación. Primero busca en la biblioteca compartida de Zotero, importa el artículo completo en su versión formal, con su PDF, cuando falta una obra necesaria, deduplica por DOI y título y comparte las referencias `zotero://` con el equipo |
| `data` | Adquisición de conjuntos de datos y pesos de modelos externos, con disponibilidad de la fuente y estado de licencia/acceso, herramientas de descarga con reanudación y manejo de límites de tasa, verificación de integridad contra hashes del editor, descompresión, contrato de manifiesto, muestra pequeña validada y registro de disco. No escribe código de entrenamiento ni modifica el protocolo de evaluación |
| `designer` | Es responsable del documento de diseño del experimento: preguntas e hipótesis, protocolo y controles, líneas base, ablaciones, métricas y plan estadístico, presupuesto de cómputo y control de cambios de diseño mientras las ejecuciones están en curso; no escribe código de producción ni ejecuta experimentos |
| `builder` | Código, configuración, canalizaciones de datos, pruebas y puntos de entrada reproducibles; sin entrenamientos largos |
| `runner` | Iniciar y monitorear entrenamiento/evaluación; registrar ids de ejecución, configuraciones, semillas, métricas, logs, checkpoints y rutas de artefactos |
| `reviewer` | Verificación independiente de las notas de literatura, el código, los resultados y las afirmaciones/citas del artículo; PASS/FAIL con evidencia bloqueante |
| `writer` | Borrador de artículo en LaTeX: prosa, secciones, tablas, pies de figura, citas y código de figuras; no ejecuta experimentos ni cambia código/modelos |

El Lead se encarga de la aclaración del objetivo, la descomposición, la gestión del worklog, el despacho, la integración, los resúmenes, el ensamblaje final de los activos y la entrega. Cada ficha de rol nombra las herramientas que ese rol usa y marca las de solo lectura, y la ficha del researcher convierte la búsqueda en la biblioteca, el registro en la lista de lectura y la captura de evidencia en tareas predeterminadas que ocurren como parte del trabajo, no a petición. Los miembros pueden usar una capa de subagente para una subtarea acotada; no pueden crear compañeros de equipo. El Lead mantiene ligero su propio uso de herramientas, prefiere una breve actualización al usuario antes que otra llamada rutinaria y deja el trabajo profundo al miembro correspondiente. La delegación es lo predeterminado: el Lead asigna cada flujo de trabajo a su rol antes de empezar, se queda solo con la integración y el canal con el usuario, y devuelve un paso especializado a su dueño en cuanto nota que lo está haciendo él mismo. Solo una tarea pequeña de un único flujo de trabajo es la excepción; una grande va a su rol. El Lead deja sin reclamar el elemento de un miembro para su dueño, usa `research_team_member op=reset` para entregar una nueva fase —o el elemento de un miembro caído— a un miembro nuevo del mismo rol con un traspaso de worklog autocontenido, y nombra la división en su primera actualización para que el usuario pueda redirigir antes de gastar el cómputo.

**Cambiar un miembro.** DSH no puede eliminar a un compañero de equipo: es una sesión hija duradera del Lead, y el host reserva su nombre en el catálogo de subagentes del Lead durante toda la vida de esa sesión; ninguna herramienta ni API del host borra la fila del catálogo ni libera el nombre. El preset ofrece el ciclo de vida que DSH sí admite mediante `research_team_member`, que solo el Lead puede llamar. Cada rol tiene como máximo un miembro activo: el primer compañero de equipo que el Lead crea para un rol recibe el alias `builder-1`, y las creaciones posteriores reciben `builder-2`, `builder-3`, …; el Lead pasa el rol, no un nombre personalizado, y se dirige al miembro por el alias devuelto, mientras que el owner del worklog sigue siendo el rol. `op=list` muestra miembros activos y archivados. `op=archive` interrumpe al miembro, lo escribe en el archivo duradero del espacio de trabajo para que no pueda ejecutar otro turno y lo oculta del panel; el host lo sigue mostrando en `list_agents` como inactive, y su nombre queda reservado. `op=restore` desarchiva a un miembro y recupera su conversación anterior, pero se niega mientras exista otro miembro activo del mismo rol. `op=reset` reemplaza a un miembro por un miembro nuevo del mismo rol con el siguiente alias y un contexto vacío, con el brief del rol inyectado y la ruta del rol aplicada, y después archiva a la sesión hija anterior. Sirve para dos casos: el miembro ha perdido el contexto que necesita su rol, o una fase ha terminado y la siguiente asignación no comparte ningún hecho con la sesión antigua (un diseño nuevo que no hereda los supuestos anteriores, una nueva línea de experimentación, un nuevo entregable u objeto de revisión). Antes de un reinicio en una frontera de fase, confirma que el elemento del worklog contiene el estado, la evidencia y el siguiente paso que necesita un sucesor; pasa `item` con el id del worklog para que la primera tarea se genere a partir de ese elemento, `trigger` (`phase-boundary`, `context-pressure`, `session-recovery` u `other`) para que la fila del archivo registre el motivo, y cualquier restricción adicional en `prompt` (obligatorio salvo que se indique `item`). Dirígete al reemplazo por el alias devuelto, mientras que su owner del worklog sigue siendo el rol. No reinicies a un miembro que aún conserva estado no registrado, cambios sin commitear o una ejecución en curso, y no reinicies por un ciclo de revisión o de revisión por pares en curso ni cuando solo quedan uno o dos turnos; el solo vencimiento de la caché no es un motivo. El reemplazo se inicia antes de archivar al miembro antiguo, así que un spawn fallido deja el equipo intacto; si el archivado en sí falla después, el resultado incluye una advertencia y el miembro antiguo se puede archivar de nuevo. Para pausar a un miembro en ejecución sin retirarlo, usa `interrupt_agent`.

![Cómo el Lead reparte el trabajo entre el equipo](images/lead-flow-en.png)

*El Lead reparte las asignaciones entre los ocho roles especialistas. Cada rol devuelve un artefacto al plan compartido, las ejecuciones, la evidencia y el borrador que el Lead integra.*

### Biblioteca compartida de Zotero

La biblioteca compartida también es accesible mediante la herramienta `research_zotero` del preset, que habla directamente con la API local de Zotero: las lecturas no necesitan clave, la primera escritura pide a Zotero una clave de API local que el usuario puede recordar con «Permitir siempre» (el preset la guarda en el almacén de credenciales del host, con `~/.dsh/research-team/zotero-key.json` como respaldo cuando el perfil no compone ningún servicio de credenciales, de modo que las escrituras posteriores y los reinicios de DSH la reutilizan en lugar de volver a preguntar, y las primeras escrituras en paralelo se unen en una sola solicitud de autorización), y cada cambio se añade a `.research/library-log.jsonl`. Cubre todo el ciclo de vida de las entradas — `search` con límite/desplazamiento y ámbito de etiquetas o colecciones, `create`, `update`, etiquetas y pertenencia a colecciones, notas hijas (`note`, `noteUpdate`, `noteDelete`) — además de lo que requiere la incorporación de un artículo: `attach` ejecuta la carga en tres fases de Zotero que pone el PDF de un artículo en la biblioteca, `export` devuelve BibTeX, BibLaTeX, RIS o CSL JSON, `annotations`, `fulltext` y `file` leen los resaltados, el texto indexado y la ruta de un PDF, `fields` lista los campos válidos de un tipo de elemento, y el renombrado, movimiento y borrado de colecciones, las búsquedas guardadas y la papelera (`delete`/`restore`) gestionan el resto. Las ediciones de etiquetas y colecciones leen, combinan y escriben bajo la versión del elemento, de modo que una edición concurrente falla en lugar de sobrescribir; las operaciones destructivas necesitan `confirm: true` y solo mueven objetos a la papelera. Las herramientas de escritura `zotero_*` del host conservan su tarjeta de plan por cambio, así que úsalas cuando el usuario quiera revisar cada cambio.

El researcher trata la biblioteca de Zotero del usuario como la fuente de literatura compartida del equipo. Busca en las colecciones y los elementos existentes antes que en la web abierta, reutiliza los PDF adjuntos y los pasajes de anotación e importa un artículo ausente solo en su versión formal de registro, con el PDF adjunto y archivado en una colección del proyecto. Las importaciones pasan por `research_zotero` de forma predeterminada, así que el equipo pide la clave de la API local una vez en lugar de una tarjeta de plan por escritura; las herramientas de escritura `zotero_*` del host quedan reservadas para cuando el usuario pide revisar cada cambio. Las importaciones deduplican por DOI y título, dejan intactas las etiquetas y colecciones del usuario y registran la referencia de elemento `zotero://` en la tabla de evidencia y en la evidencia del elemento, de modo que todos los compañeros lean el mismo artículo y el reviewer pueda verificar por muestreo las mismas páginas. Cuando el texto completo está detrás de un muro de pago o solo existen metadatos, el researcher registra el enlace y marca la evidencia como solo metadatos en lugar de importar un sustituto.

### Revisión de asesoramiento

El advisor es un co-pensador científico, no un guardián. Primero nombra qué se sostiene en el plan y por qué; después, como máximo tres problemas ordenados por cuánto amenazan el resultado, cada uno atado a un paso, una afirmación o un número concretos. Cada problema llega con la reparación mínima que haría aceptable el plan, o con una alternativa concreta y su contrapartida; un rechazo sin más no es una revisión. Distingue entre «esto no puede responder a la pregunta» y «esto funciona pero es más débil o más costoso», declara la condición bajo la cual el plan pasa a ser aceptable y termina con proceed, revise con los cambios necesarios o stop con la dirección que conviene tomar en su lugar. Juzga según el estándar al que el proyecto se ha comprometido de verdad y lo nombra, en lugar de suponer el más exigente: un plan sólido para su objetivo declarado no es un fracaso porque una afirmación más fuerte necesitaría más evidencia, y un objetivo equivocado se plantea por separado como una decisión de alcance para el usuario. Cuando falta la evidencia necesaria para juzgar, nombra la prueba o la fuente más barata que lo resolvería. Un plan sólido recibe un respaldo claro en vez de objeciones fabricadas, y un stop siempre lleva una dirección alternativa. Sigue siendo asesoramiento: el Lead decide y el reviewer sigue siendo la puerta independiente PASS/FAIL.

Cada consulta la prepara el Lead en lugar de reenviar la conversación. El Lead traduce lo que preguntó el usuario en la decisión que el advisor debe responder, con la afirmación o el plan en disputa, la evidencia actual y su alcance, las opciones sobre la mesa, las restricciones y lo que el usuario necesita de la respuesta; una pregunta vaga o sobrecargada se afina primero, y el mensaje original del usuario y el historial interno del equipo no se reenvían. Se consulta una vez por punto de decisión, no para confirmar lo que el Lead ya puede defender ni para que resuma el propio trabajo del Lead, y la respuesta llega al usuario como conclusión científica y como la decisión que deja abierta, no como texto reenviado.

Cuando la tarea necesita un punto de innovación, el Lead envía un brief de ideación aparte que nombra el hueco, la evidencia y su alcance, las restricciones y el presupuesto. El advisor responde con un pequeño portafolio clasificado de ideas distintas y comprobables, cada una con su novedad respecto al trabajo previo más cercano, el experimento mínimo que la falsaría, el principal factor de confusión o riesgo y un coste aproximado. El Lead elige qué idea registrar con `research_decision`; el designer sigue siendo el dueño del protocolo formal, y una revisión mantiene el formato proceed / revise / stop.

## Propiedad del diseño

El Lead no redacta el diseño del experimento. En el trabajo con mucha carga de diseño, el designer es responsable de un documento de diseño en el espacio de trabajo del proyecto (`docs/design/<name>.md` o la ubicación de diseño existente del proyecto): la pregunta y las hipótesis, el protocolo y los controles, las líneas base, las ablaciones, las métricas y el plan estadístico, el presupuesto de cómputo y un registro de cambios de diseño realizados mientras las ejecuciones están en curso.

El builder implementa el diseño, el runner lo ejecuta y el reviewer comprueba en la puerta de propuesta que el diseño puede responder a la pregunta y, en la puerta de resultados, que la ejecución coincidió con él. El advisor ofrece una lectura científica independiente en la puerta de propuesta. El Lead confirma que el documento de diseño existe y que las entradas del researcher y de data están listas, y luego admite o devuelve el paso. En el trabajo liderado por la implementación, el builder redacta el diseño y el advisor lo revisa una vez.

En una puerta final o de alto riesgo, el reviewer puede iniciar un subagente acotado, nuevo y de un solo uso, como segunda pasada independiente. El subagente recibe un paquete de revisión autocontenido y no debe escribir, ejecutar experimentos ni delegar; su PASS/FAIL es consultivo, y el reviewer registra el veredicto. No es un compañero de equipo, no aparece en el panel del equipo, y el reviewer vuelve a su propia revisión cuando `subagent` o la profundidad de delegación no está disponible.

## Ámbito de escritura

Cada rol escribe solo dentro de su propio ámbito. El advisor y el reviewer no escriben nada; el researcher posee `literature/`, `notes/` y `.research/docs/`; data posee `data/`, `manifests/`, los scripts de descarga bajo `scripts/`, `reports/` y `docs/reports/`; el designer posee `docs/design/`, `.research/designs/` y `.research/architecture/`; el builder posee `src/`, `configs/` y `tests/`; el runner posee `runs/`, `logs/` y `checkpoints/`; el writer posee `docs/paper/` y `docs/figures/` (con `paper/` y `figures/` antiguos aceptados para proyectos existentes); el Lead no tiene herramientas de archivo ni de comandos y registra su trabajo de integración mediante el registro. Leer, buscar y la nota de anotación de una tarjeta de arquitectura siguen abiertos a todos. `docs/` solo contiene entregables para el usuario; el estado interno pertenece a `.research/`.

El ámbito es un contrato, no una preferencia: un cambio que pertenece a otro rol se reporta a su dueño en lugar de escribirlo el miembro equivocado. El advisor se lanza en solo lectura porque solo razona; cualquier otro rol, el reviewer incluido, hereda el permiso de sandbox del Lead y conserva las herramientas de archivo y comandos que al Lead se le niegan, porque hacen el trabajo especializado. Aun así una revisión no cambia nada: el ámbito de escritura del reviewer está vacío, así que reporta qué debe cambiar en vez de cambiarlo, y declara qué ejecutó y qué escribieron esos comandos. Cualquier compañero de equipo que de verdad necesite escribir fuera de su ámbito recibe una excepción explícita del Lead, registrada en la tarjeta antes de empezar el trabajo.

Antes de que un elemento de trabajo pase a in_review, el miembro dueño o el Lead ejecuta `research_scope_check` con el rol y las rutas cambiadas o los commits base y head. Una violación se corrige moviendo el cambio a su rol o registrando la excepción aprobada por el Lead, nunca ensanchando el ámbito a mitad de la tarjeta. Un proyecto puede estrechar o ampliar un ámbito en `AGENTS.md` o en la tarjeta; para ese paso manda la tarjeta, de modo que una sesión posterior lea la misma regla.

## Admisión de experimentos

El cómputo se gasta en una decisión, no en actividad. Antes de una ejecución que vaya más allá de una prueba de humo trivial, el documento de diseño o el worklog registra la pregunta que resuelve la ejecución, la hipótesis, el resultado esperado y el tamaño del efecto que contaría como apoyo, el resultado que lo refutaría, el criterio de parada, la línea base que debe superar, el piloto más barato y el presupuesto. Una ejecución sin ese registro no se admite, y la regla debe poder devolver «parar».

El equipo hace primero un piloto: la configuración más pequeña que todavía pueda refutar la hipótesis, juzgada contra el umbral preregistrado, y solo después una decisión explícita de escalar. Si el piloto no alcanza el umbral, la línea se detiene, el resultado negativo se registra y se informa, y no se añaden semillas ni variantes para diluir el fallo. Se cambia una variable a la vez, un cambio de protocolo a mitad de la ejecución se registra con su motivo, y una ejecución también está acotada por el presupuesto, por el mismo fallo repetido dos veces y por una métrica que ha dejado de moverse.

El Lead admite la ejecución, el runner se niega a lanzarla sin el registro previo y el reviewer comprueba en la puerta de resultados que la ejecución coincidió con la regla preregistrada y que una decisión de parada se respetó en lugar de anularse.

## Continuidad entre sesiones

Una sesión es una conversación, no el proyecto: el worklog y git llevan el trabajo, mientras el chat, el equipo y los trabajos en segundo plano no sobreviven a la sesión. Antes de la primera acción sustantiva en un proyecto que ya tiene un worklog, el agente llama a `research_state` y lee el único elemento que va a asumir antes de planificar o gastar cómputo.

El worklog vive en la raíz del proyecto que devuelve `research_project`, no en un subdirectorio de sesión, así que todas las sesiones del proyecto comparten un único almacén. El almacén `.research/`, git y la memoria son duraderos; `.research/worklog/PROGRESS.md` es la narrativa que solo se añade, y las conversaciones de los compañeros de equipo y los trabajos en segundo plano viven solo en la sesión. Todo lo que una sesión posterior deba saber se registra mediante las herramientas antes de que termine la sesión.

Una ejecución o un trabajo largo que sobrevive al turno deja su identificador de trabajo o terminal, host, hora de inicio, finalización esperada y regla de decisión en los campos `next` y `evidence` del elemento. Al reanudar, el agente comprueba primero que siga vivo, y una ejecución huérfana se concilia y se plantea al usuario como adoptar, reiniciar o detener, en lugar de ejecutarla dos veces en silencio. Un elemento de trabajo retenido por una sesión que ya no existe se reporta al usuario para reabrirlo, y nunca se asume.

## Barra lateral de investigación

<img src="images/panel-en.png" alt="Panel de investigación con datos de proyecto ilustrativos" width="100%">

*La barra lateral de investigación con un proyecto de demostración neutro: los nueve roles, tarjetas de arquitectura agrupadas por categoría, elementos de trabajo, incluido uno completado, tres experimentos de ejemplo y tres entradas sintéticas de la lista de lectura.*

El preset añade una pestaña de Investigación a la barra lateral derecha. Responde qué está haciendo el equipo ahora, qué está bloqueado y qué viene después: el objetivo del plan, los elementos de trabajo activos del almacén JSON (los terminados están detrás de un conmutador `Completed: {count}`), las ejecuciones con su ciclo de vida y estado de aprobación (las terminadas están detrás del mismo conmutador `Completed: {count}`, y solo un directorio bajo `runs/` que lleve un `manifest.json` cuenta como ejecución), las tarjetas de arquitectura en sus grupos definidos por el proyecto (cada grupo es una tarjeta con borde, su nombre en una celda izquierda fija y sus chips fluyendo a la derecha) y el equipo en vivo. Haz clic en un elemento de trabajo o en un experimento para expandir la fila: un elemento abre su título completo, la siguiente acción, el motivo de bloqueo, la evidencia y la lista de comprobación; una ejecución abre su pregunta, hipótesis, regla de decisión, motivo y tiempos. Volver a hacer clic la contrae. Un paso interno que nombra en `parent` el elemento con puerta al que sirve se anida dentro de ese elemento y aparece cuando el elemento se expande; un elemento con puerta en curso se expande de forma predeterminada. Los pasos anidados se comportan como filas de primer nivel —clic para expandir o contraer, varias filas abiertas a la vez— y se ordenan por el orden probable de ejecución: primero en curso, luego todo, bloqueado, en revisión y los terminados al final, con el sello más antiguo primero dentro de cada grupo. La cabecera `Work items` también lleva un selector `Blocker decisions`: `Human` conserva los bloqueos nuevos para ti, `Advisor` los envía al advisor, que registra su respuesta con `research_decision` y el elemento pasa al siguiente paso acordado en lugar de a bloqueado. Una sección `Literature` muestra la lista de lectura del proyecto que el equipo mantiene con `research_literature`: categorías definidas por el agente (trabajo relacionado, métodos, modelos, conjuntos de datos…), una tarjeta por clave de elemento de Zotero que muestra el título del artículo, y una nota markdown expandida con acciones `\cite{key}`, insertar en el compositor y abrir en Zotero. Las secciones de arquitectura, elementos de trabajo, experimentos, literatura y equipo se pliegan desde sus encabezados (una flecha hacia abajo mientras están abiertas y hacia la derecha mientras están cerradas), recuerdan ese estado en esta máquina y se desplazan dentro de su propia tarjeta más alta, donde la rueda sigue desplazando el panel cuando una lista llega a su primera o última fila. Cada categoría de literatura se pliega por separado y empieza plegada, con el conjunto abierto recordado también en esta máquina, y las filas de elementos de trabajo y experimentos llevan un botón @ que inserta una referencia breve en el campo de entrada del chat. Una nueva sección `Recent activity` reúne las notas de progreso, las decisiones, las evidencias y los cambios de estado de los elementos de trabajo, de la más reciente a la más antigua; se sitúa junto a `Literature` en una fila inferior de dos columnas cuando ambas secciones están abiertas, y cada una se puede plegar por separado.

Las tarjetas de arquitectura son diagramas de nodos y aristas guardados como JSON en `.research/architecture/`, un archivo por tarjeta. El agente las lee y actualiza con la herramienta `research_architecture`, de modo que el diagrama sigue el ritmo del diseño en lugar de desviarse en una diapositiva. El diagrama se dispone para el agente: al guardar se mide cada etiqueta y se colocan las cajas con dagre, prefiriendo un flujo de izquierda a derecha y recurriendo de arriba abajo solo cuando es claramente más legible en la barra lateral, así que nada se posiciona a mano. Las tarjetas guardadas antes de que existiera esta disposición se disponen igual cuando el panel las lee. Como el agente no puede ver la imagen renderizada, `op=check` audita el resultado numéricamente —cajas solapadas o demasiado juntas, cajas fuera del lienzo, aristas que se cruzan y aristas que atraviesan una caja— y `op=arrange` vuelve a disponer una tarjeta que la edición no puede rescatar. Una tarjeta se representa como un lienzo interactivo de React Flow dentro del panel: cada nodo muestra una insignia de tipo coloreada sobre su título y luego hasta tres líneas de descripción; las aristas llevan sus etiquetas; al pasar el cursor sobre un nodo se muestran su tipo e id como dos insignias enmarcadas sobre el resumen; arrastrar o desplazar el lienzo descarta la tarjeta emergente hasta que termina el arrastre; arrastrar un rectángulo sobre los nodos los selecciona, y la selección se puede citar en la conversación; lo que merezca conservarse se guarda en la tarjeta como una nota que el agente lee antes de responder. Un elemento de trabajo puede nombrar tarjetas de arquitectura en su lista de asociaciones `architectures`; el elemento expandido las muestra como botones, y al hacer clic en uno se expande la sección de arquitectura y se abre esa tarjeta. Las descripciones de tarjetas y nodos son resúmenes de 120 caracteres como máximo; la tarjeta emergente muestra el resumen completo y el detalle más largo pertenece a las notas. La pestaña se registra mediante `dsh-better-sidebar` cuando ese plugin está instalado y, si no, recurre a la barra lateral derecha nativa.

El panel es un módulo propio en `panel/`, separado del formulario de ajustes, y se puede activar o desactivar por separado. Aparece como pestaña de la barra lateral derecha en cada conversación.

La sección del equipo lista a todos los miembros activos del equipo en ejecución, con el Lead primero: nombre, rol, modelo y si el miembro está en ejecución, inactivo, arrancando o fallido, además del elemento de trabajo que posee. Lee el equipo en vivo del árbol de subagentes del Lead, así que es una vista del estado en ejecución, no un registro; cuando una sesión antigua creó sus compañeros antes de que los subagentes llevaran nombre, el panel recupera sus nombres de los registros `team/member` de la sesión en lugar de mostrar ids de sesión. Lista los compañeros del propio preset: nombres de rol estándar, hijos registrados cuando los inició `spawn_teammate_with_model` y miembros heredados del plantel. Los miembros archivados se ocultan de esta sección; `research_team_member op=list` todavía los informa con su motivo y el disparador registrado. Los subagentes que otros plugins crean bajo el mismo Lead no se muestran.

El designer posee las tarjetas que describen el método y el builder las que describen la implementación, en los grupos que defina el proyecto; el advisor las lee antes de revisar una decisión de diseño o implementación, y el reviewer las contrasta en la puerta de resultados. Arrastra con el botón central del ratón para desplazar el lienzo, acerca desde la barra de herramientas y arrastra un rectángulo sobre los nodos para seleccionarlos y anotarlos. La sección de experimentos muestra primero todas las ejecuciones sin terminar —en curso, aprobadas pero aún sin iniciar en una cola de lanzamiento visible, pendientes de aprobación y planificadas—, después el historial completo de ejecuciones terminadas (tras el conmutador `Completed: {count}`, con el total indicado), y cuánto llevan en marcha o cuánto tardaron. Cada ejecución sigue un ciclo de vida explícito (planificada, pendiente de aprobación, aprobada, en curso, completada, detenida, fallida o rechazada), y el agente lo impulsa con la herramienta `research_experiment`: register escribe la regla de decisión, las semillas y el presupuesto; start se niega hasta que el usuario apruebe o el modo del proyecto sea automático; finish registra completada, detenida o fallida con un motivo. La cabecera de la sección lleva un conmutador de aprobación (requiere aprobación / automático), una ejecución en espera de aprobación muestra botones de aprobar y rechazar que escriben en su manifiesto, y la lista se desplaza dentro de su propia caja cuando crece.

## Registro de trabajo y coordinación

El worklog es el registro. Su estado es JSON bajo `.research/worklog/`: `plan.json` y un `items/<id>.json` por elemento de trabajo. Lo escriben las herramientas: `research_worklog` (init, list, get, note, progress, update, claim, gate, plan), `research_decision`, `research_evidence`, `research_design` y `research_state` para una lectura de todo el estado del equipo. `.research/worklog/PROGRESS.md` es el registro de progreso en inglés que solo se añade, escrito por `op=note`; el JSON es la fuente canónica y no hay espejo PLAN/INDEX/tarjeta que editar.

Un elemento de trabajo lleva un owner, un estado (`todo`, `in_progress`, `in_review`, `blocked`, `done`, `canceled`), una siguiente acción, evidencia y elementos de lista de comprobación opcionales, y un tipo: pasos internos y entregables con puerta. Cada paso interno debe nombrar como `parent` un elemento con puerta existente; un elemento con puerta es de nivel superior y no puede tener parent, así que la jerarquía tiene como máximo un nivel. Un elemento interno existente sin un parent con puerta válido se rechaza hasta que se repara con uno o se convierte en elemento con puerta. Reclamar es `op=claim`, y se niega a asumir un elemento que posee otro owner. Añadir un paso abierto a un elemento en `in_review` devuelve ese elemento a `in_progress`, y un elemento `done` o `canceled` rechaza pasos abiertos nuevos, así que una revisión siempre cubre sus pasos. Los cambios de estado siguen una tabla: `todo -> in_progress -> in_review -> done`, con `blocked` y `canceled` como estados laterales; `blocked` exige un motivo, una puerta exige al menos una entrada de evidencia o un elemento de lista de comprobación anotado, y cada cambio queda en el historial del elemento. En la puerta, el owner registra la lista de comprobación con evidencia, el resumen de ejecución y el rango `base..head`, y el elemento pasa a `in_review`; un elemento de trabajo puede llevar entregables: el panel muestra un botón por archivo, y al hacer clic se abre en la barra lateral derecha. Regístralos con `research_worklog` op=update y `deliverables: [{ label, path }]`, donde `path` es relativo a la raíz del proyecto (o usa `url` para un enlace http(s)). El texto, el código fuente, Markdown, HTML, CSV, las imágenes, el PDF y los archivos de Office se abren en una pestaña de vista previa de la barra lateral; un archivo comprimido, un archivo multimedia o un artefacto de ejecución binario, que esa vista previa no puede representar, pasa a la aplicación predeterminada del sistema. El reviewer registra PASS/FAIL; `done` sigue siendo la acción de aceptación del usuario: la barra lateral muestra `Confirm` / `Send back` en cada elemento `in_review`, y el modelo nunca lo escribe.

```text
research_worklog op=init                 # plan.json, no views
research_worklog op=update kind=gated    # a gate that needs the user
research_worklog op=claim                # take it as your role
research_worklog op=gate                 # in_review with evidence
research_state                           # the whole team state in one read
```

Con la colaboración de equipo activada, el host también inyecta su propia política de Agent Teams, que designa `team_task_*` como el tablero de tareas compartido. El registro se queda aquí: usa las tareas de equipo solo para encargos internos que no necesitan registro duradero, y mantén las puertas, la evidencia, las decisiones, los manifiestos de ejecución y la aceptación del usuario en `.research/worklog/` y `runs/`. Una tarea de equipo completada nunca sustituye una puerta del worklog.

El árbol `docs/` es lo que lee el usuario, así que sigue una única regla de nombres. La numeración es solo para series: una serie de informes numera sus carpetas `001-<slug>` —tres dígitos, solo se añade, nunca se renumera, se permiten huecos— y registra número, título, fecha e id del elemento en `docs/reports/INDEX.md`. Un diseño es un solo archivo `docs/design/<design-id>.md`, el artículo es `main.tex` con secciones `NN-<slug>.tex`, y una figura compartida es `docs/figures/fig-<slug>.<ext>`; cualquier otra figura queda con su documento. Un entregable conserva un solo archivo canónico: los formatos comparten la raíz (`report.md` y `report.docx`), una revisión reemplaza el archivo en lugar de añadir `final` o `v2`, y los nombres son slugs ASCII mientras el texto sigue el idioma del usuario. Cada ruta se registra en los `deliverables` del elemento.

La disciplina completa vive en el prompt del preset y en el `AGENTS.md` del proyecto.

## Flujo de trabajo con Git

El modo inicializa el seguimiento duradero cuando empieza el trabajo sustantivo, y el agente juzga si una petición es trabajo real o una pregunta simple. En un espacio de trabajo que no está ya dentro de un repositorio, el agente llama a `research_workspace_init`, que siembra `.research/worklog/` con `plan.json` y ejecuta `git init`. Nunca crea un repositorio anidado ni hace commit del andamiaje.

Los cambios destructivos o de riesgo se hacen en una rama con el nombre del paso, por ejemplo `task/<title>+<id>` (el id del elemento de trabajo, con puerta o interno por igual), en lugar de editar la rama predeterminada en el sitio. El elemento registra los commits base y head, y el reviewer lee `git diff <base>..<head>` como base de la revisión de código y vuelve a ejecutar las comprobaciones de aceptación.

Una rama solo se fusiona después de que el elemento sea aceptado, y luego se elimina. Los artefactos generados, como conjuntos de datos, checkpoints, logs y cachés, quedan fuera del repositorio. Cuando el proyecto no es un repositorio git, la revisión recurre a una instantánea de hashes de archivos más la evidencia registrada en el elemento.

## Worklog

El trabajo que puede abarcar varias sesiones mantiene un registro pequeño y acotado junto al código, en la raíz del proyecto. `.research/worklog/plan.json` contiene el objetivo, el hito actual, la siguiente acción, los bloqueos y las decisiones fechadas; un `items/<id>.json` contiene cada elemento de trabajo. `.research/worklog/PROGRESS.md` añade una narrativa breve en inglés que solo se añade, que un agente lee para reanudar sin duplicar el estado del elemento.

Al reanudar, el agente llama a `research_state` y después lee el único elemento que va a asumir, nunca todo el almacén; `session_search` es un respaldo cuando el historial de la sesión está disponible, no el registro. El registro de progreso está acotado por el límite de cola del lector, no por reescribir el historial. Las herramientas escriben el almacén, así que ninguna sesión tiene que copiar una plantilla.

## Perfiles de modelo del equipo

La página de ajustes mantiene varios perfiles de modelo con nombre para los miembros predeterminados del equipo y usa el seleccionado en el siguiente spawn.

Abre:

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

La barra de perfiles en la parte superior de la página:

- **Cambiar** el perfil (desplegable `Team profiles`) que usará el siguiente compañero de equipo predeterminado.
- **New profile** añade un perfil con ocho filas de rol vacías.
- **Profile name** cambia el nombre del perfil seleccionado. Los nombres son obligatorios, únicos y de 60 caracteres como máximo.
- **Delete profile** elimina el perfil seleccionado tras un segundo clic de confirmación. El último perfil restante no se puede eliminar.

Cada perfil tiene una fila por miembro predeterminado:

- **Modelo**: un desplegable que contiene los modelos de todos los proveedores, con encabezados de grupo de proveedores no clicables. Al seleccionar un modelo se establecen a la vez el proveedor y el modelo.
- **Esfuerzo de razonamiento**: un segundo desplegable con los esfuerzos anunciados del modelo seleccionado, más una opción de valor predeterminado del modelo.

Un modelo vacío significa «heredar la ruta del Lead»; un esfuerzo vacío significa «usar el valor predeterminado del modelo». `spawn_teammate_with_model` lee el valor predeterminado por rol del perfil seleccionado cuando se omite `model`; un `model` explícito lo anula. Un compañero de equipo cuyo rol no tiene una ruta configurada hereda la ruta del Lead.

La búsqueda de ruta ocurre en el momento del spawn y lee `$DSH_HOME/research-team-settings.json` directamente antes de recurrir al almacén en proceso, así que una sesión abierta antes de que la página de Plugins se hubiera guardado alguna vez sigue resolviendo las rutas configuradas. El equipo se limita a los ocho roles estándar: `spawn_teammate_with_model` acepta un rol (o un nombre igual a ese rol), rechaza cualquier otro nombre, y solo el rol elige la ruta. Asigna por su cuenta el alias de cada miembro (`builder-1`, `builder-2`, …) y rechaza a un segundo miembro activo del mismo rol. Cuando el perfil activo no tiene ruta para ese rol, el compañero hereda la ruta del Lead, y el resultado de la herramienta lleva una nota `diagnostics` que lo indica. El Lead puede llamar a `research_team_routes` para leer la tabla configurada en lugar de adivinar nombres de proveedor y modelo. Un reemplazo iniciado por `research_team_member op=reset` usa la misma ruta para el rol; su alias se genera de modo que cada nuevo hijo cumpla la regla de nombres permanentes del host.

Niveles de capacidad sugeridos, como punto de partida y no como regla:

| Rol | Nivel sugerido | Por qué |
| --- | --- | --- |
| `designer` | El más alto | Un error de diseño invalida todas las ejecuciones |
| `advisor` | El más alto, de una familia distinta a la del designer | La crítica independiente necesita una perspectiva distinta |
| `builder` | Alto | Corrección del código y contexto largo |
| `reviewer` | Alto, de una familia distinta a la de builder y runner | La auditoría de evidencia necesita su propia lente |
| `researcher` | Medio-alto | Criterio sobre líneas base y SOTA |
| `writer` | Medio | Redacción organizada a partir de evidencia verificada |
| `data` | Medio-bajo | Adquisición procedimental con herramientas |
| `runner` | Medio-bajo | Fiabilidad de herramientas más que razonamiento profundo |

La lista completa de perfiles se guarda en conjunto, así que cambiar de perfil no descarta las ediciones hechas en otro. La página valida los nombres antes de guardar y muestra el texto de error del servidor cuando se rechaza un guardado.

El nombre de la fila importa: `research-team-settings` debe permanecer en la **raíz del paquete** `dsh-research-team-preset`. El escáner de módulos de cliente de DSH solo descubre `dsh.client` en filas que son exactamente la raíz del paquete; un nombre con subruta inicia el plugin host pero nunca carga la página.

### Dónde se guardan los ajustes

```text
$DSH_HOME/research-team-settings.json
```

```json
{
  "version": 2,
  "activeProfileId": "default",
  "profiles": [
    {
      "id": "default",
      "name": "Default profile",
      "roles": {
        "advisor": { "provider": "example-provider", "model": "example-model", "reasoningEffort": "high" },
        "designer": { "provider": "", "model": "", "reasoningEffort": "" },
        "researcher": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    },
    {
      "id": "p-example",
      "name": "Experimento rápido",
      "roles": {
        "advisor": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    }
  ]
}
```

- `activeProfileId` indica el perfil que usará el siguiente compañero de equipo. El servidor recurre al primer perfil si falta o es desconocido.
- Un archivo heredado (`{ "roles": { ... } }` o un mapa de roles sin envoltorio) se migra en memoria a un único perfil llamado `Default profile`; el archivo se reescribe con la forma de perfiles en el siguiente guardado. Un `POST { "roles": ... }` heredado actualiza solo el perfil activo, así que los scripts antiguos no pueden eliminar los demás perfiles.
- El archivo JSON es la fuente de verdad. El plugin host lo carga al arrancar; `getSettings()` y `modelForRole()` se refrescan desde él, de modo que la página y el siguiente compañero de equipo ven los valores más recientes.
- Un archivo ausente o temporalmente ilegible conserva la última instantánea buena en memoria en lugar de borrarla.
- El archivo de ajustes **no** está en este repositorio. Haz una copia de seguridad por separado. Es por `DSH_HOME`, no por perfil.
- No se almacenan credenciales; solo nombres de perfil y cadenas de proveedor/modelo/esfuerzo.
- Los ajustes guardados se aplican sin reiniciar DSH: el almacén vuelve a leer el archivo y el siguiente spawn resuelve el perfil activo. Cambiar el código de este plugin sí necesita un reinicio de DSH, porque la mitad host registra una ruta WebSocket/HTTP y una ranura de la página de Plugins a nivel host.
- La versión 0.1.0 corrige un error del cargador de compilaciones anteriores: el archivo envuelve los roles bajo `"roles"`, y el cargador antiguo pasaba el objeto completo al normalizador de roles, produciendo ajustes totalmente vacíos tras reiniciar. El cargador actual desenvuelve `"roles"`, migra los archivos antiguos y admite un mapa de roles sin envoltorio por compatibilidad.

## Referencia de configuración

| Ajuste | Ubicación | Notas |
| --- | --- | --- |
| Id de preset | `cordis.patch.yml` | `research-lite` o `research-team`; elige uno al crear una sesión. Los compañeros de equipo heredan `research-team`; el Research Mode usa subagentes temporales |
| Prompt | `prompt/` | Núcleo compartido en inglés que `plugin/prompt.js` monta como persona del preset, más la sección de rol por agente inyectada desde `prompt/roles/`; `plugin/roles.js` también sirve los briefs como skills integrados para una recarga manual |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | Establece `false` para eliminar `spawn_teammate_with_model`, `research_team_member` y su envoltorio de servicio |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | Proveedores de subagente que usa la herramienta de spawn modelada; valores predeterminados `spawn` / `fork` |
| Fila `research-team-settings` | `cordis.patch.yml` | Fila host de nivel superior; mantén el nombre en la raíz del paquete |
| Fila `dsh-research-team-panel` | `cordis.patch.yml` | Fila host de nivel superior del módulo de la barra lateral de investigación; se monta por nombre de paquete |
| Perfiles de modelo del equipo | `$DSH_HOME/research-team-settings.json` | Perfiles con nombre; el perfil activo aporta provider/model/reasoningEffort para los ocho roles predeterminados |

## Cómo funciona

`cordis.patch.yml` declara dos presets, `research-team` y `research-lite`, con la fila de ajustes de nivel superior. `research-team` incluye la fila de prompt, la fila de briefs de rol, las filas de herramientas y el submódulo modeled-teammates. La fila de prompt monta `prompt/core.md` para todos los miembros y añade el brief del rol de cada agente; la fila de briefs de rol sigue sirviendo `research-role-lead` y los ocho briefs especializados como skills integrados para una recarga manual. El preset también monta `@deepseek-ai/dsh-tool-subagent-control` y `@deepseek-ai/dsh-tool-agent-team`: el perfil aporta los servicios de subagente y de agent-team, no los paquetes de herramientas, así que `list_agents`, `send_message`, `wait_agent`, `interrupt_agent` y `team_task_*` solo existen cuando el preset los declara. Un compañero de equipo lanzado hereda este preset en lugar de montar un segundo, y la herramienta de spawn rechaza a un compañero como llamador, así que solo el Lead puede crear compañeros.
- **Registro de coordinación**: `plugin/index.js` registra una sección de registro en inglés (`plugin:dsh-research-team-worklog`) en el ámbito del preset y proporciona `research_project` para resolver la raíz del proyecto actual.
- **Enrutamiento por rol y ciclo de vida de los miembros**: `plugin/modeled-teammates.js` envuelve `subagents.startActivation` con `AsyncLocalStorage` e inyecta `agentOptions` solo para un spawn modelado, incluido un reemplazo de `research_team_member op=reset`. Resuelve la ruta desde `plugin/settings-file.js` (el JSON de ajustes, leído en el momento del spawn) y recurre al almacén en proceso, así que un submódulo del preset nunca depende de que la fila de ajustes de nivel superior haya llenado antes ese almacén. `research_team_member` archiva mediante `workspaceRegistry.archiveSession(id, { stopActivity: true })`, restaura mediante `unarchiveSession` y registra cada cambio de ciclo de vida como una fila que solo se añade en `.research/team/members.jsonl`; el plantel del panel omite las filas archivadas. El paquete oficial Agent Teams no se modifica. Cordis devuelve un proxy rastreable para los servicios, así que el envoltorio comprueba su propio descriptor de propiedad en lugar de la identidad del método.
- **Ajustes**: `settings/index.js` carga y guarda el archivo JSON de perfiles y sirve `GET/POST /api/dsh-research-team-settings`; `client/index.js` registra el editor de perfiles de la página de Plugins mediante `plugins.row.config`.
- **Actualización**: `plugin/settings-store.js` mantiene la instantánea en memoria, resuelve el perfil activo en cada lectura y spawn, y conserva la última instantánea buena si una lectura falla.

## Solución de problemas

### Los ajustes parecen restablecerse después de reiniciar

La versión 0.1.0 corrige la causa conocida: el cargador antiguo pasaba todo el objeto `{ roles: ... }` al normalizador de roles y producía ajustes totalmente vacíos. Actualiza a 0.1.0 o posterior, reinicia DSH y comprueba que:

- `$DSH_HOME/research-team-settings.json` existe y contiene los perfiles guardados;
- los archivos antiguos `{ "roles": ... }` se muestran como un único perfil `Default profile` y se reescriben con la forma de perfiles en el siguiente guardado;
- la fila `research-team-settings` se llama exactamente `dsh-research-team-preset`;
- el host actual ejecuta esta copia de trabajo, no una copia instalada obsoleta.

### Cada compañero se ejecuta con el modelo del Lead

Mira la salida del spawn que aparece sobre el primer mensaje del miembro. Muestra `requested=<provider>/<model> effort=<effort>` cuando se aplicó una ruta configurada o explícita, y `requested=inherit (Lead route)` con una línea `note:` cuando ninguna ruta coincidió. Una `note:` que nombra un rol significa que ese rol no tiene provider/model en el perfil activo.

Otras dos causas no tienen que ver con el archivo de ajustes:

- el Lead usó una herramienta de delegación simple en lugar de `spawn_teammate_with_model`, que omite la ruta por rol. La persona del preset indica al Lead que no pase ningún `model` a la herramienta modelada y que nunca recurra a otra cosa porque dude sobre los nombres;
- la fila de ajustes se guardó bajo un `DSH_HOME` distinto del que lee el host en ejecución. Compara la línea `settings file:` que imprime `research_team_routes` con `echo $DSH_HOME`.

### La página de ajustes no aparece en Plugins

- La fila debe ser la raíz del paquete, no `dsh-research-team-preset/settings`.
- La parte cliente necesita un reinicio de DSH y una recarga del navegador después de la instalación.
- Comprueba que el bundle está habilitado en el perfil.

### Faltan las herramientas de equipo

Habilita [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) en el mismo perfil y reinicia. El instalador no lo solicita.

### Falta un elemento de trabajo en la barra lateral

El panel de Investigación lee los elementos de trabajo de `.research/worklog/items/`. Registra o actualiza un elemento con `research_worklog`; el panel lo recoge en menos de cinco segundos.

### `spawn_teammate_with_model` no está disponible

El submódulo envuelve un servicio interno de subagentes. Una actualización de DSH puede cambiar la forma de la activación. Revisa el texto del fallo; si el envoltorio no se puede instalar, establece `research-modeled-teammates.enabled: false`, reinicia y usa la herramienta de delegación del perfil.

### El preset no aparece en la lista

Confirma que el bundle está instalado y habilitado, reinicia DSH y abre una sesión nueva. Las declaraciones de preset se cargan al arrancar.

### `research_project` no puede resolver el espacio de trabajo

Abre el directorio de trabajo como proyecto/espacio de trabajo de DSH en la GUI o pasa un proyecto conocido; la herramienta no adivina.

## Limitaciones conocidas

- El enrutamiento de modelos por rol es un envoltorio de servicio interno, no una extensión oficial de Agent Teams. Las actualizaciones de DSH pueden romperlo; el respaldo está documentado arriba.
- Las dependencias a nivel de perfil no se instalan ni se habilitan automáticamente. Este repositorio las documenta pero no las gestiona.
- Los perfiles de modelo del equipo viven en un archivo JSON independiente bajo `$DSH_HOME`; no forman parte de la exportación/copia de seguridad estándar de la configuración de DSH. Copia el archivo si cambias de máquina.
- El menú de modelos es un `<select>` nativo con grupos de proveedores, no un selector personalizado con búsqueda.
- El modo no genera automáticamente ocho compañeros de equipo al iniciar la sesión. El Lead crea los roles según lo requiera la tarea.
- El modo nunca inicializa un repositorio dentro de un repositorio existente, y nunca hace commit del andamiaje del repositorio por su cuenta.
- Los miembros pueden usar una capa de subagente; la delegación más profunda está deshabilitada intencionalmente.

## Licencia

MIT. Consulta [LICENSE](../LICENSE).

## Agradecimientos

Construido sobre [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) y [Cordis](https://github.com/cordiverse/cordis). El preset registra su trabajo en el worklog del proyecto; las herramientas de equipo vienen del bundle de perfil oficial Agent Teams. Gracias a los autores de los plugins y a todos los que prueban el modo en proyectos de investigación reales.

Las notas de contribución y desarrollo interno están en [DEVELOPMENT.md](../DEVELOPMENT.md).
