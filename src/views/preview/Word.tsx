import OfficePreview from '@/components/OfficePreview';
import type { OfficeRenderer } from '@/components/OfficePreview/file';
import { renderAsync } from 'docx-preview';

const renderWord: OfficeRenderer = async (data, container) => {
  await renderAsync(data, container, undefined, {
    breakPages: true,
    ignoreLastRenderedPageBreak: false,
    renderHeaders: true,
    renderFooters: true,
    renderFootnotes: true,
    useBase64URL: true,
    renderAltChunks: false
  });
  return () => container.replaceChildren();
};

const WordPage = () => (
  <OfficePreview
    kind="word"
    extensions={['docx']}
    example="example.docx"
    renderer={renderWord}
    fitWidth={900}
  />
);

export default WordPage;
