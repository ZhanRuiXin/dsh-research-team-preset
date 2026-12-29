# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.4.x](https://img.shields.io/badge/DSH-0.4.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**Ein DSH-Agent-Preset, das eine Sitzung in ein kleines, koordiniertes Forschungsteam verwandelt.**

**Version 0.6.3** · **Aktualisiert 2026-12-30**

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <strong>Deutsch</strong> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## Überblick

Research Team Mode ist ein DSH-Agent-Preset, mit dem sich End-to-End-Forschung als Team statt in einem einzigen Chat betreiben lässt. Der Lead plant die Arbeit, führt das Worklog (ein JSON-Speicher unter `.research/worklog/` mit einem Eintrag pro Arbeitspaket, gated oder intern), verteilt Arbeit, integriert Ergebnisse und kommuniziert mit der nutzenden Person. Acht Standardrollen decken Beratung, Literatur und Evidenz, Datenbeschaffung, Versuchsdesign, Code, Läufe, unabhängige Prüfung und das Schreiben des Papers ab.

Der Modus ist für Forschung gedacht, die sich über Tage oder Wochen erstreckt, nachvollziehbare Evidenz benötigt und von klaren Rollengrenzen profitiert. Er ist kein Modus für einmalige Fragen und Antworten: Der Lead erstellt nur die Rollen, die eine Aufgabe tatsächlich braucht.

Das Preset hat einen gemeinsamen Kern für das ganze Team. `prompt/core.md` enthält die gemeinsame Disziplin und wird von `plugin/prompt.js` eingebunden; dieselbe Zeile hängt den Brief der jeweiligen Rolle aus `prompt/roles/` an, sodass der Lead den Lead-Brief erhält und ein Teammitglied den Brief, der von `spawn_teammate_with_model` festgehalten wurde. Die Briefs bleiben über `plugin/roles.js` als Skills `research-role-<role>` zum manuellen Nachladen verfügbar. Jedes Mitglied führt dasselbe Preset mit demselben cachebaren gemeinsamen Präfix aus und trägt nur die Regeln, die es braucht.

**Research Mode (`research-lite`).** Dasselbe Bundle deklariert auch ein Preset für die unabhängige Durchführung von Forschung von Anfang bis Ende. Der Hauptagent behält den Research-Tab, das Worklog, Evidenz, Design, Architekturkarten, die Experimentfreigabe und die Literaturwerkzeuge, deckt Literaturrecherche, Datenbeschaffung, Design, Umsetzung, Experimente, Prüfung und die Erstellung des Papers direkt ab und kann für klar abgegrenzte Aufgaben vorübergehende Subagenten starten. Wählen Sie beim Erstellen einer Sitzung **Research Mode**.

## Auf einen Blick

| | |
| --- | --- |
| **Standardrollen** | 8: advisor, designer, researcher, data, builder, runner, reviewer, writer |
| **Workflow** | Gate-basiert: jedes Arbeitspaket ist ein Work-Item; das JSON-Register ist der einzige Zustand, mit einem fortlaufenden englischen Fortschrittslog; anlegen, übernehmen, ausführen, berichten, prüfen, Abnahme durch die nutzende Person |
| **Abschluss** | Ein gated-Element endet in `in_review`, nur die nutzende Person schließt es; einen internen Schritt schließt sein Verantwortlicher |
| **Modell-Routing** | Provider, Modell und Reasoning-Effort pro Rolle über ein Einstellungsformular auf der Plugins-Seite |
| **Git** | Wird beim Start substanzieller Arbeit vom Agenten initialisiert; Branches für destruktive Änderungen; Zusammenführung erst nach Abnahme |
| **Worklog** | JSON-Speicher unter `.research/worklog/` plus ein fortlaufendes `PROGRESS.md`; keine generierten Markdown-Ansichten; das Wiederaufnehmen liest zuerst `research_state`; jeder Turn beginnt außerdem mit einer kurzen Erinnerung an offene Einträge, laufende Karten und unfertige Läufe |
| **Kontinuität** | Ein Speicher pro Projekt an dessen Wurzel; eine fortgesetzte Sitzung ruft `research_state` auf und liest den einen benötigten Eintrag; Speicher und Git tragen den Zustand über Sitzungen hinweg |
| **Laufzeit** | PTC (`run_code` + generiertes SDK), eine Subagent-Ebene pro Mitglied |

## Für wen es gedacht ist

- Forschungsprojekte, die Literaturarbeit, Implementierung, Experimente und Paper-Erstellung verbinden.
- Teams, die eine Evidenzkette von der Behauptung zur Quelle, zum Laufprotokoll oder Log benötigen.
- Nutzende, die einen Advisor und einen unabhängigen Reviewer statt eines Allzweck-Agenten wünschen.
- Arbeiten, bei denen die nutzende Person die abschließende Abnahmeentscheidung treffen soll, nicht der Agent.

**Nicht geeignet für:** schnelle Faktenfragen, Änderungen an einzelnen Dateien oder Aufgaben, bei denen eine einmalige Antwort ausreicht. Der Modus weist den Lead an, einfache Fragen direkt zu beantworten und das Team nur für substanzielle Forschung zu mobilisieren.

## Wie der Lead mit Ihnen spricht

Die Antworten des Lead sind wissenschaftliche Kommunikation, kein Status-Feed: zuerst die Behauptung oder das Ergebnis mit der dahinterstehenden Evidenz (Run-ID, Datensatz, Metrik mit Unsicherheit und Stichprobengröße, Quelle), dann was unsicher ist, dann was Sie entscheiden müssen. Jede Aussage ist als beobachtete Tatsache, Schlussfolgerung, Hypothese oder offene Frage gekennzeichnet, und die Methode wird so weit erklärt, dass Sie folgen und weiterlernen können.

Interne Mechanik bleibt intern. Übergaben zwischen Agenten, Wiederholungsversuche, Tool-Fehler, Worklog-Buchhaltung und was das Team bei der Arbeit gelernt hat, werden nicht weitergegeben, es sei denn, sie ändern die Lesart eines Ergebnisses oder blockieren eine Entscheidung. Mitgliederberichte werden in Behauptung, Evidenz und Grenzen übersetzt statt eingefügt.

Die Arbeitsteilung ist ausdrücklich: Sie setzen die wissenschaftliche Richtung und beurteilen die Evidenz, das Team trägt die Last von Suche, Implementierung, Experiment und Verifikation.

Ihre Fragen sind der Vertrag für diesen Durchgang. Wenn Sie eine Übersicht, eine Liste möglicher Erweiterungen oder eine Entscheidung verlangen, liefert die Antwort genau das; ein Forschungsprogramm, ein Gate oder ein Abbruchkriterium tritt ergänzend hinzu und ersetzt es nie. Die Antwort geht Ihre Fragen der Reihe nach durch, beantwortet jede mit ihrer Evidenz und der Datei, in der die Details stehen, und sagt offen, wenn eine noch nicht beantwortet werden kann.

Ein langer Durchgang ist kein stiller. Arbeitet das Team länger als etwa zehn Minuten, sendet der Lead eine kurze Zwischenantwort: was feststeht, was noch erhoben wird und wann die nächste Antwort kommt, damit Sie umlenken können, bevor die Rechenzeit verbraucht ist.

Ein negatives Ergebnis früherer Arbeit beschränkt die Methode, die Daten und das Budget, die es erzeugt haben, nicht die Idee. Bevor eine Richtung geschlossen wird, wird die stärkste Version formuliert und als scheiternd gezeigt; jedes „lässt sich nicht behaupten“ kommt mit der Version, die sich behaupten ließe, und der Evidenz, die sie verdienen würde.

## Voraussetzungen

Research Team Mode ist ein **profilweites DSH-Bundle**. Das Bundle installiert oder aktiviert die Profil-Bundles, die es nutzt, nicht selbst; der Paketinstaller von DSH kümmert sich um npm-Abhängigkeiten, nicht um Feature-Bundles. Aktivieren Sie die Abhängigkeiten zuerst im selben Profil.

| Funktion | Provider | Hinweise |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.4.x` | Entwickelt gegen `0.4.1-alpha.1`; andere Releases können funktionieren, sind aber nicht garantiert |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | Teilt den Aufgaben-DAG und Änderungswarten über einen Subagent-Baum; Teammitglieder sind fortsetzbare Subagent-Kinder, und das Preset führt seine Arbeit im eigenen Worklog. Sitzungen im Research Team Mode erhalten Team-Zusammenarbeit, auch ältere Workspaces, sodass der Schalter `Agentenzusammenarbeit` nicht von Hand gesetzt werden muss; der Research Mode aktiviert sie nicht und braucht dieses Bundle nicht. |
| PTC-Laufzeit | [`@deepseek-ai/dsh-tool-registry-ptc`](https://github.com/deepseek-ai/deepseek-harness) und [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | Teil der DSH-Basis; aktiviert `run_code` |
| Parität mit Agent Mode | [`@deepseek-ai/dsh-tool-cua`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-cordis`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-document`](https://github.com/deepseek-ai/deepseek-harness) | Beide Research-Presets mounten die offiziellen Agent Mode-Tools: `cua` (`tools.cua` in PTC), `cordis_inspect`, die Office-Tools `document_render`, `document_convert` und `document_recalculate`, das eingebaute DSH-Skills-Verzeichnis über `skill-filesystem` sowie die Modell-Erkennung des Subagenten. CUA setzt die native Computer Use-Fähigkeit des Hosts voraus; fehlt sie, zieht die offizielle Zeile das Tool und seinen Skill zurück. DSH 0.4.1 zeigt Agent Mode als einzigen sichtbaren nativen Modus; Research Mode und Research Team Mode bleiben getrennte Bundle-Presets. |

**Optionale Integrationen.** Diese Plugins stammen von anderen Autoren. Das Preset läuft ohne sie und installiert nichts; fügen Sie eines nur hinzu, um das Team damit zu verknüpfen:

- **Zotero** (`dsh-zotero`) — die Werkzeuge der geteilten Bibliothek (`zotero_*`) und der paper-fetch-Importpfad. Ohne es nutzt die Literaturarbeit Semantic Scholar, arXiv und das Web; die Evidenztabelle hält weiterhin Aussage, Quelle und Fundstelle fest.
- **Mnemon** (`dsh-mnemon`) — dauerhafte Notizen über Sitzungen hinweg (`mnemon_*`). Ohne es tragen Worklog und `CHANGELOG.md` die Kontinuität.

Wenn eine Abhängigkeit fehlt, kann der Modus trotzdem teilweise geladen werden, aber die Team-Tools oder die Einstellungsseite sind dann nicht verfügbar. Der Plugin-Manager fragt diese Bundles nicht ab und verknüpft sie nicht automatisch.

## Installation

Dieses Preset wird als DSH-Bundle ausgeliefert und ist auf npm als `dsh-research-team-preset` veröffentlicht.

### Installation über die DSH-Plugins-Seite

1. **Aktivieren Sie die erforderlichen Bundles** im Zielprofil: Agent Teams [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness). Die optionalen Integrationen oben können jetzt oder später hinzugefügt werden.
2. Öffnen Sie **Einstellungen → Plugins** und klicken Sie auf **Hinzufügen**.
3. Fügen Sie die Installationsquelle ein: `dsh-research-team-preset@0.6.3` für das npm-Paket, `github:ZhanRuiXin/dsh-research-team-preset#v0.6.3` um die Quelle zu pinnen, oder `link:/absolute/path/to/dsh-research-team-preset` für einen lokalen Checkout.
4. **Starten Sie DSH neu.** Preset-Zeilen und die Client-Hälfte des Bundles werden beim Start geladen.
5. **Prüfen Sie, dass das Bundle im selben Profil aktiviert ist**, öffnen Sie dann **eine neue Sitzung** und wählen Sie **Research Mode** oder **Research Team Mode** in der Modusauswahl.

### Installation über die Kommandozeile

```text
dsh plugin add dsh-research-team-preset@0.6.3
```

Um stattdessen die Quelle zu pinnen statt den Registrierungsserver:

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.6.3
```

> Der Modus ist ein profilweites Bundle: Die Installation in einem Profil aktiviert ihn nicht in einem anderen. Wiederholen Sie Installation und Voraussetzungen für jedes Profil.

## Erster Start

Bitten Sie den Lead, Umgebung und Worklog zu prüfen, bevor die eigentliche Arbeit beginnt:

```text
list_agents                    # create only the roles the task needs
research_project               # resolve the current project root
research_workspace_init        # seed .research/worklog/ JSON, no views
```

Eine typische erste Aufgabe:

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_worklog (gated item at a user gate, internal item otherwise) -> send_message
Members: research_worklog op=claim -> work -> op=gate with checklist evidence and base..head -> send_message
Reviewer: independent PASS/FAIL with evidence through research_worklog op=update
Lead: summarize -> a gated item goes to user acceptance (done, set by the user); internal steps close on their own
```

## Standardteam

| Rolle | Verantwortung |
| --- | --- |
| `advisor` | Unabhängige Bewertung von Richtung, Framing, zentralen Behauptungen, Evidenzlage und Paper-Strategie, dazu ein geordnetes Portfolio möglicher Ideen und Innovations-Framings, wenn der Lead eines anfragt. Das Review ist standardmäßig konstruktiv: was trägt, die wenigen Probleme, die das Ergebnis bedrohen, für jedes die kleinste Reparatur oder eine konkrete Alternative, dann proceed / revise / stop. Nur Beratung, kein Gate |
| `researcher` | Literatursuche, Beschaffung, Close Reading, Evidenzextraktion und eine Evidenztabelle Behauptung → Quelle → Fundstelle. Durchsucht zuerst die gemeinsame Zotero-Bibliothek, importiert bei fehlender Arbeit das vollständige Paper in der offiziellen Version of Record samt PDF, dedupliziert nach DOI/Titel und teilt `zotero://`-Referenzen mit dem Team |
| `data` | Beschaffung externer Datensätze und Modellgewichte, einschließlich Verfügbarkeit der Quelle und Lizenz-/Zugangsstatus, Download-Werkzeugen mit Wiederaufnahme und Umgang mit Rate-Limits, Integritätsprüfung gegen Herausgeber-Hashes, Entpacken, Manifest-Vertrag, einer kleinen validierten Stichprobe und des Disk-Ledgers. Schreibt keinen Trainingscode und ändert das Evaluationsprotokoll nicht |
| `designer` | Verantwortet das Experiment-Design-Dokument: Fragen und Hypothesen, Protokoll und Kontrollen, Baselines, Ablationen, Metriken und statistischen Plan, Compute-Budget sowie die Kontrolle von Design-Änderungen, während Läufe laufen; schreibt keinen Produktionscode und führt keine Experimente aus |
| `builder` | Code, Konfiguration, Datenpipelines, Tests und reproduzierbare Einstiegspunkte; keine langen Trainingsläufe |
| `runner` | Startet und überwacht Training/Evaluation; zeichnet Run-IDs, Konfigurationen, Seeds, Metriken, Logs, Checkpoints und Artefaktpfade auf |
| `reviewer` | Unabhängige Verifikation von Literaturnotizen, Code, Ergebnissen und Paper-Behauptungen/-Zitaten; PASS/FAIL mit blockierender Evidenz |
| `writer` | LaTeX-Paper-Entwurf: Prosa, Abschnitte, Tabellen, Bildunterschriften, Zitate und Abbildungscode; führt keine Experimente aus und ändert weder Code noch Modelle |

Der Lead verantwortet Zielklärung, Zerlegung, Worklog-Verwaltung, Zuweisung, Integration, Zusammenfassungen, die Zusammenstellung der finalen Artefakte und die Auslieferung. Jeder Rollen-Brief nennt die Werkzeuge, die diese Rolle ausführt, und kennzeichnet die schreibgeschützten; der Brief des Researchers macht Bibliothekssuche, Ablage in der Leseliste und Evidenzerfassung zu Standardabläufen, die als Teil der Arbeit geschehen statt auf Anfrage. Mitglieder dürfen für eine abgegrenzte Teilaufgabe eine Subagent-Ebene nutzen; sie können keine Teammitglieder erstellen. Der Lead hält seinen eigenen Werkzeugeinsatz schlank, bevorzugt eine kurze Statusmeldung an die nutzende Person gegenüber einem weiteren Routinearuf und überlässt die eigentliche Tiefenarbeit dem zuständigen Mitglied. Delegation ist der Standard: Der Lead ordnet jeden Arbeitsstrom vor dem Start seiner Rolle zu, behält nur Integration und den Kanal zur nutzenden Person und gibt einen Fachschritt an seinen Owner zurück, sobald er bemerkt, dass er ihn selbst ausführt. Nur eine kleine Aufgabe mit einem einzigen Arbeitsstrom ist die Ausnahme; eine große geht an ihre Rolle. Ein Arbeitspaket eines Mitglieds lässt der Lead für den Owner unbeansprucht, setzt `research_team_member op=reset` ein, um eine neue Phase — oder das Arbeitspaket eines ausgefallenen Mitglieds — samt einer in sich geschlossenen Worklog-Übergabe an ein frisches Mitglied derselben Rolle zu übergeben, und nennt die Aufteilung in seinem ersten Update, damit die nutzende Person umlenken kann, bevor die Rechenzeit verbraucht ist.

**Mitglied wechseln.** DSH kann einen Teamkollegen nicht löschen: Ein Teamkollege ist eine dauerhafte untergeordnete Sitzung des Lead, und der Host reserviert seinen Namen für die Lebensdauer dieser Sitzung im Subagent-Katalog des Lead; kein Host-Tool und keine API entfernt die Katalogzeile oder gibt den Namen frei. Das Preset bietet den von DSH unterstützten Lebenszyklus über `research_team_member`, das nur der Lead aufrufen darf. Jede Rolle hat höchstens ein aktives Mitglied: Das erste Teammitglied, das der Lead für eine Rolle erstellt, erhält den Alias `builder-1`, spätere Erstellungen erhalten `builder-2`, `builder-3`, …; der Lead übergibt die Rolle, keinen eigenen Namen, und spricht das Mitglied über den zurückgegebenen Alias an, während der Worklog-Owner die Rolle bleibt. `op=list` zeigt aktive und archivierte Mitglieder. `op=archive` unterbricht das Mitglied, schreibt es in das dauerhafte Workspace-Archiv, sodass es keinen weiteren Turn ausführen kann, und blendet es im Panel aus; der Host führt es in `list_agents` weiterhin als inactive auf, und sein Name bleibt reserviert. `op=restore` hebt die Archivierung eines Mitglieds auf und holt seine frühere Unterhaltung zurück, verweigert dies jedoch, solange ein anderes aktives Mitglied derselben Rolle existiert. `op=reset` ersetzt ein Mitglied durch ein frisches Mitglied derselben Rolle unter dem nächsten Alias und mit leerem Kontext, injiziertem Rollen-Brief und angewendeter Rollenroute und archiviert anschließend das alte Kind. Es deckt zwei Fälle ab: Das Mitglied hat den Kontext verloren, den seine Rolle braucht, oder eine Phase ist zu Ende und die nächste Aufgabe teilt keine Fakten mit der alten Sitzung (ein neues Design, das die alten Annahmen nicht erbt, eine neue Experimentlinie, ein neues Deliverable oder Review-Objekt). Bestätige vor einem Reset an einer Phasengrenze, dass das Arbeitspaket im Worklog den Zustand, die Evidenz und den nächsten Schritt enthält, die ein Nachfolger braucht; übergib `item` mit der Worklog-ID, damit die erste Aufgabe aus diesem Arbeitspaket erzeugt wird, `trigger` (`phase-boundary`, `context-pressure`, `session-recovery` oder `other`), damit die Archivzeile den Grund festhält, und alle zusätzlichen Einschränkungen in `prompt` (erforderlich, sofern `item` nicht angegeben ist). Sprich das Ersatzmitglied über den zurückgegebenen Alias an, während der Worklog-Owner die Rolle bleibt. Setze kein Mitglied zurück, das noch nicht festgehaltenen Zustand, nicht committete Änderungen oder einen Lauf, der gerade läuft, mit sich führt, und setze weder für eine laufende Überarbeitungs- oder Review-Schleife noch für einen Rest von einem oder zwei Turns zurück; das Ablaufen des Caches allein ist kein Grund. Das Ersatzmitglied wird gestartet, bevor das alte Mitglied archiviert wird, sodass ein fehlgeschlagener Spawn das Team unverändert lässt; scheitert danach die Archivierung selbst, trägt das Ergebnis eine Warnung und das alte Mitglied kann erneut archiviert werden. Um ein laufendes Mitglied zu pausieren, ohne es in den Ruhestand zu versetzen, nutze `interrupt_agent`.

![Der Lead verteilt Arbeit über das Team](images/lead-flow-en.png)

*Der Lead verteilt Aufgaben auf die acht Fachrollen; jede Rolle liefert ein Artefakt an den gemeinsamen Plan, die Läufe, die Evidenz und den Entwurf zurück, die der Lead integriert.*

### Gemeinsame Zotero-Bibliothek

Die gemeinsame Bibliothek ist außerdem über das Werkzeug `research_zotero` des Presets erreichbar, das direkt mit der lokalen API von Zotero spricht: Lesezugriffe brauchen keinen Schlüssel, der erste Schreibzugriff fragt Zotero nach einem lokalen API-Schlüssel, den die nutzende Person mit „Always Allow“ merken kann (das Preset legt ihn im Credential-Store des Hosts ab und fällt auf `~/.dsh/research-team/zotero-key.json` zurück, wenn das Profil keinen Credentials-Dienst einbindet, sodass spätere Schreibzugriffe und DSH-Neustarts ihn wiederverwenden statt erneut zu fragen, und parallele erste Schreibzugriffe teilen sich eine Autorisierungsanfrage), und jede Änderung wird an `.research/library-log.jsonl` angehängt. Es deckt den gesamten Lebenszyklus eines Eintrags ab — `search` mit Limit/Offset und Tag- oder Sammlungsbereich, `create`, `update`, Tags und Sammlungszugehörigkeit, Kindnotizen (`note`, `noteUpdate`, `noteDelete`) — sowie alles, was eine Übernahme braucht: `attach` führt den dreiphasigen Upload von Zotero aus, der das PDF eines Papers in die Bibliothek legt, `export` liefert BibTeX, BibLaTeX, RIS oder CSL JSON, `annotations`, `fulltext` und `file` lesen Markierungen, indizierten Text und Pfad eines PDFs, `fields` listet die gültigen Felder eines Eintragstyps, und Umbenennen, Verschieben und Löschen von Sammlungen, gespeicherte Suchen und der Papierkorb (`delete`/`restore`) verwalten den Rest. Tag- und Sammlungsänderungen lesen, mischen und schreiben unter der Eintragsversion, sodass eine gleichzeitige Änderung fehlschlägt statt zu überschreiben; destruktive Operationen brauchen `confirm: true` und verschieben Objekte nur in den Papierkorb. Die `zotero_*`-Schreibwerkzeuge des Hosts behalten ihre Plan-Karte pro Änderung, verwenden Sie diese also, wenn die nutzende Person jede Änderung prüfen möchte.

Der Researcher behandelt die Zotero-Bibliothek der nutzenden Person als die gemeinsame Literaturquelle des Teams. Er durchsucht vorhandene Sammlungen und Einträge vor dem offenen Web, nutzt angehängte PDFs und Passagen aus den Annotationen erneut und importiert ein fehlendes Paper nur in seiner offiziellen Version of Record, mit angehängtem PDF und einsortiert in eine Projekt-Sammlung. Importe laufen standardmäßig über `research_zotero`, sodass das Team den lokalen API-Schlüssel einmal anfragt statt einer Plan-Karte pro Schreibzugriff; die `zotero_*`-Schreibwerkzeuge des Hosts bleiben dem Fall vorbehalten, dass die nutzende Person jede Änderung prüfen möchte. Importe deduplizieren nach DOI und Titel, lassen Tags und Sammlungen der nutzenden Person unberührt und halten die `zotero://`-Referenz des Eintrags in der Evidenztabelle und in der Evidenz des Eintrags fest, sodass jedes Teammitglied dasselbe Paper liest und der Reviewer dieselben Seiten stichprobenartig prüfen kann. Liegt der Volltext hinter einer Paywall oder existieren nur Metadaten, hält der Researcher den Link fest und markiert die Evidenz als reine Metadaten (metadata-only), statt einen Ersatz zu importieren.

### Beratendes Review

Der Advisor ist ein wissenschaftlicher Mitdenker, kein Torwächter. Zuerst benennt er, was am Plan trägt und warum, dann höchstens drei Probleme, geordnet danach, wie stark sie das Ergebnis bedrohen, jeweils an einen konkreten Schritt, eine Behauptung oder eine Zahl gebunden. Zu jedem Problem gehört die kleinste Reparatur, die den Plan akzeptabel macht, oder eine konkrete Alternative mit ihrem Trade-off; eine bloße Ablehnung ist kein Review. Er trennt „damit lässt sich die Frage nicht beantworten“ von „das funktioniert, ist aber schwächer oder teurer“, nennt die Bedingung, unter der der Plan akzeptabel wird, und endet mit proceed, revise mit den nötigen Änderungen oder stop mit der stattdessen einzuschlagenden Richtung. Er urteilt nach dem Standard, zu dem sich das Projekt tatsächlich bekannt hat, und benennt ihn, statt den anspruchsvollsten anzunehmen: Ein für sein erklärtes Ziel solider Plan ist kein Fehlschlag, weil eine stärkere Behauptung mehr Evidenz bräuchte; ein falsches Ziel wird getrennt als Scope-Entscheidung an Sie gegeben. Fehlt die zur Beurteilung nötige Evidenz, nennt er den günstigsten Test oder die Quelle, die sie klären würde. Ein solider Plan erhält eine klare Befürwortung statt erfundener Einwände, und ein stop trägt immer eine Alternativrichtung. Es bleibt Beratung: Der Lead entscheidet, und der Reviewer bleibt das unabhängige PASS/FAIL-Gate.

Jede Konsultation wird vom Lead vorbereitet, statt das Gespräch weiterzuleiten. Der Lead übersetzt die Frage des Nutzers in die Entscheidung, die der Advisor beantworten muss, mit der strittigen Aussage oder dem Plan, der aktuellen Evidenz und ihrem Geltungsbereich, den Optionen auf dem Tisch, den Randbedingungen und dem, was der Nutzer von der Antwort braucht; eine vage oder überladene Frage wird zuerst zugespitzt, und die Rohfassung des Nutzers sowie der interne Verlauf des Teams werden nicht mitgeschickt. Der Advisor wird einmal pro Entscheidungspunkt konsultiert, nicht um zu bestätigen, was der Lead aus der Evidenz selbst vertreten kann, und nicht um die eigene Arbeit des Leads zusammenzufassen; die Antwort erreicht den Nutzer als wissenschaftliches Ergebnis und als die Entscheidung, die sie offen lässt, nicht als weitergeleiteter Text.

Braucht die Aufgabe einen Innovationspunkt, sendet der Lead einen eigenen Ideen-Brief, der die Lücke, die Evidenz und ihren Geltungsbereich, die Randbedingungen und das Budget nennt. Der Advisor antwortet mit einem kleinen, geordneten Portfolio unterscheidbarer, prüfbarer Ideen, jede mit ihrer Neuheit gegenüber der nächsten verwandten Arbeit, dem minimalen Experiment, das sie widerlegen würde, der wichtigsten Konfundierung oder dem Risiko und einem groben Aufwand. Der Lead wählt, welche Idee er mit `research_decision` festhält; der Designer verantwortet weiterhin das formale Protokoll, und ein Review behält das Format proceed / revise / stop.

## Design-Verantwortung

Der Lead verfasst das Experiment-Design nicht. Bei designlastiger Arbeit verantwortet der Designer ein Design-Dokument im Projekt-Workspace (`docs/design/<name>.md` oder am bestehenden Design-Ort des Projekts): Fragestellung und Hypothesen, Protokoll und Kontrollen, Baselines, Ablationen, Metriken und statistischer Plan, Compute-Budget sowie ein Änderungsprotokoll für Design-Änderungen, die während laufender Läufe vorgenommen werden.

Der Builder setzt das Design um, der Runner führt es aus, und der Reviewer prüft am Proposal-Gate, ob das Design die Frage beantworten kann, und am Results-Gate, ob die Ausführung dazu passt. Der Advisor gibt am Proposal-Gate eine unabhängige wissenschaftliche Einschätzung ab. Der Lead bestätigt, dass das Design-Dokument vorliegt und die Zulieferungen von Researcher und Data vorhanden sind, und nimmt den Schritt dann an oder gibt ihn zurück. Bei implementierungsgetriebener Arbeit entwirft der Builder das Design und der Advisor prüft es einmal.

An einem abschließenden oder risikoreichen Gate kann der Reviewer einen frischen, einmaligen, begrenzten Subagenten als unabhängige zweite Prüfung starten. Der Subagent erhält ein in sich geschlossenes Review-Paket und darf nicht schreiben, keine Experimente ausführen und nicht delegieren; sein PASS/FAIL ist beratend, und der Reviewer hält das Urteil fest. Er ist kein Teammitglied, erscheint nicht im Team-Panel, und der Reviewer fällt auf seine eigene Prüfung zurück, wenn `subagent` oder die Delegationstiefe nicht verfügbar ist.

## Schreibbereich

Jede Rolle schreibt nur innerhalb ihres eigenen Schreibbereichs. Advisor und Reviewer schreiben nichts; der Researcher verantwortet `literature/`, `notes/` und `.research/docs/`; Data verantwortet `data/`, `manifests/`, Download-Skripte unter `scripts/`, `reports/` und `docs/reports/`; der Designer verantwortet `docs/design/`, `.research/designs/` und `.research/architecture/`; der Builder verantwortet `src/`, `configs/` und `tests/`; der Runner verantwortet `runs/`, `logs/` und `checkpoints/`; der Writer verantwortet `docs/paper/` und `docs/figures/` (die alten Pfade `paper/` und `figures/` werden für bestehende Projekte weiterhin akzeptiert); der Lead hat keine Datei- oder Befehlswerkzeuge und hält seine Integrationsarbeit über das Register fest. Lesen, Suchen und die Annotation auf einer Architekturkarte stehen allen offen. `docs/` enthält nur nutzerseitige Lieferergebnisse; interner Zustand gehört unter `.research/`.

Der Schreibbereich ist ein Vertrag, keine Vorliebe: Eine Änderung, die einer anderen Rolle gehört, wird an deren Owner gemeldet statt vom falschen Mitglied geschrieben. Der Advisor wird schreibgeschützt gestartet, weil er nur denkt; jede andere Rolle, den Reviewer eingeschlossen, erbt die Sandbox-Berechtigung des Leads und behält die Datei- und Befehlswerkzeuge, die dem Lead entzogen sind, weil sie die Facharbeit leisten. Ein Review ändert trotzdem nichts: Der Schreibbereich des Reviewers ist leer, deshalb meldet er, was sich ändern muss, statt es zu ändern, und er nennt, was er ausgeführt hat und was diese Befehle geschrieben haben. Jedes Teammitglied, das wirklich außerhalb seines Schreibbereichs schreiben muss, erhält vor Arbeitsbeginn eine ausdrückliche Ausnahme vom Lead, die auf der Karte festgehalten wird.

Bevor ein Arbeitspaket nach in_review wandert, führt das verantwortliche Mitglied oder der Lead `research_scope_check` mit der Rolle und entweder den geänderten Pfaden oder den Base- und Head-Commits aus. Ein Verstoß wird behoben, indem die Änderung an die zuständige Rolle wandert oder die vom Lead genehmigte Ausnahme festgehalten wird; nie durch Aufweichen des Schreibbereichs mitten in der Karte. Ein Projekt kann einen Schreibbereich in `AGENTS.md` oder auf der Karte enger oder weiter fassen; für diesen Schritt gilt die Karte, damit eine spätere Sitzung dieselbe Regel liest.

## Zulassung von Experimenten

Rechenzeit wird für eine Entscheidung ausgegeben, nicht für Betriebsamkeit. Vor einem Lauf, der über einen trivialen Smoke-Test hinausgeht, hält das Designdokument oder das Worklog fest: die Frage, die der Lauf entscheidet, die Hypothese, das erwartete Ergebnis und die Effektstärke, die als Beleg gelten würde, das Ergebnis, das es widerlegen würde, das Abbruchkriterium, die Baseline, die es schlagen muss, den günstigsten Piloten und das Budget. Ein Lauf ohne diesen Eintrag wird nicht zugelassen, und die Regel muss „stopp“ zurückgeben können.

Das Team pilotiert zuerst: die kleinste Konfiguration, die die Hypothese noch scheitern lassen kann, gemessen an der vorab festgelegten Schwelle, und erst dann eine ausdrückliche Entscheidung zu skalieren. Verfehlt der Pilot die Schwelle, stoppt die Linie, das negative Ergebnis wird festgehalten und berichtet, und es werden keine zusätzlichen Seeds oder Varianten ergänzt, um den Fehlschlag wegzumitteln. Geändert wird eine Variable auf einmal, eine Protokolländerung mitten im Lauf wird mit ihrem Grund protokolliert, und ein Lauf ist zudem durch das Budget, durch denselben Fehler, der sich zweimal wiederholt, und durch eine Metrik begrenzt, die sich nicht mehr bewegt.

Der Lead lässt den Lauf zu, der Runner verweigert den Start ohne den Pre-Flight-Eintrag, und der Reviewer prüft am Ergebnisse-Gate, ob die Ausführung der vorab festgelegten Regel entsprach und ob eine Stoppentscheidung beachtet statt überstimmt wurde.

## Sitzungsübergreifende Kontinuität

Eine Sitzung ist ein Gespräch, nicht das Projekt: Das Worklog und Git tragen die Arbeit, während Chat, Team und Hintergrundjobs die Sitzung nicht überleben. Vor der ersten substanziellen Aktion in einem Projekt, das bereits ein Worklog hat, ruft der Agent `research_state` auf und liest den einen Eintrag, den er übernimmt, bevor er plant oder Rechenzeit ausgibt.

Das Worklog liegt an der Projektwurzel, die `research_project` zurückgibt, nicht in einem Sitzungsunterverzeichnis, sodass jede Sitzung am Projekt denselben Speicher teilt. Der Speicher unter `.research/`, Git und das Gedächtnis sind dauerhaft; `.research/worklog/PROGRESS.md` ist die fortlaufende Erzählung, und Unterhaltungen mit Teammitgliedern sowie Hintergrundjobs leben nur in der Sitzung. Alles, was eine spätere Sitzung wissen muss, wird über die Werkzeuge festgehalten, bevor die Sitzung endet.

Ein Lauf oder Langzeitjob, der den Turn überlebt, hinterlässt Job- oder Terminal-Handle, Host, Startzeit, erwartetes Ende und Entscheidungsregel in den Feldern `next` und `evidence` des Eintrags. Beim Wiederaufnehmen prüft der Agent zuerst die Lebendigkeit, und ein verwaister Lauf wird abgeglichen und der nutzenden Person als übernehmen, neu starten oder stoppen vorgelegt, statt still zweimal zu laufen. Ein Arbeitseintrag, der von einer nicht mehr existierenden Sitzung gehalten wird, wird der nutzenden Person zum Wiederöffnen gemeldet und nie übernommen.

## Forschungs-Seitenleiste

<img src="images/panel-en.png" alt="Forschungs-Panel mit illustrativen Projektdaten" width="100%">

*Die Forschungs-Seitenleiste mit einem neutralen Demo-Projekt: alle neun Rollen, nach Kategorie gruppierte Architekturkarten, Arbeitspakete einschließlich eines abgeschlossenen, drei Beispiel-Experimente und drei synthetische Einträge der Leseliste.*

Das Preset fügt der rechten Seitenleiste einen Tab „Forschung“ hinzu. Er beantwortet, was das Team gerade tut, was blockiert ist und was als Nächstes kommt: das Ziel aus dem Plan, die aktiven Arbeitspakete aus dem JSON-Speicher (erledigte liegen hinter dem Schalter `Completed: {count}`), die Läufe mit ihrem Lebenszyklus und Genehmigungsstatus (erledigte liegen hinter demselben Schalter `Completed: {count}`, und nur ein Verzeichnis unter `runs/`, das eine `manifest.json` trägt, zählt als Lauf), die Architekturkarten in ihren projektdefinierten Gruppen (jede Gruppe ist eine umrandete Karte mit ihrem Namen in einer festen linken Zelle und ihren Chips, die nach rechts umbrechen) und das laufende Team. Klicken Sie auf ein Arbeitspaket oder ein Experiment, um die Zeile aufzuklappen: ein Eintrag öffnet seinen vollständigen Titel, die nächste Aktion, den Blockiergrund, die Evidenz und die Checkliste; ein Lauf öffnet seine Frage, Hypothese, Entscheidungsregel, Begründung und Zeitangaben. Ein weiterer Klick klappt sie wieder zu. Ein interner Schritt, der in `parent` das von ihm bediente gated-Element nennt, ist in dieses Element eingebettet und erscheint, wenn das Element aufgeklappt wird; ein gated-Element, das in Bearbeitung ist, ist standardmäßig aufgeklappt. Eingebettete Schritte verhalten sich wie Zeilen auf oberster Ebene — klicken zum Auf- und Zuklappen, mehrere Zeilen gleichzeitig offen — und sie sind nach der wahrscheinlichen Ausführungsreihenfolge geordnet: in Bearbeitung zuerst, dann todo, blocked, in review und die erledigten zuletzt, innerhalb eines Bereichs mit dem ältesten Zeitstempel zuerst. Der Kopf `Work items` trägt außerdem ein Auswahlfeld `Blocker decisions`: `Human` behält neue Blocker für Sie, `Advisor` schickt sie an den Advisor, der seine Antwort mit `research_decision` festhält, und das Element geht zum vereinbarten nächsten Schritt statt auf blocked. Ein Bereich `Literature` zeigt die Leseliste, die das Team mit `research_literature` pflegt: vom Agenten definierte Kategorien (verwandte Arbeiten, Methoden, Modelle, Datensätze …), eine Karte pro Zotero-Eintragsschlüssel mit dem Titel des Papers und eine aufgeklappte Markdown-Notiz mit `\cite{key}`, Einfügen-in-den-Composer- und Öffnen-in-Zotero-Aktionen. Die Bereiche Architektur, Arbeitspakete, Experimente, Literatur und Team lassen sich über ihre Überschriften zuklappen (geöffnet ein Pfeil nach unten, geschlossen nach rechts), der Zustand wird auf diesem Rechner gemerkt, und jede geöffnete Liste scrollt in ihrer eigenen, höheren Karte; ist sie beim ersten oder letzten Eintrag angekommen, scrollt das Mausrad weiter durch das ganze Panel. Jede Literaturkategorie lässt sich einzeln aufklappen und ist standardmäßig zugeklappt, der offene Zustand wird ebenfalls auf diesem Rechner gemerkt, und Arbeits- und Laufzeilen tragen einen @-Knopf, der einen kurzen Verweis in das Chat-Eingabefeld einfügt. Ein neuer Bereich `Recent activity` führt Fortschrittsnotizen, Entscheidungen, Belege und Statusänderungen der Arbeitspakete zusammen, neueste zuerst; er steht neben `Literature` in einer zweispaltigen unteren Zeile, wenn beide Bereiche geöffnet sind, und beide lassen sich weiterhin einzeln zuklappen.

Architekturkarten sind Knoten-Kanten-Diagramme, die als JSON unter `.research/architecture/` liegen, eine Datei pro Karte. Der Agent liest und aktualisiert sie mit dem Werkzeug `research_architecture`, damit das Diagramm mit dem Design Schritt hält statt in einer Folie zu veralten. Das Diagramm wird für den Agenten ausgelegt: Beim Speichern wird jede Beschriftung vermessen und die Kästen werden mit dagre platziert, wobei ein Fluss von links nach rechts bevorzugt und nur dann auf oben nach unten zurückgefallen wird, wenn das in der Seitenleiste eindeutig besser lesbar ist, sodass nichts von Hand positioniert wird. Karten, die vor diesem Layout gespeichert wurden, werden beim Lesen durch das Panel auf dieselbe Weise ausgelegt. Weil der Agent das gerenderte Bild nicht sehen kann, prüft `op=check` das Ergebnis numerisch — überlappende oder zu nahe Kästen, Kästen außerhalb der Zeichenfläche, sich kreuzende Kanten und Kanten, die durch einen Kasten laufen — und `op=arrange` legt eine Karte neu aus, die das Bearbeiten nicht retten kann. Eine Karte erscheint als interaktive React-Flow-Zeichenfläche im Panel: Jeder Knoten zeigt ein farbiges Art-Abzeichen über seinem Titel, dann bis zu drei Zeilen Beschreibung; Kanten tragen ihre Beschriftungen; zeigt man auf einen Knoten, erscheinen Art und ID als zwei gerahmte Abzeichen über der Zusammenfassung; Ziehen oder Verschieben der Zeichenfläche blendet die Hover-Karte aus, bis das Ziehen endet; ein Auswahlrahmen über Knoten wählt sie aus, und die Auswahl lässt sich in die Unterhaltung zitieren; was festgehalten werden soll, wird als Notiz an der Karte gespeichert, die der Agent vor seiner Antwort liest. Ein Arbeitspaket kann Architekturkarten in seiner Assoziationsliste `architectures` nennen; das aufgeklappte Element zeigt sie als Schaltflächen, und ein Klick klappt den Architekturbereich auf und öffnet diese Karte. Karten- und Knotenbeschreibungen sind Zusammenfassungen mit höchstens 120 Zeichen; die Hover-Karte zeigt die vollständige Zusammenfassung, und längere Details gehören in Notizen. Der Tab registriert sich über `dsh-better-sidebar`, wenn dieses Plugin installiert ist, und fällt sonst auf die native rechte Seitenleiste zurück.

Das Panel wird als eigenes Modul unter `panel/` ausgeliefert, getrennt vom Einstellungsformular, sodass es einzeln aktiviert oder deaktiviert werden kann. Es erscheint in jeder Unterhaltung als Tab in der rechten Seitenleiste.

Der Team-Bereich listet jedes aktive Mitglied des laufenden Teams, den Lead zuerst: Name, Rolle, Modell und ob das Mitglied läuft, untätig ist, startet oder fehlgeschlagen ist, dazu das Arbeitspaket, das es besitzt. Er liest das laufende Team aus dem Subagent-Baum des Lead und ist damit eine Ansicht des laufenden Zustands, kein Protokoll; wenn eine ältere Sitzung ihre Teammitglieder erstellt hat, bevor Subagenten Namen trugen, stellt das Panel ihre Namen aus den `team/member`-Einträgen der Sitzung wieder her, statt Sitzungs-IDs zu zeigen. Es listet die eigenen Teammitglieder des Presets: Namen von Standardrollen, Kinder, die beim Start durch `spawn_teammate_with_model` erfasst wurden, und Mitglieder aus älteren Rollenlisten. Archivierte Mitglieder sind in diesem Bereich ausgeblendet; `research_team_member op=list` meldet sie weiterhin mit ihrem Grund und dem aufgezeichneten Trigger. Subagenten, die andere Plugins unter demselben Lead erstellen, werden nicht angezeigt.

Der Designer verantwortet die Karten, die die Methode beschreiben, und der Builder die Karten, die die Implementierung beschreiben, in den Gruppen, die das Projekt definiert; der Advisor liest sie, bevor er eine Design- oder Implementierungsentscheidung prüft, und der Reviewer gleicht sie am Ergebnisse-Gate ab. Ziehen Sie mit der mittleren Maustaste, um die Zeichenfläche zu verschieben, zoomen Sie über die Werkzeugleiste, und ziehen Sie einen Rahmen über Knoten, um sie für eine Annotation auszuwählen.
Der Experimentbereich listet zuerst alle unvollendeten Läufe — laufend, genehmigt aber nicht gestartet in einer sichtbaren Warteschlange, auf Genehmigung wartend und geplant — dann alle abgeschlossenen Läufe (über den Schalter `Completed: {count}` mit Gesamtzahl) und zeigt, wie lange jeder Lauf läuft oder gelaufen ist. Jeder Lauf folgt einem ausdrücklichen Lebenszyklus (geplant, wartet auf Genehmigung, genehmigt, läuft, abgeschlossen, gestoppt, fehlgeschlagen oder abgelehnt), und der Agent steuert ihn mit dem Werkzeug `research_experiment`: register schreibt Entscheidungsregel, Seeds und Budget; start verweigert den Start, bis die nutzende Person genehmigt oder der Projektmodus automatisch ist; finish hält abgeschlossen, gestoppt oder fehlgeschlagen mit Begründung fest. Der Abschnittskopf trägt einen Genehmigungsschalter (Genehmigung erforderlich / automatisch), ein auf Genehmigung wartender Lauf zeigt Schaltflächen zum Genehmigen und Ablehnen, die in sein Manifest schreiben, und die Liste scrollt in ihrem eigenen Kasten, sobald sie wächst.

## Worklog und Zusammenarbeit

Das Worklog ist der Nachweis. Sein Zustand liegt als JSON unter `.research/worklog/`: `plan.json` und je eine Datei `items/<id>.json` pro Arbeitspaket. Geschrieben wird es von den Werkzeugen — `research_worklog` (init, list, get, note, progress, update, claim, gate, plan), `research_decision`, `research_evidence`, `research_design` und `research_state` für einen Lesezugriff auf den gesamten Teamzustand. `.research/worklog/PROGRESS.md` ist das fortlaufende englische Fortschrittslog, das `op=note` schreibt; das JSON ist maßgeblich, und es gibt keinen PLAN/INDEX/Karten-Spiegel zum Bearbeiten.

Ein Arbeitspaket trägt einen Owner, einen Status (`todo`, `in_progress`, `in_review`, `blocked`, `done`, `canceled`), eine nächste Aktion, optional Evidenz und Checklistenpunkte sowie eine Art: interne Schritte und gated-Lieferungen. Jeder interne Schritt muss ein vorhandenes gated-Element als `parent` nennen; ein gated-Element steht auf oberster Ebene und darf keinen parent haben, die Hierarchie ist also höchstens eine Ebene tief. Ein vorhandenes internes Element ohne gültigen gated-parent wird abgelehnt, bis es mit einem solchen repariert oder in gated umgewandelt ist. Übernommen wird mit `op=claim`, und es verweigert, ein Element zu übernehmen, das ein anderer Owner hält. Ein offener Schritt, der einem Element in `in_review` hinzugefügt wird, setzt dieses Element auf `in_progress` zurück, und ein Element in `done` oder `canceled` lehnt neue offene Schritte ab, sodass ein Review immer seine Schritte abdeckt. Statuswechsel folgen einer Tabelle: `todo -> in_progress -> in_review -> done`, mit `blocked` und `canceled` als Nebenstatus; `blocked` verlangt einen Grund, ein Gate verlangt mindestens einen Evidenzeintrag oder einen notierten Checklistenpunkt, und jeder Wechsel wird in der Historie des Elements festgehalten. Am Gate hält der Owner die Checkliste mit Evidenz, die Ausführungszusammenfassung und den Bereich `base..head` fest, und das Element wandert nach `in_review`; ein Arbeitspaket kann Lieferdateien tragen: Das Panel zeigt eine Schaltfläche pro Datei, und ein Klick öffnet sie in der rechten Seitenleiste. Registrieren Sie sie mit `research_worklog` op=update und `deliverables: [{ label, path }]`, wobei `path` relativ zur Projektwurzel ist (oder `url` für einen http(s)-Link). Text, Quellcode, Markdown, HTML, CSV, Bilder, PDF und Office-Dateien öffnen in einem Vorschau-Tab der Seitenleiste; ein Archiv, eine Mediendatei oder ein binäres Lauf-Artefakt, das diese Vorschau nicht darstellen kann, geht an die Standardanwendung des Systems. Der Reviewer hält PASS/FAIL fest; `done` bleibt die Abnahmeaktion der nutzenden Person: Die Seitenleiste zeigt `Confirm` / `Send back` an jedem Element in `in_review`, und das Modell schreibt sie nie.

```text
research_worklog op=init                 # plan.json, no views
research_worklog op=update kind=gated    # a gate that needs the user
research_worklog op=claim                # take it as your role
research_worklog op=gate                 # in_review with evidence
research_state                           # the whole team state in one read
```

Mit eingeschalteter Team-Zusammenarbeit injiziert der Host zusätzlich seine eigene Agent-Teams-Richtlinie, die `team_task_*` als gemeinsames Aufgabenboard nennt. Der Nachweis bleibt hier: Team-Aufgaben dienen nur internen Zuweisungen, die keinen dauerhaften Eintrag brauchen, und Gates, Evidenz, Entscheidungen, Lauf-Manifeste und Nutzerabnahme bleiben in `.research/worklog/` und `runs/`. Eine abgeschlossene Team-Aufgabe ersetzt nie ein Gate im Worklog.

`docs/` ist das, was der Nutzer liest, deshalb gilt dort eine einheitliche Benennungsregel. Nummern gibt es nur für eine Reihe: Eine Berichtsreihe nummeriert ihre Ordner `001-<slug>` — drei Ziffern, nur anhängend, nie neu nummeriert, Lücken erlaubt — und führt Nummer, Titel, Datum und Item-ID in `docs/reports/INDEX.md`. Ein Design ist eine Datei `docs/design/<design-id>.md`, das Paper ist `main.tex` mit `NN-<slug>.tex`-Abschnitten, eine gemeinsame Abbildung ist `docs/figures/fig-<slug>.<ext>`; jede andere Abbildung liegt bei ihrem Dokument. Ein Liefergegenstand hat genau eine kanonische Datei: Formate teilen den Stamm (`report.md` und `report.docx`), eine Überarbeitung ersetzt die Datei statt `final` oder `v2` anzuhängen, und Namen sind ASCII-Slugs, während der Text der Sprache des Nutzers folgt. Jeder Pfad wird in den `deliverables` des Items eingetragen.

Die vollständige Disziplin steht im Preset-Prompt und in der `AGENTS.md` des Projekts.

## Git-Workflow

Der Modus initialisiert die dauerhafte Nachverfolgung, wenn substanzielle Arbeit beginnt, und der Agent beurteilt, ob eine Anfrage echte Arbeit oder eine einfache Frage ist. In einem Workspace, der noch kein Repository ist, ruft der Agent `research_workspace_init` auf, das `.research/worklog/` mit `plan.json` füllt und `git init` ausführt. Er erstellt nie ein verschachteltes Repository und committet nie das Gerüst.

Destruktive oder riskante Änderungen laufen auf einem nach dem Schritt benannten Branch, etwa `task/<title>+<id>` (der Work-Item-ID, gated oder intern), statt den Standardbranch direkt zu bearbeiten. Das Element hält Base- und Head-Commit fest, und der Reviewer liest `git diff <base>..<head>` als Grundlage der Codeprüfung und führt die Abnahmeprüfungen erneut aus.

Ein Branch wird erst zusammengeführt, nachdem das Element abgenommen ist, und dann gelöscht. Generierte Artefakte wie Datensätze, Checkpoints, Logs und Caches bleiben außerhalb des Repositories. Ist das Projekt kein Git-Repository, stützt sich die Prüfung auf einen Dateihash-Snapshot und die auf dem Element festgehaltenen Belege.

## Worklog

Arbeit, die sich über Sitzungen erstrecken kann, führt ein kleines, begrenztes Protokoll neben dem Code, an der Projektwurzel. `.research/worklog/plan.json` hält Ziel, aktuellen Meilenstein, nächste Aktion, Blocker und datierte Entscheidungen; je eine Datei `items/<id>.json` hält ein Arbeitspaket. `.research/worklog/PROGRESS.md` ergänzt eine kurze, fortlaufende englische Erzählung, die ein Agent zum Wiederaufnehmen liest, ohne den Zustand der Elemente zu verdoppeln.

Beim Wiederaufnehmen ruft der Agent `research_state` auf und liest dann den einen Eintrag, den er übernimmt, nie den ganzen Speicher; `session_search` ist ein Rückfall, wenn die Sitzungshistorie verfügbar ist, nicht der Nachweis. Das Fortschrittslog ist durch das Tail-Limit des Lesers begrenzt, nicht durch Umschreiben der Historie. Die Werkzeuge schreiben den Speicher, sodass keine Sitzung eine Vorlage kopieren muss.

## Team-Modellprofile

Die Einstellungsseite verwaltet mehrere benannte Modellprofile für die Standard-Teammitglieder und verwendet für den nächsten Spawn das ausgewählte Profil.

Öffnen Sie:

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

Die Profilleiste oben auf der Seite:

- **Wechseln** Sie das Profil (Dropdown `Team profiles`), das das nächste Standard-Teammitglied verwendet.
- **New profile** fügt ein Profil mit acht leeren Rollenzeilen hinzu.
- **Profile name** benennt das ausgewählte Profil um. Namen sind erforderlich, eindeutig und höchstens 60 Zeichen lang.
- **Delete profile** löscht das ausgewählte Profil nach einem zweiten bestätigenden Klick. Das letzte verbleibende Profil kann nicht gelöscht werden.

Jedes Profil hat eine Zeile pro Standardmitglied:

- **Modell**: ein Dropdown mit den Modellen aller Provider und nicht anklickbaren Provider-Gruppenüberschriften. Die Auswahl eines Modells legt sowohl Provider als auch Modell fest.
- **Reasoning-Effort**: ein zweites Dropdown mit den für das ausgewählte Modell angegebenen Efforts sowie einer Option für den Modellstandard.

Ein leeres Modell bedeutet „Route des Lead übernehmen“; ein leerer Effort bedeutet „Modellstandard verwenden“. `spawn_teammate_with_model` liest den rollenspezifischen Standard des ausgewählten Profils, wenn `model` fehlt; ein explizites `model` überschreibt ihn. Ein Teammitglied, dessen Rolle keine konfigurierte Route hat, erbt die Route des Lead.

Die Routenauflösung findet beim Spawn statt und liest `$DSH_HOME/research-team-settings.json` direkt, bevor sie auf den In-Memory-Store zurückfällt, sodass eine Sitzung, die vor dem ersten Speichern der Plugins-Seite geöffnet wurde, die konfigurierten Routen dennoch auflöst. Das Team ist auf die acht Standardrollen beschränkt: `spawn_teammate_with_model` akzeptiert eine Rolle (oder einen Namen, der dieser Rolle entspricht), lehnt jeden anderen Namen ab, und allein die Rolle wählt die Route. Das Tool vergibt den Alias jedes Mitglieds selbst (`builder-1`, `builder-2`, …) und lehnt ein zweites aktives Mitglied derselben Rolle ab. Hat das aktive Profil keine Route für diese Rolle, erbt das Teammitglied die Route des Lead, und das Tool-Ergebnis trägt eine `diagnostics`-Notiz, die das sagt. Der Lead kann `research_team_routes` aufrufen, um die konfigurierte Tabelle zu lesen, statt Provider- und Modellnamen zu raten. Ein Ersatzmitglied, das `research_team_member op=reset` startet, nutzt dieselbe Route für die Rolle; sein Alias wird so erzeugt, dass jedes neue Kind die Regel des Hosts für dauerhafte Namen erfüllt.

Empfohlene Fähigkeitsstufen, als Ausgangspunkt und nicht als Regel:

| Rolle | Empfohlene Stufe | Begründung |
| --- | --- | --- |
| `designer` | Höchste | Ein Designfehler entwertet jeden Lauf |
| `advisor` | Höchste, andere Modellfamilie als der Designer | Unabhängige Kritik braucht eine andere Sicht |
| `builder` | Hoch | Codekorrektheit und langer Kontext |
| `reviewer` | Hoch, andere Modellfamilie als Builder und Runner | Die Evidenzprüfung braucht eine eigene Perspektive |
| `researcher` | Mittel bis hoch | Einschätzung von Baseline und SOTA |
| `writer` | Mittel | Strukturierte Texte aus geprüfter Evidenz |
| `data` | Mittel bis niedrig | Prozedurale Beschaffung mit Werkzeugen |
| `runner` | Mittel bis niedrig | Werkzeugzuverlässigkeit statt tiefer Schlussfolgerung |

Die gesamte Profilliste wird gemeinsam gespeichert, sodass ein Profilwechsel die in einem anderen Profil vorgenommenen Änderungen nicht verwirft. Die Seite validiert die Namen vor dem Speichern und zeigt den Fehlertext des Servers an, wenn ein Speichern abgelehnt wird.

Der Zeilenname ist entscheidend: `research-team-settings` muss an der **Paketwurzel** `dsh-research-team-preset` bleiben. Der Client-Modul-Scanner von DSH erkennt `dsh.client` nur bei exakten Paketwurzelzeilen; ein Subpfad-Name startet zwar das Host-Plugin, lädt aber nie die Seite.

### Wo Einstellungen gespeichert werden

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
      "name": "Schnelles Experiment",
      "roles": {
        "advisor": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    }
  ]
}
```

- `activeProfileId` benennt das Profil, das das nächste Teammitglied verwendet. Fehlt der Wert oder ist er unbekannt, fällt der Server auf das erste Profil zurück.
- Eine Legacy-Datei (`{ "roles": { ... } }` oder eine bloße Rollen-Map) wird im Speicher in ein einzelnes Profil namens `Default profile` migriert; die Datei wird beim nächsten Speichern in die Profilform umgeschrieben. Ein Legacy-`POST { "roles": ... }` aktualisiert nur das aktive Profil, sodass ältere Skripte die anderen Profile nicht entfernen können.
- Die JSON-Datei ist die Quelle der Wahrheit. Das Host-Plugin lädt sie beim Start; `getSettings()` und `modelForRole()` lesen sie erneut ein, sodass die Seite und das nächste Teammitglied die aktuellen Werte sehen.
- Eine fehlende oder vorübergehend nicht lesbare Datei behält den letzten guten In-Memory-Snapshot bei, statt ihn zu leeren.
- Die Einstellungsdatei ist **nicht** Teil dieses Repositorys. Sichern Sie sie separat. Sie gilt pro `DSH_HOME`, nicht pro Profil.
- Es werden keine Zugangsdaten gespeichert, nur Profilnamen und Provider-/Modell-/Effort-Strings.
- Gespeicherte Einstellungen werden ohne DSH-Neustart wirksam: Der Store liest die Datei erneut ein und der nächste Spawn löst das aktive Profil auf. Änderungen am Code dieses Plugins selbst erfordern weiterhin einen DSH-Neustart, da die Host-Hälfte eine WebSocket-/HTTP-Route und einen Slot auf der Plugins-Seite auf Host-Ebene registriert.
- Version 0.1.0 behebt einen Loader-Bug in früheren Builds: Die Datei kapselt Rollen unter `"roles"`, und der alte Loader übergab das gesamte Objekt an den Rollen-Normalisierer, was nach einem Neustart zu vollständig leeren Einstellungen führte. Der aktuelle Loader entpackt `"roles"`, migriert alte Dateien und unterstützt aus Kompatibilitätsgründen auch eine bloße Rollen-Map.

## Konfigurationsreferenz

| Einstellung | Ort | Hinweise |
| --- | --- | --- |
| Preset-ID | `cordis.patch.yml` | `research-lite` oder `research-team`; verwenden Sie beim Erstellen einer Sitzung eines davon. Teammitglieder erben `research-team`; der Research Mode nutzt vorübergehende Subagenten |
| Prompt | `prompt/` | Englischer gemeinsamer Kern, von `plugin/prompt.js` als Preset-Persona gemountet, plus der Rollenabschnitt pro Agent aus `prompt/roles/`; `plugin/roles.js` liefert die Briefs außerdem als eingebaute Skills zum manuellen Nachladen |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | Auf `false` setzen, um `spawn_teammate_with_model`, `research_team_member` und deren Service-Wrapper zu entfernen |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | Subagent-Provider des modeled Spawn-Tools; Standard `spawn` / `fork` |
| Zeile `research-team-settings` | `cordis.patch.yml` | Host-Zeile auf oberster Ebene; Paketwurzelnamen beibehalten |
| Zeile `dsh-research-team-panel` | `cordis.patch.yml` | Host-Zeile auf oberster Ebene für das Research-Seitenleistenmodul; über den Paketnamen eingebunden |
| Team-Modellprofile | `$DSH_HOME/research-team-settings.json` | Benannte Profile; das aktive Profil liefert provider/model/reasoningEffort für die acht Standardrollen |

## Funktionsweise

`cordis.patch.yml` deklariert zwei Presets, `research-team` und `research-lite`, samt Einstellungszeile auf oberster Ebene. `research-team` enthält die Prompt-Zeile, die Rollen-Brief-Zeile, die Tool-Zeilen und das modeled-teammates-Submodul. Die Prompt-Zeile mountet `prompt/core.md` für jedes Mitglied und hängt jedem Agenten den Brief seiner eigenen Rolle an; die Rollen-Brief-Zeile liefert `research-role-lead` und die acht Fach-Briefs weiterhin als integrierte Skills zum manuellen Nachladen. Das Preset bindet außerdem `@deepseek-ai/dsh-tool-subagent-control` und `@deepseek-ai/dsh-tool-agent-team` ein: Das Profil liefert die Subagent- und Agent-Team-Services, nicht die Tool-Pakete, deshalb existieren `list_agents`, `send_message`, `wait_agent`, `interrupt_agent` und `team_task_*` nur, wenn das Preset sie deklariert. Ein gestartetes Teammitglied erbt dieses Preset, statt ein zweites zu mounten, und das Spawn-Tool lehnt einen Teamkollegen als Aufrufer ab, sodass nur der Lead Teammitglieder anlegen kann.
- **Koordinationsregister**: `plugin/index.js` registriert einen englischen Registerabschnitt (`plugin:dsh-research-team-worklog`) im Preset-Bereich und stellt `research_project` bereit, um die aktuelle Projektwurzel aufzulösen.
- **Rollenbasiertes Routing und Mitglieder-Lebenszyklus**: `plugin/modeled-teammates.js` umschließt `subagents.startActivation` mit `AsyncLocalStorage` und injiziert `agentOptions` nur für einen modeled Spawn, einschließlich eines Ersatzes durch `research_team_member op=reset`. Es löst die Route aus `plugin/settings-file.js` auf (die Einstellungs-JSON, zur Spawn-Zeit gelesen) und fällt auf den In-Memory-Store zurück, sodass ein Preset-Submodul nie davon abhängt, dass die Einstellungszeile auf oberster Ebene den Store zuvor gefüllt hat. `research_team_member` archiviert über `workspaceRegistry.archiveSession(id, { stopActivity: true })`, stellt über `unarchiveSession` wieder her und hält jede Lebenszyklus-Änderung als fortlaufende Zeile in `.research/team/members.jsonl` fest; die Team-Liste im Panel überspringt die archivierten Zeilen. Das offizielle Agent-Teams-Paket bleibt unverändert. Cordis liefert Dienste als nachverfolgbaren Proxy; der Wrapper prüft daher seinen eigenen Property-Deskriptor statt der Methodenidentität.
- **Einstellungen**: `settings/index.js` lädt und speichert die Profil-JSON-Datei und bedient `GET/POST /api/dsh-research-team-settings`; `client/index.js` registriert den Profil-Editor der Plugins-Seite über `plugins.row.config`.
- **Aktualisierung**: `plugin/settings-store.js` hält den In-Memory-Snapshot, löst bei jedem Lesezugriff und jedem Spawn das aktive Profil auf und behält den letzten guten Snapshot, falls ein Lesevorgang fehlschlägt.

## Fehlerbehebung

### Einstellungen scheinen nach einem Neustart zurückgesetzt zu werden

Version 0.1.0 behebt die bekannte Ursache: Der alte Loader übergab das gesamte Objekt `{ roles: ... }` an den Rollen-Normalisierer und erzeugte vollständig leere Einstellungen. Aktualisieren Sie auf 0.1.0 oder höher, starten Sie DSH neu und prüfen Sie, dass:

- `$DSH_HOME/research-team-settings.json` existiert und die gespeicherten Profile enthält;
- alte `{ "roles": ... }`-Dateien als ein einzelnes Profil `Default profile` angezeigt und beim nächsten Speichern in die Profilform umgeschrieben werden;
- die Zeile `research-team-settings` exakt `dsh-research-team-preset` heißt;
- der aktuelle Host dieses Checkout ausführt und keine veraltete installierte Kopie.

### Jeder Teamkollege läuft auf dem Modell des Lead

Prüfen Sie die Spawn-Ausgabe über der ersten Nachricht des Mitglieds. Sie zeigt `requested=<provider>/<model> effort=<effort>`, wenn eine konfigurierte oder explizite Route angewendet wurde, und `requested=inherit (Lead route)` mit einer `note:`-Zeile, wenn keine Route passte. Eine `note:`, die die Rolle nennt, bedeutet, dass diese Rolle im aktiven Profil kein provider/model hat.

Zwei weitere Ursachen betreffen nicht die Einstellungsdatei:

- der Lead nutzte ein einfaches Delegationswerkzeug statt `spawn_teammate_with_model`, das die Route pro Rolle umgeht. Die Persona verlangt, dass der Lead dem modeled-Tool kein `model` übergibt und nie aus Unsicherheit über Namen zurückfällt;
- die Einstellungszeile wurde unter einem anderen `DSH_HOME` gespeichert als dem, das der laufende Host liest. Vergleichen Sie die von `research_team_routes` ausgegebene Zeile `settings file:` mit `echo $DSH_HOME`.

### Die Einstellungsseite erscheint nicht auf der Plugins-Seite

- Die Zeile muss die Paketwurzel sein, nicht `dsh-research-team-preset/settings`.
- Die Client-Hälfte benötigt nach der Installation einen DSH-Neustart und ein Neuladen des Browsers.
- Prüfen Sie, ob das Bundle im Profil aktiviert ist.

### Team-Tools fehlen

Aktivieren Sie [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) im selben Profil und starten Sie neu. Der Installer fragt nicht danach.

### Ein Arbeitspaket fehlt in der Seitenleiste

Das Research-Panel liest die Arbeitspakete aus `.research/worklog/items/`. Registrieren oder aktualisieren Sie eines mit `research_worklog`; das Panel übernimmt es innerhalb von fünf Sekunden.

### `spawn_teammate_with_model` ist nicht verfügbar

Das Submodul umschließt einen internen Subagent-Service. Ein DSH-Upgrade kann die Form der Aktivierung ändern. Prüfen Sie den Fehlertext; falls der Wrapper nicht installiert werden kann, setzen Sie `research-modeled-teammates.enabled: false`, starten Sie neu und verwenden Sie das Delegationswerkzeug des Profils.

### Das Preset wird nicht angezeigt

Bestätigen Sie, dass das Bundle installiert und aktiviert ist, starten Sie DSH neu und öffnen Sie eine neue Sitzung. Preset-Deklarationen werden beim Start geladen.

### `research_project` kann den Workspace nicht auflösen

Öffnen Sie das Arbeitsverzeichnis in der GUI als DSH-Projekt/Workspace oder übergeben Sie ein bekanntes Projekt; das Tool rät nicht.

## Bekannte Einschränkungen

- Das Modell-Routing pro Rolle ist ein interner Service-Wrapper, keine offizielle Agent-Teams-Erweiterung. DSH-Upgrades können es beschädigen; der Fallback ist oben dokumentiert.
- Abhängigkeiten auf Profilebene werden nicht automatisch installiert oder aktiviert. Dieses Repository dokumentiert sie, verwaltet sie aber nicht.
- Team-Modellprofile liegen in einer eigenständigen JSON-Datei unter `$DSH_HOME`; sie sind nicht Teil des Standard-Konfigurationsexports bzw. -Backups von DSH. Kopieren Sie die Datei, wenn Sie den Rechner wechseln.
- Das Modellmenü ist ein natives `<select>` mit Provider-Gruppen, keine durchsuchbare eigene Auswahlkomponente.
- Der Modus startet beim Sitzungsbeginn nicht automatisch acht Teammitglieder. Der Lead erstellt Rollen nach Bedarf der Aufgabe.
- Der Modus initialisiert niemals ein Repository innerhalb eines bestehenden Repositories und committet das Repository-Gerüst nicht von selbst.
- Mitglieder dürfen eine Subagent-Ebene nutzen; tiefere Delegation ist bewusst deaktiviert.

## Lizenz

MIT. Siehe [LICENSE](../LICENSE).

## Danksagungen

Basierend auf [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) und [Cordis](https://github.com/cordiverse/cordis). Das Preset hält seine Arbeit im Projekt-Worklog fest; die Team-Tools stammen aus dem offiziellen Agent-Teams-Profil-Bundle. Dank an die Plugin-Autoren und alle, die den Modus an echten Forschungsprojekten testen.

Beiträge und interne Entwicklungsnotizen stehen in [DEVELOPMENT.md](../DEVELOPMENT.md).
