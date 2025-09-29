import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/classError";
import { decodTokenAndFetchUser, getTokenSignature, TokenType, } from "../utils/token";
import { HydratedDocument } from "mongoose";
import { IUser } from "../DataBase/models/user.model";
import { JwtPayload } from "jsonwebtoken";
export interface RequestWithUser extends Request {
  user?: HydratedDocument<IUser>;
  decoded?: JwtPayload;
}
export const Authentication = (tokenType: TokenType = TokenType.access) => {
  return async (req: RequestWithUser, res: Response, next: NextFunction) => {
    const authorization = req.headers.authorization;
    if (!authorization) {
      throw new AppError("Authorization header missing", 400);
    }

    const [prefix, token] = authorization.split(" ");
    if (prefix !== "Bearer" || !token) {
      throw new AppError("Invalid token format", 400);
    }

    const signature = getTokenSignature(tokenType);

    const { decoded, user } = await decodTokenAndFetchUser(token, signature);

    req.user = user;
    req.decoded = decoded;

    return next();
  };
};
