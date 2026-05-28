import { useState } from 'react';
import { ocrImage } from '../../services/ai/qwen';
import { extractPdfText } from '../../services/storage/pdfExtract';
import {
  loadKnowledgeBase,
  addKnowledgeEntry,
  removeKnowledgeEntry,
  type KnowledgeEntry,
} from '../../services/storage/knowledgeBase';
import './ProfilePage.css';

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB 单张图片上限
const MAX_PDF_SIZE = 20 * 1024 * 1024; // 20MB PDF 上限

interface ProfilePageProps {
  onBack: () => void;
  onSettings: () => void;
}

export default function ProfilePage({ onBack, onSettings }: ProfilePageProps) {
  const [entries, setEntries] = useState<KnowledgeEntry[]>(loadKnowledgeBase);
  const [addOpen, setAddOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState('');
  const [viewEntry, setViewEntry] = useState<KnowledgeEntry | null>(null);

  const refresh = () => setEntries(loadKnowledgeBase());

  const showStatus = (msg: string) => {
    setStatus(msg);
    setTimeout(() => setStatus(''), 3000);
  };

  // 上传图片 → MiMo OCR → 存入知识库（支持多张）
  const handleUploadImage = () => {
    setAddOpen(false);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.onchange = async () => {
      const files = Array.from(input.files || []);
      if (files.length === 0) return;

      // 文件校验：过滤非图片和超大文件
      const validFiles = files.filter(f => {
        if (!f.type.startsWith('image/')) {
          showStatus(`${f.name} 不是有效的图片文件，已跳过`);
          return false;
        }
        if (f.size > MAX_IMAGE_SIZE) {
          showStatus(`${f.name} 超过 10MB 限制，已跳过`);
          return false;
        }
        return true;
      });

      if (validFiles.length === 0) return;
      setProcessing(true);

      let done = 0;
      for (const file of validFiles) {
        showStatus(`正在识别 ${file.name}（${done + 1}/${files.length}）...`);
        try {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          });
          const text = await ocrImage(dataUrl);
          addKnowledgeEntry({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2),
            name: file.name,
            type: 'image',
            content: text,
            addedAt: new Date().toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),
          });
          done++;
        } catch (err) {
          showStatus(`${file.name} 识别失败: ${(err as Error).message}`);
        }
      }
      refresh();
      showStatus(`完成：${done}/${files.length} 张识别成功`);
      setProcessing(false);
      input.remove();
    };
    input.click();
  };

  // 上传 PDF → 提取文本 → 存入知识库
  const handleUploadPdf = () => {
    setAddOpen(false);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;

      // 文件校验：类型和大小
      if (file.type && file.type !== 'application/pdf') {
        showStatus(`${file.name} 不是有效的 PDF 文件`);
        input.remove();
        return;
      }
      if (file.size > MAX_PDF_SIZE) {
        showStatus(`${file.name} 超过 20MB 限制`);
        input.remove();
        return;
      }

      setProcessing(true);
      showStatus(`正在提取 ${file.name}...`);
      try {
        const text = await extractPdfText(file);
        addKnowledgeEntry({
          id: Date.now().toString(36),
          name: file.name,
          type: 'pdf',
          content: text,
          addedAt: new Date().toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),
        });
        refresh();
        showStatus(`${file.name} 导入完成（${text.length} 字）`);
      } catch (err) {
        showStatus(`导入失败: ${(err as Error).message}`);
      } finally {
        setProcessing(false);
        input.remove();
      }
    };
    input.click();
  };

  const handleDelete = (id: string) => {
    removeKnowledgeEntry(id);
    refresh();
  };

  return (
    <div className="profile">
      {/* 顶栏 */}
      <header className="profile__header">
        <button className="profile__back" onClick={onBack} aria-label="返回">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <span className="profile__title">个人中心</span>
        <button className="profile__settings-btn" onClick={onSettings} aria-label="设置">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
          </svg>
        </button>
      </header>

      {status && <div className="profile__status">{status}</div>}

      <div className="profile__body">
        {/* 头像 */}
        <div className="profile__avatar">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
          </svg>
        </div>
        <p className="profile__name">学习者</p>

        {/* 核心知识库 */}
        <div className="kb">
          <div className="kb__header">
            <h3 className="kb__title">核心知识库</h3>
            <p className="kb__desc">上传教材图片或 PDF，AI 基于这些内容进行教学</p>
          </div>

          <div className="kb__subject">
            <div className="kb__subject-header">
              <div className="kb__subject-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
                </svg>
              </div>
              <div className="kb__subject-info">
                <span className="kb__subject-name">高等数学</span>
                <span className="kb__subject-count">{entries.length} 份资料</span>
              </div>
              <button className="kb__add-btn" onClick={() => setAddOpen(!addOpen)} disabled={processing} aria-label="添加资料">
                {processing ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="32" className="kb__spinner" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                )}
              </button>
            </div>

            {addOpen && (
              <div className="kb__add-menu">
                <button className="kb__add-option" onClick={handleUploadImage}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
                  </svg>
                  <span>上传图片（OCR）</span>
                </button>
                <button className="kb__add-option" onClick={handleUploadPdf}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6" />
                  </svg>
                  <span>上传 PDF</span>
                </button>
              </div>
            )}

            {entries.length > 0 ? (
              <div className="kb__list">
                {entries.map(e => (
                  <div key={e.id} className="kb__item" onClick={() => setViewEntry(e)}>
                    <div className={`kb__item-icon kb__item-icon--${e.type === 'pdf' ? 'file' : 'image'}`}>
                      {e.type === 'pdf' ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6" />
                        </svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
                        </svg>
                      )}
                    </div>
                    <div className="kb__item-info">
                      <span className="kb__item-name">{e.name}</span>
                      <span className="kb__item-date">{e.type === 'image' ? 'OCR 识别' : 'PDF 提取'} · {e.content.length} 字 · {e.addedAt}</span>
                    </div>
                    <button className="kb__item-del" onClick={(ev) => { ev.stopPropagation(); handleDelete(e.id); }} aria-label="删除">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="kb__empty">
                <p>还没有添加资料</p>
                <p>点击 + 上传教材图片或 PDF，AI 将基于这些内容进行教学</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 资料内容浮层 */}
      {viewEntry && (
        <div className="viewer" onClick={() => setViewEntry(null)}>
          <div className="viewer__card" onClick={e => e.stopPropagation()}>
            <div className="viewer__header">
              <span className="viewer__title">{viewEntry.name}</span>
              <button className="viewer__close" onClick={() => setViewEntry(null)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="viewer__body">
              <pre className="viewer__content">{viewEntry.content}</pre>
              <p className="viewer__date">添加于 {viewEntry.addedAt} · {viewEntry.content.length} 字</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
