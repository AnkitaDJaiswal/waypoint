/**
 * In plain words: the two little pictures on the Month Planner tabs, drawn as SVG in the app's own colours.
 * Month Backlog = a numbered list (1, 2, 3 with red, blue and yellow arrows), like a notebook page.
 * Week Planning = a desk calendar page that says WEEK.
 */
export function BacklogTabIcon() {
  return (
    <svg className="tab-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <g fontFamily="Arial, sans-serif" fontWeight="700" fontSize="5.2" textAnchor="middle" stroke="#1f2937" strokeWidth="1" strokeLinejoin="round">
        {[['1', 2, '#f05a6a'], ['2', 9.5, '#5bb8f0'], ['3', 17, '#f6c453']].map(([n, y, colour]) => (
          <g key={n as string}>
            <rect x="1.5" y={y as number} width="5" height="5" rx="1" fill="#fff" />
            <text x="4" y={(y as number) + 4.3} fill="#1f2937" stroke="none">{n}</text>
            <path d={`M7 ${(y as number) + 1}h13.5l2 1.5-2 1.5H7z`} fill={colour as string} />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function WeekTabIcon() {
  return (
    <svg className="tab-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <g stroke="#1f2937" strokeWidth="1">
        <rect x="2" y="3.5" width="20" height="18" rx="2" fill="#fde3e7" />
        <path d="M2 5.5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2V8H2z" fill="#f05a6a" />
        <rect x="6.3" y="1.5" width="1.6" height="4" rx=".8" fill="#fff" strokeWidth=".8" />
        <rect x="16.1" y="1.5" width="1.6" height="4" rx=".8" fill="#fff" strokeWidth=".8" />
        <path d="M4 18.5h14.5l2.5 3H6.5z" fill="#fbe7c6" strokeWidth=".8" />
      </g>
      <text x="12" y="16" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="5.6" textAnchor="middle" fill="#3b2a4a">WEEK</text>
    </svg>
  );
}
