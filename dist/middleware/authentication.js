"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Authentication = void 0;
const classError_1 = require("../utils/classError");
const token_1 = require("../utils/token");
const Authentication = (tokenType = token_1.TokenType.access) => {
    return async (req, res, next) => {
        const authorization = req.headers.authorization;
        if (!authorization) {
            throw new classError_1.AppError("Authorization header missing", 400);
        }
        const [prefix, token] = authorization.split(" ");
        if (prefix !== "Bearer" || !token) {
            throw new classError_1.AppError("Invalid token format", 400);
        }
        const signature = (0, token_1.getTokenSignature)(tokenType);
        const { decoded, user } = await (0, token_1.decodTokenAndFetchUser)(token, signature);
        req.user = user;
        req.decoded = decoded;
        return next();
    };
};
exports.Authentication = Authentication;
