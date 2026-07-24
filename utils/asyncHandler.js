// utils/asyncHandler.js
//
// Express doesn't automatically catch rejected promises thrown inside
// `async` route handlers — without this, a thrown error in an async
// controller would crash the request silently (no response sent, and in
// older Express versions, potentially crash the whole process).
//
// Wrapping each async controller with this function catches any rejection
// and forwards it to next(err), which routes it to middleware/errorHandler.js.

function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
