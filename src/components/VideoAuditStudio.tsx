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
  '6. Túi đồ & Shop / Banner',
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
        text: 'Vui lòng chọn tệp video (.mp4, .mov, .webm).',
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
        const target = Math.min(
          vid.duration - 0.1,
          Math.max(0, vid.duration * ratios[i])
        );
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
            ? 'Đã nạp trọn bộ 6 file JSON từ kết quả kiểm toán Video!'
            : `Đã cập nhật ${res.targetFile}.json thành công!`,
      });
      setAuditJsonInput('');
    } else {
      setImportFeedback({
        ok: false,
        text: `Lỗi Schema: ${res.errors.join(' | ')}`,
      });
    }
  };

  const sizeOk = (videoMeta?.sizeMb ?? 0) <= 100;
  const resOk =
    (videoMeta?.height ?? 0) >= 720 || (videoMeta?.width ?? 0) >= 720;

  return (
    <div id="video-audit-studio" className={styles.studioWrap}>
      {/* Step 1: Compact Recording Checklist */}
      <section className="surface-card">
        <div className={commonStyles.sectionHeader}>
          <h2 className={commonStyles.sectionTitle}>
            1. Các màn hình nên lướt trong Video (45–90s · dừng 2s/trang · &lt; 100 MB)
          </h2>
          <span className={`${commonStyles.pill} ${commonStyles.pillEmerald}`}>
            Xử lý cục bộ trên máy
          </span>
        </div>

        <div className={styles.checkPillsGrid}>
          {data.roster.screenshot_capture_guide.map((guide) => (
            <label
              key={guide.id}
              className={`${styles.checkChip} ${guide.captured ? styles.checkChipDone : ''}`}
              title={guide.purpose}
            >
              <input
                type="checkbox"
                checked={guide.captured}
                onChange={() => handleToggleGuide(guide.id)}
              />
              <span
                style={{
                  textDecoration: guide.captured ? 'line-through' : 'none',
                  color: 'var(--text-primary)',
                  fontWeight: 500,
                }}
              >
                {guide.screen_name}
              </span>
            </label>
          ))}
        </div>
      </section>

      {/* Step 2: Video Inspector & PNG Frame Extractor */}
      <section className="surface-card">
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
                <Film size={24} color="var(--accent-gold-bright)" />
                <strong style={{ fontSize: '0.88rem' }}>
                  Chọn hoặc kéo thả video quay tài khoản (.mp4 / .mov)
                </strong>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Kiểm tra dung lượng/độ nét & trích ảnh PNG sắc nét ngay trên trình duyệt
                </span>
                <button
                  type="button"
                  id="btn-select-audit-video"
                  className="btn btn-primary"
                  style={{ marginTop: '4px' }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  Chọn Video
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
                  <div className={commonStyles.tagRow}>
                    <span className={`${commonStyles.pill} mono-num`}>
                      {videoMeta.fileName}
                    </span>
                    {videoMeta.sizeMb !== undefined && (
                      <span
                        className={`${commonStyles.pill} ${sizeOk ? commonStyles.pillEmerald : commonStyles.pillCrimson} mono-num`}
                      >
                        {videoMeta.sizeMb.toFixed(1)} MB {sizeOk ? '✓' : '>100MB'}
                      </span>
                    )}
                    {videoMeta.durationSec !== undefined && (
                      <span className={`${commonStyles.pill} mono-num`}>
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

                <div className={commonStyles.tagRow}>
                  <button
                    type="button"
                    id="btn-capture-video-frame"
                    className="btn btn-sm btn-primary"
                    onClick={handleCaptureCurrent}
                  >
                    <Camera size={13} />
                    Chụp khung hiện tại
                  </button>
                  <button
                    type="button"
                    id="btn-auto-extract-frames"
                    className="btn btn-sm btn-amber"
                    disabled={extracting}
                    onClick={() => void handleAutoExtractSix()}
                  >
                    <Sparkles size={13} />
                    {extracting ? 'Đang trích...' : 'Trích 6 mốc PNG'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Đổi video
                  </button>
                </div>
              </>
            )}
          </div>

          <div>
            <div className={commonStyles.sectionHeader}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                Ảnh khung hình đã trích ({frames.length})
              </span>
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
              <div className={commonStyles.rowCard}>
                <p style={{ fontSize: '0.79rem', color: 'var(--text-secondary)' }}>
                  Nếu video <strong>≤ 100 MB</strong>, gửi thẳng file video kèm Prompt bên dưới vào Antigravity. Nếu video nặng hơn hoặc lướt nhanh, bấm <strong>Trích 6 mốc PNG</strong> để lấy ảnh nét gửi kèm.
                </p>
              </div>
            ) : (
              <div className={styles.framesGrid}>
                {frames.map((frame, idx) => (
                  <div key={frame.id} className={styles.frameCard}>
                    <img
                      src={frame.dataUrl}
                      alt={`Frame ${idx + 1}`}
                      className={styles.frameImg}
                    />
                    <div className={styles.frameBody}>
                      <div className={styles.frameTop}>
                        <span
                          className="mono-num"
                          style={{ color: 'var(--accent-gold-bright)' }}
                        >
                          #{idx + 1} · {formatTime(frame.timeSec)}
                        </span>
                        <div style={{ display: 'flex', gap: '2px' }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ height: '24px', padding: '0 5px' }}
                            onClick={() => handleDownloadFrame(frame, idx)}
                          >
                            <Download size={12} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            style={{ height: '24px', padding: '0 5px' }}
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
                        style={{
                          height: '28px',
                          fontSize: '0.72rem',
                          padding: '0 6px',
                        }}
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
      </section>

      {/* Step 3: Prompt & JSON Import */}
      <div className={commonStyles.twoCol}>
        <section className="surface-card">
          <div className={commonStyles.sectionHeader}>
            <h3 className={commonStyles.sectionTitle}>
              2. Copy Prompt <code>parse-video</code>
            </h3>
            <button
              type="button"
              id="btn-copy-parse-video-prompt"
              className="btn btn-sm btn-primary"
              onClick={() => void handleCopyPrompt()}
            >
              {copiedPrompt ? (
                <>
                  <Check size={13} /> Đã copy
                </>
              ) : (
                <>
                  <Copy size={13} /> Copy Prompt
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
        </section>

        <section className="surface-card">
          <div className={commonStyles.sectionHeader}>
            <h3 className={commonStyles.sectionTitle}>
              3. Dán JSON kết quả vào App
            </h3>
            <button
              type="button"
              id="btn-import-video-audit-json"
              className="btn btn-sm btn-amber"
              onClick={handleImportAuditResult}
            >
              Nạp dữ liệu
            </button>
          </div>
          <textarea
            id="textarea-video-audit-json-result"
            className="textarea-field"
            placeholder="Dán khối JSON kết quả từ Antigravity vào đây..."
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
              style={{ marginTop: '8px', fontSize: '0.79rem' }}
            >
              {importFeedback.text}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
