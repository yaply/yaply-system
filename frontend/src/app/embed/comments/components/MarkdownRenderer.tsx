import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from "rehype-raw";
import { sanitizeComment } from '../hooks/useSanitizeComment';
import { LinkWarningModal } from './LinkWarningModal'; // Import the warning modal

// Define proper types for component props
interface CustomComponentProps {
  children?: React.ReactNode;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any; // Required for React Markdown component flexibility
}

interface ReactMarkdownComponentProps {
  children?: React.ReactNode;
  href?: string;
  className?: string;
  inline?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any; // Required for React Markdown component props
}

// Custom component for inline spoilers to follow React naming conventions
const InlineSpoiler: React.FC<CustomComponentProps> = ({ children, ...htmlProps }) => {
  const [isVisible, setIsVisible] = useState(false);
  
  const handleClick = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsVisible(!isVisible);
  };

  let spanClassName = 'cursor-pointer inline-block touch-manipulation';
  let spanStyle: React.CSSProperties = {};
  if (isVisible) {
    spanClassName += ' bg-transparent text-inherit';
  } else {
    spanClassName += ' bg-gray-500 text-gray-500 dark:bg-gray-700 dark:text-gray-700 select-none px-1 rounded';
    spanStyle = { 
      WebkitBoxDecorationBreak: 'clone', 
      boxDecorationBreak: 'clone',
      userSelect: 'none',
      position: 'relative',
      zIndex: 1
    };
  }
  return (
    <span
      onClick={handleClick}
      onMouseDown={(e) => e.preventDefault()}
      onTouchStart={(e) => e.stopPropagation()}
      title={isVisible ? "Click to hide spoiler" : "Click to reveal spoiler"}
      className={spanClassName}
      style={spanStyle}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick(e);
        }
      }}
      {...htmlProps}
    >
      {children}
    </span>
  );
};

interface MarkdownRendererProps {
  content: string;
}

const preprocessCustomMarkdown = (markdown: string): string => {
  let processedText = markdown;
  // Convert spoilers to a format that can be handled by a span with data attributes
  processedText = processedText.replace(/\|\|(.+?)\|\|/gs, '<span data-spoiler="true">$1</span>');
  // Convert underlines to regular HTML underline
  processedText = processedText.replace(/\+\+(.+?)\+\+/gs, '<span style="text-decoration: underline;">$1</span>');
  return processedText;
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const processedContent = preprocessCustomMarkdown(content);
  const sanitized = sanitizeComment(
    processedContent.replace(/\/u\//g, `${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/`)
  );

  const [isWarningModalOpen, setIsWarningModalOpen] = useState(false);
  const [currentLinkUrl, setCurrentLinkUrl] = useState('');

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement> | React.KeyboardEvent<HTMLAnchorElement>, href?: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (href) {
      // Basic check for internal links (e.g., user profiles, or same-site links)
      // You might want to refine this logic
      const isInternalLink = href.startsWith('/') || href.startsWith(window.location.origin) || href.startsWith(process.env.NEXT_PUBLIC_LANDING_PAGE_URL || '');
      
      if (isInternalLink && !href.startsWith("http")) { // Assume relative paths are internal and safe
         window.open(href, (e as React.MouseEvent<HTMLAnchorElement>).ctrlKey || (e as React.MouseEvent<HTMLAnchorElement>).metaKey ? '_blank' : '_self', 'noopener,noreferrer');
      } else {
        setCurrentLinkUrl(href);
        setIsWarningModalOpen(true);
      }
    }
  };

  const handleProceedToLink = () => {
    if (currentLinkUrl) {
      window.open(currentLinkUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <>
      <div 
        className="markdown-content text-text-primary/80 mb-3 whitespace-pre-wrap break-words text-sm sm:text-base overflow-x-auto max-w-full"
        style={{ isolation: 'isolate' }}
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeRaw]}
          components={{
            p: ({ ...props }) => <p className="mb-2 last:mb-0" {...props} />,
            a: ({ children, href, ...props }: ReactMarkdownComponentProps) => (
              <a
                href={href} // Keep href for semantics and right-click context menu
                onClick={(e) => handleLinkClick(e, href)}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className="text-primary hover:underline cursor-pointer touch-manipulation relative z-10"
                style={{ position: 'relative', zIndex: 10 }}
                // No target="_blank" here, as we control opening via modal or direct for internal
                rel="noopener noreferrer" // Good practice for any link opened via window.open
                role="link"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleLinkClick(e, href);
                  }
                }}
                {...props}
              >
                {children}
              </a>
            ),
            code: ({ className, children, ...props }: ReactMarkdownComponentProps) => {
              const match = /language-(\w+)/.exec(className || '');
              const isInline = !props.inline && !match;
              return !isInline && match ? (
                // Add syntax highlighting for code blocks if you want
                <pre className="block bg-foreground-hover p-2 rounded text-sm font-mono my-2 overflow-x-auto"><code className={className} {...props}>{children}</code></pre>
              ) : (
                <code className="bg-foreground-hover px-1 py-0.5 rounded text-sm font-mono" {...props}>
                  {children}
                </code>
              );
            },
            blockquote: ({ ...props }) => <blockquote className="border-l-4 border-border pl-4 italic text-text-secondary my-2" {...props} />,
            ul: ({ ...props }) => <ul className="list-disc pl-6 mb-2" {...props} />,
            ol: ({ ...props }) => <ol className="list-decimal pl-6 mb-2" {...props} />,
            li: ({ ...props }) => <li className="mb-1" {...props} />,
            strong: ({ ...props }) => <strong className="font-bold" {...props} />,
            em: ({ ...props }) => <em className="italic" {...props} />,
            hr: ({ ...props }) => <hr className="my-4 border-border" {...props} />,
            span: ({ children, ...props }: ReactMarkdownComponentProps) => {
              // Handle spoiler spans
              if (props['data-spoiler'] === 'true') {
                return <InlineSpoiler {...props}>{children}</InlineSpoiler>;
              }
              return <span {...props}>{children}</span>;
            },
          }}
        >
          {sanitized}
        </ReactMarkdown>
      </div>
      <LinkWarningModal
        isOpen={isWarningModalOpen}
        onClose={() => setIsWarningModalOpen(false)}
        onProceed={handleProceedToLink}
        url={currentLinkUrl}
      />
    </>
  );
};