import type { SizeType } from 'antd/es/config-provider/SizeContext';
import { createContext } from 'react';
import { sizeTypeMap } from '@/types/types';

export const TableSizeContext = createContext<{
  tableSize: SizeType;
  updateTableSize: (size: SizeType) => void;
}>({
  tableSize: sizeTypeMap.large,
  updateTableSize: () => {}
});
