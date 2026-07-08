// Todas as fórmulas que antes eram feitas no Google Sheets

const toNum = (v) => {
  if (v === null || v === undefined || v === 'indisponível' || v === '') return null
  const n = Number(v)
  return isNaN(n) ? null : n
}

const fmt = (v, decimals = 2) => {
  if (v === null || v === Infinity || isNaN(v)) return '—'
  return v.toFixed(decimals)
}

const fmtBRL = (v) => {
  if (v === null || v === Infinity || isNaN(v)) return '—'
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const fmtPct = (v) => {
  if (v === null || v === Infinity || isNaN(v)) return '—'
  return (v * 100).toFixed(2) + '%'
}

export function calcularKPIs(row) {
  const valorContrato = toNum(row.valor_contrato) ?? 0
  const stories      = toNum(row.qtd_stories) ?? 0
  const reels        = toNum(row.qtd_reels) ?? 0
  const tiktoks      = toNum(row.qtd_tiktoks) ?? 0

  const totalPosts   = stories + reels + tiktoks
  const valorUnitario = totalPosts > 0 ? valorContrato / totalPosts : null

  // Instagram
  const igSeguidores    = toNum(row.ig_seguidores)
  const igLikes         = toNum(row.ig_media_likes)
  const igComentarios   = toNum(row.ig_media_comentarios)
  const igViews         = toNum(row.ig_media_views)

  const igEngajamento   = igLikes !== null && igComentarios !== null ? igLikes + igComentarios : null
  const igER            = igEngajamento !== null && igSeguidores ? igEngajamento / igSeguidores : null
  const igCPE           = igEngajamento && valorUnitario ? valorUnitario / igEngajamento : null
  const igCPV           = igViews && valorUnitario ? valorUnitario / igViews : null
  const igCPMV          = igCPV !== null ? igCPV * 1000 : null

  // TikTok
  const ttSeguidores    = toNum(row.tt_seguidores)
  const ttLikes         = toNum(row.tt_media_likes)
  const ttComentarios   = toNum(row.tt_media_comentarios)
  const ttViews         = toNum(row.tt_media_views)

  const ttEngajamento   = ttLikes !== null && ttComentarios !== null ? ttLikes + ttComentarios : null
  const ttER            = ttEngajamento !== null && ttSeguidores ? ttEngajamento / ttSeguidores : null
  const ttCPE           = ttEngajamento && valorUnitario ? valorUnitario / ttEngajamento : null
  const ttCPV           = ttViews && valorUnitario ? valorUnitario / ttViews : null
  const ttCPMV          = ttCPV !== null ? ttCPV * 1000 : null

  // Stories
  const igStoryViews  = toNum(row.ig_story_views)
  const igStoryCPMV   = igStoryViews && valorUnitario ? (valorUnitario / igStoryViews) * 1000 : null

  // CPM Total (média simples dos CPMV disponíveis)
  const cpmvList = [igCPMV, igStoryCPMV, ttCPMV].filter(v => v !== null)
  const cpmTotal = cpmvList.length > 0 ? cpmvList.reduce((a, b) => a + b, 0) / cpmvList.length : null

  return {
    // Valores brutos (para comparações/ordenação)
    valorUnitario,
    igER, igCPE, igCPV, igCPMV,
    igStoryViews, igStoryCPMV,
    ttER, ttCPE, ttCPV, ttCPMV,
    cpmTotal,

    // Valores formatados (para exibição)
    fValorUnitario: fmtBRL(valorUnitario),
    fIgER:       fmtPct(igER),
    fIgCPE:      fmtBRL(igCPE),
    fIgCPV:      igCPV !== null ? 'R$ ' + fmt(igCPV, 3) : '—',
    fIgCPMV:     fmtBRL(igCPMV),
    fIgStoryCPMV: fmtBRL(igStoryCPMV),
    fTtER:       fmtPct(ttER),
    fTtCPE:      fmtBRL(ttCPE),
    fTtCPV:      ttCPV !== null ? 'R$ ' + fmt(ttCPV, 3) : '—',
    fTtCPMV:     fmtBRL(ttCPMV),
    fCpmTotal:   fmtBRL(cpmTotal),
  }
}

export function fmtNum(v) {
  if (v === null || v === undefined || v === 'indisponível') return '—'
  const n = Number(v)
  if (isNaN(n)) return v
  return n.toLocaleString('pt-BR')
}

export { fmtBRL, fmtPct }
