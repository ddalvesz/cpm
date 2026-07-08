import { useState, useRef, useEffect } from 'react'
import { Trash2 } from 'lucide-react'
import { calcularKPIs, fmtNum, fmtBRL } from '../lib/calculations.js'
import { atualizarSituacaoContrato, atualizarContrato, deletarContrato, atualizarInfluenciadora } from '../lib/supabase.js'

const MARCA_TOKENS = {
  Gocase:   { c: '#EA6C1E', soft: '#FEF0E7', dark: '#9A3411' },
  Apice:    { c: '#7C3AED', soft: '#F1EAFE', dark: '#5B21B6' },
  Kokeshi:  { c: '#EC4899', soft: '#FCE7F3', dark: '#9D174D' },
  Lescent:  { c: '#44403C', soft: '#F5F5F4', dark: '#1C1917' },
  Barbours: { c: '#BE185D', soft: '#FCE4EC', dark: '#831843' },
  Rituária: { c: '#16A34A', soft: '#DCFCE7', dark: '#166534' },
}

const MARCA_TOKENS_NIGHT = {
  Gocase:   { c: '#FB923C', soft: 'rgba(251,146,60,.14)',  ring: 'rgba(251,146,60,.32)',  glow: 'rgba(251,146,60,.45)',  dark: '#FB923C' },
  Apice:    { c: '#A78BFA', soft: 'rgba(167,139,250,.14)', ring: 'rgba(167,139,250,.32)', glow: 'rgba(167,139,250,.45)', dark: '#A78BFA' },
  Kokeshi:  { c: '#F9A8D4', soft: 'rgba(249,168,212,.14)', ring: 'rgba(249,168,212,.32)', glow: 'rgba(249,168,212,.45)', dark: '#F9A8D4' },
  Lescent:  { c: '#A8A29E', soft: 'rgba(168,162,158,.14)', ring: 'rgba(168,162,158,.32)', glow: 'rgba(168,162,158,.45)', dark: '#A8A29E' },
  Barbours: { c: '#F43F5E', soft: 'rgba(244,63,94,.14)',   ring: 'rgba(244,63,94,.32)',   glow: 'rgba(244,63,94,.45)',   dark: '#F43F5E' },
  Rituária: { c: '#4ADE80', soft: 'rgba(74,222,128,.14)',  ring: 'rgba(74,222,128,.32)',  glow: 'rgba(74,222,128,.45)',  dark: '#4ADE80' },
}

const MARCA_FALLBACK       = { c: '#71717A', soft: '#F4F4F5', dark: '#404040' }
const MARCA_FALLBACK_NIGHT = { c: '#A8A29E', soft: 'rgba(168,162,158,.12)', ring: 'rgba(168,162,158,.30)', glow: 'rgba(168,162,158,.30)', dark: '#A8A29E' }

const STATUS_MAP = {
  'Aprovada':     { bg: '#DCFCE7', fg: '#15803D', border: '#86EFAC', dot: '#22C55E' },
  'Em análise':   { bg: '#FEF9C3', fg: '#854D0E', border: '#FDE68A', dot: '#EAB308' },
  'Calcular CPM': { bg: '#DBEAFE', fg: '#1E40AF', border: '#93C5FD', dot: '#3B82F6' },
  'Reprovada':    { bg: '#FEE2E2', fg: '#991B1B', border: '#FCA5A5', dot: '#EF4444' },
  '-':            { bg: '#F4F4F5', fg: '#52525B', border: '#E4E4E7', dot: '#A1A1AA' },
}

const STATUS_MAP_NIGHT = {
  'Aprovada':     { bg: 'rgba(34,197,94,.12)',   fg: '#86EFAC', border: 'rgba(34,197,94,.28)',   dot: '#22C55E' },
  'Em análise':   { bg: 'rgba(234,179,8,.12)',   fg: '#FCD34D', border: 'rgba(234,179,8,.30)',   dot: '#EAB308' },
  'Calcular CPM': { bg: 'rgba(59,130,246,.12)',  fg: '#93C5FD', border: 'rgba(59,130,246,.30)',  dot: '#3B82F6' },
  'Reprovada':    { bg: 'rgba(239,68,68,.12)',   fg: '#FCA5A5', border: 'rgba(239,68,68,.30)',   dot: '#EF4444' },
  '-':            { bg: 'rgba(255,255,255,.05)', fg: 'rgba(245,239,230,.62)', border: 'rgba(245,239,230,.08)', dot: 'rgba(245,239,230,.38)' },
}

const SITUACOES_OPCOES = ['Em análise', 'Calcular CPM', 'Aprovada', 'Reprovada']

// ── Pill de situação clicável ──────────────────────────────────────────────
function StatusPill({ status, processando, contratoId, onAtualizado, darkMode }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    function onOutside(e) { if (!ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [open])

  async function selecionar(e, nova) {
    e.stopPropagation()
    if (nova === status) { setOpen(false); return }
    setSaving(true)
    try {
      await atualizarSituacaoContrato(contratoId, nova)
      onAtualizado()
    } finally {
      setSaving(false)
      setOpen(false)
    }
  }

  async function cancelarCalculo(e) {
    e.stopPropagation()
    if (canceling) return
    setCanceling(true)
    try {
      await atualizarContrato(contratoId, { execucao_webhook: '' })
      onAtualizado()
    } finally {
      setCanceling(false)
    }
  }

  const smap = darkMode ? STATUS_MAP_NIGHT : STATUS_MAP

  if (processando) {
    const procBg     = darkMode ? 'rgba(245,158,11,.14)' : '#FEF3C7'
    const procFg     = darkMode ? '#FCD34D'              : '#92400E'
    const procBorder = darkMode ? 'rgba(245,158,11,.30)' : '#FDE68A'
    return (
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600,
        background: procBg, color: procFg, border: `1px solid ${procBorder}`
      }}>
        <span style={{
          width: 6, height: 6, borderRadius: 999, background: '#F59E0B',
          animation: 'v5pulse 1.4s infinite',
          boxShadow: darkMode ? '0 0 8px #F59E0B' : 'none'
        }} />
        Calculando…
        <button
          onClick={cancelarCalculo}
          disabled={canceling}
          title="Cancelar e liberar card"
          style={{
            marginLeft: 4, background: 'none', border: 'none', cursor: 'pointer',
            color: procFg, opacity: canceling ? 0.4 : 0.6, padding: '0 2px',
            fontSize: 12, lineHeight: 1, display: 'flex', alignItems: 'center'
          }}
          onMouseEnter={e => { if (!canceling) e.currentTarget.style.opacity = '1' }}
          onMouseLeave={e => { if (!canceling) e.currentTarget.style.opacity = '0.6' }}
        >✕</button>
      </span>
    )
  }

  const sm = smap[status] ?? smap['-']

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <span
        onClick={e => { e.stopPropagation(); setOpen(o => !o) }}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          padding: '4px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600,
          background: sm.bg, color: sm.fg, border: `1px solid ${sm.border}`,
          whiteSpace: 'nowrap', cursor: 'pointer', userSelect: 'none',
          opacity: saving ? .5 : 1
        }}
      >
        <span style={{
          width: 6, height: 6, borderRadius: 999, background: sm.dot,
          boxShadow: darkMode ? `0 0 8px ${sm.dot}` : 'none'
        }} />
        {status || '—'}
        <span style={{ fontSize: 9, opacity: .6, marginLeft: 2 }}>▾</span>
      </span>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 50,
          background: 'var(--surface-hi)', border: '1px solid var(--border)',
          borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.3)', padding: 4, minWidth: 160
        }}>
          {SITUACOES_OPCOES.map(s => {
            const sm2   = smap[s]
            const active = s === status
            return (
              <button key={s} onClick={e => selecionar(e, s)} style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 8,
                padding: '8px 10px', borderRadius: 7, border: 'none',
                background: active ? sm2.bg : 'transparent',
                color: active ? sm2.fg : 'var(--fg)',
                fontSize: 12, fontWeight: active ? 700 : 500,
                cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left'
              }}>
                <span style={{
                  width: 7, height: 7, borderRadius: 999, background: sm2.dot, flexShrink: 0,
                  boxShadow: darkMode ? `0 0 8px ${sm2.dot}` : 'none'
                }} />
                {s}
                {active && <span style={{ marginLeft: 'auto', fontSize: 10 }}>✓</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Modal de confirmação de exclusão ───────────────────────────────────────
function ConfirmDeleteModal({ nome, onConfirm, onCancel, loading }) {
  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 9999,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif'
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--surface)', borderRadius: 16, padding: '28px 32px', width: 400,
          maxWidth: 'calc(100vw - 32px)', boxShadow: '0 24px 48px -16px rgba(0,0,0,.6)',
          border: '1px solid var(--border)'
        }}
      >
        <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--fg)', margin: '0 0 8px', letterSpacing: '-0.02em' }}>
          Excluir contrato?
        </h3>
        <p style={{ fontSize: 13, color: 'var(--fg-muted)', margin: '0 0 24px', lineHeight: 1.5 }}>
          Você quer mesmo excluir o contrato de <strong style={{ color: 'var(--fg)' }}>{nome}</strong>?
          A influenciadora e contratos em outras marcas não serão afetados.
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onCancel} style={{
            padding: '9px 18px', background: 'rgba(255,255,255,.04)', color: 'var(--fg)',
            border: '1px solid var(--border-hi)', borderRadius: 999,
            fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit'
          }}>Cancelar</button>
          <button onClick={onConfirm} disabled={loading} style={{
            padding: '9px 18px', background: '#EF4444', color: '#FFFFFF', border: 'none',
            borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer',
            fontFamily: 'inherit', opacity: loading ? .6 : 1
          }}>
            {loading ? 'Excluindo…' : 'Excluir'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Tooltip ───────────────────────────────────────────────────────────────
function Tooltip({ text, children }) {
  const [show, setShow] = useState(false)
  return (
    <span
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && (
        <div style={{
          position: 'absolute', bottom: 'calc(100% + 7px)', left: '50%', transform: 'translateX(-50%)',
          background: 'var(--fg)', color: 'var(--bg)', borderRadius: 8, padding: '7px 10px',
          fontSize: 11, lineHeight: 1.5, zIndex: 200, width: 220, textAlign: 'center',
          boxShadow: '0 4px 16px rgba(0,0,0,.3)', pointerEvents: 'none'
        }}>
          {text}
          <div style={{
            position: 'absolute', top: '100%', left: '50%', transform: 'translateX(-50%)',
            width: 0, height: 0,
            borderLeft: '5px solid transparent', borderRight: '5px solid transparent',
            borderTop: '5px solid var(--fg)'
          }} />
        </div>
      )}
    </span>
  )
}

const IG_ICON = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
    <circle cx="12" cy="12" r="4"/>
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>
  </svg>
)

const TT_ICON = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.2 8.2 0 0 0 4.78 1.52V6.73a4.85 4.85 0 0 1-1.01-.04z"/>
  </svg>
)

function PlatformBlock({ title, color, data, url }) {
  return (
    <div>
      <div style={{
        fontSize: 10, fontWeight: 700, color, letterSpacing: '0.08em',
        textTransform: 'uppercase', marginBottom: 12,
        display: 'flex', alignItems: 'center', gap: 6
      }}>
        <span style={{ width: 6, height: 6, borderRadius: 999, background: color }} />
        {title}
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            title={`Abrir ${title}`}
            style={{ color, display: 'flex', alignItems: 'center', opacity: 0.7, textDecoration: 'none', marginLeft: 2 }}
            onMouseEnter={e => e.currentTarget.style.opacity = '1'}
            onMouseLeave={e => e.currentTarget.style.opacity = '0.7'}
          >
            {title === 'Instagram' ? IG_ICON : TT_ICON}
          </a>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
        {data.map(([label, value, highlight, tooltipText]) => (
          <div key={label} style={highlight ? {
            background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px'
          } : null}>
            <div style={{ fontSize: 10, color: 'var(--fg-dim)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
              {label}
              {tooltipText && (
                <Tooltip text={tooltipText}>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 13, height: 13, borderRadius: 999,
                    background: 'var(--surface-muted)', color: 'var(--fg-muted)',
                    fontSize: 8, fontWeight: 700, cursor: 'default',
                    flexShrink: 0, letterSpacing: 0, border: '1px solid var(--border)'
                  }}>?</span>
                </Tooltip>
              )}
            </div>
            <div style={{ fontSize: highlight ? 16 : 14, fontWeight: 600, color: 'var(--fg)', marginTop: 2, letterSpacing: '-0.01em', fontFeatureSettings: '"tnum"' }}>
              {value}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const METRICAS_FIELDS = [
  { key: 'ig_seguidores',        label: 'IG Seguidores',           section: 'Instagram' },
  { key: 'ig_media_views',       label: 'IG Views (média reels)',  section: 'Instagram' },
  { key: 'ig_story_views',       label: 'IG Views (média stories)', section: 'Instagram' },
  { key: 'ig_media_likes',       label: 'IG Likes (média)',        section: 'Instagram' },
  { key: 'ig_media_comentarios', label: 'IG Comentários (média)',  section: 'Instagram' },
  { key: 'ig_qtd_reels_30d',     label: 'IG Reels (últimos 30d)', section: 'Instagram' },
  { key: 'tt_seguidores',        label: 'TT Seguidores',           section: 'TikTok' },
  { key: 'tt_media_views',       label: 'TT Views (média)',        section: 'TikTok' },
  { key: 'tt_media_likes',       label: 'TT Likes (média)',        section: 'TikTok' },
  { key: 'tt_media_comentarios', label: 'TT Comentários (média)',  section: 'TikTok' },
  { key: 'tt_qtd_videos_30d',    label: 'TT Vídeos (últimos 30d)', section: 'TikTok' },
]

function MetricasModal({ row, onClose, onRefresh }) {
  const [form, setForm] = useState(() => Object.fromEntries(
    METRICAS_FIELDS.map(f => [f.key, row[f.key] ?? ''])
  ))
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState(null)

  async function handleSave() {
    setSaving(true)
    setErro(null)
    try {
      const payload = Object.fromEntries(
        METRICAS_FIELDS.map(f => [f.key, form[f.key] === '' ? null : Number(form[f.key])])
      )
      await atualizarInfluenciadora(row.influenciadora_id, payload)
      onRefresh()
      onClose()
    } catch (err) {
      setErro(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', zIndex: 9999,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif'
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--surface)', borderRadius: 16, padding: '28px 32px', width: 520,
          maxWidth: 'calc(100vw - 32px)', maxHeight: '90vh', overflowY: 'auto',
          boxShadow: '0 24px 48px -16px rgba(0,0,0,.6)',
          border: '1px solid var(--border)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--fg)', margin: 0, letterSpacing: '-0.02em' }}>
            Inserir métricas manualmente
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--fg-muted)' }}>✕</button>
        </div>
        <p style={{ fontSize: 12, color: 'var(--fg-muted)', margin: '0 0 20px', lineHeight: 1.5 }}>
          Preencha os campos abaixo para <strong style={{ color: 'var(--fg)' }}>{row.nome}</strong>. Campos vazios serão salvos como nulos.
        </p>

        {['Instagram', 'TikTok'].map(sec => (
          <div key={sec} style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: sec === 'Instagram' ? '#F472B6' : 'var(--fg)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
              {sec}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {METRICAS_FIELDS.filter(f => f.section === sec).map(f => (
                <div key={f.key}>
                  <label style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--fg-muted)', display: 'block', marginBottom: 4 }}>{f.label}</label>
                  <input
                    type="number"
                    value={form[f.key]}
                    onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                    style={{
                      width: '100%', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8,
                      fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', outline: 'none',
                      background: 'var(--surface-muted)', color: 'var(--fg)'
                    }}
                    onFocus={e => e.target.style.borderColor = 'var(--fg-dim)'}
                    onBlur={e => e.target.style.borderColor = 'var(--border)'}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}

        {erro && (
          <div style={{ padding: '8px 12px', background: 'rgba(239,68,68,.12)', border: '1px solid rgba(239,68,68,.3)', borderRadius: 8, color: '#FCA5A5', fontSize: 12, marginBottom: 14 }}>
            {erro}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
          <button onClick={onClose} style={{
            padding: '9px 18px', background: 'rgba(255,255,255,.04)', color: 'var(--fg)',
            border: '1px solid var(--border-hi)', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit'
          }}>Cancelar</button>
          <button onClick={handleSave} disabled={saving} style={{
            padding: '9px 18px', background: 'var(--fg)', color: 'var(--bg)', border: 'none',
            borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
            opacity: saving ? .6 : 1
          }}>
            {saving ? 'Salvando…' : 'Salvar métricas'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function InfluencerCard({ row, expanded, onToggle, maxCpm, onEditInfluenciadora, onEditContrato, onRefresh, selecionado, onToggleSel, compactView, darkMode }) {
  const k    = calcularKPIs(row)
  const proc = row.execucao_webhook === 'Processando no n8n...'
  const m    = (darkMode ? MARCA_TOKENS_NIGHT : MARCA_TOKENS)[row.marca]
            ?? (darkMode ? MARCA_FALLBACK_NIGHT : MARCA_FALLBACK)
  const cpmRel = k.cpmTotal && maxCpm ? Math.max(0.06, k.cpmTotal / maxCpm) : 0

  const elegivel = row.situacao === 'Calcular CPM' && !proc
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting,      setDeleting]      = useState(false)
  const [metricasModal, setMetricasModal] = useState(false)
  const [storyDraft,    setStoryDraft]    = useState(row.ig_story_views ?? '')
  const [storySaving,   setStorySaving]   = useState(false)

  useEffect(() => { setStoryDraft(row.ig_story_views ?? '') }, [row.ig_story_views])

  const initials = (row.nome || '?')
    .split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()

  async function saveStoryViews() {
    const val = storyDraft === '' ? null : Number(storyDraft)
    if (val === (row.ig_story_views ?? null)) return
    setStorySaving(true)
    try {
      await atualizarInfluenciadora(row.influenciadora_id, { ig_story_views: val })
      onRefresh()
    } catch (err) {
      alert('Erro ao salvar story views: ' + err.message)
    } finally {
      setStorySaving(false)
    }
  }

  async function handleDelete(e) {
    e.stopPropagation()
    setDeleting(true)
    try {
      await deletarContrato(row.contrato_id)
      setConfirmDelete(false)
      onRefresh()
    } catch (err) {
      alert('Erro ao excluir: ' + err.message)
    } finally {
      setDeleting(false)
    }
  }

  const semContrato = !row.valor_contrato || row.valor_contrato === 0
  const igColor = darkMode ? '#F472B6' : '#EC4899'
  const ttColor = darkMode ? '#FAFAF7' : '#0C0A09'

  const cardBorder = expanded && !compactView
    ? `1px solid ${darkMode ? m.ring : m.c + '40'}`
    : `1px solid var(--border)`
  const cardShadow = expanded && !compactView
    ? darkMode
      ? `0 24px 48px -16px rgba(0,0,0,.6), 0 0 0 1px ${m.ring}, 0 0 60px -20px ${m.glow}`
      : `0 12px 32px rgba(0,0,0,.06), 0 0 0 1px ${m.c}10`
    : darkMode
      ? '0 1px 0 rgba(255,255,255,.02), 0 1px 3px rgba(0,0,0,.3)'
      : '0 1px 0 rgba(0,0,0,.02)'

  return (
    <>
      <div
        onClick={compactView ? undefined : onToggle}
        style={{
          background: 'var(--surface)',
          border: cardBorder,
          borderRadius: 16, overflow: 'visible',
          cursor: compactView ? 'default' : 'pointer',
          transition: 'all .25s cubic-bezier(.4,0,.2,1)',
          boxShadow: cardShadow
        }}
      >
        {/* Header */}
        <div style={{
          padding: compactView ? '10px 20px' : '20px 24px',
          display: 'grid',
          gridTemplateColumns: `${elegivel ? '28px ' : ''}1.7fr 1.1fr 1fr 1.5fr${compactView ? '' : ' 32px'}`,
          gap: compactView ? 16 : 22,
          alignItems: 'center'
        }}>

          {/* Checkbox */}
          {elegivel && (
            <div onClick={e => e.stopPropagation()} style={{ display: 'flex', justifyContent: 'center' }}>
              <input
                type="checkbox"
                checked={!!selecionado}
                onChange={() => onToggleSel?.()}
                style={{ width: 15, height: 15, cursor: 'pointer', accentColor: '#3B82F6' }}
              />
            </div>
          )}

          {/* Avatar + nome */}
          <div style={{ display: 'flex', alignItems: 'center', gap: compactView ? 10 : 14 }}>
            <div style={{
              width: compactView ? 32 : 44, height: compactView ? 32 : 44, borderRadius: 999,
              background: m.soft,
              display: 'grid', placeItems: 'center', color: m.dark,
              fontWeight: 700, fontSize: compactView ? 11 : 14, letterSpacing: '-0.01em', flexShrink: 0,
              boxShadow: darkMode ? `0 0 0 1px ${m.ring}` : 'none'
            }}>
              {initials}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--fg)', letterSpacing: '-0.01em' }}>
                {row.nome}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  fontSize: 11, fontWeight: 600, color: m.dark,
                  background: m.soft, padding: '3px 10px 3px 8px', borderRadius: 999,
                  border: `1px solid ${darkMode ? m.ring : m.c + '28'}`
                }}>
                  <span style={{
                    width: 6, height: 6, borderRadius: 999, background: m.c,
                    boxShadow: darkMode ? `0 0 6px ${m.c}` : `0 0 0 2px ${m.c}22`
                  }} />
                  {row.marca}
                </span>
                {row.nicho && <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>{row.nicho}</span>}
                {row.tamanho && (
                  <span style={{
                    fontSize: 10, fontWeight: 600, color: 'var(--fg-muted)',
                    background: 'var(--surface-muted)', padding: '2px 7px', borderRadius: 999,
                    border: '1px solid var(--border)'
                  }}>
                    {row.tamanho}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Status pill */}
          <div onClick={e => e.stopPropagation()}>
            <StatusPill
              status={row.situacao}
              processando={proc}
              contratoId={row.contrato_id}
              onAtualizado={onRefresh}
              darkMode={darkMode}
            />
          </div>

          {/* Contrato */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--fg-dim)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Contrato</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--fg)', letterSpacing: '-0.01em', marginTop: 3, fontFeatureSettings: '"tnum"' }}>
              {fmtBRL(row.valor_contrato)}
            </div>
          </div>

          {/* CPM Total */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--fg-dim)', letterSpacing: '0.05em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 4 }}>
              CPM Total
              <Tooltip text="Média entre CPM de Reels, CPM de Stories e CPM do TikTok. Quanto menor, mais eficiente é o contrato.">
                <span style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: 13, height: 13, borderRadius: 999,
                  background: 'var(--surface-muted)', color: 'var(--fg-muted)',
                  fontSize: 8, fontWeight: 700, cursor: 'default', flexShrink: 0,
                  border: '1px solid var(--border)'
                }}>?</span>
              </Tooltip>
            </div>
            {semContrato ? (
              <div style={{
                marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 5,
                background: 'rgba(234,179,8,.12)', border: '1px solid rgba(234,179,8,.30)',
                borderRadius: 6, padding: '3px 8px', fontSize: 10, fontWeight: 600,
                color: darkMode ? '#FCD34D' : '#854D0E'
              }}>
                ⚠ Sem contrato
              </div>
            ) : k.cpmTotal !== null ? (
              <div style={{
                fontSize: compactView ? 16 : 22, fontWeight: 700, color: 'var(--fg)',
                letterSpacing: '-0.03em', fontFeatureSettings: '"tnum"', marginTop: 3,
                textShadow: darkMode ? `0 0 24px ${m.glow ?? m.c + '72'}` : 'none'
              }}>{k.fCpmTotal}</div>
            ) : (
              <div style={{ fontSize: 14, color: 'var(--fg-faint)', marginTop: 3 }}>—</div>
            )}
            {!compactView && k.cpmTotal !== null && !semContrato && (
              <div style={{ height: 4, background: 'var(--surface-muted)', borderRadius: 2, marginTop: 6, overflow: 'hidden' }}>
                <div style={{
                  width: `${cpmRel * 100}%`, height: '100%', borderRadius: 2, transition: 'width .3s',
                  background: darkMode ? `linear-gradient(90deg, ${m.c}, ${m.c}cc)` : m.c,
                  boxShadow: darkMode ? `0 0 12px ${m.glow ?? m.c + '72'}` : 'none'
                }} />
              </div>
            )}
          </div>

          {/* Caret */}
          {!compactView && (
            <div style={{
              textAlign: 'center', color: 'var(--fg-dim)', fontSize: 18,
              transition: 'transform .25s cubic-bezier(.4,0,.2,1)',
              transform: expanded ? 'rotate(180deg)' : 'none'
            }}>
              ⌄
            </div>
          )}
        </div>

        {/* Body expandido */}
        {expanded && !compactView && (
          <div style={{
            borderTop: '1px solid var(--border)',
            background: 'var(--surface-hi)',
            borderRadius: '0 0 16px 16px',
            position: 'relative', overflow: 'hidden'
          }}>
            {/* Glass highlight line no topo (dark only) */}
            {darkMode && (
              <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, height: 1, pointerEvents: 'none',
                background: 'linear-gradient(90deg, transparent, rgba(245,239,230,.14), transparent)'
              }} />
            )}

            <div style={{ padding: '22px 22px 18px', display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 32 }}>
              <div>
                <PlatformBlock title="Instagram" color={igColor} url={row.url_instagram || null} data={[
                  ['Seguidores',      fmtNum(row.ig_seguidores)],
                  ['Views (média)',   fmtNum(row.ig_media_views)],
                  ['Engagement Rate', k.fIgER, false, '(Likes + Comentários) ÷ Seguidores. Mede o nível de interação do público com o conteúdo.'],
                  ['CPM Reels',       k.fIgCPMV, true],
                ]} />

                {/* Story views inline */}
                <div style={{
                  marginTop: 14, borderRadius: 8, padding: '10px 12px',
                  background: darkMode ? 'rgba(244,114,182,.08)' : '#FDF2F8',
                  border: `1px solid ${darkMode ? 'rgba(244,114,182,.2)' : '#FBCFE8'}`
                }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: igColor, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 8 }}>Views stories (média)</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="number"
                      value={storyDraft}
                      onChange={e => setStoryDraft(e.target.value)}
                      onBlur={saveStoryViews}
                      onKeyDown={e => { if (e.key === 'Enter') { e.target.blur() } }}
                      onClick={e => e.stopPropagation()}
                      placeholder="Ex.: 50000"
                      style={{
                        flex: 1, padding: '6px 10px', borderRadius: 6,
                        fontSize: 13, fontFamily: 'inherit', outline: 'none',
                        background: 'var(--surface-muted)', color: 'var(--fg)',
                        border: `1px solid ${darkMode ? 'rgba(244,114,182,.2)' : '#FBCFE8'}`,
                        opacity: storySaving ? .5 : 1
                      }}
                      onFocus={e => { e.stopPropagation(); e.target.style.borderColor = igColor }}
                    />
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 9, color: 'var(--fg-dim)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>CPM Stories</div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg)', fontFeatureSettings: '"tnum"' }}>{k.fIgStoryCPMV}</div>
                    </div>
                  </div>
                </div>
              </div>

              <PlatformBlock title="TikTok" color={ttColor} url={row.url_tiktok || null} data={[
                ['Seguidores',      fmtNum(row.tt_seguidores)],
                ['Views (média)',   fmtNum(row.tt_media_views)],
                ['Engagement Rate', k.fTtER, false, '(Likes + Comentários) ÷ Seguidores. Mede o nível de interação do público com o conteúdo.'],
                ['CPM TikTok',      k.fTtCPMV, true],
              ]} />
            </div>

            <div style={{
              padding: '14px 22px', borderTop: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', gap: 10
            }}>
              {/* Posts */}
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--fg-dim)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Posts</span>
                <span style={{ display: 'inline-flex', gap: 4 }}>
                  {row.qtd_stories > 0 && (
                    <span style={{
                      background: darkMode ? 'rgba(255,255,255,.06)' : '#F4F4F5',
                      border: darkMode ? '1px solid var(--border)' : 'none',
                      padding: '3px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600, color: 'var(--fg)'
                    }}>
                      {row.qtd_stories} stories
                    </span>
                  )}
                  {row.qtd_reels > 0 && (
                    <span style={{
                      background: darkMode ? 'rgba(244,114,182,.15)' : '#FCE7F3',
                      border: darkMode ? '1px solid rgba(244,114,182,.3)' : 'none',
                      padding: '3px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600,
                      color: darkMode ? '#F9A8D4' : '#9D174D'
                    }}>
                      {row.qtd_reels} reels
                    </span>
                  )}
                  {row.qtd_tiktoks > 0 && (
                    <span style={{
                      background: darkMode ? 'rgba(255,255,255,.08)' : '#1F2937',
                      border: darkMode ? '1px solid var(--border-hi)' : 'none',
                      padding: '3px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600,
                      color: darkMode ? 'var(--fg)' : '#FFF'
                    }}>
                      {row.qtd_tiktoks} tiktoks
                    </span>
                  )}
                  {!row.qtd_stories && !row.qtd_reels && !row.qtd_tiktoks && (
                    <span style={{ color: 'var(--fg-faint)' }}>—</span>
                  )}
                </span>
              </div>

              <span style={{ flex: 1 }} />

              {/* Deletar */}
              <button
                onClick={e => { e.stopPropagation(); setConfirmDelete(true) }}
                title="Excluir influenciadora"
                style={{
                  width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border)',
                  background: 'transparent', cursor: 'pointer', color: 'var(--fg-dim)',
                  display: 'grid', placeItems: 'center', transition: 'all .12s'
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,.12)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,.4)'; e.currentTarget.style.color = '#EF4444' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--fg-dim)' }}
              >
                <Trash2 size={13} />
              </button>

              <button
                onClick={e => { e.stopPropagation(); setMetricasModal(true) }}
                style={{
                  padding: '7px 14px',
                  background: darkMode ? 'rgba(56,189,248,.10)' : '#F0F9FF',
                  border: `1px solid ${darkMode ? 'rgba(56,189,248,.25)' : '#BAE6FD'}`,
                  borderRadius: 10, fontSize: 11.5, fontWeight: 600,
                  color: darkMode ? '#38BDF8' : '#0369A1',
                  cursor: 'pointer', fontFamily: 'inherit'
                }}
              >
                Inserir métricas manualmente
              </button>
              <button
                onClick={e => { e.stopPropagation(); onEditContrato(row) }}
                style={{
                  padding: '7px 14px', background: 'rgba(255,255,255,.04)', border: '1px solid var(--border-hi)',
                  borderRadius: 10, fontSize: 11.5, fontWeight: 600, color: 'var(--fg)',
                  cursor: 'pointer', fontFamily: 'inherit'
                }}
              >
                Editar contrato
              </button>
              <button
                onClick={e => { e.stopPropagation(); onEditInfluenciadora(row) }}
                style={{
                  padding: '7px 14px', background: 'var(--fg)', border: 'none',
                  borderRadius: 10, fontSize: 11.5, fontWeight: 700, color: 'var(--bg)',
                  cursor: 'pointer', fontFamily: 'inherit'
                }}
              >
                Editar influenciadora
              </button>
            </div>
          </div>
        )}
      </div>

      {confirmDelete && (
        <ConfirmDeleteModal
          nome={row.nome}
          onConfirm={handleDelete}
          onCancel={e => { if (e) e.stopPropagation(); setConfirmDelete(false) }}
          loading={deleting}
        />
      )}

      {metricasModal && (
        <MetricasModal
          row={row}
          onClose={() => setMetricasModal(false)}
          onRefresh={onRefresh}
        />
      )}
    </>
  )
}
