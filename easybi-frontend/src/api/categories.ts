/**
 * 资源分类目录 API（全局 bi_category，按 categoryType 区分）。
 */
import request, { unwrap } from './request';
import type { ApiResponse } from '../types/api';
import type { Category, CategoryRequest, CategoryType } from '../types/category';

export async function fetchCategories(categoryType?: CategoryType): Promise<Category[]> {
  const res = await request.get<ApiResponse<Category[]>>('/categories', {
    params: categoryType ? { type: categoryType } : undefined,
  });
  return unwrap(res);
}

export async function fetchCategory(id: string): Promise<Category> {
  const res = await request.get<ApiResponse<Category>>(`/categories/${id}`);
  return unwrap(res);
}

export async function createCategory(body: CategoryRequest): Promise<Category> {
  const res = await request.post<ApiResponse<Category>>('/categories', body);
  return unwrap(res);
}

export async function updateCategory(id: string, body: CategoryRequest): Promise<Category> {
  const res = await request.put<ApiResponse<Category>>(`/categories/${id}`, body);
  return unwrap(res);
}

export async function deleteCategory(id: string): Promise<void> {
  const res = await request.delete<ApiResponse<null>>(`/categories/${id}`);
  unwrap(res);
}
