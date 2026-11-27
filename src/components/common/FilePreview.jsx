import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Columns,
  Download,
  Edit3,
  Eraser,
  FileSpreadsheet,
  FileText,
  Italic,
  List,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  Underline,
  Undo2,
  X,
} from "lucide-react";

const MAX_ROWS = 300;
const FONT_FAMILIES = [
  "Times New Roman",
  "Arial",
  "Calibri",
  "Tahoma",
  "Verdana",
];
const FONT_SIZES = ["10", "11", "12", "13", "14", "16", "18", "20", "24"];

async function loadBuffer(url) {
  const res = await fetch(url);
  const type = res.headers.get("content-type") || "";
  if (!res.ok || type.includes("text/html"))
    throw new Error("Không tìm thấy file");
  return res.arrayBuffer();
}
/** Tự động sửa lỗi nền đen và lỗi kéo giãn dấu cách khi căn đều (justify) trong file Word */
function fixDocxDisplayGlitches(rootEl) {
  if (!rootEl) return;

  rootEl.querySelectorAll("section.docx, p, span, div, td, th").forEach((el) => {
    const style = window.getComputedStyle(el);
    const match = style.backgroundColor && style.backgroundColor.match(/\d+/g);
    if (match && match.length >= 3) {
      const [r, g, b] = match.map(Number);
      const alpha = match[3] !== undefined ? Number(match[3]) : 1;
      if (alpha > 0.2 && r < 60 && g < 60 && b < 60) {
        el.style.backgroundColor = el.tagName === "SECTION" ? "#ffffff" : "transparent";
        el.style.color = "#0f172a";
      }
    }
    if (style.color === "rgb(255, 255, 255)") {
      el.style.color = "#0f172a";
    }
  });

  rootEl.querySelectorAll("p").forEach((p) => {
    p.style.textAlignLast = "left";
    const computedAlign = window.getComputedStyle(p).textAlign;
    if (computedAlign === "justify" && p.querySelector("br")) {
      p.style.textAlign = "left";
    }
  });
}
function getExcelColName(index) {
  let name = "";
  let n = index;
  while (n >= 0) {
    name = String.fromCharCode((n % 26) + 65) + name;
    n = Math.floor(n / 26) - 1;
  }
  return name;
}

/** Mở hộp thoại in sạch cho nội dung HTML (ẩn URL và ngày giờ mặc định của trình duyệt) */
/** Mở hộp thoại in sạch cho nội dung HTML (ẩn URL mặc định và giữ đúng lề giấy A4) */
function printHtmlContent(bodyHtml, extraCss = "") {
  const printFrame = document.createElement("iframe");
  printFrame.style.position = "fixed";
  printFrame.style.right = "0";
  printFrame.style.bottom = "0";
  printFrame.style.width = "0";
  printFrame.style.height = "0";
  printFrame.style.border = "0";
  document.body.appendChild(printFrame);

  const frameDoc = printFrame.contentWindow.document;
  frameDoc.open();
  frameDoc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title></title>
        <style>
          @page {
            size: A4 portrait;
            margin: 0;
          }
          body {
            font-family: "Times New Roman", Arial, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 0;
          }
          .docx-wrapper {
            background: transparent !important;
            padding: 0 !important;
            display: block !important;
          }
          .docx-wrapper > section.docx {
            width: 100% !important;
            max-width: 210mm !important;
            min-height: auto !important;
            box-sizing: border-box !important;
            box-shadow: none !important;
            margin: 0 auto !important;
          }
          .excel-print-wrap {
            padding: 15mm;
          }
          table.excel-print { border-collapse: collapse; width: 100%; font-size: 12px; font-family: Calibri, Arial, sans-serif; }
          table.excel-print th, table.excel-print td { border: 1px solid #94a3b8; padding: 5px 8px; }
          table.excel-print th { background-color: #f1f5f9; }
          ${extraCss}
        </style>
      </head>
      <body>${bodyHtml}</body>
    </html>
  `);
  frameDoc.close();

  printFrame.contentWindow.focus();
  setTimeout(() => {
    printFrame.contentWindow.print();
    setTimeout(() => document.body.removeChild(printFrame), 1000);
  }, 300);
}

function Message({ children }) {
  return (
    <p className="rounded-xl bg-slate-100 p-6 text-sm text-slate-500">
      {children}
    </p>
  );
}

/* ==================== TRÌNH XEM PDF ==================== */
function PdfPreview({ doc }) {
  const url = doc.fileUrl;
  const [available, setAvailable] = useState(null);
  const frameRef = useRef(null);

  useEffect(() => {
    loadBuffer(url).then(
      () => setAvailable(true),
      () => setAvailable(false),
    );
  }, [url]);

  const handlePrint = () => {
    try {
      frameRef.current?.contentWindow?.focus();
      frameRef.current?.contentWindow?.print();
    } catch {
      const win = window.open(url, "_blank");
      win?.addEventListener("load", () => win.print());
    }
  };

  if (available === null)
    return <div className="h-64 animate-pulse rounded-xl bg-slate-100" />;
  if (!available) return <Message>Chưa có file PDF để xem trước.</Message>;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-2">
        <span className="text-xs font-semibold text-slate-700">
          Trình xem PDF • {doc.fileName || doc.title}
        </span>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-3.5 w-3.5" />
          In tài liệu
        </button>
      </div>
      <iframe
        ref={frameRef}
        src={url}
        title={doc.title || "Xem trước tài liệu"}
        className="h-[75vh] w-full border-0"
      />
    </div>
  );
}

/* ==================== GIAO DIỆN MICROSOFT WORD (CỬA SỔ SỬA RIÊNG) ==================== */
function DocxPreview({ doc }) {
  const url = doc.fileUrl;
  const storageKey = `thanhbac_word_app_${doc.id || url}`;
  const previewRef = useRef(null);
  const modalEditorRef = useRef(null);

  const [status, setStatus] = useState("loading");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialHtml, setModalInitialHtml] = useState("");
  const [hasLocalEdit, setHasLocalEdit] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [fontFamily, setFontFamily] = useState("Times New Roman");
  const [fontSize, setFontSize] = useState("13");

  // Nạp file gốc hoặc bản đã sửa vào khung xem trước trên trang
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    (async () => {
      try {
        const savedHtml = localStorage.getItem(storageKey);
        if (savedHtml && previewRef.current) {
          previewRef.current.innerHTML = savedHtml;
          if (!cancelled) {
            setHasLocalEdit(true);
            setStatus("ready");
          }
          return;
        }

        const buffer = await loadBuffer(url);
        const { renderAsync } = await import("docx-preview");
        if (cancelled || !previewRef.current) return;
        previewRef.current.innerHTML = "";
        await renderAsync(buffer, previewRef.current, undefined, {
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
        });
        fixDocxDisplayGlitches(previewRef.current);
        if (!cancelled) {
          setHasLocalEdit(false);
          setStatus("ready");
        }
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url, storageKey, reloadTick]);

  // Nạp nội dung vào cửa sổ soạn thảo khi bấm Sửa
  useEffect(() => {
    if (!isModalOpen || !modalEditorRef.current) return;
    modalEditorRef.current.innerHTML = modalInitialHtml;
    fixDocxDisplayGlitches(modalEditorRef.current);
    const wrapper =
      modalEditorRef.current.querySelector(".docx-wrapper") ||
      modalEditorRef.current;
    wrapper.contentEditable = "true";
    wrapper.style.outline = "none";
    wrapper.focus();
  }, [isModalOpen, modalInitialHtml]);

  // Đóng cửa sổ khi bấm phím Esc
  useEffect(() => {
    if (!isModalOpen) return;
    const onEsc = (e) => {
      if (e.key === "Escape") setIsModalOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [isModalOpen]);

  const handleOpenEditorModal = () => {
    if (!previewRef.current) return;
    setModalInitialHtml(previewRef.current.innerHTML);
    setSavedNotice(false);
    setIsModalOpen(true);
  };

  const execFormat = (command, value = null) => {
    document.execCommand("styleWithCSS", false, true);
    document.execCommand(command, false, value);
  };

  const applyExactFontSize = (ptValue) => {
    setFontSize(ptValue);
    document.execCommand("styleWithCSS", false, false);
    document.execCommand("fontSize", false, "7");
    if (!modalEditorRef.current) return;
    const fontEls = modalEditorRef.current.querySelectorAll('font[size="7"]');
    fontEls.forEach((el) => {
      const span = document.createElement("span");
      span.style.fontSize = `${ptValue}pt`;
      span.innerHTML = el.innerHTML;
      el.parentNode?.replaceChild(span, el);
    });
  };

  const handleSaveInModal = () => {
    if (!modalEditorRef.current) return;
    const clone = modalEditorRef.current.cloneNode(true);
    const wrapper = clone.querySelector(".docx-wrapper");
    if (wrapper) wrapper.removeAttribute("contenteditable");
    const cleanHtml = clone.innerHTML;

    localStorage.setItem(storageKey, cleanHtml);
    if (previewRef.current) {
      previewRef.current.innerHTML = cleanHtml;
    }
    setHasLocalEdit(true);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleModalKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        handleSaveInModal();
      } else if (key === "b") {
        e.preventDefault();
        execFormat("bold");
      } else if (key === "i") {
        e.preventDefault();
        execFormat("italic");
      } else if (key === "u") {
        e.preventDefault();
        execFormat("underline");
      } else if (key === "l") {
        e.preventDefault();
        execFormat("justifyLeft");
      } else if (key === "e") {
        e.preventDefault();
        execFormat("justifyCenter");
      } else if (key === "r") {
        e.preventDefault();
        execFormat("justifyRight");
      } else if (key === "j") {
        e.preventDefault();
        execFormat("justifyFull");
      }
    }
  };

  const handleResetOriginal = () => {
    localStorage.removeItem(storageKey);
    setHasLocalEdit(false);
    setIsModalOpen(false);
    setReloadTick((t) => t + 1);
  };

  const handleDownloadEdited = () => {
    const sourceEl = isModalOpen ? modalEditorRef.current : previewRef.current;
    if (!sourceEl) return;
    const clone = sourceEl.cloneNode(true);
    const wrapper = clone.querySelector(".docx-wrapper");
    if (wrapper) wrapper.removeAttribute("contenteditable");

    const fullHtml = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office'
            xmlns:w='urn:schemas-microsoft-com:office:word'
            xmlns='http://www.w3.org/TR/REC-html40'>
      <head><meta charset='utf-8'></head>
      <body>${clone.innerHTML}</body>
      </html>`;
    const blob = new Blob(["\ufeff", fullHtml], {
      type: "application/msword",
    });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    const baseName = (doc.fileName || doc.title || "tai-lieu").replace(
      /\.docx?$/i,
      "",
    );
    a.download = `${baseName}_da_sua.doc`;
    a.click();
    URL.revokeObjectURL(blobUrl);
  };

  const handlePrintPreview = () => {
    if (!previewRef.current) return;
    printHtmlContent(previewRef.current.innerHTML);
  };

  const handlePrintInModal = () => {
    if (!modalEditorRef.current) return;
    printHtmlContent(modalEditorRef.current.innerHTML);
  };

  if (status === "error") {
    return (
      <Message>Không thể xem trước file Word. Hãy tải xuống để mở.</Message>
    );
  }

  return (
    <>
      {/* Khung xem trước trên trang chi tiết */}
      <div className="overflow-hidden rounded-xl border border-slate-300 bg-[#e2e8f0] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#185abd] px-4 py-2 text-white">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-blue-200" />
            <span className="text-xs font-semibold sm:text-sm">
              {doc.fileName || doc.title}
            </span>
            {hasLocalEdit && (
              <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[11px] font-medium text-amber-200 ring-1 ring-amber-300/40">
                Bản sửa cá nhân
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleOpenEditorModal}
              className="inline-flex items-center gap-1 rounded bg-white px-3 py-1 text-xs font-semibold text-[#185abd] shadow-sm hover:bg-blue-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Sửa văn bản
            </button>

            {hasLocalEdit && (
              <>
                <button
                  type="button"
                  onClick={handleResetOriginal}
                  className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-white/25"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Khôi phục gốc
                </button>
                <button
                  type="button"
                  onClick={handleDownloadEdited}
                  className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải bản đã sửa
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handlePrintPreview}
              className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25"
            >
              <Printer className="h-3.5 w-3.5" />
              In
            </button>
          </div>
        </div>

        {status === "loading" && (
          <div className="h-80 animate-pulse bg-slate-200" />
        )}

        <div
          ref={previewRef}
          className={`max-h-[75vh] overflow-auto bg-[#cbd5e1] p-2 sm:p-4 ${
            status === "ready" ? "" : "hidden"
          }`}
        />
      </div>

      {/* CỬA SỔ SOẠN THẢO WORD TOÀN MÀN HÌNH */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-900/75 p-2 sm:p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="mx-auto flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Thanh tiêu đề cửa sổ Word */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#185abd] px-4 py-2.5 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-blue-200" />
                <span className="truncate text-sm font-semibold">
                  Chỉnh sửa: {doc.fileName || doc.title}
                </span>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/30 px-2 py-0.5 text-xs font-medium text-emerald-100">
                    <Check className="h-3 w-3" />
                    Đã lưu trên máy
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveInModal}
                  title="Lưu bản sửa (Ctrl + S)"
                  className="inline-flex items-center gap-1 rounded bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-600"
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu (Ctrl+S)
                </button>

                <button
                  type="button"
                  onClick={handlePrintInModal}
                  className="inline-flex items-center gap-1 rounded bg-white px-3 py-1.5 text-xs font-semibold text-[#185abd] hover:bg-blue-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In tài liệu
                </button>

                <button
                  type="button"
                  onClick={handleDownloadEdited}
                  className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải về
                </button>

                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  title="Đóng cửa sổ (Esc)"
                  className="ml-1 rounded-lg p-1.5 text-white/80 hover:bg-white/20 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Thanh công cụ Ribbon định dạng chữ */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-300 bg-[#f3f4f6] px-3 py-2 text-slate-700">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("undo");
                }}
                title="Hoàn tác (Ctrl+Z)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("redo");
                }}
                title="Làm lại (Ctrl+Y)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <Redo2 className="h-4 w-4" />
              </button>

              <span className="h-4 w-px bg-slate-300" />

              <select
                aria-label="Phông chữ"
                value={fontFamily}
                onChange={(e) => {
                  setFontFamily(e.target.value);
                  execFormat("fontName", e.target.value);
                }}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                {FONT_FAMILIES.map((f) => (
                  <option key={f} value={f} style={{ fontFamily: f }}>
                    {f}
                  </option>
                ))}
              </select>

              <select
                aria-label="Cỡ chữ"
                value={fontSize}
                onChange={(e) => applyExactFontSize(e.target.value)}
                className="w-16 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                {FONT_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s} pt
                  </option>
                ))}
              </select>

              <span className="h-4 w-px bg-slate-300" />

              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("bold");
                }}
                title="In đậm (Ctrl+B)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("italic");
                }}
                title="In nghiêng (Ctrl+I)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("underline");
                }}
                title="Gạch chân (Ctrl+U)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <Underline className="h-4 w-4" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("removeFormat");
                }}
                title="Xóa định dạng"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <Eraser className="h-4 w-4" />
              </button>

              <span className="h-4 w-px bg-slate-300" />

              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("justifyLeft");
                }}
                title="Căn lề trái (Ctrl+L)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <AlignLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("justifyCenter");
                }}
                title="Căn giữa (Ctrl+E)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <AlignCenter className="h-4 w-4" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("justifyRight");
                }}
                title="Căn lề phải (Ctrl+R)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <AlignRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("justifyFull");
                }}
                title="Căn đều 2 bên (Ctrl+J)"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <AlignJustify className="h-4 w-4" />
              </button>

              <span className="h-4 w-px bg-slate-300" />

              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  execFormat("insertUnorderedList");
                }}
                title="Danh sách gạch đầu dòng"
                className="rounded p-1.5 hover:bg-slate-200"
              >
                <List className="h-4 w-4" />
              </button>
            </div>

            {/* Vùng trang giấy A4 soạn thảo trong cửa sổ */}
            <div
              ref={modalEditorRef}
              onKeyDown={handleModalKeyDown}
              onInput={() => {
                const sel = window.getSelection();
                const node = sel?.anchorNode;
                const p =
                  node?.nodeType === 1
                    ? node.closest("p")
                    : node?.parentElement?.closest("p");
                if (p && window.getComputedStyle(p).textAlign === "justify") {
                  p.style.textAlign = "left";
                }
              }}
              className="flex-1 overflow-auto bg-[#cbd5e1] p-3 sm:p-6"
            />
          </div>
        </div>
      )}
    </>
  );
}

/* ==================== GIAO DIỆN MICROSOFT EXCEL (CỬA SỔ SỬA RIÊNG) ==================== */
/* ==================== GIAO DIỆN MICROSOFT EXCEL (CỬA SỔ SỬA RIÊNG) ==================== */
function XlsxPreview({ doc }) {
  const url = doc.fileUrl;
  const storageKey = `thanhbac_excel_app_${doc.id || url}`;

  const [sheets, setSheets] = useState(null);
  const [cellStyles, setCellStyles] = useState({});
  const [active, setActive] = useState(0);
  const [error, setError] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [hasLocalEdit, setHasLocalEdit] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [selectedCell, setSelectedCell] = useState({ r: 0, c: 0 });

  useEffect(() => {
    let cancelled = false;
    setSheets(null);
    setCellStyles({});
    setError(false);
    setActive(0);
    setSelectedCell({ r: 0, c: 0 });

    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.sheets)) {
          setSheets(parsed.sheets);
          setCellStyles(parsed.cellStyles || {});
          setHasLocalEdit(true);
          return;
        }
      } catch {
        localStorage.removeItem(storageKey);
      }
    }

    setHasLocalEdit(false);
    (async () => {
      try {
        const buffer = await loadBuffer(url);
        const XLSX = await import("xlsx");
        const wb = XLSX.read(buffer, { type: "array" });
        const data = wb.SheetNames.map((name) => ({
          name,
          rows: XLSX.utils.sheet_to_json(wb.Sheets[name], {
            header: 1,
            defval: "",
            raw: false,
          }),
        }));
        if (!cancelled) setSheets(data);
      } catch {
        if (!cancelled) setError(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url, storageKey, reloadTick]);

  // Đóng cửa sổ khi bấm phím Esc
  useEffect(() => {
    if (!isModalOpen) return;
    const onEsc = (e) => {
      if (e.key === "Escape") setIsModalOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [isModalOpen]);

  if (error)
    return (
      <Message>Không thể xem trước file Excel. Hãy tải xuống để mở.</Message>
    );
  if (!sheets)
    return <div className="h-64 animate-pulse rounded-xl bg-slate-100" />;

  const currentSheet = sheets[active] || { name: "Sheet1", rows: [] };
  const { rows } = currentSheet;
  const shown = rows.slice(0, MAX_ROWS);
  const colCount = Math.max(8, ...shown.map((r) => r.length));
  const displayRows = shown.length > 0 ? shown : [Array(colCount).fill("")];

  const activeStyleKey = `${active}-${selectedCell.r}-${selectedCell.c}`;
  const currentCellStyle = cellStyles[activeStyleKey] || {
    fontFamily: "Calibri",
    fontSize: "13",
    bold: selectedCell.r === 0,
    italic: false,
    underline: false,
    align: "left",
  };

  const activeCellRef = `${getExcelColName(selectedCell.c)}${selectedCell.r + 1}`;
  const activeCellValue = displayRows[selectedCell.r]?.[selectedCell.c] ?? "";

  const updateSelectedCellStyle = (patch) => {
    setCellStyles((prev) => ({
      ...prev,
      [activeStyleKey]: {
        ...currentCellStyle,
        ...patch,
      },
    }));
  };

  const handleCellChange = (rIdx, cIdx, value) => {
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== active) return sheet;
        const baseRows =
          sheet.rows.length > 0 ? sheet.rows : [Array(colCount).fill("")];
        const updatedRows = baseRows.map((row, r) => {
          if (r !== rIdx) return row;
          const fullRow = Array.from({ length: colCount }, (_, i) => row[i] ?? "");
          fullRow[cIdx] = value;
          return fullRow;
        });
        return { ...sheet, rows: updatedRows };
      }),
    );
  };

  const handleAddRow = () => {
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== active) return sheet;
        return {
          ...sheet,
          rows: [...sheet.rows, Array(colCount).fill("")],
        };
      }),
    );
  };

  const handleAddCol = () => {
    setSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== active) return sheet;
        return {
          ...sheet,
          rows: sheet.rows.map((r) => [...r, ""]),
        };
      }),
    );
  };

  const handleSaveLocal = () => {
    localStorage.setItem(storageKey, JSON.stringify({ sheets, cellStyles }));
    setHasLocalEdit(true);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleExcelKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        handleSaveLocal();
      } else if (key === "b") {
        e.preventDefault();
        updateSelectedCellStyle({ bold: !currentCellStyle.bold });
      } else if (key === "i") {
        e.preventDefault();
        updateSelectedCellStyle({ italic: !currentCellStyle.italic });
      } else if (key === "u") {
        e.preventDefault();
        updateSelectedCellStyle({ underline: !currentCellStyle.underline });
      } else if (key === "l") {
        e.preventDefault();
        updateSelectedCellStyle({ align: "left" });
      } else if (key === "e") {
        e.preventDefault();
        updateSelectedCellStyle({ align: "center" });
      } else if (key === "r") {
        e.preventDefault();
        updateSelectedCellStyle({ align: "right" });
      }
    }
  };

  const handleResetOriginal = () => {
    localStorage.removeItem(storageKey);
    setCellStyles({});
    setIsModalOpen(false);
    setReloadTick((t) => t + 1);
  };

  const handleDownloadEdited = async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    sheets.forEach((s) => {
      const ws = XLSX.utils.aoa_to_sheet(s.rows || []);
      XLSX.utils.book_append_sheet(wb, ws, s.name || "Sheet1");
    });
    const baseName = (doc.fileName || doc.title || "bang-tinh").replace(
      /\.xlsx?$/i,
      "",
    );
    XLSX.writeFile(wb, `${baseName}_da_sua.xlsx`);
  };

  const handlePrint = () => {
    const rowsHtml = displayRows
      .map(
        (row, rIdx) =>
          `<tr>${Array.from({ length: colCount }, (_, cIdx) => {
            const tag = rIdx === 0 ? "th" : "td";
            const val = row[cIdx] ?? "";
            const st = cellStyles[`${active}-${rIdx}-${cIdx}`];
            const inlineCss = st
              ? `font-family:${st.fontFamily};font-size:${st.fontSize}px;font-weight:${st.bold ? "700" : "400"};font-style:${st.italic ? "italic" : "normal"};text-decoration:${st.underline ? "underline" : "none"};text-align:${st.align};`
              : "";
            return `<${tag} style="${inlineCss}">${val}</${tag}>`;
          }).join("")}</tr>`,
      )
      .join("");
    const sheetTitle =
      sheets.length > 1
        ? `${doc.title || "Bảng tính"} - ${currentSheet.name}`
        : doc.title || "Bảng tính";
    printHtmlContent(
      `<div class="excel-print-wrap"><h3>${sheetTitle}</h3><table class="excel-print">${rowsHtml}</table></div>`,
    );
  };

  return (
    <>
      {/* Khung xem trước Excel trên trang chi tiết */}
      <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#107c41] px-4 py-2 text-white">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-emerald-200" />
            <span className="text-xs font-semibold sm:text-sm">
              {doc.fileName || doc.title}
            </span>
            {hasLocalEdit && (
              <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[11px] font-medium text-amber-200 ring-1 ring-amber-300/40">
                Bản sửa cá nhân
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSavedNotice(false);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded bg-white px-3 py-1 text-xs font-semibold text-[#107c41] shadow-sm hover:bg-emerald-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Sửa bảng tính
            </button>

            {hasLocalEdit && (
              <>
                <button
                  type="button"
                  onClick={handleResetOriginal}
                  className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-white/25"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Khôi phục gốc
                </button>
                <button
                  type="button"
                  onClick={handleDownloadEdited}
                  className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải bản đã sửa
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25"
            >
              <Printer className="h-3.5 w-3.5" />
              In
            </button>
          </div>
        </div>

        {/* Lưới xem trước */}
        <div className="max-h-[68vh] overflow-auto bg-white">
          <table className="min-w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="sticky top-0 z-20 bg-[#f1f5f9] text-slate-600">
                <th className="sticky left-0 z-30 w-10 border border-slate-300 bg-[#e2e8f0] p-1 text-center text-[11px] font-semibold">
                  ◢
                </th>
                {Array.from({ length: colCount }, (_, c) => (
                  <th
                    key={c}
                    className="min-w-[110px] border border-slate-300 bg-[#f1f5f9] px-2 py-1 text-center text-xs font-semibold"
                  >
                    {getExcelColName(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayRows.map((row, r) => (
                <tr key={r}>
                  <td className="sticky left-0 z-10 border border-slate-300 bg-[#f1f5f9] px-2 py-1 text-center text-xs font-medium text-slate-500">
                    {r + 1}
                  </td>
                  {Array.from({ length: colCount }, (_, c) => {
                    const st = cellStyles[`${active}-${r}-${c}`];
                    const inlineStyle = {
                      fontFamily: st?.fontFamily || "inherit",
                      fontSize: st?.fontSize ? `${st.fontSize}px` : "inherit",
                      fontWeight:
                        st?.bold !== undefined
                          ? st.bold
                            ? "700"
                            : "400"
                          : r === 0
                            ? "600"
                            : "400",
                      fontStyle: st?.italic ? "italic" : "normal",
                      textDecoration: st?.underline ? "underline" : "none",
                      textAlign: st?.align || "left",
                    };
                    return (
                      <td
                        key={c}
                        onDoubleClick={() => {
                          setSelectedCell({ r, c });
                          setIsModalOpen(true);
                        }}
                        style={inlineStyle}
                        className={`whitespace-nowrap border border-slate-200 px-2.5 py-1 text-slate-800 ${
                          r === 0 ? "bg-slate-50" : "bg-white"
                        }`}
                      >
                        {row[c] ?? ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Thanh chuyển Sheet */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-300 bg-[#f1f5f9] px-2 py-1">
          {sheets.map((s, i) => (
            <button
              key={s.name}
              onClick={() => setActive(i)}
              className={`whitespace-nowrap rounded-b-md border-x border-b px-3.5 py-1 text-xs font-medium ${
                i === active
                  ? "border-slate-300 border-t-2 border-t-[#107c41] bg-white font-semibold text-[#107c41]"
                  : "border-transparent text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* CỬA SỔ CHỈNH SỬA EXCEL TOÀN MÀN HÌNH */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-900/75 p-2 sm:p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            onKeyDown={handleExcelKeyDown}
            className="mx-auto flex h-full w-full max-w-7xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Thanh tiêu đề cửa sổ Excel */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#107c41] px-4 py-2.5 text-white">
              <div className="flex min-w-0 items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-200" />
                <span className="truncate text-sm font-semibold">
                  Chỉnh sửa: {doc.fileName || doc.title}
                </span>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 rounded bg-white/20 px-2 py-0.5 text-xs font-medium text-emerald-100">
                    <Check className="h-3 w-3" />
                    Đã lưu trên máy
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm dòng
                </button>
                <button
                  type="button"
                  onClick={handleAddCol}
                  className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25"
                >
                  <Columns className="h-3.5 w-3.5" />
                  Thêm cột
                </button>
                <button
                  type="button"
                  onClick={handleSaveLocal}
                  title="Lưu bảng tính (Ctrl + S)"
                  className="inline-flex items-center gap-1 rounded bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-sm hover:bg-amber-300"
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu (Ctrl+S)
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1 rounded bg-white px-3 py-1.5 text-xs font-semibold text-[#107c41] hover:bg-emerald-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In tài liệu
                </button>
                <button
                  type="button"
                  onClick={handleDownloadEdited}
                  className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải về
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  title="Đóng cửa sổ (Esc)"
                  className="ml-1 rounded-lg p-1.5 text-white/80 hover:bg-white/20 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Thanh công cụ định dạng Excel */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-300 bg-[#f3f4f6] px-3 py-2 text-slate-700">
              <select
                aria-label="Phông chữ ô"
                value={currentCellStyle.fontFamily}
                onChange={(e) =>
                  updateSelectedCellStyle({ fontFamily: e.target.value })
                }
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none"
              >
                {["Calibri", ...FONT_FAMILIES].map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <select
                aria-label="Cỡ chữ ô"
                value={currentCellStyle.fontSize}
                onChange={(e) =>
                  updateSelectedCellStyle({ fontSize: e.target.value })
                }
                className="w-16 rounded border border-slate-300 bg-white px-1.5 py-1 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none"
              >
                {FONT_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <span className="h-4 w-px bg-slate-300" />

              <button
                type="button"
                onClick={() =>
                  updateSelectedCellStyle({ bold: !currentCellStyle.bold })
                }
                title="In đậm (Ctrl+B)"
                className={`rounded p-1.5 ${
                  currentCellStyle.bold
                    ? "bg-emerald-200 text-emerald-900"
                    : "hover:bg-slate-200"
                }`}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateSelectedCellStyle({ italic: !currentCellStyle.italic })
                }
                title="In nghiêng (Ctrl+I)"
                className={`rounded p-1.5 ${
                  currentCellStyle.italic
                    ? "bg-emerald-200 text-emerald-900"
                    : "hover:bg-slate-200"
                }`}
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateSelectedCellStyle({
                    underline: !currentCellStyle.underline,
                  })
                }
                title="Gạch chân (Ctrl+U)"
                className={`rounded p-1.5 ${
                  currentCellStyle.underline
                    ? "bg-emerald-200 text-emerald-900"
                    : "hover:bg-slate-200"
                }`}
              >
                <Underline className="h-4 w-4" />
              </button>

              <span className="h-4 w-px bg-slate-300" />

              <button
                type="button"
                onClick={() => updateSelectedCellStyle({ align: "left" })}
                title="Căn trái (Ctrl+L)"
                className={`rounded p-1.5 ${
                  currentCellStyle.align === "left"
                    ? "bg-emerald-200 text-emerald-900"
                    : "hover:bg-slate-200"
                }`}
              >
                <AlignLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => updateSelectedCellStyle({ align: "center" })}
                title="Căn giữa (Ctrl+E)"
                className={`rounded p-1.5 ${
                  currentCellStyle.align === "center"
                    ? "bg-emerald-200 text-emerald-900"
                    : "hover:bg-slate-200"
                }`}
              >
                <AlignCenter className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => updateSelectedCellStyle({ align: "right" })}
                title="Căn phải (Ctrl+R)"
                className={`rounded p-1.5 ${
                  currentCellStyle.align === "right"
                    ? "bg-emerald-200 text-emerald-900"
                    : "hover:bg-slate-200"
                }`}
              >
                <AlignRight className="h-4 w-4" />
              </button>
            </div>

            {/* Thanh công thức fx */}
            <div className="flex items-center border-b border-slate-300 bg-[#f8fafc] text-xs">
              <div className="w-16 border-r border-slate-300 bg-white px-2 py-1.5 text-center font-mono font-semibold text-slate-700">
                {activeCellRef}
              </div>
              <div className="border-r border-slate-300 px-2.5 py-1.5 font-serif italic font-bold text-slate-400">
                fx
              </div>
              <input
                type="text"
                value={activeCellValue}
                onChange={(e) =>
                  handleCellChange(selectedCell.r, selectedCell.c, e.target.value)
                }
                placeholder="Nhập nội dung cho ô đang chọn..."
                className="flex-1 bg-white px-3 py-1.5 text-xs text-slate-800 focus:outline-none"
              />
            </div>

            {/* Lưới ô tính toàn màn hình */}
            <div className="flex-1 overflow-auto bg-white">
              <table className="min-w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="sticky top-0 z-20 bg-[#f1f5f9] text-slate-600">
                    <th className="sticky left-0 z-30 w-10 border border-slate-300 bg-[#e2e8f0] p-1 text-center text-[11px] font-semibold">
                      ◢
                    </th>
                    {Array.from({ length: colCount }, (_, c) => (
                      <th
                        key={c}
                        className={`min-w-[120px] border border-slate-300 px-2 py-1 text-center text-xs font-semibold ${
                          selectedCell.c === c
                            ? "bg-emerald-100 text-[#107c41]"
                            : "bg-[#f1f5f9]"
                        }`}
                      >
                        {getExcelColName(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayRows.map((row, r) => (
                    <tr key={r}>
                      <td
                        className={`sticky left-0 z-10 border border-slate-300 px-2 py-1 text-center text-xs font-medium ${
                          selectedCell.r === r
                            ? "bg-emerald-100 font-bold text-[#107c41]"
                            : "bg-[#f1f5f9] text-slate-500"
                        }`}
                      >
                        {r + 1}
                      </td>
                      {Array.from({ length: colCount }, (_, c) => {
                        const isSelected =
                          selectedCell.r === r && selectedCell.c === c;
                        const st = cellStyles[`${active}-${r}-${c}`];
                        const inlineStyle = {
                          fontFamily: st?.fontFamily || "inherit",
                          fontSize: st?.fontSize ? `${st.fontSize}px` : "inherit",
                          fontWeight:
                            st?.bold !== undefined
                              ? st.bold
                                ? "700"
                                : "400"
                              : r === 0
                                ? "600"
                                : "400",
                          fontStyle: st?.italic ? "italic" : "normal",
                          textDecoration: st?.underline ? "underline" : "none",
                          textAlign: st?.align || "left",
                        };

                        return (
                          <td
                            key={c}
                            onClick={() => setSelectedCell({ r, c })}
                            className={`border border-slate-200 p-0 text-slate-800 ${
                              r === 0 ? "bg-slate-50" : "bg-white"
                            } ${
                              isSelected
                                ? "relative z-10 ring-2 ring-inset ring-[#107c41]"
                                : ""
                            }`}
                          >
                            <input
                              type="text"
                              value={row[c] ?? ""}
                              style={inlineStyle}
                              onFocus={() => setSelectedCell({ r, c })}
                              onChange={(e) =>
                                handleCellChange(r, c, e.target.value)
                              }
                              className="w-full bg-transparent px-2.5 py-1.5 text-slate-900 focus:bg-emerald-50/40 focus:outline-none"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Thanh chuyển Sheet dưới cùng */}
            <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-300 bg-[#f1f5f9] px-2 py-1.5">
              {sheets.map((s, i) => (
                <button
                  key={s.name}
                  onClick={() => {
                    setActive(i);
                    setSelectedCell({ r: 0, c: 0 });
                  }}
                  className={`whitespace-nowrap rounded-b-md border-x border-b px-3.5 py-1 text-xs font-medium ${
                    i === active
                      ? "border-slate-300 border-t-2 border-t-[#107c41] bg-white font-semibold text-[#107c41]"
                      : "border-transparent text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </> 
  );
}

const previews = {
  PDF: PdfPreview,
  DOCX: DocxPreview,
  DOC: DocxPreview,
  XLSX: XlsxPreview,
  XLS: XlsxPreview,
};

export default function FilePreview({ doc }) {
  const Preview = previews[doc.fileType?.toUpperCase()];
  if (!Preview)
    return (
      <Message>
        Định dạng này chưa hỗ trợ xem trước. Hãy tải xuống để mở.
      </Message>
    );
  return <Preview key={doc.fileUrl} doc={doc} />;
}