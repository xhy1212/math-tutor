// ============================================================
// PDF 文本提取 — 动态加载 pdf.js（避免 TLA 构建问题）
// ============================================================

export async function extractPdfText(file: File): Promise<string> {
  try {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    const texts: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ('str' in item ? (item as { str: string }).str : ''))
        .filter(Boolean)
        .join(' ');
      texts.push(pageText);
    }

    return texts.join('\n\n');
  } catch (err) {
    throw new Error(`PDF 提取失败：${err instanceof Error ? err.message : '未知错误'}`);
  }
}
