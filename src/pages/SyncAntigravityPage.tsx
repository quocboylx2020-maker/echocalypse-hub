import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarCog,
  Check,
  Copy,
  Database,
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

const FILE_DESCRIPTIONS: Record<DataFileName, string> = {
  account: 'Hồ sơ cấp độ, CP, ngân sách & lịch chạy định kỳ',
  roster: 'Danh sách tướng (Case) & 9 hệ thống tăng CP',
  teams: 'Đội hình 6 vị trí cho 4 chế độ chơi',
  packs: 'Bảng gói nạp, kênh thanh toán & lịch sử chi tiêu',
  news: 'Bản tin sự kiện, banner & Gift Code Global',
  meta_notes: 'Sổ tay nguyên tắc meta & ghi chú tài khoản',
};

const PROMPT_COMMANDS: ReadonlyArray<readonly [QuickPromptTask, string]> = [
  ['audit', 'audit · Kiểm toán CP'],
  ['team', 'team · Đội hình'],
  ['pack', 'pack · Gói nạp'],
  ['news', 'news · Quét tin'],
  ['code', 'code · Gift Code'],
  ['parse-img', 'parse-img · Đọc ảnh'],
  ['parse-video', 'parse-video · Quét video'],
];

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
            ? 'Đã kiểm tra Schema & nhập trọn gói 6 file JSON (đã sao lưu bản cũ).'
            : `Đã kiểm tra Schema & cập nhật ${res.targetFile}.json (đã sao lưu bản cũ).`,
      });
      setImportText('');
    } else {
      setImportMessage({
        ok: false,
        text: `Lỗi Schema: ${res.errors.join(' | ')}`,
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
      {/* Compact Header */}
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Đồng bộ Dữ liệu & Kết nối AI Advisor</h1>
          <p className={styles.pageSubtitle}>
            Quản lý 6 file JSON cục bộ/GitHub Pages, kiểm tra Schema an toàn và tạo lệnh nhanh cho Skill{' '}
            <code>echocalypse-advisor</code>.
          </p>
        </div>

        <div className={styles.tagRow}>
          <button
            type="button"
            id="btn-sync-github-pages"
            className="btn btn-sm btn-ghost"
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
            <RefreshCw size={13} />
            Đồng bộ từ Web
          </button>
          <button
            type="button"
            id="btn-export-full-bundle"
            className="btn btn-sm btn-primary"
            onClick={exportBundle}
          >
            <Download size={14} />
            Xuất trọn gói Backup
          </button>
        </div>
      </div>

      {/* Section 1: Antigravity Quick Prompt Console */}
      <section className="surface-card">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Terminal size={16} color="var(--accent-crimson)" />
            Bảng Lệnh Nhanh <code>echocalypse-advisor</code> (Tiết kiệm Token)
          </h2>
          <button
            type="button"
            id="btn-copy-quick-prompt"
            className="btn btn-sm btn-primary"
            onClick={() => void handleCopyPrompt()}
          >
            {copiedPrompt ? (
              <>
                <Check size={13} /> Đã copy!
              </>
            ) : (
              <>
                <Copy size={13} /> Copy Prompt
              </>
            )}
          </button>
        </div>

        <div
          className={styles.segmentedBar}
          role="tablist"
          aria-label="Chọn lệnh AI"
          style={{ marginBottom: '12px' }}
        >
          {PROMPT_COMMANDS.map(([key, label]) => (
            <button
              key={key}
              id={`btn-prompt-task-${key}`}
              type="button"
              role="tab"
              aria-selected={promptTask === key}
              className={`${styles.segmentBtn} ${promptTask === key ? styles.segmentBtnActive : ''}`}
              onClick={() => setPromptTask(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {promptTask === 'pack' && (
          <div className={styles.formGrid} style={{ marginBottom: '10px', maxWidth: '280px' }}>
            <label className={styles.fieldLabel}>
              <span>Ngân sách dự kiến (VNĐ)</span>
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
          <div className={styles.formGrid} style={{ marginBottom: '10px', maxWidth: '240px' }}>
            <label className={styles.fieldLabel}>
              <span>Số ngày quét gần nhất</span>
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
          <div className={styles.formGrid} style={{ marginBottom: '10px', maxWidth: '260px' }}>
            <label className={styles.fieldLabel}>
              <span>Chế độ đội hình</span>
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
          style={{ minHeight: '90px', fontFamily: 'var(--font-mono)', fontSize: '0.77rem' }}
          readOnly
          value={generatedPrompt}
        />
      </section>

      {/* Section 2: 6-File Data Table + Validated JSON Importer */}
      <div className={styles.twoCol}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className={styles.rowTop}>
            <h2 className={styles.sectionTitle}>
              <Database size={16} color="var(--accent-emerald)" />
              6 Tệp Dữ liệu Hệ thống
            </h2>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {isUsingLocalData
                ? `${overriddenFiles.length} file ghi đè cục bộ`
                : '100% đồng bộ bản Web'}
            </span>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Tệp JSON</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {DATA_FILES.map((file) => {
                  const isLocal = overriddenFiles.includes(file);
                  return (
                    <tr key={file}>
                      <td>
                        <div className="mono-num" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                          {file}.json
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                          {FILE_DESCRIPTIONS[file]}
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {isLocal ? (
                          <span className={`${styles.pill} ${styles.pillAmber}`}>
                            Cục bộ
                          </span>
                        ) : (
                          <span className={`${styles.pill} ${styles.pillEmerald}`}>
                            Bản Web
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div className={styles.tagRow} style={{ justifyContent: 'flex-end' }}>
                          {isLocal && (
                            <button
                              type="button"
                              id={`btn-reset-single-${file}`}
                              className="btn btn-sm btn-ghost"
                              title={`Khôi phục ${file}.json về bản Web`}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Đặt lại riêng ${file}.json về bản gốc trên Web?`
                                  )
                                ) {
                                  void resetSingleFileToRemote(file);
                                }
                              }}
                            >
                              <RotateCcw size={12} />
                            </button>
                          )}
                          <button
                            type="button"
                            id={`btn-export-${file}`}
                            className="btn btn-sm"
                            onClick={() => exportFile(file)}
                          >
                            <Download size={12} />
                            Tải
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <Upload size={16} color="var(--accent-amber)" />
              Nhập JSON & Kiểm tra Schema
            </h2>
          </div>

          <div className={styles.formGrid} style={{ marginBottom: '10px' }}>
            <label className={styles.fieldLabel}>
              <span>Đích nhập dữ liệu</span>
              <select
                id="select-import-target"
                className="select-field"
                value={importTarget}
                onChange={(e) =>
                  setImportTarget(e.target.value as DataFileName | 'auto')
                }
              >
                <option value="auto">Tự nhận diện (File lẻ / Trọn gói)</option>
                {DATA_FILES.map((f) => (
                  <option key={f} value={f}>
                    {f}.json
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.fieldLabel}>
              <span>Tải từ thiết bị</span>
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
                <Upload size={14} /> Chọn file .json
              </button>
            </div>
          </div>

          <textarea
            id="textarea-import-json"
            className="textarea-field"
            placeholder="Dán trực tiếp JSON hoặc khối ```json ... ``` vào đây..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
          />

          {importMessage && (
            <div
              className={importMessage.ok ? styles.infoBox : styles.warningBox}
              style={{ marginTop: '10px' }}
            >
              {importMessage.text}
            </div>
          )}

          <div className={styles.rowTop} style={{ marginTop: '12px' }}>
            <button
              type="button"
              id="btn-submit-import-json"
              className="btn btn-primary"
              onClick={() => handleValidateAndImport(importText)}
            >
              Kiểm tra Schema & Nhập
            </button>

            {safetySnapshot && (
              <button
                type="button"
                id="btn-restore-safety-backup"
                className="btn btn-sm btn-ghost"
                title={`Sao lưu lúc ${safetySnapshot.saved_at.slice(0, 19).replace('T', ' ')}`}
                onClick={() => {
                  restoreLastSafetySnapshot();
                  setImportMessage({
                    ok: true,
                    text: 'Đã khôi phục lại trạng thái từ bản sao lưu an toàn!',
                  });
                }}
              >
                <History size={13} />
                Hoàn tác sao lưu ({safetySnapshot.saved_at.slice(11, 16)})
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Section 3: Cron Schedule Config + Personal Meta Notes */}
      <div className={styles.twoCol}>
        <section className="surface-card">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <CalendarCog size={16} color="var(--accent-sky)" />
              Lịch Quét Định Kỳ (<code>account.json</code>)
            </h2>
            <span
              className={`${styles.pill} ${
                data.account.schedule_config.enabled
                  ? styles.pillEmerald
                  : styles.pillAmber
              }`}
            >
              {data.account.schedule_config.enabled ? 'Đang bật' : 'Tạm dừng'}
            </span>
          </div>

          <p
            style={{
              fontSize: '0.79rem',
              color: 'var(--text-secondary)',
              marginBottom: '12px',
            }}
          >
            Trigger định kỳ đọc cấu hình này để tự động quét tin Global, lọc Gift Code chưa nhập và kiểm tra hạn mức tháng.
          </p>

          <div className={styles.formGrid}>
            <label className={styles.fieldLabel}>
              <span>Trạng thái Trigger</span>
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
              <span>Số ngày quét lùi</span>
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
              <BookOpen size={16} color="var(--accent-amber)" />
              Sổ tay Nguyên tắc Meta ({data.meta_notes.principles.length})
            </h2>
          </div>

          <div className={styles.dividedList} style={{ marginBottom: '12px' }}>
            {data.meta_notes.principles.map((note) => (
              <div
                key={note.id}
                className={styles.listRow}
                style={{ flexDirection: 'column', gap: '4px' }}
              >
                <div className={styles.rowTop} style={{ width: '100%' }}>
                  <strong style={{ fontSize: '0.84rem' }}>{note.title}</strong>
                  <div className={styles.tagRow}>
                    <span className={styles.pill}>{note.tag}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      aria-label={`Xóa ghi chú ${note.title}`}
                      onClick={() => handleDeleteNote(note.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {note.content}
                </p>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div className={styles.formGrid}>
              <input
                type="text"
                className="input-field"
                placeholder="Tiêu đề ghi chú..."
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
              />
              <input
                type="text"
                className="input-field"
                placeholder="Nội dung nhận định meta / mục tiêu..."
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
              />
            </div>
            <button
              type="button"
              id="btn-add-meta-note"
              className="btn btn-sm btn-primary"
              style={{ alignSelf: 'flex-start' }}
              onClick={handleAddNote}
            >
              <Plus size={13} /> Lưu ghi chú
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
