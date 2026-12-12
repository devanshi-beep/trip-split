import { ApiError } from '../utils/ApiError.js';

export function validate({ body, params, query } = {}) {
  return (req, _res, next) => {
    try {
      if (params) {
        req.params = params.parse(req.params);
      }
      if (query) {
        req.query = query.parse(req.query);
      }
      if (body) {
        req.body = body.parse(req.body);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function assertValidObjectId(id, label = 'ID') {
  if (!/^[0-9a-fA-F]{24}$/.test(String(id || ''))) {
    throw new ApiError(400, `Invalid ${label}`, { code: 'INVALID_OBJECT_ID' });
  }
}
