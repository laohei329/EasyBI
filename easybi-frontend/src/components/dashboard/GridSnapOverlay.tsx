import type { SnapGuideLine } from '../../utils/dashboardLayoutUtils';

export default function GridSnapOverlay({ guides }: { guides: SnapGuideLine[] }) {
  if (!guides.length) return null;
  return (
    <div className="dashboard-grid-snap-overlay" aria-hidden>
      {guides.map((g, i) => (
        <div
          key={`${g.orientation}-${g.position}-${i}`}
          className={`dashboard-grid-snap-line dashboard-grid-snap-line--${g.orientation}`}
          style={
            g.orientation === 'vertical'
              ? { left: g.position, top: 0, bottom: 0 }
              : { top: g.position, left: 0, right: 0 }
          }
        />
      ))}
    </div>
  );
}
