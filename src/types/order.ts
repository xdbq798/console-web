import type { DepartmentIdType, IdType } from './common';

/** 订单状态，与后端 ORDER_STATUSES 一致。 */
export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

/** 订单条目，与后端 OrderItem 对应；数据范围由服务端过滤。 */
export interface OrderInfo {
  id: IdType;
  title: string;
  /** 金额（元），后端 Decimal 序列化为字符串。 */
  amount: string | number;
  status: OrderStatus;
  remark: string | null;
  owner_user_uuid: string;
  owner_name: string | null;
  dept_id: DepartmentIdType;
  dept_name: string | null;
  created_at: string;
  updated_at: string;
}

/** 订单列表响应。 */
export interface OrderListResponse {
  items: OrderInfo[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

/** 列表查询参数。 */
export interface OrderQueryParams {
  page: number;
  pageSize: number;
  status?: OrderStatus;
  keyword?: string;
}

/** 创建订单请求；归属部门由后端取创建人快照。 */
export interface OrderCreateBody {
  title: string;
  amount: string | number;
  status: OrderStatus;
  remark?: string | null;
}

/** 更新订单请求；仅业务字段，归属字段不可变。 */
export type OrderUpdateBody = Partial<OrderCreateBody>;

/** 按状态/部门聚合的统计条目。 */
export interface OrderStatsEntry {
  status?: OrderStatus;
  dept_id?: IdType;
  dept_name?: string | null;
  count: number;
  total_amount: string | number;
}

/** 一组订单聚合统计（范围内视角或豁免后的全局视角）。 */
export interface OrderStats {
  total_count: number;
  total_amount: string | number;
  by_status: OrderStatsEntry[];
  by_dept: OrderStatsEntry[];
}

/** 订单统计响应；global_stats 仅数据范围 ALL 的用户可得（豁免查询）。 */
export interface OrderStatsResponse {
  scope: string;
  stats: OrderStats;
  global_stats: OrderStats | null;
}
