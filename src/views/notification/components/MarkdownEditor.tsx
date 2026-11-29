import { ThemeContext } from '@/context/ThemeContext';
import { MdEditor, type ToolbarNames } from 'md-editor-rt';
import 'md-editor-rt/lib/style.css';
import { useContext, useMemo } from 'react';

interface MarkdownEditorProps {
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * 通知描述编辑器：基于 md-editor-rt，自带标题、表格、代码块等工具栏与实时预览。
 * value/onChange 接口与 antd Form 兼容，可直接作为 Form.Item 的子组件。
 */
const MarkdownEditor = ({
  value = '',
  onChange,
  disabled,
  placeholder
}: MarkdownEditorProps) => {
  const { defaultTheme } = useContext(ThemeContext);

  // 聚焦通知写作常用能力：标题、表格、引用、列表、代码、链接；保留分屏预览
  const toolbars = useMemo<ToolbarNames[]>(
    () => [
      'bold',
      'underline',
      'italic',
      'strikeThrough',
      '-',
      'title',
      '-',
      'quote',
      'unorderedList',
      'orderedList',
      'task',
      '-',
      'codeRow',
      'code',
      'link',
      'table',
      '-',
      'revoke',
      'next',
      '=',
      'preview'
    ],
    []
  );

  return (
    <MdEditor
      style={{ height: 320 }}
      modelValue={value}
      onChange={next => onChange?.(next ?? '')}
      theme={defaultTheme.mode === 'light' ? 'light' : 'dark'}
      language="zh-CN"
      toolbars={toolbars}
      placeholder={placeholder}
      disabled={disabled}
      noUploadImg
      noKatex
      noMermaid
    />
  );
};

export default MarkdownEditor;
