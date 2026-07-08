import { useState } from 'react'
import { Instagram, Music2, BarChart2, Pencil, Trash2, Plus, RefreshCw } from 'lucide-react'
import StatusBadge from './StatusBadge.jsx'
import { calcularKPIs, fmtNum } from '../lib/calculations.js'
import { deletarContrato } from '../lib/supabase.js'

export default function TabelaInfluenciadoras({ rows, onEditInfluenciadora, onEditContrato, onNovoContrato, onVerMetricas, onRefresh, selecionados, setSelecionados }) {

  async function handleDeletar(row) {
    if (!confirm(`Remover o contrato de "${row.nome}" com ${row.marca}?`)) return
    await deletarContrato(row.contrato_id)
    onRefresh()
  }

  function toggleSel(id) {
    setSelecionados(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  function toggleTodos() {
    const elegíveis = rows.filter(r => r.situacao === 'Calcular CPM' && r.execucao_webhook !== 'Processando no n8n...')
    const ids = elegíveis.map(r => r.contrato_id)
    const todosSelecionados = ids.every(id => selecionados.includes(id))
    setSelecionados(todosSelecionados ? selecionados.filter(id => !ids.includes(id)) : [...new Set([...selecionados, ...ids])])
  }

  const elegíveisTotal = rows.filter(r => r.situacao === 'Calcular CPM' && r.execucao_webhook !== 'Processando no n8n...')

  if (rows.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-lg">Nenhum resultado encontrado.</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto scrollbar-thin rounded-xl border border-gray-200">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <th className="px-3 py-3 text-left">
              <input type="checkbox"
                checked={elegíveisTotal.length > 0 && elegíveisTotal.every(r => selecionados.includes(r.contrato_id))}
                onChange={toggleTodos}
                className="rounded border-gray-300 text-brand-600"
                title="Selecionar todos elegíveis"
              />
            </th>
            <Th>Influenciadora</Th>
            <Th>Marca</Th>
            <Th>Situação</Th>
            <Th>Contrato</Th>
            <Th>Posts</Th>
            <Th>IG Seguidores</Th>
            <Th>IG Views (média)</Th>
            <Th>IG ER</Th>
            <Th>TT Seguidores</Th>
            <Th>TT Views (média)</Th>
            <Th>TT ER</Th>
            <Th>CPMV Reels</Th>
            <Th>CPMV TikTok</Th>
            <Th>CPM Total</Th>
            <Th>Status API</Th>
            <Th>Ações</Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map(row => (
            <Row key={row.contrato_id} row={row}
              selecionado={selecionados.includes(row.contrato_id)}
              onToggle={() => toggleSel(row.contrato_id)}
              onEditInfluenciadora={() => onEditInfluenciadora(row)}
              onEditContrato={() => onEditContrato(row)}
              onNovoContrato={() => onNovoContrato(row)}
              onVerMetricas={() => onVerMetricas(row)}
              onDeletar={() => handleDeletar(row)}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Row({ row, selecionado, onToggle, onEditInfluenciadora, onEditContrato, onNovoContrato, onVerMetricas, onDeletar }) {
  const kpi = calcularKPIs(row)
  const elegível = row.situacao === 'Calcular CPM' && row.execucao_webhook !== 'Processando no n8n...'
  const processando = row.execucao_webhook === 'Processando no n8n...'

  return (
    <tr className={`hover:bg-gray-50 transition-colors ${selecionado ? 'bg-blue-50' : ''}`}>
      {/* Checkbox */}
      <td className="px-3 py-2">
        {elegível && (
          <input type="checkbox" checked={selecionado} onChange={onToggle}
            className="rounded border-gray-300 text-brand-600" />
        )}
      </td>

      {/* Influenciadora */}
      <td className="px-3 py-2 min-w-[160px]">
        <div className="font-medium text-gray-900">{row.nome}</div>
        <div className="flex gap-2 mt-0.5">
          {row.url_instagram && (
            <a href={row.url_instagram} target="_blank" rel="noopener noreferrer"
              className="text-pink-500 hover:text-pink-700">
              <Instagram size={13} />
            </a>
          )}
          {row.url_tiktok && (
            <a href={row.url_tiktok} target="_blank" rel="noopener noreferrer"
              className="text-gray-700 hover:text-black">
              <Music2 size={13} />
            </a>
          )}
        </div>
      </td>

      {/* Marca */}
      <td className="px-3 py-2 whitespace-nowrap">
        <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full">
          {row.marca}
        </span>
      </td>

      {/* Situação */}
      <td className="px-3 py-2"><StatusBadge status={row.situacao} /></td>

      {/* Contrato */}
      <td className="px-3 py-2 whitespace-nowrap text-right font-medium">
        {row.valor_contrato ? `R$ ${Number(row.valor_contrato).toLocaleString('pt-BR')}` : '—'}
      </td>

      {/* Posts */}
      <td className="px-3 py-2 text-gray-500 text-xs whitespace-nowrap">
        {row.qtd_stories > 0 && <span className="mr-1">{row.qtd_stories}S</span>}
        {row.qtd_reels > 0 && <span className="mr-1">{row.qtd_reels}R</span>}
        {row.qtd_tiktoks > 0 && <span>{row.qtd_tiktoks}T</span>}
        {!row.qtd_stories && !row.qtd_reels && !row.qtd_tiktoks && '—'}
      </td>

      {/* IG */}
      <td className="px-3 py-2 text-right">{fmtNum(row.ig_seguidores) || '—'}</td>
      <td className="px-3 py-2 text-right">{fmtNum(row.ig_media_views) || '—'}</td>
      <td className="px-3 py-2 text-right">{kpi.fIgER}</td>

      {/* TT */}
      <td className="px-3 py-2 text-right">{fmtNum(row.tt_seguidores) || '—'}</td>
      <td className="px-3 py-2 text-right">{fmtNum(row.tt_media_views) || '—'}</td>
      <td className="px-3 py-2 text-right">{kpi.fTtER}</td>

      {/* KPIs */}
      <td className="px-3 py-2 text-right font-medium text-blue-700">{kpi.fIgCPMV}</td>
      <td className="px-3 py-2 text-right font-medium text-blue-700">{kpi.fTtCPMV}</td>
      <td className="px-3 py-2 text-right font-bold text-blue-900">{kpi.fCpmTotal}</td>

      {/* Status API */}
      <td className="px-3 py-2">
        {processando && (
          <span className="inline-flex items-center gap-1 text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
            <RefreshCw size={10} className="animate-spin" /> Processando
          </span>
        )}
      </td>

      {/* Ações */}
      <td className="px-3 py-2">
        <div className="flex items-center gap-1">
          <button onClick={onVerMetricas} title="Ver métricas completas"
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-blue-600 transition-colors">
            <BarChart2 size={14} />
          </button>
          <button onClick={onEditInfluenciadora} title="Editar influenciadora"
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors">
            <Pencil size={14} />
          </button>
          <button onClick={onEditContrato} title="Editar contrato"
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-green-700 transition-colors">
            <Pencil size={14} className="text-green-600" />
          </button>
          <button onClick={onNovoContrato} title="Adicionar contrato em outra marca"
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-purple-700 transition-colors">
            <Plus size={14} className="text-purple-600" />
          </button>
          <button onClick={onDeletar} title="Remover contrato"
            className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors">
            <Trash2 size={14} />
          </button>
        </div>
      </td>
    </tr>
  )
}

function Th({ children }) {
  return (
    <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
      {children}
    </th>
  )
}
