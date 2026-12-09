# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.2.x](https://img.shields.io/badge/DSH-0.2.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**一個把單一工作階段變成小型、協同研究團隊的 DSH agent preset。**

**版本 0.3.5** · **更新 2026-12-01**

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <strong>繁體中文</strong> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## 概觀

Research Team Mode 是一個 DSH agent preset，用來以團隊而非單一聊天的方式執行端到端研究。Lead 負責規劃工作、維護工作日誌記錄（使用者關卡與內部步驟都是工作項，用 `kind` 區分）、分派工作、整合結果並與使用者溝通。八名預設專家分別涵蓋顧問評估、文獻與證據、資料取得、實驗設計、程式、執行、獨立複核與論文寫作。

此模式是為橫跨數天或數週、需要可追溯證據，且受益於清楚角色界線的研究而打造。它不是一次問答模式：Lead 只會建立任務實際需要的角色。

## 一覽

| | |
| --- | --- |
| **預設角色** | 8 名：advisor、designer、researcher、data、builder、runner、reviewer、writer |
| **工作流** | 關卡制：每項工作都是工作項（`kind` 為 gated 或 internal）；建項、認領、執行、回報、複核、使用者驗收 |
| **完成** | 需要你驗收的工作項停在 `in_review`，只有使用者能把它移到 `done`，面板只對這類工作項顯示「確認完成 / 退回」；內部步驟由負責人自行關閉 |
| **模型路由** | 透過 Plugins 頁面的設定表單，為各角色設定 provider、model 與推理強度 |
| **Git** | 實質性工作開始時由 agent 初始化；破壞性改動走分支；驗收通過後才合併 |
| **工作日誌** | `.research/worklog/` 下的 JSON 儲存，另有只追加的 `PROGRESS.md`；不再產生 Markdown 視圖；恢復時先讀 `research_state`；每輪開始也會注入一則簡短提醒：未完成的工作項目、未封存的架構卡和未結束的實驗；工作項目標題列還有「阻塞項決策方式」下拉：人工決策把新的阻塞留給你，智慧決策交給 advisor 決策後直接落到下一步 |
| **執行環境** | PTC（`run_code` + 產生的 SDK），每位成員一層 subagent |

## 適用對象

- 結合文獻回顧、實作、實驗與論文產出的研究專案。
- 需要從主張追溯到來源、執行記錄或日誌之證據鏈的團隊。
- 想要顧問與獨立審查者，而不是單一通用 agent 的使用者。
- 應由使用者做最終驗收決定，而非由 agent 決定的工作。

**不適用於：** 快速的事實性問題、單一檔案編輯，或一次回答就足夠的任務。此模式會指示 Lead 直接回答簡單問題，只在實質研究時才動員團隊。

## Lead 如何與你溝通

Lead 的回覆是科學性溝通，而不是狀態播報：先給結論或結果，再給支撐它的證據（run id、資料集、指標及其不確定度與樣本量、來源），然後說明哪裡仍不確定，最後是需要你決定的事項。每句話都標明其性質——觀察到的事實、推論、假設或尚未解決的問題——方法要講到你能跟上並持續學習為止。

內部機制留在內部。agent 之間的交接、重試、工具報錯、工作日誌記帳，以及團隊在工作中得到的經驗，除非會改變某個結果的解讀或阻礙決策，否則不轉發給你。成員報告會被轉述為「主張—證據—邊界」，而不是原樣貼上。

分工是明確的：你決定科學方向並判斷證據，團隊承擔檢索、實作、實驗與驗證的工作量。

你的問題就是這一輪的契約。你要的是綜述、可拓展方向或一個決定，回答就先交付這些；研究計畫、門檻或終止條件只是補充，不能替代。回覆按你的問題逐條作答，每條給出證據和完整細節所在檔案；暫時答不了的，直說還缺什麼。

長回合不等於沉默。團隊連續工作超過約十分鐘，Lead 先給一條簡短的中間答覆，說明已經定了什麼、還在收集什麼、下一條答覆何時來，讓你能在算力花完之前改變方向。

前人的否定性結果約束的是產生它的方法、資料和預算，不是這個想法本身。關閉一個方向之前，要先把想法的最強版本寫出來並證明它仍然失敗；每一句「無法主張」都要配上一句「在什麼條件下可以主張」以及需要什麼證據。

## 需求

| 能力 | 提供者 | 備註 |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.2.x` | 以 `0.2.3-alpha.3` 為開發基準；其他版本可能可用但不保證 |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | 在子智慧體樹內共用任務 DAG 與變更等待；隊友是可繼續的子智慧體，本預設把工作記錄在自己的工作日誌裡；本 preset 把工作記錄在工作日誌，而不是團隊任務 |
| PTC runtime | [`@deepseek-ai/dsh-agent-tool-presentation`](https://github.com/deepseek-ai/deepseek-harness) 與 [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | 屬於 DSH 基礎的一部分；啟用 `run_code` |

**可選聯動外掛。** 這些是他人開發的外掛；本 preset 不依賴它們，也不會安裝它們，安裝只為與團隊聯動：

- **Zotero**（`dsh-zotero`）——提供共享文獻庫工具（`zotero_*`）與 paper-fetch 匯入路徑。沒有它時，文獻工作改用 Semantic Scholar、arXiv 與網路檢索，證據表仍記錄 claim、來源與位置。
- **Mnemon**（`dsh-mnemon`）——提供跨工作階段的持久筆記（`mnemon_*`）。沒有它時，由 worklog 與 `CHANGELOG.md` 承擔連續性。

若缺少相依項目，此模式仍可部分載入，但團隊工具、工作日誌或設定頁面將無法使用。外掛管理員不會提示這些 bundle，也不會自動連結它們。

## 安裝

此 preset 以 DSH bundle 形式發佈，npm 套件名為 `dsh-research-team-preset`。

### 從 DSH 外掛頁面安裝

2. 開啟 **設定 → 外掛**，點擊 **新增**。
3. 貼上安裝來源：npm 套件用 `dsh-research-team-preset@0.3.5`；固定原始碼用 `github:ZhanRuiXin/dsh-research-team-preset#v0.3.5`；本機 checkout 用 `link:/absolute/path/to/dsh-research-team-preset`。
4. **重新啟動 DSH。** preset 列與 bundle 的用戶端部分在啟動時載入。
5. **確認 bundle 在同一個 profile 中已啟用**，然後**開啟新工作階段**，在模式選擇器中選擇 **Research Team Mode**。

### 從命令列安裝

```text
dsh plugin add dsh-research-team-preset@0.3.5
```

若要固定原始碼而不是從 registry 安裝：

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.3.5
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

開啟團隊協作後，宿主還會注入它自己的 Agent Teams 策略，其中把 `team_task_*` 稱作共享任務板。記錄仍留在本 preset：`team_task_*` 只用於不需要長期留檔的內部分派，關卡、證據、決策、執行清單與使用者驗收都放在 `.research/worklog/` 和 `runs/`。團隊任務完成不能取代工作日誌裡的關卡驗收。

工作項可以附帶交付檔案：面板會為每個檔案顯示一個按鈕，點擊後在右側欄開啟。用 `research_worklog` op=update 的 `deliverables: [{ label, path }]` 登記，`path` 相對於專案根目錄（也可用 `url` 登記 http(s) 連結）。文字、原始碼、Markdown、HTML、CSV、圖片、PDF 與 Office 檔案在右側欄的預覽分頁中開啟；封存檔、媒體檔與二進位實驗產物在該處無法預覽，改由系統預設應用程式開啟。

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_state -> research_worklog op=update (status=todo, next) + send_message
Members: research_worklog op=claim -> work -> research_worklog op=gate (evidence, next) + send_message
Reviewer: independent PASS/FAIL with evidence
Lead: summarize -> user acceptance (research_worklog op=update, by="user")
```

## 預設團隊

| 角色 | 職責 |
| --- | --- |
| `advisor` | 獨立評估研究方向、問題框定、核心主張、證據充分性與論文策略。預設以建設性方式給意見：先說站得住的部分，再指出少數會威脅結果的問題，並為每個問題給出最小修補或一個具體替代方案，最後給出 proceed / revise / stop。僅提供建議，不是關卡 |
| `researcher` | 文獻搜尋、取得、精讀、證據擷取，以及「主張 → 來源 → 位置」證據表；優先搜尋共享 Zotero 文獻庫，缺少所需文獻時匯入附帶 PDF 的正式版全文，依 DOI／標題去重，並與團隊分享 `zotero://` 參照 |
| `data` | 外部資料集與模型權重的取得，包含來源可得性與授權／存取狀態追蹤、含續傳與限速處理的下載工具、依發布方雜湊值做的完整性校驗、解壓縮、manifest 契約、小型驗證樣本與磁碟帳本；不寫訓練程式碼，也不改評估協定 |
| `designer` | 擁有實驗設計文件：問題與假設、協定與對照、基線、消融、指標與統計計畫、算力預算，以及執行進行中的設計變更控制；不寫正式程式碼，也不執行實驗 |
| `builder` | 程式碼、設定、資料管線、測試與可重現的進入點；不負責長時間訓練 |
| `runner` | 啟動並監控訓練／評估；記錄 run id、config、seed、指標、日誌、checkpoint 與產物路徑 |
| `reviewer` | 獨立驗證文獻筆記、程式碼、結果與論文主張／引用；以阻擋性證據給出 PASS/FAIL |
| `writer` | LaTeX 論文草稿：行文、章節、表格、圖說、引用與圖表程式碼；不執行實驗或修改程式碼／模型 |

Lead 負責目標釐清、拆解、工作日誌管理、分派、整合、摘要、最終資產組裝與交付。成員可使用一層 subagent 處理界定清楚的子任務；他們不能建立隊友。 Lead 控制自己的工具呼叫量，能用一句進度回覆說清的事不再多跑一次工具，深入的工作交給對應成員。分工是預設設定：開工前先把每條工作流映射到對應角色，自己只保留整合與使用者溝通；一旦發現自己在做專項步驟，就交還給它的主人。只有「小且單一工作流」的任務可以留在 Lead 手上，工作量大的一律交給對應角色；Lead 不替成員認領工作項，成員工作階段消失時把該工作項重新分派給同角色的新成員，並在第一次進度裡說明分工，讓使用者能在算力花出去之前改向。

**更換成員。** DSH 無法刪除 teammate：teammate 是 Lead 的持久子會話，宿主會在該 Lead 會話的 subagent 目錄中永久保留它的名字，宿主也沒有任何工具或 API 能刪除該目錄列或釋放名字。預設透過僅 Lead 可呼叫的 `research_team_member` 提供 DSH 支援的生命週期：`op=list` 列出使用中與已歸檔成員；`op=archive` 中斷成員、寫入持久工作區歸檔使其不再執行回合，並從面板隱藏（`list_agents` 仍會將它顯示為 inactive，名字繼續保留）；`op=restore` 取消歸檔並帶回原會話；`op=reset` 用來重置上下文：先以同角色在下一個空閒別名（`builder-2`、`builder-3`……）啟動新成員，使用空上下文、注入角色 brief 並套用角色路由，再歸檔舊子會話；依傳回的別名尋址，工作日誌 owner 仍寫角色名。替換先啟動、舊成員後歸檔，因此啟動失敗時團隊不變；若隨後歸檔失敗，結果帶 warning，可再次歸檔。只是暫停執行中的成員而不讓它退役時，用 `interrupt_agent`。

![Lead 統籌團隊工作](images/lead-flow-zh.png)

*Lead 負責統籌分派，八位專職成員各自把計畫、執行、證據與草稿交回；由 Lead 整合推進。*

### 共享 Zotero 文獻庫

共享文庫也可以經由本預設的 `research_zotero` 工具直接存取 Zotero 本地 API：讀取不需要金鑰，首次寫入會在 Zotero 中請求一次本地 API 金鑰（使用者可選擇「永遠允許」，金鑰會保存在宿主的 credentials 儲存中（若該 profile 未組裝 credentials 服務，則退回 `~/.dsh/research-team/zotero-key.json`），之後的寫入與 DSH 重啟都直接沿用，不再重複詢問），此後每次變更都會追加到 `.research/library-log.jsonl`。它涵蓋條目的完整生命週期——帶分頁與標籤／集合過濾的 `search`、`create`、`update`、標籤與集合歸屬、子筆記（`note`、`noteUpdate`、`noteDelete`）——以及入庫所需的操作：`attach` 走 Zotero 的三段式上傳把論文 PDF 存進庫，`export` 匯出 BibTeX、BibLaTeX、RIS 或 CSL JSON，`annotations`、`fulltext`、`file` 讀取 PDF 的註記、全文與路徑，`fields` 列出條目類型的合法欄位，集合的改名／移動／刪除、儲存的檢索與資源回收筒（`delete`/`restore`）補齊其餘管理。標籤和集合的修改按條目版本先讀後併寫，並行編輯會失敗而不是被覆蓋；刪除類操作需要 `confirm: true`，且只會移入資源回收筒。宿主的 `zotero_*` 寫入工具仍保留逐次計畫卡，需要逐條審核時用它們。

researcher 把使用者的 Zotero 文獻庫當作團隊的共享文獻來源：先搜尋既有的分類與條目，再搜尋公開網路；重複使用已附加的 PDF 與註記片段；只有在缺少某篇文獻時，才匯入正式版本（version of record）全文，附上 PDF 並歸檔到專案分類中。匯入時依 DOI 與標題去重，不去更動使用者的標籤與分類，並把 `zotero://` 條目參照記錄到證據表和工作日誌卡片上，讓每位隊友讀到同一篇論文，reviewer 也能抽查相同的頁面。當全文受付費牆限制或只有中繼資料時，researcher 會記錄連結，並將證據標記為僅中繼資料，而不是匯入替代品。匯入與寫入預設走 `research_zotero`（`create` + `attach`），團隊只需在首次寫入時授權一次本地 API 金鑰；宿主 `zotero_*` 寫工具保留給使用者明確要求逐條審閱每次變更的場合。

### 顧問審查

顧問是科學上的共同思考者，而不是守門人。它先說明計畫中哪些部分成立、為什麼成立，然後按對結果的威脅程度排序，最多指出三個問題，每個問題都錨定到具體的步驟、主張或數字。每個問題都附帶能讓計畫變得可接受的最小修補，或一個帶有取捨說明的具體替代方案；只給否決不構成一次審查。它把「這個方案回答不了問題」與「這個方案可行，但更弱或更昂貴」區分開，說明計畫在什麼條件下可以接受，最後給出 proceed、revise（列出必須的修改）或 stop（並給出應改走的方向）。它按專案實際承諾的標準評判並說出該標準，而不是假定最嚴苛的標準：一個對其既定目標成立的計畫，不會因為更強的主張需要更多證據就算失敗；目標本身不對時，單獨作為範圍決策交給你。判斷所需的證據缺失時，它指出能定論的最便宜實驗或來源。方案成立就明確背書，而不是製造疑慮；stop 一定附帶替代方向。它仍然只是建議：由 Lead 決定，reviewer 仍是獨立的 PASS/FAIL 關卡。

每次諮詢都由 Lead 準備，而不是把對話直接轉交。Lead 把使用者的問題翻譯成 advisor 必須回答的決策，並附上涉及的論斷或方案、當前證據及其範圍、擺在桌面上的選項、限制，以及使用者需要從這個回答裡得到什麼；含糊或過載的問題先被收窄，使用者的原始訊息和團隊內部經過不會一併轉過去。每個決策點只諮詢一次，不用來確認 Lead 已有證據能自己辯護的結論，也不讓 advisor 替 Lead 總結它自己的工作；advisor 的回覆以科學結論的形式回到使用者面前，說明它帶來什麼改變、還留下什麼決定，而不是轉發原文。

## 設計歸屬

Lead 不撰寫實驗設計。對於以設計為主的工作，designer 在專案工作區中擁有一份設計文件（`docs/design/<name>.md` 或專案既有的設計位置）：問題與假設、協定與對照、基線、消融、指標與統計計畫、算力預算，以及執行進行中所做的設計變更日誌。

builder 實作該設計，runner 執行該設計，reviewer 在提案關卡檢查該設計能否回答所提出的問題，並在結果關卡檢查執行是否與設計一致。advisor 在提案關卡給出獨立的科學判斷。Lead 確認設計文件存在，且 researcher 與 data 的輸入已就位，然後接納或退回該步驟。對於以實作為主的工作，由 builder 起草設計，advisor 審閱一次。

在最終關卡或高風險關卡，reviewer 可以啟動一個乾淨上下文、不寫檔案、一次性的限定範圍 subagent，作為獨立的第二遍複核。該 subagent 會收到一份自包含的 review packet；它的 PASS/FAIL 只是建議，最終 verdict 仍由 reviewer 記錄。它不是 teammate，不會出現在團隊面板；當 `subagent` 或委派深度不可用時，reviewer 回退到自己的複核。

## 寫入範圍

每個角色只在自己的寫入範圍內寫檔案：advisor 和 reviewer 不寫任何檔案；researcher 擁有 `literature/`、`notes/` 和 `.research/docs/`；data 擁有 `data/`、`manifests/`、`scripts/` 下的下載腳本、`reports/` 和交付給使用者的 `docs/reports/`；designer 擁有 `docs/design/`、`.research/designs/` 和 `.research/architecture/`；builder 擁有 `src/`、`configs/` 和 `tests/`；runner 擁有 `runs/`、`logs/` 和 `checkpoints/`；writer 擁有 `docs/paper/` 和 `docs/figures/`（舊專案的 `paper/`、`figures/` 仍接受）；Lead 沒有檔案和命令工具，自己的整合工作透過工作日誌記錄。讀取、檢索和卡片評論對所有人開放。`docs/` 只放給使用者看的交付物；內部狀態放在 `.research/`。

寫入範圍是契約而不是偏好：屬於其他角色的變更要回報給該擁有者，而不是由錯誤的成員直接寫。advisor 以唯讀方式啟動，因為它只做推理；其他所有角色（包括 reviewer）繼承 Lead 的 sandbox 權限。評審仍然什麼都不改，因為 reviewer 的寫入範圍是空的：它只回報需要改什麼，而不去改；確實需要越界寫入的隊友，必須在開工前拿到 Lead 的明確豁免，並記錄在卡片上。 工具門禁是例外：專業角色保留 Lead 被收回的檔案和命令工具，因為具體工作由他們完成。

卡片進入 in_review 之前，由擁有者或 Lead 用角色名加上變更路徑（或 base 與 head 提交）執行 `research_scope_check`。越界要嘛把變更交給所屬角色，要嘛記錄 Lead 批准的豁免，絕不在卡片進行中放寬範圍。專案可以在 `AGENTS.md` 或卡片上收窄或擴展某個範圍，該步驟以卡片為準，後續工作階段讀到同一條規則。

## 實驗准入

算力花在決策上，而不是花在忙碌上。超出簡單冒煙測試的任何執行，在寫下決策規則之前都不開始，而且規則必須能夠給出「停止」這個結果。啟動前把預檢記錄在設計文件或工作日誌裡：這次執行要結算的問題、假設、預期結果以及算作支持所需的效應量、能推翻它的結果、停止條件、必須超過的基準線、能結算它的最小試點，以及算力預算。沒有這份記錄的執行不予准入。

先跑試點：用仍有可能證偽假設的最小配置（一個種子、一個劃分、一個子集、更短的訓練時長），對照預註冊閾值讀結果，然後明確決定是否放大。若試點沒有達到閾值，就停止這條線，記錄負結果並上報，不得增加種子或變體去把差距平均掉。一次只改一個變量，跑之前先說明混淆因素，中途改動協議要記錄原因；執行同時受預算、同一失敗重複兩次、指標停止變化這三條邊界約束。

由 Lead 准入執行，runner 在缺少預檢記錄時拒絕啟動，reviewer 在結果關口核對執行是否與預註冊規則一致、停止決定是否被遵守而不是被推翻。

## 跨工作階段延續

可能跨會話的工作記錄在 `.research/worklog/` 的 JSON 儲存裡：`plan.json` 存目標、里程碑、下一步與決策，`items/<id>.json` 一項一個檔案。JSON 是唯一狀態，不再產生 `PLAN.md`、`INDEX.md` 或卡片鏡像。`.research/worklog/PROGRESS.md` 是只追加的英文進度日誌，用 `research_worklog op=note` 寫入、`op=progress` 讀尾部，不要手動編輯。


跨回合仍在執行的實驗或長任務，要在工作項檔案或 PLAN 裡留下任務或終端控制代碼、主機、開始時間、預計完成時間和它服務的決策規則。恢復時先確認存活；控制代碼已消失的執行標記為孤兒，核對產物後交給使用者決定採用、重新啟動還是停止，絕不能悄悄重跑一遍。由已不存在工作階段持有的卡片，回報給使用者重新開啟，絕不接管。

## 研究側欄

<img src="images/panel-zh.png" alt="研究面板，示意資料" width="100%">

*研究側欄（中性示範資料）：九位成員、依類別分組的架構卡片、含已完成項目的工作項目、三條示範實驗和三條合成文獻條目。*

預設會在右側邊欄新增一個「研究面板」分頁。它回答團隊現在在做什麼、卡在哪裡、下一步是什麼：目標與里程碑來自 `.research/worklog/plan.json`，作用中的工作項來自 `.research/worklog/items/`（已完成項目在「已完成」開關之後），還有實驗（生命週期與審批狀態，已結束的實驗同樣收在「已完成」開關之後）、依專案自訂分組顯示的架構卡片，以及目前團隊成員。單擊工作項展開完整說明：類型、下一步、阻塞原因、證據與清單，再點一次收起。內部步驟用 `parent` 指向它所屬的關卡工作項，展開父項時才顯示；進行中的主工作項預設展開。內部步驟的展開與收起和頂層工作項一致，可以同時展開多列，並按大致執行順序排列：進行中、待辦、阻塞、待確認，已完成排在最後，同一組內按建立時間先後。 架構、工作項、實驗與文獻四塊都可以點標題整體收起或展開（展開時三角向下，收起時向右），摺疊狀態會記在這台機器上；展開後的列表在各自更高的卡片內滾動，列表捲到首列或末列後，滾輪繼續捲動整個面板。

架構卡片是以 JSON 形式存放在 `.research/architecture/` 下的節點-連線圖，一張卡片一個檔案。代理透過 `research_architecture` 工具讀取與更新它們，因此圖會與設計保持同步，而不是散落在簡報裡。卡片在面板內以 SVG 呈現；在節點上拖出選取框即可選取，選取後可以把這段選擇引用到會話裡；值得保留的提問會作為備註寫回卡片，代理在回答前會先讀取它。安裝了 `dsh-better-sidebar` 時標籤頁透過它註冊，否則回退到原生右側邊欄。

面板也會顯示目前團隊：每位成員的名稱、角色、模型與狀態（執行中或閒置），以及該成員負責的工作項。新增的「文獻」區展示團隊用 `research_literature` 維護的專案閱讀清單：分類由團隊依專案自訂（相關工作、方法、模型、資料集等），每個 Zotero 條目一張卡片，卡片顯示論文題目，展開後是存於 `.research/literature/<KEY>.md` 的 markdown 簡介，並可一鍵複製 `\cite{key}`、插入引用到會話輸入框或在 Zotero 中開啟。 文獻分類各自獨立摺疊，預設收起，展開狀態同樣記在這台機器上；工作項與實驗條目右側的 @ 按鈕可以把簡短引用插入會話輸入框。

實驗區按時間由晚到早列出每個實驗，並顯示已進行或已用的時間。每個實驗都有明確的生命週期（已登記、待批准、已批准、執行中、已完成、已停止、失敗、已拒絕），由 `research_experiment` 工具推進：登記寫決策規則、seed 與預算，啟動在未獲批時被拒絕，結束時記錄完成、停止或失敗及原因。區塊標題右側可切換「需要審批 / 自動審批」，等待批准的實驗帶批准與拒絕按鈕，結果寫進該實驗的 manifest；條目變多後清單在自己的框內捲動。

面板作為獨立模組放在 `panel/` 下，與設定頁分開，可以單獨啟用或停用；它在每個會話的右側欄中作為標籤頁出現。

描述方法的卡片由 designer 維護，描述實作的卡片由 builder 維護，分成哪些組由專案自行定義（例如方法、實作、資料、訓練）；advisor 在評審設計或實作決定前先讀這些卡片，reviewer 在結果閘門處核對它們。按住滑鼠中鍵拖曳可平移畫布，用工具列縮放，雙擊適應視窗；在節點上拖出選取框即可選取並寫註記。

## 工作日誌與協作


狀態轉移遵循固定表（`todo → in_progress → in_review → done`），`blocked` 與 `canceled` 是旁路狀態；對 `in_review` 的項目新增未完成子步驟會把它退回 `in_progress`，`done` 或 `canceled` 的項目拒絕新增未完成子步驟，因此審查始終涵蓋其子步驟；`blocked` 必須寫明原因，進入 `in_review` 至少要有一條證據，每次轉移都記錄在該項的歷史裡。


到達關卡時，負責人在工作項檔寫入帶證據的清單、執行摘要、提交範圍與下一步，對改動路徑執行 `research_scope_check`，再把狀態設為 `in_review`。reviewer 寫入帶證據的 PASS/FAIL 結論；Lead 只在到達關卡或需要使用者行動時回報卡片 id、狀態與證據。`done` 對需要驗收的工作項只屬於使用者的驗收動作，內部步驏由負責人自行關閉；`blocked` 表示無法繼續，`canceled` 表示不再繼續。

`docs/` 目錄是給使用者看的產物，遵循同一套命名規則。編號只用於「系列」：報告系列按 `001-<slug>` 建目錄——三位補零、只增不改、不重新編號、允許跳號——並在 `docs/reports/INDEX.md` 記錄編號、標題、日期與工作項 id。設計文件是一份 `docs/design/<design-id>.md`，論文是 `main.tex` 加 `NN-<slug>.tex` 分節，共用圖是 `docs/figures/fig-<slug>.<ext>`，其餘圖隨所屬文件。一份交付物只保留一個正本：多格式共用詞幹（`report.md` 與 `report.docx`），修訂直接取代檔案、不加 `final`/`v2`；檔名用 ASCII slug，正文用使用者的語言。每個路徑都登記到該工作項的 `deliverables`。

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

每個內部步驟都必須用一個已存在的 gated 工作項作為 `parent`；gated 工作項是頂層交付物，不能帶父項，因此層級最多一層。已有但父項缺失或非法的內部工作項，必須先補上合法父項或轉為 gated，才能再次寫入。

## Git 工作流程


破壞性或風險較高的改動在依步驟命名的分支上進行，例如 `task/<title>+<id>`（有使用者關卡的工作用卡片，內部工作用團隊任務），不直接改預設分支。卡片或團隊任務記錄 base 與 head 提交，reviewer 以 `git diff <base>..<head>` 作為程式碼審查依據，並仍會重跑驗收檢查。

分支只在卡片被驗收後合併，合併後刪除。資料集、checkpoint、日誌、快取等產物不納入版本庫。專案不是 git 儲存庫時，審查退回用檔案雜湊快照加卡片上記錄的證據。

## 工作日誌


恢復時先呼叫 `research_state`，再讀 `PROGRESS.md` 尾部，並視需要 `research_worklog op=get` 讀目標項與最新證據。JSON 是唯一狀態，`PROGRESS.md` 只是過程記錄。

## 團隊模型配置

每個角色的說明都會點名該角色使用的工具，並標明哪些是唯讀的；研究員的說明還把檢索共享文獻庫、登記閱讀清單、即時寫入證據設為預設動作，不需要組長逐條交代。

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

模型留空表示「沿用 Lead 的路由」；強度留空表示「使用模型預設值」。`spawn_teammate_with_model` 在省略 `model` 時會讀取所選配置中各角色的預設值；明確指定 `model` 則會覆寫。單純的 `subagent` 一律沿用 Lead。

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

- `activeProfileId` 指定下一位隊友要使用的配置。該值缺少或未知時，伺服器會回退到第一個配置。
- 舊檔案（`{ "roles": { ... } }` 或未包裝的角色映射）會在記憶體中遷移為單一具名 `默认配置` 的配置；檔案會在下一次儲存時改寫為配置結構。舊的 `POST { "roles": ... }` 只會更新作用中的配置，因此舊指令碼不會丟掉其他配置。
- JSON 檔案是真實來源。主機外掛會在啟動時載入；`getSettings()` 與 `modelForRole()` 會從中重新整理，因此頁面與下一位隊友能看到最新值。
- 檔案遺失或暫時無法讀取時，會保留上一次良好的記憶體快照，而不是清空。
- 設定檔**不在**此儲存庫中。請另行備份。它隸屬於 `DSH_HOME`，而不是每個 profile。
- 不儲存任何憑證；只儲存配置名稱與 provider/model/effort 字串。
- 設定儲存無需重新啟動 DSH 即可生效：設定存放區會重新讀取檔案，下一次 spawn 會解析作用中的配置。變更此外掛本身的程式碼仍需重新啟動 DSH，因為主機部分會在主機層級註冊 WebSocket/HTTP 路由與 Plugins 頁面插槽。
- 版本 0.1.0 修正了早期版本的載入器錯誤：檔案將角色包在 `"roles"` 之下，而舊載入器把整個物件傳給角色正規化器，導致重新啟動後設定全為空。目前的載入器會解開 `"roles"`、遷移舊檔案，並為了相容性支援未包裝的角色映射。

## 設定參考

| 設定 | 位置 | 備註 |
| --- | --- | --- |
| Preset id | `cordis.patch.yml` | `research-team`；任務卡應使用 `presetId=research-team` |
| Prompt | `prompt/` | 英文共享核心，由 `plugin/prompt.js` 掛載為預設 persona；角色說明由 `plugin/roles.js` 作為內建 skill 提供 |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | 設為 `false` 可移除 `spawn_teammate_with_model` 及其服務包裝 |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | 模型化 spawn 工具使用的 subagent provider；預設為 `spawn` / `fork` |
| `research-team-settings` 列 | `cordis.patch.yml` | 頂層主機列；請保留套件根目錄名稱 |
| 團隊模型配置 | `$DSH_HOME/research-team-settings.json` | 具名配置；作用中的配置為八個預設角色提供 provider/model/reasoningEffort |

## 運作原理

- **預設**：`cordis.patch.yml` 只宣告一個預設列 `research-team`，含 prompt 列、角色 brief 列、工具列和 modeled-teammates 子模組。prompt 列給所有成員掛載 `prompt/core.md`，並為每個 agent 追加其角色 brief；角色 brief 列仍透過 `skill` 工具提供 `research-role-lead` 與其餘八份說明，供手動重新載入。啟動的隊友繼承這個預設；spawn 工具會拒絕隊友作為呼叫者，因此只有 Lead 能建立隊友。
- **各角色路由**：`plugin/modeled-teammates.js` 以 `AsyncLocalStorage` 包裝 `subagents.startActivation`，僅在 `spawn_teammate_with_model` 呼叫時注入 `agentOptions`。官方 Agent Teams 套件未被改動。 Cordis 對服務回傳可追蹤代理，因此包裝器改為檢查自身屬性描述符，而不比較方法身分。
- **設定**：`settings/index.js` 載入／儲存配置 JSON 檔並提供 `GET/POST /api/dsh-research-team-settings`；`client/index.js` 透過 `plugins.row.config` 註冊 Plugins 頁面的配置編輯器。
- **重新整理**：`plugin/settings-store.js` 持有記憶體快照，在每次讀取與 spawn 時解析作用中的配置，並在讀取失敗時保留上一次良好的快照。

## 疑難排解

### 重新啟動後設定似乎重設

版本 0.1.0 修正了已知原因：舊載入器把整個 `{ roles: ... }` 物件傳給角色正規化器，產生全空的設定。請更新到 0.1.0 或更新版本、重新啟動 DSH，並檢查：

- `$DSH_HOME/research-team-settings.json` 存在且包含已儲存的配置；
- 舊的 `{ "roles": ... }` 檔案會顯示為單一 `默认配置` 配置，並在下一次儲存時改寫為配置結構；
- `research-team-settings` 列的名稱完全是 `dsh-research-team-preset`；
- 目前主機執行的是此 checkout，而不是過時的已安裝副本。

### 每個隊友都跑在 Lead 的模型上

先看 spawn 結果裡第一行上方的文字。套用了設定或明確路由時會印出 `requested=<provider>/<model> effort=<effort>`；沒有匹配到路由時會印出 `requested=inherit (Lead route)` 並附一條 `note:`。`note:` 裡點名某個角色，表示作用中的設定檔裡該角色沒有填 provider/model。

另外兩種原因與設定檔無關。一是 Lead 使用了普通的委派工具，它永遠繼承 Lead；persona 已要求 Lead 使用 modeled 工具並且不要傳 `model`，也不要因為不確定名字就退回。二是儲存設定時所處的 `DSH_HOME` 與執行中的 host 讀取的不是同一個，可以對比 `research_team_routes` 印出的 `settings file:` 與 `echo $DSH_HOME`。

### Plugins 中沒有出現設定頁面

- 列必須是套件根目錄，而不是 `dsh-research-team-preset/settings`。
- 用戶端部分在安裝後需要重新啟動 DSH 並重新整理瀏覽器。
- 檢查 bundle 是否已在 profile 中啟用。

### 缺少團隊工具

### 缺少任務工作日誌工具

「研究面板」顯示 `.research/worklog/items/` 裡的作用中工作項，已完成的項目在工作項區的「已完成」開關之後；用 `research_worklog` 登記或更新。

### `spawn_teammate_with_model` 無法使用

此子模組包裝了一個內部 subagent 服務。DSH 升級可能改變啟動形態。請檢查失敗訊息；若包裝無法安裝，請設定 `research-modeled-teammates.enabled: false`、重新啟動，並改用設定裡的委派工具。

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
- 此模式不會在既有儲存庫內部再初始化儲存庫，也不會自行提交工作日誌或儲存庫腳手架。
- 成員可使用一層 subagent；更深的委派會被刻意停用。

## 授權

MIT。參見 [LICENSE](../LICENSE)。

## 致謝

「研究面板」顯示 `.research/worklog/items/` 裡的作用中工作項，已完成的項目在工作項區的「已完成」開關之後；用 `research_worklog` 登記或更新。

貢獻與內部開發說明見 [DEVELOPMENT.md](../DEVELOPMENT.md)。

