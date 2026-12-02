export type ElementType = 'text' | 'image';
export type Alignment = 'left' | 'center' | 'right';
// only relevant when type === 'image'
export type ElementSize = 'small' | 'medium' | 'large';

export interface CustomElement {
  key: string;
  title: string;
  expanded: boolean;
  type: ElementType;
  alignment: Alignment;
  size: ElementSize;
  content: string;
}
