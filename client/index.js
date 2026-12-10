window.__ModuleLoader__.load({
  id: 'dsh-research-team-preset',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    const React = require('react')
    const h = React.createElement
    /* A render error inside this bundle must not blank the whole pane: show it. */
    class RenderBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: '' }
      }
      static getDerivedStateFromError(error) {
        return { error: error instanceof Error ? error.message : String(error) }
      }
      componentDidCatch(error, info) {
        console.error('research-team render failed', error, info)
      }
      render() {
        if (this.state.error !== '') return h('div', { className: 'rtp-error' }, tf('设置页渲染失败：{message}', { message: this.state.error }))
        return this.props.children
      }
    }


    /* --- Settings page copy. The Chinese literals below are the keys of this
       table, so the zh text stays exactly what it has always been; only the
       lookup changes. The host ships just this one client bundle, so the table
       lives here rather than in a sibling module. --- */
    const MESSAGES_EN = {
      '配置 {index}': 'Profile {index}',
      '默认配置': 'Default profile',
      '至少需要一套团队配置': 'At least one team profile is required',
      '团队配置最多 {max} 套': 'At most {max} team profiles',
      '配置名称不能为空': 'The profile name cannot be empty',
      '配置名称「{name}」超过 {max} 个字符': 'Profile name "{name}" is longer than {max} characters',
      '配置名称「{name}」重复，请改成唯一名称': 'Profile name "{name}" is already used; make it unique',
      '加载中…': 'Loading…',
      '无法加载设置：{message}': 'Cannot load the settings: {message}',
      '当前宿主仍是旧版设置接口（返回中没有 profiles）。请重启 DSH 后再打开此页面；在此之前保存会被拒绝，以免覆盖已有的团队配置。': 'This host still uses the old settings API (the response has no profiles). Restart DSH and reopen this page; until then saves are rejected so your existing team profiles are not overwritten.',
      '已保存，下一次创建 teammate 时生效。': 'Saved. Takes effect the next time a teammate is created.',
      '模型目录服务不可用': 'The model catalog service is not available',
      '模型目录加载失败': 'Cannot load the model catalog',
      '正在加载模型目录…': 'Loading the model catalog…',
      '模型目录加载失败：{error}': 'Cannot load the model catalog: {error}',
      '重试': 'Retry',
      '模型目录为空；请先在模型设置里配置可用的 provider。': 'The model catalog is empty; configure a provider in the model settings first.',
      '继承该 CLI 默认': 'The CLI default',
      '（未检测到）': ' (not detected)',
      '团队配置': 'Team profiles',
      '新建配置': 'New profile',
      '确认删除': 'Confirm delete',
      '删除配置': 'Delete profile',
      '取消': 'Cancel',
      '配置名称': 'Profile name',
      '共 {count} 套配置；保存后使用「{name}」': 'Profiles: {count}; "{name}" will be used after saving',
      '未命名': 'Unnamed',
      '继承 Lead': 'Inherit from Lead',
      '当前不可用': 'Currently unavailable',
      '模型默认': 'Model default',
      '模型默认（{effort}）': 'Model default ({effort})',
      '{effort}（当前不可用）': '{effort} (currently unavailable)',
      '智能体团队的模型配置': 'Model settings for the agent team',
      '每套配置按成员分别设置运行环境、模型与思考强度，可以创建、命名、切换与删除多套配置。运行环境默认是 DSH；选 Codex、Antigravity 或 Claude Code 时，模型下拉来自该 CLI 自己的模型表，成员由它带着自己的会话来跑。保存后，选中的配置用于下一次创建默认 teammate；显式传入 model 的调用仍然优先。模型留空表示跟随（DSH 下跟随 Lead，外部 CLI 下用该 CLI 的默认模型）；思考强度留空表示使用模型默认。': 'Each profile sets the runtime, model and reasoning effort of every member, and you can create, name, switch and delete several profiles. The runtime is DSH by default; picking Codex, Antigravity or Claude Code fills the model list from that CLI\'s own table, and the member runs in that CLI under its own session. After saving, the selected profile is used the next time a default teammate is created; calls that pass an explicit model still take priority. An empty model follows the default (the Lead route under DSH, the CLI\'s own default otherwise); an empty reasoning effort uses the model default.',
      '成员': 'Member',
      '运行环境': 'Runtime',
      '模型': 'Model',
      '模型（Provider + Model）': 'Model (Provider + Model)',
      '思考强度': 'Reasoning effort',
      '外部 CLI 的模型表': 'Model table of an external CLI',
      '正在读取 {engine} 的模型表…': 'Reading the {engine} model table…',
      '读取 {engine} 的模型表失败：{error}': 'Could not read the {engine} model table: {error}',
      '重试读取模型表': 'Retry reading the model table',
      '该引擎不提供思考强度': 'This engine exposes no reasoning effort',
      '（当前不可用）': ' (currently unavailable)',
      '已选外部 CLI；模型来自该 CLI 自己的模型表': 'An external CLI is selected; the models come from that CLI\'s own table',
      '保存中…': 'Saving…',
      '保存': 'Save',
      '配置默认团队成员的 LLM 与思考强度': 'LLM and reasoning effort for the default team members',
      '第 {index} 套团队配置格式不正确': 'Team profile {index} is not valid',
      '第 {index} 套团队配置缺少名称': 'Team profile {index} has no name',
      '团队配置名称「{name}」超过 {max} 个字符': 'Team profile name "{name}" is longer than {max} characters',
      '团队配置名称「{name}」重复，请改成唯一名称': 'Team profile name "{name}" is already used; make it unique',
      '团队配置「{name}」的内部 id 不合法': 'The internal id of team profile "{name}" is not valid',
      '团队配置「{name}」的内部 id 与其他配置重复': 'The internal id of team profile "{name}" is already used',
      '请求体必须是 JSON 对象': 'The request body must be a JSON object',
      '请求体缺少 profiles': 'The request body has no profiles',
      '设置内容过大': 'The settings payload is too large',
      '设置请求必须来自本机界面': 'Settings requests must come from the local window',
      '不支持这个请求方式': 'This request method is not supported',
      '保存设置失败：{message}': 'Could not save the settings: {message}',
      '设置页渲染失败：{message}': 'The settings page failed to render: {message}'
    }

    const localeListeners = new Set()
    let activeLocale = 'zh'

    function normalizeLocale(value) {
      const code = typeof value === 'string' ? value.trim().toLowerCase() : ''
      if (code === '') return 'zh'
      return code.indexOf('zh') === 0 ? 'zh' : 'en'
    }

    function setLocale(value) {
      const next = normalizeLocale(value)
      if (next === activeLocale) return
      activeLocale = next
      for (const listener of Array.from(localeListeners)) {
        try {
          listener()
        } catch (error) {
          /* one failing subscriber must not block the rest */
        }
      }
    }

    function subscribe(listener) {
      localeListeners.add(listener)
      return () => { localeListeners.delete(listener) }
    }

    /* The optional second argument lets a caller carry its own translation;
       the role table does, so its labels do not need a second lookup table. */
    function t(text, english) {
      if (activeLocale !== 'en') return text
      if (english !== undefined) return english
      return MESSAGES_EN[text] !== undefined ? MESSAGES_EN[text] : text
    }

    function tf(pattern, vars) {
      return t(pattern).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => (
        Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match
      ))
    }

    /* A rejected save carries a stable code and the values that fill the copy,
       so this page reports it in the reader's language instead of echoing the
       server's own string. An unknown code keeps the detail behind a translated
       frame rather than dropping it. */
    const SETTINGS_ERROR_COPY = {
      'settings.profiles.none': '至少需要一套团队配置',
      'settings.profiles.too-many': '团队配置最多 {max} 套',
      'settings.profile.not-object': '第 {index} 套团队配置格式不正确',
      'settings.profile.no-name': '第 {index} 套团队配置缺少名称',
      'settings.profile.name-too-long': '团队配置名称「{name}」超过 {max} 个字符',
      'settings.profile.name-duplicate': '团队配置名称「{name}」重复，请改成唯一名称',
      'settings.profile.id-invalid': '团队配置「{name}」的内部 id 不合法',
      'settings.profile.id-duplicate': '团队配置「{name}」的内部 id 与其他配置重复',
      'settings.body.not-object': '请求体必须是 JSON 对象',
      'settings.body.no-profiles': '请求体缺少 profiles',
      'settings.body.too-large': '设置内容过大',
      'settings.untrusted': '设置请求必须来自本机界面',
      'settings.method': '不支持这个请求方式'
    }

    function settingsErrorText(data, fallback, frame = '保存设置失败：{message}') {
      const bag = data !== null && typeof data === 'object' ? data : {}
      const copy = SETTINGS_ERROR_COPY[typeof bag.code === 'string' ? bag.code : '']
      if (copy !== undefined) {
        const params = bag.params !== null && typeof bag.params === 'object' ? bag.params : {}
        return tf(copy, params)
      }
      return tf(frame, { message: typeof fallback === 'string' ? fallback : '' })
    }

    const ROUTE = '/api/dsh-research-team-settings'
    const ENGINES_ROUTE = '/api/dsh-research-team-settings/engines'
    const CATALOG_ROUTE = '/api/dsh-research-team-settings/catalog'

    /* The runtimes a member may be assigned to. `dsh` is this harness and keeps
       the Provider + Model picker; the others are external CLIs whose model
       table is read from the CLI itself. */
    const AGENT_IDS = ['dsh', 'codex', 'agy', 'claude']
    const AGENT_LABELS = { dsh: 'DSH', codex: 'Codex', agy: 'Antigravity', claude: 'Claude Code' }
    const ROLES = [
      { id: 'advisor', zh: '学术顾问', en: 'Advisor' },
      { id: 'designer', zh: '实验设计', en: 'Experiment design' },
      { id: 'researcher', zh: '资料员', en: 'Literature' },
      { id: 'data', zh: '数据获取', en: 'Data acquisition' },
      { id: 'builder', zh: '代码构建', en: 'Code' },
      { id: 'runner', zh: '训练与运行', en: 'Training and runs' },
      { id: 'reviewer', zh: '资料/代码审查', en: 'Review' },
      { id: 'writer', zh: '论文写作', en: 'Writing' }
    ]

    function roleLabel(role) {
      return t(role.zh, role.en)
    }
    const MAX_PROFILES = 50
    const MAX_NAME = 60

    const controlStyle = {
      width: '100%',
      boxSizing: 'border-box',
      height: '32px',
      padding: '0 9px',
      border: '0.5px solid var(--dsw-alias-border-l4)',
      borderRadius: 'var(--dsw-radius-md)',
      background: 'var(--dsw-alias-bg-layer-3)',
      color: 'var(--dsw-alias-label-primary)',
      font: 'inherit',
      fontSize: '13px',
      outline: 'none'
    }
    const buttonStyle = {
      height: '32px',
      padding: '0 14px',
      border: '0',
      borderRadius: 'var(--dsw-radius-md)',
      background: 'var(--dsw-alias-state-business-primary)',
      color: 'var(--dsw-alias-label-primary-foreground)',
      font: 'inherit',
      fontSize: '13px',
      cursor: 'pointer'
    }
    const secondaryButtonStyle = {
      ...buttonStyle,
      background: 'var(--dsw-alias-bg-layer-3)',
      color: 'var(--dsw-alias-label-primary)',
      border: '0.5px solid var(--dsw-alias-border-l4)'
    }

    function blankRoles() {
      return Object.fromEntries(ROLES.map((role) => [role.id, { agent: 'dsh', provider: '', model: '', reasoningEffort: '' }]))
    }

    function blankProfile(id, name) {
      return { id, name, roles: blankRoles() }
    }

    function normalizeRoles(value) {
      const source = value !== null && typeof value === 'object' ? value : {}
      const roles = blankRoles()
      for (const role of ROLES) {
        const item = source[role.id] !== null && typeof source[role.id] === 'object' ? source[role.id] : {}
        const agent = AGENT_IDS.includes(item.agent) ? item.agent : 'dsh'
        const provider = typeof item.provider === 'string' ? item.provider : ''
        const model = typeof item.model === 'string' ? item.model : ''
        // A DSH route needs a provider and a model; an external CLI needs the
        // model id alone, because `provider` names a DSH provider.
        const paired = model !== '' && (agent !== 'dsh' || provider !== '')
        roles[role.id] = {
          agent,
          provider: paired && agent === 'dsh' ? provider : '',
          model: paired ? model : '',
          reasoningEffort: paired && typeof item.reasoningEffort === 'string' ? item.reasoningEffort : ''
        }
      }
      return roles
    }

    function newProfileId(profiles) {
      const used = new Set(profiles.map((profile) => profile.id))
      let id
      do {
        id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      } while (used.has(id))
      return id
    }

    function nextProfileName(profiles) {
      const names = new Set(profiles.map((profile) => profile.name))
      let index = profiles.length + 1
      let name = tf('配置 {index}', { index })
      while (names.has(name)) {
        index += 1
        name = tf('配置 {index}', { index })
      }
      return name
    }

    function normalizeSettingsPayload(value) {
      const source = value !== null && typeof value === 'object' ? value : {}
      const rawProfiles = Array.isArray(source.profiles) ? source.profiles : []
      const profiles = rawProfiles.map((item, index) => {
        const profile = item !== null && typeof item === 'object' ? item : {}
        const id = typeof profile.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(profile.id) ? profile.id : `profile-${index + 1}`
        const name = typeof profile.name === 'string' && profile.name.trim() !== '' ? profile.name.trim() : tf('配置 {index}', { index: index + 1 })
        return { id, name, roles: normalizeRoles(profile.roles) }
      })
      if (profiles.length === 0) profiles.push(blankProfile('default', t('默认配置')))
      if (rawProfiles.length === 0 && source.roles !== undefined) {
        profiles[0].roles = normalizeRoles(source.roles)
      }
      const wanted = typeof source.activeProfileId === 'string' ? source.activeProfileId : ''
      const activeProfileId = profiles.some((profile) => profile.id === wanted) ? wanted : profiles[0].id
      return { version: 2, activeProfileId, profiles }
    }

    function validateProfiles(profiles) {
      if (!Array.isArray(profiles) || profiles.length === 0) return t('至少需要一套团队配置')
      if (profiles.length > MAX_PROFILES) return tf('团队配置最多 {max} 套', { max: MAX_PROFILES })
      const names = new Set()
      for (const profile of profiles) {
        const name = typeof profile.name === 'string' ? profile.name.trim() : ''
        if (name === '') return t('配置名称不能为空')
        if (name.length > MAX_NAME) return tf('配置名称「{name}」超过 {max} 个字符', { name: name.slice(0, 16) + '…', max: MAX_NAME })
        if (names.has(name)) return tf('配置名称「{name}」重复，请改成唯一名称', { name })
        names.add(name)
      }
      return ''
    }

    function normalizeCatalog(value) {
      const groups = value !== null && typeof value === 'object' && Array.isArray(value.groups) ? value.groups : []
      return groups.map((group) => ({
        id: String(group.id),
        name: typeof group.name === 'string' && group.name !== '' ? group.name : String(group.id),
        models: (Array.isArray(group.models) ? group.models : []).map((model) => ({
          id: String(model.id),
          name: typeof model.name === 'string' && model.name !== '' ? model.name : String(model.id),
          reasoning: model.reasoning !== null && typeof model.reasoning === 'object'
            ? {
                defaultEffort: typeof model.reasoning.defaultEffort === 'string' ? model.reasoning.defaultEffort : '',
                efforts: (Array.isArray(model.reasoning.efforts) ? model.reasoning.efforts : []).map((effort) => ({
                  id: String(effort.id),
                  name: typeof effort.name === 'string' && effort.name !== '' ? effort.name : String(effort.id)
                }))
              }
            : undefined
        }))
      }))
    }

    function labelProvider(group) {
      return group.name === group.id ? group.id : `${group.name} (${group.id})`
    }

    function labelModel(model) {
      return model.name === model.id ? model.id : `${model.name} (${model.id})`
    }

    function labelEffort(effort) {
      return effort.name === effort.id ? effort.id : `${effort.name} (${effort.id})`
    }

    function encodeModel(provider, model) {
      return JSON.stringify([provider, model])
    }

    function decodeModel(value) {
      try {
        const parsed = JSON.parse(value)
        if (Array.isArray(parsed) && parsed.length === 2 && typeof parsed[0] === 'string' && typeof parsed[1] === 'string') {
          return { provider: parsed[0], model: parsed[1] }
        }
      } catch {}
      return undefined
    }

    function SettingsPage(props) {
      const loadCatalog = props === null || props === undefined ? undefined : props.loadCatalog
      const [settings, setSettings] = React.useState(null)
      const [status, setStatus] = React.useState('loading')
      const [message, setMessage] = React.useState('')
      const [catalog, setCatalog] = React.useState({ status: 'loading', groups: [], error: '' })
      /* Engine list and per-engine model tables. The tables are fetched on
         demand: reading one starts that CLI, which the page must not do for an
         engine nobody selected. */
      const [engines, setEngines] = React.useState({ status: 'loading', rows: [], error: '' })
      const [engineCatalogs, setEngineCatalogs] = React.useState({})
      const [confirmDelete, setConfirmDelete] = React.useState(false)
      const [serverReady, setServerReady] = React.useState(false)
      /* The locale store pushes a change; the state bump re-renders the copy. */
      const [, localeTick] = React.useState(0)
      React.useEffect(() => subscribe(() => localeTick((value) => value + 1)), [])

      React.useEffect(() => {
        let alive = true
        fetch(ROUTE)
          .then(async (response) => {
            const data = await response.json()
            if (!response.ok || !data.ok) throw new Error(settingsErrorText(data, data.error || `HTTP ${response.status}`, '无法加载设置：{message}'))
            if (alive) {
              setSettings(normalizeSettingsPayload(data))
              setServerReady(data.version === 2 && Array.isArray(data.profiles))
              setStatus('ready')
            }
          })
          .catch((error) => {
            if (alive) {
              setStatus('error')
              setMessage(error instanceof Error ? error.message : String(error))
            }
          })
        return () => { alive = false }
      }, [])

      async function loadModels() {
        if (typeof loadCatalog !== 'function') {
          setCatalog({ status: 'error', groups: [], error: t('模型目录服务不可用') })
          return
        }
        setCatalog((previous) => ({ status: 'loading', groups: previous.groups, error: '' }))
        try {
          const response = await loadCatalog()
          if (response === null || typeof response !== 'object' || response.ok !== true) {
            const detail = response !== null && typeof response === 'object' && response.error !== null && typeof response.error === 'object'
              ? response.error.message
              : undefined
            throw new Error(typeof detail === 'string' && detail !== '' ? detail : t('模型目录加载失败'))
          }
          setCatalog({ status: 'ready', groups: normalizeCatalog(response.value), error: '' })
        } catch (error) {
          setCatalog({ status: 'error', groups: [], error: error instanceof Error ? error.message : String(error) })
        }
      }

      React.useEffect(() => {
        loadModels()
      }, [])

      async function loadEngines() {
        try {
          const response = await fetch(ENGINES_ROUTE)
          const data = await response.json()
          if (!response.ok || !data.ok) throw new Error(typeof data.error === 'string' ? data.error : `HTTP ${response.status}`)
          setEngines({ status: 'ready', rows: Array.isArray(data.engines) ? data.engines : [], error: '' })
        } catch (error) {
          setEngines({ status: 'error', rows: [], error: error instanceof Error ? error.message : String(error) })
        }
      }

      async function loadEngineCatalog(engine, refresh) {
        if (engine === 'dsh') return
        setEngineCatalogs((previous) => ({ ...previous, [engine]: { status: 'loading', catalog: previous[engine]?.catalog } }))
        try {
          const response = await fetch(`${CATALOG_ROUTE}?engine=${encodeURIComponent(engine)}${refresh ? '&refresh=1' : ''}`)
          const data = await response.json()
          if (!response.ok || !data.ok) throw new Error(typeof data.error === 'string' ? data.error : `HTTP ${response.status}`)
          setEngineCatalogs((previous) => ({ ...previous, [engine]: { status: 'ready', catalog: data.catalog } }))
        } catch (error) {
          setEngineCatalogs((previous) => ({ ...previous, [engine]: { status: 'error', error: error instanceof Error ? error.message : String(error) } }))
        }
      }

      React.useEffect(() => {
        loadEngines()
      }, [])

      /* Reading a CLI's model table starts that CLI, so it happens only for an
         engine a role actually selects, and only once per engine. */
      const requestedEngines = React.useRef(new Set())
      const selectedAgents = settings === null
        ? ''
        : ((settings.profiles.find((profile) => profile.id === settings.activeProfileId) ?? {}).roles === undefined
          ? ''
          : Object.values((settings.profiles.find((profile) => profile.id === settings.activeProfileId) ?? {}).roles)
              .map((role) => (role !== null && typeof role === 'object' ? role.agent : undefined))
              .filter((agent) => typeof agent === 'string' && agent !== '' && agent !== 'dsh')
              .filter((agent, index, list) => list.indexOf(agent) === index)
              .join(','))
      React.useEffect(() => {
        if (selectedAgents === '') return
        for (const engine of selectedAgents.split(',')) {
          if (engine === '' || requestedEngines.current.has(engine)) continue
          requestedEngines.current.add(engine)
          loadEngineCatalog(engine, false)
        }
      }, [selectedAgents])

      function markDirty() {
        setStatus('dirty')
        setMessage('')
        setConfirmDelete(false)
      }

      function selectProfile(id) {
        setSettings((previous) => previous === null ? previous : { ...previous, activeProfileId: id })
        markDirty()
      }

      function renameProfile(name) {
        const activeId = settings === null ? '' : settings.activeProfileId
        setSettings((previous) => previous === null ? previous : ({
          ...previous,
          profiles: previous.profiles.map((profile) => profile.id === activeId ? { ...profile, name } : profile)
        }))
        markDirty()
      }

      function addProfile() {
        setSettings((previous) => {
          if (previous === null) return previous
          const profile = blankProfile(newProfileId(previous.profiles), nextProfileName(previous.profiles))
          return { ...previous, activeProfileId: profile.id, profiles: [...previous.profiles, profile] }
        })
        markDirty()
      }

      function removeProfile() {
        if (settings === null || settings.profiles.length <= 1) return
        if (!confirmDelete) {
          setConfirmDelete(true)
          return
        }
        const removedIndex = Math.max(0, settings.profiles.findIndex((profile) => profile.id === settings.activeProfileId))
        const remaining = settings.profiles.filter((profile) => profile.id !== settings.activeProfileId)
        const nextActive = remaining[Math.min(removedIndex, remaining.length - 1)].id
        setSettings({ version: 2, activeProfileId: nextActive, profiles: remaining })
        markDirty()
        setConfirmDelete(false)
      }

      function setRole(roleId, patch) {
        const activeId = settings === null ? '' : settings.activeProfileId
        setSettings((previous) => previous === null ? previous : ({
          ...previous,
          profiles: previous.profiles.map((profile) => profile.id === activeId
            ? { ...profile, roles: { ...profile.roles, [roleId]: { ...(profile.roles[roleId] || {}), ...patch } } }
            : profile)
        }))
        markDirty()
      }

      function changeModelSelection(roleId, encoded) {
        const pair = decodeModel(encoded)
        if (pair === undefined || pair.provider === '' || pair.model === '') {
          setRole(roleId, { provider: '', model: '', reasoningEffort: '' })
        } else {
          setRole(roleId, { provider: pair.provider, model: pair.model, reasoningEffort: '' })
        }
      }

      /* Switching the runtime drops the model and effort: a DSH provider/model
         pair means nothing to an external CLI, and a CLI model id means nothing
         to DSH. Keeping the old value would silently configure a model that
         does not exist on the new engine. */
      function changeAgent(roleId, agent) {
        setRole(roleId, { agent, provider: '', model: '', reasoningEffort: '' })
        if (agent !== 'dsh' && requestedEngines.current.has(agent) === false) {
          requestedEngines.current.add(agent)
          loadEngineCatalog(agent, false)
        }
      }

      function changeExternalModel(roleId, model) {
        setRole(roleId, { provider: '', model, reasoningEffort: '' })
      }

      function changeEffort(roleId, reasoningEffort) {
        setRole(roleId, { reasoningEffort })
      }

      if (status === 'loading') return h('p', { style: { margin: 0, color: 'var(--dsw-alias-label-secondary)' } }, t('加载中…'))
      if (settings === null) return h('p', { style: { margin: 0, color: 'var(--dsw-alias-state-error-primary)' } }, tf('无法加载设置：{message}', { message }))
      if (!serverReady) return h('p', { style: { margin: 0, color: 'var(--dsw-alias-state-error-primary)', fontSize: '13px', lineHeight: '20px' } }, t('当前宿主仍是旧版设置接口（返回中没有 profiles）。请重启 DSH 后再打开此页面；在此之前保存会被拒绝，以免覆盖已有的团队配置。'))

      const profiles = settings.profiles
      const active = profiles.find((profile) => profile.id === settings.activeProfileId) || profiles[0]
      const canDelete = profiles.length > 1

      async function save() {
        const problem = validateProfiles(profiles)
        if (problem !== '') {
          setStatus('error')
          setMessage(problem)
          return
        }
        setStatus('saving')
        setMessage('')
        try {
          const response = await fetch(ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              version: 2,
              activeProfileId: active.id,
              profiles: profiles.map((profile) => ({
                id: profile.id,
                name: profile.name.trim(),
                roles: profile.roles
              }))
            })
          })
          const data = await response.json()
          if (!response.ok || !data.ok) throw new Error(settingsErrorText(data, data.error || `HTTP ${response.status}`, '保存设置失败：{message}'))
          setSettings(normalizeSettingsPayload(data))
          setStatus('saved')
          setMessage(t('已保存，下一次创建 teammate 时生效。'))
        } catch (error) {
          setStatus('error')
          setMessage(error instanceof Error ? error.message : String(error))
        }
      }

      const catalogNotice = catalog.status === 'loading'
        ? h('p', { key: 'loading', style: { margin: 0, color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px' } }, t('正在加载模型目录…'))
        : catalog.status === 'error'
          ? h('div', { key: 'error', style: { display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--dsw-alias-state-error-primary)', fontSize: '12px' } }, [
              h('span', { key: 'text' }, tf('模型目录加载失败：{error}', { error: catalog.error })),
              h('button', {
                key: 'retry',
                type: 'button',
                onClick: loadModels,
                style: { ...buttonStyle, height: '26px', padding: '0 9px', fontSize: '12px' }
              }, t('重试'))
            ])
          : catalog.groups.length === 0
            ? h('p', { key: 'empty', style: { margin: 0, color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px' } }, t('模型目录为空；请先在模型设置里配置可用的 provider。'))
            : null

      const profileBar = h('div', {
        key: 'profiles',
        style: {
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          padding: '12px',
          border: '0.5px solid var(--dsw-alias-border-l3)',
          borderRadius: 'var(--dsw-radius-lg)',
          background: 'var(--dsw-alias-bg-layer-2)'
        }
      }, [
        h('div', { key: 'picker', style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' } }, [
          h('span', { key: 'label', style: { fontSize: '13px', fontWeight: 500 } }, t('团队配置')),
          h('select', {
            key: 'select',
            value: active.id,
            style: { ...controlStyle, width: '220px' },
            onChange: (event) => selectProfile(event.target.value)
          }, profiles.map((profile) => h('option', { key: profile.id, value: profile.id }, profile.name))),
          h('button', { key: 'add', type: 'button', onClick: addProfile, style: secondaryButtonStyle }, t('新建配置')),
          h('button', {
            key: 'remove',
            type: 'button',
            onClick: removeProfile,
            disabled: !canDelete,
            style: {
              ...secondaryButtonStyle,
              opacity: canDelete ? 1 : 0.45,
              ...(confirmDelete ? {
                background: 'var(--dsw-alias-state-error-primary)',
                color: 'var(--dsw-alias-label-primary-foreground)',
                border: '0'
              } : {})
            }
          }, confirmDelete ? t('确认删除') : t('删除配置')),
          confirmDelete
            ? h('button', { key: 'cancel', type: 'button', onClick: () => setConfirmDelete(false), style: secondaryButtonStyle }, t('取消'))
            : null
        ]),
        h('div', { key: 'naming', style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' } }, [
          h('span', { key: 'label', style: { fontSize: '13px', color: 'var(--dsw-alias-label-secondary)' } }, t('配置名称')),
          h('input', {
            key: 'name',
            type: 'text',
            value: active.name,
            maxLength: MAX_NAME,
            spellCheck: false,
            style: { ...controlStyle, width: '260px' },
            onChange: (event) => renameProfile(event.target.value)
          }),
          h('span', { key: 'count', style: { fontSize: '12px', color: 'var(--dsw-alias-label-tertiary)' } }, tf('共 {count} 套配置；保存后使用「{name}」', { count: profiles.length, name: active.name.trim() === '' ? t('未命名') : active.name.trim() }))
        ])
      ])

      const roleRows = ROLES.map((role) => {
        const value = active.roles[role.id]
        const agent = AGENT_IDS.includes(value.agent) ? value.agent : 'dsh'
        const external = agent !== 'dsh'
        const engineRow = engines.rows.find((row) => row.id === agent)
        const engineState = engineCatalogs[agent]
        const engineCatalog = engineState?.status === 'ready' ? engineState.catalog : undefined

        const agentOptions = AGENT_IDS.map((id) => {
          const row = engines.rows.find((entry) => entry.id === id)
          const missing = id !== 'dsh' && row !== undefined && row.available === false
          return h('option', { key: id, value: id }, `${AGENT_LABELS[id]}${missing ? t('（当前不可用）') : ''}`)
        })

        const group = catalog.groups.find((item) => item.id === value.provider)
        const model = group === undefined ? undefined : group.models.find((item) => item.id === value.model)
        const efforts = model !== undefined && model.reasoning !== undefined ? model.reasoning.efforts : []
        const defaultEffort = model !== undefined && model.reasoning !== undefined ? model.reasoning.defaultEffort : ''

        let modelValue = ''
        let modelOptions = []
        if (external) {
          /* The model table comes from the CLI itself, so an uninstalled or
             logged-out engine shows the reason instead of an empty picker. */
          modelValue = value.model
          modelOptions = [h('option', { key: '', value: '' }, t('继承该 CLI 默认'))]
          if (engineCatalog === undefined) {
            const loading = engineState?.status !== 'error'
            // A disabled placeholder: its value can never equal a saved model id,
            // so the select never selects it and never writes it back.
            modelOptions.push(h('option', { key: 'pending', value: '\u0000pending', disabled: true },
              loading ? tf('正在读取 {engine} 的模型表…', { engine: AGENT_LABELS[agent] }) : tf('读取 {engine} 的模型表失败：{error}', { engine: AGENT_LABELS[agent], error: String(engineState?.error ?? '') })))
          } else if (engineCatalog.available !== true) {
            modelOptions.push(h('option', { key: 'missing', value: '\u0000missing', disabled: true },
              tf('读取 {engine} 的模型表失败：{error}', { engine: AGENT_LABELS[agent], error: String(engineCatalog.error ?? '') })))
          } else {
            for (const option of engineCatalog.models) {
              modelOptions.push(h('option', { key: option.value, value: option.value }, option.description === '' ? option.name : `${option.name} — ${option.description.slice(0, 60)}`))
            }
            if (value.model !== '' && engineCatalog.models.some((option) => option.value === value.model) === false) {
              modelOptions.push(h('option', { key: `saved:${value.model}`, value: value.model }, `${value.model}${t('（当前不可用）')}`))
            }
          }
        } else {
          modelValue = value.provider !== '' && value.model !== '' ? encodeModel(value.provider, value.model) : ''
          modelOptions = [h('option', { key: '', value: '' }, t('继承 Lead'))]
          for (const item of catalog.groups) {
            if (item.models.length === 0) continue
            modelOptions.push(h('optgroup', {
              key: `group:${item.id}`,
              label: labelProvider(item)
            }, item.models.map((modelItem) => h('option', {
              key: `${item.id}\u0000${modelItem.id}`,
              value: encodeModel(item.id, modelItem.id)
            }, labelModel(modelItem)))))
          }
          if (value.provider !== '' && value.model !== '') {
            const savedGroup = catalog.groups.find((item) => item.id === value.provider)
            const availableModel = savedGroup !== undefined && savedGroup.models.some((item) => item.id === value.model)
            if (!availableModel) {
              modelOptions.push(h('optgroup', { key: 'saved-unavailable', label: t('当前不可用') }, [
                h('option', {
                  key: `saved:${value.provider}\u0000${value.model}`,
                  value: encodeModel(value.provider, value.model)
                }, `${value.provider} / ${value.model}`)
              ]))
            }
          }
        }

        let effortOptions
        if (external) {
          const engineEffort = engineCatalog?.effort
          effortOptions = [h('option', { key: '', value: '' }, engineEffort === undefined
            ? t('该引擎不提供思考强度')
            : (engineEffort.current === '' ? t('模型默认') : tf('模型默认（{effort}）', { effort: engineEffort.current })))]
          for (const option of engineEffort?.options ?? []) {
            effortOptions.push(h('option', { key: option.value, value: option.value }, option.name === option.value ? option.value : `${option.name} (${option.value})`))
          }
          if (value.reasoningEffort !== '' && (engineEffort?.options ?? []).some((option) => option.value === value.reasoningEffort) === false) {
            effortOptions.push(h('option', { key: `saved:${value.reasoningEffort}`, value: value.reasoningEffort }, tf('{effort}（当前不可用）', { effort: value.reasoningEffort })))
          }
        } else {
          effortOptions = [h('option', { key: '', value: '' }, defaultEffort === '' ? t('模型默认') : tf('模型默认（{effort}）', { effort: defaultEffort }))]
          for (const item of efforts) {
            effortOptions.push(h('option', { key: item.id, value: item.id }, labelEffort(item)))
          }
          if (value.reasoningEffort !== '' && !efforts.some((item) => item.id === value.reasoningEffort)) {
            effortOptions.push(h('option', { key: `saved:${value.reasoningEffort}`, value: value.reasoningEffort }, tf('{effort}（当前不可用）', { effort: value.reasoningEffort })))
          }
        }
        const effortDisabled = external ? engineCatalog?.effort === undefined : value.model === ''

        return h('div', {
          key: role.id,
          style: {
            display: 'grid',
            gridTemplateColumns: '150px 118px minmax(0, 1fr) 158px',
            gap: '12px',
            alignItems: 'center',
            padding: '10px 12px',
            borderTop: '0.5px solid var(--dsw-alias-border-l3)'
          }
        }, [
          h('div', { key: 'role', style: { minWidth: 0 } }, [
            h('div', { key: 'zh', style: { fontSize: '13px', fontWeight: 500 } }, roleLabel(role)),
            h('div', { key: 'id', style: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary)' } }, role.id)
          ]),
          h('select', {
            key: 'agent',
            value: agent,
            style: controlStyle,
            onChange: (event) => changeAgent(role.id, event.target.value)
          }, agentOptions),
          h('select', {
            key: 'model',
            value: modelValue,
            style: controlStyle,
            onChange: (event) => (external
              ? changeExternalModel(role.id, event.target.value)
              : changeModelSelection(role.id, event.target.value))
          }, modelOptions),
          h('select', {
            key: 'effort',
            value: value.reasoningEffort,
            disabled: effortDisabled,
            style: { ...controlStyle, opacity: effortDisabled ? 0.55 : 1 },
            onChange: (event) => changeEffort(role.id, event.target.value)
          }, effortOptions)
        ])
      })

      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '18px' } }, [
        h('div', { key: 'head' }, [
          h('h3', { key: 'title', style: { margin: '0 0 6px', fontSize: '15px', fontWeight: 500 } }, t('智能体团队的模型配置')),
          h('p', { key: 'note', style: { margin: 0, color: 'var(--dsw-alias-label-secondary)', fontSize: '13px', lineHeight: '20px' } }, t('每套配置按成员分别设置运行环境、模型与思考强度，可以创建、命名、切换与删除多套配置。运行环境默认是 DSH；选 Codex、Antigravity 或 Claude Code 时，模型下拉来自该 CLI 自己的模型表，成员由它带着自己的会话来跑。保存后，选中的配置用于下一次创建默认 teammate；显式传入 model 的调用仍然优先。模型留空表示跟随（DSH 下跟随 Lead，外部 CLI 下用该 CLI 的默认模型）；思考强度留空表示使用模型默认。')),
          catalogNotice === null ? null : h('div', { key: 'catalog', style: { marginTop: '8px' } }, catalogNotice)
        ]),
        profileBar,
        h('div', { key: 'roles', style: { border: '0.5px solid var(--dsw-alias-border-l3)', borderRadius: 'var(--dsw-radius-lg)', overflow: 'hidden' } }, [
          h('div', {
            key: 'header',
            style: {
              display: 'grid',
              gridTemplateColumns: '150px 118px minmax(0, 1fr) 158px',
              gap: '12px',
              padding: '8px 12px',
              background: 'var(--dsw-alias-bg-layer-2)',
              color: 'var(--dsw-alias-label-tertiary)',
              fontSize: '12px'
            }
          }, [
            h('span', { key: 'member' }, t('成员')),
            h('span', { key: 'agent' }, t('运行环境')),
            h('span', { key: 'model' }, t('模型')),
            h('span', { key: 'effort' }, t('思考强度'))
          ]),
          ...roleRows
        ]),
        h('div', { key: 'actions', style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' } }, [
          h('button', {
            key: 'save',
            type: 'button',
            disabled: status === 'saving',
            style: { ...buttonStyle, opacity: status === 'saving' ? 0.55 : 1 },
            onClick: save
          }, status === 'saving' ? t('保存中…') : t('保存')),
          message === ''
            ? null
            : h('span', {
                key: 'message',
                role: 'status',
                style: { color: status === 'error' ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-label-secondary)', fontSize: '12px' }
              }, message)
        ])
      ])
    }

    function apply(ctx) {
      /* Follow the DSH language setting: read it once, then keep listening so a
         later switch re-renders the page and the configure-row summary. The
         locale service is optional and reading ctx.locale can throw when it is
         not mounted yet, so neither the read nor the subscription may break the
         page. */
      let locale
      try {
        locale = typeof ctx.get === 'function' ? ctx.get('locale') : ctx.locale
      } catch (error) {
        locale = undefined
      }
      try {
        if (locale !== undefined && locale !== null && typeof locale.getSnapshot === 'function') {
          setLocale(locale.getSnapshot().active)
          if (typeof ctx.effect === 'function' && typeof locale.subscribe === 'function') {
            ctx.effect(() => locale.subscribe(() => setLocale(locale.getSnapshot().active)), 'research-team-settings:locale')
          }
        }
      } catch (error) {
        setLocale('zh')
      }
      /* The catalog comes from the settings controller's generated
         `ctx.remote.models` namespace; `catalog()` answers a RemoteResult
         ({ ok: true, value } or { ok: false, error }). The namespace arrives
         through the inject list, and the access stays defensive so a service
         that is not mounted yet reports the unavailable message instead of a
         TypeError. */
      const loadCatalog = () => {
        const models = ctx.remote === undefined || ctx.remote === null ? undefined : ctx.remote.models
        if (models === undefined || models === null || typeof models.catalog !== 'function') {
          return Promise.reject(new Error(t('模型目录服务不可用')))
        }
        return models.catalog()
      }
      ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
        name: 'plugins.row.config',
        key: 'dsh-research-team-preset#research-team-settings'
      }, (props) => props && props.view === 'summary'
        ? t('配置默认团队成员的 LLM 与思考强度')
        : h(RenderBoundary, null, h(SettingsPage, { ...(props || {}), loadCatalog }))))
    }


    exports.apply = apply
    exports.name = 'research-team-settings-client'
    exports.inject = ["slots", "remote", "remote.models"]
    return module.exports
  }
})
