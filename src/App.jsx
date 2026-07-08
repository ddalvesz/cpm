import { useState, useEffect, useCallback, useMemo } from 'react'
import { Search, RefreshCw, Zap, Moon, Sun, AlignJustify, Rows3 } from 'lucide-react'
import { buscarTodasInfluenciadoras, dispararCalculoCPM, supabase } from './lib/supabase.js'
import { calcularKPIs, fmtBRL } from './lib/calculations.js'
import InfluencerCard from './components/InfluencerCard.jsx'
import Pipeline from './components/Pipeline.jsx'
import EditDrawer from './components/EditDrawer.jsx'
import MetricasModal from './components/MetricasModal.jsx'

const MARCA_TOKENS = {
  Gocase:   { c: '#EA6C1E', soft: '#FEF0E7', dark: '#9A3411' },
  Apice:    { c: '#7C3AED', soft: '#F1EAFE', dark: '#5B21B6' },
  Kokeshi:  { c: '#EC4899', soft: '#FCE7F3', dark: '#9D174D' },
  Lescent:  { c: '#44403C', soft: '#F5F5F4', dark: '#1C1917' },
  Barbours: { c: '#BE185D', soft: '#FCE4EC', dark: '#831843' },
  Rituária: { c: '#16A34A', soft: '#DCFCE7', dark: '#166534' },
}

const MARCA_TOKENS_NIGHT = {
  Gocase:   '#FB923C',
  Apice:    '#A78BFA',
  Kokeshi:  '#F9A8D4',
  Lescent:  '#A8A29E',
  Barbours: '#F43F5E',
  Rituária: '#4ADE80',
}

const MARCAS = ['Todas', 'Gocase', 'Apice', 'Kokeshi', 'Lescent', 'Barbours', 'Rituária']
const SITUACOES = ['Todas', 'Em análise', 'Calcular CPM', 'Aprovada', 'Reprovada']
const TAMANHOS = ['Micro', 'Macro', 'Campanha', 'Star']

const SITUACAO_TOKENS = {
  'Em análise':   { dot: '#EAB308' },
  'Calcular CPM': { dot: '#3B82F6' },
  'Aprovada':     { dot: '#22C55E' },
  'Reprovada':    { dot: '#EF4444' },
}

export default function App() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)      // só true no carregamento inicial
  const [refreshing, setRefreshing] = useState(false) // true em refreshes subsequentes
  const [erro, setErro] = useState(null)

  const [busca, setBusca] = useState('')
  const [marcaFiltro, setMarcaFiltro] = useState('Todas')
  const [situacaoFiltro, setSituacaoFiltro] = useState('Todas')
  const [nichoFiltro, setNichoFiltro] = useState([])   // multi-select
  const [tamanhoFiltro, setTamanhoFiltro] = useState('') // single

  const [view, setView] = useState('cards') // 'cards' | 'pipeline'
  const [darkMode, setDarkMode] = useState(false)
  const [compactView, setCompactView] = useState(false)
  const [sortConfig, setSortConfig] = useState({ field: 'nome', dir: 'asc' })
  const [selecionados, setSelecionados] = useState([])
  const [disparando, setDisparando] = useState(false)
  const [expanded, setExpanded] = useState(null)

  // drawer: null | { mode: 'new'|'edit-influ'|'edit-contrato', row }
  const [drawer, setDrawer] = useState(null)
  const [modalMetricas, setModalMetricas] = useState(null)

  const carregar = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true)
    else setRefreshing(true)
    setErro(null)
    try {
      const data = await buscarTodasInfluenciadoras()
      setRows(data)
    } catch (e) {
      setErro(e.message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { carregar(true) }, [carregar])

  useEffect(() => {
    const channel = supabase
      .channel('cpmv-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'influenciadoras' }, () => carregar())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contratos' }, () => carregar())
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [carregar])

  const NICHOS_OCULTOS = ['Tech', 'Humor', 'Gastronomia', 'Viagem']
  const nichos = useMemo(() =>
    [...new Set(rows.map(r => r.nicho).filter(Boolean))].filter(n => !NICHOS_OCULTOS.includes(n)).sort()
  , [rows])

  const rowsFiltradas = useMemo(() => {
    const filtered = rows.filter(r => {
      const buscaOk = !busca || r.nome?.toLowerCase().includes(busca.toLowerCase()) ||
        r.url_instagram?.toLowerCase().includes(busca.toLowerCase()) ||
        r.url_tiktok?.toLowerCase().includes(busca.toLowerCase())
      const marcaOk = marcaFiltro === 'Todas' || r.marca === marcaFiltro
      const situacaoOk = situacaoFiltro === 'Todas' || r.situacao === situacaoFiltro
      const nichoOk = nichoFiltro.length === 0 || nichoFiltro.includes(r.nicho)
      const tamanhoOk = !tamanhoFiltro || r.tamanho === tamanhoFiltro
      return buscaOk && marcaOk && situacaoOk && nichoOk && tamanhoOk
    })

    const { field, dir } = sortConfig
    const mul = dir === 'asc' ? 1 : -1

    return [...filtered].sort((a, b) => {
      if (field === 'nome') {
        return mul * (a.nome || '').localeCompare(b.nome || '', 'pt-BR')
      }
      if (field === 'cpmTotal') {
        const ka = calcularKPIs(a).cpmTotal ?? Infinity
        const kb = calcularKPIs(b).cpmTotal ?? Infinity
        return mul * (ka - kb)
      }
      if (field === 'valorContrato') {
        return mul * ((a.valor_contrato ?? 0) - (b.valor_contrato ?? 0))
      }
      if (field === 'igER') {
        const ka = calcularKPIs(a).igER ?? (dir === 'asc' ? Infinity : -Infinity)
        const kb = calcularKPIs(b).igER ?? (dir === 'asc' ? Infinity : -Infinity)
        return mul * (ka - kb)
      }
      if (field === 'ttER') {
        const ka = calcularKPIs(a).ttER ?? (dir === 'asc' ? Infinity : -Infinity)
        const kb = calcularKPIs(b).ttER ?? (dir === 'asc' ? Infinity : -Infinity)
        return mul * (ka - kb)
      }
      return 0
    })
  }, [rows, busca, marcaFiltro, situacaoFiltro, nichoFiltro, tamanhoFiltro, sortConfig])

  const elegiveisVisiveis = rowsFiltradas.filter(r =>
    r.situacao === 'Calcular CPM' && r.execucao_webhook !== 'Processando no n8n...'
  )
  const todosSelecionados = elegiveisVisiveis.length > 0 &&
    elegiveisVisiveis.every(r => selecionados.includes(r.contrato_id))

  function toggleSelecionarTudo() {
    const ids = elegiveisVisiveis.map(r => r.contrato_id)
    if (todosSelecionados) {
      setSelecionados(prev => prev.filter(id => !ids.includes(id)))
    } else {
      setSelecionados(prev => [...new Set([...prev, ...ids])])
    }
  }

  async function dispararSelecionados() {
    if (selecionados.length === 0) return
    setDisparando(true)
    try {
      const contratos = rows.filter(r => selecionados.includes(r.contrato_id))
      await dispararCalculoCPM(contratos)
      setSelecionados([])
      await carregar()
    } catch (e) {
      alert('Erro ao disparar: ' + e.message)
    } finally {
      setDisparando(false)
    }
  }

  // KPIs do hero — baseados no escopo filtrado por marca
  const escopo = marcaFiltro === 'Todas' ? rows : rows.filter(r => r.marca === marcaFiltro)
  const totalElegíveis = escopo.filter(r =>
    r.situacao === 'Calcular CPM' && r.execucao_webhook !== 'Processando no n8n...'
  ).length
  const totalAnal = escopo.filter(r => r.situacao === 'Em análise').length
  const totalCalc = escopo.filter(r => r.situacao === 'Calcular CPM').length
  const totalGastoMes = escopo
    .filter(r => r.situacao === 'Aprovada')
    .reduce((a, b) => a + (b.valor_contrato || 0), 0)
  const cpmsAprov = escopo
    .filter(r => r.situacao === 'Aprovada')
    .map(r => calcularKPIs(r).cpmTotal)
    .filter(v => v !== null)
  const cpmMedio = cpmsAprov.length
    ? cpmsAprov.reduce((a, b) => a + b, 0) / cpmsAprov.length
    : null

  const mesAtual = new Date().toLocaleDateString('pt-BR', { month: 'long' })
  const escopoLabel = marcaFiltro === 'Todas' ? 'Gogroup' : marcaFiltro
  const accentColor = MARCA_TOKENS[marcaFiltro]?.c ?? '#E8542A'

  const cpmsVisiveis = rowsFiltradas.map(r => calcularKPIs(r).cpmTotal).filter(v => v !== null)
  const maxCpm = Math.max(...cpmsVisiveis, 1)

  function toggleSort(field) {
    setSortConfig(prev =>
      prev.field === field
        ? { field, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { field, dir: field === 'nome' ? 'asc' : 'desc' }
    )
  }

  function fecharDrawer() { setDrawer(null) }
  function fecharMetricas() { setModalMetricas(null) }

  function aoSalvar() {
    setDrawer(null)
    carregar()
  }

  return (
    <div data-theme={darkMode ? 'night' : undefined} style={{
      background: 'var(--bg)', minHeight: '100vh',
      fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif', color: 'var(--fg)'
    }}>
      <style>{`
        @keyframes v5pulse { 0%, 100% { opacity: 1 } 50% { opacity: .35 } }
        @keyframes spin { to { transform: rotate(360deg) } }

        :root {
          --bg:             #FAFAF7;
          --bg-deep:        #0C0A09;
          --surface:        #FFFFFF;
          --surface-hi:     #FAFAF9;
          --surface-muted:  #F5F5F4;
          --fg:             #0C0A09;
          --fg-muted:       #78716C;
          --fg-dim:         #A8A29E;
          --fg-faint:       #D6D3D1;
          --border:         #E7E5E4;
          --border-hi:      #D6D3D1;
        }
        [data-theme="night"] {
          --bg:             #0E0C0A;
          --bg-deep:        #080706;
          --surface:        #1A1714;
          --surface-hi:     #221E19;
          --surface-muted:  #13110E;
          --fg:             #F5EFE6;
          --fg-muted:       rgba(245,239,230,.62);
          --fg-dim:         rgba(245,239,230,.38);
          --fg-faint:       rgba(245,239,230,.18);
          --border:         rgba(245,239,230,.08);
          --border-hi:      rgba(245,239,230,.14);
        }
      `}</style>

      {/* Hero preto Gogroup */}
      <header style={{
        backgroundColor: '#080706',
        backgroundImage: darkMode
          ? `radial-gradient(ellipse 800px 400px at 20% 0%, ${(MARCA_TOKENS_NIGHT[marcaFiltro] ?? '#FF6B3D')}18, transparent 60%), radial-gradient(ellipse 600px 300px at 80% 100%, ${(MARCA_TOKENS_NIGHT[marcaFiltro] ?? '#FF6B3D')}10, transparent 60%)`
          : 'none',
        color: '#FAFAF7', padding: '28px 40px 96px',
        transition: 'background-image .4s ease'
      }}>
        <div style={{ maxWidth: 1320, margin: '0 auto' }}>

          {/* Topbar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
            <div style={{
              width: 32, height: 32, background: '#FAFAF7', borderRadius: 8,
              display: 'grid', placeItems: 'center', color: '#0C0A09',
              fontWeight: 800, fontSize: 12, letterSpacing: '-0.04em', flexShrink: 0
            }}>gg</div>
            <span style={{
              fontSize: 11, fontWeight: 700, letterSpacing: '0.14em',
              textTransform: 'uppercase', color: 'rgba(255,255,255,.55)'
            }}>Gogroup · Internal</span>
            <span style={{ flex: 1 }} />

            {/* Toggle Lista / Pipeline */}
            <div style={{ display: 'flex', gap: 3, background: 'rgba(255,255,255,.08)', padding: 3, borderRadius: 999 }}>
              {[
                { id: 'cards',    label: '≡ Lista' },
                { id: 'pipeline', label: '◫ Pipeline' },
              ].map(v => (
                <button key={v.id} onClick={() => setView(v.id)} style={{
                  padding: '6px 12px', border: 'none', borderRadius: 999,
                  fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                  background: view === v.id ? '#FAFAF7' : 'transparent',
                  color: view === v.id ? '#0C0A09' : 'rgba(255,255,255,.7)',
                  transition: 'all .12s'
                }}>{v.label}</button>
              ))}
            </div>

            {/* Toggle Compact */}
            <button
              onClick={() => setCompactView(v => !v)}
              title={compactView ? 'Visualização expandida' : 'Visualização compacta'}
              style={{
                width: 32, height: 32, borderRadius: 8,
                border: compactView ? '1px solid rgba(255,255,255,.5)' : '1px solid rgba(255,255,255,.14)',
                background: compactView ? 'rgba(255,255,255,.15)' : 'transparent',
                cursor: 'pointer', color: compactView ? '#FAFAF7' : 'rgba(255,255,255,.6)',
                display: 'grid', placeItems: 'center'
              }}
            >
              {compactView ? <AlignJustify size={14} /> : <Rows3 size={14} />}
            </button>

            {/* Toggle Dark Mode */}
            <button
              onClick={() => setDarkMode(v => !v)}
              title={darkMode ? 'Modo claro' : 'Modo noturno'}
              style={{
                width: 32, height: 32, borderRadius: 8,
                border: darkMode ? '1px solid rgba(255,255,255,.5)' : '1px solid rgba(255,255,255,.14)',
                background: darkMode ? 'rgba(255,255,255,.15)' : 'transparent',
                cursor: 'pointer', color: darkMode ? '#FAFAF7' : 'rgba(255,255,255,.6)',
                display: 'grid', placeItems: 'center'
              }}
            >
              {darkMode ? <Sun size={14} /> : <Moon size={14} />}
            </button>

            {/* Refresh */}
            <button onClick={carregar} disabled={refreshing} style={{
              width: 32, height: 32, borderRadius: 8, border: '1px solid rgba(255,255,255,.14)',
              background: 'transparent', cursor: 'pointer', color: 'rgba(255,255,255,.6)',
              display: 'grid', placeItems: 'center', opacity: refreshing ? .5 : 1
            }}>
              <RefreshCw size={14} style={refreshing ? { animation: 'spin 1s linear infinite' } : {}} />
            </button>

            {/* Botão nova */}
            <button onClick={() => setDrawer({ mode: 'new', row: null })} style={{
              background: '#FAFAF7', color: '#0C0A09', border: 'none',
              padding: '8px 16px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer'
            }}>
              + Nova influenciadora
            </button>
          </div>

          {/* Título */}
          <h1 style={{ fontSize: 38, fontWeight: 700, letterSpacing: '-0.035em', lineHeight: 1.1, margin: 0 }}>
            Calculadora de CPM
          </h1>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,.6)', marginTop: 10, maxWidth: 560, lineHeight: 1.5 }}>
            Ferramenta interna para cálculo de CPM e gestão de contratos com influenciadores.
          </p>

          {/* Filtro de marca no hero */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 20 }}>
            {MARCAS.map(m => {
              const on = marcaFiltro === m
              const mc = darkMode ? MARCA_TOKENS_NIGHT[m] : MARCA_TOKENS[m]?.c
              return (
                <button key={m} onClick={() => setMarcaFiltro(m)} style={{
                  padding: '6px 14px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  background: on ? '#F5EFE6' : 'rgba(255,255,255,.08)',
                  color: on ? '#080706' : 'rgba(255,255,255,.75)',
                  border: on ? '1px solid transparent' : '1px solid rgba(255,255,255,.14)',
                  display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'inherit',
                  transition: 'all .12s'
                }}>
                  {mc && <span style={{
                    width: 6, height: 6, borderRadius: 2, background: mc, flexShrink: 0,
                    boxShadow: darkMode && !on ? `0 0 6px ${mc}` : 'none'
                  }} />}
                  {m}
                </button>
              )
            })}
          </div>

          {/* Hero stats */}
          <div style={{
            display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
            marginTop: 32, borderTop: '1px solid rgba(255,255,255,.12)'
          }}>
            <HeroStat
              label={`Influenciadoras · ${escopoLabel}`}
              value={escopo.length}
              sub={`${totalAnal + totalCalc} pendentes`}
              accent={accentColor}
            />
            <HeroStat
              label={`Investimento ativo de ${mesAtual}`}
              value={fmtBRL(totalGastoMes)}
              sub={marcaFiltro === 'Todas' ? 'Contratos aprovados' : `Apenas ${marcaFiltro}`}
            />
            <HeroStat
              label={`CPM médio · ${escopoLabel}`}
              value={cpmMedio ? fmtBRL(cpmMedio) : '—'}
              sub="Entre contratos aprovados"
            />
            <HeroStat
              label="Prontos p/ cálculo"
              value={totalCalc}
              sub={totalCalc > 0 ? 'Selecione e dispare o n8n' : '—'}
            />
          </div>
        </div>
      </header>

      {/* Main com toolbar flutuante */}
      <main style={{ maxWidth: 1320, margin: '-64px auto 0', padding: '0 40px 80px', position: 'relative', zIndex: 3 }}>

        {/* Toolbar flutuante */}
        <div style={{
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14,
          padding: '14px 18px', marginBottom: 18,
          display: 'flex', flexDirection: 'column', gap: 12,
          boxShadow: darkMode ? '0 24px 48px -16px rgba(0,0,0,.6)' : '0 4px 16px rgba(0,0,0,.04)'
        }}>
          {/* Linha 1: busca + situação + count + botão */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {/* Busca */}
            <div style={{ position: 'relative', flex: '0 1 260px' }}>
              <Search size={13} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#A8A29E' }} />
              <input
                placeholder="Buscar por nome ou @"
                value={busca}
                onChange={e => setBusca(e.target.value)}
                style={{
                  width: '100%', padding: '8px 12px 8px 32px',
                  border: '1px solid var(--border)', borderRadius: 8,
                  fontSize: 12.5, outline: 'none', background: 'var(--surface-muted)',
                  fontFamily: 'inherit', color: 'var(--fg)', boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Pills de situação */}
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {SITUACOES.map(s => {
                const on  = situacaoFiltro === s
                const dot = SITUACAO_TOKENS[s]?.dot
                return (
                  <button key={s} onClick={() => setSituacaoFiltro(s)} style={{
                    padding: '6px 11px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    background: on ? 'var(--fg)' : 'var(--surface-muted)',
                    color: on ? 'var(--bg)' : 'var(--fg)',
                    border: on ? '1px solid var(--fg)' : '1px solid var(--border)',
                    display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'inherit'
                  }}>
                    {dot && <span style={{
                      width: 6, height: 6, borderRadius: 999, background: dot, flexShrink: 0,
                      boxShadow: darkMode ? `0 0 8px ${dot}` : 'none'
                    }} />}
                    {s}
                  </button>
                )
              })}
            </div>

            <span style={{ flex: 1 }} />
            <span style={{ fontSize: 11, color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>{rowsFiltradas.length} resultados</span>

            {/* Calcular CPM */}
            {totalElegíveis > 0 && (
              <button
                onClick={dispararSelecionados}
                disabled={disparando || selecionados.length === 0}
                style={{
                  padding: '8px 14px', background: accentColor, color: '#FFF', border: 'none', borderRadius: 8,
                  fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'inherit',
                  opacity: (disparando || selecionados.length === 0) ? .5 : 1, whiteSpace: 'nowrap'
                }}
              >
                <Zap size={13} />
                {disparando ? 'Enviando...' : `Calcular CPM (${selecionados.length || totalElegíveis})`}
              </button>
            )}
          </div>

          {/* Linha 2: filtros de tamanho + nicho */}
          {(TAMANHOS.length > 0 || nichos.length > 0) && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--fg-dim)', letterSpacing: '0.08em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Tamanho</span>
              {TAMANHOS.map(t => {
                const on = tamanhoFiltro === t
                return (
                  <button key={t} onClick={() => setTamanhoFiltro(on ? '' : t)} style={{
                    padding: '4px 11px', borderRadius: 999, fontSize: 11.5, fontWeight: 600, cursor: 'pointer',
                    background: on ? 'var(--fg)' : 'var(--surface-muted)',
                    color: on ? 'var(--bg)' : 'var(--fg-muted)',
                    border: on ? '1px solid var(--fg)' : '1px solid var(--border)',
                    fontFamily: 'inherit'
                  }}>{t}</button>
                )
              })}
              {nichos.length > 0 && (
                <>
                  <div style={{ width: 1, height: 14, background: 'var(--border)', flexShrink: 0 }} />
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--fg-dim)', letterSpacing: '0.08em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Nicho</span>
                  {nichos.map(n => {
                    const on = nichoFiltro.includes(n)
                    return (
                      <button key={n} onClick={() => setNichoFiltro(prev => on ? prev.filter(x => x !== n) : [...prev, n])} style={{
                        padding: '4px 11px', borderRadius: 999, fontSize: 11.5, fontWeight: 600, cursor: 'pointer',
                        background: on ? 'var(--fg)' : 'var(--surface-muted)',
                        color: on ? 'var(--bg)' : 'var(--fg-muted)',
                        border: on ? '1px solid var(--fg)' : '1px solid var(--border)',
                        fontFamily: 'inherit'
                      }}>{n}</button>
                    )
                  })}
                  {nichoFiltro.length > 0 && (
                    <button onClick={() => setNichoFiltro([])} style={{
                      fontSize: 11, color: 'var(--fg-dim)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit'
                    }}>Limpar</button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Erro */}
        {erro && (
          <div style={{
            marginBottom: 16, padding: '12px 16px',
            background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 10,
            color: '#991B1B', fontSize: 13
          }}>
            Erro ao carregar dados: {erro}
          </div>
        )}

        {/* Conteúdo */}
        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '80px 0', color: 'var(--fg-dim)', gap: 12 }}>
            <RefreshCw size={20} style={{ animation: 'spin 1s linear infinite' }} />
            <span style={{ fontSize: 14 }}>Carregando...</span>
          </div>
        ) : view === 'pipeline' ? (
          <Pipeline
            rows={rowsFiltradas}
            onEditContrato={row => setDrawer({ mode: 'edit-contrato', row })}
            onNovoContrato={() => setDrawer({ mode: 'new', row: null })}
            onRefresh={carregar}
          />
        ) : rowsFiltradas.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--fg-dim)' }}>
            <p style={{ fontSize: 14 }}>Nenhum resultado encontrado.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {/* Cabeçalho ordenação + selecionar tudo */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px' }}>
              {elegiveisVisiveis.length > 0 && (
                <>
                  <input
                    type="checkbox"
                    checked={todosSelecionados}
                    onChange={toggleSelecionarTudo}
                    style={{ width: 14, height: 14, accentColor: '#3B82F6', cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: 11.5, color: 'var(--fg-muted)', fontWeight: 600, cursor: 'pointer', marginRight: 4 }} onClick={toggleSelecionarTudo}>
                    {todosSelecionados
                      ? `Desmarcar tudo (${elegiveisVisiveis.length})`
                      : `Selecionar tudo (${elegiveisVisiveis.length})`}
                  </span>
                  <div style={{ width: 1, height: 12, background: 'var(--border)', flexShrink: 0 }} />
                </>
              )}
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--fg-dim)', letterSpacing: '0.06em', textTransform: 'uppercase', marginRight: 2 }}>Ordenar por</span>
              {[
                { field: 'nome',          label: 'Nome' },
                { field: 'cpmTotal',      label: 'CPM Total' },
                { field: 'valorContrato', label: 'Contrato' },
                { field: 'igER',          label: 'ER Instagram' },
                { field: 'ttER',          label: 'ER TikTok' },
              ].map(({ field, label }) => {
                const active = sortConfig.field === field
                const arrow = active ? (sortConfig.dir === 'asc' ? ' ↑' : ' ↓') : ''
                return (
                  <button key={field} onClick={() => toggleSort(field)} style={{
                    padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: active ? 700 : 500,
                    cursor: 'pointer', fontFamily: 'inherit',
                    background: active ? 'var(--fg)' : 'var(--surface-muted)',
                    color: active ? 'var(--bg)' : 'var(--fg-muted)',
                    border: active ? '1px solid var(--fg)' : '1px solid var(--border)',
                    transition: 'all .12s'
                  }}>{label}{arrow}</button>
                )
              })}
            </div>
            {rowsFiltradas.map(row => (
              <InfluencerCard
                key={row.contrato_id}
                row={row}
                expanded={expanded === row.contrato_id}
                onToggle={() => setExpanded(expanded === row.contrato_id ? null : row.contrato_id)}
                maxCpm={maxCpm}
                onEditInfluenciadora={row => setDrawer({ mode: 'edit-influ', row })}
                onEditContrato={row => setDrawer({ mode: 'edit-contrato', row })}
                onRefresh={carregar}
                selecionado={selecionados.includes(row.contrato_id)}
                onToggleSel={() => setSelecionados(prev =>
                  prev.includes(row.contrato_id)
                    ? prev.filter(x => x !== row.contrato_id)
                    : [...prev, row.contrato_id]
                )}
                compactView={compactView}
                darkMode={darkMode}
              />
            ))}
          </div>
        )}
      </main>

      {drawer && (
        <EditDrawer
          mode={drawer.mode}
          row={drawer.row}
          onClose={fecharDrawer}
          onSaved={aoSalvar}
        />
      )}
      {modalMetricas && (
        <MetricasModal row={modalMetricas} onClose={fecharMetricas} />
      )}
    </div>
  )
}

function HeroStat({ label, value, sub, accent }) {
  return (
    <div style={{ padding: '24px 32px 8px 24px', borderRight: '1px solid rgba(255,255,255,.12)' }}>
      <div style={{
        fontSize: 11, color: 'rgba(255,255,255,.55)',
        letterSpacing: '0.06em', textTransform: 'uppercase', fontWeight: 600
      }}>{label}</div>
      <div style={{
        fontSize: 36, fontWeight: 700, marginTop: 12, letterSpacing: '-0.03em',
        lineHeight: 1, color: accent || '#FAFAF7', fontFeatureSettings: '"tnum"'
      }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', marginTop: 10 }}>{sub}</div>}
    </div>
  )
}
