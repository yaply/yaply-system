import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from "rehype-raw";

interface MarkdownRendererProps {
  content: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  return (
      <div className="markdown-content text-text-primary/80  mb-3 whitespace-pre-wrap break-words text-sm sm:text-base overflow-x-auto max-w-full">
      <ReactMarkdown 
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={{
          // Customize how elements render
          p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
          a: ({node, ...props}) => <a className="text-primary hover:underline" target="_blank" rel="noopener noreferrer" {...props} />,
          code: ({node, inline, ...props}) => 
            inline 
              ? <code className="bg-foreground-hover px-1 py-0.5 rounded text-sm font-mono" {...props} />
              : <code className="block bg-foreground-hover p-2 rounded text-sm font-mono my-2 overflow-x-auto" {...props} />,
          blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-border pl-4 italic text-text-secondary my-2" {...props} />,
          ul: ({node, ...props}) => <ul className="list-disc pl-6 mb-2" {...props} />,
          ol: ({node, ...props}) => <ol className="list-decimal pl-6 mb-2" {...props} />,
          li: ({node, ...props}) => <li className="mb-1" {...props} />,
          strong: ({node, ...props}) => <strong className="font-bold" {...props} />,
          em: ({node, ...props}) => <em className="italic" {...props} />,
          hr: ({node, ...props}) => <hr className="my-4 border-border" {...props} />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};