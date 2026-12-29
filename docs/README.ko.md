# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.4.x](https://img.shields.io/badge/DSH-0.4.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**하나의 세션을 작고 긴밀하게 협력하는 연구 팀으로 바꾸는 DSH 에이전트 프리셋입니다.**

**버전 0.6.3** · **업데이트 2026-12-30**

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <strong>한국어</strong> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## 개요

Research Team Mode는 단일 채팅이 아니라 팀으로 연구를 끝까지 수행하기 위한 DSH 에이전트 프리셋입니다. Lead는 작업을 계획하고, 작업 로그(사용자 게이트가 걸린 작업이든 내부 작업이든 작업 하나당 항목 하나를 두는 `.research/worklog/` 아래의 JSON 저장소)를 유지하며, 일을 배분하고, 결과를 통합하고, 사용자와 소통합니다. 8개 기본 역할이 자문 검토, 문헌과 증거, 데이터 확보, 실험 설계, 코드, 실행, 독립 검토, 논문 작성을 담당합니다.

이 모드는 며칠 또는 몇 주에 걸친 연구, 추적 가능한 증거가 필요한 작업, 명확한 역할 경계가 도움이 되는 작업을 위해 만들어졌습니다. 일회성 질의응답 모드가 아닙니다. Lead는 작업에 실제로 필요한 역할만 생성합니다.

이 프리셋은 팀 전체가 공유하는 코어를 하나 둡니다. `prompt/core.md`가 공유 규율을 담고 있으며 `plugin/prompt.js`가 이를 마운트합니다. 같은 행이 `prompt/roles/`에서 각 에이전트 자신의 역할 브리프를 덧붙이므로 Lead는 Lead 브리프를 받고, 팀원은 `spawn_teammate_with_model`이 기록한 브리프를 받습니다. 브리프는 `plugin/roles.js`를 통해 `research-role-<role>` skill로 남아 있어 수동으로 다시 불러올 수 있습니다. 모든 멤버는 필요한 규칙만 지닌 채 동일하고 캐시 가능한 공유 접두사로 같은 프리셋을 실행합니다.

**Research Mode(`research-lite`).** 같은 번들에는 엔드투엔드 연구를 단독으로 진행하기 위한 프리셋도 선언되어 있습니다. 메인 agent는 Research 탭, worklog, 증거, 설계, 아키텍처 카드, 실험 승인, 문헌 도구를 유지하며 문헌 조사, 데이터 확보, 설계, 구현, 실험, 검증, 논문 작성까지 직접 수행합니다. 또한 경계가 분명한 작업에는 임시 서브에이전트를 시작할 수 있습니다. 새 세션을 만들 때 **Research Mode**를 선택하세요.

## 한눈에 보기

| | |
| --- | --- |
| **기본 역할** | 8개: advisor, designer, researcher, data, builder, runner, reviewer, writer |
| **워크플로** | 게이트 기반. 작업 하나하나가 작업 항목이고 JSON 작업 로그가 유일한 상태이며, 덧붙이기만 하는 영어 진행 로그를 둡니다. 생성, 인수, 실행, 보고, 검토, 사용자 승인 |
| **완료** | 게이트가 걸린 항목은 `in_review`에서 멈추고 사용자만 닫습니다. 내부 단계는 담당자가 닫습니다 |
| **모델 라우팅** | Plugins 페이지 설정 폼에서 역할별 provider, model, 추론 강도(reasoning effort)를 지정합니다 |
| **Git** | 실질적 작업이 시작될 때 에이전트가 초기화합니다. 파괴적 변경은 브랜치에서 진행하고 수락 후에만 병합합니다 |
| **작업 로그** | `.research/worklog/` JSON 저장소와 덧붙이기만 하는 `PROGRESS.md`. 생성된 markdown 뷰는 없습니다. 재개 시 `research_state`를 먼저 읽고, 각 턴은 열린 항목, 살아 있는 카드, 끝나지 않은 실행에 대한 짧은 작업 로그 알림으로 시작합니다 |
| **연속성** | 프로젝트마다 루트에 저장소 하나. 재개한 세션은 `research_state`를 호출해 필요한 항목 하나만 읽습니다. 세션을 넘어 상태를 유지하는 것은 저장소와 git입니다 |
| **런타임** | PTC(`run_code` + 생성된 SDK), 멤버당 하위 에이전트 계층 1개 |

## 대상 사용자

- 문헌 검토, 구현, 실험, 논문 산출을 함께 수행하는 연구 프로젝트.
- 주장에서 출처, 실행 기록, 로그까지 증거 흔적이 필요한 팀.
- 범용 에이전트 하나 대신 자문(advisor)과 독립 검토자(reviewer)를 두고 싶은 사용자.
- 최종 수락 결정을 에이전트가 아니라 사용자가 내려야 하는 작업.

**대상이 아닌 경우:** 빠른 사실 확인 질문, 단일 파일 수정, 일회성 답변으로 충분한 작업. 이 모드는 Lead에게 단순한 질문은 직접 답하고 실질적인 연구에만 팀을 동원하도록 지시합니다.

## Lead가 사용자와 소통하는 방식

Lead의 답변은 상태 피드가 아니라 과학적 커뮤니케이션이다. 주장이나 결과를 먼저 제시하고 그 근거(run id, 데이터셋, 불확실성과 표본 크기를 포함한 지표, 출처)를 붙인 뒤, 무엇이 아직 불확실한지, 마지막으로 사용자가 결정해야 할 것을 말한다. 모든 진술은 관찰된 사실, 추론, 가설, 미해결 질문 중 무엇인지 표시되며, 방법은 사용자가 따라가고 계속 배울 수 있을 만큼 설명된다.

내부 메커니즘은 내부에 남는다. 에이전트 간 인계, 재시도, 도구 오류, 작업 로그 기록, 작업 중 팀이 얻은 교훈은 결과 해석을 바꾸거나 결정을 막지 않는 한 전달되지 않는다. 구성원 보고는 그대로 붙여넣지 않고 주장·근거·한계로 번역된다.

분업은 명시적이다. 사용자가 과학적 방향을 정하고 증거를 판단하며, 팀이 검색, 구현, 실험, 검증의 부담을 진다.

당신의 질문이 이번 턴의 계약입니다. 서베이, 확장 목록, 결정을 요청하면 답변이 먼저 그것을 전달합니다. 연구 계획, 게이트, 중단 기준은 추가일 뿐 대체가 아닙니다. 답변은 질문을 순서대로 다루며 각각의 근거와 전체 내용이 있는 파일을 제시하고, 아직 답할 수 없는 것은 솔직히 말합니다.

긴 턴이 침묵의 턴은 아닙니다. 팀이 약 10분 넘게 작업하면 Lead는 짧은 중간 답변을 보냅니다. 무엇이 확정되었고 무엇을 더 모으고 있으며 다음 답변이 언제 오는지 알려 주어, 연산을 다 쓰기 전에 방향을 바꿀 수 있게 합니다.

선행 연구의 부정적 결과가 제약하는 것은 그것을 낳은 방법, 데이터, 예산이지 아이디어 자체가 아닙니다. 방향을 닫기 전에 그 아이디어의 가장 강한 버전을 쓰고 그것도 실패함을 보입니다. “주장할 수 없다”고 쓸 때는 언제나 주장할 수 있는 버전과 그것을 뒷받침할 증거를 함께 적습니다.

## 요구 사항

Research Team Mode는 **프로필 수준 DSH 번들**입니다. 이 번들은 자기가 사용하는 프로필 번들을 설치하거나 활성화하지 않습니다. DSH의 패키지 설치기는 npm 의존성을 다루며 기능 번들은 다루지 않습니다. 먼저 같은 프로필에서 의존성을 활성화하십시오.

| 기능 | 제공자 | 비고 |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.4.x` | `0.4.1-alpha.1` 기준으로 개발되었습니다. 다른 릴리스에서도 동작할 수 있지만 보장되지는 않습니다 |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | 하위 에이전트 트리 전체에서 작업 DAG와 변경 대기를 공유합니다. 팀원은 이어서 쓸 수 있는 하위 에이전트 자식이며, 프리셋은 작업을 자체 작업 로그에 기록합니다. Research Team Mode 세션은 오래된 워크스페이스를 포함해 팀 협업이 활성화된 상태로 열리므로 `Agent teamwork` 토글을 직접 설정할 필요가 없습니다. Research Mode에서는 활성화하지 않으며 이 번들도 필요 없습니다. |
| PTC 런타임 | [`@deepseek-ai/dsh-tool-registry-ptc`](https://github.com/deepseek-ai/deepseek-harness) 및 [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | DSH 기본 구성의 일부이며 `run_code`를 활성화합니다 |
| Agent Mode 대응 | [`@deepseek-ai/dsh-tool-cua`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-cordis`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-document`](https://github.com/deepseek-ai/deepseek-harness) | Research Mode와 Research Team Mode 모두 Agent Mode의 공식 도구를 마운트합니다: `cua`(PTC에서는 `tools.cua`), `cordis_inspect`, Office 도구 `document_render`, `document_convert`, `document_recalculate`, `skill-filesystem`을 통한 DSH 내장 스킬 디렉터리, subagent의 모델 탐색입니다. CUA는 호스트의 네이티브 Computer Use 기능이 필요하며, 없으면 공식 행이 도구와 해당 스킬을 회수합니다. DSH 0.4.1은 Agent Mode를 유일하게 보이는 네이티브 모드로 유지하며, Research Mode와 Research Team Mode는 별도의 번들 프리셋으로 남습니다. |

**선택적 연동 플러그인.** 다른 제작자가 만든 플러그인입니다. 이 프리셋은 이들 없이도 동작하며 아무것도 설치하지 않습니다. 팀과 연동하려는 경우에만 추가하십시오:

- **Zotero**(`dsh-zotero`) — 공유 라이브러리 도구(`zotero_*`)와 paper-fetch 가져오기 경로를 제공합니다. 없으면 문헌 작업은 Semantic Scholar, arXiv, 웹을 사용하며 증거 표는 주장·출처·위치를 계속 기록합니다.
- **Mnemon**(`dsh-mnemon`) — 세션 간 영구 노트(`mnemon_*`)를 제공합니다. 없으면 작업 로그와 `CHANGELOG.md`가 연속성을 담당합니다.

의존성이 없으면 모드는 부분적으로 로드될 수 있지만 팀 도구나 설정 페이지를 사용할 수 없게 됩니다. 플러그인 관리자는 이들 번들을 안내하지 않으며 자동으로 연결하지도 않습니다.

## 설치

이 프리셋은 DSH 번들로 배포되며 npm에 `dsh-research-team-preset`으로 게시되어 있습니다.

### DSH 플러그인 페이지에서 설치

1. 대상 프로필에서 필요한 번들을 **활성화**합니다. Agent Teams [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness). 위의 선택적 연동은 지금 추가해도 되고 나중에 추가해도 됩니다.
2. **설정 → 플러그인**을 열고 **추가**를 클릭합니다.
3. 설치 소스를 붙여넣습니다: npm 패키지는 `dsh-research-team-preset@0.6.3`, 소스를 고정하려면 `github:ZhanRuiXin/dsh-research-team-preset#v0.6.3`, 로컬 체크아웃은 `link:/absolute/path/to/dsh-research-team-preset`.
4. **DSH를 재시작합니다.** 프리셋 행과 번들의 클라이언트 부분은 시작 시 로드됩니다.
5. **같은 프로필에서 번들이 활성화되어 있는지 확인**한 뒤, **새 세션을 열고** 모드 선택기에서 **Research Mode** 또는 **Research Team Mode**를 선택합니다.

### 명령줄에서 설치

```text
dsh plugin add dsh-research-team-preset@0.6.3
```

레지스트리 대신 소스를 고정하려면:

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.6.3
```

> 이 모드는 프로필 수준 번들입니다. 한 프로필에 설치해도 다른 프로필에서는 활성화되지 않습니다. 프로필마다 설치와 사전 요구사항을 반복하세요.

## 첫 실행

실제 작업을 시작하기 전에 Lead에게 환경과 작업 로그를 확인하도록 요청하십시오:

```text
list_agents                    # create only the roles the task needs
research_project               # resolve the current project root
research_workspace_init        # seed .research/worklog/ JSON, no views
```

일반적인 첫 작업:

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_worklog (gated item at a user gate, internal item otherwise) -> send_message
Members: research_worklog op=claim -> work -> op=gate with checklist evidence and base..head -> send_message
Reviewer: independent PASS/FAIL with evidence through research_worklog op=update
Lead: summarize -> a gated item goes to user acceptance (done, set by the user); internal steps close on their own
```

## 기본 팀

| 역할 | 책임 |
| --- | --- |
| `advisor` | 방향, 프레이밍, 핵심 주장, 증거의 충분성, 논문 전략을 독립적으로 평가하며, Lead가 요청하면 후보 아이디어와 혁신 프레이밍에 대한 순위 목록도 제시합니다. 리뷰는 기본적으로 건설적입니다. 무엇이 성립하는지와 결과를 위협하는 몇 가지 문제를 말하고, 각 문제에 최소 수정이나 구체적 대안을 붙인 뒤 proceed / revise / stop으로 끝냅니다. 조언일 뿐 게이트가 아닙니다 |
| `researcher` | 문헌 검색, 확보, 정독, 증거 추출, 그리고 주장 → 출처 → 위치 증거 표. 공유 Zotero 라이브러리를 먼저 검색하고, 필요한 문헌이 없으면 PDF가 첨부된 정식 출판본 전체 논문을 가져오며, DOI/제목으로 중복을 제거하고, `zotero://` 참조를 팀과 공유합니다 |
| `data` | 외부 데이터셋 및 모델 가중치 확보. 출처 가용성과 라이선스/접근 상태, 재개와 속도 제한을 처리하는 다운로드 도구, 게시자 해시 기반 무결성 검증, 압축 해제, 매니페스트 계약, 검증된 소규모 샘플, 디스크 장부를 담당합니다. 훈련 코드를 작성하거나 평가 프로토콜을 변경하지 않습니다 |
| `designer` | 실험 설계 문서를 소유합니다. 질문과 가설, 프로토콜과 통제, 베이스라인, ablation, 지표와 통계 계획, 컴퓨트 예산, 그리고 실행이 진행 중일 때의 설계 변경 관리입니다. 프로덕션 코드를 작성하거나 실험을 실행하지는 않습니다 |
| `builder` | 코드, 구성, 데이터 파이프라인, 테스트, 재현 가능한 진입점. 장시간 훈련 실행은 하지 않습니다 |
| `runner` | 훈련/평가를 시작하고 모니터링하며, 실행 id, 구성, 시드, 지표, 로그, 체크포인트, 산출물 경로를 기록합니다 |
| `reviewer` | 문헌 노트, 코드, 결과, 논문의 주장/인용을 독립적으로 검증하고, 차단 증거와 함께 PASS/FAIL을 판정합니다 |
| `writer` | LaTeX 논문 초안. 본문, 섹션, 표, 캡션, 인용, 그림 코드입니다. 실험을 실행하거나 코드/모델을 변경하지 않습니다 |

Lead는 목표 명확화, 분해, 작업 로그 관리, 배정, 통합, 요약, 최종 산출물 조립, 전달을 담당합니다. 각 역할 브리프는 그 역할이 실행하는 도구를 열거하고 읽기 전용 도구를 표시하며, researcher의 브리프는 라이브러리 검색, 읽기 목록 등록, 증거 수집을 요청받을 때가 아니라 작업의 일부로 기본 수행되게 합니다. 멤버는 범위가 정해진 하위 작업에 하위 에이전트 계층을 하나 사용할 수 있지만 팀원을 만들 수는 없습니다. Lead는 자신의 도구 사용을 가볍게 유지하고, 평범한 호출을 한 번 더 하는 대신 짧은 사용자 대상 업데이트를 선호하며, 깊은 작업은 담당 멤버에게 맡깁니다. 위임이 기본입니다. Lead는 시작 전에 작업 흐름마다 담당 역할을 정하고, 자신에게는 통합과 사용자 채널만 남기며, 전문 단계를 직접 하고 있음을 알아차리는 순간 그 단계를 소유자에게 돌려줍니다. 작은 단일 작업 흐름만 예외이고, 큰 작업은 해당 역할로 갑니다. Lead는 멤버의 항목을 인수하지 않고 소유자에게 남겨 두며, `research_team_member op=reset`으로 새 단계, 또는 죽은 멤버의 항목을 자체 완결형 작업 로그 인계와 함께 같은 역할의 새 멤버에게 넘기고, 첫 업데이트에서 분담을 밝혀 사용자가 연산을 다 쓰기 전에 방향을 바꿀 수 있게 합니다.

**멤버 변경.** DSH에는 팀원을 삭제하는 기능이 없습니다. 팀원은 Lead의 영구 자식 세션이며, 호스트는 Lead 세션이 살아 있는 동안 하위 에이전트 카탈로그에 그 이름을 계속 예약하고, 카탈로그 행을 지우거나 이름을 해제하는 호스트 도구나 API도 없습니다. 프리셋은 Lead만 호출할 수 있는 `research_team_member`로 DSH가 지원하는 수명 주기를 제공합니다. 각 역할에는 활성 멤버가 최대 하나만 있습니다. Lead가 어떤 역할을 위해 만드는 첫 번째 팀원은 별칭 `builder-1`을 받고, 이후에 만드는 팀원은 `builder-2`, `builder-3`, …을 받습니다. Lead는 사용자 지정 이름이 아니라 역할을 전달하며 반환된 별칭으로 멤버를 부르고, 작업 로그 owner는 역할로 유지됩니다. `op=list`는 활성 및 보관된 멤버를 보여 줍니다. `op=archive`는 멤버를 중단해 영구 워크스페이스 아카이브에 기록하여 더 이상 턴을 실행하지 못하게 하고 패널에서 숨깁니다. 호스트는 여전히 `list_agents`에 inactive로 남고 이름도 계속 예약됩니다. `op=restore`는 보관을 해제하고 이전 대화를 되돌리지만, 같은 역할의 다른 활성 멤버가 있는 동안에는 거부합니다. `op=reset`은 멤버를 같은 역할의 새 멤버로 교체합니다. 새 멤버는 다음 별칭과 빈 컨텍스트로 시작하며 역할 브리프가 주입되고 역할 라우트가 적용된 뒤, 오래된 자식 세션이 보관됩니다. 이것은 두 가지 경우에 쓰입니다. 멤버가 그 역할에 필요한 컨텍스트를 잃었을 때, 또는 단계가 끝났고 다음 배정이 이전 세션과 사실을 공유하지 않을 때(이전 가정을 승계하지 않는 새 설계, 새 실험 라인, 새 산출물 또는 검토 대상)입니다. 단계 경계에서 재설정하기 전에 작업 로그 항목에 후임자가 필요한 상태, 증거, 다음 단계가 담겨 있는지 확인하세요. `item`에 작업 로그 id를 넘기면 첫 작업이 그 항목에서 생성되고, `trigger`(`phase-boundary`, `context-pressure`, `session-recovery` 또는 `other`)를 넘기면 보관 행에 이유가 기록되며, 추가 제약은 `prompt`에 넘깁니다(`item`이 없으면 필수입니다). 교체 멤버는 반환된 별칭으로 부르고, 그 작업 로그 owner는 역할로 유지됩니다. 아직 기록되지 않은 상태, 커밋되지 않은 변경, 진행 중인 실행을 안고 있는 멤버는 재설정하지 말고, 진행 중인 수정 또는 검토 루프나 한두 턴만 남은 마무리를 위해서도 재설정하지 마세요. 캐시 만료만으로는 이유가 되지 않습니다. 교체 멤버를 먼저 시작한 뒤 이전 멤버를 보관하므로 시작이 실패하면 팀은 그대로 남습니다. 이후 보관 자체가 실패하면 결과에 경고가 붙고 이전 멤버는 다시 보관할 수 있습니다. 실행 중인 멤버를 퇴역시키지 않고 잠시 멈추려면 `interrupt_agent`를 사용하세요.

![Lead가 팀을 통해 작업을 라우팅하는 방식](images/lead-flow-en.png)

*Lead는 여덟 전문 역할에 배정을 라우팅하고, 각 역할은 공유 계획, 실행, 증거, 초안에 산출물을 돌려주며 Lead가 이를 통합합니다.*

### 공유 Zotero 라이브러리

공유 라이브러리는 Zotero의 로컬 API와 직접 통신하는 프리셋의 `research_zotero` 도구로도 접근할 수 있습니다. 읽기에는 키가 필요 없고, 첫 쓰기에서 Zotero에 로컬 API 키를 요청하며 사용자는 "Always Allow"로 이를 기억할 수 있습니다. 프리셋은 키를 호스트 자격 증명 저장소에 보관하고, 프로필이 자격 증명 서비스를 구성하지 않으면 `~/.dsh/research-team/zotero-key.json`으로 대체하므로 이후 쓰기와 DSH 재시작 시 다시 묻지 않고 재사용하며, 병렬 첫 쓰기는 하나의 인증 요청으로 합쳐집니다. 또한 모든 변경은 `.research/library-log.jsonl`에 덧붙여집니다. 이 도구는 항목 수명 주기 전체를 다룹니다. `search`는 limit/offset과 태그 또는 컬렉션 범위를 지원하고, `create`, `update`, 태그와 컬렉션 소속, 자식 노트(`note`, `noteUpdate`, `noteDelete`)가 있습니다. 수집에 필요한 기능도 갖춥니다. `attach`는 논문 PDF를 라이브러리에 넣는 Zotero의 3단계 업로드를 실행하고, `export`는 BibTeX, BibLaTeX, RIS, CSL JSON을 반환하며, `annotations`, `fulltext`, `file`은 PDF의 하이라이트, 색인 텍스트, 경로를 읽고, `fields`는 항목 유형의 유효 필드를 나열합니다. 컬렉션 이름 변경/이동/삭제, 저장된 검색, 휴지통(`delete`/`restore`)이 나머지를 관리합니다. 태그와 컬렉션 편집은 항목 버전 아래에서 읽기-병합-쓰기로 수행되므로 동시 편집은 덮어쓰는 대신 실패합니다. 파괴적 작업에는 `confirm: true`가 필요하고 객체를 휴지통으로 옮길 뿐입니다. 호스트의 `zotero_*` 쓰기 도구는 변경마다 계획 카드를 유지하므로, 사용자가 각 변경을 검토하기를 원할 때 사용하십시오.

researcher는 사용자의 Zotero 라이브러리를 팀의 공유 문헌 출처로 취급합니다. 공개 웹보다 기존 컬렉션과 항목을 먼저 검색하고, 첨부된 PDF와 주석에서 발췌한 구절을 재사용하며, 빠진 논문은 정식 출판본(version of record)으로만 가져오고 이때 PDF를 첨부해 프로젝트 컬렉션에 정리합니다. 가져오기는 기본적으로 `research_zotero`를 거치므로 팀은 쓰기마다 계획 카드를 받는 대신 로컬 API 키를 한 번만 요청합니다. 호스트의 `zotero_*` 쓰기 도구는 사용자가 각 변경을 검토하겠다고 할 때를 위해 남겨 둡니다. 가져올 때는 DOI와 제목으로 중복을 제거하고, 사용자의 태그와 컬렉션은 그대로 두며, `zotero://` 항목 참조를 증거 표와 항목의 증거에 기록합니다. 그래서 모든 팀원이 같은 논문을 읽고 reviewer가 같은 페이지를 표본 확인할 수 있습니다. 전문이 유료 장벽 뒤에 있거나 메타데이터만 존재하면 researcher는 대체 문헌을 가져오지 않고 링크를 기록하며 해당 증거를 메타데이터만 있음(metadata-only)으로 표시합니다.

### 자문 리뷰

자문은 게이트키퍼가 아니라 과학적 공동 사고자다. 먼저 계획에서 무엇이 성립하는지와 그 이유를 말하고, 결과를 위협하는 정도에 따라 최대 세 가지 문제를 제시하며, 각 문제를 구체적인 단계, 주장, 숫자에 연결한다. 모든 문제에는 계획을 수용 가능하게 만드는 최소 수정 또는 절충을 명시한 구체적 대안이 따라붙는다. 거부만으로는 리뷰가 아니다. 그것은 ‘이 계획으로는 질문에 답할 수 없다’와 ‘이 계획은 작동하지만 더 약하거나 더 비싸다’를 구분하고, 어떤 조건에서 계획이 수용 가능해지는지 밝히며, proceed, revise(필수 변경 나열), stop(대신 가야 할 방향 제시)으로 끝맺는다. 프로젝트가 실제로 내건 기준으로 판단하고 그 기준을 밝히며, 가장 엄격한 기준을 가정하지 않는다. 제시된 목표에 타당한 계획은 더 강한 주장에 더 많은 증거가 필요하다는 이유로 실패가 아니다. 목표 자체가 잘못되었다면 범위 결정으로 별도로 사용자에게 돌린다. 판단에 필요한 증거가 없으면 결론을 낼 수 있는 가장 저렴한 실험이나 출처를 지목한다. 타당한 계획에는 의심을 만들어 내지 않고 명확히 지지하며, stop에는 반드시 대체 방향을 붙인다. 여전히 조언일 뿐이며, 결정은 Lead가 하고 reviewer는 독립적인 PASS/FAIL 게이트로 남는다.

상담은 매번 Lead가 준비하며 대화를 그대로 전달하지 않는다. Lead는 사용자의 질문을 advisor가 답해야 할 결정으로 번역하고, 쟁점이 되는 주장이나 계획, 현재 증거와 그 범위, 선택지, 제약, 그리고 사용자가 그 답에서 무엇을 필요로 하는지를 함께 적는다. 모호하거나 과부하된 질문은 먼저 좁히고, 사용자의 원문과 팀 내부 경위는 그대로 넘기지 않는다. 상담은 결정 지점마다 한 번만 하며, Lead가 증거로 스스로 변호할 수 있는 결론을 확인하거나 Lead 자신의 작업을 요약하는 데 쓰지 않는다. 답은 전달문이 아니라 과학적 결론과 그것이 남기는 결정의 형태로 사용자에게 전달된다.

작업에 혁신 포인트가 필요하면 Lead는 격차, 증거와 그 범위, 제약, 예산을 밝힌 별도의 아이디어 발굴 브리프를 보낸다. advisor는 서로 구별되고 검증 가능한 아이디어의 작은 순위 목록으로 답하며, 각 아이디어에는 가장 가까운 선행 연구 대비 참신성, 그것을 반증할 최소 실험, 주요 교란 요인이나 위험, 대략적인 비용이 붙는다. 어떤 아이디어를 `research_decision`으로 기록할지는 Lead가 고르고, 정식 프로토콜은 여전히 designer가 소유하며, 리뷰는 proceed / revise / stop 형식을 유지한다.

## 설계 소유권

Lead는 실험 설계를 직접 작성하지 않습니다. 설계 비중이 큰 작업에서는 designer가 프로젝트 워크스페이스의 설계 문서(`docs/design/<name>.md` 또는 프로젝트에 이미 있는 설계 위치)를 소유합니다: 질문과 가설, 프로토콜과 통제, 베이스라인, ablation, 지표와 통계 계획, 컴퓨트 예산, 그리고 실행이 진행 중일 때 이루어진 설계 변경에 대한 변경 로그입니다.

builder는 설계를 구현하고 runner는 이를 실행하며, reviewer는 제안 게이트에서 설계가 질문에 답할 수 있는지, 결과 게이트에서 실행이 설계와 일치했는지 확인합니다. advisor는 제안 게이트에서 독립적인 과학적 검토 의견을 제시합니다. Lead는 설계 문서가 존재하고 researcher와 data의 입력이 마련되었는지 확인한 뒤 해당 단계를 승인하거나 반려합니다. 구현 주도 작업에서는 builder가 설계 초안을 작성하고 advisor가 이를 한 번 검토합니다.

최종 또는 고위험 게이트에서 reviewer는 독립적인 두 번째 검토로, 새 컨텍스트에서 쓰지 않는 일회성 범위 지정 subagent를 시작할 수 있습니다. subagent는 자체 완결형 리뷰 패킷을 받고 쓰기, 실험 실행, 위임을 해서는 안 되며, 그 PASS/FAIL은 권고이고 verdict는 reviewer가 기록합니다. 이는 teammate가 아니며 팀 패널에 표시되지 않고, `subagent` 또는 위임 깊이를 사용할 수 없으면 reviewer는 자체 검토로 돌아갑니다.

## 쓰기 범위

각 역할은 자기 범위 안에서만 쓴다. advisor와 reviewer는 아무것도 쓰지 않는다. researcher는 `literature/`, `notes/`, `.research/docs/`를 소유하고, data는 `data/`, `manifests/`, `scripts/` 아래 다운로드 스크립트, `reports/`, `docs/reports/`를 소유한다. designer는 `docs/design/`, `.research/designs/`, `.research/architecture/`를, builder는 `src/`, `configs/`, `tests/`를, runner는 `runs/`, `logs/`, `checkpoints/`를, writer는 `docs/paper/`와 `docs/figures/`(기존 프로젝트를 위해 이전 `paper/`와 `figures/`도 허용)를 소유한다. Lead는 파일이나 명령 도구가 없고 통합 작업을 작업 로그에 기록한다. 읽기, 검색, 아키텍처 카드의 주석 노트는 누구에게나 열려 있다. `docs/`에는 사용자 대상 산출물만 두고 내부 상태는 `.research/` 아래에 둔다.

범위는 선호가 아니라 계약이다. 다른 역할에 속한 변경은 잘못된 구성원이 쓰는 대신 그 소유자에게 보고한다. advisor는 추론만 하므로 읽기 전용으로 시작한다. reviewer를 포함한 다른 모든 역할은 Lead의 샌드박스 권한을 상속하고, Lead에게서 회수된 파일과 명령 도구를 유지한다. 전문 작업을 하기 때문이다. 그래도 리뷰는 아무것도 바꾸지 않는다. reviewer의 쓰기 범위가 비어 있으므로 무엇을 바꿔야 하는지 보고할 뿐 직접 바꾸지 않으며, 무엇을 실행했고 그 명령이 무엇을 썼는지 밝힌다. 범위 밖 쓰기가 정말 필요한 팀원은 작업을 시작하기 전에 Lead의 명시적 예외를 받아 카드에 기록한다.

작업 항목을 in_review로 옮기기 전에 소유 멤버나 Lead가 역할과 변경 경로(또는 base와 head 커밋)를 지정해 `research_scope_check`를 실행한다. 위반은 변경을 소유 역할로 옮기거나 Lead가 승인한 예외를 기록해 해결하며, 카드 진행 중에 범위를 넓히지 않는다. 프로젝트는 `AGENTS.md`나 카드에서 범위를 좁히거나 넓힐 수 있고, 그 단계에서는 카드가 우선하며 이후 세션도 같은 규칙을 읽는다.

## 실험 착수 조건

계산 자원은 결정을 위해 쓰고, 활동량을 위해 쓰지 않는다. 단순한 스모크 테스트를 넘는 실행은 판정 규칙을 적기 전에는 시작하지 않으며, 그 규칙은 "중단"을 돌려줄 수 있어야 한다. 착수 전에 이 실행이 결판낼 질문, 가설, 지지로 볼 효과 크기를 포함한 기대 결과, 그것을 반박할 결과, 중단 기준, 넘어야 할 베이스라인, 결판낼 수 있는 최소 파일럿, 계산 예산을 설계 문서나 작업 로그에 기록한다. 이 기록이 없는 실행은 승인되지 않는다.

먼저 파일럿을 돌린다. 가설을 여전히 반박할 수 있는 최소 구성으로 실행하고, 사전 등록한 임계값과 대조해 판정한 뒤에야 확대 여부를 명시적으로 결정한다. 파일럿이 임계값에 미달하면 그 라인을 멈추고 부정적 결과를 기록해 보고하며, 미달을 평균으로 지우려고 시드나 변형을 더하지 않는다. 변수는 한 번에 하나만 바꾸고, 실행 중 프로토콜 변경은 이유와 함께 기록하며, 실행은 예산, 같은 실패의 두 번째 반복, 더 이상 움직이지 않는 지표로도 한계가 정해진다.

Lead가 실행을 승인하고, runner는 사전 기록 없이는 시작을 거부하며, reviewer는 결과 게이트에서 실행이 사전 등록 규칙과 일치했는지, 중단 결정이 뒤집히지 않고 지켜졌는지 확인한다.

## 세션 연속성

세션은 대화이지 프로젝트가 아닙니다. 작업 로그와 git이 작업을 보존하며, 채팅, 팀, 백그라운드 작업은 세션과 함께 사라집니다. 작업 로그가 이미 있는 프로젝트에서 첫 실질적 행동 전에 에이전트는 `research_state`를 호출하고, 계획하거나 연산을 쓰기 전에 자신이 맡는 항목 하나를 읽습니다.

작업 로그는 세션 하위 디렉터리가 아니라 `research_project`가 반환하는 프로젝트 루트에 있으므로 프로젝트의 모든 세션이 저장소 하나를 공유합니다. `.research/` 저장소, git, 메모리는 영구적이고, `.research/worklog/PROGRESS.md`는 덧붙이기만 하는 서사이며, 팀원 대화와 백그라운드 작업은 세션에만 존재합니다. 이후 세션이 알아야 할 내용은 세션이 끝나기 전에 도구로 기록합니다.

턴을 넘겨 계속되는 실행이나 장기 작업은 작업이나 터미널 핸들, 호스트, 시작 시각, 예상 완료, 판단 규칙을 항목의 `next`와 `evidence` 필드에 남깁니다. 재개 시 에이전트는 먼저 생존을 확인하고, 고아가 된 실행은 조용히 두 번 실행하는 대신 조정해 사용자에게 채택, 재시작, 중단 중 하나로 제시합니다. 더 이상 존재하지 않는 세션이 보유한 작업 항목은 인수하지 않고 사용자에게 재개를 요청합니다.

## 연구 사이드바

<img src="images/panel-en.png" alt="예시 프로젝트 데이터가 있는 연구 패널" width="100%">

*중립적인 데모 프로젝트의 연구 사이드바입니다. 역할 아홉 개, 범주별로 묶인 아키텍처 카드, 완료된 항목 하나를 포함한 작업 항목, 샘플 실험 세 개, 합성 읽기 목록 항목 세 개를 보여 줍니다.*

이 프리셋은 오른쪽 사이드바에 연구(Research) 패널 탭을 추가합니다. 이 탭은 팀이 지금 무엇을 하는지, 무엇이 막혀 있는지, 다음이 무엇인지에 답합니다. 계획의 목표, JSON 저장소의 진행 중 작업 항목(완료된 항목은 `Completed: {count}` 토글 뒤에 있습니다), 생애 주기와 승인 상태가 있는 실행(완료된 실행은 같은 `Completed: {count}` 토글 뒤에 있고, `runs/` 아래에서 `manifest.json`을 가진 디렉터리만 실행으로 집계합니다), 프로젝트가 정의한 그룹의 아키텍처 카드(각 그룹은 왼쪽 고정 칸에 이름을 두고 칩이 오른쪽으로 감기는 테두리 카드입니다), 그리고 실행 중인 팀입니다. 작업 항목이나 실험을 클릭하면 행이 펼쳐집니다. 항목은 전체 제목, 다음 행동, 차단 이유, 증거, 체크리스트를 열고, 실행은 질문, 가설, 판단 규칙, 이유, 시각을 엽니다. 다시 클릭하면 접힙니다. `parent`에 자신이 따르는 게이트 항목을 지정한 내부 단계는 그 항목 안에 중첩되어 항목을 펼칠 때 나타나고, 진행 중인 게이트 항목은 기본적으로 펼쳐집니다. 중첩 단계는 최상위 행처럼 동작합니다. 클릭해 펼치거나 접고, 여러 행을 동시에 열 수 있으며, 실행될 가능성이 높은 순서로 정렬됩니다. 진행 중이 먼저, 그다음 todo, blocked, in review, 완료된 항목이 마지막이고, 같은 묶음 안에서는 가장 오래된 시각이 먼저입니다. `Work items` 헤더에는 `Blocker decisions` 선택도 있습니다. `Human`은 새 차단 항목을 사용자에게 남기고, `Advisor`은 이를 advisor에게 보내 advisor가 `research_decision`으로 답을 기록하며 항목은 차단 대신 합의된 다음 단계로 이동합니다. `Literature` 섹션은 팀이 `research_literature`로 유지하는 프로젝트 읽기 목록을 보여 줍니다. 에이전트가 정의한 범주(관련 연구, 방법, 모델, 데이터셋 …), 논문 제목을 보여 주는 Zotero 항목 키당 카드 하나, 그리고 `\cite{key}`, 입력창 삽입, Zotero에서 열기 동작이 있는 펼친 markdown 메모입니다. 아키텍처, 작업 항목, 실험, 문헌, 팀 섹션은 제목에서 접었다 펼 수 있고(펼침은 아래 화살표, 접힘은 오른쪽 화살표), 그 상태를 이 컴퓨터에 기억하며, 각자 더 높아진 카드 안에서 스크롤됩니다. 목록이 첫 행이나 마지막 행에 닿으면 휠은 패널 전체를 계속 스크롤합니다. 문헌 범주는 각각 따로 접히고 기본값은 접힘이며, 펼친 집합은 이 컴퓨터에 기억됩니다. 작업 항목과 실험 행에는 짧은 참조를 채팅 입력창에 넣는 @ 버튼이 있습니다. 새 `Recent activity` 섹션은 진행 메모, 결정, 증거, 작업 항목 상태 변경을 최신순으로 합치며, 두 섹션이 모두 열려 있을 때 `Literature` 옆의 하단 2열 행에 놓이고 두 섹션은 각각 접을 수 있습니다.

아키텍처 카드는 `.research/architecture/` 아래에 JSON으로 저장되는 노드-엣지 다이어그램이며 카드마다 파일 하나입니다. 에이전트는 `research_architecture` 도구로 이를 읽고 갱신하므로 다이어그램이 슬라이드 속에서 표류하지 않고 설계와 보조를 맞춥니다. 다이어그램은 에이전트를 위해 배치됩니다. 저장할 때 모든 레이블을 측정하고 dagre로 상자를 배치하며, 왼쪽에서 오른쪽 흐름을 선호하고 사이드바에서 확실히 더 읽기 쉬울 때만 위에서 아래로 대체하므로 손으로 위치를 정하는 일이 없습니다. 이 배치가 생기기 전에 저장된 카드도 패널이 읽을 때 같은 방식으로 배치됩니다. 에이전트는 렌더링된 그림을 볼 수 없으므로 `op=check`가 결과를 수치로 감사합니다. 겹치거나 너무 가까운 상자, 캔버스를 벗어난 상자, 교차하는 엣지, 상자를 통과하는 엣지를 찾아내고, 편집으로 구제할 수 없는 카드는 `op=arrange`가 다시 배치합니다. 카드는 패널 안에서 상호작용 가능한 React Flow 캔버스로 렌더링됩니다. 모든 노드는 제목 위에 색이 있는 종류 배지를 보여 주고 그 아래 최대 세 줄의 설명을 보여 주며, 엣지는 레이블을 지닙니다. 노드에 마우스를 올리면 종류와 id가 요약 위에 상자 배지 두 개로 나타나고, 캔버스를 드래그하거나 패닝하면 드래그가 끝날 때까지 호버 카드가 사라집니다. 노드 위로 상자를 드래그하면 선택되고, 선택 내용은 대화로 인용할 수 있으며, 남길 만한 내용은 카드에 노트로 저장되어 에이전트가 답하기 전에 읽습니다. 작업 항목은 `architectures` 연관 목록에 아키텍처 카드를 지정할 수 있고, 펼친 항목은 이를 버튼으로 보여 주며 버튼을 클릭하면 아키텍처 섹션이 펼쳐지고 그 카드가 열립니다. 카드와 노드 설명은 120자로 제한된 요약이며, 호버 카드는 전체 요약을 보여 주고 더 긴 내용은 노트에 둡니다. 이 탭은 `dsh-better-sidebar`가 설치되어 있으면 그 플러그인을 통해 등록하고, 아니면 네이티브 오른쪽 사이드바로 대체합니다.

패널은 `panel/` 아래의 독립 모듈로 설정 페이지와 분리되어 있으며 따로 켜거나 끌 수 있습니다. 각 대화의 오른쪽 사이드바 탭으로 나타납니다.

팀 섹션은 실행 중인 팀의 모든 활성 멤버를 Lead를 맨 앞에 두고 나열합니다. 이름, 역할, 모델, 멤버가 실행 중인지 대기 중인지 시작 중인지 실패했는지, 그리고 그 멤버가 소유한 작업 항목입니다. 이 섹션은 Lead의 하위 에이전트 트리에서 실행 중인 팀을 읽으므로 로그가 아니라 실행 상태 뷰입니다. 오래된 세션이 하위 에이전트가 이름을 가지기 전에 팀원을 만들었다면 패널은 세션 id를 보여 주는 대신 세션의 `team/member` 기록에서 이름을 복구합니다. 표준 역할 이름, `spawn_teammate_with_model`이 시작할 때 기록한 자식, 레거시 로스터 멤버 등 프리셋 자체의 팀원만 나열합니다. 보관된 멤버는 이 섹션에서 숨겨지며, `research_team_member op=list`는 이유와 기록된 트리거를 함께 계속 보고합니다. 같은 Lead 아래에서 다른 플러그인이 만든 하위 에이전트는 표시되지 않습니다.

방법을 설명하는 카드는 designer가, 구현을 설명하는 카드는 builder가 소유하며, 어떤 그룹으로 나눌지는 프로젝트가 정의합니다. advisor는 설계나 구현 결정을 검토하기 전에 이 카드들을 읽고, reviewer는 결과 게이트에서 대조합니다. 가운데 마우스 버튼으로 드래그해 캔버스를 이동하고, 도구 모음에서 확대하며, 노드 위로 상자를 드래그해 선택해 주석을 남길 수 있습니다.
실험 섹션은 모든 미완료 실행을 먼저 나열합니다 — 실행 중, 승인되었지만 시작되지 않은 실행(보이는 실행 대기열), 승인 대기, 계획됨 — 그다음 `Completed: {count}` 토글을 통해 전체 완료 기록을 총수와 함께 보여 주며, 각 실행이 얼마나 진행되었는지 또는 얼마나 걸렸는지 보여 줍니다. 모든 실행은 하나의 명시적 생애 주기(계획됨, 승인 대기, 승인됨, 실행 중, 완료, 중지, 실패, 거부)를 따르고, 에이전트는 `research_experiment` 도구로 이를 진행합니다. register는 판단 규칙, 시드, 예산을 쓰고, start는 사용자가 승인하거나 프로젝트 모드가 자동이기 전까지 거부하며, finish는 완료, 중지, 실패를 이유와 함께 기록합니다. 섹션 헤더에는 승인 전환(승인 필요 / 자동)이 있고, 승인을 기다리는 실행은 매니페스트에 기록하는 승인과 거절 버튼을 보여 주며, 목록은 커지면 자기 상자 안에서 스크롤됩니다.

## 작업 로그와 협업

작업 로그가 기록입니다. 그 상태는 `.research/worklog/` 아래의 JSON입니다. `plan.json`과 작업 항목마다 하나씩 있는 `items/<id>.json`입니다. 도구가 이를 씁니다. `research_worklog`(init, list, get, note, progress, update, claim, gate, plan), `research_decision`, `research_evidence`, `research_design`, 그리고 팀 상태 전체를 한 번에 읽는 `research_state`입니다. `.research/worklog/PROGRESS.md`는 `op=note`가 쓰는 덧붙이기만 하는 영어 진행 로그이며, JSON이 정본이고 편집할 PLAN/INDEX/카드 사본은 없습니다.

작업 항목은 소유자, 상태(`todo`, `in_progress`, `in_review`, `blocked`, `done`, `canceled`), 다음 행동, 선택적 증거와 체크리스트 항목, 그리고 종류(내부 단계 또는 게이트가 걸린 산출물)를 가집니다. 모든 내부 단계는 기존 게이트 항목을 `parent`로 지정해야 합니다. 게이트 항목은 최상위이고 parent를 가질 수 없으므로 계층은 최대 한 단계입니다. 유효한 게이트 parent가 없는 기존 내부 항목은 parent를 부여하거나 게이트 항목으로 전환할 때까지 거부됩니다. 인수는 `op=claim`이며, 다른 소유자가 보유한 항목을 가져오는 것을 거부합니다. `in_review`인 항목에 열린 단계를 추가하면 그 항목은 `in_progress`로 돌아가고, `done`이나 `canceled` 항목은 새 열린 단계를 거부하므로 리뷰는 항상 그 단계들을 포괄합니다. 상태 전이는 하나의 표를 따릅니다. `todo -> in_progress -> in_review -> done`이며 `blocked`와 `canceled`는 보조 상태입니다. `blocked`에는 이유가 필요하고, 게이트에는 증거 항목 하나 이상이나 기록된 체크리스트 항목이 필요하며, 모든 전이는 항목 기록에 남습니다. 게이트에서 소유자는 증거가 있는 체크리스트, 실행 요약, `base..head` 범위를 기록하고 항목은 `in_review`로 넘어갑니다. 그때 reviewer가 PASS/FAIL을 기록합니다. 작업 항목에는 산출물을 붙일 수 있습니다. 패널은 파일마다 버튼 하나를 보여 주고 클릭하면 오른쪽 사이드바에서 엽니다. `research_worklog` op=update와 `deliverables: [{ label, path }]`로 등록하며 `path`는 프로젝트 루트 기준 상대 경로입니다(http(s) 링크에는 `url` 사용). 텍스트, 소스 코드, Markdown, HTML, CSV, 이미지, PDF, Office 파일은 사이드바 미리보기 탭에서 열리고, 그 미리보기가 렌더링할 수 없는 압축 파일, 미디어 파일, 바이너리 실행 산출물은 OS 기본 앱으로 넘깁니다. `done`은 사용자의 승인 행동으로 남습니다. 사이드바는 `in_review` 항목마다 `Confirm` / `Send back`를 보여 주며 모델은 이를 기록하지 않습니다.

```text
research_worklog op=init                 # plan.json, no views
research_worklog op=update kind=gated    # a gate that needs the user
research_worklog op=claim                # take it as your role
research_worklog op=gate                 # in_review with evidence
research_state                           # the whole team state in one read
```

팀 협업이 켜져 있으면 호스트는 `team_task_*`를 공유 작업 보드로 지정하는 자체 Agent Teams 정책도 주입합니다. 기록은 여기에 남습니다. 팀 작업은 지속적 기록이 필요 없는 내부 할당에만 쓰고, 게이트, 증거, 결정, 실행 매니페스트, 사용자 수락은 `.research/worklog/`와 `runs/`에 둡니다. 완료된 팀 작업이 작업 로그 게이트를 대신하지는 않습니다.

`docs/` 디렉터리는 사용자가 읽는 산출물이므로 하나의 이름 규칙을 따릅니다. 번호는 '시리즈'에만 씁니다. 보고서 시리즈는 `001-<slug>` 번호 폴더(세 자리, 추가만, 재번호 없음, 건너뜀 허용)에 두고 번호·제목·날짜·작업 항목 id를 `docs/reports/INDEX.md`에 기록합니다. 설계 문서는 `docs/design/<design-id>.md` 한 파일, 논문은 `main.tex`와 `NN-<slug>.tex` 절 파일, 공용 그림은 `docs/figures/fig-<slug>.<ext>`이며 나머지 그림은 해당 문서와 함께 둡니다. 산출물은 정본 파일 하나만 두고, 같은 이름의 다른 형식은 같은 어간을 쓰며(`report.md`와 `report.docx`), 개정은 `final`이나 `v2`를 붙이는 대신 파일을 교체합니다. 파일 이름은 ASCII slug, 본문은 사용자의 언어입니다. 만든 경로는 모두 작업 항목의 `deliverables`에 등록합니다.

전체 규율은 프리셋 프롬프트와 프로젝트의 `AGENTS.md`에 있습니다.

## Git 워크플로

이 모드는 실질적 작업이 시작될 때 영구 추적을 초기화하며, 에이전트가 요청이 실제 작업인지 단순한 질문인지 판단합니다. 아직 저장소 안에 있지 않은 워크스페이스에서는 에이전트가 `research_workspace_init`을 호출해 `.research/worklog/`에 `plan.json`을 만들고 `git init`을 실행합니다. 중첩 저장소를 만들지 않고 스캐폴드를 커밋하지도 않습니다.

파괴적이거나 위험한 변경은 기본 브랜치를 직접 수정하지 않고 단계 이름을 딴 브랜치에서 진행합니다. 예를 들어 `task/<title>+<id>`이며, `<id>`는 게이트 작업이든 내부 작업이든 작업 항목 id입니다. 항목에는 base와 head 커밋이 기록되고, reviewer는 `git diff <base>..<head>`를 코드 리뷰 근거로 삼아 읽고 승인 검사도 다시 실행합니다.

브랜치는 항목이 수락된 뒤에만 병합하고 그다음 삭제합니다. 데이터셋, 체크포인트, 로그, 캐시 같은 생성물은 저장소에 넣지 않습니다. 프로젝트가 git 저장소가 아니면 리뷰는 파일 해시 스냅샷과 항목에 기록된 증거로 대체됩니다.

## 작업 로그

세션을 넘길 수 있는 작업은 코드 옆 프로젝트 루트에 작고 경계가 정해진 기록을 둡니다. `.research/worklog/plan.json`은 목표, 현재 마일스톤, 다음 행동, 차단 요인, 날짜가 붙은 결정을 담고, `items/<id>.json` 하나가 작업 항목 하나를 담습니다. `.research/worklog/PROGRESS.md`는 항목 상태를 중복하지 않으면서 에이전트가 재개용으로 읽는 짧고 덧붙이기만 하는 영어 서사를 더합니다.

재개 시 에이전트는 `research_state`를 호출한 뒤 저장소 전체가 아니라 자신이 맡는 항목 하나를 읽습니다. `session_search`는 세션 기록을 사용할 수 있을 때의 대체 수단이지 기록 자체가 아닙니다. 진행 로그는 기록을 다시 쓰는 대신 읽는 쪽의 꼬리 한도로 경계가 정해집니다. 도구가 저장소를 쓰므로 어떤 세션도 템플릿을 복사할 필요가 없습니다.

## 팀 모델 프로필

설정 페이지는 기본 팀원을 위한 이름 있는 모델 프로필 여러 개를 유지하며, 다음 스폰에는 선택한 프로필을 사용합니다.

여십시오:

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

페이지 상단의 프로필 바에서 다음을 할 수 있습니다:

- 다음 기본 팀원이 사용할 프로필(`Team profiles` 드롭다운)을 **전환**합니다.
- **New profile**는 역할 행 여덟 개가 비어 있는 프로필을 추가합니다.
- **Profile name**은 선택한 프로필의 이름을 바꿉니다. 이름은 필수이고 고유해야 하며 최대 60자입니다.
- **Delete profile**는 한 번 더 확인 클릭한 뒤 선택한 프로필을 삭제합니다. 마지막으로 남은 프로필은 삭제할 수 없습니다.

각 프로필에는 기본 멤버마다 한 행이 있습니다:

- **모델**: 모든 제공자의 모델을 담은 하나의 드롭다운이며, 클릭할 수 없는 제공자 그룹 헤더가 있습니다. 모델을 선택하면 provider와 model이 함께 설정됩니다.
- **추론 강도**: 선택한 모델이 공개하는 추론 강도 목록과 모델 기본값 옵션이 있는 두 번째 드롭다운입니다.

빈 모델은 "Lead의 라우트 상속"을, 빈 강도는 "모델 기본값 사용"을 의미합니다. `spawn_teammate_with_model`은 `model`을 생략하면 선택한 프로필의 역할별 기본값을 읽으며, 명시적 `model`은 이를 덮어씁니다. 역할에 설정된 라우트가 없는 팀원은 Lead 라우트를 상속합니다.

라우트 조회는 스폰 시점에 일어나며 프로세스 내 저장소로 대체하기 전에 `$DSH_HOME/research-team-settings.json`을 직접 읽으므로, Plugins 페이지가 저장된 적 없는 상태에서 열린 세션도 설정된 라우트를 확인합니다. 팀은 여덟 표준 역할로 제한됩니다. `spawn_teammate_with_model`은 역할(또는 그 역할과 같은 이름)을 받아들이고 다른 이름은 거부하며, 역할만으로 라우트가 선택됩니다. 이 도구는 각 멤버의 별칭(`builder-1`, `builder-2`, …)을 스스로 할당하고 같은 역할의 두 번째 활성 멤버를 거부합니다. 활성 프로필에 그 역할의 라우트가 없으면 팀원은 Lead 라우트를 상속하고 도구 결과에 그렇게 밝히는 `diagnostics` 노트가 붙습니다. Lead는 provider와 model 이름을 추측하는 대신 `research_team_routes`를 호출해 설정된 표를 읽을 수 있습니다. `research_team_member op=reset`으로 시작된 교체 멤버는 그 역할에 같은 라우트를 사용합니다. 그 별칭은 새 자식 세션마다 호스트의 영구 이름 규칙을 충족하도록 생성됩니다.

권장 역량 등급은 규칙이 아니라 출발점입니다:

| 역할 | 권장 등급 | 이유 |
| --- | --- | --- |
| `designer` | 가장 높음 | 설계 오류는 모든 실행을 무효로 만듭니다 |
| `advisor` | 가장 높음, designer와 다른 모델 계열 | 독립적 비판에는 다른 관점이 필요합니다 |
| `builder` | 높음 | 코드 정확성과 긴 컨텍스트 |
| `reviewer` | 높음, builder 및 runner와 다른 모델 계열 | 증거 감사에는 자체적인 시각이 필요합니다 |
| `researcher` | 중간~높음 | 베이스라인과 SOTA 판단 |
| `writer` | 중간 | 검증된 증거로 정리한 작성 |
| `data` | 중간~낮음 | 도구를 활용한 절차적 확보 |
| `runner` | 중간~낮음 | 깊은 추론보다 도구 신뢰성 |

프로필 목록 전체가 한꺼번에 저장되므로, 프로필을 전환해도 다른 프로필에서 편집한 내용이 버려지지 않습니다. 페이지는 저장 전에 이름을 검증하며, 저장이 거부되면 서버의 오류 텍스트를 표시합니다.

행 이름이 중요합니다: `research-team-settings`는 **패키지 루트** `dsh-research-team-preset`에 있어야 합니다. DSH의 클라이언트 모듈 스캐너는 정확히 패키지 루트인 행에 대해서만 `dsh.client`를 탐색합니다. 하위 경로 이름을 쓰면 호스트 플러그인은 시작되지만 페이지는 절대 로드되지 않습니다.

### 설정이 저장되는 위치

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
      "name": "빠른 실험",
      "roles": {
        "advisor": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    }
  ]
}
```

- `activeProfileId`는 다음 팀원이 사용할 프로필을 지정합니다. 값이 없거나 알 수 없는 값이면 서버는 첫 번째 프로필로 대체합니다.
- 레거시 파일(`{ "roles": { ... } }` 또는 래핑 없는 역할 맵)은 인메모리에서 `Default profile`라는 단일 프로필로 마이그레이션되며, 파일은 다음 저장 시 프로필 형태로 다시 기록됩니다. 레거시 `POST { "roles": ... }`는 활성 프로필만 갱신하므로 이전 스크립트가 다른 프로필을 없애지 못합니다.
- JSON 파일이 기준 원본(source of truth)입니다. 호스트 플러그인은 시작 시 이 파일을 로드하며, `getSettings()`와 `modelForRole()`은 이 파일에서 값을 새로 고칩니다. 따라서 페이지와 다음 팀원은 최신 값을 봅니다.
- 파일이 없거나 일시적으로 읽을 수 없을 때는 마지막으로 정상인 인메모리 스냅샷을 지우지 않고 유지합니다.
- 설정 파일은 이 저장소에 **없습니다**. 별도로 백업하십시오. 프로필 단위가 아니라 `DSH_HOME` 단위입니다.
- 자격 증명은 저장되지 않으며 프로필 이름과 provider/model/effort 문자열만 저장됩니다.
- 설정 저장은 DSH 재시작 없이 적용됩니다. 저장소가 파일을 다시 읽고 다음 스폰에서 활성 프로필을 확인합니다. 이 플러그인의 코드 자체를 변경하려면 여전히 DSH 재시작이 필요합니다. 호스트 절반이 호스트 수준에서 WebSocket/HTTP 라우트와 Plugins 페이지 슬롯을 등록하기 때문입니다.
- 버전 0.1.0은 이전 빌드의 로더 버그를 수정합니다. 파일은 역할을 `"roles"` 아래에 감싸는데, 이전 로더는 객체 전체를 역할 정규화기(role normalizer)에 넘겨서 재시작 후 모든 설정이 비어 있었습니다. 현재 로더는 `"roles"`를 풀어내고, 이전 파일을 마이그레이션하며, 호환성을 위해 래핑 없는 역할 맵도 지원합니다.

## 구성 참조

| 설정 | 위치 | 비고 |
| --- | --- | --- |
| 프리셋 id | `cordis.patch.yml` | `research-lite` 또는 `research-team`; 새 세션을 만들 때 하나를 선택합니다. 팀 모드의 팀원은 `research-team`을 상속하고 Research Mode는 임시 서브에이전트를 사용합니다 |
| 프롬프트 | `prompt/` | `plugin/prompt.js`가 프리셋 페르소나로 마운트하는 영어 공유 코어와 `prompt/roles/`에서 주입하는 에이전트별 역할 절입니다. `plugin/roles.js`는 수동 재로드를 위해 브리프를 내장 skill로도 제공합니다 |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | `false`로 설정하면 `spawn_teammate_with_model`, `research_team_member`와 그 서비스 래퍼가 제거됩니다 |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | modeled spawn 도구가 사용하는 하위 에이전트 제공자; 기본값 `spawn` / `fork` |
| `research-team-settings` 행 | `cordis.patch.yml` | 최상위 호스트 행; 패키지 루트 이름을 유지하십시오 |
| `dsh-research-team-panel` 행 | `cordis.patch.yml` | 연구 사이드바 모듈의 최상위 호스트 행; 패키지 이름으로 마운트됩니다 |
| 팀 모델 프로필 | `$DSH_HOME/research-team-settings.json` | 이름 있는 프로필; 활성 프로필이 여덟 기본 역할의 provider/model/reasoningEffort를 제공합니다 |

## 동작 방식

`cordis.patch.yml`은 `research-team`과 `research-lite` 두 프리셋 및 최상위 설정 행을 선언합니다. `research-team`에는 prompt 행, 역할 브리프 행, 도구 행, modeled-teammates 하위 모듈이 있습니다. prompt 행은 모든 멤버에게 `prompt/core.md`를 마운트하고 각 에이전트 자신의 역할 브리프를 덧붙이며, 역할 브리프 행은 수동 재로드를 위해 `research-role-lead`와 여덟 전문 브리프를 내장 skill로 계속 제공합니다. 프리셋은 `@deepseek-ai/dsh-tool-subagent-control`과 `@deepseek-ai/dsh-tool-agent-team`도 마운트합니다. 프로필은 하위 에이전트와 에이전트 팀 서비스를 제공할 뿐 도구 패키지는 제공하지 않으므로, `list_agents`, `send_message`, `wait_agent`, `interrupt_agent`, `team_task_*`는 프리셋이 이를 선언할 때만 존재합니다. 시작된 팀원은 두 번째 프리셋을 마운트하지 않고 이 프리셋을 상속하며, spawn 도구는 팀원의 호출을 거부하므로 Lead만 팀원을 만들 수 있습니다.
- **조정 작업 로그**: `plugin/index.js`가 프리셋 범위에 영어 작업 로그 절(`plugin:dsh-research-team-worklog`)을 등록하고 현재 프로젝트 루트를 확인하는 `research_project`를 제공합니다.
- **역할별 라우팅과 멤버 수명 주기**: `plugin/modeled-teammates.js`가 `AsyncLocalStorage`로 `subagents.startActivation`을 감싸고 modeled spawn에만 `agentOptions`를 주입하며, `research_team_member op=reset` 교체도 포함합니다. 라우트는 `plugin/settings-file.js`(스폰 시 읽는 설정 JSON)에서 확인하고 프로세스 내 저장소로 대체하므로, 프리셋 하위 모듈이 최상위 설정 행이 그 저장소를 채웠는지에 의존하지 않습니다. `research_team_member`는 `workspaceRegistry.archiveSession(id, { stopActivity: true })`로 보관하고 `unarchiveSession`으로 복원하며, 각 수명 주기 변경을 `.research/team/members.jsonl`에 덧붙이기만 하는 행으로 기록합니다. 패널 로스터는 보관된 행을 건너뜁니다. 공식 Agent Teams 패키지는 수정되지 않습니다. Cordis는 서비스를 추적 가능한 프록시로 반환하므로 래퍼는 메서드 동일성 대신 자체 속성 설명자를 검증합니다.
- **설정**: `settings/index.js`가 프로필 JSON 파일을 로드/저장하고 `GET/POST /api/dsh-research-team-settings`를 제공합니다. `client/index.js`는 `plugins.row.config`를 통해 Plugins 페이지의 프로필 편집기를 등록합니다.
- **새로 고침**: `plugin/settings-store.js`가 인메모리 스냅샷을 보관하고, 읽기와 spawn 시마다 활성 프로필을 확인하며, 읽기에 실패하면 마지막 정상 스냅샷을 유지합니다.

## 문제 해결

### 재시작 후 설정이 초기화되는 것처럼 보임

버전 0.1.0은 알려진 원인을 수정했습니다. 이전 로더는 `{ roles: ... }` 객체 전체를 역할 정규화기에 넘겨서 모든 설정이 비어 있었습니다. 0.1.0 이상으로 업데이트하고 DSH를 재시작한 뒤 다음을 확인하십시오:

- `$DSH_HOME/research-team-settings.json`이 존재하고 저장된 프로필을 포함하는지;
- 이전 `{ "roles": ... }` 파일은 단일 `Default profile` 프로필로 표시되며, 다음 저장 시 프로필 형태로 다시 기록되는지;
- `research-team-settings` 행의 이름이 정확히 `dsh-research-team-preset`인지;
- 현재 호스트가 오래된 설치본이 아니라 이 체크아웃을 실행 중인지.

### 모든 팀원은 Lead의 모델로 실행된다

구성원의 첫 메시지 위에 출력되는 spawn 결과를 확인한다. 설정된 또는 명시적 라우트가 적용되면 `requested=<provider>/<model> effort=<effort>`가 표시되고, 어떤 라우트도 맞지 않으면 `requested=inherit (Lead route)`와 `note:` 줄이 표시된다. `note:`가 역할을 지목한다면 그 역할에 활성 프로필의 provider/model이 없다는 뜻이다.

설정 파일과 무관한 원인이 두 가지 더 있다.

- Lead가 modeled 도구 대신 일반 위임 도구를 사용한 경우. 이는 역할별 라우트를 우회한다. persona는 Lead에게 modeled 도구에 `model`을 넘기지 말고 이름이 불확실하다고 폴백하지 말라고 요구한다.
- 설정 행이 실행 중인 호스트가 읽는 것과 다른 `DSH_HOME` 아래 저장된 경우. `research_team_routes`가 출력하는 `settings file:` 줄과 `echo $DSH_HOME`을 비교한다.

### Plugins에 설정 페이지가 나타나지 않음

- 행은 `dsh-research-team-preset/settings`가 아니라 패키지 루트여야 합니다.
- 클라이언트 절반은 설치 후 DSH 재시작과 브라우저 새로 고침이 필요합니다.
- 프로필에서 번들이 활성화되어 있는지 확인하십시오.

### 팀 도구가 없음

같은 프로필에서 [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness)을 활성화하고 재시작하십시오. 설치기는 이를 안내하지 않습니다.

### 사이드바에 작업 항목이 없음

연구 패널은 `.research/worklog/items/`의 작업 항목을 읽습니다. `research_worklog`로 항목을 등록하거나 갱신하면 패널이 5초 이내에 반영합니다.

### `spawn_teammate_with_model`을 사용할 수 없음

이 하위 모듈은 내부 하위 에이전트 서비스를 감쌉니다. DSH 업그레이드로 활성화 형태가 바뀔 수 있습니다. 실패 메시지를 확인하고, 래퍼를 설치할 수 없으면 `research-modeled-teammates.enabled: false`로 설정하고 재시작한 뒤 프로필의 위임 도구를 사용하십시오.

### 프리셋이 목록에 없음

번들이 설치되고 활성화되었는지 확인하고 DSH를 재시작한 뒤 새 세션을 여십시오. 프리셋 선언은 시작 시 로드됩니다.

### `research_project`가 워크스페이스를 확인하지 못함

GUI에서 작업 디렉터리를 DSH 프로젝트/워크스페이스로 열거나 알려진 프로젝트를 전달하십시오. 이 도구는 추측하지 않습니다.

## 알려진 제한 사항

- 역할별 모델 라우팅은 공식 Agent Teams 확장이 아니라 내부 서비스 래퍼입니다. DSH 업그레이드로 깨질 수 있으며, 대체 방법은 위에 문서화되어 있습니다.
- 프로필 수준 의존성은 자동으로 설치되거나 활성화되지 않습니다. 이 저장소는 이를 문서화할 뿐 관리하지 않습니다.
- 팀 모델 프로필은 `$DSH_HOME` 아래의 독립 JSON 파일에 있으며, DSH의 표준 구성 내보내기/백업에 포함되지 않습니다. 다른 머신으로 옮길 때는 이 파일을 복사하십시오.
- 모델 메뉴는 제공자 그룹이 있는 네이티브 `<select>`이며, 검색 가능한 사용자 정의 선택기가 아닙니다.
- 이 모드는 세션 시작 시 여덟 팀원을 자동으로 생성하지 않습니다. Lead가 작업에 필요한 만큼 역할을 만듭니다.
- 이 모드는 기존 저장소 안에 저장소를 초기화하지 않으며, 저장소 스캐폴드를 스스로 커밋하지 않습니다.
- 멤버는 하위 에이전트 계층을 하나 사용할 수 있으며, 더 깊은 위임은 의도적으로 비활성화되어 있습니다.

## 라이선스

MIT. [LICENSE](../LICENSE)를 참고하십시오.

## 감사의 글

이 프리셋은 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)와 [Cordis](https://github.com/cordiverse/cordis) 위에 만들어졌습니다. 프리셋은 작업을 프로젝트 작업 로그에 기록하며, 팀 도구는 공식 Agent Teams 프로필 번들에서 옵니다. 플러그인 제작자들과 실제 연구 프로젝트에서 이 모드를 시험하는 모든 분들께 감사드립니다.

기여와 내부 개발 노트는 [DEVELOPMENT.md](../DEVELOPMENT.md)에 있습니다.
