import type { SizeType } from 'antd/es/config-provider/SizeContext';
import { TableSizeContext } from '@/context/TableSizeContext';
import { sizeTypeMap } from '@/types/types';
import { getStorage, setStorage, TABLE_SIZE } from '@/utils/storage';
import { useState } from 'react';

const { Provider } = TableSizeContext;

export const TableSizeProvider = ({
  children
}: {
  children: React.ReactNode;
}) => {
  const [tableSize, setTableSize] = useState<SizeType>(
    (getStorage(TABLE_SIZE) as SizeType) || sizeTypeMap.large
  );
  const updateTableSize = (size: SizeType) => {
    setTableSize(size);
    setStorage(TABLE_SIZE, size);
  };

  return <Provider value={{ tableSize, updateTableSize }}>{children}</Provider>;
};
