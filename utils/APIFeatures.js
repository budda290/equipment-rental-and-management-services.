class APIFeatures {
  constructor(query, queryString) {
    this.query = query;
    this.queryString = queryString;
  }

  filter() {
    const queryObj = { ...this.queryString };
    const excludedFields = ['page', 'sort', 'limit', 'fields'];
    excludedFields.forEach((field) => delete queryObj[field]);

    const buildMongoFilter = (value) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value;

      return Object.keys(value).reduce((filter, key) => {
        const mongoKey = ['gte', 'gt', 'lte', 'lt', 'ne', 'in', 'nin'].includes(key)
          ? `$${key}`
          : key;
        filter[mongoKey] = buildMongoFilter(value[key]);
        return filter;
      }, {});
    };

    this.query = this.query.find(buildMongoFilter(queryObj));
    return this;
  }

  sort() {
    if (this.queryString.sort) {
      this.query = this.query.sort(this.queryString.sort.split(',').join(' '));
    } else {
      this.query = this.query.sort('-createdAt');
    }
    return this;
  }

  limitFields() {
    if (this.queryString.fields) {
      this.query = this.query.select(this.queryString.fields.split(',').join(' '));
    } else {
      this.query = this.query.select('-__v');
    }
    return this;
  }

  paginate() {
    const page = Math.max(Number(this.queryString.page) || 1, 1);
    const limit = Math.max(Number(this.queryString.limit) || 100, 1);
    const skip = (page - 1) * limit;

    this.query = this.query.skip(skip).limit(limit);
    return this;
  }
}

module.exports = APIFeatures;
