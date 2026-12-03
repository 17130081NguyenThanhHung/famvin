import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';

export function PWAInstallButton({ label }: { label: string }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { cms } = useAppData();
  const { prefs } = useStudio();
  void cms.uiTranslations;
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const lang = prefs.primaryLanguage;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors hover:opacity-85 min-h-[36px]"
        style={{
          borderColor: 'var(--v-border)',
          backgroundColor: 'var(--v-bg-elevated)',
          color: 'var(--v-text-primary)',
        }}
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={uiLabel(lang, 'pwaGuideTitle')}
        >
          <div
            className="w-full max-w-md rounded-xl border p-6 shadow-xl space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg font-semibold">{uiLabel(lang, 'pwaGuideTitle')}</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={uiLabel(lang, 'close')}
                className="p-2 rounded-lg hover:opacity-75 min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              lang === 'vi' ? (
                <ol className="text-sm space-y-2 list-decimal pl-5" style={{ color: 'var(--v-text-muted)' }}>
                  <li>Chạm biểu tượng <strong>Chia sẻ (Share)</strong> trên thanh công cụ Safari.</li>
                  <li>Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.</li>
                  <li>Nhấn <strong>Thêm</strong> để sử dụng ngoại tuyến như ứng dụng di động.</li>
                </ol>
              ) : (
                <ol className="text-sm space-y-2 list-decimal pl-5" style={{ color: 'var(--v-text-muted)' }}>
                  <li>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</li>
                  <li>Scroll down and choose <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> to pray offline like a native mobile app.</li>
                </ol>
              )
            ) : (
              <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                {lang === 'vi'
                  ? 'Trên Chrome / Edge / Android, chạm biểu tượng Cài đặt ứng dụng trên thanh địa chỉ hoặc trình đơn trình duyệt để lưu Phụng Vụ Vinh Sơn vào màn hình chính và đọc Giờ Kinh ngoại tuyến 7 ngày liên tiếp.'
                  : 'In Chrome, Edge, or Android, tap the Install App icon in the address bar or browser menu to add Vincentian Liturgy to your Home Screen with 7-day offline liturgy caching.'}
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 px-4 rounded-lg text-sm font-medium"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              {uiLabel(lang, 'pwaGotIt')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const { cms } = useAppData();
  const { prefs } = useStudio();
  void cms.uiTranslations;
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-lg"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-border)',
        color: 'var(--v-text-primary)',
      }}
    >
      <WifiOff className="w-3.5 h-3.5" style={{ color: 'var(--v-rubric)' }} aria-hidden="true" />
      <span>{uiLabel(prefs.primaryLanguage, 'offlineBanner')}</span>
    </div>
  );
}
