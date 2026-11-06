import type { Res } from '@/types/common';
import type {
  TableListQueryParams,
  TableListResponse
} from '@/types/table-list';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';

export const getTableList = ({
  pageSize,
  ...params
}: TableListQueryParams): Res<TableListResponse> =>
  http.get<TableListResponse>(`${API_VERSION}/list/table-list`, {
    ...params,
    page_size: pageSize
  });
