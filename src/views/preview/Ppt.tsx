import OfficePreview from '@/components/OfficePreview';
import type { OfficeRenderer } from '@/components/OfficePreview/file';
import { init } from 'pptx-preview';
import { preparePpt } from '@/components/OfficePreview/ppt-file';

const renderPpt: OfficeRenderer = async (data, container, signal) => {
  const prepared = await preparePpt(data);
  signal.throwIfAborted();
  // 不限制高度，幻灯片按原始比例连续排布，由外层统一滚动和适配宽度。
  const viewer = init(container, { width: 960, mode: 'list' });
  try {
    await viewer.preview(prepared);
    if (!viewer.slideCount) throw new Error('Empty presentation');
    for (const image of container.querySelectorAll('img')) {
      if (image.src.startsWith('data:image/*;base64,')) {
        const header = atob(image.src.split(',')[1].slice(0, 256));
        if (/<svg[\s>]/i.test(header))
          image.src = image.src.replace('data:image/*;', 'data:image/svg+xml;');
      }
    }
    return () => viewer.destroy();
  } catch (error) {
    viewer.destroy();
    throw error;
  }
};

const PptPage = () => (
  <OfficePreview
    kind="ppt"
    extensions={['pptx']}
    example="example.pptx"
    renderer={renderPpt}
    fitWidth={960}
  />
);

export default PptPage;
