import jwt, { JwtPayload, SignOptions } from "jsonwebtoken";
import { AppError } from "./classError";
import userModel from "../DataBase/models/user.model";
import { NextFunction, Request, Response } from "express";
import { UserRepository } from "../repositories/user.repositories";
import { RevokeTokenRepository } from "../repositories/revokeToken.repositories";
import revokeTokenModel from "../DataBase/models/revokeToken.model";

const _userModel = new UserRepository(userModel);
const _revoketoken = new RevokeTokenRepository(revokeTokenModel);

export const GenerateToken = ({
  payload,
  SIGNATURE,
  options,
}: {
  payload: object;
  SIGNATURE: string;
  options?: SignOptions;
}): string => {
  return jwt.sign(payload, SIGNATURE, options);
};

export enum TokenType {
  access = "access",
  refresh = "refresh",
}

export const getTokenSignature = (type: TokenType): string => {
  if (type === TokenType.access) {
    return process.env.ACCESS_TOKEN_USER as string;
  }
  if (type === TokenType.refresh) {
    return process.env.REFRESH_TOKEN_USER as string;
  }
  throw new AppError("Invalid token type", 500);
};

export const VerifyToken = ({
  token,
  signature,
}: {
  signature: string;
  token: string;
}): JwtPayload => {
  try {
    const decoded = jwt.verify(token, signature);
    if (typeof decoded === "string") {
      throw new AppError("Invalid token payload", 401);
    }
    return decoded as JwtPayload;
  } catch {
    throw new AppError("Invalid or expired token", 401);
  }
};

export const decodTokenAndFetchUser = async (
  token: string,
  signature: string
) => {
  const decoded = VerifyToken({ token, signature });

  if (!decoded?.email) {
    throw new AppError("Invalid token payload", 401);
  }

  const user = await _userModel.findOne({ email: decoded.email });
  if (!user) {
    throw new AppError("User not found", 404);
  }

  if (!user.confirmed) {
    throw new AppError("Please Confirm First", 403);
  }

  if (await _revoketoken.findOne({ tokenId: decoded?.jti })) {
    throw new AppError("token has been revoked ", 401);
  }

  if (user?.changeCredentials?.getTime()! > decoded.iat! * 1000) {
    throw new AppError("token has been revoked ", 401);
  }

  return { decoded, user };
};

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const { authorization } = req.headers;
  if (!authorization) {
    throw new AppError("Authorization header missing", 400);
  }

  const [prefix, token] = authorization.split(" ");
  if (!prefix || !token) {
    throw new AppError("Invalid token format", 400);
  }

  if (prefix !== "Bearer") {
    throw new AppError("Invalid token prefix", 400);
  }

  const signature = getTokenSignature(TokenType.access);

  const { user } = await decodTokenAndFetchUser(token, signature);

  (req as any).user = user;

  next();
};
