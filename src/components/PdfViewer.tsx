interface PdfViewerProps {
  src: string;
  title: string;
}

export default function PdfViewer({ src, title }: PdfViewerProps) {
  return (
    <div>
      <iframe
        src={src}
        title={title}
        className="pdf-frame"
      />
      <p className="mt-2 text-center text-xs text-ink-400">
        PDF not displaying?{" "}
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-600 hover:underline"
        >
          Open in a new tab
        </a>
      </p>
    </div>
  );
}
