import { useState } from 'react';
import { getCategoryMeta } from '../data/editorial';
import type { Service } from '../lib/types';

export function AppIcon({
  service,
  size = 56,
  eager = false,
  className = '',
}: {
  service: Pick<Service, 'name' | 'icon' | 'category'>;
  size?: number;
  eager?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const meta = getCategoryMeta(service.category);
  const src = service.icon ? service.icon.replace(/^\//, '') : '';
  // App Store 合规构建可用 VITE_SAFE_STORE=true：改用自有单字图形，避免第三方图标/商标风险
  const safeMode = import.meta.env.VITE_SAFE_STORE === 'true' || import.meta.env.VITE_SAFE_ICONS === 'true';
  if (safeMode || !src || failed) {
    return (
      <span
        className={`app-icon app-icon--fallback ${className}`}
        style={{
          width: size,
          height: size,
          background: meta.soft,
          color: meta.color,
          fontSize: Math.round(size * 0.4),
          borderRadius: Math.round(size * 0.27),
        }}
        aria-hidden="true"
      >
        {service.name.slice(0, 1)}
      </span>
    );
  }
  return (
    <img
      className={`app-icon ${className}`}
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.27) }}
    />
  );
}
