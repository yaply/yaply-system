// filepath: e:\Frontend\yaply\disqus-alternative\frontend\src\react-markdown.d.ts
import 'react-markdown';
import { Element } from 'hast'; // Type for the Markdown AST node

declare module 'react-markdown' {
  // Extend the existing NormalComponents interface
  export interface NormalComponents {
    'inline-spoiler'?: React.ComponentType<{
      node: Element; // The HAST node for the <inline-spoiler> element
      children?: React.ReactNode; // The rendered children of the element
      // Allow any other HTML attributes that might be passed from the custom tag
      [key: string]: unknown;
    }>;
  }
}