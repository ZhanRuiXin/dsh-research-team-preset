# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.4.x](https://img.shields.io/badge/DSH-0.4.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**一個把單一工作階段變成小型、協同研究團隊的 DSH agent preset。**

**版本 0.6.3** · **更新 2026-12-30**

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <strong>繁體中文</strong> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## 概觀

Research Team Mode 是一個 DSH agent preset，用來以團隊而非單一聊天的方式執行端到端研究。Lead 負責規劃工作、維護工作日誌（`.research/worklog/` 下的 JSON 儲存，每項工作一個項目，無論是關卡工作項或內部步驟）、分派工作、整合結果並與使用者溝通。八名預設專家分別涵蓋顧問評估、文獻與證據、資料取得、實驗設計、程式、執行、獨立複核與論文寫作。

此模式是為橫跨數天或數週、需要可追溯證據，且受益於清楚角色界線的研究而打造。它不是一次問答模式：Lead 只會建立任務實際需要的角色。

本 preset 為整個團隊共用一個核心。`prompt/core.md` 存放共用紀律，由 `plugin/prompt.js` 掛載；同一列會從 `prompt/roles/` 追加每個 agent 自身角色的簡報，因此 Lead 取得 Lead 簡報，隊友取得 `spawn_teammate_with_model` 記錄的簡報。這些簡報仍可透過 `plugin/roles.js` 以 `research-role-<role>` skill 的形式手動重新載入。每位成員執行相同的 preset，共用同一段可快取的前綴，只攜帶自己需要的規則。

**Research Mode（`research-lite`）。** 同一個外掛套件也宣告了可獨立進行端到端研究的預設。主 agent 保留「科研」分頁、worklog、證據、設計、架構卡、實驗准入與文獻工具，直接涵蓋文獻調研、資料取得、設計、實作、實驗、複核與論文產出，並可視需要為有界限的任務啟動臨時子代理。新建工作階段時選擇「Research Mode」。

## 一覽

| | |
| --- | --- |
| **預設角色** | 8 名：advisor、designer、researcher、data、builder、runner、reviewer、writer |
| **工作流** | 關卡制：每項工作都是工作項；JSON 帳本是唯一狀態，另有只追加的英文進度日誌；建項、認領、執行、回報、複核、使用者驗收 |
| **完成** | 關卡工作項停在 `in_review`，只有使用者能關閉它；內部步驟由擁有者關閉 |
| **模型路由** | 透過 Plugins 頁面的設定表單，為各角色設定 provider、model 與推理強度 |
| **Git** | 實質性工作開始時由 agent 初始化；破壞性改動走分支；驗收通過後才合併 |
| **工作日誌** | `.research/worklog/` JSON 儲存加上只追加的 `PROGRESS.md`；不產生 Markdown 視圖；恢復時先讀 `research_state`；每輪開始也會附上一則簡短的帳本提醒，列出未完成項目、進行中的卡片與未結束的執行 |
| **延續性** | 每個專案在根目錄一份儲存；恢復的工作階段會呼叫 `research_state`，只讀取需要的那一個項目；儲存與 git 讓狀態跨工作階段延續 |
| **執行環境** | PTC（`run_code` + 產生的 SDK），每位成員一層 subagent |

## 適用對象

- 結合文獻回顧、實作、實驗與論文產出的研究專案。
- 需要從主張追溯到來源、執行記錄或日誌之證據鏈的團隊。
- 想要顧問與獨立審查者，而不是單一通用 agent 的使用者。
- 應由使用者做最終驗收決定，而非由 agent 決定的工作。

**不適用於：** 快速的事實性問題、單一檔案編輯，或一次回答就足夠的任務。此模式會指示 Lead 直接回答簡單問題，只在實質研究時才動員團隊。

## Lead 如何與你溝通

Lead 的回覆是科學性溝通，而不是狀態播報：先給結論或結果，再給支撐它的證據（run id、資料集、指標及其不確定度與樣本量、來源），然後說明哪裡仍不確定，最後是需要你決定的事項。每項陳述都標明其性質——觀察到的事實、推論、假設或尚未解決的問題——方法要講到你能跟上並持續學習為止。

內部機制留在內部。agent 之間的交接、重試、工具報錯、工作日誌記帳，以及團隊在工作中得到的經驗，除非會改變某個結果的解讀或阻礙決策，否則不轉發給你。成員報告會被轉述為「主張—證據—邊界」，而不是原樣貼上。

分工是明確的：你決定科學方向並判斷證據，團隊承擔檢索、實作、實驗與驗證的工作量。

你的問題就是這一輪的契約。你要的是綜述、可拓展方向或一個決定，回答就先交付這些；研究計畫、門檻或終止條件只是補充，不能替代。回覆按你的問題逐條作答，每條給出證據和完整細節所在檔案；暫時答不了的，直說還缺什麼。

長回合不等於沉默。團隊連續工作超過約十分鐘，Lead 先給一條簡短的中間答覆，說明已經定了什麼、還在收集什麼、下一條答覆何時來，讓你能在算力花完之前改變方向。

前人的否定性結果約束的是產生它的方法、資料和預算，不是這個想法本身。關閉一個方向之前，要先把想法的最強版本寫出來並證明它仍然失敗；每一句「無法主張」都要配上一句「在什麼條件下可以主張」以及需要什麼證據。

## 需求

Research Team Mode 是**profile 層級的 DSH bundle**。此 bundle 不會安裝或啟用它所使用的 profile bundle；DSH 的套件安裝器處理的是 npm 相依套件，而不是功能 bundle。請先在同一個 profile 中啟用相依項目。

| 能力 | 提供者 | 備註 |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.4.x` | 以 `0.4.1-alpha.1` 為開發基準；其他版本可能可用但不保證 |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | 在 subagent 樹內共用任務 DAG 與變更等待；隊友是可繼續的 subagent 子會話，本 preset 把工作記錄在自己的工作日誌裡。Research Team Mode的工作階段（包括較舊的工作區）會啟用團隊協作，因此不必手動設定「智能体团队协作」開關；Research Mode不啟用它，也不需要此 bundle。 |
| PTC 執行環境 | [`@deepseek-ai/dsh-tool-registry-ptc`](https://github.com/deepseek-ai/deepseek-harness) 與 [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | 屬於 DSH 基礎的一部分；啟用 `run_code` |
| Agent Mode 對等能力 | [`@deepseek-ai/dsh-tool-cua`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-cordis`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-document`](https://github.com/deepseek-ai/deepseek-harness) | Research Mode 與 Research Team Mode 都會掛載官方 Agent Mode 工具：`cua`（在 PTC 中為 `tools.cua`）、`cordis_inspect`、Office 工具 `document_render`、`document_convert` 與 `document_recalculate`、透過 `skill-filesystem` 提供的內建 DSH 技能目錄，以及子代理的模型探索。CUA 需要宿主原生的 Computer Use 能力；缺少該能力時，官方列會撤下工具與其技能。在 DSH 0.4.1 中，Agent Mode 是唯一可見的原生模式，Research Mode 與 Research Team Mode 仍是獨立的 bundle preset。 |

**可選聯動外掛。** 這些是他人開發的外掛；本 preset 不依賴它們，也不會安裝它們，安裝只為與團隊聯動：

- **Zotero**（`dsh-zotero`）——提供共享文獻庫工具（`zotero_*`）與 paper-fetch 匯入路徑。沒有它時，文獻工作改用 Semantic Scholar、arXiv 與網路檢索，證據表仍記錄 claim、來源與位置。
- **Mnemon**（`dsh-mnemon`）——提供跨工作階段的持久筆記（`mnemon_*`）。沒有它時，由工作日誌與 `CHANGELOG.md` 承擔連續性。

若缺少相依項目，此模式仍可部分載入，但團隊工具或設定頁面將無法使用。外掛管理員不會提示這些 bundle，也不會自動連結它們。

## 安裝

此 preset 以 DSH bundle 形式發佈，npm 套件名為 `dsh-research-team-preset`。

### 從 DSH 外掛頁面安裝

1. **在目標 profile 中啟用必要的 bundle**：Agent Teams [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness)。上述可選整合可以現在或稍後加入。
2. 開啟 **設定 → 外掛**，點擊 **新增**。
3. 貼上安裝來源：npm 套件用 `dsh-research-team-preset@0.6.3`；固定原始碼用 `github:ZhanRuiXin/dsh-research-team-preset#v0.6.3`；本機 checkout 用 `link:/absolute/path/to/dsh-research-team-preset`。
4. **重新啟動 DSH。** preset 列與 bundle 的用戶端部分在啟動時載入。
5. **確認 bundle 在同一個 profile 中已啟用**，然後**開啟新工作階段**，在模式選擇器中選擇 **Research Mode** 或 **Research Team Mode**。

### 從命令列安裝

```text
dsh plugin add dsh-research-team-preset@0.6.3
```

若要固定原始碼而不是從 registry 安裝：

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.6.3
```

> 此模式是 profile 層級的 bundle：在一個 profile 中安裝不會在另一個 profile 中啟用。每個 profile 都要重複安裝與前置步驟。

## 首次執行

在開始實際工作前，請 Lead 檢查環境與工作日誌：

```text
list_agents                    # create only the roles the task needs
research_project               # resolve the current project root
research_workspace_init        # seed .research/worklog/ JSON, no views
```

典型的首次任務：

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_worklog (gated item at a user gate, internal item otherwise) -> send_message
Members: research_worklog op=claim -> work -> op=gate with checklist evidence and base..head -> send_message
Reviewer: independent PASS/FAIL with evidence through research_worklog op=update
Lead: summarize -> a gated item goes to user acceptance (done, set by the user); internal steps close on their own
```

## 預設團隊

| 角色 | 職責 |
| --- | --- |
| `advisor` | 獨立評估研究方向、問題框定、核心主張、證據充分性與論文策略，並在 Lead 要求時提供候選構想與創新框定的排序組合。預設以建設性方式審查：先說站得住的部分，再指出少數會威脅結果的問題，並為每個問題給出最小修補或一個具體替代方案，最後給出 proceed / revise / stop。僅提供建議，不是關卡 |
| `researcher` | 文獻搜尋、取得、精讀、證據擷取，以及「主張 → 來源 → 位置」證據表。優先搜尋共享 Zotero 文獻庫，缺少所需文獻時匯入附帶 PDF 的正式版全文，依 DOI／標題去重，並與團隊分享 `zotero://` 參照 |
| `data` | 外部資料集與模型權重的取得，包含來源可得性與授權／存取狀態、具續傳與限速處理的下載工具、依發布方雜湊值做的完整性校驗、解壓縮、manifest 契約、小型驗證樣本與磁碟帳本；不寫訓練程式碼，也不改評估協定 |
| `designer` | 擁有實驗設計文件：問題與假設、協定與對照、基線、消融、指標與統計計畫、算力預算，以及執行進行中的設計變更控制；不寫正式程式碼，也不執行實驗 |
| `builder` | 程式碼、設定、資料管線、測試與可重現的進入點；不負責長時間訓練 |
| `runner` | 啟動並監控訓練／評估；記錄 run id、設定、種子、指標、日誌、檢查點與產物路徑 |
| `reviewer` | 獨立驗證文獻筆記、程式碼、結果與論文主張／引用；以阻擋性證據給出 PASS/FAIL |
| `writer` | LaTeX 論文草稿：行文、章節、表格、圖說、引用與圖表程式碼；不執行實驗或修改程式碼／模型 |

Lead 負責目標釐清、拆解、帳本管理、分派、整合、摘要、最終資產組裝與交付。每份角色簡報都會點名該角色使用的工具，並標明哪些是唯讀的；researcher 的簡報把文獻庫搜尋、閱讀清單歸檔與證據擷取設為工作的一部分，而不是等到被要求才做。成員可使用一層 subagent 處理界定清楚的子任務；他們不能建立隊友。Lead 讓自己的工具使用保持輕量，能用一句給使用者的進度更新說清的事，就不再多跑一次例行呼叫，深入的工作留給擁有它的成員。委派是預設：Lead 在開始前把每條工作流映射到對應角色，自己只保留整合與使用者溝通，一旦發現自己在做專項步驟，就立刻交還給它的擁有者。只有小型、單一工作流的任務是例外；工作量大的一律交給對應角色。Lead 不替成員認領工作項，而是用 `research_team_member op=reset` 把新階段——或已停止成員的工作項——連同自包含的工作日誌交接給同角色的新成員，並在第一次更新裡說明分工，讓使用者能在算力花出去之前改向。

**更換成員。** DSH 無法刪除隊友。隊友是 Lead 的持久子會話，宿主會在該 Lead 工作階段的 subagent 目錄中永久保留它的名稱；沒有任何宿主工具或 API 能移除目錄列或釋放名稱。本 preset 透過僅 Lead 可呼叫的 `research_team_member` 提供 DSH 支援的生命週期。每個角色最多只能有一個使用中成員：Lead 為某個角色建立的第一個隊友取得別名 `builder-1`，之後建立的依序取得 `builder-2`、`builder-3`……；Lead 傳入的是角色而不是自訂名稱，並以傳回的別名識別該成員，而它的工作日誌擁有者仍是角色。`op=list` 列出使用中與已歸檔的成員。`op=archive` 中斷成員、將它寫入工作區的持久歸檔，使其不能再執行回合，並從面板隱藏；宿主仍會在 `list_agents` 中將它列為 inactive，名稱也繼續保留。`op=restore` 取消歸檔並帶回它先前的對話，但同角色另有使用中成員時會拒絕。`op=reset` 以同角色的新成員替換舊成員：新成員在下一個別名、空上下文下啟動，注入角色簡報並套用角色路由，然後歸檔舊子會話。它適用於兩種情況：成員已失去其角色所需的上下文，或一個階段已結束且下一項指派與舊工作階段沒有共同事實（不繼承舊假設的新設計、新的實驗線、新的交付物或審查對象）。在階段邊界重置前，先確認工作日誌中的工作項帶有後繼者所需的狀態、證據與下一步；在 `item` 傳入工作日誌 id，使第一個任務由該工作項產生；傳入 `trigger`（`phase-boundary`、`context-pressure`、`session-recovery` 或 `other`），使歸檔列記錄原因；任何額外限制則放在 `prompt`（未提供 `item` 時必填）。以傳回的別名識別替補，其工作日誌擁有者仍是角色。仍持有未記錄狀態、未提交變更或正在進行之執行的成員不要重置，正在進行的修訂或審查迴圈、只剩一兩回合的收尾也不要重置；只有快取失效不構成理由。替補會先啟動、舊成員後歸檔，因此啟動失敗時團隊不變；若之後歸檔本身失敗，結果會帶警告，舊成員可以再次歸檔。若只想暫停執行中的成員而不讓它退役，請使用 `interrupt_agent`。

![Lead 統籌團隊工作](images/lead-flow-zh.png)

*Lead 負責統籌分派，八位專職成員各自把計畫、執行、證據與草稿交回；由 Lead 整合推進。*

### 共享 Zotero 文獻庫

共享文獻庫也可以經由本 preset 的 `research_zotero` 工具直接存取 Zotero 的本地 API：讀取不需要金鑰；首次寫入會請 Zotero 產生一組本地 API 金鑰，使用者可用「永遠允許」記住它（本 preset 會把它存進宿主的憑證儲存；若該 profile 未組裝憑證服務，則退回 `~/.dsh/research-team/zotero-key.json`，因此之後的寫入與 DSH 重啟都會沿用，不再重複詢問；並行的首次寫入會合併為一次授權請求），且每次變更都會追加到 `.research/library-log.jsonl`。它涵蓋條目的完整生命週期——帶 limit/offset 與標籤或集合範圍的 `search`、`create`、`update`、標籤與集合歸屬、子筆記（`note`、`noteUpdate`、`noteDelete`）——以及入庫所需的操作：`attach` 執行 Zotero 的三段式上傳，把論文的 PDF 放進文獻庫；`export` 回傳 BibTeX、BibLaTeX、RIS 或 CSL JSON；`annotations`、`fulltext` 與 `file` 讀取 PDF 的標記、索引文字與路徑；`fields` 列出條目類型的合法欄位；集合的改名／移動／刪除、儲存的檢索與資源回收筒（`delete`/`restore`）補齊其餘管理。標籤與集合的編輯會在條目版本下先讀後併寫，因此並行編輯會失敗而不是覆蓋；破壞性操作需要 `confirm: true`，且只會把物件移到資源回收筒。宿主的 `zotero_*` 寫入工具仍保留逐次變更的計畫卡，因此使用者想逐條審核每次變更時就用它們。

researcher 把使用者的 Zotero 文獻庫當作團隊的共享文獻來源。它先搜尋既有的集合與條目，再搜尋公開網路；重複使用已附加的 PDF 與註記片段；只有在缺少某篇文獻時，才匯入正式發表版本全文，附上 PDF 並歸檔到專案集合。匯入預設走 `research_zotero`，因此團隊只需授權一次本地 API 金鑰，而不是每次寫入都出現一張計畫卡；宿主的 `zotero_*` 寫入工具保留給使用者要求逐條審核每次變更的情況。匯入會依 DOI 與標題去重，不動使用者的標籤與集合，並把 `zotero://` 條目參照記錄到證據表與該條目的證據裡，讓每位隊友讀到同一篇論文，reviewer 也能抽查相同的頁面。當全文受付費牆限制或只有中繼資料時，researcher 會記錄連結並把證據標為僅中繼資料，而不是匯入替代品。

### 顧問審查

advisor 是科學上的共同思考者，而不是守門人。它先說明計畫中哪些部分成立、為什麼成立，然後按對結果的威脅程度排序，最多指出三個問題，每個問題都錨定到具體的步驟、主張或數字。每個問題都附帶能讓計畫變得可接受的最小修補，或一個帶有取捨說明的具體替代方案；只給否決不構成一次審查。它把「這個方案回答不了問題」與「這個方案可行，但更弱或更昂貴」區分開，說明計畫在什麼條件下可以接受，最後給出 proceed、revise（列出必須的修改）或 stop（並給出應改走的方向）。它按專案實際承諾的標準評判並說出該標準，而不是假定最嚴苛的標準：一個對其既定目標成立的計畫，不會因為更強的主張需要更多證據就算失敗；目標本身不對時，則單獨作為範圍決策交給你。判斷所需的證據缺失時，它指出能定論的最便宜實驗或來源。方案成立就明確背書，而不是製造疑慮；stop 一定附帶替代方向。它仍然只是建議：由 Lead 決定，reviewer 仍是獨立的 PASS/FAIL 關卡。

每次諮詢都由 Lead 準備，而不是把對話直接轉交。Lead 把使用者問的問題轉譯成 advisor 必須回答的決策，附上涉及的論斷或計畫、當前證據及其範圍、擺在桌面上的選項、限制，以及使用者需要從這個回答裡得到什麼；含糊或過載的問題會先被收窄，使用者的原始訊息和團隊內部經過不會一併轉過去。每個決策點只諮詢一次，不用來確認 Lead 已有證據能自己辯護的結論，也不讓 advisor 替 Lead 總結它自己的工作；回覆以科學結論與仍待決定的問題的形式回到使用者面前，而不是轉發原文。

當任務需要創新點時，Lead 會送出一份獨立的構想簡報，點名缺口、證據及其範圍、限制與預算。advisor 以一小組排序過的構想作答，每個構想都可檢驗且彼此不同，並附上它相對於最接近既有工作的新穎性、能證偽它的最小實驗、主要混淆因素或風險，以及粗略成本。Lead 選擇要以 `research_decision` 記錄哪個構想；正式協定仍由 designer 擁有，審查仍維持 proceed / revise / stop 格式。

## 設計歸屬

Lead 不撰寫實驗設計。對於以設計為主的工作，designer 在專案工作區中擁有一份設計文件（`docs/design/<name>.md` 或專案既有的設計位置）：問題與假設、協定與對照、基線、消融、指標與統計計畫、算力預算，以及執行進行中所做的設計變更日誌。

builder 實作該設計，runner 執行該設計，reviewer 在提案關卡檢查該設計能否回答所提出的問題，並在結果關卡檢查執行是否與設計一致。advisor 在提案關卡給出獨立的科學判斷。Lead 確認設計文件存在，且 researcher 與 data 的輸入已就位，然後接納或退回該步驟。對於以實作為主的工作，由 builder 起草設計，advisor 審閱一次。

在最終關卡或高風險關卡，reviewer 可以啟動一個乾淨上下文、一次性、限定範圍的 subagent，作為獨立的第二遍複核。該 subagent 會收到一份自包含的審查資料包，且不得寫入、執行實驗或委派；它的 PASS/FAIL 只是建議，最終結論仍由 reviewer 記錄。它不是隊友，不會出現在團隊面板；當 `subagent` 或委派深度不可用時，reviewer 回退到自己的複核。

## 寫入範圍

每個角色只在自己的寫入範圍內寫檔案：advisor 和 reviewer 不寫任何檔案；researcher 擁有 `literature/`、`notes/` 和 `.research/docs/`；data 擁有 `data/`、`manifests/`、`scripts/` 下的下載腳本、`reports/` 和 `docs/reports/`；designer 擁有 `docs/design/`、`.research/designs/` 和 `.research/architecture/`；builder 擁有 `src/`、`configs/` 和 `tests/`；runner 擁有 `runs/`、`logs/` 和 `checkpoints/`；writer 擁有 `docs/paper/` 和 `docs/figures/`（舊專案的 `paper/`、`figures/` 仍接受）；Lead 沒有檔案和命令工具，自己的整合工作透過帳本記錄。讀取、檢索和架構卡上的註記對所有人開放。`docs/` 只放給使用者看的交付物；內部狀態放在 `.research/`。

寫入範圍是契約而不是偏好：屬於其他角色的變更，要回報給該擁有者，而不是由錯誤的成員直接寫。advisor 以唯讀方式啟動，因為它只做推理；其他所有角色（包括 reviewer）都繼承 Lead 的 sandbox 權限，並保留 Lead 被收回的檔案與命令工具，因為專項工作由他們執行。審查仍然什麼都不改：reviewer 的寫入範圍是空的，因此它只回報需要改什麼，並說明它執行了哪些命令、那些命令寫了什麼。確實需要越界寫入的隊友，必須在開工前取得 Lead 的明確豁免，並記錄在卡片上。

工作項進入 in_review 之前，由擁有者或 Lead 用角色名加上變更路徑（或 base 與 head 提交）執行 `research_scope_check`。越界要嘛把變更交給所屬角色，要嘛記錄 Lead 批准的豁免，絕不在卡片進行中放寬範圍。專案可以在 `AGENTS.md` 或卡片上收窄或擴展某個範圍，該步驟以卡片為準，後續工作階段讀到同一條規則。

## 實驗准入

算力花在決策上，而不是花在活動上。超出簡單冒煙測試的任何執行，在開始前都要由設計文件或工作日誌記錄：這次執行要回答的問題、假設、預期結果以及算作支持所需的效應量、能推翻它的結果、停止條件、必須超過的基準線、成本最低的試點，以及預算。沒有這份記錄的執行不予准入，而且這條規則必須能夠回出「停止」。

團隊先跑試點：用仍有可能證偽假設的最小配置，對照預註冊的門檻判斷，然後才明確決定是否放大。若試點沒有達到門檻，就停止這條線，記錄負結果並上報，不得增加種子或變體去把差距平均掉。一次只改一個變數，中途改動協定要記錄原因；執行同時受預算、同一失敗重複兩次、指標停止變化這三條邊界約束。

由 Lead 准入執行，runner 在缺少預檢記錄時拒絕啟動，reviewer 在結果關卡核對執行是否與預註冊規則一致、停止決定是否被遵守而不是被推翻。

## 跨工作階段延續

工作階段是一段對話，而不是專案本身：工作日誌與 git 承擔工作，聊天、團隊與背景工作則不會活過工作階段。在已經有工作日誌的專案中，第一次實質行動之前，agent 會呼叫 `research_state`，並在規劃或花費算力之前讀取它正在接手的那一個工作項。

工作日誌位於 `research_project` 傳回的專案根目錄，而不是工作階段的子目錄，因此專案上的每個工作階段共用同一份儲存。`.research/` 儲存、git 與記憶是持久的；`.research/worklog/PROGRESS.md` 是只追加的敘事，隊友對話與背景工作只存在於工作階段中。之後的工作階段必須知道的任何事，都要在工作階段結束前透過工具記錄下來。

跨回合仍在執行的實驗或長任務，要在工作項的 `next` 與 `evidence` 欄位留下任務或終端控制代碼、主機、開始時間、預計完成時間與決策規則。恢復時先確認存活；成為孤兒的執行要核對後交給使用者決定採用、重新啟動或停止，而不是悄悄重跑一遍。由已不存在工作階段持有的工作項，回報給使用者重新開啟，絕不接管。

## 研究側欄

<img src="images/panel-zh.png" alt="研究面板，示意資料" width="100%">

*研究側欄（中性示範資料）：九位成員、依類別分組的架構卡片、含已完成項目的工作項、三條示範實驗和三條合成文獻條目。*

本 preset 會在右側邊欄新增一個「研究面板」分頁。它回答團隊現在在做什麼、卡在哪裡、下一步是什麼：來自計畫的目標、來自 JSON 儲存的作用中工作項（已完成的項目在「已完成」開關之後）、帶有生命週期與核准狀態的執行（已結束的執行在同一個「已完成」開關之後，且只有 `runs/` 下帶有 `manifest.json` 的目錄才算一次執行）、依專案自訂分組顯示的架構卡（每組是一張有邊框的卡片，名稱在固定的左欄，標籤向右換行），以及目前團隊。點擊工作項或實驗可展開該列：工作項會打開完整標題、下一步、阻塞原因、證據與清單；執行會打開它的問題、假設、決策規則、原因與時間。再點一次即可收起。內部步驟若在 `parent` 指名它所服務的關卡工作項，就會巢狀在該工作項內，並在工作項展開時出現；進行中的關卡工作項預設展開。巢狀步驟的行為與頂層列相同——點擊可展開或收起，可同時展開多列——並按可能的執行順序排列：進行中優先，接著是待辦、阻塞、待審查，已完成的排最後，同一組內以最舊的戳記優先。「工作項」標題列還有「阻塞項決策方式」下拉選單：「人工決策」把新的阻塞留給你，「智能決策」把它們送給 advisor，由 advisor 用 `research_decision` 記錄答案，工作項便直接前往議定的下一步，而不是停在阻塞。「文獻」區塊會呈現團隊用 `research_literature` 維護的專案閱讀清單：分類由 agent 定義（相關工作、方法、模型、資料集……），每個 Zotero 條目鍵各一張卡片並顯示論文標題，展開後是帶有 `\cite{key}`、插入聊天輸入框與在 Zotero 中開啟等動作的 markdown 註記。架構、工作項、實驗、文獻與團隊區塊都可以從標題收起（展開時向下箭頭，收起時向右箭頭），並在這台機器上記住該狀態；它們在各自較高的卡片內捲動，列表到達第一列或最後一列後，滾輪會繼續捲動整個面板。每個文獻分類各自摺疊且預設摺疊，展開的集合會記在這台機器上；工作項與實驗列帶有 @ 按鈕，可把簡短參照插入聊天輸入框。 新增的「最近動態」區把進展、決策、證據與工作項狀態變更按最新在前合併，並在「文獻」旁形成底部雙欄；兩塊都展開時並排，任一收起時另一塊回到整行，兩塊仍可分別摺疊。

架構卡片是以 JSON 形式存放在 `.research/architecture/` 下的節點與連線圖，一張卡片一個檔案。agent 用 `research_architecture` 工具讀取與更新它們，因此圖能與設計保持同步，而不是飄移在簡報裡。圖是為 agent 排版：儲存時會量測每個標籤，並用 dagre 放置方塊，偏好由左至右的流向，只有在側欄中明顯更易讀時才退回由上至下，因此沒有任何東西是手工定位的。在此排版出現前儲存的卡片，會在面板讀取時以同樣方式重新排版。由於 agent 看不見算繪後的畫面，`op=check` 會以數值稽核結果——重疊或過近的方塊、超出畫布的方塊、交叉的連線，以及穿過方塊的連線——而 `op=arrange` 會重新排版一張編輯無法挽救的卡片。卡片在面板內以互動式 React Flow 畫布呈現：每個節點會在其標題上方顯示彩色的類型徽章，然後是最多三行描述；連線帶有標籤；懸停在節點上時，會在摘要上方以兩個方框徽章顯示其類型與 id；拖曳或平移畫布會收起懸停卡，直到拖曳結束；在節點上拖出選取框可選取它們，選取內容可以引用到對話中；任何值得保留的內容都會以註記形式存在卡片上，agent 在回答前會先讀取。工作項可以在其 `architectures` 關聯清單中指名架構卡；展開的工作項會以按鈕顯示它們，點擊一個會展開架構區塊並開啟該卡片。卡片與節點描述是上限 120 字的摘要；懸停卡顯示完整摘要，較長的細節屬於註記。安裝了 `dsh-better-sidebar` 時，此分頁會透過它註冊，否則退回原生右側邊欄。

面板作為獨立模組放在 `panel/` 下，與設定頁分開，可以單獨啟用或停用；它在每個工作階段的右側欄中作為標籤頁出現。

團隊區塊列出執行中團隊的每位使用中成員，Lead 排在最前：名稱、角色、模型，以及成員是執行中、閒置、啟動中或失敗，還有它擁有的工作項。它從 Lead 的 subagent 樹讀取即時團隊，因此是執行狀態視圖而不是日誌；當較舊的工作階段在 subagent 尚未帶名稱之前就建立了隊友，面板會從工作階段的 `team/member` 記錄還原它們的名稱，而不是顯示工作階段 id。它列出本 preset 自己的隊友：標準角色名稱、`spawn_teammate_with_model` 啟動時記錄的子會話，以及舊版名冊成員。已歸檔的成員會從此區塊隱藏；`research_team_member op=list` 仍會連同原因與已記錄的觸發類型一起回報它們。其他外掛在同一 Lead 下建立的 subagent 不會顯示。

描述方法的卡片由 designer 擁有，描述實作的卡片由 builder 擁有，分成哪些組由專案自行定義；advisor 在審查設計或實作決策前會先讀這些卡片，reviewer 在結果關卡核對它們。按住滑鼠中鍵拖曳可平移畫布，用工具列縮放，並在節點上拖出選取框以選取它們並加上註記。
實驗區塊先列出所有未完成的執行——執行中、已核准待啟動（顯示在啟動佇列中）、等待核准與已規劃——再列出全部歷史記錄（點選「已完成」即可展開，顯示總數），並顯示每個執行已進行多久或花了多久。每次執行都遵循一個明確的生命週期（已規劃、待核准、已核准、執行中、已完成、已停止、失敗或已拒絕），agent 用 `research_experiment` 工具推進它：register 寫入決策規則、種子與預算；start 會拒絕，直到使用者核准或專案模式為自動；finish 記錄已完成、已停止或失敗並附上原因。區塊標題帶有核准開關（需要核准／自動），等待核准的執行會顯示核准與拒絕按鈕，按鈕會寫入它的 manifest；清單變長後會在自己的框內捲動。

## 工作日誌與協作

工作日誌是紀錄本身。它的狀態是 `.research/worklog/` 下的 JSON：`plan.json` 與每個工作項一個 `items/<id>.json`。工具負責寫入——`research_worklog`（init、list、get、note、progress、update、claim、gate、plan）、`research_decision`、`research_evidence`、`research_design`，以及一次讀取整個團隊狀態的 `research_state`。`.research/worklog/PROGRESS.md` 是由 `op=note` 寫入的只追加英文進度日誌；JSON 是正本，沒有 PLAN/INDEX/卡片鏡像需要編輯。

工作項帶有擁有者、狀態（`todo`、`in_progress`、`in_review`、`blocked`、`done`、`canceled`）、下一步、選填的證據與清單項目，以及類型：內部步驟或關卡交付物。每個內部步驟都必須用一個已存在的關卡工作項作為 `parent`；關卡工作項是頂層，不能帶父項，因此層級最多一層。已存在但沒有合法關卡父項的內部工作項會被拒絕，直到補上父項或轉為關卡工作項。認領是 `op=claim`，它會拒絕接管另一位擁有者持有的工作項。對 `in_review` 的工作項新增未完成步驟會把它退回 `in_progress`，而 `done` 或 `canceled` 的工作項會拒絕新的未完成步驟，因此審查始終涵蓋它的步驟。狀態轉移遵循一張表：`todo -> in_progress -> in_review -> done`，`blocked` 與 `canceled` 是旁路狀態；`blocked` 需要原因，關卡至少需要一筆證據或一項已記錄的清單項目，每次轉移都保留在工作項歷史裡。到達關卡時，擁有者記錄帶證據的清單、執行摘要與 `base..head` 範圍，工作項便移到 `in_review`；工作項可以攜帶交付檔案：面板為每個檔案顯示一個按鈕，點擊後在右側邊欄開啟。用 `research_worklog` op=update 與 `deliverables: [{ label, path }]` 登記，其中 `path` 相對於專案根目錄（或用 `url` 表示 http(s) 連結）。文字、原始碼、Markdown、HTML、CSV、圖片、PDF 與 Office 檔案會在側欄預覽分頁中開啟；封存檔、媒體檔或二進位執行產物無法由該預覽呈現，會改交給作業系統預設應用程式。reviewer 記錄 PASS/FAIL；`done` 仍是使用者的驗收動作：側欄會在每個 `in_review` 工作項上顯示「確認完成 / 退回」，而模型永遠不會寫入它。

```text
research_worklog op=init                 # plan.json, no views
research_worklog op=update kind=gated    # a gate that needs the user
research_worklog op=claim                # take it as your role
research_worklog op=gate                 # in_review with evidence
research_state                           # the whole team state in one read
```

開啟團隊協作時，宿主也會注入它自己的 Agent Teams 策略，其中把 `team_task_*` 稱作共享任務板。紀錄仍留在這裡：團隊任務只用於不需要持久紀錄的內部分派，關卡、證據、決策、執行 manifest 與使用者驗收都放在 `.research/worklog/` 與 `runs/`。已完成的團隊任務永遠不能取代工作日誌的關卡。

`docs/` 目錄是給使用者閱讀的，因此遵循一套命名規則。編號只用於系列：報告系列以 `001-<slug>` 命名資料夾——三位數字、只追加、不重新編號、允許跳號——並在 `docs/reports/INDEX.md` 記錄編號、標題、日期與工作項 id。設計是一份 `docs/design/<design-id>.md`，論文是 `main.tex` 加 `NN-<slug>.tex` 分節，共用圖是 `docs/figures/fig-<slug>.<ext>`；其餘每張圖都與它所屬的文件放在一起。一份交付物只保留一個正本檔案：多種格式共用詞幹（`report.md` 與 `report.docx`），修訂直接取代檔案，而不是加上 `final` 或 `v2`；檔名是 ASCII slug，正文則採用使用者的語言。每個路徑都登記在該工作項的 `deliverables` 裡。

完整的紀律存在於 preset 的 prompt 與專案的 `AGENTS.md` 中。

## Git 工作流程

此模式在實質性工作開始時初始化持久追蹤，並由 agent 判斷一個請求是真正的工作還是簡單問題。在工作區尚未位於儲存庫內時，agent 會呼叫 `research_workspace_init`，它會以 `plan.json` 初始化 `.research/worklog/` 並執行 `git init`。它絕不會建立巢狀儲存庫，也絕不會提交腳手架。

破壞性或風險較高的改動在依步驟命名的分支上進行，例如 `task/<title>+<id>`（工作項 id，無論是關卡或內部），不直接改預設分支。工作項記錄 base 與 head 提交，reviewer 以 `git diff <base>..<head>` 作為程式碼審查依據，並仍會重跑驗收檢查。

分支只在工作項被驗收後合併，合併後刪除。資料集、檢查點、日誌、快取等產物不納入版本庫。專案不是 git 儲存庫時，審查退回用檔案雜湊快照加工作項上記錄的證據。

## 工作日誌

可能跨工作階段的工作，會在程式碼旁、專案根目錄保留一份小型且有界的紀錄。`.research/worklog/plan.json` 存放目標、目前里程碑、下一步、阻塞與有日期的決策；每個工作項一個 `items/<id>.json`。`.research/worklog/PROGRESS.md` 增加一段簡短、只追加的英文敘事，供 agent 恢復時閱讀，而不重複工作項狀態。

恢復時 agent 會呼叫 `research_state`，然後只讀取它正在接手的那一個工作項，絕不讀取整份儲存；`session_search` 是工作階段歷史可用時的備援，而不是紀錄。進度日誌受讀取端的尾部上限約束，而不是靠改寫歷史。工具負責寫入儲存，因此沒有任何工作階段需要複製範本。

## 團隊模型配置

設定頁面會為預設團隊成員保留多個具名模型配置，並在下一次 spawn 時使用選取的那一個。

開啟：

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

頁面頂端的配置列：

- **切換**：選取下一次預設隊友要使用的配置（`团队配置` 下拉選單）。
- **新建配置**：追加一個含八個空白角色列的配置。
- **配置名称**：重新命名選取的配置。名稱為必填、唯一，且最多 60 個字元。
- **删除配置**：二次確認點擊後刪除選取的配置。最後一個配置無法刪除。

每個配置中，每個預設成員各佔一列：

- **Model**：一個下拉選單，包含所有 provider 的模型，並有不可點擊的 provider 群組標題。選擇模型會同時設定 provider 與 model。
- **Reasoning effort**：第二個下拉選單，列出所選模型宣告支援的推理強度，外加一個模型預設選項。

模型留空表示「沿用 Lead 的路由」；強度留空表示「使用模型預設值」。`spawn_teammate_with_model` 在省略 `model` 時會讀取所選配置中各角色的預設值；明確指定 `model` 則會覆寫。角色沒有設定路由的隊友會沿用 Lead 路由。

路由查詢發生在 spawn 時，會直接讀取 `$DSH_HOME/research-team-settings.json`，再退回行程內儲存，因此即使某個工作階段在 Plugins 頁面從未儲存前就已開啟，仍能解析已設定的路由。團隊限定為八個標準角色：`spawn_teammate_with_model` 接受角色（或與該角色相同的名稱），拒絕任何其他名稱，單靠角色就能選擇路由。它會自行分配每個成員的別名（`builder-1`、`builder-2`……），並拒絕同角色的第二個使用中成員。當作用中的配置沒有該角色的路由時，隊友會沿用 Lead 路由，工具結果會附上一則 `diagnostics` 註記說明此事。Lead 可以呼叫 `research_team_routes` 讀取已設定的表格，而不是猜測 provider 與 model 名稱。由 `research_team_member op=reset` 啟動的替補會使用該角色相同的路由；它的別名是自動產生的，使每個新的子會話都符合宿主的永久名稱規則。

建議的能力層級，僅作為起點而非規則：

| 角色 | 建議層級 | 理由 |
| --- | --- | --- |
| `designer` | 最強 | 設計上的錯誤會讓每一次執行都失效 |
| `advisor` | 最強，且與 designer 屬於不同模型家族 | 獨立批評需要不同的視角 |
| `builder` | 高 | 程式碼正確性與長上下文 |
| `reviewer` | 高，與 builder、runner 屬於不同模型家族 | 證據審計需要自己的視角 |
| `researcher` | 中高 | 基線與 SOTA 判斷 |
| `writer` | 中 | 依據已核對證據進行有條理的寫作 |
| `data` | 中低 | 藉由工具進行流程化取得 |
| `runner` | 中低 | 工具可靠性重於深度推理 |

整份配置清單會一起儲存，因此切換配置不會丟棄在另一個配置中所做的編輯。頁面在儲存前會驗證名稱，儲存被拒絕時會顯示伺服器的錯誤文字。

列名很重要：`research-team-settings` 必須保持在**套件根目錄** `dsh-research-team-preset`。DSH 的用戶端模組掃描器只會為套件根目錄的列探索 `dsh.client`；子路徑名稱會啟動主機外掛，但永遠不會載入頁面。

### 設定儲存位置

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
      "name": "快速實驗",
      "roles": {
        "advisor": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    }
  ]
}
```

- `activeProfileId` 指定下一位隊友要使用的配置。該值缺少或未知時，伺服器會回退到第一個配置。
- 舊檔案（`{ "roles": { ... } }` 或未包裝的角色映射）會在記憶體中遷移為單一具名 `Default profile` 的配置（中文介面顯示為「默认配置」）；檔案會在下一次儲存時改寫為配置結構。舊的 `POST { "roles": ... }` 只會更新作用中的配置，因此舊指令碼不會丟掉其他配置。
- JSON 檔案是真實來源。主機外掛會在啟動時載入；`getSettings()` 與 `modelForRole()` 會從中重新整理，因此頁面與下一位隊友能看到最新值。
- 檔案遺失或暫時無法讀取時，會保留上一次良好的記憶體快照，而不是清空。
- 設定檔**不在**此儲存庫中。請另行備份。它隸屬於 `DSH_HOME`，而不是每個 profile。
- 不儲存任何憑證；只儲存配置名稱與 provider/model/effort 字串。
- 設定儲存無需重新啟動 DSH 即可生效：設定存放區會重新讀取檔案，下一次 spawn 會解析作用中的配置。變更此外掛本身的程式碼仍需重新啟動 DSH，因為主機部分會在主機層級註冊 WebSocket/HTTP 路由與 Plugins 頁面插槽。
- 版本 0.1.0 修正了早期版本的載入器錯誤：檔案將角色包在 `"roles"` 之下，而舊載入器把整個物件傳給角色正規化器，導致重新啟動後設定全為空。目前的載入器會解開 `"roles"`、遷移舊檔案，並為了相容性支援未包裝的角色映射。

## 設定參考

| 設定 | 位置 | 備註 |
| --- | --- | --- |
| Preset id | `cordis.patch.yml` | `research-lite` 或 `research-team`；新建工作階段時選擇一個。團隊模式的隊友繼承 `research-team`；Research Mode使用臨時子代理 |
| Prompt | `prompt/` | 英文共享核心，由 `plugin/prompt.js` 掛載為 preset persona；另由 `prompt/roles/` 注入每個 agent 的角色段落；`plugin/roles.js` 也以內建 skill 形式提供這些簡報，供手動重新載入 |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | 設為 `false` 可移除 `spawn_teammate_with_model`、`research_team_member` 及其服務包裝 |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | modeled spawn 工具使用的 subagent provider；預設為 `spawn` / `fork` |
| `research-team-settings` 列 | `cordis.patch.yml` | 頂層主機列；請保留套件根目錄名稱 |
| `dsh-research-team-panel` 列 | `cordis.patch.yml` | 研究側欄模組的頂層主機列；以套件名稱掛載 |
| 團隊模型配置 | `$DSH_HOME/research-team-settings.json` | 具名配置；作用中的配置為八個預設角色提供 provider/model/reasoningEffort |

## 運作原理

`cordis.patch.yml` 宣告兩個 preset `research-team` 與 `research-lite` 以及頂層設定列。`research-team` 含 prompt 列、角色簡報列、工具列與 modeled-teammates 子模組。prompt 列為每位成員掛載 `prompt/core.md`，並追加每個 agent 自身角色的簡報；角色簡報列仍以內建 skill 形式提供 `research-role-lead` 與八份專職簡報，供手動重新載入。此 preset 也掛載 `@deepseek-ai/dsh-tool-subagent-control` 與 `@deepseek-ai/dsh-tool-agent-team`：profile 提供 subagent 與 agent-team 服務，而不是工具套件，因此 `list_agents`、`send_message`、`wait_agent`、`interrupt_agent` 與 `team_task_*` 只有在 preset 宣告它們時才存在。被 spawn 的隊友會繼承此 preset，而不是再掛載第二個；spawn 工具會拒絕隊友作為呼叫者，因此只有 Lead 能建立隊友。
- **協調帳本**：`plugin/index.js` 在 preset 範圍註冊英文帳本區段（`plugin:dsh-research-team-worklog`），並提供 `research_project` 來解析目前的專案根目錄。
- **各角色路由與成員生命週期**：`plugin/modeled-teammates.js` 以 `AsyncLocalStorage` 包裝 `subagents.startActivation`，只在 modeled spawn 時注入 `agentOptions`，包括 `research_team_member op=reset` 的替補。它從 `plugin/settings-file.js`（spawn 時讀取的設定 JSON）解析路由，並退回行程內儲存，因此 preset 子模組永遠不必依賴頂層設定列先填好該儲存。`research_team_member` 透過 `workspaceRegistry.archiveSession(id, { stopActivity: true })` 歸檔、透過 `unarchiveSession` 還原，並把每次生命週期變更記錄為 `.research/team/members.jsonl` 中的只追加列；面板名冊會跳過已歸檔的列。官方 Agent Teams 套件未被改動。Cordis 對服務回傳可追蹤代理，因此包裝器改為驗證自身的屬性描述符，而不是比較方法身分。
- **設定**：`settings/index.js` 載入／儲存配置 JSON 檔並提供 `GET/POST /api/dsh-research-team-settings`；`client/index.js` 透過 `plugins.row.config` 註冊 Plugins 頁面的配置編輯器。
- **重新整理**：`plugin/settings-store.js` 持有記憶體快照，在每次讀取與 spawn 時解析作用中的配置，並在讀取失敗時保留上一次良好的快照。

## 疑難排解

### 重新啟動後設定似乎重設

版本 0.1.0 修正了已知原因：舊載入器把整個 `{ roles: ... }` 物件傳給角色正規化器，產生全空的設定。請更新到 0.1.0 或更新版本、重新啟動 DSH，並檢查：

- `$DSH_HOME/research-team-settings.json` 存在且包含已儲存的配置；
- 舊的 `{ "roles": ... }` 檔案會顯示為單一 `Default profile` 配置（中文介面顯示為「默认配置」），並在下一次儲存時改寫為配置結構；
- `research-team-settings` 列的名稱完全是 `dsh-research-team-preset`；
- 目前主機執行的是此 checkout，而不是過時的已安裝副本。

### 每個隊友都跑在 Lead 的模型上

檢查成員第一則訊息上方印出的 spawn 結果。套用了設定或明確路由時，它會讀到 `requested=<provider>/<model> effort=<effort>`；沒有匹配到路由時，則是 `requested=inherit (Lead route)` 並附上一行 `note:`。`note:` 點名某個角色，表示作用中的配置裡該角色沒有 provider/model。

另外兩種原因與設定檔無關：

- Lead 使用了普通的委派工具，而不是 `spawn_teammate_with_model`，因而繞過各角色路由。persona 要求 Lead 不要對 modeled 工具傳 `model`，也不要因為不確定名稱就退回；
- 設定列儲存時所用的 `DSH_HOME` 與執行中主機讀取的不同。請比對 `research_team_routes` 印出的 `settings file:` 行與 `echo $DSH_HOME`。

### Plugins 中沒有出現設定頁面

- 列必須是套件根目錄，而不是 `dsh-research-team-preset/settings`。
- 用戶端部分在安裝後需要重新啟動 DSH 並重新整理瀏覽器。
- 檢查 bundle 是否已在 profile 中啟用。

### 缺少團隊工具

請在同一個 profile 中啟用 [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) 並重新啟動。安裝器不會提示它。

### 側欄缺少工作項

研究面板從 `.research/worklog/items/` 讀取工作項。用 `research_worklog` 登記或更新工作項；面板會在五秒內取得。

### `spawn_teammate_with_model` 無法使用

此子模組包裝了一個內部 subagent 服務。DSH 升級可能改變啟動形態。請檢查失敗訊息；若包裝無法安裝，請設定 `research-modeled-teammates.enabled: false`、重新啟動，並改用 profile 的委派工具。

### 未列出 preset

確認 bundle 已安裝並啟用、重新啟動 DSH，然後開啟新的工作階段。Preset 宣告會在啟動時載入。

### `research_project` 無法解析工作區

在 GUI 中將工作目錄開啟為 DSH 專案／工作區，或傳入已知的專案；此工具不會猜測。

## 已知限制

- 各角色模型路由是內部服務包裝，不是官方 Agent Teams 擴充。DSH 升級可能使其失效；備援方案記載於上。
- Profile 層級相依項目不會自動安裝或啟用。此儲存庫記錄它們，但不管理它們。
- 團隊模型配置存放在 `$DSH_HOME` 下的獨立 JSON 檔；它們不屬於 DSH 標準設定匯出／備份的一部分。移動機器時請複製該檔案。
- 模型選單是原生 `<select>` 加上 provider 群組，不是可搜尋的自訂選擇器。
- 此模式不會在工作階段開始時自動 spawn 八名隊友。Lead 會依任務需要建立角色。
- 此模式不會在既有儲存庫內部再初始化儲存庫，也不會自行提交儲存庫腳手架。
- 成員可使用一層 subagent；更深的委派會被刻意停用。

## 授權

MIT。參見 [LICENSE](../LICENSE)。

## 致謝

建構於 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 與 [Cordis](https://github.com/cordiverse/cordis) 之上。本 preset 把工作記錄在專案工作日誌中；團隊工具來自官方 Agent Teams profile bundle。感謝外掛作者，以及所有在真實研究專案上測試此模式的人。

貢獻與內部開發說明見 [DEVELOPMENT.md](../DEVELOPMENT.md)。
