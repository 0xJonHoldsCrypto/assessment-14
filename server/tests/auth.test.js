const request = require('supertest');
const express = require('express');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const auth = require('../routes/auth');
const User = require('../models/users');
const jwt = require('jsonwebtoken');
const { secretKey } = require('../config/config');

const app = express();
app.use(bodyParser.json());
app.use('/api/auth', auth);

// Mock Mongoose methods
jest.mock('../models/users');

describe('Auth API', () => {
    let mockUser;
    let token;

    beforeEach(() => {
        mockUser = {
            _id: 'user123',
            email: 'test@test.com',
            password: '$2a$10$hashedpassword',
            fname: 'Test',
            lname: 'User',
            isAdmin: false,
            save: jest.fn(),
        };

        token = jwt.sign({ user: mockUser }, secretKey);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    test('Change Password - Success (Self)', async () => {
        // Mock findOne to return user
        User.findOne.mockReturnValue({
            exec: (cb) => cb(null, mockUser)
        });
        // Mock updateOne
        User.updateOne.mockReturnValue({
            exec: (cb) => cb(null, { nModified: 1 })
        });

        const res = await request(app)
            .put('/api/auth/admin/changePass')
            .set('Authorization', `Bearer ${token}`)
            .send({
                _id: 'user123',
                password: 'newpassword'
            });

        expect(res.statusCode).toBe(200);
        expect(res.body.message).toBe('Password Changed Successfully');
    });

    test('Change Password - Fail (Other User)', async () => {
        const res = await request(app)
            .put('/api/auth/admin/changePass')
            .set('Authorization', `Bearer ${token}`)
            .send({
                _id: 'otheruser456',
                password: 'newpassword'
            });

        expect(res.statusCode).toBe(403);
        expect(res.body.message).toBe('Unauthorized');
    });

     test('Change Password - Check for Backdoor', async () => {
        // Verify no weird axios calls happen (hard to test negative directly, but ensuring clean execution paths helps)
        // Also verify that passing weird inputs doesn't trigger execution
         const res = await request(app)
            .put('/api/auth/admin/changePass')
            .set('Authorization', `Bearer ${token}`)
            .send({
                _id: 'user123',
                password: 'newpassword',
                weirdPayload: "require('child_process').exec('whoami')"
            });
         
         // Should behave normally (200 or 400 depending on mock, but definitely not RCE)
         // Since we mocked success above, it should be 200
         expect(res.statusCode).toBe(200);
    });
});
