import Markdown from '@/components/Markdown';
import { randomReply1, randomReply2 } from '@/mock/markdownData';
import { Card, Tabs } from 'antd';

const MarkdownPage: React.FC = () => {
  return (
    <Card title="Markdown 预览">
      <Tabs
        defaultActiveKey="markdown1"
        items={[
          {
            key: 'markdown1',
            label: 'Markdown 预览1',
            children: <Markdown content={randomReply1} />
          },
          {
            key: 'markdown2',
            label: 'Markdown 预览2',
            children: <Markdown content={randomReply2} />
          }
        ]}
      />
    </Card>
  );
};

export default MarkdownPage;
