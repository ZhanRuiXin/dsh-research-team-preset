# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.2.x](https://img.shields.io/badge/DSH-0.2.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**Um preset de agente do DSH que transforma uma sessão em uma pequena equipe de pesquisa coordenada.**

**Versão 0.3.5** · **Atualizado 2026-12-01**

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <strong>Português (Brasil)</strong> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## Visão geral

Research Team Mode e um preset de agente do DSH para conduzir pesquisa de ponta a ponta em equipe em vez de um unico chat. O Lead planeja o trabalho, mantem o registro do worklog (arquivos de cartao para portoes do usuario, linhas do INDEX para passos internos), distribui trabalho, integra resultados e conversa com o usuario. Oito papeis padrao cobrem aconselhamento, literatura e evidencias, obtencao de dados, desenho de experimentos, codigo, execucoes, revisao independente e redacao do paper.

O modo é voltado a pesquisas que duram dias ou semanas, exigem evidências rastreáveis e se beneficiam de limites claros de função. Não é um modo de perguntas e respostas pontuais: o Lead cria apenas as funções que a tarefa realmente precisa.

## Em resumo

| | |
| --- | --- |
| **Funções padrão** | 8: advisor, designer, researcher, data, builder, runner, reviewer, writer |
| **Fluxo** | Por portoes: passos internos em linhas do indice do worklog, portoes do usuario em arquivos de cartao; criar, assumir, executar, relatar, revisar, aceite do usuario |
| **Conclusão** | Um item com portão para em `in_review` e só o usuário o move para `done`; um passo interno é fechado pelo responsável |
| **Roteamento de modelos** | Provedor, modelo e esforço de raciocínio por função, definidos em um formulário na página de Plugins |
| **Git** | Inicializado pelo agente quando o trabalho substantivo começa; mudanças destrutivas em uma branch; mesclagem somente após a aceitação |
| **Worklog** | JSON store under `.research/worklog/` plus an append-only `PROGRESS.md`; no generated Markdown views; resume reads `research_state` first; each turn also opens with a short reminder of open items, live cards and unfinished runs |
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
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.2.x` | Desenvolvido com base em `0.2.3-alpha.3`; outras versões podem funcionar, mas não são garantidas |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | Fornece `send_message`, `wait_agent`, `interrupt_agent` e os servicos de Team; o preset registra o trabalho no worklog, nao em tarefas de equipe |
| Runtime PTC | [`@deepseek-ai/dsh-agent-tool-presentation`](https://github.com/deepseek-ai/deepseek-harness) e [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | Parte da base do DSH; habilita `run_code` |

**Integrações opcionais.** Esses plugins são de outros autores. O preset funciona sem eles e não instala nenhum; adicione um apenas para ligar a equipe a ele:

- **Zotero** (`dsh-zotero`) — as ferramentas da biblioteca compartilhada (`zotero_*`) e o caminho de importação do paper-fetch. Sem ele, o trabalho bibliográfico usa Semantic Scholar, arXiv e a web, e a tabela de evidências continua registrando afirmação, fonte e localização.
- **Mnemon** (`dsh-mnemon`) — notas duráveis entre sessões (`mnemon_*`). Sem ele, o worklog e o `CHANGELOG.md` carregam a continuidade.

Se faltar uma dependência, o modo ainda pode carregar parcialmente, mas as ferramentas de equipe, o worklog ou a página de configurações ficarão indisponíveis. O gerenciador de plugins não solicita esses bundles nem os vincula automaticamente.

## Instalação

Este preset é distribuído como bundle DSH e publicado no npm como `dsh-research-team-preset`.

### Instalar pela página de Plugins do DSH

2. Abra **Configurações → Plugins** e clique em **Adicionar**.
3. Cole a origem de instalação: `dsh-research-team-preset@0.3.5` para o pacote npm, `github:ZhanRuiXin/dsh-research-team-preset#v0.3.5` para fixar o código-fonte, ou `link:/absolute/path/to/dsh-research-team-preset` para um checkout local.
4. **Reinicie o DSH.** As linhas do preset e a metade cliente do bundle carregam na inicialização.
5. **Verifique se o bundle está habilitado** no mesmo perfil, depois **abra uma nova sessão** e escolha **Research Team Mode** no seletor de modo.

### Instalar pela linha de comando

```text
dsh plugin add dsh-research-team-preset@0.3.5
```

Para fixar o código-fonte em vez do registro:

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.3.5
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

Com a colaboração de equipe ligada, o host também injeta sua própria política do Agent Teams, que chama `team_task_*` de quadro de tarefas compartilhado. O registro fica aqui: tarefas de equipe servem apenas para atribuições internas sem registro durável; portões, evidências, decisões, manifestos de execução e aceite do usuário ficam em `.research/worklog/` e `runs/`. Uma tarefa de equipe concluída nunca substitui um portão do worklog.

Um item de trabalho pode trazer entregáveis: o painel mostra um botão por arquivo e o clique abre na barra lateral direita. Registre-os com `research_worklog` op=update e `deliverables: [{ label, path }]`, com `path` relativo à raiz do projeto (ou `url` para um link http(s)). Texto, código-fonte, Markdown, HTML, CSV, imagens, PDF e arquivos do Office abrem em uma aba de visualização da barra lateral; um arquivo compactado, um arquivo de mídia ou um artefato de execução binário, que essa visualização não consegue renderizar, vai para o aplicativo padrão do sistema.

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_state -> research_worklog op=update (status=todo, next) + send_message
Members: research_worklog op=claim -> work -> research_worklog op=gate (evidence, next) + send_message
Reviewer: independent PASS/FAIL with evidence
Lead: summarize -> user acceptance (research_worklog op=update, by="user")
```

## Equipe padrão

| Função | Responsabilidade |
| --- | --- |
| `advisor` | Avaliação independente da direção, do enquadramento, das afirmações centrais, da suficiência das evidências e da estratégia do paper. Construtivo por padrão: o que se sustenta, os poucos problemas que ameaçam o resultado, o menor reparo ou uma alternativa concreta para cada um, e então proceed / revise / stop. Apenas aconselhamento, não é um gate |
| `researcher` | Busca, obtenção e leitura detalhada de literatura, extração de evidências e uma tabela de evidências afirmação → fonte → localização. Primeiro busca na biblioteca compartilhada do Zotero, importa o artigo completo em sua versão formal com o PDF anexado quando falta uma obra necessária, remove duplicatas por DOI e título e compartilha as referências `zotero://` com a equipe |
| `data` | Obtenção de conjuntos de dados e pesos de modelos externos, incluindo disponibilidade da fonte e status de licença/acesso, ferramentas de download com retomada e tratamento de limites de taxa, verificação de integridade contra hashes do publicador, descompactação, contrato de manifesto, amostra pequena validada e registro de disco. Não escreve código de treinamento nem altera o protocolo de avaliação |
| `designer` | É responsável pelo documento de design do experimento: perguntas e hipóteses, protocolo e controles, linhas de base, ablações, métricas e plano estatístico, orçamento de computação e controle de mudanças de design enquanto as execuções estão em andamento; não escreve código de produção nem executa experimentos |
| `builder` | Código, configuração, pipelines de dados, testes e pontos de entrada reproduzíveis; sem treinamentos longos |
| `runner` | Inicia e monitora treinamento/avaliação; registra ids de execução, configurações, seeds, métricas, logs, checkpoints e caminhos de artefatos |
| `reviewer` | Verificação independente de notas de literatura, código, resultados e afirmações/citações do artigo; PASS/FAIL com evidências bloqueantes |
| `writer` | Rascunho do artigo em LaTeX: texto, seções, tabelas, legendas, citações e código de figuras; não executa experimentos nem altera código/modelos |

O Lead é responsável por esclarecer o objetivo, decompor o trabalho, gerenciar o worklog, distribuir tarefas, integrar resultados, produzir resumos, montar os artefatos finais e fazer a entrega. Os membros podem usar uma camada de subagente para uma subtarefa delimitada; eles não podem criar outros membros. O Lead mantém leve o próprio uso de ferramentas, prefere uma breve atualização ao usuário a outra chamada rotineira e deixa o trabalho profundo para o membro responsável.

**Trocar um membro.** O DSH não exclui um companheiro de equipe: ele é uma sessão filha durável do Lead, e o host reserva seu nome no catálogo de subagentes durante toda a vida dessa sessão; nenhuma ferramenta ou API do host apaga a linha do catálogo ou libera o nome. O preset oferece o ciclo de vida que o DSH suporta por meio de `research_team_member`, que só o Lead pode chamar: `op=list` mostra membros ativos e arquivados; `op=archive` interrompe o membro, grava no arquivo durável do workspace para que ele não execute outros turnos e o oculta do painel (`list_agents` continua mostrando-o como inactive e o nome permanece reservado); `op=restore` desfaz o arquivamento e traz de volta a conversa anterior; `op=reset` redefine o contexto: inicia um membro novo da mesma função sob o próximo alias livre (`builder-2`, `builder-3`, …), com contexto vazio, o brief da função injetado e a rota da função aplicada, e depois arquiva a sessão filha antiga. Endereça o substituto pelo alias retornado e mantenha a função como owner do worklog. O substituto começa antes de arquivar o antigo, então uma inicialização falha deixa a equipe intacta; se depois falhar apenas o arquivamento, o resultado traz um warning e a operação pode ser repetida. Para pausar um membro em execução sem aposentá-lo, use `interrupt_agent`.

![How the Lead routes work through the team](images/lead-flow-en.png)

*The Lead routes assignments to the eight specialist roles; each role returns an artifact to the shared plan, runs, evidence and draft the Lead integrates.*

### Biblioteca compartilhada do Zotero

O researcher considera a biblioteca Zotero do usuário como a fonte de literatura compartilhada da equipe. Busca nas coleções e nos itens existentes antes da web aberta, reutiliza os PDFs anexados e os trechos de anotação e importa um artigo ausente apenas em sua versão formal de registro, com o PDF anexado e arquivado em uma coleção do projeto. As importações removem duplicatas por DOI e título, não mexem nas etiquetas nem nas coleções do usuário e registram a referência de item `zotero://` na tabela de evidências e no cartão do worklog, para que cada colega leia o mesmo artigo e o reviewer possa conferir por amostragem as mesmas páginas. Quando o texto completo está atrás de um paywall ou só existem metadados, o researcher registra o link e marca a evidência como somente metadados, em vez de importar um substituto.

### Revisão consultiva

O advisor é um co-pensador científico, não um guardião. Primeiro nomeia o que se sustenta no plano e por quê, depois no máximo três problemas ordenados pelo quanto ameaçam o resultado, cada um ligado a um passo, uma afirmação ou um número específicos. Cada problema vem com o menor reparo que tornaria o plano aceitável, ou uma alternativa concreta com seu trade-off; uma rejeição seca não é uma revisão. Ele separa “isto não consegue responder à pergunta” de “isto funciona, mas é mais fraco ou mais caro”, declara a condição sob a qual o plano passa a ser aceitável e termina com proceed, revise com as mudanças necessárias ou stop com a direção a seguir em vez dela. Julga pelo padrão ao qual o projeto realmente se comprometeu e o nomeia, em vez de supor o mais exigente: um plano sólido para o objetivo declarado não é um fracasso porque uma afirmação mais forte exigiria mais evidência, e um alvo errado é levado à parte como decisão de escopo para você. Quando falta a evidência necessária para julgar, nomeia o teste ou a fonte mais barata que resolveria a questão. Um plano sólido recebe endosso claro em vez de objeções fabricadas, e um stop sempre traz uma direção substituta. Continua sendo aconselhamento: o Lead decide e o reviewer permanece o gate independente PASS/FAIL.

Cada consulta é preparada pelo Lead em vez de repassar a conversa. O Lead traduz o que o usuário perguntou na decisão que o advisor deve responder, com a afirmação ou o plano em questão, a evidência atual e seu alcance, as opções na mesa, as restrições e o que o usuário precisa da resposta; uma pergunta vaga ou sobrecarregada é afinada primeiro, e a mensagem original do usuário e o histórico interno da equipe não são repassados. O advisor é consultado uma vez por ponto de decisão, não para confirmar o que o Lead já consegue defender com evidência nem para resumir o próprio trabalho do Lead, e a resposta chega ao usuário como conclusão científica e como a decisão que ela deixa em aberto, não como texto repassado.

## Propriedade do design

O Lead não redige o design do experimento. No trabalho com forte ênfase em design, o designer é responsável por um documento de design no espaço de trabalho do projeto (`docs/design/<name>.md` ou o local de design já existente no projeto): a pergunta e as hipóteses, o protocolo e os controles, as linhas de base, as ablações, as métricas e o plano estatístico, o orçamento de computação e um registro de mudanças de design feitas enquanto as execuções estão em andamento.

O builder implementa o design, o runner o executa e o reviewer verifica, no gate de proposta, se o design consegue responder à pergunta e, no gate de resultados, se a execução correspondeu a ele. O advisor dá uma leitura científica independente no gate de proposta. O Lead confirma que o documento de design existe e que as entradas do researcher e de data estão prontas, e então admite ou devolve a etapa. No trabalho liderado pela implementação, o builder redige o design e o advisor o revisa uma vez.

Em um gate final ou de alto risco, o reviewer pode iniciar um subagent de escopo limitado, descartável, que não escreve e com contexto limpo, como uma segunda verificação independente. O subagent recebe um pacote de revisão autônomo; seu PASS/FAIL é consultivo, e o reviewer registra o veredicto. Ele não é um teammate, não aparece no painel da equipe, e o reviewer volta à própria revisão quando `subagent` ou a profundidade de delegação não estiverem disponíveis.

## Escopo de escrita

Each role writes only inside its own envelope. Advisor and reviewer write nothing; researcher owns `literature/`, `notes/`, `.research/docs/`; data owns `data/`, `manifests/`, download scripts under `scripts/`, `reports/`, and `docs/reports/` for user-facing reports; designer owns `docs/design/`, `.research/designs/`, `.research/architecture/`; builder owns `src/`, `configs/`, `tests/`; runner owns `runs/`, `logs/`, `checkpoints/`; writer owns `docs/paper/` and `docs/figures/` (old `paper/` and `figures/` remain accepted); the Lead has no file or command tools and records integration work through the ledger. Reading, searching and card comments stay open to everyone. `docs/` holds user-facing deliverables only; internal state lives under `.research/`.

O escopo é um contrato, não uma preferência: uma mudança que pertence a outro papel é reportada ao seu dono em vez de ser escrita pelo membro errado. O advisor inicia em somente leitura porque apenas raciocina; todo outro papel, o reviewer incluído, herda a permissão de sandbox do Lead. Ainda assim uma revisão não muda nada, porque o escopo de escrita do reviewer é vazio: ela relata o que precisa mudar em vez de mudar; um companheiro que realmente precise escrever fora do seu escopo recebe uma exceção explícita do Lead, registrada no cartão antes do trabalho começar. O gate de ferramentas é a exceção: os papéis especialistas mantêm as ferramentas de arquivo e comando retiradas do Lead, porque fazem o trabalho especializado.

Antes de um cartão ir para in_review, o dono ou o Lead executa `research_scope_check` com o papel e os caminhos alterados ou os commits base e head. Uma violação é corrigida movendo a mudança para o papel responsável ou registrando a exceção aprovada pelo Lead, nunca ampliando o escopo no meio do cartão. Um projeto pode restringir ou ampliar um escopo em `AGENTS.md` ou no cartão; para essa etapa o cartão prevalece, para que uma sessão posterior leia a mesma regra.

## Admissão de experimentos

O poder de computação é gasto em uma decisão, não em atividade. Nenhuma execução além de um teste de fumaça trivial começa antes de sua regra de decisão ser escrita, e a regra precisa poder responder "parar". Antes do lançamento, registra-se no documento de design ou no worklog: a pergunta que a execução resolve, a hipótese, o resultado esperado e o tamanho de efeito que contaria como apoio, o resultado que a refutaria, o critério de parada, a linha de base a superar, o piloto mais barato capaz de resolver e o orçamento de computação. Uma execução sem esse registro não é admitida.

Primeiro o piloto: a menor configuração que ainda possa refutar a hipótese (um seed, um split, um subconjunto, um horizonte mais curto), lida contra o limite pré-registrado, e só então uma decisão explícita de escalar. Se o piloto não atingir o limite, a linha para, o resultado negativo é registrado e reportado, e não se acrescentam seeds nem variantes para diluir a diferença. Muda-se uma variável por vez, o confundidor é declarado antes da execução e qualquer mudança de protocolo no meio da execução é registrada com o motivo. A execução também é limitada pelo orçamento, pela repetição da mesma falha duas vezes e por uma métrica que parou de se mover.

O Lead admite a execução, o runner se recusa a iniciá-la sem o registro prévio e o reviewer verifica no portão de resultados se a execução correspondeu à regra pré-registrada e se uma decisão de parada foi respeitada em vez de anulada.

## Continuidade entre sessões

Work that may span sessions is stored as JSON under `.research/worklog/`: `plan.json` for objective, milestones, next step and decisions, and one `items/<id>.json` per item. JSON is the only state; no `PLAN.md`, `INDEX.md` or card views are generated. `.research/worklog/PROGRESS.md` is the append-only English progress log, written with `research_worklog op=note` and read with `op=progress`; do not edit it by hand.


Uma execução ou job longo que sobrevive ao turno deixa seu identificador de job ou terminal, host, hora de início, conclusão esperada e a regra de decisão que serve no arquivo do cartão ou no PLAN. Ao retomar, o agente verifica a vitalidade primeiro; uma execução órfã é reconciliada e apresentada ao usuário como adotar, reiniciar ou parar, em vez de rodar duas vezes em silêncio. Um cartão mantido por uma sessão que não existe mais é reportado ao usuário para reabertura, nunca assumido.

## Barra lateral de pesquisa

<img src="images/panel-en.png" alt="Research panel with illustrative project data" width="100%">

*The Research sidebar with a neutral demo project: all nine roles, architecture cards grouped by category, work items including a completed one, three sample experiments and three synthetic reading-list entries.*

A aba responde o que a equipe está fazendo agora, onde está travada e o que vem a seguir: o objetivo de `.research/worklog/plan.json`, os itens de trabalho ativos de `.research/worklog/items/` (os concluídos atrás do botão «已完成»), as execuções com seu ciclo de vida e estado de aprovação (as concluídas atrás do mesmo botão; só um diretório em `runs/` com `manifest.json` conta como execução), os cartões de arquitetura em seus grupos definidos pelo projeto e a equipe ativa. Clique em um item de trabalho ou execução para expandir a linha e clique de novo para recolher; um passo interno que nomeia em `parent` o item de gate que serve fica aninhado dentro dele e expande/recolhe como uma linha de topo, com várias linhas abertas ao mesmo tempo e ordenadas pela provável ordem de execução. Uma seção 文献 mostra a lista de leitura que a equipe mantém com `research_literature`: categorias definidas pelo agente e um cartão por chave de item do Zotero, cujo corpo expandido é a nota markdown. As seções de arquitetura, itens de trabalho, execuções e literatura recolhem pelo título (seta para baixo aberta, para a direita fechada), o estado fica lembrado nesta máquina e cada lista aberta rola dentro do próprio cartão, agora mais alto, e quando a lista chega à primeira ou última linha a roda continua rolando o painel inteiro. Cada categoria de literatura recolhe separadamente e começa recolhida, com o estado aberto lembrado também nesta máquina; as linhas de item de trabalho e execução trazem um botão @ que insere uma referência curta no campo de entrada do chat.

Os cartões de arquitetura são diagramas de nós e arestas armazenados como JSON em `.research/architecture/`, um arquivo por cartão. O agente os lê e atualiza com a ferramenta `research_architecture`, para que o diagrama acompanhe o design em vez de ficar desatualizado num slide. Um cartão é renderizado em SVG dentro do painel; arrastar uma caixa sobre os nós os seleciona, e a seleção pode ser citada na conversa; o que vale guardar é salvo no cartão como nota que o agente lê antes de responder. A aba se registra via `dsh-better-sidebar` quando esse plugin está instalado e, caso contrário, na barra lateral direita nativa.

O painel também mostra a equipe em execução: nome, papel, modelo e estado (em execução ou ocioso) de cada membro, além do item de trabalho que ele possui.

A secao de experimentos lista as execucoes da mais recente para a mais antiga e mostra ha quanto tempo rodam ou quanto tempo levaram. Cada execucao segue um ciclo de vida explicito (planejada, aguardando aprovacao, aprovada, em andamento, concluida, interrompida, falha ou rejeitada) conduzido pela ferramenta `research_experiment`: register grava a regra, as seeds e o orcamento, start recusa sem aprovacao e finish registra concluida, interrompida ou falha com o motivo. O cabecalho tem um seletor (exige aprovacao / automatica); uma execucao aguardando mostra aprovar e rejeitar, cuja resposta vai para o manifest, e a lista rola dentro da propria caixa.

O painel é um módulo próprio em `panel/`, separado do formulário de configurações, e pode ser ativado ou desativado isoladamente. Ele aparece como aba da barra lateral direita em cada conversa.

O designer é dono dos cartões que descrevem o método e o builder dos cartões que descrevem a implementação, nos grupos que o próprio projeto define; o advisor lê esses cartões antes de revisar uma decisão de design ou implementação, e o revisor os confere no portão de resultados. Arraste com o botão do meio para mover a tela, amplie pela barra de ferramentas e arraste uma caixa sobre os nós para selecioná-los e anotar.

## Worklog e coordenacao

As mudanças de estado seguem uma tabela fixa (`todo → in_progress → in_review → done`); `blocked` e `canceled` são estados laterais. `blocked` exige um motivo, um portão exige ao menos uma entrada de evidência, e cada mudança fica no histórico do item.

No portao, o responsavel escreve a lista com evidencias, o resumo de execucao, o intervalo de commits e o proximo passo no arquivo de cartao, roda `research_scope_check` nos caminhos alterados e muda o status para `in_review`. O reviewer escreve um PASS/FAIL com evidencias; o Lead relata id do cartao, status e evidencias so ao chegar ao portao ou quando o usuario precisa agir. `done` pertence ao aceite do usuario; `blocked` significa que nao da para continuar, `canceled` que nao vai continuar.

`docs/` é o que o usuário lê, então segue uma única regra de nomes. A numeração é só para séries: uma série de relatórios numera suas pastas `001-<slug>` — três dígitos, só acrescenta, nunca renumera, lacunas permitidas — e registra número, título, data e id do item em `docs/reports/INDEX.md`. Um design é um único arquivo `docs/design/<design-id>.md`, o artigo é `main.tex` com seções `NN-<slug>.tex`, e uma figura compartilhada é `docs/figures/fig-<slug>.<ext>`; qualquer outra figura fica com o seu documento. Um entregável mantém um arquivo canônico: os formatos compartilham o radical (`report.md` e `report.docx`), uma revisão substitui o arquivo em vez de acrescentar `final` ou `v2`, e os nomes são slugs ASCII enquanto o texto segue o idioma do usuário. Cada caminho é registrado nos `deliverables` do item.

```text
User goal
Lead:  research_project -> research_state
       -> research_worklog op=update (status=todo, next) + send_message
Member: research_worklog op=claim -> work
        -> research_worklog op=gate (evidence, summary, base..head, next)
Internal steps stay JSON items; no markdown mirror is generated
Reviewer: independent PASS/FAIL with evidence
Advisor: optional independent recommendation at key decisions or final review
Lead:  scientific summary (claim, evidence, uncertainty) -> item id/status when a gate needs the user
User:  accept -> research_worklog op=update with by="user" (agents can never do that)
```

Todo passo interno precisa nomear como `parent` um item gated existente; um item gated é de nível superior e não pode ter parent, então a hierarquia tem no máximo um nível. Um item interno existente cujo parent está ausente ou inválido precisa ser reparado (adicionar um parent ou convertê-lo em gated) antes de poder ser gravado novamente.

## Fluxo de trabalho com Git

Mudanças destrutivas ou de risco acontecem em uma branch nomeada pela etapa, por exemplo `task/<title>+<id>` (o cartão para o trabalho com gate, a tarefa de equipe para o trabalho interno), em vez de editar a branch padrão. O cartão ou a tarefa de equipe registra os commits base e head, e o reviewer lê `git diff <base>..<head>` como base da revisão de código e executa novamente as verificações de aceitação.

Uma branch só é mesclada depois que o cartão é aceito, e então é removida. Artefatos gerados, como conjuntos de dados, checkpoints, logs e caches, ficam fora do repositório. Se o projeto não for um repositório git, a revisão recorre a um snapshot de hashes de arquivos e às evidências registradas no cartão.

## Worklog

On resume call `research_state` first, then read the tail of `PROGRESS.md`; use `research_worklog op=get` for the item and latest evidence. JSON is the only state; `PROGRESS.md` is the narrative.

## Perfis de modelo da equipe

Cada ficha de papel nomeia as ferramentas que aquele papel usa e marca as somente leitura; a ficha do pesquisador trata o arquivamento de artigos e evidências como parte do trabalho, não como um pedido.

A página de configurações mantém vários perfis de modelo nomeados para os membros padrão da equipe e usa o selecionado no próximo spawn.

Abra:

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

A barra de perfis no topo da página:

- **Alternar** o perfil (menu suspenso `团队配置`) que o próximo membro padrão da equipe usará.
- **新建配置** acrescenta um perfil com oito linhas de função vazias.
- **配置名称** renomeia o perfil selecionado. Os nomes são obrigatórios, exclusivos e têm no máximo 60 caracteres.
- **删除配置** exclui o perfil selecionado após um segundo clique de confirmação. O último perfil restante não pode ser excluído.

Cada perfil tem uma linha por membro padrão:

- **Modelo**: um menu suspenso que contém os modelos de todos os provedores, com cabeçalhos de grupo de provedor não clicáveis. Selecionar um modelo define provedor e modelo ao mesmo tempo.
- **Esforço de raciocínio**: um segundo menu suspenso com os esforços oferecidos pelo modelo selecionado, além de uma opção de padrão do modelo.

Um modelo vazio significa “herdar a rota do Lead”; um esforço vazio significa “usar o padrão do modelo”. `spawn_teammate_with_model` lê o padrão por função do perfil selecionado quando `model` é omitido; um `model` explícito tem precedência. O `subagent` simples sempre herda do Lead.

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
      "name": "默认配置",
      "roles": {
        "advisor": { "provider": "example-provider", "model": "example-model", "reasoningEffort": "high" },
        "designer": { "provider": "", "model": "", "reasoningEffort": "" },
        "researcher": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    },
    {
      "id": "p-example",
      "name": "快速实验",
      "roles": {
        "advisor": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    }
  ]
}
```

- `activeProfileId` indica o perfil usado pelo próximo membro da equipe. O servidor recorre ao primeiro perfil quando ele está ausente ou é desconhecido.
- Um arquivo legado (`{ "roles": { ... } }` ou um mapa de funções sem wrapper) é migrado em memória para um único perfil chamado `默认配置`; o arquivo é reescrito no formato de perfis no próximo salvamento. Um `POST { "roles": ... }` legado atualiza apenas o perfil ativo, então scripts antigos não podem remover os outros perfis.
- O arquivo JSON é a fonte da verdade. O plugin host o carrega na inicialização; `getSettings()` e `modelForRole()` se atualizam a partir dele, de modo que a página e o próximo membro da equipe veem os valores mais recentes.
- Um arquivo ausente ou temporariamente ilegível mantém o último snapshot em memória válido em vez de apagá-lo.
- O arquivo de configurações **não** está neste repositório. Faça backup separadamente. Ele é por `DSH_HOME`, e não por perfil.
- Nenhuma credencial é armazenada; apenas nomes de perfil e strings de provedor/modelo/esforço.
- Salvar configurações tem efeito sem reiniciar o DSH: o armazenamento relê o arquivo e o próximo spawn resolve o perfil ativo. Alterar o código deste plugin ainda exige reiniciar o DSH, porque a metade host registra uma rota WebSocket/HTTP e um slot da página de Plugins no nível host.
- A versão 0.1.0 corrige um bug de loader em builds anteriores: o arquivo agrupa as funções sob `"roles"`, e o loader antigo passava o objeto inteiro para o normalizador de funções, o que produzia configurações totalmente vazias após reiniciar. O loader atual desembrulha `"roles"`, migra arquivos antigos e também aceita um mapa de funções sem wrapper, por compatibilidade.

## Referência de configuração

| Configuração | Local | Observações |
| --- | --- | --- |
| Id do preset | `cordis.patch.yml` | `research-team`; os cartões de tarefa devem usar `presetId=research-team` |
| Prompt | `prompt/` | Núcleo compartilhado em inglês que `plugin/prompt.js` monta como persona do preset; os briefs de papel são skills integrados servidos por `plugin/roles.js` |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | Defina como `false` para remover `spawn_teammate_with_model` e seu wrapper de serviço |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | Provedores de subagente usados pela ferramenta de spawn modelada; padrões `spawn` / `fork` |
| Linha `research-team-settings` | `cordis.patch.yml` | Linha host de nível superior; mantenha o nome na raiz do pacote |
| Perfis de modelo da equipe | `$DSH_HOME/research-team-settings.json` | Perfis nomeados; o perfil ativo fornece provider/model/reasoningEffort para as oito funções padrão |

## Como funciona

- **Preset**: `cordis.patch.yml` declara uma única linha de preset, `research-team`, com a linha de prompt, a de briefs de papel, as linhas de ferramentas e o módulo modeled-teammates. A linha de prompt monta `prompt/core.md` para todos e anexa a cada agente o brief do seu papel; a de briefs de papel continua a servir `research-role-lead` e os oito briefs especializados como skills integrados para recarregar manualmente. Um colega iniciado herda este preset; a ferramenta de spawn recusa um colega como chamador, então só o Lead cria colegas.
- **Roteamento por função**: `plugin/modeled-teammates.js` envolve `subagents.startActivation` com `AsyncLocalStorage` e injeta `agentOptions` apenas em uma chamada `spawn_teammate_with_model`. O pacote oficial do Agent Teams permanece intacto. O Cordis expõe serviços como um proxy rastreável, então o wrapper verifica seu próprio descritor de propriedade em vez da identidade do método.
- **Configurações**: `settings/index.js` carrega e salva o arquivo JSON de perfis e serve `GET/POST /api/dsh-research-team-settings`; `client/index.js` registra o editor de perfis da página de Plugins via `plugins.row.config`.
- **Atualização**: `plugin/settings-store.js` mantém o snapshot em memória, resolve o perfil ativo em cada leitura e spawn e preserva o último snapshot válido se uma leitura falhar.

## Solução de problemas

### As configurações parecem ser redefinidas após reiniciar

A versão 0.1.0 corrige a causa conhecida: o loader antigo passava o objeto `{ roles: ... }` inteiro para o normalizador de funções e produzia configurações totalmente vazias. Atualize para 0.1.0 ou mais recente, reinicie o DSH e verifique se:

- `$DSH_HOME/research-team-settings.json` existe e contém os perfis salvos;
- arquivos antigos `{ "roles": ... }` são mostrados como um único perfil `默认配置` e são reescritos no formato de perfis no próximo salvamento;
- a linha `research-team-settings` tem exatamente o nome `dsh-research-team-preset`;
- o host atual está executando este checkout, e não uma cópia instalada desatualizada.

### Cada colega roda no modelo do Lead

Veja a saída do spawn impressa acima da primeira mensagem do membro. Ela mostra `requested=<provider>/<model> effort=<effort>` quando uma rota configurada ou explícita foi aplicada, e `requested=inherit (Lead route)` com uma linha `note:` quando nenhuma rota correspondeu. Uma `note:` que nomeia um papel significa que esse papel não tem provider/model no perfil ativo; uma nota dizendo que o nome não é um papel padrão significa que o nome do colega não continha nenhuma palavra de papel.

Outras duas causas não têm a ver com o arquivo de configurações:

- o Lead chamou o `subagent` simples em vez do `spawn_teammate_with_model`, que sempre herda do Lead. A persona diz ao Lead para não passar `model` à ferramenta modeled e nunca recuar por incerteza sobre nomes;

- a linha de configurações foi salva sob um `DSH_HOME` diferente do que o host em execução lê. Compare a linha `settings file:` impressa por `research_team_routes` com `echo $DSH_HOME`.

### A página de configurações não aparece em Plugins

- A linha deve ser a raiz do pacote, não `dsh-research-team-preset/settings`.
- A parte cliente exige reiniciar o DSH e atualizar o navegador após a instalação.
- Verifique se o bundle está ativo no perfil.

### Faltam ferramentas de equipe

### Faltam ferramentas do worklog de tarefas

O painel "Pesquisa" lista os itens de trabalho ativos de `.research/worklog/items/`; os concluídos ficam atrás do botão "Concluídos". Registre ou atualize com `research_worklog`.

### `spawn_teammate_with_model` está indisponível

O submódulo envolve um serviço interno de subagente. Uma atualização do DSH pode mudar o formato da ativação. Verifique o texto da falha; se o wrapper não conseguir ser instalado, defina `research-modeled-teammates.enabled: false`, reinicie e use o `subagent` simples.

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
- O modo nunca inicializa um repositório dentro de um repositório existente e nunca faz commit por conta própria do worklog nem do andaime do repositório.
- Os membros podem usar uma camada de subagente; a delegação mais profunda é desativada intencionalmente.

## Licença

MIT. Consulte o arquivo [LICENSE](../LICENSE).

## Agradecimentos


As notas de contribuição e desenvolvimento interno estão em [DEVELOPMENT.md](../DEVELOPMENT.md).


