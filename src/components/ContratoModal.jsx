import { useState } from 'react'
import Modal from './Modal.jsx'
import { criarContrato, atualizarContrato } from '../lib/supabase.js'

const MARCAS = ['Gocase', 'Apice', 'Kokeshi', 'Lescent']
const SITUACOES = ['Em análise', 'Calcular CPM', 'Aprovada', '-']

const EMPTY = {
  marca: 'Gocase', nicho: '', valor_contrato: '',
  qtd_stories: '', qtd_reels: '', qtd_tiktoks: '',
  situacao: 'Em análise', ig_media_stories: '', observacao: '',
}

export default function ContratoModal({ contrato, influenciadoraId, onClose, onSaved }) {
  const isEdit = Boolean(contrato)
  const [form, setForm] = useState(isEdit ? {
    marca:            contrato.marca ?? 'Gocase',
    nicho:            contrato.nicho ?? '',
    valor_contrato:   contrato.valor_contrato ?? '',
    qtd_stories:      contrato.qtd_stories ?? '',
    qtd_reels:        contrato.qtd_reels ?? '',
    qtd_tiktoks:      contrato.qtd_tiktoks ?? '',
    situacao:         contrato.situacao ?? 'Em análise',
    ig_media_stories: contrato.ig_media_stories ?? '',
    observacao:       contrato.observacao ?? '',
  } : EMPTY)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState(null)

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))

  async function salvar(e) {
    e.preventDefault()
    setLoading(true)
    setErro(null)
    try {
      const payload = {
        ...form,
        valor_contrato:   form.valor_contrato   !== '' ? Number(form.valor_contrato)   : 0,
        qtd_stories:      form.qtd_stories      !== '' ? Number(form.qtd_stories)      : 0,
        qtd_reels:        form.qtd_reels        !== '' ? Number(form.qtd_reels)        : 0,
        qtd_tiktoks:      form.qtd_tiktoks      !== '' ? Number(form.qtd_tiktoks)      : 0,
        ig_media_stories: form.ig_media_stories !== '' ? Number(form.ig_media_stories) : null,
      }
      if (isEdit) {
        await atualizarContrato(contrato.contrato_id, payload)
      } else {
        await criarContrato({ ...payload, influenciadora_id: influenciadoraId })
      }
      onSaved()
    } catch (err) {
      setErro(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal title={isEdit ? 'Editar Contrato' : 'Novo Contrato'} onClose={onClose} wide>
      <form onSubmit={salvar} className="space-y-5">
        {/* Marca e Nicho */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Marca *</label>
            <select value={form.marca} onChange={set('marca')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500">
              {MARCAS.map(m => <option key={m}>{m}</option>)}
            </select>
          </div>
          <Field label="Nicho" value={form.nicho} onChange={set('nicho')} placeholder="ex: Lifestyle, Moda..." />
        </div>

        {/* Valor e Situação */}
        <div className="grid grid-cols-2 gap-4">
          <Field label="Valor do Contrato (R$)" value={form.valor_contrato} onChange={set('valor_contrato')} type="number" placeholder="0,00" />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Situação</label>
            <select value={form.situacao} onChange={set('situacao')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500">
              {SITUACOES.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {/* Qtd de posts */}
        <div>
          <p className="text-sm font-medium text-gray-700 mb-2">Quantidade de posts no contrato</p>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Stories" value={form.qtd_stories} onChange={set('qtd_stories')} type="number" placeholder="0" />
            <Field label="Reels" value={form.qtd_reels} onChange={set('qtd_reels')} type="number" placeholder="0" />
            <Field label="TikToks" value={form.qtd_tiktoks} onChange={set('qtd_tiktoks')} type="number" placeholder="0" />
          </div>
        </div>

        {/* Média stories (manual) */}
        <Field label="Média de Stories (manual, opcional)" value={form.ig_media_stories} onChange={set('ig_media_stories')} type="number" placeholder="ex: 50000" />

        {/* Observação */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Observação</label>
          <textarea rows={2} value={form.observacao} onChange={set('observacao')}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
            placeholder="Anotações sobre este contrato..." />
        </div>

        {erro && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{erro}</p>}

        <div className="flex gap-3 pt-1">
          <button type="button" onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
            Cancelar
          </button>
          <button type="submit" disabled={loading}
            className="flex-1 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors disabled:opacity-50">
            {loading ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Field({ label, value, onChange, type = 'text', placeholder, required }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input type={type}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
        value={value} onChange={onChange} required={required} placeholder={placeholder}
      />
    </div>
  )
}
