import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  Film,
  Sparkles,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { copyToClipboard } from '../utils/clipboard';
import {
  buildAntigravityPrompt,
  type VideoPromptMeta,
} from '../utils/promptBuilder';
import commonStyles from '../pages/PageCommon.module.css';
import styles from './VideoAuditStudio.module.css';

interface ExtractedFrame {
  id: string;
  timeSec: number;
  dataUrl: string;
  screenTag: string;
}

const SCREEN_TAGS = [
  '1. Control Room / CP & Tài nguyên',
  '2. Đội hình 6 ô & Relics',
  '3. Kho Cases (MR/UR/SSR) & Carry',
  '4. Vibration Arms / Chimera / Elemenos',
  '5. Affinity / Syndicate / Neolith',
  '6. Túi đồ & Shop / Banner / Gói nạp',
];

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VideoAuditStudio() {
  const { data, updateFile, importRawJson } = useHubData();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<VideoPromptMeta | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [frames, setFrames] = useState<ExtractedFrame[]>([]);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [auditJsonInput, setAuditJsonInput] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const checkedScreens = useMemo(() => {
    if (!data) return [];
    return data.roster.screenshot_capture_guide
      .filter((g) => g.captured)
      .map((g) => g.screen_name);
  }, [data]);

  const promptText = useMemo(() => {
    if (!data) return '';
    return buildAntigravityPrompt('parse-video', data, {
      videoMeta: {
        ...videoMeta,
        keyframeCount: frames.length,
        checkedScreens,
      },
    });
  }, [data, videoMeta, frames.length, checkedScreens]);

  if (!data) return null;

  const loadVideoFile = (file: File) => {
    if (!file.type.startsWith('video/')) {
      setImportFeedback({
        ok: false,
        text: 'Vui lòng chọn đúng tệp video quay màn hình (.mp4, .mov, .webm).',
      });
      return;
    }
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setVideoUrl(nextUrl);
    setFrames([]);
    setVideoMeta({
      fileName: file.name,
      sizeMb: file.size / (1024 * 1024),
    });
    setImportFeedback(null);
  };

  const handleVideoLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    setVideoMeta((prev) => ({
      ...prev,
      durationSec: vid.duration,
      width: vid.videoWidth,
      height: vid.videoHeight,
    }));
  };

  const drawCurrentVideoFrame = (tag: string): ExtractedFrame | null => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0 || vid.videoHeight === 0) return null;
    const maxW = 1280;
    const scale = vid.videoWidth > maxW ? maxW / vid.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vid.videoWidth * scale);
    canvas.height = Math.round(vid.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    return {
      id: `frame-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timeSec: vid.currentTime,
      dataUrl: canvas.toDataURL('image/png'),
      screenTag: tag,
    };
  };

  const handleCaptureCurrent = () => {
    const nextTag = SCREEN_TAGS[frames.length % SCREEN_TAGS.length];
    const shot = drawCurrentVideoFrame(nextTag);
    if (shot) {
      setFrames((prev) => [...prev, shot]);
    }
  };

  const handleAutoExtractSix = async () => {
    const vid = videoRef.current;
    if (!vid || !Number.isFinite(vid.duration) || vid.duration <= 0) return;
    setExtracting(true);
    const originalTime = vid.currentTime;
    const ratios = [0.08, 0.24, 0.42, 0.58, 0.74, 0.9];
    const collected: ExtractedFrame[] = [];

    try {
      vid.pause();
      for (let i = 0; i < ratios.length; i += 1) {
        const target = Math.min(vid.duration - 0.1, Math.max(0, vid.duration * ratios[i]));
        await new Promise<void>((resolve) => {
          const onSeeked = () => {
            vid.removeEventListener('seeked', onSeeked);
            resolve();
          };
          vid.addEventListener('seeked', onSeeked, { once: true });
          vid.currentTime = target;
        });
        const shot = drawCurrentVideoFrame(SCREEN_TAGS[i] || SCREEN_TAGS[0]);
        if (shot) collected.push(shot);
      }
      setFrames(collected);
      vid.currentTime = originalTime;
    } finally {
      setExtracting(false);
    }
  };

  const handleDownloadFrame = (frame: ExtractedFrame, index: number) => {
    const a = document.createElement('a');
    a.href = frame.dataUrl;
    a.download = `echohub_frame_${index + 1}_${formatTime(frame.timeSec).replace(':', 'm')}s.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyPrompt = async () => {
    const ok = await copyToClipboard(promptText);
    if (ok) {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    }
  };

  const handleToggleGuide = (shotId: string) => {
    updateFile('roster', (prev) => ({
      ...prev,
      screenshot_capture_guide: prev.screenshot_capture_guide.map((g) =>
        g.id === shotId ? { ...g, captured: !g.captured } : g
      ),
    }));
  };

  const handleImportAuditResult = () => {
    if (!auditJsonInput.trim()) return;
    const res = importRawJson(auditJsonInput, 'auto');
    if (res.valid) {
      setImportFeedback({
        ok: true,
        text:
          res.kind === 'bundle'
            ? 'Đã nạp trọn bộ 6 file JSON từ kết quả kiểm toán Video thành công (bản cũ đã tự sao lưu)!'
            : `Đã nạp kết quả cập nhật ${res.targetFile}.json thành công (bản cũ đã tự sao lưu)!`,
      });
      setAuditJsonInput('');
    } else {
      setImportFeedback({
        ok: false,
        text: `Lỗi kiểm tra Schema: ${res.errors.join(' | ')}`,
      });
    }
  };

  const sizeOk = (videoMeta?.sizeMb ?? 0) <= 100;
  const resOk = (videoMeta?.height ?? 0) >= 720 || (videoMeta?.width ?? 0) >= 720;
  const durationOk =
    (videoMeta?.durationSec ?? 0) >= 15 && (videoMeta?.durationSec ?? 0) <= 120;

  return (
    <section id="video-audit-studio" className={styles.studioCard}>
      <div className={styles.headerRow}>
        <div>
          <h2 className={styles.studioTitle}>
            <Video
              size={19}
              color="var(--accent-crimson)"
              style={{ flexShrink: 0 }}
            />
            <span>
              Trạm Kiểm toán Video Toàn bộ Tài khoản (<code>parse-video</code>)
            </span>
          </h2>
          <p className={styles.studioSub}>
            Tải video quay sơ lược 1 vòng con acc (45–90s) vào đây để kiểm tra độ nét & dung lượng, trích nhanh khung hình PNG mốc nét nhất ngay trên trình duyệt, tạo prompt <code>parse-video</code> 1 chạm gửi Antigravity phân tích <strong>Ưu điểm · Nhược điểm · Mỏ CP thiếu · Cách khắc phục</strong> và dán JSON kết quả cập nhật ngược lại Web App.
          </p>
        </div>
        <span className={`${commonStyles.pill} ${commonStyles.pillAmber}`}>
          Xử lý 100% cục bộ · Không tải video lên máy chủ ngoài
        </span>
      </div>

      {/* Step 1: 5-Segment Recording Checklist */}
      <div>
        <div
          style={{
            fontSize: '0.77rem',
            fontFamily: 'var(--font-mono)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--accent-gold-bright)',
            marginBottom: '8px',
          }}
        >
          Bước 1 — Kịch bản quay 1 video chuẩn (dừng 2–3 giây mỗi màn hình, 720p–1080p, &lt; 100 MB)
        </div>
        <div className={styles.checklistGrid}>
          {data.roster.screenshot_capture_guide.map((guide) => (
            <label key={guide.id} className={styles.checkItem}>
              <input
                type="checkbox"
                checked={guide.captured}
                onChange={() => handleToggleGuide(guide.id)}
                style={{ marginTop: '3px', width: '16px', height: '16px' }}
              />
              <div>
                <strong
                  style={{
                    textDecoration: guide.captured ? 'line-through' : 'none',
                  }}
                >
                  {guide.screen_name}
                </strong>
                <span>{guide.purpose}</span>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Step 2: Dropzone + Video Player + Keyframe Extractor */}
      <div className={styles.videoGrid}>
        <div className={styles.playerBox}>
          <input
            ref={fileInputRef}
            id="input-video-audit-file"
            type="file"
            accept="video/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadVideoFile(f);
              e.target.value = '';
            }}
          />

          {!videoUrl ? (
            <div
              className={`${styles.dropzone} ${isDragging ? styles.dropzoneActive : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) loadVideoFile(f);
              }}
            >
              <Film size={28} color="var(--accent-gold-bright)" />
              <strong>Chọn hoặc kéo thả video quay màn hình Echocalypse (.mp4 / .mov)</strong>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', maxWidth: '420px' }}>
                Trình duyệt sẽ tự đo dung lượng, thời lượng, độ phân giải và cho phép bạn chụp nhanh khung hình PNG sắc nét ngay tại chỗ.
              </p>
              <button
                type="button"
                id="btn-select-audit-video"
                className="btn btn-primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} />
                Chọn Video Tài khoản
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                playsInline
                className={styles.videoElement}
                onLoadedMetadata={handleVideoLoadedMetadata}
              />

              {videoMeta && (
                <div className={styles.metaRow}>
                  <span className={`${commonStyles.pill} mono-num`}>
                    {videoMeta.fileName}
                  </span>
                  {videoMeta.sizeMb !== undefined && (
                    <span
                      className={`${commonStyles.pill} ${sizeOk ? commonStyles.pillEmerald : commonStyles.pillCrimson} mono-num`}
                    >
                      {videoMeta.sizeMb.toFixed(1)} MB{' '}
                      {sizeOk ? '✓ Chuẩn gửi Antigravity' : '⚠ > 100 MB (nên dùng ảnh trích)'}
                    </span>
                  )}
                  {videoMeta.durationSec !== undefined && (
                    <span
                      className={`${commonStyles.pill} ${durationOk ? commonStyles.pillEmerald : commonStyles.pillAmber} mono-num`}
                    >
                      {formatTime(videoMeta.durationSec)}
                    </span>
                  )}
                  {videoMeta.width && videoMeta.height ? (
                    <span
                      className={`${commonStyles.pill} ${resOk ? commonStyles.pillEmerald : commonStyles.pillAmber} mono-num`}
                    >
                      {videoMeta.width}×{videoMeta.height}
                    </span>
                  ) : null}
                </div>
              )}

              <div className={styles.actionRow}>
                <button
                  type="button"
                  id="btn-capture-video-frame"
                  className="btn btn-sm btn-primary"
                  onClick={handleCaptureCurrent}
                >
                  <Camera size={14} />
                  Chụp khung hình hiện tại
                </button>
                <button
                  type="button"
                  id="btn-auto-extract-frames"
                  className="btn btn-sm btn-amber"
                  disabled={extracting}
                  onClick={() => void handleAutoExtractSix()}
                >
                  <Sparkles size={14} />
                  {extracting ? 'Đang trích khung hình...' : 'Tự động trích 6 mốc ảnh'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Đổi video khác
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right Side: Captured Keyframes Preview or Guidance */}
        <div className={styles.subPanel}>
          <div className={commonStyles.rowTop}>
            <strong style={{ fontSize: '0.88rem' }}>
              Khung hình trích xuất từ Video ({frames.length})
            </strong>
            {frames.length > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setFrames([])}
              >
                Xóa hết
              </button>
            )}
          </div>

          {frames.length === 0 ? (
            <p style={{ fontSize: '0.81rem', color: 'var(--text-secondary)' }}>
              <strong>Mẹo thực chiến:</strong> Nếu video dưới <strong>100 MB</strong>, bạn gửi thẳng file video kèm Prompt <code>parse-video</code> bên dưới vào Antigravity. Nếu video nặng hơn 100 MB hoặc có trang lướt nhanh, bấm <strong>Tự động trích 6 mốc ảnh</strong> (hoặc tua đến từng màn hình rồi bấm <strong>Chụp khung hình hiện tại</strong>) để tải các tấm PNG sắc nét gửi kèm!
            </p>
          ) : (
            <div className={styles.framesGrid}>
              {frames.map((frame, idx) => (
                <div key={frame.id} className={styles.frameCard}>
                  <img
                    src={frame.dataUrl}
                    alt={`Khung hình ${idx + 1}`}
                    className={styles.frameImg}
                  />
                  <div className={styles.frameBody}>
                    <div className={styles.frameTop}>
                      <span className="mono-num" style={{ color: 'var(--accent-gold-bright)' }}>
                        #{idx + 1} · {formatTime(frame.timeSec)}
                      </span>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          style={{ minHeight: '26px', padding: '2px 6px' }}
                          title="Tải ảnh PNG này"
                          onClick={() => handleDownloadFrame(frame, idx)}
                        >
                          <Download size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          style={{ minHeight: '26px', padding: '2px 6px' }}
                          title="Xóa khung hình"
                          onClick={() =>
                            setFrames((prev) =>
                              prev.filter((f) => f.id !== frame.id)
                            )
                          }
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <select
                      className="select-field"
                      style={{ minHeight: '30px', fontSize: '0.73rem', padding: '3px 6px' }}
                      value={frame.screenTag}
                      onChange={(e) =>
                        setFrames((prev) =>
                          prev.map((f) =>
                            f.id === frame.id
                              ? { ...f, screenTag: e.target.value }
                              : f
                          )
                        )
                      }
                    >
                      {SCREEN_TAGS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Step 3 & Step 4: Copy parse-video Prompt + Paste Analyzed JSON back */}
      <div className={styles.workflowGrid}>
        <div className={styles.subPanel}>
          <div className={commonStyles.rowTop}>
            <strong style={{ fontSize: '0.88rem' }}>
              Bước 2 — Copy Prompt <code>parse-video</code> gửi kèm Video vào Antigravity
            </strong>
            <button
              type="button"
              id="btn-copy-parse-video-prompt"
              className="btn btn-sm btn-primary"
              onClick={() => void handleCopyPrompt()}
            >
              {copiedPrompt ? (
                <>
                  <Check size={14} /> Đã copy!
                </>
              ) : (
                <>
                  <Copy size={14} /> Copy Prompt Video
                </>
              )}
            </button>
          </div>
          <textarea
            id="textarea-parse-video-prompt"
            className="textarea-field"
            readOnly
            value={promptText}
          />
        </div>

        <div className={styles.subPanel}>
          <div className={commonStyles.rowTop}>
            <strong style={{ fontSize: '0.88rem' }}>
              Bước 3 — Dán JSON kết quả sau khi Antigravity phân tích Video
            </strong>
            <button
              type="button"
              id="btn-import-video-audit-json"
              className="btn btn-sm btn-amber"
              onClick={handleImportAuditResult}
            >
              Kiểm tra Schema & Nạp ngay
            </button>
          </div>
          <textarea
            id="textarea-video-audit-json-result"
            className="textarea-field"
            placeholder="Sau khi xác nhận OK, dán khối JSON (lẻ từng file hoặc trọn gói bundle, hỗ trợ cả khung ```json ... ```) mà Antigravity trả về vào đây..."
            value={auditJsonInput}
            onChange={(e) => setAuditJsonInput(e.target.value)}
          />
          {importFeedback && (
            <div
              className={
                importFeedback.ok
                  ? commonStyles.rowCard
                  : commonStyles.warningBox
              }
              style={{ fontSize: '0.81rem' }}
            >
              {importFeedback.text}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
