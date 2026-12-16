import { RefreshCw, WifiOff } from 'lucide-react';
import { RadarOrnament } from './Brand';

export function LoadingScreen() {
  return (
    <div className="state-screen" role="status" aria-live="polite">
      <div className="state-radar">
        <RadarOrnament />
      </div>
      <h1 className="state-title">正在整理国产会员价格</h1>
      <p className="state-copy">收录应用、订阅方案与官方来源，马上就好。</p>
    </div>
  );
}

export function ErrorScreen({ message, onRetry, retrying }: { message: string; onRetry: () => void; retrying?: boolean }) {
  return (
    <div className="state-screen" role="alert">
      <div className="state-icon">
        <WifiOff size={26} aria-hidden="true" />
      </div>
      <h1 className="state-title">价格库没加载出来</h1>
      <p className="state-copy">{message || '请检查网络连接后再试一次。'}</p>
      <button type="button" className="btn btn--primary" onClick={onRetry} disabled={retrying}>
        <RefreshCw size={16} className={retrying ? 'spin' : undefined} aria-hidden="true" />
        {retrying ? '正在重试' : '重新加载价格库'}
      </button>
    </div>
  );
}
