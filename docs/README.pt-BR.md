# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.4.x](https://img.shields.io/badge/DSH-0.4.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**Um preset de agente do DSH que transforma uma sessão em uma pequena equipe de pesquisa coordenada.**

**Versão 0.6.3** · **Atualizado 2026-12-30**

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <strong>Português (Brasil)</strong> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## Visão geral

O Research Team Mode é um preset de agente do DSH para conduzir pesquisa de ponta a ponta em equipe, em vez de em um único chat. O Lead planeja o trabalho, mantém o worklog (um armazenamento JSON em `.research/worklog/` com um item por peça de trabalho, com portão ou interno), distribui o trabalho, integra os resultados e conversa com o usuário. Oito especialistas padrão cobrem revisão consultiva, literatura e evidências, obtenção de dados, desenho de experimentos, código, execuções, revisão independente e redação do artigo.

O modo é voltado a pesquisas que duram dias ou semanas, exigem evidências rastreáveis e se beneficiam de limites claros de função. Não é um modo de perguntas e respostas pontuais: o Lead cria apenas as funções que a tarefa realmente precisa.

O preset tem um único núcleo compartilhado para toda a equipe. `prompt/core.md` contém a disciplina compartilhada e é montado por `plugin/prompt.js`; a mesma linha acrescenta o brief do papel de cada agente a partir de `prompt/roles/`, de modo que o Lead recebe o brief do Lead e um colega recebe o brief registrado por `spawn_teammate_with_model`. Os briefs continuam disponíveis como skills `research-role-<role>` por meio de `plugin/roles.js` para uma recarga manual. Todo membro executa o mesmo preset com o mesmo prefixo compartilhado cacheável, carregando apenas as regras de que precisa.

**Research Mode (`research-lite`).** O mesmo pacote também declara uma predefinição para realizar pesquisa de ponta a ponta de forma independente. O agente principal mantém a aba Research, o worklog, as evidências, o design, os cartões de arquitetura, a admissão de experimentos e as ferramentas de literatura, cobre diretamente a revisão de literatura, a aquisição de dados, o design, a implementação, os experimentos, a verificação e a redação do artigo, e pode iniciar subagentes temporários para tarefas bem delimitadas. Selecione **Research Mode** ao criar uma sessão.

## Em resumo

| | |
| --- | --- |
| **Funções padrão** | 8: advisor, designer, researcher, data, builder, runner, reviewer, writer |
| **Fluxo** | Por portões: cada peça de trabalho é um item de trabalho; o registro JSON é o único estado, com um log de progresso em inglês somente de acréscimo; criar, assumir, executar, relatar, revisar, aceite do usuário |
| **Conclusão** | Um item com portão para em `in_review` e só o usuário o fecha; um passo interno é fechado pelo seu responsável |
| **Roteamento de modelos** | Provedor, modelo e esforço de raciocínio por função, definidos em um formulário na página de Plugins |
| **Git** | Inicializado pelo agente quando o trabalho substantivo começa; branches para mudanças destrutivas; mesclagem somente após a aceitação |
| **Worklog** | Armazenamento JSON em `.research/worklog/` mais um `PROGRESS.md` somente de acréscimo; nenhuma visão markdown gerada; a retomada lê `research_state` primeiro; cada turno também abre com um breve lembrete do registro sobre itens abertos, cartões ativos e execuções inacabadas |
| **Continuidade** | Um armazenamento por projeto, na sua raiz; uma sessão retomada chama `research_state` e lê o único item de que precisa; o armazenamento e o git carregam o estado entre sessões |
| **Runtime** | PTC (`run_code` + SDK gerado), uma camada de subagente por membro |

## Para quem

- Projetos de pesquisa que combinam revisão de literatura, implementação, experimentos e produção do artigo.
- Equipes que precisam de uma trilha de evidências que ligue cada afirmação à fonte, ao registro de execução ou ao log.
- Usuários que querem um advisor e um reviewer independente em vez de um único agente generalista.
- Trabalhos em que o usuário, e não o agente, deve tomar a decisão final de aceitação.

**Não indicado para:** perguntas factuais rápidas, edições em um único arquivo ou tarefas em que uma resposta única já basta. O modo orienta o Lead a responder perguntas simples diretamente e a mobilizar a equipe apenas para pesquisa substancial.

## Como o Lead fala com você

As respostas do Lead são comunicação científica, não um feed de status: primeiro a afirmação ou o resultado, com a evidência por trás (run id, conjunto de dados, métrica com incerteza e tamanho da amostra, fonte), depois o que permanece incerto e, por fim, o que você precisa decidir. Cada afirmação é rotulada como fato observado, inferência, hipótese ou questão aberta, e o método é explicado até o ponto de você conseguir acompanhar e continuar aprendendo.

A mecânica interna fica interna. Handoffs entre agentes, retentativas, erros de ferramentas, escrituração do worklog e o que a equipe aprendeu trabalhando não são repassados, a menos que mudem a leitura de um resultado ou bloqueiem uma decisão. Relatórios dos membros são traduzidos em afirmação, evidência e limites, não colados.

A divisão de trabalho é explícita: você define a direção científica e julga a evidência, e a equipe carrega a carga de busca, implementação, experimentação e verificação.

Suas perguntas são o contrato deste turno. Se você pede um panorama, uma lista de extensões ou uma decisão, a resposta entrega isso; um programa de pesquisa, um portão ou um critério de parada é adicional e nunca substituto. A resposta percorre suas perguntas na ordem, responde cada uma com sua evidência e o arquivo onde está o detalhe completo, e diz com clareza quando alguma ainda não pode ser respondida.

Um turno longo não é um turno silencioso. Se a equipe está trabalhando há mais de cerca de dez minutos, o Lead envia uma resposta intermediária curta: o que está decidido, o que ainda está sendo levantado e quando vem a próxima resposta, para você poder redirecionar antes que o compute seja gasto.

Um resultado negativo anterior restringe o método, os dados e o orçamento que o produziram, não a ideia. Antes de fechar uma direção, sua versão mais forte é enunciada e mostrada como falha; cada «não se pode afirmar» vem com a versão que poderia ser afirmada e a evidência que a sustentaria.

## Requisitos

O Research Team Mode é um **bundle DSH de nível de perfil**. O bundle não instala nem ativa os bundles de perfil que utiliza; o instalador de pacotes do DSH lida com dependências npm, e não com bundles de recursos. Ative as dependências no mesmo perfil primeiro.

| Capacidade | Provedor | Observações |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.4.x` | Desenvolvido com base em `0.4.1-alpha.1`; outras versões podem funcionar, mas não são garantidas |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | Compartilha o DAG de tarefas e as esperas de mudança por toda uma árvore de subagentes; os colegas são sessões filhas de subagente continuáveis, e o preset registra o trabalho em seu próprio worklog. As sessões do Research Team Mode habilitam a colaboração de equipe, inclusive workspaces antigos, então o botão `Colaboração entre agentes` não precisa ser definido à mão; o Research Mode não a habilita nem precisa deste pacote. |
| Runtime PTC | [`@deepseek-ai/dsh-tool-registry-ptc`](https://github.com/deepseek-ai/deepseek-harness) e [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | Parte da base do DSH; habilita `run_code` |
| Paridade com Agent Mode | [`@deepseek-ai/dsh-tool-cua`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-cordis`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-document`](https://github.com/deepseek-ai/deepseek-harness) | Tanto o Research Mode quanto o Research Team Mode montam as ferramentas oficiais do Agent Mode: `cua` (`tools.cua` no PTC), `cordis_inspect`, as ferramentas de Office `document_render`, `document_convert` e `document_recalculate`, o diretório de skills integrado do DSH via `skill-filesystem` e a descoberta de modelo do subagente. CUA exige a capacidade nativa de Computer Use do host; sem ela, a linha oficial retira a ferramenta e sua skill. O DSH 0.4.1 mantém Agent Mode como o único modo nativo visível, enquanto Research Mode e Research Team Mode seguem como presets de bundle separados. |

**Integrações opcionais.** Esses plugins são de outros autores. O preset funciona sem eles e não instala nenhum; adicione um apenas para ligar a equipe a ele:

- **Zotero** (`dsh-zotero`) — as ferramentas da biblioteca compartilhada (`zotero_*`) e o caminho de importação do paper-fetch. Sem ele, o trabalho bibliográfico usa Semantic Scholar, arXiv e a web, e a tabela de evidências continua registrando afirmação, fonte e localização.
- **Mnemon** (`dsh-mnemon`) — notas duráveis entre sessões (`mnemon_*`). Sem ele, o worklog e o `CHANGELOG.md` carregam a continuidade.

Se faltar uma dependência, o modo ainda pode carregar parcialmente, mas as ferramentas de equipe, o worklog ou a página de configurações ficarão indisponíveis. O gerenciador de plugins não solicita esses bundles nem os vincula automaticamente.

## Instalação

Este preset é distribuído como bundle DSH e publicado no npm como `dsh-research-team-preset`.

### Instalar pela página de Plugins do DSH

1. **Ative os bundles necessários** no perfil de destino: Agent Teams [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness). As integrações opcionais acima podem ser adicionadas agora ou depois.
2. Abra **Configurações → Plugins** e clique em **Adicionar**.
3. Cole a origem de instalação: `dsh-research-team-preset@0.6.3` para o pacote npm, `github:ZhanRuiXin/dsh-research-team-preset#v0.6.3` para fixar o código-fonte, ou `link:/absolute/path/to/dsh-research-team-preset` para um checkout local.
4. **Reinicie o DSH.** As linhas do preset e a metade cliente do bundle carregam na inicialização.
5. **Verifique se o bundle está habilitado** no mesmo perfil, depois **abra uma nova sessão** e escolha **Research Mode** ou **Research Team Mode** no seletor de modo.

### Instalar pela linha de comando

```text
dsh plugin add dsh-research-team-preset@0.6.3
```

Para fixar o código-fonte em vez do registro:

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.6.3
```

> O modo é um bundle no nível do perfil: instalá-lo em um perfil não o habilita em outro. Repita a instalação e os pré-requisitos em cada perfil.

## Primeira execução

Peça ao Lead para verificar o ambiente e o worklog antes de começar o trabalho de verdade:

```text
list_agents                    # create only the roles the task needs
research_project               # resolve the current project root
research_workspace_init        # seed .research/worklog/ JSON, no views
```

Uma primeira tarefa típica:

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_worklog (gated item at a user gate, internal item otherwise) -> send_message
Members: research_worklog op=claim -> work -> op=gate with checklist evidence and base..head -> send_message
Reviewer: independent PASS/FAIL with evidence through research_worklog op=update
Lead: summarize -> a gated item goes to user acceptance (done, set by the user); internal steps close on their own
```

## Equipe padrão

| Função | Responsabilidade |
| --- | --- |
| `advisor` | Avaliação independente da direção, do enquadramento, das afirmações centrais, da suficiência das evidências e da estratégia do artigo, além de um portfólio ranqueado de ideias candidatas e enquadramentos de inovação quando o Lead pede um. A revisão é construtiva por padrão: o que se sustenta, os poucos problemas que ameaçam o resultado, o menor reparo ou uma alternativa concreta para cada um, e então proceed / revise / stop. Apenas aconselhamento, não é um portão |
| `researcher` | Busca, obtenção e leitura detalhada de literatura, extração de evidências e uma tabela de evidências afirmação → fonte → localização. Primeiro busca na biblioteca compartilhada do Zotero, importa o artigo completo em sua versão formal com o PDF anexado quando falta uma obra necessária, remove duplicatas por DOI e título e compartilha as referências `zotero://` com a equipe |
| `data` | Obtenção de conjuntos de dados e pesos de modelos externos, incluindo disponibilidade da fonte e status de licença/acesso, ferramentas de download com retomada e tratamento de limites de taxa, verificação de integridade contra hashes do publicador, descompactação, contrato de manifesto, amostra pequena validada e registro de disco. Não escreve código de treinamento nem altera o protocolo de avaliação |
| `designer` | É responsável pelo documento de design do experimento: perguntas e hipóteses, protocolo e controles, linhas de base, ablações, métricas e plano estatístico, orçamento de computação e controle de mudanças de design enquanto as execuções estão em andamento; não escreve código de produção nem executa experimentos |
| `builder` | Código, configuração, pipelines de dados, testes e pontos de entrada reproduzíveis; sem treinamentos longos |
| `runner` | Inicia e monitora treinamento/avaliação; registra ids de execução, configurações, seeds, métricas, logs, checkpoints e caminhos de artefatos |
| `reviewer` | Verificação independente de notas de literatura, código, resultados e afirmações/citações do artigo; PASS/FAIL com evidências bloqueantes |
| `writer` | Rascunho do artigo em LaTeX: texto, seções, tabelas, legendas, citações e código de figuras; não executa experimentos nem altera código/modelos |

O Lead é responsável por esclarecer o objetivo, decompor o trabalho, gerenciar o registro, distribuir tarefas, integrar resultados, produzir resumos, montar os artefatos finais e fazer a entrega. Cada brief de papel nomeia as ferramentas que aquele papel executa e marca as somente leitura, e o brief do researcher define a busca na biblioteca, o arquivamento da lista de leitura e a captura de evidências como padrões que acontecem como parte do trabalho, e não sob pedido. Os membros podem usar uma camada de subagente para uma subtarefa delimitada; eles não podem criar colegas. O Lead mantém leve o próprio uso de ferramentas, prefere uma breve atualização ao usuário a outra chamada rotineira e deixa o trabalho profundo para o membro responsável. A delegação é o padrão: o Lead mapeia cada frente de trabalho para a sua função antes de começar, guarda para si apenas a integração e o canal com o usuário, e devolve ao dono um passo especializado no momento em que percebe que está fazendo esse trabalho sozinho. Só uma tarefa pequena de uma única frente de trabalho é a exceção; uma grande vai para a sua função. O Lead deixa o item de um membro sem assumir para o dono, usa `research_team_member op=reset` para entregar uma nova fase — ou o item de um membro morto — a um membro novo da mesma função com um handoff de worklog autônomo, e nomeia a divisão na sua primeira atualização, para que o usuário possa redirecionar antes que o compute seja gasto.

**Trocar um membro.** O DSH não exclui um companheiro de equipe: ele é uma sessão filha durável do Lead, e o host reserva seu nome no catálogo de subagentes do Lead durante toda a vida dessa sessão; nenhuma ferramenta ou API do host apaga a linha do catálogo ou libera o nome. O preset oferece o ciclo de vida que o DSH suporta por meio de `research_team_member`, que só o Lead pode chamar. Cada função tem no máximo um membro ativo: o primeiro companheiro de equipe que o Lead cria para uma função recebe o alias `builder-1`, e as criações seguintes recebem `builder-2`, `builder-3`, …; o Lead passa a função, não um nome personalizado, e se dirige ao membro pelo alias retornado, enquanto o owner do worklog continua sendo a função. `op=list` mostra membros ativos e arquivados. `op=archive` interrompe o membro, grava-o no arquivo durável do workspace para que não possa executar outro turno e o oculta do painel; o host continua listando-o em `list_agents` como inactive, e seu nome permanece reservado. `op=restore` desarquiva um membro e traz de volta a conversa anterior, mas se recusa enquanto existir outro membro ativo da mesma função. `op=reset` substitui um membro por um membro novo da mesma função sob o próximo alias e com contexto vazio, com o brief da função injetado e a rota da função aplicada, e depois arquiva a sessão filha antiga. Ele atende a dois casos: o membro perdeu o contexto de que sua função precisa, ou uma fase terminou e a próxima atribuição não compartilha nenhum fato com a sessão antiga (um novo design que não herda as premissas antigas, uma nova linha de experimentos, um novo entregável ou objeto de revisão). Antes de um reset numa fronteira de fase, confirme que o item do worklog contém o estado, a evidência e o próximo passo de que um sucessor precisa; passe `item` com o id do worklog para que a primeira tarefa seja gerada a partir desse item, `trigger` (`phase-boundary`, `context-pressure`, `session-recovery` ou `other`) para que a linha de arquivo registre o motivo, e quaisquer restrições adicionais em `prompt` (obrigatório a menos que `item` seja fornecido). Endereça o substituto pelo alias retornado, enquanto seu owner do worklog continua sendo a função. Não faça reset de um membro que ainda mantém estado não registrado, alterações não commitadas ou uma execução em andamento, e não faça reset por um ciclo de revisão ou de revisão por pares em andamento nem quando restam apenas um ou dois turnos; a expiração do cache sozinha não é motivo. O substituto é iniciado antes de o membro antigo ser arquivado, então um spawn com falha deixa a equipe inalterada; se o arquivamento em si falhar depois, o resultado traz um warning e o membro antigo pode ser arquivado de novo. Para pausar um membro em execução sem aposentá-lo, use `interrupt_agent`.

![Como o Lead encaminha o trabalho pela equipe](images/lead-flow-en.png)

*O Lead encaminha as atribuições para as oito funções especializadas; cada função devolve um artefato ao plano, às execuções, às evidências e ao rascunho compartilhados que o Lead integra.*

### Biblioteca compartilhada do Zotero

A biblioteca compartilhada também é acessível pela ferramenta `research_zotero` do preset, que fala diretamente com a API local do Zotero: as leituras não precisam de chave, a primeira escrita pede ao Zotero uma chave de API local que o usuário pode lembrar com "Sempre permitir" (o preset a guarda no armazenamento de credenciais do host, recorrendo a `~/.dsh/research-team/zotero-key.json` quando o perfil não compõe nenhum serviço de credenciais, de modo que escritas posteriores e reinicializações do DSH a reutilizam em vez de perguntar de novo, e primeiras escritas paralelas entram em uma única solicitação de autorização), e cada mudança é acrescentada a `.research/library-log.jsonl`. Ela cobre todo o ciclo de vida de uma entrada — `search` com limite/deslocamento e escopo por etiqueta ou coleção, `create`, `update`, etiquetas e pertencimento a coleções, notas filhas (`note`, `noteUpdate`, `noteDelete`) — e mais o que uma entrada precisa: `attach` executa o upload em três fases do Zotero que coloca o PDF de um artigo na biblioteca, `export` devolve BibTeX, BibLaTeX, RIS ou CSL JSON, `annotations`, `fulltext` e `file` leem os destaques, o texto indexado e o caminho de um PDF, `fields` lista os campos válidos de um tipo de item, e renomear, mover ou excluir coleção, buscas salvas e a lixeira (`delete`/`restore`) cuidam do resto. Edições de etiqueta e de coleção fazem leitura-mesclagem-escrita sob a versão do item, de modo que uma edição concorrente falha em vez de sobrescrever; operações destrutivas exigem `confirm: true` e apenas movem objetos para a lixeira. As ferramentas de escrita `zotero_*` do host mantêm seu cartão de plano por mudança, então use-as quando o usuário quiser revisar cada mudança.

O researcher trata a biblioteca Zotero do usuário como a fonte de literatura compartilhada da equipe. Ele busca nas coleções e nos itens existentes antes da web aberta, reutiliza os PDFs anexados e os trechos de anotação, e importa um artigo ausente apenas em sua versão formal de registro, com o PDF anexado e arquivado em uma coleção do projeto. As importações passam por `research_zotero` por padrão, então a equipe pede a chave da API local uma vez em vez de um cartão de plano por escrita; as ferramentas de escrita `zotero_*` do host ficam reservadas para o caso em que o usuário pede para revisar cada mudança. As importações removem duplicatas por DOI e título, não mexem nas etiquetas nem nas coleções do usuário e registram a referência de item `zotero://` na tabela de evidências e nas evidências do item, para que cada colega leia o mesmo artigo e o reviewer possa conferir por amostragem as mesmas páginas. Quando o texto completo está atrás de um paywall ou só existem metadados, o researcher registra o link e marca a evidência como somente metadados, em vez de importar um substituto.

### Revisão consultiva

O advisor é um co-pensador científico, não um guardião. Primeiro nomeia o que se sustenta no plano e por quê, depois no máximo três problemas ordenados pelo quanto ameaçam o resultado, cada um ligado a um passo, uma afirmação ou um número específicos. Cada problema vem com o menor reparo que tornaria o plano aceitável, ou uma alternativa concreta com seu trade-off; uma rejeição seca não é uma revisão. Ele separa “isto não consegue responder à pergunta” de “isto funciona, mas é mais fraco ou mais caro”, declara a condição sob a qual o plano passa a ser aceitável e termina com proceed, revise com as mudanças necessárias ou stop com a direção a seguir em vez dela. Julga pelo padrão ao qual o projeto realmente se comprometeu e o nomeia, em vez de supor o mais exigente: um plano sólido para o objetivo declarado não é um fracasso porque uma afirmação mais forte exigiria mais evidência, e um alvo errado é levado à parte como decisão de escopo para você. Quando falta a evidência necessária para julgar, nomeia o teste ou a fonte mais barata que resolveria a questão. Um plano sólido recebe endosso claro em vez de objeções fabricadas, e um stop sempre traz uma direção substituta. Continua sendo aconselhamento: o Lead decide e o reviewer permanece o gate independente PASS/FAIL.

Cada consulta é preparada pelo Lead em vez de repassar a conversa. O Lead traduz o que o usuário perguntou na decisão que o advisor deve responder, com a afirmação ou o plano em questão, a evidência atual e seu alcance, as opções na mesa, as restrições e o que o usuário precisa da resposta; uma pergunta vaga ou sobrecarregada é afinada primeiro, e a mensagem original do usuário e o histórico interno da equipe não são repassados. O advisor é consultado uma vez por ponto de decisão, não para confirmar o que o Lead já consegue defender com evidência nem para resumir o próprio trabalho do Lead, e a resposta chega ao usuário como conclusão científica e como a decisão que ela deixa em aberto, não como texto repassado.

Quando a tarefa precisa de um ponto de inovação, o Lead envia um brief de idealização separado, nomeando a lacuna, a evidência e seu alcance, as restrições e o orçamento. O advisor responde com um pequeno portfólio ranqueado de ideias distintas e testáveis, cada uma com sua novidade em relação ao trabalho anterior mais próximo, o experimento mínimo que a refutaria, o principal confundidor ou risco e um custo aproximado. O Lead escolhe qual ideia registrar com `research_decision`; o designer continua responsável pelo protocolo formal, e uma revisão mantém o formato proceed / revise / stop.

## Propriedade do design

O Lead não redige o design do experimento. No trabalho com forte ênfase em design, o designer é responsável por um documento de design no espaço de trabalho do projeto (`docs/design/<name>.md` ou o local de design já existente no projeto): a pergunta e as hipóteses, o protocolo e os controles, as linhas de base, as ablações, as métricas e o plano estatístico, o orçamento de computação e um registro de mudanças de design feitas enquanto as execuções estão em andamento.

O builder implementa o design, o runner o executa e o reviewer verifica, no gate de proposta, se o design consegue responder à pergunta e, no gate de resultados, se a execução correspondeu a ele. O advisor dá uma leitura científica independente no gate de proposta. O Lead confirma que o documento de design existe e que as entradas do researcher e de data estão prontas, e então admite ou devolve a etapa. No trabalho liderado pela implementação, o builder redige o design e o advisor o revisa uma vez.

Em um gate final ou de alto risco, o reviewer pode iniciar um subagent de escopo limitado, descartável, que não escreve e com contexto limpo, como uma segunda verificação independente. O subagent recebe um pacote de revisão autônomo; seu PASS/FAIL é consultivo, e o reviewer registra o veredicto. Ele não é um teammate, não aparece no painel da equipe, e o reviewer volta à própria revisão quando `subagent` ou a profundidade de delegação não estiverem disponíveis.

## Escopo de escrita

Cada função escreve apenas dentro do seu próprio escopo de escrita. O advisor e o reviewer não escrevem nada; o researcher é dono de `literature/`, `notes/` e `.research/docs/`; data é dono de `data/`, `manifests/`, scripts de download em `scripts/`, `reports/` e `docs/reports/`; o designer é dono de `docs/design/`, `.research/designs/` e `.research/architecture/`; o builder é dono de `src/`, `configs/` e `tests/`; o runner é dono de `runs/`, `logs/` e `checkpoints/`; o writer é dono de `docs/paper/` e `docs/figures/` (com os antigos `paper/` e `figures/` aceitos para projetos existentes); o Lead não tem ferramentas de arquivo ou comando e registra seu trabalho de integração pelo registro. Leitura, busca e a nota de anotação em um cartão de arquitetura continuam abertas a todos. `docs/` guarda apenas entregáveis voltados ao usuário; o estado interno fica em `.research/`.

O escopo de escrita é um contrato, não uma preferência: uma mudança que pertence a outra função é reportada ao seu dono em vez de ser escrita pelo membro errado. O advisor inicia em somente leitura porque apenas raciocina; toda outra função, o reviewer incluído, herda a permissão de sandbox do Lead e mantém as ferramentas de arquivo e comando que são negadas ao Lead, porque fazem o trabalho especializado. Ainda assim uma revisão não muda nada: o escopo de escrita do reviewer é vazio, então ele relata o que precisa mudar em vez de mudar, e declara o que executou e o que esses comandos escreveram. Qualquer colega que realmente precise escrever fora do seu escopo de escrita recebe uma exceção explícita do Lead, registrada no cartão antes do trabalho começar.

Antes de um item de trabalho ir para in_review, o membro responsável ou o Lead executa `research_scope_check` com a função e os caminhos alterados ou os commits base e head. Uma violação é corrigida movendo a mudança para a função responsável, ou registrando a exceção que o Lead aprovou; nunca ampliando o escopo de escrita no meio do item. Um projeto pode restringir ou ampliar um escopo de escrita em `AGENTS.md` ou no cartão, e para essa etapa o cartão prevalece, para que uma sessão posterior leia a mesma regra.

## Admissão de experimentos

O poder de computação é gasto em uma decisão, não em atividade. Antes de uma execução que vá além de um teste de fumaça trivial, o documento de design ou o worklog registra a pergunta que a execução resolve, a hipótese, o resultado esperado e o tamanho de efeito que contaria como apoio, o resultado que a refutaria, o critério de parada, a linha de base a superar, o piloto mais barato e o orçamento. Uma execução sem esse registro não é admitida, e a regra precisa poder responder "parar".

A equipe faz o piloto primeiro: a menor configuração que ainda possa falhar a hipótese, julgada contra o limite pré-registrado, e só então uma decisão explícita de escalar. Se o piloto não atingir o limite, a linha para, o resultado negativo é registrado e reportado, e não se acrescentam seeds nem variantes para diluir a diferença. Muda-se uma variável por vez, uma mudança de protocolo no meio da execução é registrada com o motivo, e uma execução também é limitada pelo orçamento, pela repetição da mesma falha duas vezes e por uma métrica que parou de se mover.

O Lead admite a execução, o runner se recusa a iniciá-la sem o registro prévio e o reviewer verifica no portão de resultados se a execução correspondeu à regra pré-registrada e se uma decisão de parada foi respeitada em vez de anulada.

## Continuidade entre sessões

Uma sessão é uma conversa, não o projeto: o worklog e o git carregam o trabalho, enquanto o chat, a equipe e os jobs em segundo plano não sobrevivem à sessão. Antes da primeira ação substantiva em um projeto que já tem um worklog, o agente chama `research_state` e lê o único item que está assumindo antes de planejar ou gastar compute.

O worklog fica na raiz do projeto devolvida por `research_project`, não em um subdiretório de sessão, então toda sessão sobre o projeto compartilha um único armazenamento. O armazenamento em `.research/`, o git e a memória são duráveis; `.research/worklog/PROGRESS.md` é a narrativa somente de acréscimo, e as conversas dos colegas e os jobs em segundo plano vivem apenas na sessão. Tudo o que uma sessão posterior precisa saber é registrado pelas ferramentas antes que a sessão termine.

Uma execução ou job longo que sobrevive ao turno deixa seu identificador de job ou terminal, host, hora de início, conclusão esperada e regra de decisão nos campos `next` e `evidence` do item. Ao retomar, o agente verifica a vitalidade primeiro, e uma execução órfã é reconciliada e apresentada ao usuário como adotar, reiniciar ou parar, em vez de rodar duas vezes em silêncio. Um item de trabalho mantido por uma sessão que não existe mais é reportado ao usuário para reabertura, nunca assumido.

## Barra lateral de pesquisa

<img src="images/panel-en.png" alt="Painel de pesquisa com dados ilustrativos de projeto" width="100%">

*A barra lateral de pesquisa com um projeto de demonstração neutro: todas as nove funções, cartões de arquitetura agrupados por categoria, itens de trabalho, incluindo um concluído, três experimentos de exemplo e três entradas sintéticas de lista de leitura.*

O preset acrescenta uma aba Research à barra lateral direita. Ela responde o que a equipe está fazendo agora, o que está travado e o que vem a seguir: o objetivo do plano, os itens de trabalho ativos do armazenamento JSON (os finalizados ficam atrás de um botão `Completed: {count}`), as execuções com seu ciclo de vida e estado de aprovação (as finalizadas ficam atrás do mesmo botão `Completed: {count}`, e só um diretório em `runs/` que traga um `manifest.json` conta como execução), os cartões de arquitetura em seus grupos definidos pelo projeto (cada grupo é um cartão com borda, com seu nome em uma célula fixa à esquerda e seus chips quebrando linha à direita) e a equipe ativa. Clique em um item de trabalho ou em um experimento para expandir a linha: um item abre seu título completo, próxima ação, motivo do bloqueio, evidências e checklist; uma execução abre sua pergunta, hipótese, regra de decisão, motivo e tempos. Clicar de novo recolhe. Um passo interno que nomeia em `parent` o item com portão que ele serve fica aninhado dentro desse item e aparece quando o item é expandido; um item com portão em andamento é expandido por padrão. Os passos aninhados se comportam como linhas de topo — clique para expandir ou recolher, várias linhas abertas ao mesmo tempo — e são ordenados pela provável ordem de execução: em andamento primeiro, depois todo, blocked, in review, e os finalizados por último, com o carimbo mais antigo primeiro dentro de cada faixa. O cabeçalho `Work items` também traz um seletor `Blocker decisions`: `Human` guarda novos bloqueios para você, `Advisor` os envia ao advisor, que registra sua resposta com `research_decision` e o item segue para o próximo passo acordado em vez de blocked. Uma seção `Literature` renderiza a lista de leitura do projeto que a equipe mantém com `research_literature`: categorias definidas pelo agente (trabalho relacionado, métodos, modelos, conjuntos de dados …), um cartão por chave de item do Zotero mostrando o título do artigo, e uma nota markdown expandida com `\cite{key}`, ações de inserir no compositor e de abrir no Zotero. As seções de arquitetura, itens de trabalho, experimentos, literatura e equipe recolhem a partir de seus títulos (uma seta para baixo quando abertas, uma seta para a direita quando fechadas), lembram esse estado nesta máquina e rolam dentro do próprio cartão, mais alto, onde a roda continua rolando o painel quando uma lista chega à primeira ou à última linha. Cada categoria de literatura recolhe por conta própria e começa recolhida, com o conjunto aberto lembrado nesta máquina, e as linhas de item de trabalho e de experimento trazem um botão @ que insere uma referência curta no campo de entrada do chat. Uma nova seção `Recent activity` reúne notas de progresso, decisões, evidências e mudanças de estado dos itens de trabalho, mais recentes primeiro; ela fica ao lado de `Literature` em uma linha inferior de duas colunas quando as duas seções estão abertas, e cada uma continua recolhível separadamente.

Os cartões de arquitetura são diagramas de nós e arestas armazenados como JSON em `.research/architecture/`, um arquivo por cartão. O agente os lê e atualiza com a ferramenta `research_architecture`, para que o diagrama acompanhe o design em vez de se desatualizar em um slide. O diagrama é disposto para o agente: salvar mede cada rótulo e posiciona as caixas com dagre, preferindo um fluxo da esquerda para a direita e recorrendo de cima para baixo só quando isso é claramente mais legível na barra lateral, então nada é posicionado à mão. Cartões salvos antes dessa disposição existir recebem a mesma disposição quando o painel os lê. Como o agente não vê a imagem renderizada, `op=check` audita o resultado numericamente — caixas sobrepostas ou muito próximas, caixas fora da tela, arestas que se cruzam e arestas que passam por dentro de uma caixa — e `op=arrange` recompõe um cartão que a edição não consegue salvar. Um cartão é renderizado como uma tela React Flow interativa dentro do painel: cada nó mostra um selo colorido de tipo acima do título e depois até três linhas de descrição; as arestas trazem seus rótulos; passar o mouse sobre um nó mostra seu tipo e id como dois selos em caixa acima do resumo; arrastar ou deslocar a tela dispensa o cartão de foco até o arrasto terminar; arrastar uma caixa sobre os nós os seleciona, e a seleção pode ser citada na conversa; o que vale guardar é armazenado no cartão como uma nota que o agente lê antes de responder. Um item de trabalho pode nomear cartões de arquitetura em sua lista de associação `architectures`; o item expandido os mostra como botões, e clicar em um deles expande a seção de arquitetura e abre aquele cartão. Descrições de cartão e de nó são resumos limitados a 120 caracteres; o cartão de foco mostra o resumo completo e detalhes mais longos pertencem às notas. A aba se registra por `dsh-better-sidebar` quando esse plugin está instalado e, caso contrário, recorre à barra lateral direita nativa.

O painel é distribuído como um módulo próprio em `panel/`, separado do formulário de configurações, para poder ser ativado ou desativado isoladamente. Ele aparece como uma aba da barra lateral direita em cada conversa.

A seção da equipe lista cada membro ativo da equipe em execução, com o Lead primeiro: nome, função, modelo e se o membro está em execução, ocioso, iniciando ou com falha, além do item de trabalho que ele possui. Ela lê a equipe ativa da árvore de subagentes do Lead, então é uma visão do estado em execução, não um log; quando uma sessão mais antiga criou seus colegas antes de os subagentes terem nomes, o painel recupera os nomes dos registros `team/member` da sessão em vez de mostrar ids de sessão. Ela lista os colegas do próprio preset: nomes de funções padrão, filhos registrados quando `spawn_teammate_with_model` os iniciou e membros de elencos antigos. Membros arquivados ficam ocultos nesta seção; `research_team_member op=list` ainda os reporta com seu motivo e o gatilho registrado. Subagentes que outros plugins criam sob o mesmo Lead não são mostrados.

O designer é dono dos cartões que descrevem o método e o builder dos cartões que descrevem a implementação, nos grupos que o projeto definir; o advisor os lê antes de revisar uma decisão de design ou implementação, e o reviewer os confere no portão de resultados. Arraste com o botão do meio do mouse para deslocar a tela, amplie pela barra de ferramentas e arraste uma caixa sobre os nós para selecioná-los e fazer uma anotação.
A seção de experimentos lista primeiro todas as execuções inacabadas — em andamento, aprovadas mas não iniciadas numa fila de lançamento visível, aguardando aprovação e planejadas —, depois o histórico completo de execuções concluídas (atrás do botão `Completed: {count}`, com o total exibido), e mostra há quanto tempo cada uma está rodando ou quanto tempo levou. Cada execução segue um ciclo de vida explícito (planejada, aguardando aprovação, aprovada, em andamento, concluída, interrompida, com falha ou rejeitada), e o agente a conduz com a ferramenta `research_experiment`: register grava a regra de decisão, as seeds e o orçamento; start se recusa até o usuário aprovar ou até o modo do projeto ser automático; finish registra concluída, interrompida ou com falha, com um motivo. O cabeçalho da seção traz um interruptor de aprovação (exige aprovação / automática), uma execução aguardando aprovação mostra botões de aprovar e rejeitar que escrevem no seu manifest, e a lista rola dentro da própria caixa quando cresce.

## Worklog e coordenação

O worklog é o registro. Seu estado é JSON em `.research/worklog/`: `plan.json` e um `items/<id>.json` por item de trabalho. As ferramentas o escrevem — `research_worklog` (init, list, get, note, progress, update, claim, gate, plan), `research_decision`, `research_evidence`, `research_design` e `research_state` para uma leitura de todo o estado da equipe. `.research/worklog/PROGRESS.md` é o log de progresso em inglês, somente de acréscimo, escrito por `op=note`; o JSON é canônico e não há espelho PLAN/INDEX/cartão para editar.

Um item de trabalho carrega um responsável, um status (`todo`, `in_progress`, `in_review`, `blocked`, `done`, `canceled`), uma próxima ação, evidências e itens de checklist opcionais e um tipo: passos internos e entregáveis com portão. Todo passo interno precisa nomear um item com portão existente como seu `parent`; um item com portão é de nível superior e não pode ter parent, então a hierarquia tem no máximo um nível. Um item interno existente sem um parent com portão válido é recusado até ser reparado com um ou convertido em item com portão. Assumir é `op=claim`, e ele recusa assumir um item que outro responsável detém. Acrescentar um passo aberto a um item em `in_review` devolve esse item a `in_progress`, e um item `done` ou `canceled` recusa novos passos abertos, então uma revisão sempre cobre seus passos. As mudanças de status seguem uma única tabela: `todo -> in_progress -> in_review -> done`, com `blocked` e `canceled` como estados laterais; `blocked` exige um motivo, um portão exige ao menos uma entrada de evidência ou um item de checklist anotado, e cada mudança fica no histórico do item. No portão, o responsável registra o checklist com evidências, o resumo de execução e o intervalo `base..head`, e o item passa para `in_review`; um item de trabalho pode carregar entregáveis: o painel mostra um botão por arquivo, e um clique o abre na barra lateral direita. Registre-os com `research_worklog` op=update e `deliverables: [{ label, path }]`, com `path` relativo à raiz do projeto (ou use `url` para um link http(s)). Texto, código-fonte, Markdown, HTML, CSV, imagens, PDF e arquivos do Office abrem em uma aba de visualização na barra lateral; um arquivo compactado, um arquivo de mídia ou um artefato de execução binário, que essa visualização não consegue renderizar, vai para o aplicativo padrão do sistema. O reviewer registra PASS/FAIL; `done` continua sendo a ação de aceite do usuário: a barra lateral mostra `Confirm` / `Send back` em todo item `in_review`, e o modelo nunca a escreve.

```text
research_worklog op=init                 # plan.json, no views
research_worklog op=update kind=gated    # a gate that needs the user
research_worklog op=claim                # take it as your role
research_worklog op=gate                 # in_review with evidence
research_state                           # the whole team state in one read
```

Com a colaboração de equipe ligada, o host também injeta sua própria política do Agent Teams, que nomeia `team_task_*` como o quadro de tarefas compartilhado. O registro fica aqui: use tarefas de equipe apenas para atribuições internas que não precisam de registro durável, e mantenha portões, evidências, decisões, manifestos de execução e aceite do usuário em `.research/worklog/` e `runs/`. Uma tarefa de equipe concluída nunca substitui um portão do worklog.

A árvore `docs/` é o que o usuário lê, então segue uma única regra de nomes. A numeração é só para séries: uma série de relatórios numera suas pastas `001-<slug>` — três dígitos, somente acréscimo, nunca renumerado, lacunas permitidas — e registra número, título, data e id do item em `docs/reports/INDEX.md`. Um design é um único `docs/design/<design-id>.md`, o artigo é `main.tex` com seções `NN-<slug>.tex`, e uma figura compartilhada é `docs/figures/fig-<slug>.<ext>`; qualquer outra figura fica junto do seu documento. Um entregável mantém um arquivo canônico: os formatos compartilham o radical (`report.md` com `report.docx`), uma revisão substitui o arquivo em vez de acrescentar `final` ou `v2`, e os nomes são slugs ASCII enquanto o texto segue o idioma do usuário. Todo caminho é registrado nos `deliverables` do item.

A disciplina completa vive no prompt do preset e no `AGENTS.md` do projeto.

## Fluxo de trabalho com Git

O modo inicializa o rastreamento durável quando o trabalho substantivo começa, e o agente julga se um pedido é trabalho de verdade ou uma pergunta simples. Em um workspace que ainda não está dentro de um repositório, o agente chama `research_workspace_init`, que semeia `.research/worklog/` com `plan.json` e executa `git init`. Ele nunca cria um repositório aninhado e nunca faz commit do andaime.

Mudanças destrutivas ou arriscadas rodam em uma branch nomeada pela etapa, por exemplo `task/<title>+<id>` (o id do item de trabalho, com portão ou interno, tanto faz), em vez de editar a branch padrão no lugar. O item registra os commits base e head, e o reviewer lê `git diff <base>..<head>` como base da revisão de código e ainda executa novamente as verificações de aceitação.

Uma branch só é mesclada depois que o item é aceito, e então é removida. Artefatos gerados, como conjuntos de dados, checkpoints, logs e caches, ficam fora do repositório. Quando o projeto não é um repositório git, a revisão recorre a um snapshot de hash de arquivos mais as evidências registradas no item.

## Worklog

O trabalho que pode atravessar sessões mantém um registro pequeno e delimitado junto ao código, na raiz do projeto. `.research/worklog/plan.json` guarda o objetivo, o marco atual, a próxima ação, os bloqueios e as decisões datadas; um `items/<id>.json` guarda cada item de trabalho. `.research/worklog/PROGRESS.md` acrescenta uma narrativa curta, em inglês e somente de acréscimo, que um agente lê para retomar, sem duplicar o estado do item.

Ao retomar, o agente chama `research_state` e depois lê o único item que está assumindo, nunca o armazenamento inteiro; `session_search` é um recurso de reserva quando o histórico da sessão está disponível, não o registro. O log de progresso é limitado pelo limite de leitura do final, não por reescrever o histórico. As ferramentas escrevem o armazenamento, então nenhuma sessão precisa copiar um modelo.

## Perfis de modelo da equipe

A página de configurações mantém vários perfis de modelo nomeados para os membros padrão da equipe e usa o selecionado no próximo spawn.

Abra:

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

A barra de perfis no topo da página:

- **Alternar** o perfil (menu suspenso `Team profiles`) que o próximo membro padrão da equipe usará.
- **New profile** acrescenta um perfil com oito linhas de função vazias.
- **Profile name** renomeia o perfil selecionado. Os nomes são obrigatórios, exclusivos e têm no máximo 60 caracteres.
- **Delete profile** exclui o perfil selecionado após um segundo clique de confirmação. O último perfil restante não pode ser excluído.

Cada perfil tem uma linha por membro padrão:

- **Modelo**: um menu suspenso que contém os modelos de todos os provedores, com cabeçalhos de grupo de provedor não clicáveis. Selecionar um modelo define provedor e modelo ao mesmo tempo.
- **Esforço de raciocínio**: um segundo menu suspenso com os esforços oferecidos pelo modelo selecionado, além de uma opção de padrão do modelo.

Um modelo vazio significa “herdar a rota do Lead”; um esforço vazio significa “usar o padrão do modelo”. `spawn_teammate_with_model` lê o padrão por função do perfil selecionado quando `model` é omitido; um `model` explícito tem precedência. Um colega cuja função não tem rota configurada herda a rota do Lead.

A consulta de rota acontece no momento do spawn e lê `$DSH_HOME/research-team-settings.json` diretamente antes de recorrer ao armazenamento em processo, então uma sessão aberta antes de a página de Plugins ter sido salva ainda resolve as rotas configuradas. A equipe está limitada às oito funções padrão: `spawn_teammate_with_model` aceita uma função (ou um nome igual a essa função), recusa qualquer outro nome, e apenas a função seleciona a rota. Ele mesmo aloca o alias de cada membro (`builder-1`, `builder-2`, …) e recusa um segundo membro ativo da mesma função. Quando o perfil ativo não tem rota para essa função, o colega herda a rota do Lead, e o resultado da ferramenta traz uma nota em `diagnostics` dizendo isso. O Lead pode chamar `research_team_routes` para ler a tabela configurada em vez de adivinhar nomes de provedor e modelo. Um substituto iniciado por `research_team_member op=reset` usa a mesma rota para a função; seu alias é gerado para que cada novo filho satisfaça a regra de nome permanente do host.

Níveis de capacidade sugeridos, como ponto de partida e não como regra:

| Função | Nível sugerido | Por quê |
| --- | --- | --- |
| `designer` | O mais alto | Um erro de design invalida todas as execuções |
| `advisor` | O mais alto, de família diferente do designer | A crítica independente precisa de uma perspectiva diferente |
| `builder` | Alto | Correção de código e contexto longo |
| `reviewer` | Alto, de família diferente do builder e do runner | A auditoria de evidências precisa de sua própria lente |
| `researcher` | Médio-alto | Julgamento sobre linhas de base e SOTA |
| `writer` | Médio | Redação organizada a partir de evidências verificadas |
| `data` | Médio-baixo | Obtenção procedural com ferramentas |
| `runner` | Médio-baixo | Confiabilidade de ferramentas mais que raciocínio profundo |

A lista completa de perfis é salva em conjunto, então alternar entre perfis não descarta edições feitas em outro. A página valida os nomes antes de salvar e mostra o texto de erro do servidor quando um salvamento é rejeitado.

O nome da linha importa: `research-team-settings` deve permanecer na **raiz do pacote** `dsh-research-team-preset`. O scanner de módulos cliente do DSH só descobre `dsh.client` em linhas que são exatamente a raiz do pacote; um nome com subcaminho inicia o plugin host, mas nunca carrega a página.

### Onde as configurações são armazenadas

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

- `activeProfileId` indica o perfil usado pelo próximo membro da equipe. O servidor recorre ao primeiro perfil quando ele está ausente ou é desconhecido.
- Um arquivo legado (`{ "roles": { ... } }` ou um mapa de funções sem wrapper) é migrado em memória para um único perfil chamado `Default profile`; o arquivo é reescrito no formato de perfis no próximo salvamento. Um `POST { "roles": ... }` legado atualiza apenas o perfil ativo, então scripts antigos não podem remover os outros perfis.
- O arquivo JSON é a fonte da verdade. O plugin host o carrega na inicialização; `getSettings()` e `modelForRole()` se atualizam a partir dele, de modo que a página e o próximo membro da equipe veem os valores mais recentes.
- Um arquivo ausente ou temporariamente ilegível mantém o último snapshot em memória válido em vez de apagá-lo.
- O arquivo de configurações **não** está neste repositório. Faça backup separadamente. Ele é por `DSH_HOME`, e não por perfil.
- Nenhuma credencial é armazenada; apenas nomes de perfil e strings de provedor/modelo/esforço.
- Salvar configurações tem efeito sem reiniciar o DSH: o armazenamento relê o arquivo e o próximo spawn resolve o perfil ativo. Alterar o código deste plugin ainda exige reiniciar o DSH, porque a metade host registra uma rota WebSocket/HTTP e um slot da página de Plugins no nível host.
- A versão 0.1.0 corrige um bug de loader em builds anteriores: o arquivo agrupa as funções sob `"roles"`, e o loader antigo passava o objeto inteiro para o normalizador de funções, o que produzia configurações totalmente vazias após reiniciar. O loader atual desembrulha `"roles"`, migra arquivos antigos e também aceita um mapa de funções sem wrapper, por compatibilidade.

## Referência de configuração

| Configuração | Local | Observações |
| --- | --- | --- |
| Id do preset | `cordis.patch.yml` | `research-lite` ou `research-team`; escolha um ao criar uma sessão. Os colegas de equipe herdam `research-team`; o Research Mode usa subagentes temporários |
| Prompt | `prompt/` | Núcleo compartilhado em inglês montado como persona do preset por `plugin/prompt.js`, mais a seção de papel de cada agente injetada a partir de `prompt/roles/`; `plugin/roles.js` também serve os briefs como skills integrados para uma recarga manual |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | Defina como `false` para remover `spawn_teammate_with_model`, `research_team_member` e o wrapper de serviço deles |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | Provedores de subagente usados pela ferramenta de spawn modelada; padrões `spawn` / `fork` |
| Linha `research-team-settings` | `cordis.patch.yml` | Linha host de nível superior; mantenha o nome na raiz do pacote |
| Linha `dsh-research-team-panel` | `cordis.patch.yml` | Linha host de nível superior para o módulo da barra lateral de pesquisa; montada pelo nome do pacote |
| Perfis de modelo da equipe | `$DSH_HOME/research-team-settings.json` | Perfis nomeados; o perfil ativo fornece provider/model/reasoningEffort para as oito funções padrão |

## Como funciona

`cordis.patch.yml` declara dois presets, `research-team` e `research-lite`, com a linha de configurações de nível superior. `research-team` inclui a linha de prompt, a linha de briefs de papel, as linhas de ferramentas e o submódulo modeled-teammates. A linha de prompt monta `prompt/core.md` para todos os membros e acrescenta o brief do papel de cada agente; a linha de briefs de papel ainda serve `research-role-lead` e os oito briefs especializados como skills integrados para uma recarga manual. O preset também monta `@deepseek-ai/dsh-tool-subagent-control` e `@deepseek-ai/dsh-tool-agent-team`: o perfil fornece os serviços de subagente e de equipe de agentes, não os pacotes de ferramentas, então `list_agents`, `send_message`, `wait_agent`, `interrupt_agent` e `team_task_*` só existem quando o preset os declara. Um colega iniciado herda este preset em vez de montar um segundo, e a ferramenta de spawn recusa um colega como chamador, então só o Lead cria colegas.
- **Registro de coordenação**: `plugin/index.js` registra uma seção de registro em inglês (`plugin:dsh-research-team-worklog`) no escopo do preset e fornece `research_project` para resolver a raiz do projeto atual.
- **Roteamento por função e ciclo de vida dos membros**: `plugin/modeled-teammates.js` envolve `subagents.startActivation` com `AsyncLocalStorage` e injeta `agentOptions` apenas em um spawn modelado, incluindo um substituto de `research_team_member op=reset`. Ele resolve a rota a partir de `plugin/settings-file.js` (o JSON de configurações, lido no momento do spawn) e recorre ao armazenamento em processo, de modo que um submódulo do preset nunca depende de a linha de configurações de nível superior ter preenchido esse armazenamento antes. `research_team_member` arquiva por `workspaceRegistry.archiveSession(id, { stopActivity: true })`, restaura por `unarchiveSession` e registra cada mudança de ciclo de vida como uma linha somente de acréscimo em `.research/team/members.jsonl`; o elenco do painel ignora as linhas arquivadas. O pacote oficial do Agent Teams permanece intacto. O Cordis devolve um proxy rastreável para serviços, então o wrapper verifica seu próprio descritor de propriedade em vez da identidade do método.
- **Configurações**: `settings/index.js` carrega e salva o arquivo JSON de perfis e serve `GET/POST /api/dsh-research-team-settings`; `client/index.js` registra o editor de perfis da página de Plugins por `plugins.row.config`.
- **Atualização**: `plugin/settings-store.js` mantém o snapshot em memória, resolve o perfil ativo em cada leitura e spawn e preserva o último snapshot válido se uma leitura falhar.

## Solução de problemas

### As configurações parecem ser redefinidas após reiniciar

A versão 0.1.0 corrige a causa conhecida: o loader antigo passava o objeto `{ roles: ... }` inteiro para o normalizador de funções e produzia configurações totalmente vazias. Atualize para 0.1.0 ou mais recente, reinicie o DSH e verifique se:

- `$DSH_HOME/research-team-settings.json` existe e contém os perfis salvos;
- arquivos antigos `{ "roles": ... }` são mostrados como um único perfil `Default profile` e são reescritos no formato de perfis no próximo salvamento;
- a linha `research-team-settings` tem exatamente o nome `dsh-research-team-preset`;
- o host atual está executando este checkout, e não uma cópia instalada desatualizada.

### Cada colega roda no modelo do Lead

Veja a saída do spawn impressa acima da primeira mensagem do membro. Ela mostra `requested=<provider>/<model> effort=<effort>` quando uma rota configurada ou explícita foi aplicada, e `requested=inherit (Lead route)` com uma linha `note:` quando nenhuma rota correspondeu. Uma `note:` que nomeia a função significa que essa função não tem provider/model no perfil ativo.

Outras duas causas não têm a ver com o arquivo de configurações:

- o Lead usou uma ferramenta de delegação simples em vez do `spawn_teammate_with_model`, o que contorna a rota por função. A persona diz ao Lead para não passar `model` à ferramenta modelada e nunca recuar por incerteza sobre nomes;
- a linha de configurações foi salva sob um `DSH_HOME` diferente do que o host em execução lê. Compare a linha `settings file:` impressa por `research_team_routes` com `echo $DSH_HOME`.

### A página de configurações não aparece em Plugins

- A linha deve ser a raiz do pacote, não `dsh-research-team-preset/settings`.
- A parte cliente exige reiniciar o DSH e atualizar o navegador após a instalação.
- Verifique se o bundle está ativo no perfil.

### Faltam ferramentas de equipe

Ative [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) no mesmo perfil e reinicie. O instalador não o solicita.

### Falta um item de trabalho na barra lateral

O painel de pesquisa lê os itens de trabalho de `.research/worklog/items/`. Registre ou atualize um item com `research_worklog`; o painel o pega em até cinco segundos.

### `spawn_teammate_with_model` está indisponível

O submódulo envolve um serviço interno de subagente. Uma atualização do DSH pode mudar o formato da ativação. Verifique o texto da falha; se o wrapper não conseguir ser instalado, defina `research-modeled-teammates.enabled: false`, reinicie e use a ferramenta de delegação do perfil.

### O preset não aparece na lista

Confirme que o bundle está instalado e ativo, reinicie o DSH e abra uma nova sessão. As declarações de preset são carregadas na inicialização.

### `research_project` não consegue resolver o workspace

Abra o diretório de trabalho como um projeto/workspace do DSH na GUI ou passe um projeto conhecido; a ferramenta não adivinha.

## Limitações conhecidas

- O roteamento de modelo por função é um wrapper de serviço interno, não uma extensão oficial do Agent Teams. Atualizações do DSH podem quebrá-lo; o fallback está documentado acima.
- Dependências de nível de perfil não são instaladas nem ativadas automaticamente. Este repositório as documenta, mas não as gerencia.
- Os perfis de modelo da equipe ficam em um arquivo JSON autônomo em `$DSH_HOME`; eles não fazem parte da exportação/backup padrão de configuração do DSH. Copie o arquivo se você trocar de máquina.
- O menu de modelos é um `<select>` nativo com grupos de provedor, não um seletor personalizado com busca.
- O modo não cria automaticamente oito membros da equipe ao iniciar a sessão. O Lead cria as funções conforme a tarefa exige.
- O modo nunca inicializa um repositório dentro de um repositório existente e nunca faz commit do andaime do repositório por conta própria.
- Os membros podem usar uma camada de subagente; a delegação mais profunda é desativada intencionalmente.

## Licença

MIT. Consulte o arquivo [LICENSE](../LICENSE).

## Agradecimentos

Construído sobre o [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) e o [Cordis](https://github.com/cordiverse/cordis). O preset registra seu trabalho no worklog do projeto; as ferramentas de equipe vêm do bundle de perfil oficial do Agent Teams. Agradecemos aos autores dos plugins e a todos que testam o modo em projetos de pesquisa reais.

As notas de contribuição e de desenvolvimento interno estão em [DEVELOPMENT.md](../DEVELOPMENT.md).
