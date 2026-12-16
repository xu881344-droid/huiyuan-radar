import { Link } from 'react-router-dom';

export function BrandMark({
  size = 28,
  withWordmark = true,
  link = true,
  className = '',
}: {
  size?: number;
  withWordmark?: boolean;
  link?: boolean;
  className?: string;
}) {
  const content = (
    <>
      <img
        className="brand__mark"
        src="./icons/icon-192.png"
        width={size}
        height={size}
        alt=""
        aria-hidden="true"
      />
      {withWordmark && <span className="brand__name">会员雷达</span>}
    </>
  );
  if (link) {
    return (
      <Link to="/" className={`brand ${className}`} aria-label="会员雷达首页">
        {content}
      </Link>
    );
  }
  return <span className={`brand ${className}`}>{content}</span>;
}

/** 装饰性雷达：用于深色 Hero、空状态与详情页背景 */
export function RadarOrnament({ className = '' }: { className?: string }) {
  return (
    <svg className={`radar-ornament ${className}`} viewBox="0 0 300 300" fill="none" aria-hidden="true">
      <circle cx="150" cy="150" r="138" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.5" />
      <circle cx="150" cy="150" r="104" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" />
      <circle cx="150" cy="150" r="70" stroke="currentColor" strokeOpacity="0.26" strokeWidth="1.5" />
      <path d="M150 150 L150 12 A138 138 0 0 1 269 81 Z" fill="currentColor" fillOpacity="0.08" />
      <path d="M150 46 A104 104 0 0 1 240 90" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="249" cy="80" r="14" fill="#FF6A45" fillOpacity="0.16" />
      <circle cx="249" cy="80" r="6.5" fill="#FF6A45" />
      <circle cx="79" cy="198" r="3.2" fill="currentColor" fillOpacity="0.65" />
      <circle cx="207" cy="220" r="2.6" fill="currentColor" fillOpacity="0.45" />
      <circle cx="111" cy="102" r="2.2" fill="currentColor" fillOpacity="0.55" />
    </svg>
  );
}

export function RadarHeroBadge() {
  return (
    <span className="radar-badge" aria-hidden="true">
      <span className="radar-badge__ring" />
      <span className="radar-badge__dot" />
    </span>
  );
}
