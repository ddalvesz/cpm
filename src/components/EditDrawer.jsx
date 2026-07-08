import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { calcularKPIs, fmtBRL } from '../lib/calculations.js'
import {
  criarInfluenciadora, atualizarInfluenciadora,
  criarContrato, atualizarContrato,
} from '../lib/supabase.js'

const MARCA_TOKENS = {
  Gocase:   { c: '#EA6C1E', soft: '#FEF0E7', dark: '#9A3411' },
  Apice:    { c: '#7C3AED', soft: '#F1EAFE', dark: '#5B21B6' },
  Kokeshi:  { c: '#EC4899', soft: '#FCE7F3', dark: '#9D174D' },
  Lescent:  { c: '#44403C', soft: '#F5F5F4', dark: '#1C1917' },
  Barbours: { c: '#BE185D', soft: '#FCE4EC', dark: '#831843' },
  Rituária: { c: '#16A34A', soft: '#DCFCE7', dark: '#166534' },
}

const NICHOS = ['Lifestyle', 'Moda', 'Beleza', 'Fitness']
const TAMANHOS = ['Micro', 'Macro', 'Campanha', 'Star']

const STATUS_MAP = {
  'Em análise':   { bg: '#FEF9C3', fg: '#854D0E', border: '#FDE68A', dot: '#EAB308' },
  'Calcular CPM': { bg: '#DBEAFE', fg: '#1E40AF', border: '#93C5FD', dot: '#3B82F6' },
  'Aprovada':     { bg: '#DCFCE7', fg: '#15803D', border: '#86EFAC', dot: '#22C55E' },
  'Reprovada':    { bg: '#FEE2E2', fg: '#991B1B', border: '#FCA5A5', dot: '#EF4444' },
}

// ── Backdrop com portal ─────────────────────────────────────────────────────
function Backdrop({ onClose, children }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const node = (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(12,10,9,.45)', zIndex: 9999,
        display: 'flex', justifyContent: 'flex-end', alignItems: 'stretch',
        animation: 'drawerFadeIn .18s ease-out',
        fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif'
      }}
    >
      <style>{`
        @keyframes drawerFadeIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes drawerSlideIn { from { transform: translateX(100%) } to { transform: none } }
      `}</style>
      <div onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  )

  return createPortal(node, document.body)
}

// ── Field wrapper ───────────────────────────────────────────────────────────
function Field({ label, hint, children }) {
  return (
    <div>
      <label style={{ fontSize: 11, fontWeight: 600, color: '#52525B', letterSpacing: '0.02em', display: 'block', marginBottom: 6 }}>
        {label}
      </label>
      {children}
      {hint && <div style={{ fontSize: 10.5, color: '#A8A29E', marginTop: 4 }}>{hint}</div>}
    </div>
  )
}

function TextInput({ value, onChange, placeholder, prefix, type = 'text', required }) {
  const inputStyle = {
    width: '100%', padding: prefix ? '9px 12px 9px 28px' : '9px 12px',
    border: '1px solid #E7E5E4', borderRadius: 8,
    fontSize: 13, outline: 'none', background: '#FFFFFF', color: '#0C0A09',
    fontFamily: 'inherit', boxSizing: 'border-box',
  }
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      {prefix && (
        <span style={{ position: 'absolute', left: 11, fontSize: 12, color: '#A8A29E', fontWeight: 500 }}>
          {prefix}
        </span>
      )}
      <input
        type={type}
        value={value ?? ''}
        required={required}
        onChange={e => onChange(type === 'number'
          ? e.target.value === '' ? null : Number(e.target.value)
          : e.target.value
        )}
        placeholder={placeholder}
        style={inputStyle}
        onFocus={e => { e.target.style.borderColor = '#0C0A09'; e.target.style.boxShadow = '0 0 0 3px rgba(12,10,9,.06)' }}
        onBlur={e => { e.target.style.borderColor = '#E7E5E4'; e.target.style.boxShadow = 'none' }}
      />
    </div>
  )
}

function NichoField({ value, onChange }) {
  const isOutro = value && !NICHOS.includes(value)
  const [outroMode, setOutroMode] = useState(isOutro)

  function pillStyle(active) {
    return {
      padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600,
      background: active ? '#0C0A09' : '#FFFFFF',
      color: active ? '#FFFFFF' : '#52525B',
      border: `1px solid ${active ? '#0C0A09' : '#E7E5E4'}`,
      cursor: 'pointer', fontFamily: 'inherit'
    }
  }

  return (
    <Field label="Nicho">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {NICHOS.map(n => {
          const on = !outroMode && value === n
          return (
            <button key={n} type="button" onClick={() => { setOutroMode(false); onChange(n) }} style={pillStyle(on)}>
              {n}
            </button>
          )
        })}
        <button type="button" onClick={() => { setOutroMode(true); onChange(isOutro ? value : '') }} style={pillStyle(outroMode)}>
          + Outro
        </button>
      </div>
      {outroMode && (
        <div style={{ marginTop: 8 }}>
          <TextInput value={isOutro ? value : ''} onChange={onChange} placeholder="Digite o nicho personalizado" />
        </div>
      )}
    </Field>
  )
}

function PostCounter({ label, tint, textColor, value, onChange }) {
  const v = value ?? 0
  const btnStyle = {
    width: 26, height: 26, borderRadius: 999,
    background: textColor === '#FFFFFF' ? 'rgba(255,255,255,.16)' : 'rgba(12,10,9,.06)',
    color: textColor, border: 'none', fontSize: 14, fontWeight: 700,
    cursor: 'pointer', fontFamily: 'inherit', display: 'grid', placeItems: 'center'
  }
  return (
    <div style={{ background: tint, borderRadius: 10, padding: '10px 12px', color: textColor }}>
      <div style={{ fontSize: 10, fontWeight: 700, opacity: .7, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
        <button type="button" onClick={() => onChange(Math.max(0, v - 1))} style={btnStyle}>−</button>
        <span style={{ fontSize: 18, fontWeight: 700, fontFeatureSettings: '"tnum"', letterSpacing: '-0.02em', minWidth: 24, textAlign: 'center' }}>{v}</span>
        <button type="button" onClick={() => onChange(v + 1)} style={btnStyle}>+</button>
      </div>
    </div>
  )
}

function TamanhoField({ value, onChange }) {
  return (
    <Field label="Tamanho">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {TAMANHOS.map(t => {
          const on = value === t
          return (
            <button key={t} type="button" onClick={() => onChange(on ? '' : t)} style={{
              padding: '6px 16px', borderRadius: 999, fontSize: 12, fontWeight: 600,
              background: on ? '#0C0A09' : '#FFFFFF',
              color: on ? '#FFFFFF' : '#52525B',
              border: `1px solid ${on ? '#0C0A09' : '#E7E5E4'}`,
              cursor: 'pointer', fontFamily: 'inherit'
            }}>
              {t}
            </button>
          )
        })}
      </div>
    </Field>
  )
}

function tabBtn(active) {
  return {
    padding: '7px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600,
    background: active ? '#FFFFFF' : 'transparent',
    color: active ? '#0C0A09' : '#78716C',
    border: 'none', cursor: 'pointer', fontFamily: 'inherit',
    boxShadow: active ? '0 1px 3px rgba(0,0,0,.06)' : 'none',
    display: 'inline-flex', alignItems: 'center'
  }
}

// ── EDIT DRAWER ─────────────────────────────────────────────────────────────
// mode: 'new' | 'edit-influ' | 'edit-contrato'
// row: a view row from Supabase (or null for new)
export default function EditDrawer({ mode, row, onClose, onSaved }) {
  const isNew = mode === 'new'
  const isEditContrato = mode === 'edit-contrato'

  const [form, setForm] = useState(() => ({
    nome:            row?.nome ?? '',
    url_instagram:   row?.url_instagram ?? '',
    url_tiktok:      row?.url_tiktok ?? '',
    nicho:           row?.nicho ?? '',
    tamanho:         row?.tamanho ?? '',
    marca:           row?.marca ?? 'Gocase',
    situacao:        row?.situacao ?? 'Em análise',
    valor_contrato:  row?.valor_contrato ?? null,
    qtd_stories:     row?.qtd_stories ?? 0,
    qtd_reels:       row?.qtd_reels ?? 0,
    qtd_tiktoks:     row?.qtd_tiktoks ?? 0,
    ig_story_views:  row?.ig_story_views ?? null,
    // métricas passadas para preview (não editáveis aqui)
    ig_seguidores:   row?.ig_seguidores ?? null,
    ig_media_views:  row?.ig_media_views ?? null,
    ig_media_likes:  row?.ig_media_likes ?? null,
    ig_media_comentarios: row?.ig_media_comentarios ?? null,
    tt_seguidores:   row?.tt_seguidores ?? null,
    tt_media_views:  row?.tt_media_views ?? null,
    tt_media_likes:  row?.tt_media_likes ?? null,
    tt_media_comentarios: row?.tt_media_comentarios ?? null,
  }))

  const [section, setSection] = useState(isEditContrato ? 'contrato' : 'pessoais')
  const [includeContrato, setIncludeContrato] = useState(!isNew)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState(null)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const m = MARCA_TOKENS[form.marca] ?? MARCA_TOKENS.Gocase

  const preview = useMemo(() => calcularKPIs(form), [form])

  const titulo = isNew ? 'Nova influenciadora' : isEditContrato ? 'Editar contrato' : 'Editar influenciadora'
  const subtitulo = isNew
    ? 'Cadastre dados pessoais e, opcionalmente, já inclua o contrato.'
    : isEditContrato
      ? `Atualize valores e situação do contrato de ${form.nome || '—'}.`
      : `Atualize redes, nicho e marca de ${form.nome || '—'}.`

  const initials = (form.nome || '+')
    .split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '+'

  async function handleSave() {
    setLoading(true)
    setErro(null)
    try {
      if (isNew) {
        const influ = await criarInfluenciadora({
          nome: form.nome,
          url_instagram: form.url_instagram || null,
          url_tiktok: form.url_tiktok || null,
          tamanho: form.tamanho || null,
          ig_story_views: form.ig_story_views || null,
        })
        if (includeContrato) {
          await criarContrato({
            influenciadora_id: influ.id,
            marca: form.marca,
            nicho: form.nicho || null,
            valor_contrato: form.valor_contrato ?? 0,
            qtd_stories: form.qtd_stories ?? 0,
            qtd_reels: form.qtd_reels ?? 0,
            qtd_tiktoks: form.qtd_tiktoks ?? 0,
            situacao: form.situacao,
          })
        }
      } else if (isEditContrato) {
        await atualizarContrato(row.contrato_id, {
          marca: form.marca,
          nicho: form.nicho || null,
          valor_contrato: form.valor_contrato ?? 0,
          qtd_stories: form.qtd_stories ?? 0,
          qtd_reels: form.qtd_reels ?? 0,
          qtd_tiktoks: form.qtd_tiktoks ?? 0,
          situacao: form.situacao,
        })
        const inflChanged = (form.tamanho || null) !== (row?.tamanho || null)
          || (form.ig_story_views || null) !== (row?.ig_story_views || null)
        if (inflChanged) {
          await atualizarInfluenciadora(row.influenciadora_id, {
            tamanho: form.tamanho || null,
            ig_story_views: form.ig_story_views || null,
          })
        }
      } else {
        await atualizarInfluenciadora(row.influenciadora_id, {
          nome: form.nome,
          url_instagram: form.url_instagram || null,
          url_tiktok: form.url_tiktok || null,
          tamanho: form.tamanho || null,
          ig_story_views: form.ig_story_views || null,
        })
      }
      onSaved()
    } catch (err) {
      setErro(err.message || JSON.stringify(err))
    } finally {
      setLoading(false)
    }
  }

  const showSaveBtn = !isNew || section === 'contrato' || !includeContrato
  const showNextBtn = isNew && section === 'pessoais' && includeContrato

  return (
    <Backdrop onClose={onClose}>
      <aside style={{
        width: 520, maxWidth: '100vw', height: '100vh', background: '#FAFAF7',
        display: 'flex', flexDirection: 'column',
        animation: 'drawerSlideIn .22s cubic-bezier(.2,.7,.2,1)',
        boxShadow: '-24px 0 60px rgba(0,0,0,.18)'
      }}>

        {/* Header */}
        <header style={{ padding: '20px 28px 16px', borderBottom: '1px solid #E7E5E4', background: '#FFFFFF' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 999, background: m.soft,
              display: 'grid', placeItems: 'center', color: m.dark, fontWeight: 700, fontSize: 12,
              border: `1px solid ${m.c}28`, flexShrink: 0
            }}>
              {initials}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#A8A29E', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                {isNew ? 'Cadastro' : 'Edição'}
              </div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#0C0A09', letterSpacing: '-0.02em', margin: '2px 0 0' }}>
                {titulo}
              </h2>
            </div>
            <button onClick={onClose} style={{
              width: 32, height: 32, borderRadius: 999, border: '1px solid #E7E5E4',
              background: '#FFFFFF', cursor: 'pointer', fontSize: 14, color: '#52525B',
              fontFamily: 'inherit', display: 'grid', placeItems: 'center'
            }}>✕</button>
          </div>
          <p style={{ fontSize: 12, color: '#78716C', margin: '10px 0 0', lineHeight: 1.5 }}>{subtitulo}</p>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 4, marginTop: 16, background: '#F4F4F5', padding: 3, borderRadius: 10, width: 'fit-content' }}>
            <button onClick={() => setSection('pessoais')} style={tabBtn(section === 'pessoais')}>
              <span style={{ width: 6, height: 6, borderRadius: 999, background: section === 'pessoais' ? '#0C0A09' : '#A8A29E', display: 'inline-block', marginRight: 7 }} />
              Dados do influenciador
            </button>
            <button
              onClick={() => setSection('contrato')}
              style={tabBtn(section === 'contrato')}
              disabled={isNew && !includeContrato}
            >
              <span style={{ width: 6, height: 6, borderRadius: 999, background: section === 'contrato' ? '#0C0A09' : '#A8A29E', display: 'inline-block', marginRight: 7 }} />
              Contrato
              {isNew && !includeContrato && (
                <span style={{ fontSize: 10, color: '#A8A29E', fontWeight: 500, marginLeft: 6 }}>(opcional)</span>
              )}
            </button>
          </div>
        </header>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '22px 28px 24px' }}>
          {section === 'pessoais' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <Field label="Nome completo">
                <TextInput value={form.nome} onChange={v => set('nome', v)} placeholder="Ex.: Maria Silva" required />
              </Field>

              <Field label="URL do Instagram" hint="Certifique-se que não tem nada depois do nome de usuário">
                <TextInput
                  value={form.url_instagram}
                  onChange={v => set('url_instagram', v)}
                  prefix="🔗"
                  placeholder="https://instagram.com/usuario"
                />
              </Field>

              <Field label="URL do TikTok" hint={'Certifique-se que não tem "?lang=pt-BR" depois do nome de usuário'}>
                <TextInput
                  value={form.url_tiktok}
                  onChange={v => set('url_tiktok', v)}
                  prefix="🔗"
                  placeholder="https://tiktok.com/@usuario"
                />
              </Field>

              <NichoField value={form.nicho} onChange={v => set('nicho', v)} />
              <TamanhoField value={form.tamanho} onChange={v => set('tamanho', v)} />

              <Field label="Views de stories (média)" hint="Opcional — inclui stories no cálculo do CPM">
                <TextInput type="number" value={form.ig_story_views} onChange={v => set('ig_story_views', v)} placeholder="Ex.: 50000" />
              </Field>

              {/* Marca — apenas para criação ou se edit-contrato mostrar o campo */}
              {(isNew || isEditContrato) && (
                <Field label="Marca">
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {Object.keys(MARCA_TOKENS).map(mk => {
                      const mm = MARCA_TOKENS[mk]
                      const on = form.marca === mk
                      return (
                        <button key={mk} type="button" onClick={() => set('marca', mk)} style={{
                          padding: '12px 10px', borderRadius: 10,
                          background: on ? mm.soft : '#FFFFFF',
                          border: `1px solid ${on ? mm.c : '#E7E5E4'}`,
                          cursor: 'pointer', fontFamily: 'inherit',
                          display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6,
                          transition: 'all .12s'
                        }}>
                          <span style={{ width: 10, height: 10, borderRadius: 3, background: mm.c, boxShadow: on ? `0 0 0 3px ${mm.c}30` : 'none' }} />
                          <span style={{ fontSize: 12, fontWeight: 700, color: on ? mm.dark : '#0C0A09' }}>{mk}</span>
                        </button>
                      )
                    })}
                  </div>
                </Field>
              )}

              {isNew && (
                <label style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px',
                  background: includeContrato ? '#0C0A09' : '#FFFFFF',
                  color: includeContrato ? '#FAFAF7' : '#0C0A09',
                  border: `1px solid ${includeContrato ? '#0C0A09' : '#E7E5E4'}`,
                  borderRadius: 10, cursor: 'pointer', marginTop: 4
                }}>
                  <input
                    type="checkbox"
                    checked={includeContrato}
                    onChange={e => setIncludeContrato(e.target.checked)}
                    style={{ width: 16, height: 16 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>Já incluir contrato agora</div>
                    <div style={{ fontSize: 11, opacity: .7, marginTop: 2 }}>
                      Você também pode cadastrar só os dados pessoais e adicionar o contrato depois.
                    </div>
                  </div>
                </label>
              )}
            </div>
          ) : (
            /* Aba Contrato */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Preview CPM ao vivo */}
              <div style={{
                background: '#0C0A09', color: '#FAFAF7', borderRadius: 12, padding: '16px 18px',
                display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14,
                position: 'relative', overflow: 'hidden'
              }}>
                <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at top right, ${m.c}24, transparent 60%)`, pointerEvents: 'none' }} />
                <div style={{ position: 'relative' }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: 'rgba(255,255,255,.5)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>CPM Reels</div>
                  <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4, fontFeatureSettings: '"tnum"', letterSpacing: '-0.02em' }}>{preview.fIgCPMV}</div>
                </div>
                <div style={{ position: 'relative' }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: 'rgba(255,255,255,.5)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>CPM TikTok</div>
                  <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4, fontFeatureSettings: '"tnum"', letterSpacing: '-0.02em' }}>{preview.fTtCPMV}</div>
                </div>
                <div style={{ position: 'relative', borderLeft: '1px solid rgba(255,255,255,.14)', paddingLeft: 14 }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: m.c, letterSpacing: '0.1em', textTransform: 'uppercase' }}>CPM Total</div>
                  <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4, fontFeatureSettings: '"tnum"', letterSpacing: '-0.03em' }}>{preview.fCpmTotal}</div>
                </div>
              </div>
              <div style={{ fontSize: 10.5, color: '#A8A29E', marginTop: -8 }}>
                Preview atualiza ao editar valor ou quantidade de posts.
              </div>

              <Field label="Valor do contrato" hint="Total acordado com a influenciadora">
                <TextInput type="number" value={form.valor_contrato} onChange={v => set('valor_contrato', v)} prefix="R$" placeholder="0" />
              </Field>

              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#52525B', letterSpacing: '0.02em', display: 'block', marginBottom: 6 }}>Quantidade de posts</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                  <PostCounter label="Stories" tint="#F4F4F5" textColor="#0C0A09" value={form.qtd_stories} onChange={v => set('qtd_stories', v)} />
                  <PostCounter label="Reels" tint="#FCE7F3" textColor="#9D174D" value={form.qtd_reels} onChange={v => set('qtd_reels', v)} />
                  <PostCounter label="TikToks" tint="#1F2937" textColor="#FFFFFF" value={form.qtd_tiktoks} onChange={v => set('qtd_tiktoks', v)} />
                </div>
              </div>

              <Field label="Situação">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                  {Object.entries(STATUS_MAP).map(([s, sm]) => {
                    const on = form.situacao === s
                    return (
                      <button key={s} type="button" onClick={() => set('situacao', s)} style={{
                        padding: '9px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600,
                        background: on ? sm.bg : '#FFFFFF',
                        color: on ? sm.fg : '#52525B',
                        border: `1px solid ${on ? sm.border : '#E7E5E4'}`,
                        cursor: 'pointer', fontFamily: 'inherit',
                        display: 'inline-flex', alignItems: 'center', gap: 7
                      }}>
                        <span style={{ width: 7, height: 7, borderRadius: 999, background: sm.dot }} />
                        {s}
                      </button>
                    )
                  })}
                </div>
              </Field>

              {erro && (
                <div style={{ padding: '10px 12px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 8, color: '#991B1B', fontSize: 12 }}>
                  {erro}
                </div>
              )}
            </div>
          )}

          {section === 'pessoais' && erro && (
            <div style={{ marginTop: 12, padding: '10px 12px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 8, color: '#991B1B', fontSize: 12 }}>
              {erro}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer style={{
          padding: '14px 28px', borderTop: '1px solid #E7E5E4', background: '#FFFFFF',
          display: 'flex', alignItems: 'center', gap: 10
        }}>
          {showNextBtn && (
            <button onClick={() => setSection('contrato')} style={{
              padding: '10px 18px', background: '#0C0A09', color: '#FFFFFF', border: 'none',
              borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit'
            }}>
              Próximo: Contrato →
            </button>
          )}
          {showSaveBtn && (
            <button onClick={handleSave} disabled={loading} style={{
              padding: '10px 18px', background: '#0C0A09', color: '#FFFFFF', border: 'none',
              borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
              opacity: loading ? .5 : 1
            }}>
              {loading ? 'Salvando...' : isNew ? 'Criar influenciadora' : 'Salvar alterações'}
            </button>
          )}
          <button onClick={onClose} style={{
            padding: '10px 16px', background: '#FFFFFF', color: '#404040',
            border: '1px solid #E7E5E4', borderRadius: 999,
            fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit'
          }}>Cancelar</button>
        </footer>
      </aside>
    </Backdrop>
  )
}
