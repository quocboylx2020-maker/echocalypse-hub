import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarCog,
  Check,
  Copy,
  Download,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { useHubData } from '../hooks/useHubData';
import { copyToClipboard } from '../utils/clipboard';
import {
  buildAntigravityPrompt,
  type QuickPromptTask,
} from '../utils/promptBuilder';
import { DATA_FILES } from '../utils/schemaValidator';
import type { DataFileName, MetaNoteItem } from '../types/schemas';
import styles from './PageCommon.module.css';

const FILE_LABELS: Record<DataFileName, string> = {
  account: 'account.json (Hồ sơ & Lịch định kỳ)',
  roster: 'roster.json (Kho tướng & 9 hệ CP)',
  teams: 'teams.json (Đội hình 4 chế độ)',
  packs: 'packs.json (Gói nạp & Chi tiêu)',
  news: 'news.json (Bản tin & Gift Code)',
  meta_notes: 'meta_notes.json (Ghi chú Meta)',
};

export function SyncAntigravityPage() {
  const {
    data,
    isUsingLocalData,
    overriddenFiles,
    safetySnapshot,
    updateFile,
    exportFile,
    exportBundle,
    importRawJson,
    syncBackToRemoteWeb,
    resetSingleFileToRemote,
    restoreLastSafetySnapshot,
  } = useHubData();

  const [promptTask, setPromptTask] = useState<QuickPromptTask>('audit');
  const [promptBudget, setPromptBudget] = useState<number>(
    () => data?.account.budget_vnd_event ?? 250000
  );
  const [promptNewsDays, setPromptNewsDays] = useState<number>(7);
  const [promptTeamMode, setPromptTeamMode] = useState<string>('All');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [importTarget, setImportTarget] = useState<DataFileName | 'auto'>('auto');
  const [importText, setImportText] = useState('');
  const [importMessage, setImportMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');

  const generatedPrompt = useMemo(() => {
    if (!data) return '';
    return buildAntigravityPrompt(promptTask, data, {
      customBudgetVnd: promptBudget,
      newsDays: promptNewsDays,
      teamMode: promptTeamMode,
    });
  }, [promptTask, data, promptBudget, promptNewsDays, promptTeamMode]);

  if (!data) return null;

  const handleCopyPrompt = async () => {
    const ok = await copyToClipboard(generatedPrompt);
    if (ok) {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    }
  };

  const handleValidateAndImport = (raw: string) => {
    if (!raw.trim()) return;
    const res = importRawJson(raw, importTarget);
    if (res.valid) {
      setImportMessage({
        ok: true,
        text:
          res.kind === 'bundle'
            ? 'Đã xác thực schema & nhập trọn bộ 6 file JSON thành công (bản cũ đã được sao lưu tự động)!'
            : `Đã xác thực schema & cập nhật ${res.targetFile}.json thành công (bản cũ đã được sao lưu tự động)!`,
      });
      setImportText('');
    } else {
      setImportMessage({
        ok: false,
        text: `Không vượt qua kiểm tra Schema: ${res.errors.join(' | ')}`,
      });
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    handleValidateAndImport(text);
    e.target.value = '';
  };

  const handleAddNote = () => {
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;
    const entry: MetaNoteItem = {
      id: `note-${Date.now()}`,
      title: newNoteTitle.trim(),
      tag: 'Ghi chú Cá nhân',
      content: newNoteContent.trim(),
      updated_at: new Date().toISOString(),
    };
    updateFile('meta_notes', (prev) => ({
      ...prev,
      principles: [entry, ...prev.principles],
    }));
    setNewNoteTitle('');
    setNewNoteContent('');
  };

  const handleDeleteNote = (id: string) => {
    updateFile('meta_notes', (prev) => ({
      ...prev,
      principles: prev.principles.filter((n) => n.id !== id),
    }));
  };

  return (
    <div className={styles.pageStack}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>
            Đồng bộ, Sao lưu & Kết nối Custom Skill Antigravity
          </h1>
          <p className={styles.pageSubtitle}>
            Tạo Prompt nhanh cho 7 lệnh <code>echocalypse-advisor</code> (gồm cả <code>parse-video</code> kiểm toán toàn acc), xuất/nhập file JSON có kiểm tra Schema và cấu hình lịch chạy định kỳ (<code>account.json</code>).
          </p>
        </div>
      </div>

      {/* Quick Prompt Builder for Antigravity */}
      <section className="surface-card">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Terminal size={18} color="var(--accent-crimson)" />
            Trình Tạo Prompt Nhanh Gửi Antigravity (Tiết kiệm Token)
          </h2>
          <button
            type="button"
            id="btn-copy-quick-prompt"
            className="btn btn-primary"
            onClick={() => void handleCopyPrompt()}
          >
            {copiedPrompt ? (
              <>
                <Check size={15} /> Đã copy Prompt!
              </>
            ) : (
              <>
                <Copy size={15} /> Copy Prompt 1 Chạm
              </>
            )}
          </button>
        </div>

        <div className={styles.tabPills} style={{ marginBottom: '12px' }}>
          {(
            [
              ['audit', '1. audit (Kiểm toán CP)'],
              ['team', '2. team (Tối ưu Đội hình)'],
              ['pack', '3. pack (Tư vấn Gói nạp)'],
              ['news', '4. news (Quét Tin Global)'],
              ['code', '5. code (Lọc Gift Code)'],
              ['parse-img', '6. parse-img (Đọc Ảnh Game)'],
              ['parse-video', '7. parse-video (Quét Video Acc)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              id={`btn-prompt-task-${key}`}
              type="button"
              className={`${styles.tabPillBtn} ${promptTask === key ? styles.tabPillActive : ''}`}
              onClick={() => setPromptTask(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {promptTask === 'pack' && (
          <div className={styles.formGrid} style={{ marginBottom: '10px' }}>
            <label className={styles.fieldLabel}>
              <span>Ngân sách muốn hỏi (VNĐ)</span>
              <input
                type="number"
                step={25000}
                min={0}
                className="input-field mono-num"
                value={promptBudget}
                onChange={(e) => setPromptBudget(Number(e.target.value) || 0)}
              />
            </label>
          </div>
        )}

        {promptTask === 'news' && (
          <div className={styles.formGrid} style={{ marginBottom: '10px' }}>
            <label className={styles.fieldLabel}>
              <span>Số ngày quét tin gần nhất</span>
              <input
                type="number"
                min={1}
                max={30}
                className="input-field mono-num"
                value={promptNewsDays}
                onChange={(e) => setPromptNewsDays(Number(e.target.value) || 7)}
              />
            </label>
          </div>
        )}

        {promptTask === 'team' && (
          <div className={styles.formGrid} style={{ marginBottom: '10px' }}>
            <label className={styles.fieldLabel}>
              <span>Chế độ đội hình cần hỏi</span>
              <select
                className="select-field"
                value={promptTeamMode}
                onChange={(e) => setPromptTeamMode(e.target.value)}
              >
                <option value="All">Tất cả chế độ (All)</option>
                <option value="PvE">PvE Đẩy map</option>
                <option value="Boss">Boss / Syndicate</option>
                <option value="PvP">PvP Arena</option>
              </select>
            </label>
          </div>
        )}

        <textarea
          id="textarea-generated-prompt"
          className="textarea-field"
          readOnly
          value={generatedPrompt}
        />
      </section>

      {/* Export & Safe Validated Import */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Download size={18} color="var(--accent-emerald)" />
              Xuất Dữ liệu (Export Lẻ hoặc Gộp)
            </h2>
          </div>

          <button
            type="button"
            id="btn-export-full-bundle"
            className="btn btn-primary"
            style={{ width: '100%', marginBottom: '14px' }}
            onClick={exportBundle}
          >
            <Download size={16} />
            Xuất trọn gói echocalypse_backup_YYYYMMDD.json
          </button>

          <div className={styles.itemList}>
            {DATA_FILES.map((file) => {
              const isLocal = overriddenFiles.includes(file);
              return (
                <div key={file} className={styles.rowCard}>
                  <div className={styles.rowTop}>
                    <span style={{ fontSize: '0.86rem' }}>
                      {FILE_LABELS[file]}
                      {isLocal && (
                        <span
                          className={`${styles.pill} ${styles.pillAmber}`}
                          style={{ marginLeft: '6px' }}
                        >
                          Đã sửa cục bộ
                        </span>
                      )}
                    </span>
                    <div className={styles.tagRow}>
                      {isLocal && (
                        <button
                          type="button"
                          id={`btn-reset-single-${file}`}
                          className="btn btn-sm btn-ghost"
                          title={`Đặt lại riêng ${file}.json về bản gốc trên Web`}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Đặt lại riêng ${file}.json về bản gốc trên Web? Bản cục bộ của các file khác vẫn được giữ nguyên.`
                              )
                            ) {
                              void resetSingleFileToRemote(file);
                            }
                          }}
                        >
                          <RotateCcw size={12} />
                          Về bản Web
                        </button>
                      )}
                      <button
                        type="button"
                        id={`btn-export-${file}`}
                        className="btn btn-sm"
                        onClick={() => exportFile(file)}
                      >
                        Tải {file}.json
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Upload size={18} color="var(--accent-amber)" />
              Nhập Dữ liệu (Import Có Kiểm tra Schema)
            </h2>
          </div>

          <div className={styles.formGrid} style={{ marginBottom: '10px' }}>
            <label className={styles.fieldLabel}>
              <span>Loại dữ liệu nhập</span>
              <select
                id="select-import-target"
                className="select-field"
                value={importTarget}
                onChange={(e) =>
                  setImportTarget(e.target.value as DataFileName | 'auto')
                }
              >
                <option value="auto">Tự động nhận diện (File lẻ hoặc Bản gộp)</option>
                {DATA_FILES.map((f) => (
                  <option key={f} value={f}>
                    {f}.json
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.fieldLabel}>
              <span>Chọn file .json từ máy</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => void handleUploadFile(e)}
              />
              <button
                type="button"
                id="btn-trigger-file-upload"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} /> Chọn file JSON...
              </button>
            </div>
          </div>

          <textarea
            id="textarea-import-json"
            className="textarea-field"
            placeholder="Hoặc dán trực tiếp nội dung JSON (hỗ trợ cả khối ```json ... ```) vào đây để kiểm tra Schema & Nhập..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />

          {importMessage && (
            <div
              className={importMessage.ok ? styles.rowCard : styles.warningBox}
              style={{ marginTop: '10px' }}
            >
              {importMessage.text}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: '8px',
              marginTop: '12px',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              id="btn-submit-import-json"
              className="btn btn-primary"
              onClick={() => handleValidateAndImport(importText)}
            >
              Kiểm tra Schema & Nhập
            </button>

            <button
              type="button"
              id="btn-sync-github-pages"
              className="btn btn-amber"
              onClick={() => {
                if (
                  window.confirm(
                    'Nạp lại toàn bộ dữ liệu gốc từ GitHub Pages (public/data/*.json)? Bản cục bộ hiện tại sẽ được sao lưu dự phòng trước.'
                  )
                ) {
                  void syncBackToRemoteWeb();
                }
              }}
            >
              <RefreshCw size={14} />
              Đồng bộ lại theo dữ liệu GitHub Pages
            </button>
          </div>

          {safetySnapshot && (
            <div className={styles.rowCard} style={{ marginTop: '14px' }}>
              <div className={styles.rowTop}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  <History
                    size={13}
                    style={{ verticalAlign: 'text-bottom', marginRight: '5px' }}
                  />
                  Bản sao lưu tự động gần nhất:{' '}
                  <code>
                    {safetySnapshot.saved_at.slice(0, 19).replace('T', ' ')}
                  </code>{' '}
                  ({safetySnapshot.reason})
                </span>
                <button
                  type="button"
                  id="btn-restore-safety-backup"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    restoreLastSafetySnapshot();
                    setImportMessage({
                      ok: true,
                      text: 'Đã khôi phục lại trạng thái từ bản sao lưu an toàn!',
                    });
                  }}
                >
                  Hoàn tác bản sao lưu
                </button>
              </div>
            </div>
          )}

          <div
            style={{
              marginTop: '10px',
              fontSize: '0.78rem',
              color: 'var(--text-muted)',
            }}
          >
            Trạng thái hiện tại:{' '}
            {isUsingLocalData
              ? `Đang có ${overriddenFiles.length} file ghi đè trong localStorage (${overriddenFiles.join(', ')}).`
              : 'Đang đọc trực tiếp dữ liệu gốc từ public/data/*.json.'}
          </div>
        </section>
      </div>

      {/* Periodic Schedule Config (public/data/account.json) + Meta Notes */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <CalendarCog
                size={18}
                color="var(--accent-sky)"
                style={{ flexShrink: 0 }}
              />
              <span>
                Cấu hình Lịch Chạy Định Kỳ (<code>account.json</code>)
              </span>
            </h2>
          </div>
          <p
            style={{
              fontSize: '0.83rem',
              color: 'var(--text-secondary)',
              marginBottom: '12px',
            }}
          >
            Scheduled Trigger trong Antigravity sẽ đọc mục{' '}
            <code>schedule_config</code> này mỗi khi chạy định kỳ để tự động quét bản tin Global & lọc Gift Code chưa nhập.
          </p>

          <div className={styles.formGrid}>
            <label className={styles.fieldLabel}>
              <span>Trạng thái chạy tự động</span>
              <select
                className="select-field"
                value={data.account.schedule_config.enabled ? 'on' : 'off'}
                onChange={(e) =>
                  updateFile('account', (prev) => ({
                    ...prev,
                    schedule_config: {
                      ...prev.schedule_config,
                      enabled: e.target.value === 'on',
                    },
                  }))
                }
              >
                <option value="on">Đang bật (Enabled)</option>
                <option value="off">Tạm dừng (Paused)</option>
              </select>
            </label>

            <label className={styles.fieldLabel}>
              <span>Biểu thức Cron (Giờ VN)</span>
              <input
                type="text"
                className="input-field mono-num"
                value={data.account.schedule_config.cron_expression}
                onChange={(e) =>
                  updateFile('account', (prev) => ({
                    ...prev,
                    schedule_config: {
                      ...prev.schedule_config,
                      cron_expression: e.target.value,
                    },
                  }))
                }
              />
            </label>

            <label className={styles.fieldLabel}>
              <span>Khung ngày quét tin</span>
              <input
                type="number"
                min={1}
                max={30}
                className="input-field mono-num"
                value={data.account.schedule_config.news_lookback_days}
                onChange={(e) =>
                  updateFile('account', (prev) => ({
                    ...prev,
                    schedule_config: {
                      ...prev.schedule_config,
                      news_lookback_days: Math.max(
                        1,
                        Number(e.target.value) || 7
                      ),
                    },
                  }))
                }
              />
            </label>
          </div>
        </section>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <BookOpen
                size={18}
                color="var(--accent-amber)"
                style={{ flexShrink: 0 }}
              />
              <span>
                Sổ tay Nguyên tắc Meta & Ghi chú (<code>meta_notes.json</code>)
              </span>
            </h2>
          </div>

          <div className={styles.itemList} style={{ marginBottom: '12px' }}>
            {data.meta_notes.principles.map((note) => (
              <div key={note.id} className={styles.rowCard}>
                <div className={styles.rowTop}>
                  <strong>{note.title}</strong>
                  <div className={styles.tagRow}>
                    <span className={styles.pill}>{note.tag}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      aria-label={`Xóa ghi chú ${note.title}`}
                      onClick={() => handleDeleteNote(note.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {note.content}
                </p>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <input
              type="text"
              className="input-field"
              placeholder="Tiêu đề ghi chú mới..."
              value={newNoteTitle}
              onChange={(e) => setNewNoteTitle(e.target.value)}
            />
            <input
              type="text"
              className="input-field"
              placeholder="Nội dung nhận định meta / mục tiêu cá nhân..."
              value={newNoteContent}
              onChange={(e) => setNewNoteContent(e.target.value)}
            />
            <button
              type="button"
              id="btn-add-meta-note"
              className="btn btn-sm btn-primary"
              style={{ alignSelf: 'flex-start' }}
              onClick={handleAddNote}
            >
              <Plus size={14} /> Lưu ghi chú
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
