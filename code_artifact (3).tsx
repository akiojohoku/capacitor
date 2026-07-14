import React, { useState, useEffect } from 'react';
import { RefreshCw, Zap, Battery, ShieldAlert, Award, Layers } from 'lucide-react';

export default function App() {
  // --- 状態管理 (State) ---
  const [insertType, setInsertType] = useState('conductor'); // 'conductor' (導体) | 'dielectric' (絶縁体/誘電体)
  const [mode, setMode] = useState('constantQ'); // 'constantQ' (電気量Q一定/電池なし) | 'constantV' (電圧V一定/電池あり)
  
  // 挿入物のパラメータ（単位は全体の間隔 d に対する割合 0.0〜1.0）
  const [thickness, setThickness] = useState(1/3); // 厚さ (初期値 d/3)
  const [centerPos, setCenterPos] = useState(0.5); // 中心位置 (初期値 0.5d)
  const [dielectricConst, setDielectricConst] = useState(2.414); // 比誘電率 (初期値 1 + √2 ≒ 2.414、問題(2)で電位差1/√2倍となる値)
  
  // 物理定数のベース値 (可視化用のスケール係数)
  const [baseQ, setBaseQ] = useState(100); // 基準の電荷量 Q (Constant Q での基本電荷)
  const [baseV, setBaseV] = useState(100); // 基準の電位差 V (Constant V での極板間電圧)

  // 描画用のコンデンサーパラメータ (極板の位置)
  // 1枚の統合SVG (viewBox="0 0 520 410") の中で座標系を完全に一致させる
  const d = 300; // コンデンサーの表示上の全幅 (ピクセル単位)
  const startX = 110; // 左極板 B (x = 0) のX座標
  const endX = startX + d; // 右極板 A (x = d) のX座標

  // --- 初期状態に復元する関数 ---
  const resetToDefault = () => {
    setInsertType('conductor');
    setMode('constantQ');
    setThickness(1/3);
    setCenterPos(0.5);
    setDielectricConst(2.414); // 1 + sqrt(2) ≒ 2.414
  };

  // --- 物理計算ロジック ---
  const tHalf = thickness / 2;
  let leftEdge = centerPos - tHalf;
  let rightEdge = centerPos + tHalf;

  // 挿入物がコンデンサーの範囲(0〜1)からはみ出さないようにガード
  if (leftEdge < 0) {
    leftEdge = 0;
    rightEdge = thickness;
  }
  if (rightEdge > 1) {
    rightEdge = 1;
    leftEdge = 1 - thickness;
  }

  // 各領域の厚さの比率
  const d1 = leftEdge; // 左側真空
  const d2 = thickness; // 挿入物
  const d3 = 1 - rightEdge; // 右側真空

  // 物理量の決定
  let Q = baseQ; // 蓄えられる電荷量
  let V_total = baseV; // 全体の電位差
  let E_vacuum = 0; // 真空部分 of 電界
  let E_insert = 0; // 挿入物内部 of 電界
  let C_ratio = 1.0; // 挿入前のコンデンサー容量を 1 とした時の倍率

  // 比誘電率の物理的適用
  const er = insertType === 'conductor' ? Infinity : dielectricConst;

  // 容量倍率 C_ratio の計算
  const effective_d = (1 - thickness) + (insertType === 'conductor' ? 0 : thickness / er);
  C_ratio = 1 / effective_d;

  if (mode === 'constantQ') {
    // Q が一定（電池なし）の場合
    E_vacuum = baseV / 1.0; // 基準の電界
    E_insert = insertType === 'conductor' ? 0 : E_vacuum / er;
    V_total = E_vacuum * d1 + E_insert * d2 + E_vacuum * d3;
    Q = baseQ;
  } else {
    // V が一定（電池あり）の場合
    V_total = baseV;
    E_vacuum = baseV / ((1 - thickness) + (insertType === 'conductor' ? 0 : thickness / er));
    E_insert = insertType === 'conductor' ? 0 : E_vacuum / er;
    Q = baseQ * C_ratio;
  }

  // --- 誘電体/導体内部を通過する電気力線の本数・インデックス決定 ---
  const nIns = insertType === 'conductor'
    ? 0
    : Math.max(1, Math.round(9 / dielectricConst));

  // 通過する力線のインデックス（0〜8）をバランスよく等間隔に決定
  const getPassingLines = (n) => {
    if (n >= 9) return [0, 1, 2, 3, 4, 5, 6, 7, 8];
    if (n <= 1) return [4]; // 1本なら中央のみ
    const indices = [];
    for (let k = 0; k < n; k++) {
      const idx = Math.round((k * 8) / (n - 1));
      indices.push(idx);
    }
    return indices;
  };

  const activeIndices = getPassingLines(nIns);

  // 各地点での電位 V(x) を計算する関数 (x は 0〜1)
  const getPotential = (x) => {
    if (x <= leftEdge) {
      return E_vacuum * x;
    } else if (x <= rightEdge) {
      const V_leftEdge = E_vacuum * leftEdge;
      return V_leftEdge + E_insert * (x - leftEdge);
    } else {
      const V_leftEdge = E_vacuum * leftEdge;
      const V_rightEdge = V_leftEdge + E_insert * thickness;
      return V_rightEdge + E_vacuum * (x - rightEdge);
    }
  };

  return (
    <div className="w-screen h-screen flex flex-col bg-slate-50 text-slate-800 font-sans overflow-hidden select-none">
      
      {/* --- ヘッダー領域 --- */}
      <header className="bg-white border-b border-slate-200 px-6 py-2.5 flex items-center justify-between shrink-0 shadow-sm z-10">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-600 text-white p-1.5 rounded-lg shadow-md flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-bold text-base text-slate-800 flex items-center gap-2">
              平行板コンデンサー・物理シミュレーター
            </h1>
            <p className="text-[11px] text-slate-500">極板間の電界と電位分布、静電誘導・誘電分極を完全にビジュアル化</p>
          </div>
        </div>
        
        <button 
          onClick={resetToDefault}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-medium transition duration-150 active:scale-95 shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
          <span>問題の初期設定に戻す</span>
        </button>
      </header>

      {/* --- メインコンテンツ：完全に一画面に収まるレスポンシブレイアウト --- */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden p-3 gap-3 min-h-0">
        
        {/* 左側：シミュレーター描画エリア（統合SVGキャンバス） */}
        <div className="flex-1 lg:w-2/3 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden relative p-3 min-h-0">
          
          {/* 上部：各種状態表示インジケータ */}
          <div className="flex justify-between items-center mb-1.5 px-1 shrink-0">
            <div className="flex flex-wrap gap-1.5">
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center gap-1">
                容量比率 <span className="text-blue-600 font-bold text-xs">C = {C_ratio.toFixed(3)} C₀</span>
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center gap-1">
                合計電位差 <span className="text-orange-600 font-bold text-xs">V = {(V_total/100).toFixed(3)} V₀</span>
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center gap-1">
                極板電荷量 <span className="text-emerald-600 font-bold text-xs">Q = {(Q/100).toFixed(3)} Q₀</span>
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center gap-1">
                内部力線数 <span className="text-indigo-600 font-bold text-xs">{insertType === 'conductor' ? '0' : nIns} / 9 本</span>
              </span>
            </div>
            
            <div className="text-[10px] text-slate-400 font-medium hidden sm:block">
              ※ドラッグまたは右スライダーで「厚さ」「位置」を動的に変化できます
            </div>
          </div>

          {/* 完全に位置が一致する統合SVGキャンバス (縦幅を370から410へ拡張) */}
          <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 bg-slate-50/50 rounded-lg border border-slate-100 overflow-hidden">
            <svg 
              className="w-full h-full max-h-full" 
              viewBox="0 0 520 410" 
              preserveAspectRatio="xMidYMid meet"
            >
              {/* 共用定義（グラデーション、パターン等） */}
              <defs>
                <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#f1f5f9" strokeWidth="0.8" />
                </pattern>
                <linearGradient id="conductorGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#94a3b8" />
                  <stop offset="50%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#64748b" />
                </linearGradient>
                <linearGradient id="dielectricGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#fdba74" stopOpacity="0.85" />
                  <stop offset="50%" stopColor="#ffedd5" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#f97316" stopOpacity="0.85" />
                </linearGradient>
              </defs>

              {/* === (1) コンデンサー構造図エリア (Y: 5 ~ 140) === */}
              <g id="condenser-visual">
                <rect width="100%" height="138" y="4" fill="url(#grid)" rx="6" />
                <text x="12" y="18" className="text-[9px] font-bold fill-slate-400 tracking-wider uppercase">コンデンサー構造図</text>

                {/* 極板B (左側 x=0) - アース接続 */}
                <g transform={`translate(${startX}, 0)`}>
                  <rect x="-10" y="15" width="10" height="115" fill="#475569" rx="1.5" />
                  <text x="-22" y="22" className="text-[10px] font-bold fill-slate-500 text-right" textAnchor="end">極板 B</text>
                  <text x="-22" y="34" className="text-[9px] font-bold fill-red-500" textAnchor="end">(-Q)</text>
                  <text x="-22" y="125" className="text-[8px] font-mono fill-slate-400" textAnchor="end">x = 0</text>
                  
                  {/* アース記号 */}
                  <line x1="-10" y1="72" x2="-26" y2="72" stroke="#475569" strokeWidth="1.2" />
                  <line x1="-26" y1="64" x2="-26" y2="80" stroke="#475569" strokeWidth="1.2" />
                  <line x1="-30" y1="67" x2="-30" y2="77" stroke="#475569" strokeWidth="1.2" />
                  <line x1="-34" y1="70" x2="-34" y2="74" stroke="#475569" strokeWidth="1.2" />
                  <text x="-28" y="93" className="text-[8px] font-bold fill-slate-500">0 V</text>
                  
                  {/* マイナス極板電荷分布 */}
                  {Array.from({ length: Math.min(10, Math.ceil(Q / 12)) }).map((_, i) => {
                    const y = 24 + (98 / (Math.ceil(Q / 12) + 1)) * (i + 1);
                    return (
                      <g key={`chargeB-${i}`}>
                        <circle cx="-5" cy={y} r="3.5" fill="#ef4444" />
                        <line x1="-6.5" y1={y} x2="-3.5" y2={y} stroke="white" strokeWidth="1.2" />
                      </g>
                    );
                  })}
                </g>

                {/* 極板A (右側 x=d) */}
                <g transform={`translate(${endX}, 0)`}>
                  <rect x="0" y="15" width="10" height="115" fill="#475569" rx="1.5" />
                  <text x="22" y="22" className="text-[10px] font-bold fill-slate-500" textAnchor="start">極板 A</text>
                  <text x="22" y="34" className="text-[9px] font-bold fill-blue-500" textAnchor="start">(+Q)</text>
                  <text x="22" y="125" className="text-[8px] font-mono fill-slate-400" textAnchor="start">x = d</text>

                  {/* プラス極板電荷分布 */}
                  {Array.from({ length: Math.min(10, Math.ceil(Q / 12)) }).map((_, i) => {
                    const y = 24 + (98 / (Math.ceil(Q / 12) + 1)) * (i + 1);
                    return (
                      <g key={`chargeA-${i}`}>
                        <circle cx="5" cy={y} r="3.5" fill="#3b82f6" />
                        <line x1="3.5" y1={y} x2="6.5" y2={y} stroke="white" strokeWidth="1.2" />
                        <line x1="5" y1={y-1.5} x2="5" y2={y+1.5} stroke="white" strokeWidth="1.2" />
                      </g>
                    );
                  })}
                </g>

                {/* 電気力線と表面電荷の統合ループ */}
                {thickness > 0.02 && Array.from({ length: 9 }).map((_, i) => {
                  const y = 25 + 10 * i;
                  const isActive = activeIndices.includes(i);
                  
                  const opacityVacuum = Math.min(1, E_vacuum / 130);
                  const opacityInsert = Math.min(1, E_insert / 130);

                  return (
                    <g key={`field-line-group-${i}`}>
                      {/* 1. 右真空部力線 */}
                      {rightEdge < 0.98 && (
                        <g opacity={opacityVacuum}>
                          <line 
                            x1={startX + rightEdge * d} 
                            y1={y} 
                            x2={endX} 
                            y2={y} 
                            stroke="#6366f1" 
                            strokeWidth="1.0" 
                            strokeDasharray="3 2" 
                          />
                          <path 
                            d={`M ${startX + rightEdge * d + 8} ${y-2} L ${startX + rightEdge * d + 3} ${y} L ${startX + rightEdge * d + 8} ${y+2}`} 
                            fill="none" 
                            stroke="#6366f1" 
                            strokeWidth="1.0" 
                          />
                        </g>
                      )}

                      {/* 2. 誘電体内部力線 */}
                      {insertType === 'dielectric' && isActive && (
                        <g opacity={opacityInsert}>
                          <line 
                            x1={startX + leftEdge * d} 
                            y1={y} 
                            x2={startX + rightEdge * d} 
                            y2={y} 
                            stroke="#d97706" 
                            strokeWidth="1.1" 
                          />
                          <path 
                            d={`M ${startX + leftEdge * d + 8} ${y-2} L ${startX + leftEdge * d + 3} ${y} L ${startX + leftEdge * d + 8} ${y+2}`} 
                            fill="none" 
                            stroke="#d97706" 
                            strokeWidth="1.0" 
                          />
                        </g>
                      )}

                      {/* 3. 左真空部力線 */}
                      {leftEdge > 0.02 && (
                        <g opacity={opacityVacuum}>
                          <line 
                            x1={startX} 
                            y1={y} 
                            x2={startX + leftEdge * d} 
                            y2={y} 
                            stroke="#6366f1" 
                            strokeWidth="1.0" 
                            strokeDasharray="3 2" 
                          />
                          <path 
                            d={`M ${startX + 8} ${y-2} L ${startX + 3} ${y} L ${startX + 8} ${y+2}`} 
                            fill="none" 
                            stroke="#6366f1" 
                            strokeWidth="1.0" 
                          />
                        </g>
                      )}

                      {/* 4. 表面電荷 */}
                      {/* 右表面：マイナス電荷 */}
                      {!isActive && rightEdge < 0.99 && (
                        <g transform={`translate(${startX + rightEdge * d - 3.5}, ${y})`}>
                          <circle 
                            cx="0" 
                            cy="0" 
                            r="3.2" 
                            fill="#ef4444" 
                            stroke={insertType === 'conductor' ? '#475569' : '#dc2626'} 
                            strokeWidth="0.5" 
                          />
                          <line x1="-1.6" y1="0" x2="1.6" y2="0" stroke="white" strokeWidth="0.8" />
                        </g>
                      )}

                      {/* 左表面：プラス電荷 */}
                      {!isActive && leftEdge > 0.01 && (
                        <g transform={`translate(${startX + leftEdge * d + 3.5}, ${y})`}>
                          <circle 
                            cx="0" 
                            cy="0" 
                            r="3.2" 
                            fill="#3b82f6" 
                            stroke={insertType === 'conductor' ? '#475569' : '#2563eb'} 
                            strokeWidth="0.5" 
                          />
                          <line x1="-1.6" y1="0" x2="1.6" y2="0" stroke="white" strokeWidth="0.8" />
                          <line x1="0" y1="-1.6" x2="0" y2="1.6" stroke="white" strokeWidth="0.8" />
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* 挿入物本体 */}
                <g transform={`translate(${startX + leftEdge * d}, 17)`}>
                  <rect 
                    width={thickness * d} 
                    height="111" 
                    fill={insertType === 'conductor' ? 'url(#conductorGrad)' : 'url(#dielectricGrad)'} 
                    stroke={insertType === 'conductor' ? '#475569' : '#ea580c'} 
                    strokeWidth="1.2" 
                    rx="3"
                    className="pointer-events-none"
                    fillOpacity={insertType === 'conductor' ? "1.0" : "0.5"} 
                  />
                  <text x={(thickness * d) / 2} y="32" textAnchor="middle" className="text-[10px] font-black fill-slate-800 pointer-events-none select-none">
                    {insertType === 'conductor' ? '導体 (金属板)' : '誘電体 (絶縁体)'}
                  </text>
                  <text x={(thickness * d) / 2} y="44" textAnchor="middle" className="text-[8px] font-bold fill-slate-600 pointer-events-none select-none">
                    {insertType === 'conductor' ? '内部 E = 0' : `εr = ${dielectricConst.toFixed(2)}`}
                  </text>

                  {/* 誘電体内部の分極分子 */}
                  {insertType === 'dielectric' && thickness > 0.12 && (
                    <g opacity="0.15" transform={`translate(${(thickness*d)/2}, 65)`}>
                      <circle cx="0" cy="0" r="7" fill="none" stroke="#ea580c" strokeWidth="0.8" />
                      <text x="0" y="2" className="text-[6px] fill-amber-700 font-bold" textAnchor="middle">+-</text>
                    </g>
                  )}
                </g>
              </g>

              {/* === 連動用の共通縦破線 (底面 Y=380 まで延長) === */}
              <g id="vertical-guides" opacity="0.45">
                {/* x=0 (左極板 B) */}
                <line x1={startX} y1="15" x2={startX} y2="380" stroke="#64748b" strokeDasharray="3 3" strokeWidth="1" />
                {/* x=d (右極板 A) */}
                <line x1={endX} y1="15" x2={endX} y2="380" stroke="#64748b" strokeDasharray="3 3" strokeWidth="1" />
                
                {/* 物質左境界 */}
                {leftEdge > 0.01 && (
                  <line x1={startX + leftEdge * d} y1="15" x2={startX + leftEdge * d} y2="380" stroke="#475569" strokeDasharray="2 2" strokeWidth="1.2" />
                )}
                {/* 物質右境界 */}
                {rightEdge < 0.99 && (
                  <line x1={startX + rightEdge * d} y1="15" x2={startX + rightEdge * d} y2="380" stroke="#475569" strokeDasharray="2 2" strokeWidth="1.2" />
                )}
              </g>

              {/* 境界用目盛りラベル */}
              <g id="scale-labels">
                {leftEdge > 0.05 && (
                  <text x={startX + leftEdge * d} y="152" className="text-[9px] font-mono fill-slate-500 font-bold" textAnchor="middle">
                    {leftEdge.toFixed(2)} d
                  </text>
                )}
                {rightEdge < 0.95 && (
                  <text x={startX + rightEdge * d} y="152" className="text-[9px] font-mono fill-slate-500 font-bold" textAnchor="middle">
                    {rightEdge.toFixed(2)} d
                  </text>
                )}
              </g>

              {/* === (2) 電界の強さ E(x) グラフエリア (Y: 155 ~ 240) === */}
              <g id="electric-field-graph" transform="translate(0, 5)">
                <text x="12" y="165" className="text-[9px] font-bold fill-slate-500 flex items-center gap-1">
                  電界の強さ E(x) グラフ
                </text>

                {/* Y軸 */}
                <line x1={startX} y1="170" x2={startX} y2="235" stroke="#94a3b8" strokeWidth="1.2" />
                <path d={`M ${startX-2.5} 175 L ${startX} 168 L ${startX+2.5} 175`} fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                <text x={startX - 10} y="174" className="text-[10px] font-bold fill-slate-600" textAnchor="end">E</text>

                {/* X軸 */}
                <line x1={startX - 15} y1="230" x2={endX + 15} y2="230" stroke="#94a3b8" strokeWidth="1.2" />
                <path d={`M ${endX+10} 227 L ${endX+15} 230 L ${endX+10} 233`} fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                <text x={endX + 20} y="233" className="text-[10px] font-bold fill-slate-600">x</text>
                <text x={startX} y="241" className="text-[8px] font-mono fill-slate-400" textAnchor="middle">0</text>
                <text x={endX} y="241" className="text-[8px] font-mono fill-slate-400" textAnchor="middle">d</text>

                {(() => {
                  const maxE = Math.max(120, E_vacuum);
                  const scaleY = 48 / maxE;
                  
                  const yZero = 230;
                  const yVac = yZero - E_vacuum * scaleY;
                  const yIns = yZero - E_insert * scaleY;

                  return (
                    <g>
                      <line x1={startX} y1={yVac} x2={startX + leftEdge * d} y2={yVac} stroke="#2563eb" strokeWidth="2.5" />
                      
                      {leftEdge > 0.01 && (
                        <line x1={startX + leftEdge * d} y1={yVac} x2={startX + leftEdge * d} y2={yIns} stroke="#2563eb" strokeWidth="1.2" strokeDasharray="3 3" />
                      )}

                      <line x1={startX + leftEdge * d} y1={yIns} x2={startX + rightEdge * d} y2={yIns} stroke="#2563eb" strokeWidth="2.5" />

                      {rightEdge < 0.99 && (
                        <line x1={startX + rightEdge * d} y1={yIns} x2={startX + rightEdge * d} y2={yVac} stroke="#2563eb" strokeWidth="1.2" strokeDasharray="3 3" />
                      )}

                      <line x1={startX + rightEdge * d} y1={yVac} x2={endX} y2={yVac} stroke="#2563eb" strokeWidth="2.5" />

                      {/* 目盛り表示 */}
                      <line x1={startX - 3} y1={yVac} x2={startX} y2={yVac} stroke="#3b82f6" strokeWidth="1.2" />
                      <text x={startX - 6} y={yVac + 3} className="text-[8px] font-mono fill-blue-600 font-bold" textAnchor="end">
                        E₀ {mode === 'constantV' && C_ratio !== 1 ? `× ${C_ratio.toFixed(2)}` : ''}
                      </text>

                      {insertType === 'dielectric' && E_insert > 0 && (
                        <g>
                          <line x1={startX - 3} y1={yIns} x2={startX} y2={yIns} stroke="#d97706" strokeWidth="1.2" />
                          <text x={startX - 6} y={yIns + 3} className="text-[8px] font-mono fill-amber-600 font-bold" textAnchor="end">
                            E₀ / εr
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })()}
              </g>

              {/* === (3) 電位 V(x) グラフエリア (Y: 250 ~ 380 に大幅拡大) === */}
              <g id="potential-graph" transform="translate(0, 15)">
                <text x="12" y="260" className="text-[9px] font-bold fill-slate-500 flex items-center gap-1">
                  電位 V(x) グラフ
                </text>

                {/* Y軸 */}
                <line x1={startX} y1="265" x2={startX} y2="370" stroke="#94a3b8" strokeWidth="1.2" />
                <path d={`M ${startX-2.5} 270 L ${startX} 263 L ${startX+2.5} 270`} fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                <text x={startX - 10} y="269" className="text-[10px] font-bold fill-slate-600" textAnchor="end">V</text>

                {/* X軸 */}
                <line x1={startX - 15} y1="365" x2={endX + 15} y2="365" stroke="#94a3b8" strokeWidth="1.2" />
                <path d={`M ${endX+10} 362 L ${endX+15} 365 L ${endX+10} 368`} fill="none" stroke="#94a3b8" strokeWidth="1.2" />
                <text x={endX + 20} y="368" className="text-[10px] font-bold fill-slate-600">x</text>
                <text x={startX} y="376" className="text-[8px] font-mono fill-slate-400" textAnchor="middle">0</text>
                <text x={endX} y="376" className="text-[8px] font-mono fill-slate-400" textAnchor="middle">d</text>

                {(() => {
                  const maxV = Math.max(120, V_total);
                  const scaleY = 90 / maxV; // 電位変化のスケール（高低差）を 53px から 90px へ1.7倍に拡張
                  const yZero = 365;

                  const p0 = yZero;
                  const p1 = yZero - getPotential(leftEdge) * scaleY;
                  const p2 = yZero - getPotential(rightEdge) * scaleY;
                  const p3 = yZero - getPotential(1.0) * scaleY;

                  const x0 = startX;
                  const x1 = startX + leftEdge * d;
                  const x2 = startX + rightEdge * d;
                  const x3 = endX;

                  return (
                    <g>
                      {/* 電位を表す折れ線グラフ */}
                      <path 
                        d={`M ${x0} ${p0} L ${x1} ${p1} L ${x2} ${p2} L ${x3} ${p3}`} 
                        fill="none" 
                        stroke="#ea580c" 
                        strokeWidth="2.5" 
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      <circle cx={x0} cy={p0} r="2.5" fill="#ea580c" />
                      <circle cx={x1} cy={p1} r="2.5" fill="#ea580c" />
                      <circle cx={x2} cy={p2} r="2.5" fill="#ea580c" />
                      <circle cx={x3} cy={p3} r="2.5" fill="#ea580c" />

                      {/* 合計電位差の補助線 */}
                      <line x1={startX} y1={p3} x2={x3} y2={p3} stroke="#ea580c" strokeWidth="1" strokeDasharray="2 2" />
                      <line x1={startX - 3} y1={p3} x2={startX} y2={p3} stroke="#ea580c" strokeWidth="1.2" />
                      <text x={startX - 6} y={p3 + 3} className="text-[8px] font-mono fill-orange-700 font-bold" textAnchor="end">
                        {(V_total/100).toFixed(3)} V₀
                      </text>
                    </g>
                  );
                })()}
              </g>

            </svg>
          </div>
        </div>

        {/* 右側：コントロール・パラメータ調整・解説パネル */}
        <div className="lg:w-1/3 flex flex-col gap-2.5 overflow-y-auto pr-1 min-h-0">
          
          {/* ① モード選択 (導体 or 絶縁体) */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm shrink-0">
            <h2 className="text-xs font-bold text-slate-700 mb-2.5 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              1. 挿入する物質の選択
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setInsertType('conductor')}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex flex-col items-center gap-0.5 border-2 ${
                  insertType === 'conductor' 
                    ? 'bg-slate-100 border-slate-600 text-slate-800' 
                    : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'
                }`}
              >
                <div className="w-5 h-2.5 rounded bg-slate-400 border border-slate-600"></div>
                導体 (金属板)
              </button>
              <button
                onClick={() => setInsertType('dielectric')}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex flex-col items-center gap-0.5 border-2 ${
                  insertType === 'dielectric' 
                    ? 'bg-amber-50 border-amber-500 text-amber-800' 
                    : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'
                }`}
              >
                <div className="w-5 h-2.5 rounded bg-amber-200 border border-amber-500"></div>
                誘電体 (絶縁体)
              </button>
            </div>
          </div>

          {/* ② 電源状態の選択 (Q一定 or V一定) */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm shrink-0">
            <h2 className="text-xs font-bold text-slate-700 mb-2.5 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              2. 回路（電源）の状態を選択
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setMode('constantQ')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex flex-col items-center gap-0.5 border-2 ${
                  mode === 'constantQ' 
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800' 
                    : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'
                }`}
              >
                <div className="text-[9px] bg-emerald-100 text-emerald-800 px-1 py-0.2 rounded">スイッチ OFF</div>
                電気量 Q 一定 (電池なし)
              </button>
              <button
                onClick={() => setMode('constantV')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex flex-col items-center gap-0.5 border-2 ${
                  mode === 'constantV' 
                    ? 'bg-blue-50 border-blue-500 text-blue-800' 
                    : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'
                }`}
              >
                <div className="text-[9px] bg-blue-100 text-blue-800 px-1 py-0.2 rounded flex items-center gap-0.5">
                  <Battery className="w-2.5 h-2.5" /> スイッチ ON
                </div>
                電圧 V 一定 (電池接続)
              </button>
            </div>
          </div>

          {/* ③ 各種スライダー調整 */}
          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm flex-1 flex flex-col justify-around min-h-[160px]">
            <h2 className="text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5 shrink-0">
              <Award className="w-3.5 h-3.5 text-indigo-600" />
              3. パラメータのリアルタイム調整
            </h2>
            
            {/* スライダー1: 厚さ */}
            <div className="space-y-0.5">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-600">挿入物の厚さ:</span>
                <span className="font-mono text-indigo-600 font-bold">{(thickness).toFixed(2)} d</span>
              </div>
              <input 
                type="range" 
                min="0.05" 
                max="0.90" 
                step="0.01"
                value={thickness} 
                onChange={(e) => setThickness(parseFloat(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer h-1 bg-slate-100 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[9px] text-slate-400">
                <span>極薄 (0.05d)</span>
                <span className="text-indigo-600 font-semibold">問題条件: 0.33d</span>
                <span>極厚 (0.90d)</span>
              </div>
            </div>

            {/* スライダー2: 位置 */}
            <div className="space-y-0.5 mt-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-600">挿入物の中心位置 (x):</span>
                <span className="font-mono text-indigo-600 font-bold">{(centerPos).toFixed(2)} d</span>
              </div>
              <input 
                type="range" 
                min={thickness/2} 
                max={1 - (thickness/2)} 
                step="0.01"
                value={centerPos} 
                onChange={(e) => setCenterPos(parseFloat(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer h-1 bg-slate-100 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[9px] text-slate-400">
                <span>左極板寄り</span>
                <span className="text-indigo-600 font-semibold">中央: 0.50d</span>
                <span>右極板寄り</span>
              </div>
            </div>

            {/* スライダー3: 比誘電率 */}
            <div className={`space-y-0.5 mt-1.5 transition-all duration-300 ${insertType === 'dielectric' ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}>
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-slate-600">比誘電率 (εr):</span>
                <span className="font-mono text-amber-600 font-bold">{dielectricConst.toFixed(3)}</span>
              </div>
              <input 
                type="range" 
                min="1.0" 
                max="10.0" 
                step="0.05"
                disabled={insertType !== 'dielectric'}
                value={dielectricConst} 
                onChange={(e) => setDielectricConst(parseFloat(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer h-1 bg-slate-100 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[9px] text-slate-400">
                <span>真空 (1.0)</span>
                <span className="text-amber-600 font-semibold">問題(2): 2.41</span>
                <span>高誘電 (10.0)</span>
              </div>
            </div>
          </div>

          {/* ④ 物理現象のワンポイント解説カード */}
          <div className="bg-indigo-900 text-white p-3 rounded-lg shadow-sm overflow-hidden relative shrink-0">
            <div className="absolute right-[-15px] bottom-[-15px] opacity-10">
              <Layers className="w-16 h-16" />
            </div>
            
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-indigo-200 mb-1 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              極板間で何が起きている？
            </h3>
            
            {insertType === 'conductor' ? (
              <div className="text-[11px] leading-relaxed space-y-1">
                <p>
                  <strong className="text-yellow-300">【静電誘導と力線の遮断】</strong> 
                  金属（導体）内部の自由電子が外部電界を打ち消すように表面に移動します。力線はすべて右端の負の誘導電荷で終端し、左端の正の誘導電荷から再スタートするため、<strong className="text-yellow-300">導体内の力線数は 0 本（電界 E = 0）</strong>になります。
                </p>
              </div>
            ) : (
              <div className="text-[11px] leading-relaxed space-y-1">
                <p>
                  <strong className="text-yellow-300">【誘電分極と力線の減少】</strong> 
                  比誘電率 $ε_r$ の値に応じて、外部から来た力線のうち一部が誘電体表面の「分極電荷」で終端して途切れます。内部を貫く電気力線の本数は元の <strong className="text-yellow-300">1/ε_r 倍に減少</strong>し、電界の強さも弱まります。
                </p>
              </div>
            )}
          </div>

        </div>

      </main>

      {/* フッター */}
      <footer className="bg-slate-100 border-t border-slate-200 px-6 py-1.5 flex justify-between items-center text-[10px] text-slate-500 shrink-0">
        <div>
          <span>極板間隔: <strong className="text-slate-700">d</strong>, 初期比誘電率: <strong className="text-slate-700">εr = 2.414</strong></span>
        </div>
        <div>
          <span>© 物理シミュレーションシリーズ</span>
        </div>
      </footer>

    </div>
  );
}