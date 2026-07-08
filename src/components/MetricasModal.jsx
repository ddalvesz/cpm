import Modal from './Modal.jsx'
import { calcularKPIs, fmtNum } from '../lib/calculations.js'

export default function MetricasModal({ row, onClose }) {
  const kpi = calcularKPIs(row)

  return (
    <Modal title={`Métricas — ${row.nome}`} onClose={onClose} wide>
      <div className="space-y-6">

        {/* Instagram */}
        <Section title="Instagram" color="pink">
          <Grid>
            <Stat label="Seguidores"        value={fmtNum(row.ig_seguidores)} />
            <Stat label="Média de Likes"    value={fmtNum(row.ig_media_likes)} />
            <Stat label="Média de Coments." value={fmtNum(row.ig_media_comentarios)} />
            <Stat label="Média de Views"    value={fmtNum(row.ig_media_views)} />
            <Stat label="Reels (30 dias)"   value={row.ig_qtd_reels_30d ?? '—'} />
            <Stat label="Média Stories"     value={fmtNum(row.ig_media_stories)} />
          </Grid>
        </Section>

        {/* TikTok */}
        <Section title="TikTok" color="slate">
          <Grid>
            <Stat label="Seguidores"        value={fmtNum(row.tt_seguidores)} />
            <Stat label="Média de Likes"    value={fmtNum(row.tt_media_likes)} />
            <Stat label="Média de Coments." value={fmtNum(row.tt_media_comentarios)} />
            <Stat label="Média de Views"    value={fmtNum(row.tt_media_views)} />
            <Stat label="Vídeos (30 dias)"  value={row.tt_qtd_videos_30d ?? '—'} />
          </Grid>
        </Section>

        {/* KPIs calculados */}
        <Section title="KPIs do Contrato" color="brand">
          <Grid>
            <Stat label="Valor Unitário"    value={kpi.fValorUnitario} />
            <Stat label="ER Reels"          value={kpi.fIgER} />
            <Stat label="ER TikTok"         value={kpi.fTtER} />
            <Stat label="CPE Reels"         value={kpi.fIgCPE} />
            <Stat label="CPE TikTok"        value={kpi.fTtCPE} />
            <Stat label="CPV Reels"         value={kpi.fIgCPV} />
            <Stat label="CPV TikTok"        value={kpi.fTtCPV} />
            <Stat label="CPMV Reels"        value={kpi.fIgCPMV} highlight />
            <Stat label="CPMV TikTok"       value={kpi.fTtCPMV} highlight />
            <Stat label="CPM Total"         value={kpi.fCpmTotal} highlight />
          </Grid>
        </Section>

        {row.metricas_atualizadas_em && (
          <p className="text-xs text-gray-400 text-right">
            Métricas coletadas em: {new Date(row.metricas_atualizadas_em).toLocaleString('pt-BR')}
          </p>
        )}
      </div>
    </Modal>
  )
}

function Section({ title, color, children }) {
  const border = { pink: 'border-pink-200', slate: 'border-slate-200', brand: 'border-blue-200' }[color]
  const text   = { pink: 'text-pink-700',   slate: 'text-slate-700',   brand: 'text-blue-700' }[color]
  return (
    <div className={`border rounded-xl p-4 ${border}`}>
      <h3 className={`text-sm font-semibold mb-3 ${text}`}>{title}</h3>
      {children}
    </div>
  )
}

function Grid({ children }) {
  return <div className="grid grid-cols-3 gap-3">{children}</div>
}

function Stat({ label, value, highlight }) {
  return (
    <div className={`rounded-lg p-3 ${highlight ? 'bg-blue-50' : 'bg-gray-50'}`}>
      <p className="text-xs text-gray-500 mb-0.5">{label}</p>
      <p className={`text-sm font-semibold ${highlight ? 'text-blue-700' : 'text-gray-900'}`}>{value ?? '—'}</p>
    </div>
  )
}
