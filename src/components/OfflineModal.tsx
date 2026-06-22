import { AlertTriangle, Zap, Clock, CheckCircle2, X } from 'lucide-react';
import { usePetStore } from '../store/petStore';
import { formatDuration, DECAY_SEGMENTS } from '../utils/decayEngine';

export function OfflineModal() {
  const { offlineSettlement, showOfflineModal, confirmOfflineSettlement } = usePetStore();

  if (!showOfflineModal || !offlineSettlement) return null;

  const s = offlineSettlement;
  const segments = DECAY_SEGMENTS;
  const progressPoints = Math.min(s.snapshots.length, 20);
  const step = Math.max(1, Math.floor(s.snapshots.length / progressPoints));
  const chartPoints = s.snapshots.filter((_, i) => i % step === 0 || i === s.snapshots.length - 1);
  const maxSatiety = 100;
  const chartWidth = 100;
  const chartHeight = 60;

  const pathD = chartPoints.map((point, i) => {
    const x = (i / (chartPoints.length - 1)) * chartWidth;
    const y = chartHeight - (point.satiety / maxSatiety) * chartHeight;
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');

  const areaD = `${pathD} L ${chartWidth} ${chartHeight} L 0 ${chartHeight} Z`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-300">
      <div className="glass-card rounded-3xl p-6 md:p-8 max-w-lg w-full relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-neon-cyan via-neon-purple to-neon-orange opacity-80" />

        <button
          onClick={confirmOfflineSettlement}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors"
        >
          <X size={16} />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-neon-cyan/15 flex items-center justify-center border border-neon-cyan/30">
            <Clock size={24} className="text-neon-cyan" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-white tracking-wider">唤醒基因宠</h2>
            <p className="font-mono text-sm text-white/50">检测到离线时长，正在结算状态...</p>
          </div>
        </div>

        <div className="space-y-5">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10">
            <div>
              <p className="font-mono text-xs text-white/50 mb-1">离线时长</p>
              <p className="font-display font-bold text-2xl text-neon-cyan text-glow-cyan">
                {formatDuration(s.offlineHours)}
              </p>
            </div>
            <div className="w-px h-12 bg-white/10" />
            <div className="text-right">
              <p className="font-mono text-xs text-white/50 mb-1">衰减阶段</p>
              <div className="flex flex-wrap gap-1 justify-end max-w-[160px]">
                {segments.map((seg, i) => {
                  const active = s.offlineHours > seg.fromHour;
                  return (
                    <span key={i} className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                      active ? 'bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/30' : 'bg-white/5 text-white/30 border border-white/10'
                    }`}>
                      {seg.label}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
            <p className="font-mono text-xs text-white/50 mb-3">饱食度衰减曲线</p>
            <div className="relative h-20 w-full">
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-full" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="satietyArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#00f0ff" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0, 25, 50, 75, 100].map((v) => (
                  <line
                    key={v}
                    x1="0"
                    y1={chartHeight - (v / 100) * chartHeight}
                    x2={chartWidth}
                    y2={chartHeight - (v / 100) * chartHeight}
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth="0.5"
                  />
                ))}
                <path d={areaD} fill="url(#satietyArea)" />
                <path d={pathD} fill="none" stroke="#00f0ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 4px rgba(0,240,255,0.6))' }} />
              </svg>
              <div className="absolute left-0 top-0 h-full flex flex-col justify-between text-[10px] font-mono text-white/30 -ml-1">
                <span>100</span>
                <span>50</span>
                <span>0</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-red-500/10 to-transparent border border-red-500/20">
              <p className="font-mono text-xs text-white/50 mb-1">饱食度下降</p>
              <p className="font-display font-bold text-2xl text-red-400">
                -{s.satietyDecay.toFixed(1)}
              </p>
              <p className="font-mono text-xs text-white/40 mt-1">
                → 当前 {s.finalSatiety.toFixed(0)}%
              </p>
            </div>
            <div className={`p-4 rounded-2xl border ${
              s.mutationDelta >= 0
                ? 'bg-gradient-to-br from-psy-400/10 to-transparent border-psy-400/20'
                : 'bg-gradient-to-br from-yellow-500/10 to-transparent border-yellow-500/20'
            }`}>
              <p className="font-mono text-xs text-white/50 mb-1">变异值变化</p>
              <p className={`font-display font-bold text-2xl ${s.mutationDelta >= 0 ? 'text-psy-400' : 'text-yellow-400'}`}>
                {s.mutationDelta >= 0 ? '+' : ''}{s.mutationDelta.toFixed(2)}
              </p>
              <p className="font-mono text-xs text-white/40 mt-1">
                → 当前 {s.finalMutation.toFixed(0)}
              </p>
            </div>
          </div>

          {(s.warnings.length > 0 || s.adversityTriggered) && (
            <div className="space-y-2">
              {s.adversityTriggered && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-psy-500/10 border border-psy-500/30">
                  <Zap size={16} className="text-psy-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-display text-sm text-psy-400 font-bold">逆境突变触发！</p>
                    <p className="font-mono text-xs text-white/50">极危饥饿超过24小时，变异值额外+5.0</p>
                  </div>
                </div>
              )}
              {s.warnings.filter(w => !w.includes('逆境')).map((w, i) => (
                <div key={i} className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30">
                  <AlertTriangle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
                  <p className="font-mono text-xs text-red-300">{w}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={confirmOfflineSettlement}
          className="mt-6 w-full py-4 rounded-2xl bg-gradient-to-r from-neon-cyan to-neon-purple text-white font-display font-bold tracking-wider text-base transition-all duration-300 hover:shadow-[0_0_30px_rgba(0,240,255,0.4)] hover:scale-[1.02] active:scale-[0.98] btn-press flex items-center justify-center gap-2"
        >
          <CheckCircle2 size={20} />
          确认唤醒
        </button>
      </div>
    </div>
  );
}
