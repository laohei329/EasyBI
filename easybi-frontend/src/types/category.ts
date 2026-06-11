/** 与后端 CategoryTypes 一致 */
export type CategoryType = 'datasource' | 'dataset' | 'dashboard';

export interface Category {
  id: string;
  name: string;
  parentId?: string | null;
  categoryType: CategoryType;
  sortOrder: number;
  createdAt?: string;
}

export interface CategoryRequest {
  name: string;
  parentId?: string | null;
  categoryType: CategoryType;
  sortOrder?: number;
}
