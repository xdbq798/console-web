import PdfViewer from '@/components/PdfViewer';
import { Card } from 'antd';
import { useTranslation } from 'react-i18next';

const PdfPage: React.FC = () => {
  const { t } = useTranslation();
  const pdfUrl = `${import.meta.env.BASE_URL}preview-examples/example.pdf`;

  return (
    <Card title={t('preview.pdf.title')}>
      <PdfViewer file={pdfUrl} />
    </Card>
  );
};

export default PdfPage;
