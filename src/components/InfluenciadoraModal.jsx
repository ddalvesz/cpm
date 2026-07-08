import { useState } from 'react'
import Modal from './Modal.jsx'
import { criarInfluenciadora, atualizarInfluenciadora } from '../lib/supabase.js'

const EMPTY = { nome: '', url_instagram: '', url_tiktok: '' }

export default function InfluenciadoraModal({ influenciadora, onClose, onSaved }) {
  const isEdit = Boolean(influenciadora)
  const [form, setForm] = useState(isEdit ? {
    nome: influenciadora.nome ?? '',
    url_instagram: influenciadora.url_instagram ?? '',
    url_tiktok: influenciadora.url_tiktok ?? '',
  } : EMPTY)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState(null)

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))

  async function salvar(e) {
    e.preventDefault()
    setLoading(true)
    setErro(null)
    try {
      if (isEdit) {
        await atualizarInfluenciadora(influenciadora.influenciadora_id, form)
      } else {
        await criarInfluenciadora(form)
      }
      onSaved()
    } catch (err) {
      console.error('Erro ao salvar:', err)
      setErro(err.message || JSON.stringify(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal title={isEdit ? 'Editar Influenciadora' : 'Nova Influenciadora'} onClose={onClose}>
      <form onSubmit={salvar} className="space-y-4">
        <Field label="Nome *" value={form.nome} onChange={set('nome')} required />
        <Field label="Perfil Instagram (URL)" value={form.url_instagram} onChange={set('url_instagram')} placeholder="https://www.instagram.com/usuario/" />
        <Field label="Perfil TikTok (URL)" value={form.url_tiktok} onChange={set('url_tiktok')} placeholder="https://www.tiktok.com/@usuario" />

        {erro && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{erro}</p>}

        <div className="flex gap-3 pt-2">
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

function Field({ label, value, onChange, required, placeholder }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
      />
    </div>
  )
}
