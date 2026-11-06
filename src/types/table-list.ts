import type { PageBaseParams, PaginatedResponse } from './common';

export interface TableListItem {
  key: number;
  name: string;
  gender: '男' | '女';
  age: number;
  createAt: string;
  address: string;
  tags: string[];
}

export interface TableListQueryParams extends PageBaseParams {
  name?: string;
  gender?: TableListItem['gender'];
  age_min?: number;
  age_max?: number;
  address?: string;
  created_at?: string;
  created_from?: string;
  created_to?: string;
}

export type TableListResponse = PaginatedResponse<TableListItem>;
