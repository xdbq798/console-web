import type { Res } from '@/types/common';
import type {
  OrderCreateBody,
  OrderInfo,
  OrderListResponse,
  OrderQueryParams,
  OrderStatsResponse,
  OrderStatus,
  OrderUpdateBody
} from '@/types/order';
import { http } from '@/utils/http';
import { API_VERSION } from './constant';

/**
 * 分页获取订单列表；数据范围（全部/部门/本人）由服务端过滤，
 * 前端不做任何范围逻辑。
 */
export const getOrders = (params: OrderQueryParams): Res<OrderListResponse> =>
  http.get<OrderListResponse>(`${API_VERSION}/order`, {
    params: {
      page: params.page,
      page_size: params.pageSize,
      status: params.status,
      keyword: params.keyword
    }
  });

/** 获取订单详情，需要订单查询权限。 */
export const getOrder = (orderId: OrderInfo['id']): Res<OrderInfo> =>
  http.get<OrderInfo>(`${API_VERSION}/order/${orderId}`);

/** 创建订单；归属字段（创建人/部门）由后端快照固化。 */
export const createOrder = (body: OrderCreateBody): Res<OrderInfo> =>
  http.post<OrderInfo>(`${API_VERSION}/order`, body);

/** 更新订单业务字段；仅范围内可见订单可更新。 */
export const updateOrder = (
  orderId: OrderInfo['id'],
  body: OrderUpdateBody
): Res<OrderInfo> =>
  http.put<OrderInfo>(`${API_VERSION}/order/${orderId}`, body);

/** 删除订单；仅范围内可见订单可删除。 */
export const deleteOrder = (
  orderId: OrderInfo['id']
): Res<{ detail: string }> =>
  http.delete<{ detail: string }>(`${API_VERSION}/order/${orderId}`);

/**
 * 订单统计：stats 为当前数据范围视角；global_stats 仅 ALL 范围用户可得
 * （后端通过显式豁免查询取得并写审计），前端只做展示不做范围判断。
 */
export const getOrderStats = (): Res<OrderStatsResponse> =>
  http.get<OrderStatsResponse>(`${API_VERSION}/order/stats`);

export type { OrderStatus };
