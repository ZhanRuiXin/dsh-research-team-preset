# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.4.x](https://img.shields.io/badge/DSH-0.4.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**Un preset d'agent DSH qui transforme une session en une petite équipe de recherche coordonnée.**

**Version 0.6.3** · **Mise à jour 2026-12-30**

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <strong>Français</strong> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## Aperçu

Research Team Mode est un preset d'agent DSH pour mener une recherche de bout en bout en équipe plutôt que dans un seul chat. Le Lead planifie le travail, tient le worklog (un store JSON sous `.research/worklog/`, avec un élément par unité de travail, gated ou interne), répartit le travail, intègre les résultats et communique avec l'utilisateur. Huit spécialistes par défaut couvrent la revue consultative, la littérature et les preuves, l'acquisition de données, la conception d'expériences, le code, les exécutions, la revue indépendante et la rédaction de l'article.

Le mode est conçu pour des recherches qui s'étalent sur des jours ou des semaines, exigent des preuves traçables et bénéficient de frontières de rôles claires. Ce n'est pas un mode de questions-réponses en un seul échange : le Lead ne crée que les rôles dont une tâche a réellement besoin.

Le preset dispose d'un cœur partagé pour toute l'équipe. `prompt/core.md` contient la discipline commune et il est monté par `plugin/prompt.js` ; la même ligne ajoute le brief propre au rôle de chaque agent depuis `prompt/roles/`, de sorte que le Lead reçoit le brief du Lead et qu'un équipier reçoit le brief enregistré par `spawn_teammate_with_model`. Les briefs restent disponibles comme skills `research-role-<role>` via `plugin/roles.js` pour un rechargement manuel. Chaque membre exécute le même preset avec le même préfixe partagé cachable, tout en ne portant que les règles dont il a besoin.

**Research Mode (`research-lite`).** Le même paquet déclare aussi un préréglage pour mener une recherche de bout en bout de manière indépendante. L’agent principal conserve l’onglet Research, le worklog, les preuves, la conception, les cartes d’architecture, l’admission des expériences et les outils de littérature ; il couvre directement la revue de littérature, l’acquisition des données, la conception, la mise en œuvre, les expériences, la vérification et la rédaction de l’article, et peut lancer des sous-agents temporaires pour des tâches bien délimitées. Choisissez **Research Mode** à la création d’une session.

## En bref

| | |
| --- | --- |
| **Rôles par défaut** | 8 : advisor, designer, researcher, data, builder, runner, reviewer, writer |
| **Flux** | Par portes : chaque unité de travail est un élément de travail ; le registre JSON est le seul état, avec un journal de progression en anglais en ajout seul ; création, prise en charge, exécution, rapport, revue, acceptation par l'utilisateur |
| **Achèvement** | Un élément gated s'arrête à `in_review` et seul l'utilisateur le clôture ; une étape interne est clôturée par son responsable |
| **Routage des modèles** | Provider, model et effort de raisonnement par rôle, depuis un formulaire de réglages de la page Plugins |
| **Git** | Initialisé par l'agent au début du travail substantiel ; branches pour les changements destructifs ; fusion après acceptation seulement |
| **Worklog** | Store JSON sous `.research/worklog/` plus un `PROGRESS.md` en ajout seul ; aucune vue markdown générée ; la reprise lit `research_state` en premier ; chaque tour s'ouvre aussi sur un court rappel du registre : éléments ouverts, cartes actives et exécutions inachevées |
| **Continuité** | Un store par projet, à sa racine ; une session reprise appelle `research_state` et lit le seul élément dont elle a besoin ; le store et git portent l'état d'une session à l'autre |
| **Runtime** | PTC (`run_code` + SDK généré), une couche de sous-agent par membre |

## À qui s'adresse ce mode

- Projets de recherche qui combinent revue de littérature, implémentation, expériences et production d'article.
- Équipes qui ont besoin d'une piste de preuves reliant chaque affirmation à une source, un enregistrement d'exécution ou un journal.
- Utilisateurs qui préfèrent un conseiller et un relecteur indépendant à un agent généraliste.
- Travaux où la décision finale d'acceptation doit revenir à l'utilisateur, et non à l'agent.

**Pas pour :** les questions factuelles rapides, les modifications d'un seul fichier ou les tâches où une réponse en un seul échange suffit. Le mode demande au Lead de répondre directement aux questions simples et de mobiliser l'équipe uniquement pour une recherche substantielle.

## Comment le Lead vous parle

Les réponses du Lead relèvent de la communication scientifique, pas d'un fil d'état : d'abord l'affirmation ou le résultat avec les preuves qui le soutiennent (run id, jeu de données, métrique avec incertitude et taille d'échantillon, source), puis ce qui reste incertain, puis ce que vous devez décider. Chaque énoncé est étiqueté fait observé, inférence, hypothèse ou question ouverte, et la méthode est expliquée assez loin pour que vous puissiez suivre et continuer à apprendre.

La mécanique interne reste interne. Les passations entre agents, les nouvelles tentatives, les erreurs d'outils, la tenue du worklog et ce que l'équipe a appris en travaillant ne sont pas transmis, sauf s'ils changent la lecture d'un résultat ou bloquent une décision. Les rapports des membres sont traduits en affirmation, preuve et limites plutôt que collés.

La répartition est explicite : vous fixez la direction scientifique et jugez les preuves, l'équipe porte la charge de la recherche, de l'implémentation, de l'expérimentation et de la vérification.

Vos questions sont le contrat de ce tour. Si vous demandez un panorama, une liste d’extensions ou une décision, la réponse livre cela ; un programme de recherche, une porte ou un critère d’arrêt s’y ajoute et ne le remplace jamais. La réponse parcourt vos questions dans l’ordre, répond à chacune avec sa preuve et le fichier où se trouve le détail, et dit clairement si l’une ne peut pas encore être traitée.

Un tour long n’est pas un tour silencieux. Si l’équipe travaille depuis plus d’une dizaine de minutes, le Lead envoie une brève réponse intermédiaire : ce qui est établi, ce qui est encore en cours de collecte et quand viendra la prochaine réponse, pour que vous puissiez infléchir avant que le calcul soit dépensé.

Un résultat négatif antérieur contraint la méthode, les données et le budget qui l’ont produit, pas l’idée. Avant de fermer une direction, on formule sa version la plus forte et on montre qu’elle échoue ; chaque « on ne peut pas l’affirmer » s’accompagne de la version qui pourrait l’être et de la preuve qui la mériterait.

## Prérequis

Research Team Mode est un **bundle DSH au niveau du profil**. Le bundle n'installe ni n'active les bundles de profil qu'il utilise ; l'installateur de paquets de DSH gère les dépendances npm, pas les bundles de fonctionnalités. Activez d'abord les dépendances dans le même profil.

| Capacité | Fourni par | Remarques |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.4.x` | Développé contre `0.4.1-alpha.1` ; d'autres versions peuvent fonctionner mais ne sont pas garanties |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | Partage le graphe de tâches et la coordination des changements sur toute une arborescence de sous-agents ; les équipiers sont des enfants sous-agents continuables, et le preset consigne le travail dans son propre worklog. Les sessions en Research Team Mode activent la collaboration d'équipe, y compris les espaces de travail plus anciens, si bien que la bascule `Collaboration entre agents` n'a pas à être réglée à la main ; le Research Mode ne l’active pas et n'a pas besoin de ce paquet. |
| Runtime PTC | [`@deepseek-ai/dsh-tool-registry-ptc`](https://github.com/deepseek-ai/deepseek-harness) et [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | Fait partie de la base DSH ; active `run_code` |
| Parité avec Agent Mode | [`@deepseek-ai/dsh-tool-cua`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-cordis`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-document`](https://github.com/deepseek-ai/deepseek-harness) | Research Mode et Research Team Mode montent tous deux les outils officiels d'Agent Mode : `cua` (`tools.cua` en PTC), `cordis_inspect`, les outils Office `document_render`, `document_convert` et `document_recalculate`, le répertoire intégré de skills DSH via `skill-filesystem`, et la découverte de modèles du subagent. CUA exige la capacité native Computer Use de l'hôte ; sans elle, la ligne officielle retire l'outil et sa skill. DSH 0.4.1 conserve Agent Mode comme unique mode natif visible, tandis que Research Mode et Research Team Mode restent des presets de bundle distincts. |

**Intégrations facultatives.** Ces plugins sont écrits par d’autres auteurs. Le preset fonctionne sans eux et n’en installe aucun ; ajoutez-en un seulement pour relier l’équipe à lui :

- **Zotero** (`dsh-zotero`) — les outils de la bibliothèque partagée (`zotero_*`) et le chemin d’import paper-fetch. Sans lui, le travail bibliographique passe par Semantic Scholar, arXiv et le web, et la table de preuves continue d’enregistrer l’affirmation, la source et la localisation.
- **Mnemon** (`dsh-mnemon`) — des notes durables entre sessions (`mnemon_*`). Sans lui, le worklog et `CHANGELOG.md` assurent la continuité.

Si une dépendance manque, le mode peut tout de même se charger partiellement, mais les outils d'équipe ou la page de réglages seront indisponibles. Le gestionnaire de plugins ne propose pas ces bundles et ne les lie pas automatiquement.

## Installation

Ce preset est livré comme bundle DSH et publié sur npm sous le nom `dsh-research-team-preset`.

### Installer depuis la page Plugins de DSH

1. **Activez les bundles requis** dans le profil cible : Agent Teams [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness). Les intégrations facultatives ci-dessus peuvent être ajoutées maintenant ou plus tard.
2. Ouvrez **Réglages → Plugins** et cliquez sur **Ajouter**.
3. Collez la source d’installation : `dsh-research-team-preset@0.6.3` pour le paquet npm, `github:ZhanRuiXin/dsh-research-team-preset#v0.6.3` pour épingler la source, ou `link:/absolute/path/to/dsh-research-team-preset` pour un checkout local.
4. **Redémarrez DSH.** Les lignes de preset et la moitié client du bundle se chargent au démarrage.
5. **Vérifiez que le bundle est activé** dans le même profil, puis **ouvrez une nouvelle session** et choisissez **Research Mode** ou **Research Team Mode** dans le sélecteur de mode.

### Installer depuis la ligne de commande

```text
dsh plugin add dsh-research-team-preset@0.6.3
```

Pour épingler la source plutôt que le registre :

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.6.3
```

> Le mode est un bundle au niveau du profil : l’installer dans un profil ne l’active pas dans un autre. Répétez l’installation et les prérequis pour chaque profil.

## Premier lancement

Demandez au Lead de vérifier l'environnement et le worklog avant de commencer le vrai travail :

```text
list_agents                    # create only the roles the task needs
research_project               # resolve the current project root
research_workspace_init        # seed .research/worklog/ JSON, no views
```

Une première tâche typique :

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_worklog (gated item at a user gate, internal item otherwise) -> send_message
Members: research_worklog op=claim -> work -> op=gate with checklist evidence and base..head -> send_message
Reviewer: independent PASS/FAIL with evidence through research_worklog op=update
Lead: summarize -> a gated item goes to user acceptance (done, set by the user); internal steps close on their own
```

## Équipe par défaut

| Rôle | Responsabilité |
| --- | --- |
| `advisor` | Évaluation indépendante de la direction, du cadrage, des affirmations centrales, de la suffisance des preuves et de la stratégie de l'article, ainsi qu'un portefeuille classé d'idées candidates et de cadrages d'innovation lorsque le Lead en demande un. La revue est constructive par défaut : ce qui tient, les quelques problèmes qui menacent le résultat, la plus petite réparation ou une alternative concrète pour chacun, puis proceed / revise / stop. Uniquement un avis, pas une porte |
| `researcher` | Recherche bibliographique, acquisition, lecture attentive, extraction de preuves et table de preuves affirmation → source → emplacement. Interroge d'abord la bibliothèque Zotero partagée, importe l'article complet en version de référence avec son PDF lorsqu'un travail manque, dédoublonne par DOI/titre et partage les références `zotero://` avec l'équipe |
| `data` | Acquisition de jeux de données et de poids de modèles externes, avec disponibilité de la source et statut de licence/accès, outillage de téléchargement gérant reprise et limites de débit, vérification d'intégrité par rapport aux hachages de l'éditeur, décompression, contrat de manifeste, petit échantillon validé et registre disque ; ne rédige pas de code d'entraînement et ne modifie pas le protocole d'évaluation |
| `designer` | Possède le document de conception de l'expérience : questions et hypothèses, protocole et contrôles, baselines, ablations, métriques et plan statistique, budget de calcul, et contrôle des changements de conception pendant que des exécutions sont en cours ; ne rédige pas de code de production et ne lance pas d'expériences |
| `builder` | Code, configuration, pipelines de données, tests et points d'entrée reproductibles ; pas de longues exécutions d'entraînement |
| `runner` | Lancer et suivre l'entraînement/l'évaluation ; consigner les run ids, configurations, graines, métriques, journaux, checkpoints et chemins d'artefacts |
| `reviewer` | Vérification indépendante des notes de littérature, du code, des résultats et des affirmations/citations de l'article ; PASS/FAIL avec preuves bloquantes |
| `writer` | Brouillon d'article LaTeX : prose, sections, tableaux, légendes, citations et code de figures ; ne lance pas d'expériences et ne modifie ni le code ni les modèles |

Le Lead est responsable de la clarification de l'objectif, de la décomposition, de la gestion du registre, de la répartition, de l'intégration, des synthèses, de l'assemblage final des livrables et de la livraison. Chaque brief de rôle nomme les outils que ce rôle exécute et signale ceux qui sont en lecture seule, et le brief du researcher fait de la recherche dans la bibliothèque, du classement de la liste de lecture et de la capture de preuves des comportements par défaut qui font partie du travail plutôt que des demandes explicites. Les membres peuvent utiliser une couche de sous-agent pour une sous-tâche délimitée ; ils ne peuvent pas créer d'équipiers. Le Lead garde son propre usage des outils léger, préfère une courte mise à jour à l'utilisateur plutôt qu'un nouvel appel routinier, et laisse le travail d'approfondissement au membre concerné. La délégation est la règle : le Lead associe chaque flux de travail à son rôle avant de commencer, ne garde pour lui que l'intégration et le canal utilisateur, et rend une étape spécialisée à son propriétaire dès qu'il remarque qu'il l'exécute lui-même. Seule une petite tâche à flux unique fait exception ; une tâche importante revient à son rôle. Le Lead laisse l'élément d'un membre non revendiqué pour son propriétaire, utilise `research_team_member op=reset` pour confier une nouvelle phase — ou l'élément d'un membre mort — à un nouveau membre du même rôle avec une passation de worklog autonome, et nomme la répartition dans sa première mise à jour pour que l'utilisateur puisse infléchir avant que le calcul soit dépensé.

**Changer un membre.** DSH ne peut pas supprimer un équipier : c'est une session enfant durable du Lead, et l'hôte réserve son nom dans le catalogue de subagents du Lead pendant toute la durée de vie de cette session ; aucun outil ni API de l'hôte ne supprime la ligne du catalogue ni ne libère le nom. Le preset offre le cycle de vie que DSH prend en charge via `research_team_member`, que seul le Lead peut appeler. Chaque rôle a au plus un membre actif : le premier équipier que le Lead crée pour un rôle reçoit l'alias `builder-1`, et les créations ultérieures reçoivent `builder-2`, `builder-3`, … ; le Lead transmet le rôle, pas un nom personnalisé, et s'adresse au membre par l'alias renvoyé, tandis que le propriétaire du worklog reste le rôle. `op=list` affiche les membres actifs et archivés. `op=archive` interrompt le membre, l'écrit dans l'archive durable du workspace pour qu'il ne puisse plus exécuter de tour, et le masque dans le panneau ; l'hôte le liste toujours dans `list_agents` comme inactive, et son nom reste réservé. `op=restore` annule l'archivage d'un membre et rétablit sa conversation précédente, mais refuse tant qu'un autre membre actif du même rôle existe. `op=reset` remplace un membre par un nouveau membre du même rôle sous l'alias suivant et avec un contexte vide, le brief de rôle injecté et la route du rôle appliquée, puis archive l'ancien enfant. Il couvre deux cas : le membre a perdu le contexte nécessaire à son rôle, ou une phase s'est terminée et la prochaine affectation ne partage aucun fait avec l'ancienne session (une nouvelle conception qui n'hérite pas des anciennes hypothèses, une nouvelle ligne d'expérience, un nouveau livrable ou objet de revue). Avant une réinitialisation à une frontière de phase, vérifiez que l'élément de worklog contient l'état, les preuves et l'étape suivante dont un successeur a besoin ; passez `item` avec l'identifiant du worklog pour que la première tâche soit générée à partir de cet élément, `trigger` (`phase-boundary`, `context-pressure`, `session-recovery` ou `other`) pour que la ligne d'archive consigne le motif, et toute contrainte supplémentaire dans `prompt` (requis sauf si `item` est fourni). Adressez le remplaçant par l'alias renvoyé, tandis que son propriétaire de worklog reste le rôle. Ne réinitialisez pas un membre qui détient encore un état non consigné, des modifications non commitées ou une exécution en cours, et ne réinitialisez pas pour une boucle de révision ou de revue en cours ni pour un reliquat d'un ou deux tours ; l'expiration du cache seule n'est pas une raison. Le remplaçant démarre avant que l'ancien membre soit archivé, donc un spawn raté laisse l'équipe intacte ; si l'archivage lui-même échoue ensuite, le résultat porte un avertissement et l'ancien membre peut être archivé de nouveau. Pour suspendre un membre en cours sans le retirer, utilisez `interrupt_agent`.

![Comment le Lead fait circuler le travail dans l'équipe](images/lead-flow-en.png)

*Le Lead route les attributions vers les huit rôles spécialisés ; chaque rôle renvoie un artefact au plan, aux exécutions, aux preuves et au brouillon partagés que le Lead intègre.*

### Bibliothèque Zotero partagée

La bibliothèque partagée est aussi accessible via l'outil `research_zotero` du preset, qui parle directement à l'API locale de Zotero : les lectures ne demandent aucune clé, la première écriture demande à Zotero une clé d'API locale que l'utilisateur peut mémoriser avec « Always Allow » (le preset la stocke dans le magasin d'identifiants de l'hôte, avec un repli sur `~/.dsh/research-team/zotero-key.json` lorsque le profil ne compose aucun service d'identifiants, afin que les écritures ultérieures et les redémarrages de DSH la réutilisent au lieu de la redemander, et les premières écritures parallèles se joignent à une seule demande d'autorisation), et chaque changement est ajouté à `.research/library-log.jsonl`. Il couvre tout le cycle de vie d'une entrée — `search` avec limite/offset et portée par étiquette ou collection, `create`, `update`, les étiquettes et l'appartenance aux collections, les notes enfants (`note`, `noteUpdate`, `noteDelete`) — plus ce dont un import a besoin : `attach` exécute le téléversement en trois phases de Zotero qui place le PDF d'un article dans la bibliothèque, `export` renvoie du BibTeX, BibLaTeX, RIS ou CSL JSON, `annotations`, `fulltext` et `file` lisent les surlignages, le texte indexé et le chemin d'un PDF, `fields` liste les champs valides d'un type d'entrée, et le renommage/déplacement/suppression de collection, les recherches enregistrées et la corbeille (`delete`/`restore`) gèrent le reste. Les modifications d'étiquettes et de collections lisent-fusionnent-écrivent sous la version de l'entrée, de sorte qu'une modification concurrente échoue au lieu d'écraser ; les opérations destructives exigent `confirm: true` et ne déplacent les objets que vers la corbeille. Les outils d'écriture `zotero_*` de l'hôte conservent leur carte de plan par changement, utilisez-les lorsque l'utilisateur veut examiner chaque changement.

Le researcher considère la bibliothèque Zotero de l'utilisateur comme la source bibliographique partagée de l'équipe. Il interroge d'abord les collections et les entrées existantes avant le web ouvert, réutilise les PDF joints et les passages annotés, et n'importe un article manquant que dans sa version de référence, avec le PDF joint et classé dans une collection de projet. Les imports passent par `research_zotero` par défaut, de sorte que l'équipe demande la clé d'API locale une seule fois au lieu d'une carte de plan par écriture ; les outils d'écriture `zotero_*` de l'hôte restent réservés au cas où l'utilisateur demande à examiner chaque changement. Les imports dédoublonnent par DOI et titre, laissent intactes les étiquettes et collections de l'utilisateur, et consignent la référence d'entrée `zotero://` dans la table de preuves et dans les preuves de l'élément, afin que chaque équipier lise le même article et que le reviewer puisse vérifier les mêmes pages. Lorsque le texte intégral est derrière un paywall ou qu'il n'existe que des métadonnées, le researcher consigne le lien et marque la preuve comme metadata-only au lieu d'importer un substitut.

### Revue consultative

L'advisor est un co-penseur scientifique, pas un gardien. Il nomme d'abord ce qui tient dans le plan et pourquoi, puis au plus trois problèmes classés selon la menace qu'ils font peser sur le résultat, chacun rattaché à une étape, une affirmation ou un chiffre précis. Chaque problème arrive avec la plus petite réparation qui rendrait le plan acceptable, ou une alternative concrète avec son compromis ; un refus sec n'est pas une revue. Il distingue « cela ne peut pas répondre à la question » de « cela fonctionne mais c'est plus faible ou plus coûteux », énonce la condition sous laquelle le plan devient acceptable et termine par proceed, revise avec les changements requis, ou stop avec la direction à prendre à la place. Il juge selon la norme à laquelle le projet s'est réellement engagé et la nomme, au lieu de supposer la plus exigeante : un plan solide pour son objectif déclaré n'est pas un échec parce qu'une affirmation plus forte demanderait plus de preuves, et un objectif erroné est remonté à part comme décision de périmètre pour vous. Quand la preuve nécessaire pour juger manque, il nomme le test ou la source le moins coûteux qui trancherait. Un plan solide reçoit un soutien clair plutôt que des objections fabriquées, et un stop porte toujours une direction de remplacement. Cela reste un avis : le Lead décide et le reviewer reste la porte indépendante PASS/FAIL.

Chaque consultation est préparée par le Lead au lieu de transmettre la conversation. Le Lead traduit la question de l'utilisateur en la décision que l'advisor doit trancher, avec la thèse ou le plan en cause, les preuves actuelles et leur portée, les options sur la table, les contraintes et ce que l'utilisateur attend de la réponse ; une question vague ou surchargée est d'abord affinée, et le message brut de l'utilisateur comme l'historique interne de l'équipe ne sont pas transmis. L'advisor est consulté une fois par point de décision, non pour confirmer ce que le Lead peut déjà défendre ni pour résumer le travail du Lead, et la réponse parvient à l'utilisateur comme conclusion scientifique et comme la décision qu'elle laisse ouverte, non comme un texte relayé.

Lorsque la tâche a besoin d'un point d'innovation, le Lead envoie un brief d'idéation séparé nommant la lacune, les preuves et leur portée, les contraintes et le budget. L'advisor répond par un petit portefeuille classé d'idées distinctes et testables, chacune portant sa nouveauté par rapport au travail antérieur le plus proche, l'expérience minimale qui la réfuterait, le principal facteur de confusion ou risque, et un coût approximatif. Le Lead choisit l'idée à consigner avec `research_decision` ; le designer possède toujours le protocole formel, et une revue conserve le format proceed / revise / stop.

## Responsabilité de la conception

Le Lead ne rédige pas la conception de l'expérience. Pour les travaux à forte composante de conception, le designer possède un document de conception dans l'espace de travail du projet (`docs/design/<name>.md` ou l'emplacement de conception existant du projet) : la question et les hypothèses, le protocole et les contrôles, les baselines, les ablations, les métriques et le plan statistique, le budget de calcul, ainsi qu'un journal des changements apportés à la conception pendant que des exécutions sont en cours.

Le builder met en œuvre la conception, le runner l'exécute, et le reviewer vérifie à la porte de proposition que la conception permet de répondre à la question, puis à la porte des résultats que l'exécution y correspond. L'advisor donne une lecture scientifique indépendante à la porte de proposition. Le Lead confirme que le document de conception existe et que les apports du researcher et du data sont en place, puis admet ou renvoie l'étape. Pour les travaux menés par l'implémentation, le builder rédige la conception et l'advisor la relit une fois.

Lors d'une porte finale ou à haut risque, le reviewer peut lancer un subagent limité, ponctuel et à contexte neuf, comme seconde vérification indépendante. Le subagent reçoit un paquet de revue autonome et ne doit ni écrire, ni lancer d'expériences, ni déléguer ; son PASS/FAIL est consultatif et le reviewer consigne le verdict. Il n'est pas un équipier, n'apparaît pas dans le panneau d'équipe, et le reviewer revient à sa propre revue si `subagent` ou la profondeur de délégation n'est pas disponible.

## Périmètre d’écriture

Chaque rôle n'écrit qu'à l'intérieur de son propre périmètre. L'advisor et le reviewer n'écrivent rien ; le researcher possède `literature/`, `notes/` et `.research/docs/` ; le data possède `data/`, `manifests/`, les scripts de téléchargement sous `scripts/`, `reports/` et `docs/reports/` ; le designer possède `docs/design/`, `.research/designs/` et `.research/architecture/` ; le builder possède `src/`, `configs/` et `tests/` ; le runner possède `runs/`, `logs/` et `checkpoints/` ; le writer possède `docs/paper/` et `docs/figures/` (les anciens `paper/` et `figures/` restant acceptés pour les projets existants) ; le Lead n'a ni outils de fichier ni outils de commande et consigne son travail d'intégration via le registre. La lecture, la recherche et la note d'annotation sur une carte d'architecture restent ouvertes à tous. `docs/` ne contient que des livrables destinés à l'utilisateur ; l'état interne appartient à `.research/`.

Le périmètre est un contrat plutôt qu'une préférence : une modification qui appartient à un autre rôle est signalée à son propriétaire plutôt qu'écrite par le mauvais membre. L'advisor est lancé en lecture seule parce qu'il ne fait que raisonner ; tout autre rôle, reviewer compris, hérite de l'autorisation sandbox du Lead et conserve les outils de fichier et de commande qui sont refusés au Lead, parce que c'est lui qui fait le travail spécialisé. Une revue ne change rien pour autant : le périmètre d'écriture du reviewer est vide, donc il signale ce qui doit changer au lieu de le changer, et il indique ce qu'il a exécuté et ce que ces commandes ont écrit. Tout équipier qui a réellement besoin d'écrire hors de son périmètre reçoit une exception explicite du Lead, consignée sur la carte avant le début du travail.

Avant qu’un élément de travail passe à in_review, le propriétaire ou le Lead lance `research_scope_check` avec le rôle et soit les chemins modifiés, soit les commits de base et de tête. Une violation se corrige en déplaçant la modification vers son rôle ou en consignant l’exception approuvée par le Lead, jamais en élargissant le périmètre en cours de carte. Un projet peut restreindre ou étendre un périmètre dans `AGENTS.md` ou sur la carte ; pour cette étape la carte fait foi, afin qu’une session ultérieure lise la même règle.

## Admission des expériences

Le calcul se dépense pour une décision, pas pour de l'activité. Avant une exécution au-delà d'un test de fumée trivial, le document de conception ou le worklog consigne la question que l'exécution tranche, l'hypothèse, le résultat attendu et la taille d'effet qui compterait comme preuve, le résultat qui la réfuterait, le critère d'arrêt, la référence à battre, le pilote le moins coûteux et le budget. Une exécution sans cette trace n'est pas admise, et la règle doit pouvoir répondre « arrêter ».

Le pilote d'abord : la plus petite configuration qui peut encore faire échouer l'hypothèse, jugée contre le seuil préenregistré, puis seulement une décision explicite de passer à l'échelle. Si le pilote manque le seuil, la ligne s'arrête, le résultat négatif est consigné et signalé, et l'on n'ajoute ni graines ni variantes pour diluer l'écart. Une seule variable change à la fois, un changement de protocole en cours d'exécution est consigné avec sa raison, et une exécution est aussi bornée par le budget, par la répétition deux fois de la même panne et par une métrique qui a cessé de bouger.

Le Lead admet l'exécution, le runner refuse de la lancer sans la trace préalable et le reviewer vérifie à la porte des résultats que l'exécution a respecté la règle préenregistrée et qu'une décision d'arrêt a été honorée plutôt que contournée.

## Continuité entre sessions

Une session est une conversation, pas le projet : le worklog et git portent le travail, tandis que le chat, l'équipe et les tâches d'arrière-plan ne survivent pas à la session. Avant la première action substantielle dans un projet qui possède déjà un worklog, l'agent appelle `research_state` et lit l'élément qu'il prend avant de planifier ou de dépenser du calcul.

Le worklog vit à la racine du projet renvoyée par `research_project`, pas dans un sous-répertoire de session, de sorte que chaque session du projet partage un seul store. Le store `.research/`, git et la mémoire sont durables ; `.research/worklog/PROGRESS.md` est le récit en ajout seul, et les conversations des équipiers et les tâches d'arrière-plan ne vivent que dans la session. Tout ce qu'une session ultérieure doit savoir est consigné via les outils avant la fin de la session.

Une exécution ou une tâche longue qui dépasse le tour laisse son identifiant de tâche ou de terminal, l'hôte, l'heure de début, la fin attendue et la règle de décision dans les champs `next` et `evidence` de l'élément. À la reprise, l'agent vérifie d'abord qu'elle est toujours vivante ; une exécution orpheline est réconciliée et soumise à l'utilisateur comme adopter, redémarrer ou arrêter, plutôt que relancée en silence. Un élément de travail détenu par une session qui n'existe plus est signalé à l'utilisateur pour réouverture, jamais repris.

## Barre latérale de recherche

<img src="images/panel-en.png" alt="Panneau de recherche avec des données de projet illustratives" width="100%">

*La barre latérale Recherche avec un projet de démonstration neutre : les neuf rôles, les cartes d'architecture groupées par catégorie, des éléments de travail dont un terminé, trois expériences d'exemple et trois entrées de liste de lecture synthétiques.*

Le preset ajoute un onglet Panneau de recherche à la barre latérale droite. Il répond à ce que fait l'équipe maintenant, à ce qui est bloqué et à ce qui vient ensuite : l'objectif du plan, les éléments de travail actifs du store JSON (les terminés se trouvent derrière une bascule `Completed: {count}`), les exécutions avec leur cycle de vie et leur état d'approbation (les terminées se trouvent derrière la même bascule `Completed: {count}`, et seul un dossier sous `runs/` portant un `manifest.json` compte comme une exécution), les cartes d'architecture dans leurs groupes définis par le projet (chaque groupe est une carte bordée avec son nom dans une cellule gauche fixe et ses puces qui s'enroulent vers la droite), et l'équipe en direct. Cliquez sur un élément de travail ou une expérience pour déplier la ligne : un élément ouvre son titre complet, son action suivante, son motif de blocage, ses preuves et sa checklist ; une exécution ouvre sa question, son hypothèse, sa règle de décision, son motif et son calendrier. Un second clic la replie. Une étape interne qui nomme en `parent` l'élément gated qu'elle sert est imbriquée dans cet élément et apparaît lorsque l'élément est déplié ; un élément gated en cours est déplié par défaut. Les étapes imbriquées se comportent comme des lignes de premier niveau — cliquez pour déplier ou replier, plusieurs lignes s'ouvrent à la fois — et elles sont ordonnées selon l'ordre d'exécution probable : en cours d'abord, puis todo, blocked, in review, et les terminées en dernier, l'horodatage le plus ancien d'abord à l'intérieur d'un groupe. L'en-tête `Work items` porte aussi un sélecteur `Blocker decisions` : `Human` vous conserve les nouveaux blocages, `Advisor` les envoie à l'advisor, qui consigne sa réponse avec `research_decision` et l'élément passe à l'étape suivante convenue au lieu de rester bloqué. Une section `Literature` affiche la liste de lecture du projet que l'équipe tient avec `research_literature` : catégories définies par l'agent (travaux connexes, méthodes, modèles, jeux de données …), une carte par clé d'élément Zotero affichant le titre de l'article, et une note markdown dépliée avec des actions `\cite{key}`, insérer dans le champ de saisie et ouvrir dans Zotero. Les sections architecture, éléments de travail, expériences, littérature et équipe se replient depuis leurs en-têtes (un chevron vers le bas lorsqu'elles sont ouvertes, un chevron vers la droite lorsqu'elles sont fermées), mémorisent cet état sur cette machine et défilent dans leur propre carte plus haute, où la molette continue de faire défiler le panneau une fois qu'une liste atteint sa première ou dernière ligne. Chaque catégorie de littérature se replie séparément et démarre repliée, l'ensemble ouvert étant mémorisé sur cette machine, et les lignes d'élément de travail et d'expérience portent un bouton @ qui insère une courte référence dans le champ de saisie du chat. Une nouvelle section `Recent activity` réunit les notes de progression, les décisions, les preuves et les changements d'état des éléments de travail, les plus récents d'abord ; elle se place à côté de `Literature` dans une rangée inférieure à deux colonnes lorsque les deux sections sont ouvertes, et chacune reste repliable séparément.

Les cartes d'architecture sont des diagrammes nœuds-liens stockés en JSON sous `.research/architecture/`, un fichier par carte. L'agent les lit et les met à jour avec l'outil `research_architecture`, afin que le diagramme suive la conception au lieu de dériver dans une diapositive. Le diagramme est disposé pour l'agent : l'enregistrement mesure chaque libellé et place les boîtes avec dagre, en préférant un flux de gauche à droite et en revenant de haut en bas seulement lorsque c'est nettement plus lisible dans la barre latérale, de sorte que rien n'est positionné à la main. Les cartes enregistrées avant l'existence de cette disposition sont disposées de la même manière lorsque le panneau les lit. Comme l'agent ne voit pas l'image rendue, `op=check` audite le résultat numériquement — boîtes qui se chevauchent ou trop proches, boîtes hors du canevas, liens qui se croisent et liens qui traversent une boîte — et `op=arrange` redispose une carte que l'édition ne peut pas sauver. Une carte est rendue comme un canevas React Flow interactif dans le panneau : chaque nœud affiche un badge de type coloré au-dessus de son titre, puis jusqu'à trois lignes de description ; les liens portent leurs libellés ; survoler un nœud affiche son type et son id comme deux badges encadrés au-dessus du résumé ; faire glisser ou panoramiquer le canevas ferme la carte de survol jusqu'à la fin du glissement ; faire glisser un cadre sur des nœuds les sélectionne, et la sélection peut être citée dans la conversation ; tout ce qui mérite d'être conservé est stocké sur la carte comme note que l'agent lit avant de répondre. Un élément de travail peut nommer des cartes d'architecture dans sa liste d'associations `architectures` ; l'élément déplié les affiche comme boutons, et cliquer sur l'un déplie la section architecture et ouvre cette carte. Les descriptions de carte et de nœud sont des résumés limités à 120 caractères ; la carte de survol affiche le résumé complet et les détails plus longs appartiennent aux notes. L'onglet s'enregistre via `dsh-better-sidebar` lorsque ce plugin est installé et retombe sinon sur la barre latérale droite native.

Le panneau est livré comme son propre module sous `panel/`, séparé du formulaire de réglages, de sorte qu'il peut être activé ou désactivé indépendamment. Il apparaît comme onglet de la barre latérale droite dans chaque conversation.

La section équipe liste chaque membre actif de l'équipe en cours, le Lead en premier : nom, rôle, modèle et état du membre (en cours, inactif, en démarrage ou en échec), plus l'élément de travail dont il est propriétaire. Elle lit l'équipe en direct depuis l'arborescence de sous-agents du Lead, c'est donc une vue de l'état d'exécution plutôt qu'un journal ; lorsqu'une session plus ancienne a créé ses équipiers avant que les sous-agents portent des noms, le panneau récupère leurs noms depuis les enregistrements `team/member` de la session au lieu d'afficher des identifiants de session. Elle liste les équipiers propres au preset : les noms de rôle standard, les enfants consignés lorsque `spawn_teammate_with_model` les a démarrés, et les membres d'anciens effectifs. Les membres archivés sont masqués de cette section ; `research_team_member op=list` les signale toujours avec leur motif et le déclencheur enregistré. Les sous-agents créés par d'autres plugins sous le même Lead ne sont pas affichés.

Le designer possède les cartes qui décrivent la méthode et le builder celles qui décrivent l'implémentation, dans les groupes que le projet définit ; l'advisor les lit avant de revoir une décision de conception ou d'implémentation, et le reviewer les vérifie à la porte des résultats. Faites glisser avec le bouton du milieu de la souris pour panoramiquer le canevas, zoomez depuis la barre d'outils, et faites glisser un cadre sur des nœuds pour les sélectionner en vue d'une annotation.
La section expériences liste d'abord toutes les exécutions non terminées — en cours, approuvées mais non démarrées dans une file de lancement visible, en attente d'approbation et planifiées — puis l'historique complet des exécutions terminées (derrière la bascule `Completed: {count}`, avec le total affiché), et indique depuis combien de temps chacune tourne ou combien de temps elle a pris. Chaque exécution suit un cycle de vie explicite (planifiée, en attente d'approbation, approuvée, en cours, terminée, arrêtée, échouée ou rejetée), et l'agent le pilote avec l'outil `research_experiment` : register écrit la règle de décision, les graines et le budget ; start refuse jusqu'à ce que l'utilisateur approuve ou que le mode du projet soit automatique ; finish consigne terminée, arrêtée ou échouée avec un motif. L'en-tête de la section porte une bascule d'approbation (approbation requise / automatique), une exécution en attente d'approbation affiche des boutons approuver et rejeter qui écrivent dans son manifeste, et la liste défile dans sa propre boîte lorsqu'elle grandit.

## Worklog et coordination

Le worklog est le registre. Son état est du JSON sous `.research/worklog/` : `plan.json` et un fichier `items/<id>.json` par élément de travail. Ce sont les outils qui l'écrivent — `research_worklog` (init, list, get, note, progress, update, claim, gate, plan), `research_decision`, `research_evidence`, `research_design`, et `research_state` pour une lecture de l'état complet de l'équipe. `.research/worklog/PROGRESS.md` est le journal de progression en anglais, en ajout seul, écrit par `op=note` ; le JSON fait foi et il n'y a aucun miroir PLAN/INDEX/carte à éditer.

Un élément de travail porte un propriétaire, un statut (`todo`, `in_progress`, `in_review`, `blocked`, `done`, `canceled`), une action suivante, des preuves et des éléments de checklist facultatifs, et un type : étapes internes et livrables gated. Chaque étape interne doit nommer comme `parent` un élément gated existant ; un élément gated est de premier niveau et ne peut pas avoir de parent, donc la hiérarchie compte au plus un niveau. Un élément interne existant sans parent gated valide est refusé jusqu'à ce qu'il soit réparé avec un tel parent ou converti en gated. La prise en charge se fait avec `op=claim`, qui refuse de reprendre un élément détenu par un autre propriétaire. Ajouter une étape ouverte à un élément en `in_review` ramène cet élément à `in_progress`, et un élément `done` ou `canceled` refuse les nouvelles étapes ouvertes, de sorte qu'une revue couvre toujours ses étapes. Les transitions de statut suivent une seule table : `todo -> in_progress -> in_review -> done`, avec `blocked` et `canceled` comme états latéraux ; `blocked` exige un motif, une porte exige au moins une entrée de preuve ou un élément de checklist noté, et chaque transition est conservée dans l'historique de l'élément. À une porte, le propriétaire consigne la checklist avec preuves, le résumé d'exécution et la plage `base..head`, et l'élément passe à `in_review`. Un élément de travail peut porter des livrables : le panneau affiche un bouton par fichier, et un clic l'ouvre dans la barre latérale droite. Enregistrez-les avec `research_worklog` op=update et `deliverables: [{ label, path }]`, où `path` est relatif à la racine du projet (ou utilisez `url` pour un lien http(s)). Le texte, le code source, le Markdown, le HTML, le CSV, les images, le PDF et les fichiers Office s'ouvrent dans un onglet d'aperçu de la barre latérale ; une archive, un fichier média ou un artefact d'exécution binaire, que cet aperçu ne sait pas rendre, est confié à l'application par défaut du système. Le reviewer consigne PASS/FAIL ; `done` reste l'action d'acceptation de l'utilisateur : la barre latérale affiche `Confirm` / `Send back` sur chaque élément `in_review`, et le modèle ne l'écrit jamais.

```text
research_worklog op=init                 # plan.json, no views
research_worklog op=update kind=gated    # a gate that needs the user
research_worklog op=claim                # take it as your role
research_worklog op=gate                 # in_review with evidence
research_state                           # the whole team state in one read
```

Lorsque la collaboration d'équipe est activée, l'hôte injecte aussi sa propre politique Agent Teams, qui nomme `team_task_*` le tableau des tâches partagées. Le registre reste ici : les tâches d'équipe ne servent qu'aux attributions internes sans trace durable, et les portes, preuves, décisions, manifestes d'exécution et l'acceptation utilisateur restent dans `.research/worklog/` et `runs/`. Une tâche d'équipe terminée ne remplace jamais une porte du worklog.

L'arborescence `docs/` est ce que lit l'utilisateur, d'où une règle de nommage unique. La numérotation ne sert qu'aux séries : une série de rapports numérote ses dossiers `001-<slug>` — trois chiffres, ajout seul, jamais renuméroté, sauts autorisés — et consigne numéro, titre, date et id d'élément dans `docs/reports/INDEX.md`. Un design est un seul fichier `docs/design/<design-id>.md`, l'article est `main.tex` avec des sections `NN-<slug>.tex`, une figure partagée est `docs/figures/fig-<slug>.<ext>` ; toute autre figure reste avec son document. Un livrable garde un seul fichier canonique : les formats partagent la racine (`report.md` et `report.docx`), une révision remplace le fichier au lieu d'ajouter `final` ou `v2`, et les noms sont des slugs ASCII alors que le texte suit la langue de l'utilisateur. Chaque chemin est enregistré dans les `deliverables` de l'élément.

La discipline complète vit dans le prompt du preset et dans l'`AGENTS.md` du projet.

## Flux Git

Le mode initialise un suivi durable lorsque le travail substantiel commence, et l'agent juge si une demande est un vrai travail ou une simple question. Dans un espace de travail qui n'est pas déjà dans un dépôt, l'agent appelle `research_workspace_init`, qui amorce `.research/worklog/` avec `plan.json` et exécute `git init`. Il ne crée jamais de dépôt imbriqué et ne commit jamais l'échafaudage.

Les changements destructifs ou risqués se font sur une branche nommée d'après l'étape, par exemple `task/<title>+<id>` (l'id de l'élément de travail, gated ou interne), plutôt que sur la branche par défaut. L'élément enregistre les commits de base et de tête, et le reviewer lit `git diff <base>..<head>` comme base de la revue de code et relance toujours les vérifications d'acceptation.

Une branche n'est fusionnée qu'après l'acceptation de l'élément, puis supprimée. Les artefacts générés (jeux de données, checkpoints, journaux, caches) restent hors du dépôt. Si le projet n'est pas un dépôt git, la revue s'appuie sur un instantané de hachages de fichiers et les preuves consignées sur l'élément.

## Worklog

Un travail qui peut s'étaler sur plusieurs sessions garde un registre petit et borné à côté du code, à la racine du projet. `.research/worklog/plan.json` contient l'objectif, le jalon courant, l'action suivante, les blocages et les décisions datées ; un fichier `items/<id>.json` contient chaque élément de travail. `.research/worklog/PROGRESS.md` ajoute un court récit en anglais, en ajout seul, que l'agent lit pour reprendre, sans dupliquer l'état des éléments.

À la reprise, l'agent appelle `research_state`, puis lit le seul élément qu'il prend, jamais tout le store ; `session_search` est un repli lorsque l'historique de session est disponible, pas le registre. Le journal de progression est borné par la limite de lecture en fin de fichier du lecteur, non par une réécriture de l'historique. Ce sont les outils qui écrivent le store, de sorte qu'aucune session n'a à copier un modèle.

## Profils de modèle d'équipe

La page de réglages conserve plusieurs profils de modèle nommés pour les membres d'équipe par défaut et utilise celui qui est sélectionné pour le prochain spawn.

Ouvrez :

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

La barre de profils en haut de la page :

- **Changer** le profil (liste déroulante `Team profiles`) qu'utilisera le prochain équipier par défaut.
- **New profile** ajoute un profil avec huit lignes de rôle vides.
- **Profile name** renomme le profil sélectionné. Les noms sont obligatoires, uniques et limités à 60 caractères.
- **Delete profile** supprime le profil sélectionné après un second clic de confirmation. Le dernier profil restant ne peut pas être supprimé.

Chaque profil comporte une ligne par membre par défaut :

- **Model** : une liste déroulante contenant les modèles de tous les providers, avec des en-têtes de groupe de providers non cliquables. Sélectionner un modèle définit à la fois le provider et le modèle.
- **Reasoning effort** : une seconde liste déroulante avec les efforts annoncés pour le modèle sélectionné, plus une option de valeur par défaut du modèle.

Un modèle vide signifie « hériter de la route du Lead » ; un effort vide signifie « utiliser la valeur par défaut du modèle ». `spawn_teammate_with_model` lit la valeur par défaut par rôle du profil sélectionné lorsque `model` est omis ; un `model` explicite la remplace. Un équipier dont le rôle n'a aucune route configurée hérite de la route du Lead.

La résolution de route a lieu au moment du spawn et lit directement `$DSH_HOME/research-team-settings.json` avant de se rabattre sur le store en mémoire, de sorte qu'une session ouverte avant que la page Plugins n'ait jamais été enregistrée résout tout de même les routes configurées. L'équipe est limitée aux huit rôles standard : `spawn_teammate_with_model` accepte un rôle (ou un nom égal à ce rôle), refuse tout autre nom, et le rôle seul sélectionne la route. Il attribue lui-même l'alias de chaque membre (`builder-1`, `builder-2`, …) et refuse un second membre actif du même rôle. Lorsque le profil actif n'a pas de route pour ce rôle, l'équipier hérite de la route du Lead et le résultat de l'outil porte une note `diagnostics` qui le dit. Le Lead peut appeler `research_team_routes` pour lire la table configurée au lieu de deviner les noms de provider et de modèle. Un remplaçant démarré par `research_team_member op=reset` utilise la même route pour le rôle ; son alias est généré de sorte que chaque nouvel enfant satisfasse la règle de nom permanent de l'hôte.

Paliers de capacité suggérés, comme point de départ plutôt que comme règle :

| Rôle | Palier suggéré | Pourquoi |
| --- | --- | --- |
| `designer` | Le plus élevé | Une erreur de conception invalide toutes les exécutions |
| `advisor` | Le plus élevé, famille de modèles différente du designer | Une critique indépendante a besoin d'un autre regard |
| `builder` | Élevé | Justesse du code et contexte long |
| `reviewer` | Élevé, famille différente du builder et du runner | L'audit des preuves a besoin de son propre regard |
| `researcher` | Moyen à élevé | Jugement sur les baselines et l'état de l'art |
| `writer` | Moyen | Rédaction structurée à partir de preuves vérifiées |
| `data` | Moyen à faible | Acquisition procédurale avec des outils |
| `runner` | Moyen à faible | Fiabilité des outils plutôt que raisonnement profond |

La liste complète des profils est enregistrée d'un seul bloc, si bien que changer de profil ne perd pas les modifications faites dans un autre. La page valide les noms avant l'enregistrement et affiche le texte d'erreur du serveur lorsqu'un enregistrement est refusé.

Le nom de la ligne est important : `research-team-settings` doit rester à la **racine du paquet** `dsh-research-team-preset`. Le scanner de modules client de DSH ne découvre `dsh.client` que pour les lignes situées exactement à la racine du paquet ; un nom de sous-chemin démarre le plugin hôte mais ne charge jamais la page.

### Où sont stockés les réglages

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
      "name": "Expérience rapide",
      "roles": {
        "advisor": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    }
  ]
}
```

- `activeProfileId` désigne le profil utilisé par le prochain équipier. Le serveur retombe sur le premier profil lorsqu'il est absent ou inconnu.
- Un fichier hérité (`{ "roles": { ... } }` ou une simple table de rôles) est migré en mémoire vers un profil unique nommé `Default profile` ; le fichier est réécrit sous la forme de profil au prochain enregistrement. Un `POST { "roles": ... }` hérité ne met à jour que le profil actif, de sorte que les anciens scripts ne peuvent pas supprimer les autres profils.
- Le fichier JSON est la source de vérité. Le plugin hôte le charge au démarrage ; `getSettings()` et `modelForRole()` le relisent, de sorte que la page et le prochain équipier voient les valeurs les plus récentes.
- Un fichier absent ou temporairement illisible conserve le dernier instantané en mémoire valide au lieu de l'effacer.
- Le fichier de réglages **ne** se trouve **pas** dans ce dépôt. Sauvegardez-le séparément. Il est propre à chaque `DSH_HOME`, pas à chaque profil.
- Aucun identifiant n'est stocké ; uniquement les noms de profil et des chaînes provider/model/effort.
- Les enregistrements de réglages prennent effet sans redémarrage de DSH : le store relit le fichier et le prochain spawn résout le profil actif. Modifier le code de ce plugin lui-même nécessite toujours un redémarrage de DSH, car la partie hôte enregistre une route WebSocket/HTTP et un emplacement de page Plugins au niveau de l'hôte.
- La version 0.1.0 corrige un bug de chargeur des versions précédentes : le fichier encapsule les rôles sous `"roles"`, et l'ancien chargeur passait l'objet entier au normaliseur de rôles, produisant des réglages entièrement vides après redémarrage. Le chargeur actuel extrait la clé `"roles"`, migre les anciens fichiers et accepte une table de rôles nue pour compatibilité.

## Référence de configuration

| Réglage | Emplacement | Remarques |
| --- | --- | --- |
| Preset id | `cordis.patch.yml` | `research-lite` ou `research-team` ; choisissez-en un à la création d'une session. Les équipiers héritent de `research-team` ; le Research Mode utilise des sous-agents temporaires |
| Prompt | `prompt/` | Cœur partagé en anglais monté comme persona du preset par `plugin/prompt.js`, plus la section de rôle propre à chaque agent injectée depuis `prompt/roles/` ; `plugin/roles.js` sert aussi les briefs comme skills intégrés pour un rechargement manuel |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | Mettre `false` pour retirer `spawn_teammate_with_model`, `research_team_member` et leur enveloppe de service |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | Fournisseurs de sous-agents utilisés par l'outil de spawn modélisé ; valeurs par défaut `spawn` / `fork` |
| Ligne `research-team-settings` | `cordis.patch.yml` | Ligne hôte de premier niveau ; conservez le nom à la racine du paquet |
| Ligne `dsh-research-team-panel` | `cordis.patch.yml` | Ligne hôte de premier niveau pour le module de barre latérale Recherche ; montée par nom de paquet |
| Profils de modèle d'équipe | `$DSH_HOME/research-team-settings.json` | Profils nommés ; le profil actif fournit provider/model/reasoningEffort pour les huit rôles par défaut |

## Fonctionnement

`cordis.patch.yml` déclare deux presets, `research-team` et `research-lite`, avec la ligne de réglages de premier niveau. `research-team` comprend la ligne de prompt, la ligne des briefs de rôle, les lignes d'outils et le sous-module modeled-teammates. La ligne de prompt monte `prompt/core.md` pour chaque membre et ajoute le brief propre au rôle de chaque agent ; la ligne des briefs de rôle sert toujours `research-role-lead` et les huit briefs spécialisés comme skills intégrés pour un rechargement manuel. Le preset monte aussi `@deepseek-ai/dsh-tool-subagent-control` et `@deepseek-ai/dsh-tool-agent-team` : c'est le profil qui fournit les services de sous-agents et d'agent-team, pas les paquets d'outils, donc `list_agents`, `send_message`, `wait_agent`, `interrupt_agent` et `team_task_*` n'existent que lorsque le preset les déclare. Un équipier lancé hérite de ce preset au lieu de monter un second preset, et l'outil de spawn refuse un appelant équipier, de sorte que seul le Lead crée des équipiers.
- **Registre de coordination** : `plugin/index.js` enregistre une section de registre en anglais (`plugin:dsh-research-team-worklog`) à la portée du preset et fournit `research_project` pour résoudre la racine du projet courant.
- **Routage par rôle et cycle de vie des membres** : `plugin/modeled-teammates.js` enveloppe `subagents.startActivation` avec `AsyncLocalStorage` et injecte `agentOptions` uniquement pour un spawn modélisé, y compris un remplaçant lancé par `research_team_member op=reset`. Il résout la route depuis `plugin/settings-file.js` (le JSON de réglages, lu au moment du spawn) et se rabat sur le store en mémoire, de sorte qu'un sous-module du preset ne dépend jamais du fait que la ligne de réglages de premier niveau ait d'abord rempli ce store. `research_team_member` archive via `workspaceRegistry.archiveSession(id, { stopActivity: true })`, restaure via `unarchiveSession`, et consigne chaque changement de cycle de vie comme ligne en ajout seul dans `.research/team/members.jsonl` ; l'effectif du panneau ignore les lignes archivées. Le paquet officiel Agent Teams n'est pas modifié. Cordis renvoie un proxy traçable pour les services, donc le wrapper vérifie son propre descripteur de propriété plutôt que l'identité de la méthode.
- **Réglages** : `settings/index.js` charge et enregistre le fichier JSON des profils et sert `GET/POST /api/dsh-research-team-settings` ; `client/index.js` enregistre l'éditeur de profils de la page Plugins via `plugins.row.config`.
- **Rafraîchissement** : `plugin/settings-store.js` détient l'instantané en mémoire, résout le profil actif à chaque lecture et à chaque spawn, et conserve le dernier instantané valide si une lecture échoue.

## Dépannage

### Les réglages semblent se réinitialiser après un redémarrage

La version 0.1.0 corrige la cause connue : l'ancien chargeur passait tout l'objet `{ roles: ... }` au normaliseur de rôles et produisait des réglages entièrement vides. Mettez à jour vers 0.1.0 ou une version ultérieure, redémarrez DSH et vérifiez que :

- `$DSH_HOME/research-team-settings.json` existe et contient les profils enregistrés ;
- les anciens fichiers `{ "roles": ... }` s'affichent comme un profil unique `Default profile` et sont réécrits sous la forme de profil au prochain enregistrement ;
- la ligne `research-team-settings` est nommée exactement `dsh-research-team-preset` ;
- l'hôte actuel exécute cette copie de travail, et non une copie installée obsolète.

### Chaque équipier tourne sur le modèle du Lead

Regardez le résultat de spawn imprimé au-dessus du premier message du membre. Il affiche `requested=<provider>/<model> effort=<effort>` lorsqu'une route configurée ou explicite a été appliquée, et `requested=inherit (Lead route)` avec une ligne `note:` lorsqu'aucune route ne correspond. Une ligne `note:` qui nomme un rôle signifie que ce rôle n'a pas de provider/model dans le profil actif.

Deux autres causes ne concernent pas le fichier de réglages :

- le Lead a utilisé un outil de délégation simple au lieu de `spawn_teammate_with_model`, ce qui contourne la route par rôle. La persona demande au Lead de ne passer aucun `model` à l'outil modélisé et de ne jamais se rabattre par doute sur les noms ;
- la ligne de réglages a été enregistrée sous un `DSH_HOME` différent de celui que lit l'hôte en cours. Comparez la ligne `settings file:` imprimée par `research_team_routes` avec `echo $DSH_HOME`.

### La page de réglages n'apparaît pas dans Plugins

- La ligne doit être la racine du paquet, et non `dsh-research-team-preset/settings`.
- La partie client nécessite un redémarrage de DSH et un rafraîchissement du navigateur après l'installation.
- Vérifiez que le bundle est activé dans le profil.

### Les outils d'équipe sont absents

Activez [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) dans le même profil et redémarrez. L'installateur ne le propose pas.

### Un élément de travail manque dans la barre latérale

Le panneau Recherche lit les éléments de travail depuis `.research/worklog/items/`. Enregistrez ou mettez à jour un élément avec `research_worklog` ; le panneau le prend en compte en cinq secondes.

### `spawn_teammate_with_model` est indisponible

Le sous-module enveloppe un service interne de sous-agents. Une mise à niveau de DSH peut modifier la forme de l'activation. Consultez le texte de l'échec ; si l'enveloppe ne peut pas s'installer, mettez `research-modeled-teammates.enabled: false`, redémarrez et utilisez l'outil de délégation du profil.

### Le preset n'est pas listé

Confirmez que le bundle est installé et activé, redémarrez DSH et ouvrez une nouvelle session. Les déclarations de preset se chargent au démarrage.

### `research_project` ne peut pas résoudre l'espace de travail

Ouvrez le répertoire de travail comme projet/espace de travail DSH dans l'interface ou indiquez un projet connu ; l'outil ne devine pas.

## Limites connues

- Le routage des modèles par rôle est une enveloppe de service interne, pas une extension officielle d'Agent Teams. Les mises à niveau de DSH peuvent le casser ; la solution de repli est documentée ci-dessus.
- Les dépendances au niveau du profil ne sont ni installées ni activées automatiquement. Ce dépôt les documente mais ne les gère pas.
- Les profils de modèle d'équipe vivent dans un fichier JSON autonome sous `$DSH_HOME` ; ils ne font pas partie de l'export ou de la sauvegarde de configuration standard de DSH. Copiez le fichier si vous changez de machine.
- Le menu des modèles est un `<select>` natif avec des groupes de providers, pas un sélecteur personnalisé avec recherche.
- Le mode ne lance pas automatiquement huit équipiers au démarrage de la session. Le Lead crée les rôles selon les besoins de la tâche.
- Le mode n'initialise jamais de dépôt à l'intérieur d'un dépôt existant et ne commit jamais l'échafaudage du dépôt de lui-même.
- Les membres peuvent utiliser une couche de sous-agent ; la délégation plus profonde est volontairement désactivée.

## Licence

MIT. Voir [LICENSE](../LICENSE).

## Remerciements

Construit sur [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) et [Cordis](https://github.com/cordiverse/cordis). Le preset consigne son travail dans le worklog du projet ; les outils d'équipe viennent du bundle de profil officiel Agent Teams. Merci aux auteurs des plugins et à toutes les personnes qui testent le mode sur de vrais projets de recherche.

Les notes de contribution et de développement interne se trouvent dans [DEVELOPMENT.md](../DEVELOPMENT.md).
