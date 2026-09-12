/** Shared Recharts typography — keep in sync with --chart-axis / --chart-label */
export const CHART_AXIS = { fontSize: 19, fill: '#5a6a7e' } as const;
export const CHART_AXIS_BOLD = { fontSize: 19, fill: '#3a4a5e', fontWeight: 600 } as const;
export const CHART_AXIS_SM = { fontSize: 18, fill: '#4a5a6e', fontWeight: 500 } as const;
export const CHART_LABEL = { fill: '#3a4a5e', fontSize: 19, fontWeight: 700 } as const;
export const CHART_TOOLTIP_STYLE = {
  borderRadius: 8,
  border: '1px solid #d8e0e8',
  fontSize: 18,
} as const;
export const CHART_LEGEND = { fontSize: 18 } as const;

/** Dashboard analysis charts — slightly larger labels inside expanded chart areas */
export const DASH_CHART_AXIS = { fontSize: 20, fill: '#5a6a7e' } as const;
export const DASH_CHART_AXIS_BOLD = { fontSize: 20, fill: '#3a4a5e', fontWeight: 600 } as const;
export const DASH_CHART_AXIS_SM = { fontSize: 19, fill: '#4a5a6e', fontWeight: 500 } as const;
export const DASH_CHART_LABEL = { fill: '#3a4a5e', fontSize: 20, fontWeight: 700 } as const;
