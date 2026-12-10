const jwt = require('jsonwebtoken');
const { promisify } = require('util');

const User = require('../models/User');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

exports.protect = catchAsync(async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    /^Bearer\s+\S+$/i.test(req.headers.authorization)
  ) {
    token = req.headers.authorization.split(/\s+/)[1];
  }

  if (!token) {
    return next(new AppError('You are not logged in. Please log in to get access', 401));
  }

  const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);
  const currentUser = await User.findById(decoded.id).select('+active');

  if (!currentUser) {
    return next(new AppError('The user belonging to this token no longer exists', 401));
  }

  if (!currentUser.active) {
    return next(new AppError('This account has been deactivated', 401));
  }

  if (currentUser.changedPasswordAfter(decoded.iat)) {
    return next(new AppError('Password changed recently. Please log in again', 401));
  }

  req.user = currentUser;
  next();
});

exports.restrictTo = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new AppError('You do not have permission to perform this action', 403));
  }

  next();
};
