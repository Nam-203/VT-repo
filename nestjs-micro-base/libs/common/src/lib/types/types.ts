export type TApiResponse<T> = {
  success?: boolean;
  statusCode: number;
  message: string;
  data?: T;
  pagination?: TPagination;
  meta?: Record<string, unknown>;
  timestamp?: string;
};

export type TPagination = {
  totalItems: number;
  itemsPerPage: number;
  totalPages: number;
  currentPage: number;
};

export type TResult<T = unknown> = {
  status?: string;
  message?: string;
  data?: T;
};

export type TPermission = {
  id: string;
  name: string;
};

export type TRole = {
  id: string;
  name: string;
  isAdmin: boolean;
  permissions: TPermission[];
};

export type TUser = {
  id?: string | number;
  email?: string;
  name?: string;
  phone?: string;
  address?: string;
  avatar?: string;
  status?: boolean;
  roles?: TRole[];
};
