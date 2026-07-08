import { useState } from 'react'
import { calcularKPIs, fmtBRL } from '../lib/calculations.js'
import { atualizarSituacaoContrato } from '../lib/supabase.js'

const MARCA_TOKENS = {
  Gocase:  { c: '#E8542A', soft: '#FEEDE5', dark: '#9A3411' },
  Apice:   { c: '#7C3AED', soft: '#F1EAFE', dark: '#5B21B6' },
  Kokeshi: { c: '#EC4899', soft: '#FCE7F3', dark: '#9D174D' },
  Lescent: { c: '#0EA5E9', soft: '#E0F2FE', dark: '#075985' },
}

const COLUMNS = [
  { id: 'Em análise',   label: 'Em análise',   sub: 'Aguardando definição', accent: '#EAB308', bg: '#FEFCE8', border: '#FDE68A' },
  { id: 'Calcular CPM', label: 'Calcular CPM', sub: 'Pronto para n8n',      accent: '#3B82F6', bg: '#EFF6FF', border: '#BFDBFE' },
  { id: 'Aprovada',     label: 'Aprovada',     sub: 'Contratos ativos',     accent: '#22C55E', bg: '#F0FDF4', border: '#BBF7D0' },
  { id: 'Reprovada',    label: 'Reprovada',    sub: 'Não seguiremos',       accent: '#EF4444', bg: '#FEF2F2', border: '#FCA5A5' },
]

function KanbanCard({ row, onEditContrato, onDragStart }) {
  const k = calcularKPIs(row)
  const proc = row.execucao_webhook === 'Processando no n8n...'
  const m = MARCA_TOKENS[row.marca] ?? { c: '#71717A', soft: '#F4F4F5', dark: '#404040' }

  const initials = (row.nome || '?')
    .split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()

  return (
    <div
      draggable
      onDragStart={e => {
        e.dataTransfer.setData('contrato_id', String(row.contrato_id))
        e.dataTransfer.effectAllowed = 'move'
        onDragStart?.()
      }}
      onClick={() => onEditContrato(row)}
      style={{
        background: '#FFFFFF', borderRadius: 11, padding: 13,
        border: '1px solid #E7E5E4', cursor: 'grab',
        position: 'relative', overflow: 'hidden',
        transition: 'box-shadow .15s',
      }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,.08)'}
      onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
    >
      {/* strip vertical da marca */}
      <div style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: 3, background: m.c }} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
        <div style={{
          width: 28, height: 28, borderRadius: 999, background: m.soft,
          display: 'grid', placeItems: 'center', color: m.dark, fontWeight: 700, fontSize: 10,
          flexShrink: 0
        }}>
          {initials}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 12, color: '#0C0A09', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {row.nome}
          </div>
          <div style={{ fontSize: 10, color: m.dark, fontWeight: 600 }}>{row.marca}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #F5F5F4' }}>
        <span style={{ fontSize: 9, color: '#A8A29E', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>CPM Total</span>
        <span style={{ fontSize: 15, fontWeight: 700, color: '#0C0A09', letterSpacing: '-0.02em', fontFeatureSettings: '"tnum"' }}>
          {k.fCpmTotal}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 9, color: '#A8A29E', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>Contrato</span>
        <span style={{ fontSize: 11, fontWeight: 600, color: '#52525B', fontFeatureSettings: '"tnum"' }}>
          {fmtBRL(row.valor_contrato)}
        </span>
      </div>

      {proc && (
        <div style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 8px', borderRadius: 999, fontSize: 10, fontWeight: 600, background: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A' }}>
          <span style={{ width: 5, height: 5, borderRadius: 999, background: '#F59E0B', animation: 'v5pulse 1.4s infinite' }} />
          Calculando…
        </div>
      )}
    </div>
  )
}

export default function Pipeline({ rows, onEditContrato, onNovoContrato, onRefresh }) {
  const [dragOver, setDragOver] = useState(null) // col id being hovered

  async function handleDrop(e, colId) {
    e.preventDefault()
    setDragOver(null)
    const contratoId = Number(e.dataTransfer.getData('contrato_id'))
    if (!contratoId) return
    const row = rows.find(r => r.contrato_id === contratoId)
    if (!row || row.situacao === colId) return
    try {
      await atualizarSituacaoContrato(contratoId, colId)
      onRefresh?.()
    } catch (err) {
      alert('Erro ao mover: ' + err.message)
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
      {COLUMNS.map(col => {
        const items = rows
          .filter(r => r.situacao === col.id)
          .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'))
        const total = items.reduce((a, b) => a + (b.valor_contrato || 0), 0)
        const isOver = dragOver === col.id

        return (
          <div
            key={col.id}
            onDragOver={e => { e.preventDefault(); setDragOver(col.id) }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(null) }}
            onDrop={e => handleDrop(e, col.id)}
            style={{
              background: isOver ? col.border + '55' : col.bg,
              borderRadius: 14, padding: 14,
              border: `1px solid ${isOver ? col.accent : col.border}`,
              transition: 'all .12s'
            }}
          >
            {/* Header da coluna */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, padding: '4px 6px' }}>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: col.accent, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#0C0A09' }}>{col.label}</div>
                <div style={{ fontSize: 10, color: '#78716C', marginTop: 1 }}>{col.sub}</div>
              </div>
              <span style={{ background: '#FFFFFF', padding: '2px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700, color: '#0C0A09' }}>
                {items.length}
              </span>
            </div>

            <div style={{ fontSize: 10, color: '#78716C', padding: '0 6px 12px' }}>
              Total: <strong style={{ color: '#0C0A09' }}>{fmtBRL(total)}</strong>
            </div>

            {/* Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {items.map(r => (
                <KanbanCard key={r.contrato_id} row={r} onEditContrato={onEditContrato} />
              ))}
              <button
                onClick={() => onNovoContrato()}
                style={{
                  padding: 11, background: 'transparent',
                  border: `1px dashed ${col.accent}80`, borderRadius: 10,
                  color: col.accent, fontSize: 12, fontWeight: 500, cursor: 'pointer',
                  fontFamily: 'inherit'
                }}
              >
                + Adicionar
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
