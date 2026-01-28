const express = require('express');

var app = express();

var authC = require('../controllers/auth.controller');

const verifyToken = require('../middleware/verifyToken');

var router = express.Router();

router.post('/user/login', authC.userLogin);
router.post('/user/register', authC.userRegistration);
router.get('/admin/userList', verifyToken, authC.userList)
router.put('/admin/changePass', verifyToken, authC.changePass)

module.exports = router;
