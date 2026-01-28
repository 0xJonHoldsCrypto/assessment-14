const jwt = require("jsonwebtoken");
const { secretKey } = require("../config/config");

const verifyToken = (req, res, next) => {
  const token = req.body.token || req.query.token || req.headers["x-access-token"] || req.headers["authorization"]?.split(' ')[1];

  if (!token) {
    return res.status(403).json({ message: "A token is required for authentication" });
  }

  try {
    const decoded = jwt.verify(token, secretKey);
    req.user = decoded.user;
  } catch (err) {
    return res.status(401).json({ message: "Invalid Token" });
  }
  return next();
};

module.exports = verifyToken;
