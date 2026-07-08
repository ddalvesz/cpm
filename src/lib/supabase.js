import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não configuradas no .env')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// ── Influenciadoras ────────────────────────────────────────────────────────────

export async function buscarTodasInfluenciadoras() {
  const { data, error } = await supabase
    .from('view_contratos_completo')
    .select('*')
    .order('nome')
  if (error) throw error
  return data
}

export async function criarInfluenciadora(payload) {
  const { data, error } = await supabase
    .from('influenciadoras')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function atualizarInfluenciadora(id, payload) {
  const { data, error } = await supabase
    .from('influenciadoras')
    .update(payload)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

// ── Contratos ──────────────────────────────────────────────────────────────────

export async function criarContrato(payload) {
  const { data, error } = await supabase
    .from('contratos')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function atualizarContrato(id, payload) {
  const { data, error } = await supabase
    .from('contratos')
    .update(payload)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deletarContrato(id) {
  const { error } = await supabase
    .from('contratos')
    .delete()
    .eq('id', id)
  if (error) throw error
}

export async function atualizarSituacaoContrato(id, situacao) {
  const { error } = await supabase
    .from('contratos')
    .update({ situacao })
    .eq('id', id)
  if (error) throw error
}

export async function deletarInfluenciadora(influenciadoraId) {
  // Remove contratos primeiro (caso não haja CASCADE no banco)
  const { error: errC } = await supabase
    .from('contratos')
    .delete()
    .eq('influenciadora_id', influenciadoraId)
  if (errC) throw errC

  const { error } = await supabase
    .from('influenciadoras')
    .delete()
    .eq('id', influenciadoraId)
  if (error) throw error
}

// ── Webhook n8n ────────────────────────────────────────────────────────────────

export async function dispararCalculoCPM(contratos) {
  // Monta o lote no mesmo formato que o App Script enviava
  const lote = contratos.map((c, idx) => ({
    row: idx + 2, // compatibilidade histórica (não usado para gravação)
    contrato_id: c.contrato_id,
    influenciadora_id: c.influenciadora_id,
    colunaB: c.url_instagram || '',
    colunaC: c.url_tiktok || '',
    timestamp: new Date().toISOString(),
  }))

  const res = await fetch('/api/calcular-cpm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lote }),
  })

  if (!res.ok) {
    const msg = await res.text()
    throw new Error(`Cálculo de CPM retornou erro ${res.status}: ${msg}`)
  }

  // Marca os contratos como "Processando no n8n..."
  const ids = contratos.map(c => c.contrato_id)
  const { error } = await supabase
    .from('contratos')
    .update({ execucao_webhook: 'Processando no n8n...' })
    .in('id', ids)
  if (error) throw error
}
