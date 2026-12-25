import { isDate } from 'date-fns';
import { ObjectLiteral, SelectQueryBuilder } from 'typeorm';

export class QueryBuilderHelper {
  /**
   * Áp dụng bộ lọc (filter)
   * @param queryBuilder - Query builder của typeorm
   * @param condition - Điều kiện SQL
   * @param queryKey - Tên cột trong DTO hoặc entity
   * @param value - Giá trị cần áp dụng filter
   * @param isRelative - Xác định có sử dụng bộ lọc tương đối (LIKE) hay không
   */
  static applyValueFilter<Entity extends ObjectLiteral, DTO>({
    queryBuilder,
    condition,
    queryKey,
    value,
    isRelative = false,
  }: {
    queryBuilder: SelectQueryBuilder<Entity>;
    condition: string;
    queryKey: keyof DTO;
    value: string | number | Date | string[];
    isRelative: boolean;
  }) {
    if (Array.isArray(value)) {
      console.warn(
        `Value for ${String(queryKey)} is an array and has been ignored:`,
        value
      );
      return;
    }
    let filterValue: string | number;

    if (isDate(value)) {
      filterValue = value.toISOString();
    } else if (isRelative && typeof value === 'string') {
      filterValue = `%${value}%`;
    } else {
      filterValue = value;
    }

    queryBuilder.andWhere(condition, { [queryKey]: filterValue });
  }

  /**
   * Áp dụng bộ lọc ngày (date range filter)
   * @param queryBuilder - Query builder của typeorm
   * @param fieldName - Tên trường cần lọc
   * @param from - Ngày bắt đầu
   * @param to - Ngày kết thúc
   * @param paramPrefix - Tiền tố tham số (tránh trùng lặp)
   */
  static applyDateRangeFilter<Entity extends ObjectLiteral>({
    queryBuilder,
    fieldName,
    from,
    to,
    paramPrefix,
  }: {
    queryBuilder: SelectQueryBuilder<Entity>;
    fieldName: string;
    from?: Date;
    to?: Date;
    paramPrefix: string;
  }) {
    if (from && to) {
      queryBuilder.andWhere(
        `DATE(${fieldName}) BETWEEN :${paramPrefix}Start AND :${paramPrefix}End`,
        {
          [`${paramPrefix}Start`]: from.toISOString(),
          [`${paramPrefix}End`]: to.toISOString(),
        }
      );
    } else if (from) {
      queryBuilder.andWhere(`DATE(${fieldName}) >= :${paramPrefix}Start`, {
        [`${paramPrefix}Start`]: from.toISOString(),
      });
    } else if (to) {
      queryBuilder.andWhere(`DATE(${fieldName}) <= :${paramPrefix}End`, {
        [`${paramPrefix}End`]: to.toISOString(),
      });
    }
  }

  /**
   * Thêm join vào QueryBuilder
   * @param queryBuilder - Query builder của TypeORM
   * @param relation - Tên của bảng hoặc relation cần join
   * @param alias - Bí danh cho relation
   * @param joinCondition - Điều kiện join
   * @param joinType - Loại join (INNER hoặc LEFT), mặc định là INNER
   */
  static applyJoin<Entity extends ObjectLiteral>({
    queryBuilder,
    relation,
    alias,
    joinCondition,
    joinType,
  }: {
    queryBuilder: SelectQueryBuilder<Entity>;
    relation: string;
    alias: string;
    joinCondition: string;
    joinType: 'inner' | 'left';
  }) {
    if (joinType === 'inner') {
      queryBuilder.innerJoin(relation, alias, joinCondition);
    } else if (joinType === 'left') {
      queryBuilder.leftJoin(relation, alias, joinCondition);
    }
  }

  /**
   * Thêm nhiều điều kiện AND vào QueryBuilder
   * @param queryBuilder - Query builder của TypeORM
   * @param conditions - Một điều kiện hoặc mảng các điều kiện where
   */
  static applyMultipleConditions<Entity extends ObjectLiteral>(
    queryBuilder: SelectQueryBuilder<Entity>,
    conditions:
      | { condition: string; parameters: Record<string, unknown> }
      | { condition: string; parameters: Record<string, unknown> }[]
  ) {
    const conditionArray = Array.isArray(conditions)
      ? conditions
      : [conditions];

    conditionArray.forEach(({ condition, parameters }) => {
      queryBuilder.andWhere(condition, parameters);
    });
  }
}
