export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api/calcular-cpm' && request.method === 'POST') {
      try {
        return await handleCalcularCPM(request, env)
      } catch (err) {
        console.error('calcular-cpm falhou:', err)
        return Response.json({ error: String(err?.message || err) }, { status: 500 })
      }
    }
    return new Response('not found', { status: 404 })
  },
}

async function handleCalcularCPM(request, env) {
  const { lote } = await request.json()
  if (!Array.isArray(lote) || lote.length === 0) {
    return Response.json({ error: 'lote vazio ou inválido' }, { status: 400 })
  }

  const [videosTikTok, seguidoresInsta] = await Promise.all([
    scrapeTikTokBulk(lote, env),
    scrapeInstagramBulk(lote, env),
  ])

  const itensPreparados = lote.map((item) => ({
    ...item,
    usernameIG: extrairUsernameIG(item.colunaB),
  }))

  const resultados = []
  for (const item of itensPreparados) {
    let reels = []
    if (item.usernameIG) {
      try {
        const seguidorMatch = seguidoresInsta.find((p) => p.username === item.usernameIG)
        const rawReels = await buscarReelsRapidAPI(item, seguidorMatch, env)
        reels = limparReels(rawReels)
      } catch (err) {
        console.error(`RapidAPI reels falhou para ${item.usernameIG}:`, err)
      }
    }
    resultados.push(calcularMetricas(item, reels, seguidoresInsta, videosTikTok))
  }

  await Promise.all(
    resultados.map(async (r) => {
      await patchSupabase(env, 'influenciadoras', r.influenciadora_id, {
        ig_seguidores: r.IG_Seguidores,
        ig_media_likes: r.IG_Media_Likes === 'indisponível' ? null : r.IG_Media_Likes,
        ig_media_comentarios: r.IG_Media_Comentarios,
        ig_media_views: r.IG_Media_Reels_Views,
        ig_qtd_reels_30d: r.IG_Qtd_Reels_30dias,
        tt_seguidores: r.TT_Seguidores,
        tt_media_likes: r.TT_Media_Likes === 'indisponível' ? null : r.TT_Media_Likes,
        tt_media_comentarios: r.TT_Media_Comentarios,
        tt_media_views: r.TT_Media_Reels_Views,
        tt_qtd_videos_30d: r.TT_Qtd_Videos_30dias,
        metricas_atualizadas_em: new Date().toISOString(),
      })
      await patchSupabase(env, 'contratos', r.contrato_id, { execucao_webhook: '', situacao: 'Em análise' })
    }),
  )

  return Response.json({ ok: true, processados: resultados.length })
}

// ── Scraping em lote (Apify) ─────────────────────────────────────────────────

async function scrapeTikTokBulk(lote, env) {
  const profiles = lote.map((i) => i.colunaC).filter((u) => u && u.trim() !== '')
  if (profiles.length === 0) return []
  try {
    const res = await fetch(
      `https://api.apify.com/v2/acts/clockworks~tiktok-scraper/run-sync-get-dataset-items?token=${env.APIFY_TOKEN}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commentsPerPost: 0,
          excludePinnedPosts: true,
          maxFollowersPerProfile: 0,
          maxFollowingPerProfile: 0,
          maxRepliesPerComment: 0,
          profileScrapeSections: ['videos'],
          profileSorting: 'latest',
          profiles,
          proxyCountryCode: 'None',
          resultsPerPage: 10,
          scrapeRelatedVideos: false,
          shouldDownloadAvatars: false,
          shouldDownloadCovers: false,
          shouldDownloadMusicCovers: false,
          shouldDownloadSlideshowImages: false,
          shouldDownloadVideos: false,
          searchSection: '',
          maxProfilesPerQuery: 10,
          searchSorting: '0',
          searchDatePosted: '0',
          downloadSubtitlesOptions: 'NEVER_DOWNLOAD_SUBTITLES',
        }),
      },
    )
    if (!res.ok) throw new Error(`Apify TikTok retornou ${res.status}: ${await res.text()}`)
    return await res.json()
  } catch (err) {
    console.error('scrapeTikTokBulk falhou:', err)
    return []
  }
}

async function scrapeInstagramBulk(lote, env) {
  const directUrls = lote.map((i) => i.colunaB).filter((u) => u && u.trim() !== '')
  if (directUrls.length === 0) return []
  try {
    const res = await fetch(
      `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${env.APIFY_TOKEN}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addParentData: false,
          directUrls,
          onlyPostsNewerThan: '90 days',
          resultsLimit: 20,
          resultsType: 'details',
          searchLimit: 20,
          searchType: 'hashtag',
        }),
      },
    )
    if (!res.ok) throw new Error(`Apify Instagram retornou ${res.status}: ${await res.text()}`)
    return await res.json()
  } catch (err) {
    console.error('scrapeInstagramBulk falhou:', err)
    return []
  }
}

// ── Reels individuais (RapidAPI) ─────────────────────────────────────────────

async function buscarReelsRapidAPI(item, seguidorMatch, env) {
  const res = await fetch('https://instagram120.p.rapidapi.com/api/instagram/reels', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-rapidapi-host': 'instagram120.p.rapidapi.com',
      'x-rapidapi-key': env.RAPIDAPI_KEY,
    },
    body: JSON.stringify({
      username: item.usernameIG,
      maxId: '',
      pass_row: item.row,
      pass_ig_seguidores: seguidorMatch?.followersCount || 0,
    }),
  })
  if (!res.ok) throw new Error(`RapidAPI retornou ${res.status}: ${await res.text()}`)
  return await res.json()
}

// ── Extração de usernames ────────────────────────────────────────────────────

function extrairUsernameIG(colunaB) {
  if (!colunaB || typeof colunaB !== 'string') return ''
  const match = colunaB.match(/instagram\.com\/([A-Za-z0-9_.]+)/)
  if (match && match[1]) return match[1]
  const cleanUrl = colunaB.trim().split('?')[0]
  return (
    cleanUrl
      .split('/')
      .filter((p) => p)
      .pop()
      ?.replace('@', '') || ''
  )
}

function extrairUsernameTT(colunaC) {
  try {
    const urlObj = new URL(colunaC.trim())
    return (
      urlObj.pathname
        .split('/')
        .filter((p) => p)
        .shift()
        ?.replace('@', '') || ''
    )
  } catch (e) {
    return (
      colunaC
        .split('/')
        .filter((p) => p)
        .pop()
        ?.replace('@', '') || ''
    )
  }
}

// ── Limpeza dos reels (portado do node "Limpador de Reels") ─────────────────

function getVal(obj, paths) {
  for (const path of paths) {
    let current = obj
    let valid = true
    for (const k of path.split('.')) {
      if (current && current[k] !== undefined && current[k] !== null) {
        current = current[k]
      } else {
        valid = false
        break
      }
    }
    if (valid) return current
  }
  return null
}

function findTimestampMs(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 3) return null

  const exactKeys = ['taken_at', 'taken_at_timestamp', 'timestamp', 'device_timestamp', 'created_at', 'date']
  for (const k of exactKeys) {
    if (obj[k] !== undefined && obj[k] !== null) {
      const v = obj[k]
      if (typeof v === 'number') {
        if (v > 1000000000 && v < 3000000000) return v * 1000
        if (v > 1000000000000 && v < 3000000000000) return v
      }
      if (typeof v === 'string') {
        if (/^\d{10}$/.test(v)) return Number(v) * 1000
        if (/^\d{13}$/.test(v)) return Number(v)
        const parsed = new Date(v).getTime()
        if (!isNaN(parsed) && parsed > 1000000000000) return parsed
      }
    }
  }

  if (depth === 0) {
    const pk = obj.pk || (obj.id ? String(obj.id).split('_')[0] : null)
    if (pk) {
      try {
        const bigId = BigInt(pk)
        let ts = Number(bigId >> 22n) + 1314220021242
        if (ts > Date.now() + 86400000) {
          ts = Number(bigId >> 23n) + 1314220021242
        }
        if (ts > 1000000000000 && ts <= Date.now() + 86400000) {
          return ts
        }
      } catch (e) {
        // ignore
      }
    }
  }

  for (const k in obj) {
    if (k.includes('music') || k.includes('audio') || k.includes('sound') || k === 'user' || k === 'owner') continue
    const v = obj[k]
    if (typeof v === 'number') {
      if (k.includes('time') || k.includes('date') || k.includes('taken') || k.includes('created')) {
        if (v > 1000000000 && v < 3000000000) return v * 1000
        if (v > 1000000000000 && v < 3000000000000) return v
      }
    } else if (typeof v === 'object') {
      const found = findTimestampMs(v, depth + 1)
      if (found) return found
    }
  }
  return null
}

function limparReels(rawData) {
  let listaReels = []
  if (Array.isArray(rawData)) {
    listaReels = rawData
  } else if (rawData?.result?.edges) {
    listaReels = rawData.result.edges.map((e) => e.node?.media || e.node || e).filter((n) => n)
  } else if (rawData?.data?.items) {
    listaReels = rawData.data.items
  } else if (rawData?.items) {
    listaReels = rawData.items
  } else if (rawData?.data && Array.isArray(rawData.data)) {
    listaReels = rawData.data
  }

  return listaReels
    .map((r) => {
      if (!r) return null
      const is_pinned = getVal(r, ['is_pinned', 'isPinned', 'node.is_pinned', 'media.is_pinned']) === true
      const likes = getVal(r, [
        'like_count',
        'likeCount',
        'edge_media_preview_like.count',
        'node.edge_media_preview_like.count',
        'media.like_count',
      ])
      const views = getVal(r, [
        'play_count',
        'playCount',
        'view_count',
        'viewCount',
        'video_view_count',
        'node.video_view_count',
        'media.play_count',
      ])
      const comentarios = getVal(r, [
        'comment_count',
        'commentCount',
        'edge_media_to_comment.count',
        'node.edge_media_to_comment.count',
        'media.comment_count',
      ])
      const ts = findTimestampMs(r)
      return { likes: likes || 0, views: views || 0, comentarios: comentarios || 0, timestamp: ts || 0, is_pinned }
    })
    .filter((r) => r !== null)
}

// ── Cálculo final por influenciadora (portado do node "Calculadora Final") ──

function calcularMetricas(base, reelsExtraidos, seguidoresInsta, videosTikTok) {
  const dataHoje = new Date()
  const dataHojeString = dataHoje.toISOString().split('T')[0]
  const data30DiasAtras = new Date()
  data30DiasAtras.setDate(dataHoje.getDate() - 30)
  const ts30DiasAtras = data30DiasAtras.getTime()

  const rowResult = {
    ...base,
    IG_Seguidores: 0,
    IG_Media_Likes: 'indisponível',
    IG_Media_Reels_Views: 0,
    IG_Media_Comentarios: 0,
    IG_Qtd_Reels_30dias: '0',
    TT_Seguidores: 0,
    TT_Media_Likes: 'indisponível',
    TT_Media_Reels_Views: 0,
    TT_Media_Comentarios: 0,
    TT_Qtd_Videos_30dias: '0',
  }

  // --- Instagram ---
  if (base.usernameIG) {
    const perfilIG = seguidoresInsta.find((p) => p.username === base.usernameIG)
    if (perfilIG) rowResult.IG_Seguidores = perfilIG.followersCount || 0

    let reelsValidos = reelsExtraidos.filter((r) => !r.is_pinned)
    reelsValidos.sort((a, b) => b.timestamp - a.timestamp)

    const reels30D = reelsValidos.filter((r) => r.timestamp >= ts30DiasAtras)
    rowResult.IG_Qtd_Reels_30dias = reels30D.length >= 100 ? '+100' : String(reels30D.length)

    const reelsParaMedia = reelsValidos.filter((r) => {
      if (!r.timestamp) return false
      const dataReel = new Date(r.timestamp).toISOString().split('T')[0]
      return dataReel !== dataHojeString
    })

    const ultimos10IG = reelsParaMedia.slice(0, 10)

    const likesIG = ultimos10IG.map((r) => r.likes).filter((v) => v !== -1)
    if (likesIG.length > 0) rowResult.IG_Media_Likes = Math.round(likesIG.reduce((a, b) => a + b, 0) / likesIG.length)

    const viewsIG = ultimos10IG.map((r) => r.views)
    if (viewsIG.length > 0) rowResult.IG_Media_Reels_Views = Math.round(viewsIG.reduce((a, b) => a + b, 0) / viewsIG.length)

    const comentsIG = ultimos10IG.map((r) => r.comentarios)
    if (comentsIG.length > 0) rowResult.IG_Media_Comentarios = Math.round(comentsIG.reduce((a, b) => a + b, 0) / comentsIG.length)
  }

  // --- TikTok ---
  if (base.colunaC && base.colunaC.trim() !== '') {
    const usernameTT = extrairUsernameTT(base.colunaC)
    const videosDesteTT = videosTikTok.filter((v) => v?.authorMeta?.name?.replace('@', '') === usernameTT)

    if (videosDesteTT.length > 0) {
      rowResult.TT_Seguidores = videosDesteTT[0].authorMeta?.fans || videosDesteTT[0].authorMeta?.followers || 0

      videosDesteTT.sort((a, b) => b.createTime - a.createTime)

      const videos30D = videosDesteTT.filter((v) => v.createTime * 1000 >= ts30DiasAtras)
      rowResult.TT_Qtd_Videos_30dias = videos30D.length >= 100 ? '+100' : String(videos30D.length)

      const videosParaMedia = videosDesteTT.filter((v) => {
        const dataVid = new Date(v.createTime * 1000).toISOString().split('T')[0]
        return dataVid !== dataHojeString
      })

      const ultimos10TT = videosParaMedia.slice(0, 10)

      const likesTT = ultimos10TT.map((v) => v.diggCount).filter((v) => v !== -1)
      if (likesTT.length > 0) rowResult.TT_Media_Likes = Math.round(likesTT.reduce((a, b) => a + b, 0) / likesTT.length)

      const viewsTT = ultimos10TT.map((v) => v.playCount)
      if (viewsTT.length > 0) rowResult.TT_Media_Reels_Views = Math.round(viewsTT.reduce((a, b) => a + b, 0) / viewsTT.length)

      const comentsTT = ultimos10TT.map((v) => v.commentCount)
      if (comentsTT.length > 0) rowResult.TT_Media_Comentarios = Math.round(comentsTT.reduce((a, b) => a + b, 0) / comentsTT.length)
    }
  }

  return rowResult
}

// ── Supabase ──────────────────────────────────────────────────────────────

async function patchSupabase(env, table, id, body) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${env.SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Supabase PATCH ${table}/${id} falhou: ${res.status} ${await res.text()}`)
}
