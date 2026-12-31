// components/boardview/MarcosPorConfirmar.jsx
// Borde discontinuo en las piezas que llevan la línea activa sin saberse en qué pad.
import React, { memo, useMemo } from 'react';
import { tieneLineaPendiente } from '../../utils/lineasPieza';

export default memo(function MarcosPorConfirmar({ componentes, red }) {
  const d = useMemo(() => (red ? componentes.filter((c) => tieneLineaPendiente(c, red)) : [])
    .map((c) => `M${c.x - 2} ${c.y - 2}h${c.w + 4}v${c.h + 4}h${-c.w - 4}z`).join(''), [componentes, red]);
  return d ? <path data-por-confirmar="" d={d} fill="none" stroke="#ef4444" strokeWidth="1.6" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" style={{ pointerEvents: 'none' }} /> : null;
});
