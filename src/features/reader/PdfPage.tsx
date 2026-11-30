import { memo, useEffect, useRef, useState } from 'react';
import { TextLayer, type PDFDocumentProxy, type PDFPageProxy, type RenderTask } from 'pdfjs-dist';

interface Props {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  /** Unscaled size used until this page's real size is known. */
  fallbackSize: { width: number; height: number };
  /** Only pages near the viewport are rendered; others release their canvas. */
  active: boolean;
  filter: string;
  blend: 'normal' | 'multiply';
  background: string;
}

const MAX_CANVAS_PIXELS = 16_000_000;

function PdfPageImpl({ pdf, pageNumber, scale, fallbackSize, active, filter, blend, background }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(fallbackSize);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const textDiv = textRef.current;
    if (!canvas || !textDiv) return;

    if (!active) {
      canvas.width = 0;
      canvas.height = 0;
      textDiv.replaceChildren();
      return;
    }

    let cancelled = false;
    let page: PDFPageProxy | undefined;
    let task: RenderTask | undefined;
    let textLayer: TextLayer | undefined;

    (async () => {
      page = await pdf.getPage(pageNumber);
      if (cancelled) return;
      setRendered(false);
      const base = page.getViewport({ scale: 1 });
      setSize({ width: base.width, height: base.height });

      const viewport = page.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const ratio = Math.min(dpr, Math.sqrt(MAX_CANVAS_PIXELS / (viewport.width * viewport.height)));
      const renderViewport = page.getViewport({ scale: scale * ratio });
      canvas.width = Math.floor(renderViewport.width);
      canvas.height = Math.floor(renderViewport.height);

      task = page.render({ canvas, viewport: renderViewport });
      await task.promise;
      if (cancelled) return;
      setRendered(true);

      textDiv.replaceChildren();
      textLayer = new TextLayer({ textContentSource: page.streamTextContent(), container: textDiv, viewport });
      await textLayer.render();
    })().catch((error: unknown) => {
      if (error instanceof Error && error.name === 'RenderingCancelledException') return;
      if (!cancelled) console.warn(`Page ${pageNumber} failed to render`, error);
    });

    return () => {
      cancelled = true;
      task?.cancel();
      textLayer?.cancel();
    };
  }, [pdf, pageNumber, scale, active]);

  return (
    <div
      className="relative mx-auto mb-4 shadow-[0_1px_4px_rgb(0_0_0/0.18)]"
      style={
        {
          width: size.width * scale,
          height: size.height * scale,
          background,
          '--scale-factor': scale,
          '--user-unit': 1,
          '--total-scale-factor': 'calc(var(--scale-factor) * var(--user-unit))',
          '--scale-round-x': '1px',
          '--scale-round-y': '1px',
        } as React.CSSProperties
      }
      data-page={pageNumber}
      data-rendered={(active && rendered) || undefined}
      aria-label={`Page ${pageNumber}`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ filter, mixBlendMode: blend }} />
      <div ref={textRef} className="textLayer" />
      {!(active && rendered) && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-black/25" aria-hidden>
          {pageNumber}
        </div>
      )}
    </div>
  );
}

export const PdfPage = memo(PdfPageImpl);
