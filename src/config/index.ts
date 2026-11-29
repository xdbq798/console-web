import menuData from './menu';
import { defaultVar } from './variable';

/**
 * API 基础路径：来自各环境 env 文件的 VITE_API_BASE_URL。
 * 开发走 vite 代理，测试/预发/生产走同源反向代理，默认 /api。
 */
const API_PREFIX = import.meta.env.VITE_API_BASE_URL || '/api';
export { API_PREFIX, defaultVar, menuData };
