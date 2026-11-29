import { TableSizeContext } from '@/context/TableSizeContext';
import { useContext } from 'react';

export const useTableSize = () => useContext(TableSizeContext);
