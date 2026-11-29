import Markdown from '@/components/Markdown';
import { randomReply1, randomReply2 } from '@/mock/markdownData';
import { Card } from 'antd';

// 两段样张合并为单页：一段覆盖常规排版与代码高亮，一段覆盖 KaTeX 数学公式。
const combinedContent = [randomReply1, randomReply2].join('\n\n---\n\n');

const MarkdownPage: React.FC = () => {
  return (
    <Card title="Markdown 预览">
      <Markdown content={combinedContent} />
    </Card>
  );
};

export default MarkdownPage;
