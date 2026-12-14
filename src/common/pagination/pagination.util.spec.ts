import {
  buildPaginatedResult,
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  normalizePagination,
} from './pagination.util';

describe('pagination.util', () => {
  describe('normalizePagination', () => {
    it('returns default page and limit when params are omitted', () => {
      expect(normalizePagination()).toEqual({
        page: DEFAULT_PAGE,
        limit: DEFAULT_LIMIT,
        skip: 0,
        take: DEFAULT_LIMIT,
        search: undefined,
      });
    });

    it('clamps page < 1 to 1 and limit > MAX_LIMIT to MAX_LIMIT', () => {
      expect(
        normalizePagination({ page: 0, limit: 500, search: '  pump  ' }),
      ).toEqual({
        page: 1,
        limit: MAX_LIMIT,
        skip: 0,
        take: MAX_LIMIT,
        search: 'pump',
      });
    });

    it('computes skip and take for valid page and limit', () => {
      expect(normalizePagination({ page: 3, limit: 25 })).toEqual({
        page: 3,
        limit: 25,
        skip: 50,
        take: 25,
        search: undefined,
      });
    });

    it('drops blank search strings', () => {
      expect(
        normalizePagination({ page: 1, limit: 10, search: '   ' }),
      ).toEqual({
        page: 1,
        limit: 10,
        skip: 0,
        take: 10,
        search: undefined,
      });
    });
  });

  describe('buildPaginatedResult', () => {
    it('builds pagination metadata for middle pages', () => {
      const result = buildPaginatedResult(['a', 'b'], 55, 2, 20);
      expect(result).toEqual({
        data: ['a', 'b'],
        meta: {
          total: 55,
          page: 2,
          limit: 20,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: true,
        },
      });
    });

    it('handles zero total cleanly', () => {
      const result = buildPaginatedResult([], 0, 1, 20);
      expect(result).toEqual({
        data: [],
        meta: {
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });
    });
  });
});
