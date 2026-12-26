"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { CheckCheck, Copy } from "lucide-react";
import { toast } from "sonner";

function CodeBlock({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [copied, setCopied] = React.useState(false);
  const match = /language-(\w+)/.exec(className || "");
  const lang = match ? match[1] : "";
  const codeText = String(children).replace(/\n$/, "");

  const onCopy = () => {
    navigator.clipboard.writeText(codeText);
    setCopied(true);
    toast.success("Code copied to clipboard", { position: "top-center" });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-5 overflow-hidden rounded-md border border-border bg-[#0d1117] text-xs">
      <div className="flex items-center justify-between px-4 py-1 border-b border-border/40 bg-[#161b22] text-xs">
        <span className="font-semibold uppercase tracking-wider font-mono text-slate-300">
          {lang || "CODE"}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex min-h-11 items-center gap-1.5 px-3 rounded-md text-xs font-sans font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Copy code snippet"
        >
          {copied ? <CheckCheck className="size-3.5 text-white" /> : <Copy className="size-3.5" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <div className="p-4 overflow-x-auto bg-[#0d1117] text-[#e6edf3] font-mono text-xs leading-relaxed whitespace-pre select-text selection:bg-primary/35 selection:text-white">
        {codeText}
      </div>
    </div>
  );
}

/** Sanitised markdown for lesson text. Raw HTML in the source is never rendered. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="max-w-none break-words text-sm leading-7 text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-foreground [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground [&_p]:my-3 [&_li]:my-1.5 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:text-foreground [&_hr]:my-6 [&_hr]:border-border [&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_blockquote]:text-foreground [&_img]:max-w-full [&_table]:my-4 [&_table]:block [&_table]:overflow-x-auto [&_table]:border-collapse [&_table]:text-xs [&_th]:border [&_th]:border-border [&_th]:bg-surface-2 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-foreground [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children, ...props }) {
            const isInline = !className && !String(children).includes("\n");
            if (isInline) {
              return (
                <code className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-foreground border border-border/50" {...props}>
                  {children}
                </code>
              );
            }
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
