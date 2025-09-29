"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const user_model_1 = __importStar(require("../../DataBase/models/user.model"));
const classError_1 = require("../../utils/classError");
const user_repositories_1 = require("../../repositories/user.repositories");
const hash_1 = require("../../utils/hash");
const sendEmail_1 = require("../../services/sendEmail");
const event_1 = require("../../utils/event");
const user_validation_1 = require("./user.validation");
const bcrypt_1 = require("bcrypt");
const token_1 = require("../../utils/token");
const uuid_1 = require("uuid");
const revokeToken_model_1 = __importDefault(require("../../DataBase/models/revokeToken.model"));
const revokeToken_repositories_1 = require("../../repositories/revokeToken.repositories");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const google_auth_library_1 = require("google-auth-library");
const s3_config_1 = require("../../utils/s3.config");
class UserServices {
    _userModel = new user_repositories_1.UserRepository(user_model_1.default);
    _revoketoken = new revokeToken_repositories_1.RevokeTokenRepository(revokeToken_model_1.default);
    constructor() {
        this._userModel.create;
    }
    signUp = async (req, res, next) => {
        let { FullName, userName, email, password, cPassword, phone, age, address, gender, } = req.body;
        if (await this._userModel.findOne({ email })) {
            throw new classError_1.AppError("email already exist", 409);
        }
        const [fName = "", lName = ""] = FullName.split(" ");
        const hash = await (0, hash_1.Hash)(password);
        const otp = await (0, sendEmail_1.generateOTP)();
        const hashedOtp = await (0, hash_1.Hash)(String(otp));
        const user = await this._userModel.createOneUser({
            fName,
            lName,
            userName,
            email,
            password: hash,
            phone,
            otp: hashedOtp,
            age,
            address,
            gender: gender,
        });
        event_1.eventEmitter.emit("confrimEmail", { email, otp });
        return res.status(201).json({ message: "success", user });
    };
    confirmEmail = async (req, res, next) => {
        const { email, otp } = req.body;
        const user = await this._userModel.findOne({
            email,
            confirmed: { $exists: false },
        });
        if (!user) {
            throw new classError_1.AppError("email not exist or confirmed", 404);
        }
        if (!(await (0, bcrypt_1.compare)(otp, user?.otp))) {
            throw new classError_1.AppError("invalid otp", 400);
        }
        await this._userModel.updateOne({ email: user?.email }, { confirmed: true, $unset: { otp: "" } });
        return res.status(201).json({ message: "Confirmed...." });
    };
    signIn = async (req, res, next) => {
        const { email, password } = req.body;
        const user = await this._userModel.findOne({
            email,
            confirmed: true,
        });
        if (!user) {
            throw new classError_1.AppError("email not found or Not Confirmed", 404);
        }
        if (!(await (0, bcrypt_1.compare)(password, user?.password))) {
            throw new classError_1.AppError("invalid password", 400);
        }
        const jwtid = (0, uuid_1.v4)();
        const token = await (0, token_1.GenerateToken)({
            payload: { id: user._id, email: user.email, role: user.role },
            SIGNATURE: user?.role == user_model_1.RoleType.user
                ? process.env.ACCESS_TOKEN_USER
                : process.env.ACCESS_TOKEN_ADMIN,
            options: { expiresIn: "10h", jwtid },
        });
        const refreshToken = await (0, token_1.GenerateToken)({
            payload: { id: user._id, email: user.email, role: user.role },
            SIGNATURE: user?.role == user_model_1.RoleType.user
                ? process.env.REFRESH_TOKEN_USER
                : process.env.REFRESH_TOKEN_ADMIN,
            options: { expiresIn: "7d", jwtid },
        });
        return res.status(201).json({ message: "success", token, refreshToken });
    };
    loginWithGmail = async (req, res, next) => {
        const { idToken } = req.body;
        const client = new google_auth_library_1.OAuth2Client();
        async function verify() {
            const ticket = await client.verifyIdToken({
                idToken,
                audience: process.env.WEB_CLIENT_ID,
            });
            return ticket.getPayload();
        }
        const { email_verified, email, name, picture } = (await verify());
        let user = await this._userModel.findOne({ email });
        if (!email) {
            throw new classError_1.AppError("Email not provided by Google");
        }
        if (!user) {
            user = await this._userModel.create({
                userName: name,
                email,
                confirmed: email_verified,
                image: picture,
                provider: user_model_1.ProviderType.google,
            });
        }
        if (user?.provider === user_model_1.ProviderType.system) {
            throw new classError_1.AppError("Please login with email & password.");
        }
        const jwtid = (0, uuid_1.v4)();
        const token = await (0, token_1.GenerateToken)({
            payload: { id: user._id, email: user.email, role: user.role },
            SIGNATURE: user?.role == user_model_1.RoleType.user
                ? process.env.ACCESS_TOKEN_USER
                : process.env.ACCESS_TOKEN_ADMIN,
            options: { expiresIn: "10h", jwtid },
        });
        const refreshToken = await (0, token_1.GenerateToken)({
            payload: { id: user._id, email: user.email, role: user.role },
            SIGNATURE: user?.role == user_model_1.RoleType.user
                ? process.env.REFRESH_TOKEN_USER
                : process.env.REFRESH_TOKEN_ADMIN,
            options: { expiresIn: "7d", jwtid },
        });
        return res.status(201).json({ message: "success", token, refreshToken });
    };
    getProfile = async (req, res, next) => {
        if (!req.user) {
            throw new classError_1.AppError("User not found in request", 404);
        }
        return res.status(200).json({
            message: "success",
            user: req.user,
        });
    };
    forgetPassword = async (req, res, next) => {
        const { email } = req.body;
        const user = await this._userModel.findOne({
            email,
            confirmed: true,
        });
        if (!user) {
            throw new classError_1.AppError("email not exist or not confirmed", 404);
        }
        const otp = await (0, sendEmail_1.generateOTP)();
        const hashedOtp = await (0, hash_1.Hash)(String(otp));
        event_1.eventEmitter.emit("ForgetPassword", { email, otp });
        await this._userModel.updateOne({ email: user.email }, { otp: hashedOtp });
        return res.status(200).json({
            message: "success Otp Sent",
        });
    };
    resetPassword = async (req, res, next) => {
        const { email, otp, password, cPassword } = req.body;
        const user = await this._userModel.findOne({
            email,
            otp: { $exists: true }
        });
        if (!user) {
            throw new classError_1.AppError("email not exist or not confirmed", 404);
        }
        if (!await (0, hash_1.Compare)(otp, user?.otp)) {
            throw new classError_1.AppError("InviladOtp", 404);
        }
        const hashPassword = await (0, hash_1.Hash)(password);
        await this._userModel.updateOne({ email: user.email }, { password: hashPassword, $unset: { otp: "" } });
        return res.status(200).json({
            message: "success ",
        });
    };
    logOut = async (req, res, next) => {
        const { flag } = req.body;
        if (flag === user_validation_1.FlagType.all) {
            await this._userModel.updateOne({ _id: req.user?._id }, { changeCredentials: new Date() });
            return res
                .status(200)
                .json({ message: "Success, logged out from all devices" });
        }
        if (!req.decoded?.jti || !req.decoded?.exp) {
            return next(new classError_1.AppError("Invalid token payload", 400));
        }
        await this._revoketoken.create({
            tokenId: req.decoded.jti,
            userId: req.user?._id,
            expireAt: new Date(req.decoded.exp * 1000),
        });
        return res.status(200).json({ message: "Success, logged out" });
    };
    refreshToken = async (req, res, next) => {
        const { authorization } = req.headers;
        if (!authorization)
            throw new classError_1.AppError("No token provided", 401);
        const [prefix, token] = authorization.split(" ");
        if (prefix !== "Bearer" || !token) {
            throw new classError_1.AppError("Invalid token format", 401);
        }
        const decodedUnsafe = jsonwebtoken_1.default.decode(token);
        if (!decodedUnsafe?.role || !decodedUnsafe?.id) {
            throw new classError_1.AppError("Invalid refresh token payload", 400);
        }
        const decoded = await (0, token_1.VerifyToken)({
            token,
            signature: decodedUnsafe.role === user_model_1.RoleType.user
                ? process.env.REFRESH_TOKEN_USER
                : process.env.REFRESH_TOKEN_ADMIN,
        });
        if (!decoded?.jti || !decoded?.id) {
            throw new classError_1.AppError("Invalid refresh token payload", 400);
        }
        const jwtid = (0, uuid_1.v4)();
        const newAccessToken = await (0, token_1.GenerateToken)({
            payload: { id: decoded.id, email: decoded.email, role: decoded.role },
            SIGNATURE: decoded.role === user_model_1.RoleType.user
                ? process.env.ACCESS_TOKEN_USER
                : process.env.ACCESS_TOKEN_ADMIN,
            options: { expiresIn: "10h", jwtid },
        });
        const newRefreshToken = await (0, token_1.GenerateToken)({
            payload: { id: decoded.id, email: decoded.email, role: decoded.role },
            SIGNATURE: decoded.role === user_model_1.RoleType.user
                ? process.env.REFRESH_TOKEN_USER
                : process.env.REFRESH_TOKEN_ADMIN,
            options: { expiresIn: "7d", jwtid },
        });
        await this._revoketoken.create({
            tokenId: decoded.jti,
            userId: decoded.id,
            expireAt: new Date(decoded?.exp * 1000),
        });
        return res.status(200).json({
            message: "success",
            token: newAccessToken,
            refreshToken: newRefreshToken,
        });
    };
    uploadImage = async (req, res, next) => {
        try {
            const { ContentType, originalname } = req.body;
            const Key = `${process.env.APP_NAME}/users/${req.user?._id}/coverImage`;
            const url = await (0, s3_config_1.createUploadFilePressignedUrl)({
                path: `users/${req.user?._id}/coverImage`,
                originalname,
                ContentType,
                expiresIn: 60 * 60
            });
            const user = await this._userModel.findOneAndUpdate({ _id: req.user?._id }, {
                profileImage: Key,
                tempProfileIamge: req.user?.profileImage
            }, { new: true });
            if (!user) {
                throw new classError_1.AppError("User not found", 404);
            }
            event_1.eventEmitter.emit("uploadProfileImage", {
                userId: req.user?._id,
                oldKey: req.user?.profileImage,
                Key,
                expireIn: 60 * 60
            });
            return res.status(200).json({ message: "Success", url, user });
        }
        catch (error) {
            next(error);
        }
    };
    freezAccount = async (req, res, next) => {
        const params = user_validation_1.frezzSchema.params.parse(req.params);
        const { userId } = params;
        if (userId && req.user?.role !== user_model_1.RoleType.admin) {
            throw new classError_1.AppError("unauthorized", 401);
        }
        const user = await this._userModel.findOneAndUpdate({ _id: userId || req.user?._id }, {
            deletedAt: new Date(),
            deletedBy: req.user?._id,
            changeCredentials: new Date()
        }, { new: true });
        if (!user) {
            throw new classError_1.AppError("user not Found", 404);
        }
        return res.status(200).json({ message: "freezed" });
    };
    unfreezAccount = async (req, res, next) => {
        const { userId } = req.params;
        if (req.user?.role !== user_model_1.RoleType.admin) {
            throw new classError_1.AppError("unauthorized", 401);
        }
        const user = await this._userModel.findOneAndUpdate({ _id: userId, deletedAt: { $exists: true } }, {
            $unset: { deletedAt: "", deletedBy: "" },
            restoredAt: new Date(),
            restoredBy: req.user?._id
        }, { new: true });
        if (!user) {
            throw new classError_1.AppError("user not found", 404);
        }
        return res.status(200).json({ message: "unfreezed" });
    };
}
exports.default = new UserServices();
